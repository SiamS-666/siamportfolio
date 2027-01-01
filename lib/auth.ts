import {previewKey} from './runtime-key'
import {randomUUID,randomBytes,scrypt,timingSafeEqual,createHash,createHmac} from 'node:crypto'
import {audit,checkFactor,factorKey,alertOwner} from './protection'
import {read,write} from './sia-state'
import {sql,db,one,isMySQL} from './db'
import {requireOK} from './store'
import {z} from 'zod'
import type {NextRequest} from 'next/server'
const sha=(s:string)=>createHash('sha256').update(s).digest('hex')
export const token=()=>randomBytes(32).toString('hex')
let running=0
const digest=(p:string,salt:string,parallel:number)=>new Promise<Buffer>((resolve,reject)=>{
 requireOK(running<3,429)
 running++
 scrypt(p,salt,64,{N:32768,r:8,p:parallel,maxmem:67108864},(error,key)=>{running--;error?reject(error):resolve(key)})
})
export async function password(p:string){
 const salt=token()
 return 'scrypt-v2:'+salt+':'+(await digest(p,salt,3)).toString('hex')
}
export async function verifyPassword(p:string,stored?:string){
 const fields=stored?.split(':')||[]
 const legacy=fields.length===2
 const salt=fields.at(-2)||token(), hash=fields.at(-1)||'00'.repeat(64)
 const result=await digest(p,salt,legacy?1:3)
 return /^[0-9a-f]{128}$/.test(hash)&&timingSafeEqual(result,Buffer.from(hash,'hex'))&&!!stored&&(legacy||fields[0]==='scrypt-v2')
}
const email=z.string().trim().toLowerCase().max(254).pipe(z.email())
const setupDigest=()=>{
 const hash=process.env.SETUP_KEY_HASH
 if(hash)return /^[a-f0-9]{64}$/.test(hash)?hash:null
 const key=process.env.SETUP_KEY?.trim()
 return key&&key.length>=32&&key.length<=200?sha(key):null
}
export async function setupStatus(){
 const closed=await one(sql`select exists(select 1 from admin_setup) or exists(select 1 from users where role='ADMIN') as done`)
 return {mode:closed.done?'login':setupDigest()?'setup':'locked',mfa:!!(process.env.ADMIN_TOTP||process.env.EDITOR_TOTP)}
}
export async function initialAdmin(r:NextRequest){
 await limit('setup:'+ip(r),8)
 const b=z.strictObject({email,password:z.string().min(15).max(200).refine(s=>s.trim().length>=15),
  key:z.string().trim().min(1).max(200)}).parse(await r.json())
 requireOK((await setupStatus()).mode==='setup',409)
 const expected=setupDigest()
 requireOK(expected&&timingSafeEqual(Buffer.from(sha(b.key)),Buffer.from(expected)),403)
 const hash=await password(b.password)
 // In concurrent requests only one transaction can claim the singleton.
 await db.transaction(async tx=>{
  if(isMySQL()){
   await tx.execute(sql`insert into admin_setup(singleton) values(1)`)
   requireOK(!await one(sql`select id from users where role='ADMIN' limit 1`,tx),409)
   await tx.execute(sql`insert into users(id,email,password,role) values(${randomUUID()},${b.email},${hash},'ADMIN')`)
   return
  }
  const lock=await one(sql`insert into admin_setup(singleton) values(true) on conflict do nothing returning singleton`,tx)
  requireOK(lock&&!await one(sql`select id from users where role='ADMIN' limit 1`,tx),409)
  const account=await one(sql`insert into users(email,password,role) values(${b.email},${hash},'ADMIN') on conflict do nothing returning id`,tx)
  requireOK(account,409)
 })
}
export const origin=()=>new URL(process.env.APP_URL||'http://localhost:3000').origin
export const secure=()=>origin().startsWith('https:')
export function ip(r:NextRequest){return process.env.TRUST_PROXY==='1'?r.headers.get('x-real-ip')||'unknown':'local'}
export function csrf(r:NextRequest){requireOK(r.headers.get('origin')===origin()&&r.headers.get('x-cms')==='1',403)}
export async function limit(key:string,max:number){
 if(isMySQL()){
  const bucket=sha(key)
  const count=await db.transaction(async tx=>{
   await tx.execute(sql`insert into limits values(${bucket},1,now()+interval 10 minute)
    on duplicate key update n=if(expires<now(),1,n+1),expires=if(expires<now(),now()+interval 10 minute,expires)`)
   return (await one(sql`select n from limits where bucket=${bucket} for update`,tx)).n
  })
  requireOK(count<=max,429)
  return
 }
 const row=await one(sql`insert into limits values(${sha(key)},1,now()+interval '10 minutes') on conflict(key) do update set n=case when limits.expires<now() then 1 else limits.n+1 end,expires=case when limits.expires<now() then now()+interval '10 minutes' else limits.expires end returning n`)
 requireOK(row.n<=max,429)
}
export async function login(r:NextRequest){
 await limit('login:'+ip(r),ip(r)==='local'?45:12)
 const b=z.strictObject({email,password:z.string().min(1).max(200),code:z.string().max(20).optional()}).parse(await r.json())
 await limit('account:'+b.email,10)
 const u=await one(sql`select * from users where email=${b.email.toLowerCase()}`)
 const valid=await verifyPassword(b.password,u?.password)
 try{
 requireOK(valid&&u,401)
 const updated=u.password.startsWith('scrypt-v2:')?u.password:await password(b.password)
 const sid=token()
 await db.transaction(async tx=>{
 requireOK(await one(sql`select id from users where id=${u.id} and password=${u.password} for update`,tx),401)
 await checkFactor(tx,u,b.code,401)
 await audit(tx,u.email,'Signed in',u.id,ip(r))
 await tx.execute(sql`update users set password=${updated},last_login_at=now() where id=${u.id}`)
 const expiry=isMySQL()?sql`now()+interval 8 hour`:sql`now()+interval '8 hours'`
 await tx.execute(sql`insert into sessions values(${sha(sid)},${u.id},${expiry})`)
 })
 await alertOwner('Signed in',u.email).catch(()=>{})
 return sid
 }catch(e:any){
 if(e.status===401&&u){
 await audit(db,u.email,'Failed login',u.id,ip(r))
 try{await limit('alert:'+u.id,1);await alertOwner('Failed login',u.email)}catch{}
 }
 throw e
 }
}
export async function actor(r:NextRequest){
 const u=await one(sql`select email,role from sessions join users on users.id=uid where token=${sha(r.cookies.get('session')?.value||'')} and expires>now()`)
 requireOK(u,401);return {...u,ip:ip(r)}
}
export async function logout(r:NextRequest){await db.execute(sql`delete from sessions where token=${sha(r.cookies.get('session')?.value||'')}`)}
export function sign(slug:string,exp:string){
 const key=previewKey();requireOK(key&&key.length>=32,503)
 return createHmac('sha256',key).update(JSON.stringify([slug,exp])).digest('hex')
}

// Resolve identity from the current session. No profile endpoint accepts a target account.
export async function account(sid?:string){
 if(!sid)return null
 const row=await one(sql`select users.id,email,role,display_name,created_at,last_login_at,password_changed_at,
 (select count(*) from sessions s where s.uid=users.id and s.expires>now()) active_sessions
 from users join sessions on uid=users.id where token=${sha(sid)} and expires>now()`)
 if(!row)return null
 return {photo:String((await read('avatar:'+row.id))?.photo||''),email:String(row.email),role:String(row.role),name:String(row.display_name||''),
  created:row.created_at?new Date(row.created_at).toISOString():null,
  lastLogin:row.last_login_at?new Date(row.last_login_at).toISOString():null,
  changed:row.password_changed_at?new Date(row.password_changed_at).toISOString():null,
  sessions:Number(row.active_sessions),mfa:!!process.env[row.role+'_TOTP']||!!(await read(factorKey(row.id)))?.secret}
}
export type Account=NonNullable<Awaited<ReturnType<typeof account>>>
export async function editAccount(r:NextRequest){
 const sid=sha(r.cookies.get('session')?.value||'')
 const u=await one(sql`select users.id,role,password from users join sessions on uid=users.id where token=${sid} and expires>now()`)
 requireOK(u,401)
 const body=z.discriminatedUnion('action',[
  z.strictObject({action:z.literal('photo'),photo:z.string().max(145000).regex(/^(?:data:image\/(?:webp|jpeg|png);base64,[A-Za-z0-9+/]+=*)?$/)}),
  z.strictObject({action:z.literal('name'),name:z.string().trim().min(1).max(80).regex(/^[^\x00-\x1f\x7f]+$/)}),
  z.strictObject({action:z.literal('revoke')}),
  z.strictObject({action:z.literal('password'),current:z.string().min(1).max(200),next:z.string().min(15).max(200).refine(x=>x.trim().length>=15),code:z.string().max(20).optional()})
 ]).parse(await r.json())
 if(body.action==='photo'){
  await limit('avatar:'+u.id,20)
  let photo=''
  if(body.photo){
   const sharp=(await import('sharp')).default
   try{
    const image=sharp(Buffer.from(body.photo.split(',')[1],'base64'),{limitInputPixels:512*512,failOn:'error'})
    const meta=await image.metadata()
    requireOK(['webp','jpeg','png'].includes(meta.format||''))
    photo='data:image/webp;base64,'+(await image.rotate().resize(192,192).webp({quality:86}).toBuffer()).toString('base64')
   }catch{requireOK(false,422)}
  }
  await write(db,'avatar:'+u.id,{photo})
 }else if(body.action==='name'){
  await db.execute(sql`update users set display_name=${body.name} where id=${u.id}`)
 }else if(body.action==='revoke'){
  await db.execute(sql`delete from sessions where uid=${u.id} and token<>${sid}`)
 }else{
  await limit('change-password:'+u.id,6)
  requireOK(await verifyPassword(body.current,u.password),403)
  requireOK(body.next!==body.current,422)
  const hash=await password(body.next)
  await db.transaction(async tx=>{
   const changed=await one(sql`select id from users
    where id=${u.id} and password=${u.password}
    and exists(select 1 from sessions where uid=${u.id} and token=${sid} and expires>now()) for update`,tx)
   requireOK(changed,401)
   await checkFactor(tx,u,body.code)
   await audit(tx,'self','Password changed',u.id,ip(r))
   await tx.execute(sql`update users set password=${hash},password_changed_at=now() where id=${u.id}`)
   await tx.execute(sql`delete from sessions where uid=${u.id}`)
  })
  await alertOwner('Password changed',u.id).catch(()=>{})
  return {signedOut:true}
 }
 return {profile:await account(r.cookies.get('session')?.value)}
}
