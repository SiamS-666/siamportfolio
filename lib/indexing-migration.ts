import {one,rows,sql,type Tx} from './db'
import {change} from './store'

// One-time approved indexing change for the finished About and Contact pages.
// Subsequent changes through the CMS remain authoritative.
export async function indexFinishedPages(tx:Tx){
 const version='index-about-contact-20261229'
 if(await one(sql`select version from studio_migrations where version=${version}`,tx))return
 const records=await rows(sql`select id,kind,version,data from records where kind='pages' and slug in ('about','contact') for update`,tx)
 for(const r of records){
  if(!/\bnoindex\b/i.test(r.data.seo.robots))continue
  const data={...r.data,seo:{...r.data.seo,robots:r.data.seo.robots.replace(/\bnoindex\b/gi,'index')}}
  await change(tx,{role:'ADMIN',email:'seo-update',ip:'local'},{id:r.id,kind:r.kind,version:r.version,data},true)
 }
 await tx.execute(sql`insert into studio_migrations(version) values(${version})`)
}
