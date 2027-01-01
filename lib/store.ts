import {checkJSON} from './structured'
import {db,isMySQL,one,rows,sql,json,type Tx} from './db'
import {allowed,schemas,kind,type Kind} from './model'
import {randomUUID} from 'node:crypto'
import {z} from 'zod'
export function requireOK(ok:unknown,status=400):asserts ok{if(!ok)throw Object.assign(Error('Request rejected'),{status})}
export type Actor={role:string,email:string,ip:string}
export const mutation=z.strictObject({kind,copyFrom:z.uuid().optional(),id:z.uuid().optional(),version:z.number().int().optional(),data:z.unknown().optional(),trash:z.boolean().optional(),archive:z.boolean().optional(),remove:z.boolean().optional(),restore:z.uuid().optional()})
export async function change(t:Tx,a:Actor,input:unknown,internal=false,snapshot?:any){
 let m=mutation.parse(input)
 if(m.restore){
  requireOK(a.role==='ADMIN',403)
  const r=await one(sql`select * from content_revisions where id=${m.restore}`,t);requireOK(r)
  m={kind:r.kind,id:r.entity_id,data:r.kind==='pages'?(({snapshot,...rest})=>rest)(r.data):r.data,restore:r.id,version:m.version}
 }
 const id=m.id||randomUUID(),k:Kind=m.kind
 const old=await one(sql`select * from records where id=${id} for update`,t)
 requireOK(!old||old.kind===k,409)
 if(k==='site_settings')requireOK(!m.remove,409)
 if(!internal&&!m.restore)requireOK(old?old.version===m.version:!m.version,409)
 if(m.remove)requireOK(old,404)
 if(m.trash!==undefined){
  requireOK(k==='pages'&&old&&old.data.slug!==''&&!m.data&&!m.restore&&!m.remove&&m.archive===undefined,409)
  requireOK(m.trash?!old.data.archived&&old.data.status!=='ARCHIVED':!!old.data.trashed,409)
  m.data={...old.data,archived:m.trash,trashed:m.trash}
 }
 if(m.archive!==undefined){
  requireOK(!old?.data.trashed,409)
  requireOK(old&&!m.remove&&!m.restore&&!m.data,409)
  m.data={...old.data,archived:m.archive}
 }
 const d:any=m.remove?old.data:schemas[k].parse(m.data)
 if(k==='site_settings'&&!internal&&!m.restore){
  for(const snippet of d.snippets||[]){
   if(snippet.type!=='JSON-LD'||!snippet.enabled)continue
   const prior=old?.data.snippets?.find((v:any)=>v.id===snippet.id)
   if(!prior?.enabled||prior.code!==snippet.code||prior.type!==snippet.type||prior.replace!==snippet.replace)requireOK(!checkJSON(snippet.code))
  }
 }
 if(k==='pages'&&d.trashed)requireOK(d.archived,409)
 if(k==='pages' && old?.data.slug==='')requireOK(!m.remove && !d.archived && d.slug==='' && d.status==='PUBLISHED' && !d.publishAt,409)
 if(k==='media'&&(m.remove||d.archived))requireOK(!await one(sql`select 1 from media_usage where asset_id=${id} limit 1`,t),409)
 requireOK(allowed(a.role,k,d,old?.data),403)
 if(k==='media'&&!internal&&!m.restore)requireOK(old&&d.mime===old.data.mime&&d.key===old.data.key&&d.size===old.data.size&&d.width===old.data.width&&d.height===old.data.height,403)
 if(k==='sections'){
  const p=await one(sql`select data from records where id=${d.page} and kind='pages' for update`,t)
  requireOK(p&&(!old||d.page===old.data.page))
  requireOK(a.role==='ADMIN'||p.data.status==='DRAFT',403)
 }
 if(old)await t.execute(sql`insert into content_revisions(id,entity_id,kind,data,version) values(${randomUUID()},${id},${k},${json(snapshot||old.data)},${old.version})`)
 if(m.remove&&k==='pages'&&old.data.trashed){
  requireOK(a.role==='ADMIN',403)
  const children=await rows(sql`select r.id,r.version from records r join page_sections s on r.id=s.id where s.page_id=${id}`,t)
  for(const child of children)await change(t,a,{kind:'sections',id:child.id,version:child.version,remove:true})
 }
 if(m.remove)await t.execute(sql`delete from records where id=${id}`)
 else{
  if(old)await t.execute(sql`update records set data=${json(d)},version=version+1,updated=now() where id=${id}`)
  else await t.execute(sql`insert into records(id,kind,data) values(${id},${k},${json(d)})`)
  if(k==='sections')await t.execute(sql`insert into page_sections values(${id},${d.page},${d.order}) ${isMySQL()?sql`on duplicate key update sort_order=${d.order}`:sql`on conflict(id) do update set sort_order=excluded.sort_order`}`)
  if(k==='projects'){
   await t.execute(sql`delete from project_categories where project_id=${id}`)
   for(const c of d.categories){requireOK(await one(sql`select id from records where id=${c} and kind='categories'`,t));await t.execute(sql`insert into project_categories values(${id},${c})`)}
  }
  if(['pages','projects'].includes(k)){
   await t.execute(sql`delete from redirects where slug=${d.slug}`)
   if(old&&old.data.slug!==d.slug)await t.execute(sql`insert into redirects values(${old.data.slug},${id}) ${isMySQL()?sql`on duplicate key update target=${id}`:sql`on conflict(slug) do update set target=excluded.target`}`)
  }
  if(k!=='media'){
   await t.execute(sql`delete from media_usage where owner_id=${id}`)
   await t.execute(isMySQL()
    ?sql`insert into media_usage select ${id},id from records where kind='media' and locate(id,${JSON.stringify(d)})>0`
    :sql`insert into media_usage select ${id}::uuid,id from records where kind='media' and strpos(${JSON.stringify(d)},id::text)>0`)
  }
 }
 const action=m.remove?'DELETE':m.restore?'RESTORE':d.status==='PUBLISHED'&&old?.data.status!=='PUBLISHED'?'PUBLISH':old?'UPDATE':'CREATE'
 await t.execute(sql`insert into audit_logs(id,actor,action,entity,entity_id,ip) values(${randomUUID()},${a.email},${action},${k},${id},${a.ip})`)
 if(m.copyFrom){
  requireOK(!old&&k==='pages'&&!m.remove&&d.status==='DRAFT')
  for(const row of await rows(sql`select data from records r join page_sections s on s.id=r.id where page_id=${m.copyFrom} order by sort_order`,t))
   await change(t,a,{kind:'sections',data:{...row.data,page:id}})
 }
 return {id,version:old?old.version+1:1}
}
export const save=(a:Actor,m:unknown,internal=false)=>db.transaction(t=>change(t,a,m,internal))
