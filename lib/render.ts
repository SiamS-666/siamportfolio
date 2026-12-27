import {missingPage} from './not-found'
import {load} from 'cheerio'
import sanitize from 'sanitize-html'
import {template,safe} from './template'
import {one,rows,sql} from './db'
import {publicRecord,portrait} from './model'
import {sign} from './auth'
import {readAsset} from './media'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'
const esc=(s:any)=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const a=(v:any)=>'<a href="'+esc(safe(v.url))+'">'+esc(v.label)+'</a>'
const uid=/^[a-f0-9-]{36}$/i
const image=(s:string)=>uid.test(s)?'/media/'+s:safe(s)
const send=(v:string,type='text/html',preview=false)=>new Response(v,{headers:{'Content-Type':type+'; charset=utf-8','Cache-Control':'private,no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',...(preview||process.env.INDEXABLE!=='true'?{'X-Robots-Tag':'noindex,nofollow'}:{})}})
const missing=()=>new Response('Not found',{status:404})
const js=(v:any)=>JSON.stringify(v).replaceAll('<','\\u003c')
function custom(b:any,projects:any[]){
 const cards=b.type==='projects'?projects.map(p=>({title:p.title,body:p.summary,url:'/'+p.slug,image:p.gallery[0]})):b.items
 return '<section class="cms '+b.theme+'"><h2>'+esc(b.title)+'</h2>'+cards.filter((i:any)=>!i.hidden).map((i:any)=>{
 const body=(i.image?'<img alt="" src="'+esc(image(i.image))+'">':'')+'<p>'+esc(i.body)+'</p>'+(i.url?a({url:i.url,label:'Learn more'}):'')
 return b.type==='faq'?'<details><summary>'+esc(i.title)+'</summary>'+body+'</details>':'<article><h3>'+esc(i.title)+'</h3>'+body+'</article>'
 }).join('')+sanitize(b.html,{allowedTags:['p','h2','h3','ul','ol','li','strong','em','a','br','blockquote'],allowedAttributes:{a:['href']},allowedSchemes:['https','http','mailto']})+'</section>'
}
export async function serve(req:Request,slug:string){
 const u=new URL(req.url)
 if(slug.startsWith('static/')){
  const n=slug.slice(7),mime:any={'.css':'text/css','.js':'text/javascript','.woff2':'font/woff2','.webp':'image/webp','.png':'image/png'}
  if(!/^[\w/-]+\.[\w]+$/.test(n)||!mime[extname(n)])return missing()
  try{return new Response(new Uint8Array(await readFile('templates/'+n)),{headers:{'Content-Type':mime[extname(n)]}})}catch{return missing()}
 }
 if(slug.startsWith('media/')||slug==='siam-samin.webp'){
  const id=slug==='siam-samin.webp'?portrait:slug.slice(6)
  if(!uid.test(id))return missing()
  const m=await one(sql`select data from records where kind='media' and id=${id}`)
  if(!m||m.data.archived)return missing()
  return new Response(new Uint8Array(await readAsset(m.data.key)),{headers:{'Content-Type':'image/webp','Cache-Control':'no-cache'}})
 }
 const settings=(await one(sql`select data from records where kind='site_settings'`))?.data
 if(!settings)return missingPage()
 const base=new URL(settings.domain).origin,preview=slug==='preview'
 if(preview){
  slug=u.searchParams.get('slug')||''
  const exp=u.searchParams.get('exp')||''
  if(!(Number(exp)>Date.now())||sign(slug,exp)!==u.searchParams.get('token'))return missingPage()
 }
 if(settings.maintenance&&!preview)return new Response('Under maintenance',{status:503})
 if(slug==='robots.txt')return send(process.env.INDEXABLE==='true'?'User-agent: *\nDisallow: /admin\nDisallow: /api/\nDisallow: /preview\nSitemap: '+base+'/sitemap.xml':'User-agent: *\nDisallow: /','text/plain')
 if(slug==='sitemap.xml'){
  const list=await rows(sql`select data from records where kind in ('pages','projects')`)
  return send('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+list.filter(r=>publicRecord(r.data)&&!r.data.seo.robots.includes('noindex')).map(r=>'<url><loc>'+esc(r.data.seo.canonical||base+'/'+r.data.slug)+'</loc></url>').join('')+'</urlset>','application/xml')
 }
 const rec=await one(sql`select * from records where slug=${slug}`)
 if(!rec){
  const red=await one(sql`select data from redirects join records on target=id where redirects.slug=${slug}`)
  return red&&publicRecord(red.data)?Response.redirect(base+'/'+red.data.slug,308):missingPage()
 }
 const d=rec.data
 if(!preview&&!publicRecord(d))return missingPage()
 const blocks=(await rows(sql`select data from page_sections s join records r on s.id=r.id where page_id=${rec.id} order by sort_order,s.id`)).map(r=>r.data).filter(b=>b.visible&&!b.archived)
 const tpl=d.template?template(d.template,d):null
 const $=tpl?.$||load('<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><main><h1></h1><div id="cms-slot"></div></main></body></html>')
 if(!tpl)$('h1').text(d.title)
 const projects=(await rows(sql`select data from records where kind='projects'`)).map(r=>r.data).filter(publicRecord)
  .sort((a,b)=>Number(b.featured)-Number(a.featured)||a.order-b.order)
 if(rec.kind==='projects')$('#cms-slot').before('<article class="cms">'+[d.summary,d.challenge,d.solution,d.outcome,d.tags.join(' · ')].map(x=>'<p>'+esc(x)+'</p>').join('')+d.gallery.map((id:string)=>'<img src="/media/'+id+'">').join('')+(d.live?a({label:'Live site',url:d.live}):'')+(d.repo?a({label:'Repository',url:d.repo}):'')+'</article>')
 const seen=new Set()
 for(const b of blocks){
  if(b.type==='original'&&tpl){
   const node=tpl.clone(b)
   if(node){if(seen.has(b.source))node.removeAttr('id').find('[id]').removeAttr('id');seen.add(b.source);node.addClass(b.theme);$('#cms-slot').before(node)}
  }else $('#cms-slot').before(custom(b,projects))
 }
 $('#cms-slot').remove()
 if(settings.nav.length)$('#navlinks').html(settings.nav.map((l:any)=>'<li>'+a(l)+l.children.map(a).join(' ')+'</li>').join('')) 
 if(!$('#navlinks').length)$('body').prepend('<nav class="cms">'+settings.nav.map(a).join(' ')+'</nav>')
 if(settings.logo)$('.brand').first().html('<img width="48" alt="'+esc(settings.title)+'" src="'+esc(image(settings.logo))+'">')
 if(settings.footer.length||settings.social.length)$('body').append('<footer class="cms">'+settings.footer.map((f:any)=>'<h3>'+esc(f.label)+'</h3>'+f.links.map(a).join(' ')).join('')+settings.social.map(a).join(' ')+'</footer>')
 const media=await rows(sql`select id,data from records where kind='media'`)
 $('img').each((_,el)=>{const m=media.find(m=>'/media/'+m.id===$(el).attr('src'))?.data;if(m)$(el).attr('alt',m.alt).attr('style','object-position:'+m.x*100+'% '+m.y*100+'%')})
 const seo=d.seo,canonical=seo.canonical||base+'/'+slug,title=seo.title||d.title
 $('title,link[rel=canonical],meta[name=description],meta[name=robots],meta[property^="og:"],meta[name^="twitter:"],script[type="application/ld+json"]').remove()
 const graph=[seo.schema,seo.person&&{'@context':'https://schema.org','@type':'Person',name:seo.person,url:canonical},seo.faq.length&&{'@context':'https://schema.org','@type':'FAQPage',mainEntity:seo.faq.map((f:any)=>({'@type':'Question',name:f.question,acceptedAnswer:{'@type':'Answer',text:f.answer}}))},(rec.kind==='projects'||seo.answer)&&{'@context':'https://schema.org','@type':'CreativeWork',name:title,description:seo.answer||d.summary,spatialCoverage:seo.location,url:canonical}].filter(Boolean)
 const og=seo.image?new URL(image(seo.image),base).href:''
 $('head').append('<title>'+esc(title)+'</title><link rel="canonical" href="'+esc(canonical)+'">'+Object.entries({description:seo.description,robots:preview?'noindex':seo.robots,'og:type':rec.kind==='projects'?'article':'website','og:title':title,'og:url':canonical,'og:description':seo.description,'og:image':og,'twitter:card':'summary_large_image','twitter:image':og,'og:site_name':settings.title}).map(([k,v])=>'<meta '+(k.startsWith('og:')?'property':'name')+'="'+k+'" content="'+esc(v)+'">').join('')+'<script type="application/ld+json">'+js(graph)+'</script>')
 if(settings.favicon){$('link[rel=icon]').remove();$('head').append('<link rel="icon" href="'+esc(image(settings.favicon))+'">')}
 if(settings.analytics&&!preview&&process.env.INDEXABLE==='true')$('head').append('<script async src="https://www.googletagmanager.com/gtag/js?id='+settings.analytics+'"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag("js",new Date());gtag("config",'+js(settings.analytics)+')</script>')
 $('head').append('<style>.cms,body>main:not(#main){max-width:1170px;margin:auto;padding:4vw;font:18px/1.6 system-ui}.cms img{max-width:100%}.dark{background:#102f3e;color:white}.light{background:white;color:#102f3e}.accent{background:#d6f77c}.cms a{color:inherit;text-decoration:underline}.cmsSend{padding:12px 18px;background:#007963;color:white;border-radius:20px}</style>')
 $('form#brief,form#project').append('<input hidden name="trap" tabindex="-1" autocomplete="off"><p>Send to Siam stores your details for a response.</p><button type="button" class="cmsSend">Send to Siam</button><output aria-live="polite"></output>')
 $('body').append('<script>document.querySelectorAll(".cmsSend").forEach(b=>b.onclick=async()=>{const f=b.form;if(!f.reportValidity())return;b.disabled=true;const out=b.nextElementSibling;try{const r=await fetch("/api/cms/inquiry",{method:"POST",headers:{"Content-Type":"application/json","X-CMS":"1"},body:JSON.stringify(Object.fromEntries(new FormData(f)))});if(!r.ok)throw Error();out.textContent="Received. Thank you."}catch{out.textContent="Unable to send. Please use email.";b.disabled=false}})</script>')
 return send($.html(),undefined,preview)
}
