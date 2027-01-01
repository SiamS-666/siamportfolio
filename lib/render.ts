import {structured,nodes,conflict} from './structured'
import {robots,eligibility} from './discovery'
import {campaignCopy} from './campaign'
import {conversion} from './conversion'
import {read as readSia} from './sia-state'
import {createHash} from 'node:crypto'
import {optimizePublicPage} from './performance'
import {sharedChrome,arrow} from './site-chrome'
import {preferred,breadcrumb,normalizedUrl} from './site-seo'
import {maintenancePage} from './maintenance-page'
import {servicesMenu} from './services-menu'
import {journal,outline,blockVisual} from './journal'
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
 return '<section class="cms '+b.theme+'"><h2>'+esc(b.title)+'</h2><div class="studio-columns">'+cards.filter((i:any)=>!i.hidden).map((i:any)=>{
 const body=(i.image?'<img alt="" src="'+esc(image(i.image))+'">':'')+'<p>'+esc(i.body)+'</p>'+(i.url?a({url:i.url,label:i.button||'Learn more'}).replace('<a ','<a class="studio-button" '):'')
 return b.type==='faq'?'<details><summary>'+esc(i.title)+'</summary>'+body+'</details>':'<article><h3>'+esc(i.title)+'</h3>'+body+'</article>'
 }).join('')+'</div>'+blockVisual(b)+sanitize(b.html,{allowedTags:['p','h2','h3','ul','ol','li','strong','em','a','br','blockquote'],allowedAttributes:{a:['href']},allowedSchemes:['https','http','mailto']})+'</section>'
}
export async function serve(req:Request,slug:string,canvas?:{id:string,data:any,blocks:any[]},inspect=false){
 const u=new URL(req.url)
 if(slug.startsWith('static/')){
  const n=slug.slice(7),mime:any={'.css':'text/css','.js':'text/javascript','.woff2':'font/woff2','.webp':'image/webp','.png':'image/png'}
  if(!/^[\w/-]+\.[\w]+$/.test(n)||!mime[extname(n)])return missing()
  try{
   const bytes=await readFile('templates/'+n)
   const tag='"'+createHash('sha256').update(bytes).digest('base64url')+'"'
   const headers={'Content-Type':mime[extname(n)],'Cache-Control':n.endsWith('.woff2')?'public,max-age=2592000':/\.(webp|png)$/.test(n)?'public,max-age=86400':'public,max-age=300',ETag:tag}
   if(req.headers.get('if-none-match')===tag)return new Response(null,{status:304,headers})
   return new Response(new Uint8Array(bytes),{headers})
  }catch{return missing()}
 }
 if(slug.startsWith('media/')||slug==='siam-samin.webp'){
  const id=slug==='siam-samin.webp'?portrait:slug.slice(6)
  if(!uid.test(id))return missing()
  const m=await one(sql`select data from records where kind='media' and id=${id}`)
  if(!m||m.data.archived)return missing()
  const headers={'Content-Type':m.data.mime,'X-Content-Type-Options':'nosniff',...(m.data.mime==='application/pdf'?{'Content-Disposition':'attachment; filename="document.pdf"','Content-Security-Policy':"sandbox; default-src 'none'"}:{}),'Cache-Control':m.data.mime.startsWith('image/')?'private,max-age=300':'private,no-cache',ETag:'"'+m.data.key+'"'}
  if(req.headers.get('if-none-match')===headers.ETag)return new Response(null,{status:304,headers})
  const body=new Uint8Array(await readAsset(m.data.key))
  if(m.data.mime==='video/mp4'){
   const match=/^bytes=(\d+)-(\d*)$/.exec(req.headers.get('range')||'')
   if(match){
    const start=Number(match[1]),end=Math.min(body.length-1,Number(match[2]||body.length-1))
    if(start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+body.length}})
    return new Response(body.slice(start,end+1),{status:206,headers:{...headers,'Accept-Ranges':'bytes','Content-Range':'bytes '+start+'-'+end+'/'+body.length}})
   }
  }
  return new Response(body,{headers})
 }
 const [site,sia]=await Promise.all([one(sql`select data from records where kind='site_settings'`),readSia('public').catch(()=>null)])
 const settings=site?.data
 if(!settings)return missingPage()
 const base=new URL(settings.domain).origin,preview=slug==='preview'
 if(preview&&!canvas){
  slug=u.searchParams.get('slug')||''
  const exp=u.searchParams.get('exp')||''
  if(!(Number(exp)>Date.now())||sign(slug,exp)!==u.searchParams.get('token'))return missingPage()
 }
 const live=process.env.INDEXABLE==='true'
 if(slug==='robots.txt')return send(robots(base,settings.discovery,live),'text/plain')
 if(slug==='sitemap.xml'){
  const list=live?await rows(sql`select id,data from records where kind in ('pages','projects')`):[]
  const urls=new Set(list.filter(r=>eligibility(base,r,settings.discovery)==='Included').map(r=>preferred(base,r.data)))
  return send('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+[...urls].sort().map(url=>'<url><loc>'+esc(url)+'</loc></url>').join('\n')+'\n</urlset>','application/xml')
 }
 if(settings.maintenance&&!preview)return maintenancePage()
 const rec=canvas?{...canvas,kind:'pages'}:await one(sql`select * from records where slug=${slug}`)
 if(!rec){
  if(slug==='service')return Response.redirect(base+'/services',308)
  const red=await one(sql`select data from redirects join records on target=id where redirects.slug=${slug}`)
  return red&&publicRecord(red.data)?Response.redirect(base+'/'+red.data.slug,308):missingPage()
 }
 const d=rec.data
 if(d.format==='post'&&d.authorId){
  const profile=settings.authors?.find((a:any)=>a.id===d.authorId)
  if(profile){d.author=profile.name;d.authorProfile=profile}
 }
 if(!preview&&!publicRecord(d))return missingPage()
 const blocks=(canvas?.blocks|| (await rows(sql`select data from page_sections s join records r on s.id=r.id where page_id=${rec.id} order by sort_order,s.id`)).map(r=>r.data)).filter(b=>b.visible&&!b.archived)
 const tpl=d.template?template(d.template,d):null
 const blog=!tpl&&['blog','post'].includes(d.format)?await journal(d,rec.id,blocks,base,u.searchParams.get('tag')||''):null
 const $=blog?.$||tpl?.$||load('<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><main><h1></h1><div id="cms-slot"></div></main></body></html>')
 if(!tpl&&!blog)$('h1').text(d.title)
 const projects=(await rows(sql`select data from records where kind='projects'`)).map(r=>r.data).filter(publicRecord)
  .sort((a,b)=>Number(b.featured)-Number(a.featured)||a.order-b.order)
 if(rec.kind==='projects')$('#cms-slot').before('<article class="cms">'+[d.summary,d.challenge,d.solution,d.outcome,d.tags.join(' · ')].map(x=>'<p>'+esc(x)+'</p>').join('')+d.gallery.map((id:string)=>'<img src="/media/'+id+'">').join('')+(d.live?a({label:'Live site',url:d.live}):'')+(d.repo?a({label:'Repository',url:d.repo}):'')+'</article>')
 const seen=new Set()
 for(const b of blocks){
  if(b.type==='original'&&tpl){
   const node=tpl.clone(b)
   if(!node)continue
   if(node){if(seen.has(b.source))node.removeAttr('id').find('[id]').removeAttr('id');seen.add(b.source);node.addClass(b.theme);$('#cms-slot').before(node)}
  }else $('#cms-slot').before(custom(b,projects))
  const node=$('#cms-slot').prev(),style=b.design||{}
  if(canvas)node.attr('data-studio-section',String(canvas.blocks.indexOf(b)))
  if(style.bg)node.css('background',style.bg)
  if(style.text)node.css('color',style.text)
  if(style.align)node.css('text-align',style.align)
  if(style.space!==undefined)node.css('padding-block',style.space+'px')
  if(style.columns)node.css('--cols',String(style.columns))
  if(style.hideMobile)node.addClass('studio-hide-mobile')
  if(style.hideDesktop)node.addClass('studio-hide-desktop')
 }
 $('#cms-slot').remove()
 if(d.template==='index.html'){
  // Bind saved fields before altering the layout. The CMS identifies them by position.
  $('#brandInput').removeAttr('value').attr('placeholder','Your business name')
  const targets=['/services#geo','/answer-engine-optimization-aeo','/services/technical-seo','/services#local','/services/on-page-seo','/services#strategy']
  $('#services a.service').each((i,n)=>{
   const a=$(n),target=targets[Number(a.attr('id')?.match(/^system(\d+)$/)?.[1]??i)]
   if(target&&a.attr('href')==='#inquiry')a.removeAttr('data-project').attr('href',target)
  })
  const strips=$('main > .ticker, main > .metrics')
  if($('#home').length)$('#home').after(strips)
  else strips.remove()
  const metrics=$('.metrics-grid > .metric')
  metrics.eq(2).remove()
  $('.metrics-grid .micro').each((i,el)=>{
   $(el).text($(el).text().replace(/^\d+/,String(i+1).padStart(2,'0')))
  })
  $('#services .head > p').wrap('<div class="section-action"></div>').after(
   '<a class="btn" href="/service">All services <span class="arrow" aria-hidden="true">→</span></a>')
  const studies=$('#openStudies')
  studies.parent().addClass('section-action')
  studies.replaceWith($('<a class="btn" href="/case-study"></a>').append(studies.contents()))
 }
 if(blog&&d.format==='post')outline($)
 if(d.slug===''&&$('#insights .head').length){
  const archive=await one(sql`select data from records where slug='blog'`)
  if(archive&&publicRecord(archive.data))$('#insights .head').append('<a class="btn" href="/blog">Browse all notes <span class="arrow" aria-hidden="true">↗</span></a>')
 }
 sharedChrome($,d.slug,!tpl&&!blog)
 const links=settings.nav.length||settings.footer.length||settings.social.length?await rows(sql`select id,data from records where kind in ('pages','projects')`):[]
 const available=links.filter(r=>publicRecord(r.data))
 const resolve=(v:any)=>{
  if(!v.pageId)return v
  const record=available.find(r=>r.id===v.pageId)
  return record?{...v,url:'/'+record.data.slug}:null
 }
 const nav=settings.nav.map(resolve).filter(Boolean)
 const navHTML=nav.map((l:any)=>{
  const children=l.children.map(resolve).filter(Boolean)
  return '<li>'+a(l).replace('<a ','<a class="navlink" ')+(children.length?'<details class="studio-sub"><summary aria-label="Show submenu">⌄</summary><div>'+children.map(a).join('')+'</div></details>':'')+'</li>'
 }).join('')
 if(settings.nav.length){const mobileCall=$('#navlinks .small-only').toString();$('#navlinks').html(navHTML+mobileCall).addClass('studio-nav')}
 else servicesMenu($)
 if(!$('#navlinks').length){
  $('body').prepend('<header class="studio-bar"><a class="brand" href="/">'+esc(settings.title)+'</a><ul id="navlinks">'+(settings.nav.length?navHTML:'<li><a href="/">Home</a></li><li><a href="/services">Services</a></li><li><a href="/contact">Contact</a></li>')+'</ul></header>')
 }
 if(settings.logo)$('.site-header .brand,.site-footer .brand').html('<img width="48" alt="'+esc(settings.title)+'" src="'+esc(image(settings.logo))+'">')
 if(settings.footer.length||settings.social.length){
  const columns=settings.footer.map((f:any)=>'<div class="foot-col"><h3>'+esc(f.label)+'</h3>'+f.links.map(resolve).filter(Boolean).map(a).join(' ')+'</div>').join('')
  const social=settings.social.map(resolve).filter(Boolean).map(a).join(' ')
  if($('footer .foot-grid').length){
   // Retain the original clock, palette, replay and accessibility controls.
   if(columns){
    $('footer .foot-grid > .foot-col:not(.networks)').remove()
    $('footer .foot-grid > :first-child').after(columns)
   }
   if(settings.social.length){$('#socials .footer-social').addClass('custom-social').html(social);$('#aboutMenu .menu-social').addClass('custom-social').html(social)}
  }else $('body').append('<footer class="studio-foot">'+columns+'<div>'+social+'</div></footer>')
 }
 // Keep saved Home links and the brand/footer links on the canonical root URL.
 $('a[href]').each((_,el)=>{
  const link=$(el),href=link.attr('href')
  if(href==='/#home'||href===base+'/#home'||href===base+'#home'||(d.slug===''&&href==='#home'))link.attr('href','/')
  else if(href?.startsWith(base+'/'))link.attr('href',normalizedUrl(href,base))
  else if(href?.startsWith('/')&&!href.startsWith('//')){try{const dest=new URL(normalizedUrl(base+href,base));link.attr('href',dest.pathname+dest.search+dest.hash)}catch{}}
 })
 if(!tpl&&!blog){
  if(d.cover)$('h1').after('<img class="studio-cover" alt="" src="'+esc(image(d.cover))+'">')
  if(d.author)$('h1').after('<p>By '+esc(d.author)+'</p>')
 }
 const appearance=settings.appearance||{}
 const shared=`<style>
 .studio-bar,.studio-foot{display:flex;justify-content:space-between;flex-wrap:wrap;align-items:center;gap:20px;padding:24px 6%;font:16px system-ui}
 .studio-bar ul,.studio-foot div{display:flex;gap:16px;align-items:center;flex-wrap:wrap;padding:0;margin:0;list-style:none}
 .studio-bar .brand{font-weight:bold}.studio-bar a,.studio-foot a{color:inherit;text-decoration:none}
 .studio-foot{background:#103f38;color:white}
 .studio-cover{width:100%;max-height:520px;object-fit:cover;border-radius:18px}
 .studio-nav>li{display:flex;align-items:center;justify-content:space-between}
 .studio-sub{display:inline-block;position:relative;vertical-align:middle}
 .studio-sub summary{cursor:pointer;list-style:none;padding:6px}
 .studio-sub div{position:absolute;z-index:90;background:white;color:#153c37;box-shadow:0 5px 28px #0002;padding:12px;min-width:175px;right:0;border-radius:12px}
 .studio-sub a{display:block;padding:7px;color:inherit}
 .cms article>img{max-height:440px;object-fit:cover;border-radius:12px}
 .cms article{overflow-wrap:anywhere}.cms h3:empty,.cms p:empty{display:none}.cms p{white-space:pre-wrap}.cms details{padding:16px 0;border-bottom:1px solid #81999355}.cms summary{cursor:pointer;font-weight:bold}
 .cms .studio-button{display:inline-block;padding:11px 20px;border-radius:30px;background:var(--accent,#175f51);color:white;text-decoration:none}
 .studio-columns{display:grid;gap:18px;grid-template-columns:repeat(var(--cols,1),minmax(0,1fr))}
 @media(max-width:700px){.studio-columns{grid-template-columns:1fr}.studio-hide-mobile{display:none!important}}
 @media(min-width:701px){.studio-hide-desktop{display:none!important}}
 ${!tpl&&!blog?'body{margin:0;background:#f8faf8;color:#142f2a;font:17px/1.6 system-ui}body>main{min-height:65vh}main>h1{font-size:clamp(34px,6vw,68px);letter-spacing:-.05em;line-height:1.1}.cms{padding:24px 0}.cms.dark,.cms.accent,.cms.light{padding:30px;border-radius:18px}.cms h2{font-size:1.8em;letter-spacing:-.04em;line-height:1.2}.cms article{min-width:0}':''}
 ${appearance.accent?'body{--accent:'+appearance.accent+'!important} .cms a:not(.studio-button),.accent:not(.cms){color:'+appearance.accent+'!important}':''}
 ${appearance.background?'body{background:'+appearance.background+'!important}':''}
 ${appearance.ink?'body{color:'+appearance.ink+'!important}':''}
 ${appearance.width?'.wrap,.container,body>main:not(#main),.cms{max-width:'+appearance.width+'px!important}':''}
 ${appearance.radius!==undefined?'.btn,.studio-button,.cmsSend{border-radius:'+appearance.radius+'px!important}':''}
 ${appearance.font?'body,main,h1,h2,h3,.cms{font-family:'+appearance.font+'!important}':''}
 </style>`
 const media=await rows(sql`select id,data from records where kind='media'`)
 $('img').each((_,el)=>{const m=media.find(m=>'/media/'+m.id===$(el).attr('src'))?.data;if(m)$(el).attr('alt',m.alt).attr('style','object-position:'+m.x*100+'% '+m.y*100+'%')})
 const seo=d.seo,canonical=preferred(base,d),title=seo.title||d.title
 const trail=breadcrumb($,base,d)
 $('title,link[rel=canonical],meta[name=description],meta[name=robots],meta[property^="og:"],meta[name^="twitter:"],meta[property^="twitter:"],script[type="application/ld+json"]').remove()
 const automatic=structured(settings,rec,trail,blog?.schema)
 // Use the selected article image, never the site's default portrait.
 const cover=d.heroImage||d.cover||seo.image
 if(cover&&cover!==portrait){
  try{
   const href=new URL(image(cover),base)
   if(['http:','https:'].includes(href.protocol)&&image(cover)&&image(cover)!=='#'){
    for(const entity of nodes(automatic)){
     if(entity['@type']==='Article'&&!entity.image)entity.image=normalizedUrl(href.href,base)
    }
   }
  }catch{}
 }
 const scoped=(canvas||preview?[]:settings.snippets||[]).filter((s:any)=>s.enabled&&(!s.path||s.path==='/'+slug))
 const replacement=scoped.find((s:any)=>s.type==='JSON-LD'&&s.replace&&s.path)
 const graph=settings.discovery?.schemaOff?.includes(rec.id)||replacement?[]:automatic
 const skipped:string[]=[]
 const used=nodes(graph)
 if(replacement)used.push(...nodes(JSON.parse(replacement.code)))
 let og=''
 const socialImage=seo.image||(blog&&(d.heroImage||d.cover))||portrait
 if(socialImage){try{og=normalizedUrl(new URL(image(socialImage),base).href,base)}catch{}}
 $('head').append('<title>'+esc(title)+'</title><link rel="canonical" href="'+esc(canonical)+'">'+Object.entries({description:seo.description,robots:preview?'noindex':seo.robots,'og:type':rec.kind==='projects'||d.format==='post'?'article':'website','og:title':title,'og:url':canonical,'og:description':seo.description,'og:image':og,'twitter:card':og?'summary_large_image':'summary','twitter:title':title,'twitter:description':seo.description,'twitter:image':og,'og:site_name':settings.title}).map(([k,v])=>'<meta '+(k.startsWith('og:')?'property':'name')+'="'+k+'" content="'+esc(v)+'">').join(''))
 if(graph.length)$('head').append('<script type="application/ld+json">'+js(graph)+'</script>')
 if(settings.favicon){$('link[rel=icon]').remove();$('head').append('<link rel="icon" href="'+esc(image(settings.favicon))+'">')}
 if(settings.analytics&&!preview&&process.env.INDEXABLE==='true')$('head').append('<script async src="https://www.googletagmanager.com/gtag/js?id='+settings.analytics+'"></script><script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag("js",new Date());gtag("config",'+js(settings.analytics)+')</script>')
 $('head').append('<style>.cms,body>main:not(#main){max-width:1200px;margin:auto;padding:4vw;font:18px/1.6 system-ui}.cms img{max-width:100%}.dark{background:#102f3e;color:white}.light{background:white;color:#102f3e}'+(d.template==='index.html'?'main>section.accent, .cms.accent':'.accent')+'{background:#d6f77c}.cms a{color:inherit;text-decoration:underline}.cmsSend{padding:12px 18px;background:#007963;color:white;border-radius:20px}</style>')
 $('head').append(shared)
 // Only the highlighted homepage CTAs and the shared footer project button.
 const hoverButtons=$('footer .btn, .site-header .contact-cta')
 if(d.slug==='about'){
  $('.opening .actions a.btn').not('.outline').first().removeAttr('data-project').attr('href','/contact').addClass('hero-hover')
 }
 if(d.template==='index.html')hoverButtons.add('#runAi, #services .head .section-action .btn, #proof .head .section-action .btn, #insights .head > .btn').addClass('hero-hover')
 hoverButtons.addClass('hero-hover')
 $('.hero-hover .arrow').not('.site-footer .arrow, .site-header .arrow').text('↗')
 if($('.hero-hover').length)$('head').append(`<style>
 .btn.hero-hover .arrow{transform:rotate(0)}
 .btn.hero-hover:is(:hover,:focus-visible) .arrow{color:white;background:var(--deep);transform:rotate(45deg)}
 #insights .head > .btn.hero-hover{justify-self:end;align-self:end;width:max-content;max-width:100%}
 @media(prefers-reduced-motion:reduce){.btn.hero-hover,.btn.hero-hover:before,.btn.hero-hover .arrow{transition:none!important}}
 </style>`)
 $('#brief #focus').append('<option>Help me decide</option>')
 conversion($)
 if(d.template==='services/technical-seo/index.html'){
  $('.te-intro .arrow').html(arrow)
  $('.ss-next .ss-eyebrow').text('10 // Start with one page')
  $('.ss-next h2').html('Which page should be<br><em>doing better?</em>')
  $('.ss-next p').text('Send me the link and tell me what changed. I’ll suggest the first thing worth checking.')
  $('.ss-next .ss-links a').first().html('Request a free first look <b aria-hidden="true">'+arrow+'</b>')
 }
 if(d.template==='services/on-page-seo/index.html'){
  $('.op-hero .arrow').html(arrow)
  $('.ss-next .ss-eyebrow').text('10 // Free page review')
  $('.ss-next h2').html('Which page should<br><em>bring you more business?</em>')
  $('.ss-next p').text('Send me the link and tell me who you’d like to hear from. I’ll suggest the first edit I’d make.')
  $('.ss-next .ss-links a').first().attr('href','/contact?service=on-page-seo&intent=audit#brief').html('Get a free page review <b aria-hidden="true">'+arrow+'</b>')
 }
 if(!canvas)optimizePublicPage($)
 if(canvas){
  $('script,iframe,object,embed,base,meta[http-equiv],.intro').remove()
  $('body').addClass('ready no-motion')
  $('.reveal').addClass('in')
  $('body').append(`<style>[data-studio-section]{cursor:pointer}.studio-focus{outline:3px solid #228371!important;outline-offset:-3px}*{animation:none!important;transition:none!important}.reveal{opacity:1!important;transform:none!important}</style><script>
  document.addEventListener('click',e=>{e.preventDefault();const n=e.target.closest('[data-studio-section]');if(n)parent.postMessage({selectBlock:Number(n.dataset.studioSection)},'*')},true)
  window.addEventListener('message',e=>{if(e.source!==parent)return;for(const n of document.querySelectorAll('[data-studio-section]')){const chosen=Number(n.dataset.studioSection)===e.data.focusBlock;n.classList.toggle('studio-focus',chosen);if(chosen)n.scrollIntoView({block:'nearest'})}})
  </script>`)
 }
 if(!canvas&&!preview){
  const parts={Head:'',Body:'',Footer:''}
  for(const s of scoped){
   if(s.type==='JSON-LD'&&s!==replacement){
    const extra=nodes(JSON.parse(s.code))
    if(s.replace||conflict(used,extra)){skipped.push(s.title);continue}
    used.push(...extra)
   }
   const code=s.type==='JSON-LD'?'<script type="application/ld+json">'+js(JSON.parse(s.code))+'</script>':
    s.type==='CSS'?'<style>'+s.code+'</style>':s.type==='JavaScript'?'<script>'+s.code+'</script>':s.code
   parts[s.location as keyof typeof parts]+=code+'\n'
  }
  if(parts.Head)$('head').append(parts.Head)
  if(parts.Body)$('body').prepend(parts.Body)
  if(parts.Footer)$('body').append(parts.Footer)
  if(sia&&sia.mode!=="off")$("body").append($("<script></script>").attr({src:"/static/sia.js?v=4",defer:"","data-sia":JSON.stringify(sia)}))
 }
 if(inspect){
  const output:any[]=[]
  $('script[type="application/ld+json"]').each((_,el)=>{
   try{output.push(JSON.parse(campaignCopy($(el).html()||'')))}catch{skipped.push('Invalid embedded JSON-LD')}
  })
  return Response.json({automatic:JSON.parse(campaignCopy(JSON.stringify(automatic))),output,skipped})
 }
 const html=$.html()
 return send(['','about','case-study','case-study/meta-ads-roi'].includes(slug)?campaignCopy(html):html,undefined,preview)
}
