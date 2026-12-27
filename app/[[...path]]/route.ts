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
export async function GET(r:Request,c:{params:Promise<{path?:string[]}>}){
 const slug=(await c.params).path?.join('/')||''
 if(slug.startsWith('static/'))return serve(r,slug)
 if(!process.env.DATABASE_URL&&!process.env.LOCAL_DB)return preview(slug)
 try{await initialize()}catch{
  return new Response('Temporarily unavailable. Please try again shortly.',{status:503,headers:{'Retry-After':'15','Cache-Control':'no-store'}})
 }
 return serve(r,slug)
}
