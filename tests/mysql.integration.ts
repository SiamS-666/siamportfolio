// Run only against a disposable, empty local database named portfolio_test.
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {NextRequest} from 'next/server'
import {blank,portrait} from '../lib/model'
const uri=new URL(process.env.MYSQL_TEST_URL||'')
if(uri.protocol!=='mysql:'||uri.hostname!=='127.0.0.1'||uri.pathname!=='/portfolio_test')throw Error('Use a local portfolio_test database')
process.env.DATABASE_URL=uri.href
for(const name of ['S3_BUCKET','SETUP_KEY_HASH','ADMIN_TOTP','EDITOR_TOTP'])delete process.env[name]
const origin=process.env.APP_URL='https://studio.example.org'
const key=process.env.SETUP_KEY=randomBytes(32).toString('hex')
const {db,sql,one}=await import('../lib/db')
const {initialize}=await import('../lib/bootstrap')
const {GET,POST}=await import('../app/api/cms/[action]/route')
const {save}=await import('../lib/store')
const {serve}=await import('../lib/render')
const {readAsset,upload}=await import('../lib/media')
let cookie=''
async function request(path:string,body?:object){
 const r=new NextRequest(origin+'/api/cms/'+path,{method:body?'POST':'GET',headers:{'Content-Type':'application/json','X-CMS':'1',origin,cookie},body:body?JSON.stringify(body):undefined})
 return (body?POST:GET)(r,{params:Promise.resolve({action:path.split('?')[0]})})
}
async function get(path:string){
 const r=await request(path)
 assert.equal(r.status,200,path)
 return r.json()
}
try{
 assert.equal((await one(sql`select count(*) n from information_schema.tables where table_schema=database()`)).n,0)
 await initialize()
 const user={email:'owner@example.org',password:randomBytes(28).toString('hex')}
 assert.equal((await request('setup',{...user,key:'wrong'})).status,403)
 const attempts=await Promise.all([request('setup',{...user,key}),request('setup',{...user,key})])
 assert.deepEqual(attempts.map(r=>r.status).sort(),[200,409])
 const login=await request('login',user)
 assert.equal(login.status,200)
 cookie=login.headers.get('set-cookie')!.split(';')[0]
 assert.equal((await get('overview')).user.role,'ADMIN')
 assert.equal((await get('list?kind=pages')).length,11)
 const actor={role:'ADMIN',email:user.email,ip:'local'}
 const data={...blank('pages'),slug:'qa-one',title:'Site QA 🌍',status:'PUBLISHED'}
 const record=await save(actor,{kind:'pages',data})
 const edited=await save(actor,{kind:'pages',...record,data:{...data,slug:'qa-two'}})
 await assert.rejects(save(actor,{kind:'pages',...record,data}))
 const block={...blank('sections',record.id),title:'QA',items:[{title:'Image',body:'',url:'',image:portrait}]}
 const section=await save(actor,{kind:'sections',data:block})
 await save(actor,{kind:'sections',...section,data:{...block,order:3}})
 assert.equal((await get('list?kind=sections&parent='+record.id))[0].data.order,3)
 assert.equal((await get('list?kind=pages&q=site%20qa'))[0].data.title,data.title)
 assert.equal((await get('history?id='+record.id))[0].current_data.slug,'qa-two')
 assert.ok((await get('audit')).length>0)
 assert.equal((await serve(new Request(origin+'/qa-one'),'qa-one')).status,308)
 const bytes=readFileSync('templates/siam-samin.webp')
 const file=await upload(bytes,true)
 delete (globalThis as {studioReady?:unknown}).studioReady
 await initialize()
 assert.equal((await get('list?kind=pages')).length,12)
 assert.equal((await one(sql`select version from records where id=${record.id}`)).version,edited.version)
 assert.deepEqual(Buffer.from(await readAsset(file.key)),bytes)
 assert.equal((await get('access')).mode,'login')
 console.log('MySQL integration passed')
}finally{
 await (db.$client as {end():Promise<void>}).end()
}
