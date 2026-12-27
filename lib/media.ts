import sharp from 'sharp'
import {S3Client,PutObjectCommand,GetObjectCommand,DeleteObjectCommand} from '@aws-sdk/client-s3'
import {mkdir,writeFile,readFile,unlink} from 'node:fs/promises'
import {randomUUID} from 'node:crypto'
import {requireOK} from './store'
const Bucket=process.env.S3_BUCKET,s3=Bucket?new S3Client({endpoint:process.env.S3_ENDPOINT,region:process.env.AWS_REGION||'auto'}):null
export async function upload(bytes:Buffer,original=false){
 requireOK(bytes.length>0&&bytes.length<=8000000,413)
 const image=sharp(bytes,{limitInputPixels:32000000,failOn:'error'})
 const m=await image.metadata()
 requireOK(['jpeg','png','webp','avif','heif'].includes(m.format||'')&&(m.pages||1)===1)
 const body=original?bytes:await image.rotate().resize({width:2400,height:2400,fit:'inside',withoutEnlargement:true}).webp({quality:86}).toBuffer()
 const {width,height}=await sharp(body).metadata(),key=randomUUID()+'.webp'
 if(s3)await s3.send(new PutObjectCommand({Bucket,Key:key,Body:body,ContentType:'image/webp'}))
 else{await mkdir('storage',{recursive:true});await writeFile('storage/'+key,body)}
 return {key,width,height,size:body.length,mime:'image/webp',createdAt:new Date().toISOString()}
}
export async function readAsset(key:string){return s3?(await s3.send(new GetObjectCommand({Bucket,Key:key}))).Body!.transformToByteArray():readFile('storage/'+key)}
export async function discard(key:string){if(s3)await s3.send(new DeleteObjectCommand({Bucket,Key:key}));else await unlink('storage/'+key)}
