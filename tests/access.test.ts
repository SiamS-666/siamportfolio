import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {randomBytes,scryptSync,createHash} from 'node:crypto'
import {NextRequest} from 'next/server'
delete process.env.DATABASE_URL
delete process.env.AUTO_CREATE_DATABASE
delete process.env.ADMIN_TOTP
delete process.env.EDITOR_TOTP
delete process.env.SETUP_KEY_HASH
delete process.env.SETUP_KEY
process.env.LOCAL_DB='memory://'
const origin='https://studio.example.org'
process.env.APP_URL=origin
const {db,sql,one}=await import('../lib/db')
const {GET,POST}=await import('../app/api/cms/[action]/route')
const {serve}=await import('../lib/render')
const client:any=db.$client
const migrate=async()=>{for(const n of ['001','002','003'])await client.exec(readFileSync('migrations/'+n+'.sql','utf8'))}
await migrate()
const request=async(action:string,data?:object,cookie='',source=origin)=>{
 const r=new NextRequest(origin+'/api/cms/'+action,{method:data?'POST':'GET',headers:{'Content-Type':'application/json','X-CMS':'1',origin:source,cookie},body:data?JSON.stringify(data):undefined})
 return (data?POST:GET)(r,{params:Promise.resolve({action})})
}
const mode=async()=>(await (await request('access')).json()).mode
const key=randomBytes(32).toString('base64url'), password=randomBytes(28).toString('hex')
const account={key,email:'Owner@example.org',password}
test('first owner, single-use setup, protected sessions and upgrade',async()=>{
 assert.equal(await mode(),'locked')
 assert.equal((await request('setup',account)).status,409)
 process.env.SETUP_KEY_HASH=createHash('sha256').update(key).digest('hex')
 assert.equal(await mode(),'setup')
 assert.equal((await request('setup',account,'','https://unrelated.example')).status,403)
 assert.equal((await request('setup',{...account,key:'wrong'})).status,403)
 assert.equal((await request('setup',{...account,password:'short'})).status,422)
 assert.equal((await request('setup',{...account,role:'ADMIN'})).status,422)
 assert.equal((await request('overview')).status,401)
 const results=await Promise.all([request('setup',account),request('setup',account)])
 assert.deepEqual(results.map(r=>r.status).sort(),[200,409])
 assert.equal(await mode(),'login')
 assert.equal((await request('setup',{...account,email:'again@example.org'})).status,409)
 const u=await one(sql`select * from users`)
 assert.equal(u.email,'owner@example.org')
 assert.equal(u.role,'ADMIN')
 assert.match(u.password,/^scrypt-v2:/)
 assert.ok(!JSON.stringify(u).includes(password)&&!JSON.stringify(u).includes(key))
 assert.equal((await request('login',{email:account.email,password:'invalid'})).status,401)
 const login=await request('login',{email:account.email,password})
 assert.equal(login.status,200)
 const header=login.headers.get('set-cookie')!
 assert.match(header,/HttpOnly/i);assert.match(header,/SameSite=strict/i);assert.match(header,/Secure/i)
 const cookie=header.split(';')[0]
 assert.ok((await one(sql`select last_login_at from users`)).last_login_at)
 const second=await request('login',{email:account.email,password})
 const other=second.headers.get('set-cookie')!.split(';')[0]
 assert.equal((await request('profile',{action:'name',name:'Private'})).status,401)
 assert.equal((await request('profile',{action:'name',name:'Owner',role:'ADMIN'},cookie)).status,422)
 const profile=await request('profile',{action:'name',name:'Owner'},cookie)
 assert.equal((await profile.json()).profile.name,'Owner')
 assert.equal((await request('profile',{action:'revoke'},cookie)).status,200)
 assert.equal((await request('overview',undefined,other)).status,401)
 const summary=await request('overview',undefined,cookie)
 assert.equal(summary.status,200)
 assert.doesNotMatch(await summary.text(),/password|scrypt|SETUP_KEY/)
 assert.equal((await request('logout',{},cookie)).status,200)
 assert.equal((await request('overview',undefined,cookie)).status,401)
 const auth=await request('login',{email:account.email,password})
 const session=auth.headers.get('set-cookie')!.split(';')[0]
 const next=randomBytes(26).toString('hex')
 assert.equal((await request('profile',{action:'password',current:'wrong',next},session)).status,403)
 assert.equal((await request('profile',{action:'password',current:password,next},session)).status,200)
 assert.equal((await request('overview',undefined,session)).status,401)
 assert.equal((await request('login',{email:account.email,password})).status,401)
 assert.equal((await request('login',{email:account.email,password:next})).status,200)
 await client.exec('delete from users')
 assert.equal(await mode(),'login')
 const salt=randomBytes(32).toString('hex')
 const old=salt+':'+scryptSync(password,salt,64,{N:32768,maxmem:67108864}).toString('hex')
 await client.exec('delete from admin_setup')
 await db.execute(sql`insert into users(email,password,role) values('legacy@example.org',${old},'ADMIN')`)
 await migrate()
 assert.equal(await mode(),'login')
 assert.equal((await request('login',{email:'legacy@example.org',password})).status,200)
 assert.match((await one(sql`select password from users`)).password,/^scrypt-v2:/)
})
test('unknown public URL serves a real branded noindex 404',async()=>{
 const response=await serve(new Request(origin+'/missing-page'),'missing-page')
 assert.equal(response.status,404)
 assert.equal(response.headers.get('x-robots-tag'),'noindex')
 const text=await response.text()
 assert.match(text,/Page not found/)
 assert.match(text,/href="\/"/)
 assert.doesNotMatch(text,/missing-page/)
})
test.after(async()=>{await client.close()})
