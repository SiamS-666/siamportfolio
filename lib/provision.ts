import {Client} from 'pg'

// Only an explicit first-install configuration can connect to the maintenance DB.
// Keep the target a literal in SQL and reject connection parameters that override it.
export function maintenanceUrl(connection:string | undefined,enabled:string | undefined){
 if(enabled!=='true')return
 const url=new URL(connection||'')
 if(!['postgresql:','postgres:'].includes(url.protocol)||!url.hostname||!url.username||
    url.pathname!=='/siam_portfolio'||url.hash||
    [...url.searchParams.keys()].some(key=>!['sslmode','sslrootcert','sslcert','sslkey','channel_binding'].includes(key))){
  throw Error('Expected a direct PostgreSQL connection for siam_portfolio')
 }
 url.pathname='/postgres'
 return url.toString()
}

export async function provisionDatabase(){
 const connectionString=maintenanceUrl(process.env.DATABASE_URL,process.env.AUTO_CREATE_DATABASE)
 if(!connectionString)return
 const admin=new Client({connectionString,connectionTimeoutMillis:8000,statement_timeout:15000})
 try{
  await admin.connect()
  // CREATE DATABASE cannot run in a transaction. Closing the session releases the lock.
  await admin.query('select pg_advisory_lock(20261227,4216)')
  const existing=await admin.query("select datdba=(select oid from pg_roles where rolname=current_user) as owned from pg_database where datname='siam_portfolio'")
  if(!existing.rowCount)await admin.query('CREATE DATABASE siam_portfolio')
  else if(!existing.rows[0].owned)throw Error('Database owner mismatch')
 }finally{
  await admin.end()
 }
}
