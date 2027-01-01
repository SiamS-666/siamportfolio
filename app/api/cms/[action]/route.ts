import {serve} from '../../../../lib/render'
import {security,dailyBackup} from '../../../../lib/security'
import {owner} from '../../../../lib/protection'
import {restoreChats} from '../../../../lib/sia-state'
import {chatRequest,siaAdmin,maintainSia} from '../../../../lib/sia'
import {after} from 'next/server'
import {importArchive,snapshot,backups,archive,restoreSource,removeBackup} from '../../../../lib/backups'
import {workspace,documentFor,writeDocument,manage} from '../../../../lib/studio'
import {initialize} from '../../../../lib/bootstrap'
import {NextRequest,NextResponse} from 'next/server'
import {revalidatePath} from 'next/cache'
import {z} from 'zod'
import {db,isMySQL,rows,one,sql,json} from '../../../../lib/db'
import {change,mutation,save,requireOK} from '../../../../lib/store'
import {actor,csrf,login,logout,ip,sign,limit,secure,setupStatus,initialAdmin,editAccount} from '../../../../lib/auth'
import {kind,schemas} from '../../../../lib/model'
import {uploadFile,discard} from '../../../../lib/media'
const ok=(v:any)=>NextResponse.json(v,{headers:{'Cache-Control':'no-store'}})
// Enforce the byte ceiling even on streamed requests without Content-Length.
async function bounded(r:NextRequest,max:number){
 requireOK(Number(r.headers.get('content-length')||0)<=max,413)
 const reader=r.body?.getReader()
 requireOK(reader)
 const chunks:Uint8Array[]=[]
 let n=0
 while(true){
  const {done,value}=await reader.read()
  if(done)break
  n+=value.length
  if(n>max){void reader.cancel();requireOK(false,413)}
  chunks.push(value)
 }
 return new NextRequest(r.url,{method:'POST',headers:r.headers,body:new Uint8Array(Buffer.concat(chunks))})
}
async function run(r:NextRequest,ctx:{params:Promise<{action:string}>}){
 const {action}=await ctx.params,q=r.nextUrl.searchParams,post=r.method==='POST'
 if(!process.env.DATABASE_URL&&!process.env.LOCAL_DB){
  if(!post&&action==='access')return ok({mode:'offline',mfa:false})
  if(!post&&action==='overview')return NextResponse.json({error:'Studio unavailable'},{status:401,headers:{'Cache-Control':'no-store'}})
  return NextResponse.json({error:'Studio is not configured'},{status:503})
 }
 if(post){
  csrf(r)
  if(['login','setup','profile','inquiry','security','sia-chat'].includes(action)){
   requireOK(r.headers.get('content-type')?.split(';')[0]==='application/json',400)
   r=await bounded(r,action==='sia-chat'?60000:action==='inquiry'?32000:action==='profile'?150000:8192)
  }
 }
 try{await initialize()}catch{
  if(!post&&action==='access')return ok({mode:'offline',mfa:false})
  if(!post&&action==='overview')return NextResponse.json({error:'Studio unavailable'},{status:401})
  return NextResponse.json({error:'Studio unavailable'},{status:503})
 }
 if(!post&&action==='access')return ok(await setupStatus())
 if(post){
  requireOK(Number(r.headers.get('content-length')||0)<12000000,413)
  if(action==='profile'){
   const result=await editAccount(r)
   const res=ok(result)
   if(result.signedOut)res.cookies.set('session','',{path:'/',httpOnly:true,secure:secure(),sameSite:'strict',maxAge:0})
   return res
  }
  if(action==='setup'){await initialAdmin(r);return ok({success:true})}
  if(action==='login'||action==='logout'){
   const sid=action==='login'?await login(r):(await logout(r),'')
   const res=ok({success:true});res.cookies.set('session',sid,{path:'/',httpOnly:true,secure:secure(),sameSite:'strict',maxAge:sid?28800:0});return res
  }
  if(action==='sia-chat'){
   requireOK(r.headers.get('content-type')?.startsWith('application/json')&&Number(r.headers.get('content-length')||0)<=60000,413)
   const result=await chatRequest(await r.json(),ip(r))
   after(()=>maintainSia().catch(()=>{}))
   return ok(result)
  }
  if(action==='inquiry'){
   await limit('contact:'+ip(r),8)
   const b=z.record(z.string().max(50),z.string().max(1500)).parse(await r.json())
   requireOK(!b.trap&&Object.keys(b).length<=25)
   await save({role:'ADMIN',email:'visitor',ip:ip(r)},{kind:'inquiries',data:{receivedAt:new Date().toISOString(),title:b.name,email:b.email,message:z.string().trim().min(1).parse(b.message||b.goal),read:false,details:b}})
   return ok({received:true})
  }
 }
 const user=await actor(r),admin=user.role==='ADMIN'
 if(post)r=await bounded(r,12000000)
 if(action==='security')return ok(await security(r,user))
 if(admin&&['import','restore-backup','remove-backup','save','sia'].includes(action)&&post){
   const main=await owner()
   const isOwner=main&&(await one(sql`select email from users where id=${main}`))?.email===user.email
   if(action==='save'){
     if(!isOwner)requireOK(!(await r.clone().json()).some((m:any)=>m.kind==='site_settings'||m.restore),403)
   }else if(action==='sia'){
     if(!isOwner)requireOK((await r.clone().json()).action!=='settings',403)
   }else requireOK(isOwner,403)
 }
 if(action==='sia'){
  requireOK(admin,403)
  const result=await siaAdmin(user,post?await r.json():undefined)
  if(!post)after(()=>maintainSia().catch(()=>{}))
  return ok(result)
 }
 if(!post){
  if(action==='workspace'){if(admin)try{after(()=>dailyBackup().catch(()=>{}))}catch{};return ok(await workspace(user))}
  if(action==='document')return ok(await documentFor(q.get('id')||''))
  if(action==='overview'&&isMySQL())return ok({user,counts:await rows(sql`
   select kind,count(*) as total,
    sum(case when json_unquote(json_extract(data,'$.status'))='DRAFT' then 1 else 0 end) as drafts,
    sum(case when json_unquote(json_extract(data,'$.read'))='false' then 1 else 0 end) as unread,
    sum(cast(json_unquote(json_extract(data,'$.size')) as unsigned)) as bytes
   from records group by kind`)})
  if(action==='overview')return ok({user,counts:await rows(sql`select kind,count(*)::int as total,count(*) filter(where data->>'status'='DRAFT')::int as drafts,count(*) filter(where data->>'read'='false')::int as unread,sum((data->>'size')::bigint) as bytes from records group by kind`)})
  if(action==='preview'){
   const slug=q.get('slug')||'',exp=String(Date.now()+900000)
   return ok({url:'/preview?'+new URLSearchParams({slug,exp,token:sign(slug,exp)})})
  }
  if(action==='list'){
   const k=kind.parse(q.get('kind'));requireOK(admin||!['inquiries','site_settings'].includes(k),403)
   const page=z.coerce.number().int().min(1).max(100000).parse(q.get('page')||1),filter=q.get('filter')||'',parent=q.get('parent')||''
   if(isMySQL())return ok(await rows(sql`select r.*,count(*) over() as total,
    (select count(*) from media_usage where asset_id=r.id) as uses from records r
    where kind=${k} and lower(json_unquote(json_extract(data,'$.title'))) like lower(${'%'+(q.get('q')||'').slice(0,100)+'%'})
    and (${parent}='' or json_unquote(json_extract(data,'$.page'))=${parent})
    and (${filter}='' or json_unquote(json_extract(data,'$.status'))=${filter}
     or (${filter}='archived' and json_unquote(json_extract(data,'$.archived'))='true')
     or (${filter}='unread' and json_unquote(json_extract(data,'$.read'))='false'))
    order by cast(json_unquote(json_extract(data,'$.order')) as signed),id limit 50 offset ${sql.raw(String((page-1)*50))}`))
   return ok(await rows(sql`select *,count(*) over()::int as total,(select count(*) from media_usage where asset_id=r.id)::int as uses from records r where kind=${k} and data->>'title' ilike ${'%'+(q.get('q')||'').slice(0,100)+'%'} and (${parent}='' or data->>'page'=${parent}) and (${filter}='' or data->>'status'=${filter} or (${filter}='archived' and data->>'archived'='true') or (${filter}='unread' and data->>'read'='false')) order by (data->>'order')::int,id limit 50 offset ${(page-1)*50}`))
  }
  requireOK(admin,403)
  if(action==='schema-output'){
   const row=await one(sql`select slug from records where id=${z.uuid().parse(q.get('id'))} and kind in ('pages','projects')`)
   requireOK(row,404)
   const response=await serve(r,row.slug,undefined,true)
   if(!response.headers.get('content-type')?.includes('application/json'))return ok({unavailable:true})
   return ok(await response.json())
  }
  if(action==='backups')return ok(await backups())
  if(action==='download'){
   const id=z.uuid().parse(q.get('id'))
   return new Response(new Uint8Array(await archive(id)),{headers:{'Content-Type':'application/gzip','Content-Disposition':'attachment; filename="siam-'+id+'.json.gz"','Cache-Control':'private,no-store'}})
  }
  if(action==='history')return ok(await rows(sql`select h.*,(select data from records r where r.id=h.entity_id) as current_data from content_revisions h where (${q.get('id')||''}='' or ${isMySQL()?sql`entity_id`:sql`entity_id::text`}=${q.get('id')||''}) order by created_at desc limit 100`))
  if(action==='audit')return ok(await rows(sql`select * from audit_logs order by created_at desc limit 150`))
  if(action==='export')return ok({format:1,records:await rows(sql`select * from records`),revisions:await rows(sql`select * from content_revisions`)})
  return missing()
 }
 let result:any
 if(action==='document'){
  const b=await r.json()
  result=await writeDocument(user,b,r)
  if(b.intent==='preview')return ok(result)
 }else if(action==='manage')result=await manage(user,await r.json())
 else if(action==='upload'){
  await limit('upload:'+user.email,30)
  const f=await r.formData(),file=f.get('file'),id=f.get('id')
  requireOK(file instanceof File&&file.size<=8000000)
  const old=id?await one(sql`select * from records where kind='media' and id=${z.uuid().parse(id)}`):null
  requireOK(!id||old&&admin,403)
  if(old)requireOK(old.data.mime===(file.type.startsWith('image/')?'image/webp':file.type))
  const info=await uploadFile(Buffer.from(await file.arrayBuffer()),file.type)
  try{result=await save(user,{kind:'media',id:old?.id,version:old?.version,data:{title:file.name,alt:'',x:.5,y:.5,...old?.data,...info}},true)}catch(e){await discard(info.key);throw e}
 }else if(action==='save'){
  const batch=z.array(mutation).min(1).max(150).parse(await r.json())
  result=await db.transaction(async t=>{const out=[];for(const m of batch)out.push(await change(t,user,m));return out})
 }else if(action==='backup'||action==='remove-backup'){
  requireOK(admin,403)
  if(action==='backup')return ok(await snapshot('Manual'))
  await removeBackup((await r.json()).id)
  return ok({removed:true})
 }else if(action==='import'||action==='restore-backup'){
  requireOK(admin,403)
  const saved=action==='restore-backup'
  const compressed=!saved&&r.headers.get('content-type')?.startsWith('multipart/form-data')
  const source=saved?await restoreSource((await r.json()).id):compressed?await importArchive((await r.formData()).get('archive')):await r.json()
  const b=z.object({format:z.literal(1),records:z.array(z.object({id:z.uuid(),kind,data:z.unknown()})),revisions:z.array(z.object({id:z.uuid(),kind,entity_id:z.uuid(),data:z.unknown(),version:z.number().int(),created_at:z.string()}))}).parse(source)
  if(!saved)await snapshot('Before import')
  await db.transaction(async t=>{
   const order=['media','categories','site_settings','pages','projects','sections','inquiries']
   for(const m of b.records.sort((a,b)=>order.indexOf(a.kind)-order.indexOf(b.kind))){
    if(m.kind==='site_settings'){const old=await one(sql`select id from records where kind='site_settings'`,t);if(old)m.id=old.id
     const settings=schemas.site_settings.parse(m.data)
     m.data={...settings,snippets:settings.snippets?.map(s=>({...s,enabled:false}))}
    }
    await change(t,user,m,true)
   }
   if(saved||compressed)await restoreChats(t,source.chats)
   if(saved||compressed)for(const redirect of source.redirects||[]){
    if(!await one(sql`select id from records where slug=${redirect.slug}`,t))
     await t.execute(sql`insert into redirects(slug,target) values(${redirect.slug},${redirect.target}) ${isMySQL()?sql`on duplicate key update target=values(target)`:sql`on conflict(slug) do update set target=excluded.target`}`)
   }
   for(const v of b.revisions)await t.execute(sql`insert into content_revisions values(${v.id},${v.entity_id},${v.kind},${json((v.kind==='pages'?schemas.pages.extend({snapshot:z.array(schemas.sections).optional()}):schemas[v.kind]).parse(v.data))},${v.version},${isMySQL()?new Date(v.created_at):v.created_at}) ${isMySQL()?sql`on duplicate key update id=id`:sql`on conflict do nothing`}`)
  });result={imported:b.records.length}
 }else if(action==='cleanup'){
  requireOK(admin,403)
  const unused=await rows(sql`select id,version from records where kind='media' and ${isMySQL()?sql`json_unquote(json_extract(data,'$.archived'))`:sql`data->>'archived'`}='true' and not exists(select 1 from media_usage where asset_id=records.id)`)
  await db.transaction(async t=>{for(const m of unused)await change(t,user,{...m,kind:'media',remove:true})})
  result={removed:unused.length}
 }else return missing()
 revalidatePath('/','layout');return ok(result)
}
const missing=()=>new Response(null,{status:404})
export async function GET(r:NextRequest,c:{params:Promise<{action:string}>}){
 try{return await run(r,c)}catch(e:any){
 const code=e.status||(['23503','23505','ER_DUP_ENTRY','ER_ROW_IS_REFERENCED_2','ER_NO_REFERENCED_ROW_2','ER_LOCK_DEADLOCK'].includes(e.cause?.code||e.code)?409:e instanceof z.ZodError?422:400)
 return NextResponse.json({error:e instanceof z.ZodError?e.issues.slice(0,3).map(x=>x.path.join('.')+' '+x.message).join(', '):({401:'Sign in again or check credentials',403:'Permission denied',502:'Connection failed. Check saved credentials, provider limits and sender verification.',409:'Conflict or dependency. Reload before retrying.',429:'Rate limit reached'} as any)[code]||'Request failed'},{status:code,headers:{'Cache-Control':'no-store'}})
 }}
export const POST=GET
