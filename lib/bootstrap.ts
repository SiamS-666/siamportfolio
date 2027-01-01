import {prepareSia} from './sia-state'
import {editorialDefaults} from './editorial'
import {indexFinishedPages} from './indexing-migration'
import {migrateContact} from './contact-number'
import {seedJournal} from './seed-journal'
import {provisionDatabase} from './provision'
import {readFileSync as read,readdirSync} from 'node:fs'
import {randomUUID,randomBytes} from 'node:crypto'
import {db,isMySQL,one,sql,json,type Tx} from './db'
import {change,requireOK} from './store'
import {password} from './auth'
import {blank,portrait,schemas} from './model'
import {upload} from './media'
import {template} from './template'
import {usePreviewKey} from './runtime-key'

const versions=['001','002','003','004']
async function migrate(tx:Tx){
 await tx.execute(sql`select pg_advisory_xact_lock(20261227,4217)`)
 await tx.execute(sql`create table if not exists studio_migrations(version text primary key, applied_at timestamptz not null default now())`)
 for(const version of versions){
  if(await one(sql`select 1 from studio_migrations where version=${version}`,tx))continue
  const body=read('migrations/'+version+'.sql','utf8')
  // Only trusted, versioned DDL files. Preserve nested trigger bodies.
  await tx.execute(sql.raw('DO $studio$ BEGIN EXECUTE $ddl$'+body+'$ddl$; END $studio$;'))
  await tx.execute(sql`insert into studio_migrations(version) values(${version})`)
 }
}
async function firstImport(tx:Tx){
 const asset=await upload(read('templates/siam-samin.webp'),true,tx)
 const imported:{id:string,kind:string,data:unknown}[]=[
  {id:portrait,kind:'media',data:schemas.media.parse({...asset,title:'Siam Samin',alt:'Siam Samin, SEO consultant in Bangladesh',x:.5,y:.5})},
  {id:randomUUID(),kind:'site_settings',data:schemas.site_settings.parse({...blank('site_settings'),title:'Siam Samin'})}
 ]
 const files=readdirSync('templates',{recursive:true,encoding:'utf8'}).map(x=>x.replaceAll('\\','/')).filter(x=>x==='index.html'||x.endsWith('/index.html'))
 requireOK(files.includes('index.html'))
 for(const file of files){
  if(servicePages.some(page=>file===page.slug+'/index.html'))continue // Imported once for both new and existing sites below.
  const {data,sections}=template(file)
  const page=randomUUID()
  imported.push({id:page,kind:'pages',data:schemas.pages.parse({...data,status:'PUBLISHED'})})
  for(const b of sections)imported.push({id:randomUUID(),kind:'sections',data:schemas.sections.parse({...b,page})})
 }
 if(isMySQL()){
  for(let i=0;i<imported.length;i+=20){
   const batch=imported.slice(i,i+20).map(r=>sql`(${r.id},${r.kind},${json(r.data)})`)
   await tx.execute(sql`insert into records(id,kind,data) values ${sql.join(batch,sql`,`)}`)
  }
  await tx.execute(sql`insert into page_sections select id,json_unquote(json_extract(data,'$.page')),cast(json_unquote(json_extract(data,'$.order')) as signed) from records where kind='sections'`)
  await tx.execute(sql`insert into media_usage select id,${portrait} from records where kind<>'media' and locate(${portrait},cast(data as char character set utf8mb4))>0`)
  await tx.execute(sql`insert into audit_logs(id,actor,action,entity,entity_id,ip) select uuid(),'seed',case when json_unquote(json_extract(data,'$.status'))='PUBLISHED' then 'PUBLISH' else 'CREATE' end,kind,id,'local' from records`)
  return
 }
 // Batch the import to minimize round trips to remote PostgreSQL.
 await tx.execute(sql`insert into records(id,kind,data) select * from jsonb_to_recordset(${json(imported)}) as input(id uuid,kind text,data jsonb)`)
 await tx.execute(sql`insert into page_sections select id,(data->>'page')::uuid,(data->>'order')::int from records where kind='sections'`)
 await tx.execute(sql`insert into media_usage select id,${portrait}::uuid from records where kind<>'media' and strpos(data::text,${portrait}::text)>0`)
 await tx.execute(sql`insert into audit_logs(actor,action,entity,entity_id,ip) select 'seed',case when data->>'status'='PUBLISHED' then 'PUBLISH' else 'CREATE' end,kind,id,'local' from records`)
}
// MySQL DDL implicitly commits. Run only idempotent DDL before the seed transaction.
async function migrateMySQL(){
 await db.execute(sql`create table if not exists studio_migrations(version varchar(40) primary key,applied_at timestamp default current_timestamp) engine=InnoDB`)
 if(await one(sql`select version from studio_migrations where version='mysql-001'`))return
 const statements=read('migrations/mysql-001.sql','utf8').split(';').map(s=>s.trim()).filter(Boolean)
 for(const ddl of statements)await db.execute(sql.raw(ddl+' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin'))
 await db.execute(sql`insert into studio_migrations(version) values('mysql-001') on duplicate key update version='mysql-001'`)
}
const servicePages=[
 {slug:'services/technical-seo',version:'service-technical-seo-v1',title:'Technical SEO services in Bangladesh'},
 {slug:'services/on-page-seo',version:'service-on-page-seo-v1',title:'On-Page & Content SEO in Bangladesh'}
]
async function publishService(tx:Tx,{slug,version,title}:typeof servicePages[number]){
 requireOK(await one(sql`select id from studio_state where id=true for update`,tx))
 if(await one(sql`select version from studio_migrations where version=${version}`,tx))return
 // Respect previous edits, deleted pages and redirects on subsequent deployments.
 if(!await one(sql`select id from records where slug=${slug}`,tx)
    && !await one(sql`select target from redirects where slug=${slug}`,tx)){
  const {data,sections}=template(slug+'/index.html')
  const actor={role:'ADMIN',email:'service-setup',ip:'local'}
  const page=await change(tx,actor,{kind:'pages',data:{...data,title,format:'service',status:'PUBLISHED'}},true)
  for(const block of sections)await change(tx,actor,{kind:'sections',data:{...block,page:page.id}},true)
 }
 await tx.execute(sql`insert into studio_migrations(version) values(${version})`)
}
async function prepare(){
 if(isMySQL())await migrateMySQL()
 else await provisionDatabase()
 const key=await db.transaction(async tx=>{
  if(isMySQL()){
   requireOK(await one(sql`select version from studio_migrations where version='mysql-001' for update`,tx))
  }else await migrate(tx)
  const prior=await one(sql`select preview_key from studio_state where id=true`,tx)
  if(prior){await migrateContact(tx);await indexFinishedPages(tx);return prior.preview_key}
  if(!await one(sql`select 1 from records limit 1`,tx))await firstImport(tx)
  await migrateContact(tx)
  await indexFinishedPages(tx)
  const next=randomBytes(32).toString('hex')
  await tx.execute(sql`insert into studio_state(id,preview_key) values(true,${next})`)
  return next
 })
 usePreviewKey(key)
 await prepareSia().catch(()=>console.error("Sia storage unavailable. Check database permissions."))
 await db.transaction(async t=>{await one(sql`select id from studio_state where id=true for update`,t);await editorialDefaults(t)}).catch(()=>console.error("Editorial defaults rolled back"))
 for(const service of servicePages){
  await db.transaction(tx=>publishService(tx,service)).catch(()=>console.error('Service import rolled back',service.slug))
 }
 // Isolate the optional demo import so an asset failure cannot take the portfolio offline.
 try {
  await db.transaction(async tx=>{
   requireOK(await one(sql`select id from studio_state where id=true for update`,tx))
   await seedJournal(tx)
  })
 } catch {
  console.error('Blog import rolled back. Check article templates, media and database permissions before restart.')
 }
}
const state=globalThis as typeof globalThis & {studioReady?:Promise<void>,studioRetry?:number}
export function initialize(){
 if((state.studioRetry||0)>Date.now())return Promise.reject(Error('Database unavailable'))
 return state.studioReady??=prepare().catch(error=>{
  state.studioReady=undefined
  state.studioRetry=Date.now()+5000
  const code=error?.cause?.code||error?.code
  console.error('Studio initialization failed',typeof code==='string'&&/^[A-Z0-9_]{3,35}$/.test(code)?code:'Check database, permissions and templates')
  throw Error('Studio initialization failed')
 })
}
export async function seedEditor(){
 const email=process.env.EDITOR_EMAIL?.toLowerCase(),p=process.env.EDITOR_PASSWORD
 if(!email||await one(sql`select id from users where email=${email}`))return
 requireOK(p&&p.length>=15&&p.length<=200)
 if(isMySQL()){
  await db.execute(sql`insert into users(id,email,password,role) values(${randomUUID()},${email},${await password(p)},'EDITOR')`)
  return
 }
 await db.execute(sql`insert into users(email,password,role) values(${email},${await password(p)},'EDITOR') on conflict(email) do nothing`)
}
