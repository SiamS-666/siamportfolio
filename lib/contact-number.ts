import { one, rows, sql, type Tx } from './db'
import { change } from './store'

// Replace the former public contact number, preserving local/international
// prefixes, spacing and existing URL query parameters.
export function refreshContact(text: string) {
 return text.replace(/(?<!\d)(?:\+?88[ -]?)?0?[ -]?1751[ -]?946662(?!\d)/g,
  match => match.replace(/1751([ -]?)946662/, (_, separator) => '1701' + separator + '336464'))
}

export async function migrateContact(tx: Tx) {
 const version='contact-20261228'
 if(await one(sql`select version from studio_migrations where version=${version}`,tx))return
 // Update current public content, including working drafts and custom site links.
 // Leave private enquiries, accounts, media files and historic revisions intact.
 const records=await rows(sql`select id,kind,version,data from records where kind in ('pages','sections','projects','site_settings','categories') order by id for update`,tx)
 for(const record of records){
  const before=JSON.stringify(record.data)
  const after=refreshContact(before)
  if(before!==after)await change(tx,{role:'ADMIN',email:'contact-update',ip:'local'},{
   id:record.id,kind:record.kind,version:record.version,data:JSON.parse(after)
  },true)
 }
 await tx.execute(sql`insert into studio_migrations(version) values(${version})`)
}
