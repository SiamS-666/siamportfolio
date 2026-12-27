import {sql, type SQL} from 'drizzle-orm'
import {drizzle} from 'drizzle-orm/node-postgres'
import {drizzle as embedded} from 'drizzle-orm/pglite'
import {PGlite} from '@electric-sql/pglite'
import {Pool} from 'pg'
import {connectMySQL} from './mysql'
export {sql}
export const isMySQL=()=>/^mysql:\/\//i.test(process.env.DATABASE_URL||'')
export type Tx={execute:(query:SQL)=>Promise<{rows:any[],rowCount?:number|null}>}
type Database=Tx & {$client:unknown,transaction:<T>(work:(tx:Tx)=>Promise<T>)=>Promise<T>}
function connect():Database{
 if(isMySQL())return connectMySQL(process.env.DATABASE_URL!)
 if(process.env.DATABASE_URL)return drizzle(new Pool({connectionString:process.env.DATABASE_URL,max:5,connectionTimeoutMillis:8000,idleTimeoutMillis:15000}))
 if(!process.env.LOCAL_DB)throw Error('DATABASE_URL required')
 return embedded(new PGlite(process.env.LOCAL_DB))
}
const g=globalThis as typeof globalThis & {siamDB?:ReturnType<typeof connect>}
// Next inspects route modules during a build, before the runtime secrets are available.
export const db=new Proxy({} as ReturnType<typeof connect>,{
 get(_target,key){
  const instance=g.siamDB??=connect()
  const value=Reflect.get(instance,key,instance)
  return typeof value==='function'?value.bind(instance):value
 }
})

export async function rows<T=any>(query:SQL,t:Tx=db):Promise<T[]>{return (await t.execute(query)).rows as T[]}
export async function one(query:SQL,t:Tx=db){return (await rows(query,t))[0]}
export const json=(v:unknown)=>isMySQL()?sql`${JSON.stringify(v)}`:sql`${JSON.stringify(v)}::jsonb`
