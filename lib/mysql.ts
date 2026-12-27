import {createPool,type PoolConnection,type Pool} from 'mysql2/promise'
import {MySqlDialect} from 'drizzle-orm/mysql-core'
import {type SQL} from 'drizzle-orm'
import type {Tx} from './db'

const dialect=new MySqlDialect()
function executor(connection:PoolConnection|Pool):Tx{
 return {async execute(statement:SQL){
  const {sql,params}=dialect.sqlToQuery(statement)
  // Use server-side parameters for every value, including JSON and binary files.
  const [result]=await connection.execute(sql,params as (string|number|Buffer|Date|boolean|null)[])
  if(!Array.isArray(result))return {rows:[],rowCount:result.affectedRows}
  // MariaDB exposes JSON as text. MySQL decodes JSON columns itself.
  for(const row of result as Record<string,unknown>[]){
   for(const field of ['data','current_data']){
    if(typeof row[field]==='string')row[field]=JSON.parse(row[field])
   }
  }
  return {rows:result,rowCount:result.length}
 }}
}
export function connectMySQL(uri:string){
 const url=new URL(uri)
 if(!url.hostname||!url.username||url.pathname.length<2)throw Error('Missing MySQL connection settings')
 const pool=createPool({uri,connectionLimit:4,connectTimeout:8000,queueLimit:40,
  charset:'utf8mb4_bin',multipleStatements:false,decimalNumbers:true,timezone:'Z'})
 return {
  $client:pool,...executor(pool),
  async transaction<T>(work:(tx:Tx)=>Promise<T>){
   const conn=await pool.getConnection()
   try{
    await conn.beginTransaction()
    const value=await work(executor(conn))
    await conn.commit()
    return value
   }catch(error){
    try{await conn.rollback()}catch{conn.destroy()}
    throw error
   }finally{conn.release()}
  }
 }
}
