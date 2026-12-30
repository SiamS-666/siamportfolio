import {serve} from '../../lib/render'
import {initialize} from '../../lib/bootstrap'
import {missingPage} from '../../lib/not-found'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'
export const dynamic='force-dynamic'
// With no database configured only the bundled public portfolio is available.
// Never fall back to a template on an outage of an already configured site.
async function preview(slug:string){
 if(slug==='static'||slug.startsWith('static/'))return missingPage()
 if(!/^[a-zA-Z0-9_./-]*$/.test(slug)||slug.split('/').some(v=>v.startsWith('.')))return missingPage()
 const types:Record<string,string>={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.webp':'image/webp','.png':'image/png'}
 const file=extname(slug)?slug:(slug?slug+'/':'')+'index.html'
 const type=types[extname(file)]
 if(!type)return missingPage()
 try{
  const bytes=await readFile('templates/'+file)
  const headers={'Content-Type':type,'X-Robots-Tag':'noindex, nofollow','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}
  if(type.startsWith('text/html')){
   const base='/'+file.slice(0,-10)
   return new Response(bytes.toString().replace(/<head>/i,'<head><base href="'+base+'">'),{headers})
  }
  return new Response(new Uint8Array(bytes),{headers})
 }catch{return missingPage()}
}
// Only anonymous portfolio pages share work. Never store cookies, previews or file ranges.
type Page={body:string,headers:Headers,status:number}
const pages=new Map<string,{until:number,result:Promise<Page>}>()
let rendering=0
async function publicPage(r:Request,slug:string){
 const tag=new URL(r.url).searchParams.get('tag')||''
 if(slug.length>256||tag.length>256)return missingPage()
 const key=JSON.stringify([slug,tag])
 let entry=pages.get(key)
 if(!entry||entry.until<Date.now()){
  if(rendering>=12)return new Response('Please retry shortly',{status:503,headers:{'Retry-After':'3','Cache-Control':'no-store'}})
  rendering++
  const result=serve(r,slug).then(async res=>({status:res.status,headers:res.headers,body:await res.text()})).finally(()=>{rendering--})
  entry={until:Infinity,result}
  if(pages.size>=32)pages.delete(pages.keys().next().value!)
  pages.set(key,entry)
  result.then(page=>{
    if(page.status===200&&page.body.length<600000&&!page.headers.has('set-cookie'))entry!.until=Date.now()+2000
    else pages.delete(key)
  },()=>pages.delete(key))
 }
 const page=await entry.result
 return new Response(page.body,{status:page.status,headers:page.headers})
}
export async function GET(r:Request,c:{params:Promise<{path?:string[]}>}){
 const slug=(await c.params).path?.join('/')||''
 if(slug.startsWith('static/'))return serve(r,slug)
 if(!process.env.DATABASE_URL&&!process.env.LOCAL_DB)return preview(slug)
 try{await initialize()}catch{
  return new Response('Temporarily unavailable. Please try again shortly.',{status:503,headers:{'Retry-After':'15','Cache-Control':'no-store'}})
 }
 if(slug==='preview'||slug.startsWith('media/'))return serve(r,slug)
 return publicPage(r,slug)
}
