import {db,isMySQL,one,sql,type Tx} from './db'
import sharp from 'sharp'
import {S3Client,PutObjectCommand,GetObjectCommand,DeleteObjectCommand} from '@aws-sdk/client-s3'
import {mkdir,writeFile,readFile,unlink} from 'node:fs/promises'
import {randomUUID} from 'node:crypto'
import {requireOK} from './store'
const Bucket=process.env.S3_BUCKET,s3=Bucket?new S3Client({endpoint:process.env.S3_ENDPOINT,region:process.env.AWS_REGION||'auto'}):null
export async function upload(bytes:Buffer,original=false,tx:Tx=db){
 requireOK(bytes.length>0&&bytes.length<=8000000,413)
 const image=sharp(bytes,{limitInputPixels:32000000,failOn:'error'})
 const m=await image.metadata()
 requireOK(['jpeg','png','webp','avif','heif'].includes(m.format||'')&&(m.pages||1)===1)
 const body=original?bytes:await image.rotate().resize({width:2400,height:2400,fit:'inside',withoutEnlargement:true}).webp({quality:86}).toBuffer()
 const {width,height}=await sharp(body).metadata(),key=randomUUID()+'.webp'
 await persist(body,key,'image/webp',tx)
 return {key,width,height,size:body.length,mime:'image/webp',createdAt:new Date().toISOString()}
}
export async function uploadFile(bytes:Buffer,type:string){
 if(!['video/mp4','application/pdf'].includes(type))return upload(bytes)
 requireOK(bytes.length>16&&bytes.length<=8000000,413)
 const pdf=type==='application/pdf'
 requireOK(pdf?bytes.subarray(0,5).toString()==='%PDF-'&&bytes.subarray(-1024).includes('%%EOF'):
 bytes.subarray(4,8).toString()==='ftyp'&&/^(isom|iso[2-9]|mp4[12]|avc1|M4V )$/.test(bytes.subarray(8,12).toString())&&bytes.includes('moov')&&bytes.includes('mdat'))
 const key=randomUUID()+(pdf?'.pdf':'.mp4')
 await persist(bytes,key,type,db)
 return {key,width:1,height:1,size:bytes.length,mime:type,createdAt:new Date().toISOString()}
}
export async function persist(body:Buffer,key:string,mime:string,tx:Tx){
 if(s3)await s3.send(new PutObjectCommand({Bucket,Key:key,Body:body,ContentType:mime}))
 else if(process.env.DATABASE_URL||process.env.MEDIA_STORE==='database'){
  await tx.execute(isMySQL()?sql`insert into studio_files(file_key,body) values(${key},${body})`:sql`insert into studio_files(key,body) values(${key},decode(${body.toString('base64')},'base64'))`)
 }else{await mkdir('storage',{recursive:true});await writeFile('storage/'+key,body)}

}
export async function readAsset(key:string){
 if(s3)return (await s3.send(new GetObjectCommand({Bucket,Key:key}))).Body!.transformToByteArray()
 if(process.env.DATABASE_URL||process.env.MEDIA_STORE==='database'){
  const stored=await one(sql`select body from studio_files where ${isMySQL()?sql`file_key`:sql`key`}=${key}`)
  if(stored)return new Uint8Array(stored.body)
 }
 return readFile('storage/'+key)
}
export async function discard(key:string){
 if(s3)await s3.send(new DeleteObjectCommand({Bucket,Key:key}))
 else if(process.env.DATABASE_URL||process.env.MEDIA_STORE==='database')await db.execute(sql`delete from studio_files where ${isMySQL()?sql`file_key`:sql`key`}=${key}`)
 else await unlink('storage/'+key)
}
