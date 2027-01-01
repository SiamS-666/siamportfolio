import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {readFileSync} from 'node:fs'
delete process.env.DATABASE_URL
delete process.env.AUTO_CREATE_DATABASE
delete process.env.S3_BUCKET
delete process.env.SETUP_KEY_HASH
delete process.env.PREVIEW_SECRET
process.env.SETUP_KEY=randomBytes(32).toString('hex')
process.env.MEDIA_STORE='database'
process.env.LOCAL_DB='memory://'
const {db,sql,one}=await import('../lib/db')
const {initialize}=await import('../lib/bootstrap')
const {setupStatus,sign}=await import('../lib/auth')
const {readAsset}=await import('../lib/media')
const client:any=db.$client
test.after(async()=>{await client.close()})
test('automatic first boot is idempotent and preserves edits, media and the preview key',async()=>{
 await Promise.all([initialize(),initialize(),initialize()])
 assert.equal((await setupStatus()).mode,'setup')
 assert.equal((await one(sql`select count(*)::int as n from users`)).n,0)
 assert.equal((await one(sql`select count(*)::int as n from records where kind='pages'`)).n,20)
 const key=sign('case-study','123')
 await db.execute(sql`update records set data=jsonb_set(data,'{title}','"Owner edit"'::jsonb) where slug=''`)
 const restart=globalThis as typeof globalThis & {studioReady?:Promise<void>,studioPreviewKey?:string}
 delete restart.studioReady
 delete restart.studioPreviewKey
 await initialize()
 assert.equal(key,sign('case-study','123'))
 assert.equal((await one(sql`select data from records where slug=''`)).data.title,'Owner edit')
 assert.equal((await one(sql`select count(*)::int as n from studio_migrations`)).n,10)
 assert.equal((await one(sql`select count(*)::int as n from studio_files`)).n,8)
 const {data}=await one(sql`select data from records where kind='media' and id='ad3b6762-cc27-4dcd-a803-e80d66b43495'`)
 assert.deepEqual(Buffer.from(await readAsset(data.key)),readFileSync('templates/siam-samin.webp'))
})

test('blog tags, dated articles, visibility, and edits survive the next deployment',async()=>{
 const {load}=await import('cheerio')
 const {serve}=await import('../lib/render')
 const {writeDocument,documentFor}=await import('../lib/studio')
 const admin={role:'ADMIN',email:'owner@example.org',ip:'local'}
 const req=new Request('https://siamsamin.com/blog')
 async function read(path:string){
  const res=await serve(new Request(new URL(path,req.url)),path.split('?')[0].slice(1))
  assert.equal(res.status,200)
  return load(await res.text())
 }
 await initialize()
 const $=await read('/blog')
 assert.equal($('.entry').length,6)
 assert.equal($('.entry time').length,6)
 assert.equal($('.entry .save').length,6)
 const local=await read('/blog?tag=local-seo')
 assert.equal(local('.entry:not([hidden])').length,2)
 assert.equal(local('.filters [aria-pressed=true]').text(),'Local SEO')
 const guide=await read('/blog/ranking')
 assert.equal(guide('.chart').length,1)
 assert.equal(guide('.check input').length,5)
 assert.equal(guide('.by .details span').text().trim(),'3 min read')
 assert.equal(guide('.topics a[href="/blog?tag=ai-search#library"]').length,1)
 assert.equal(guide('h1').length,1)
 const record=await one(sql`select id from records where slug='blog/ranking'`)
 const doc=await documentFor(record.id)
 doc.page.title='Edited search guide'
 doc.page.tags='Custom topic, Local SEO'
 doc.page.readMinutes=8
 await writeDocument(admin,{...doc,intent:'draft'},req)
 assert.doesNotMatch((await read('/blog')).html(),/Edited search guide|Custom topic/)
 await writeDocument(admin,{...await documentFor(record.id),intent:'publish'},req)
 const restart=globalThis as typeof globalThis & {studioReady?:Promise<void>}
 delete restart.studioReady
 await initialize()
 const tagged=await read('/blog?tag=custom-topic')
 assert.equal(tagged('.entry:not([hidden]) h3').text(),'Edited search guide')
 assert.equal(tagged('.entry:not([hidden]) .details span').text().trim(),'8 min read')
 assert.equal(tagged('.entry').length,6)
 assert.equal((await read('/blog?tag=local-seo'))('.entry:not([hidden])').length,3)
 await writeDocument(admin,{...await documentFor(record.id),intent:'unpublish'},req)
 assert.doesNotMatch((await read('/blog')).html(),/Edited search guide|Custom topic/)
 assert.equal((await serve(req,'blog/ranking')).status,404)
 const scheduled=await documentFor(record.id)
 scheduled.page.publishAt=new Date(Date.now()+86400000).toISOString()
 await writeDocument(admin,{...scheduled,intent:'publish'},req)
 assert.equal((await serve(req,'blog/ranking')).status,404)
 const now=await documentFor(record.id)
 now.page.publishAt=''
 await writeDocument(admin,{...now,intent:'publish'},req)
 assert.equal((await serve(req,'blog/ranking')).status,200)
 const published=await documentFor(record.id)
 assert.ok(Date.parse(published.page.publishAt)<=Date.now())
})

test('homepage strips follow the hero and section links open the archives',async()=>{
 const {load}=await import('cheerio')
 const {serve}=await import('../lib/render')
 await initialize()
 const req=new Request('https://siamsamin.com/')
 const $=load(await (await serve(req,'')).text())
 const metrics=$('#home + .ticker + .metrics .metric')
 assert.deepEqual(metrics.find('b').toArray().map(n=>$(n).text()),['+220%','+180%','250+','4.2×'])
 assert.match(metrics.last().text(),/Meta Ads ROAS/)
 assert.equal($('#brandInput').attr('value'),undefined)
 assert.equal($('#focus option').last().text(),'Help me decide')
 assert.deepEqual($('#services a.service').toArray().map(n=>$(n).attr('href')),['/services#geo','/answer-engine-optimization-aeo','/services/technical-seo','/services#local','/services/on-page-seo','/services#strategy'])
 for(const path of ['about','case-study','case-study/meta-ads-roi']){
  const html=await (await serve(req,path)).text()
  assert.doesNotMatch(html,/return on investment|net profit|(?<!-)\bROI\b/i)
 }
 assert.equal($('.ticker').length,1)
 assert.equal($('#navlinks a.navlink').first().attr('href'),'/')
 assert.equal($('header a.brand').attr('href'),'/')
 assert.equal($('footer a.brand').attr('href'),'/')
 assert.equal($('#footerName').attr('href'),'/')
 assert.equal($('a[href="#home"],a[href="/#home"]').length,0)
 assert.equal($('#servicesMenu .service-actions a').last().attr('href'),'/#lab')
 assert.equal($('#services .head a.btn').attr('href'),'/services')
 assert.equal($('#proof .head a.btn').attr('href'),'/case-study')
 assert.match($('#strategist-portrait-size').text(),/#profile \.portrait-group \.portrait-pic\{aspect-ratio:405\/470\}/)
 assert.doesNotMatch($('script').text(),/const navTargets=|sections\.forEach\(\(\[el,label\]\)/)
 assert.match($('script').text(),/function updateProgress\(\)/)
 assert.equal((await serve(req,'service')).headers.get('location'),'https://siamsamin.com/services')
})

test('existing contact links in CMS content migrate without overwriting other edits',async()=>{
 const {refreshContact}=await import('../lib/contact-number')
 const {serve}=await import('../lib/render')
 const {load}=await import('cheerio')
 assert.equal(refreshContact('01751946662 +880 1751 946662 tel:+8801751946662 https://wa.me/8801751946662?text=Hello'),'01701336464 +880 1701 336464 tel:+8801701336464 https://wa.me/8801701336464?text=Hello')
 // Simulate a previously imported site's saved body and links.
 const page=await one(sql`select id,data from records where slug=''`)
 const old=JSON.stringify(page.data).replaceAll('1701336464','1751946662').replaceAll('1701 336464','1751 946662')
 await db.execute(sql`update records set data=${old}::jsonb where id=${page.id}`)
 await db.execute(sql`delete from studio_migrations where version='contact-20261228'`)
 const restart=globalThis as typeof globalThis & {studioReady?:Promise<void>}
 delete restart.studioReady
 await initialize()
 const updated=await one(sql`select data,version from records where id=${page.id}`)
 assert.equal(updated.data.title,'Owner edit')
 assert.doesNotMatch(JSON.stringify(updated.data),/1751946662|1751 946662/)
 const req=new Request('https://siamsamin.com/')
 for(const slug of ['', 'about','services','contact','case-study','blog','blog/ai-overviews']){
  const res=await serve(req,slug)
  assert.equal(res.status,200)
  const body=await res.text()
  assert.doesNotMatch(body,/1751946662|1751 946662/)
  assert.match(body,/https:\/\/wa\.me\/8801701336464/)
  const $=load(body)
  assert.equal($('footer .btn.hero-hover').length,1)
  if(!slug){
   assert.equal($('.hero-hover').length,6)
   assert.equal($('#insights .head > .hero-hover .arrow').text(),'↗')
   assert.equal($('#insights .head > .hero-hover').attr('href'),'/blog')
  }
 }
 delete restart.studioReady
 await initialize()
 assert.equal((await one(sql`select version from records where id=${page.id}`)).version,updated.version)
})

test('shared menu, breadcrumbs, canonical and maintenance mode are consistent',async()=>{
 const {load}=await import('cheerio')
 const {serve}=await import('../lib/render')
 const {workspace}=await import('../lib/studio')
 const req=new Request('https://siamsamin.com/')
 const before=process.env.INDEXABLE
 process.env.INDEXABLE='false'
 assert.doesNotMatch(await (await serve(req,'sitemap.xml')).text(),/<loc>/)
 process.env.INDEXABLE='true'
 const list=await (await serve(req,'sitemap.xml')).text()
 if(before===undefined)delete process.env.INDEXABLE
 else process.env.INDEXABLE=before
 assert.match(list,/<loc>https:\/\/siamsamin.com\/about<\/loc>/)
 assert.match(list,/<loc>https:\/\/siamsamin.com\/contact<\/loc>/)
 for(const slug of ['', 'about','services','case-study','case-study/dental-clinic-seo','contact','blog','blog/ai-overviews','answer-engine-optimization-aeo','services/technical-seo','services/on-page-seo']){
  const res=await serve(req,slug)
  assert.equal(res.status,200,slug)
  const $=load(await res.text())
  assert.equal($('.site-header').length,1,slug)
  assert.equal($('.site-footer').length,1,slug)
  assert.equal($('.brand-name .accent').length,0,slug)
  assert.deepEqual($('#workMenu .drop-items a>span').map((_,el)=>$(el).clone().children().remove().end().text()).get(),['Business results','How I work','Client feedback'])
  assert.deepEqual($('#aboutMenu .drop-items a>span').map((_,el)=>$(el).clone().children().remove().end().text()).get(),['Professional profile','My journey','Averpeak','Core expertise'])
  assert.equal($('#aboutMenu .menu-social a').length,5)
  assert.equal($('.site-header .contact-cta').attr('href'),'/contact')
  assert.equal($('.site-header .contact-cta.hero-hover').length,1)
  assert.equal($('#navlinks .mobile-call').attr('href'),'/contact')
  assert.equal($('#aboutMenu .drop-items a').first().attr('href'),'/about')
  assert.equal($('.site-footer a').filter((_,el)=>$(el).text()==='Professional profile').attr('href'),'/about')
  if(slug==='about'){
   assert.equal($('.opening .actions a.btn').not('.outline').first().attr('href'),'/contact')
   assert.equal($('.opening .actions .hero-hover[data-project]').length,0)
  }
  assert.equal($('#servicesMenu .service-choice').length,8)
  assert.equal($('link[rel=canonical]').attr('href'),'https://siamsamin.com/'+slug)
  assert.equal($('meta[property="og:url"]').attr('content'),'https://siamsamin.com/'+slug)
  assert.match($('meta[property="og:image"]').attr('content')||'',/^https:\/\/siamsamin.com\/(static|media)\//)
  assert.equal($('nav[aria-label="Breadcrumb"]').length,slug?1:0,slug)
  const graph=JSON.parse($('script[type="application/ld+json"]').html()||'[]')
  const entities=graph.flatMap((n:any)=>n['@graph']||[n])
  const entity=(type:string)=>entities.find((n:any)=>n['@type']===type)
  const ids=entities.map((n:any)=>n['@id']).filter(Boolean)
  assert.equal(new Set(ids).size,ids.length,slug)
  if(!slug){
   assert.equal(entity('WebPage').mainEntity['@id'],entity('Person')['@id'])
   assert.equal(entity('WebSite').publisher['@id'],entity('Person')['@id'])
   assert.equal(entity('Person').worksFor.name,'Averpeak')
   assert.ok(!entity('Organization'))
  }
  if(slug==='about')assert.equal(entity('ProfilePage').mainEntity['@id'],entity('Person')['@id'])
  if(slug==='contact')assert.ok(entity('ContactPage'))
  if(slug==='blog/ai-overviews'){assert.equal(entity('BlogPosting').author['@id'],entity('Person')['@id']);assert.equal(entity('Person').url,'https://siamsamin.com/about')}
  if(slug==='case-study/dental-clinic-seo'){
   assert.equal(entity('Article').author['@id'],entity('Person')['@id'])
   assert.equal(entity('Article').image,'https://siamsamin.com/static/case-study/assets/work.png')
   assert.equal((await serve(req,'static/case-study/assets/work.png')).status,200)
  }
  assert.equal($('#servicesMenu a[href="/services/technical-seo"]').length,1)
  if(slug==='services/technical-seo'){
   assert.ok(list.includes('<loc>https://siamsamin.com/services/technical-seo</loc>'))
   assert.equal($('main h1').text(),'Technical SEO services in Bangladesh.')
   assert.equal($('main section').length,9)
   assert.equal($('#example details').length,5)
   assert.equal($('.te-faq details').length,6)
   assert.equal($('.te-intro .btn').attr('href'),'/contact?intent=audit#brief')
   assert.doesNotMatch($('meta[name=robots]').attr('content')||'',/noindex/)
   assert.equal((await serve(req,'static/services/technical-seo/technical.css')).status,200)
  }
  assert.equal($('#servicesMenu a[href="/services/on-page-seo"]').length,1)
  if(slug==='services/on-page-seo'){
   assert.ok(list.includes('<loc>https://siamsamin.com/services/on-page-seo</loc>'))
   assert.equal($('main h1').text(),'On-Page & Content SEO in Bangladesh.')
   assert.equal($('main section').length,9)
   assert.equal($('.op-case').length,3)
   assert.equal($('.op-calc input').length,3)
   assert.equal($('.op-faq details').length,7)
   assert.equal($('.op-hero .btn').attr('href'),'/contact?service=on-page-seo&intent=audit#brief')
   assert.equal($('.ss-links a').first().attr('href'),$('.op-hero .btn').attr('href'))
   assert.equal($('#results a').attr('href'),'/case-study/education-agency-seo')
   assert.doesNotMatch($('meta[name=robots]').attr('content')||'',/noindex/)
   for(const ext of ['css','js'])assert.equal((await serve(req,'static/services/on-page-seo/content.'+ext)).status,200)
  }
  if(slug==='answer-engine-optimization-aeo'||slug==='services/technical-seo'||slug==='services/on-page-seo')assert.equal(entity('Service').provider['@id'],entity('Person')['@id'])
  const items=graph.flatMap((n:any)=>n['@graph']||[n]).filter((n:any)=>n['@type']==='BreadcrumbList')
  assert.equal(items.length,slug?1:0,slug)
  if(slug){
   assert.equal(items[0].itemListElement.at(-1).item,'https://siamsamin.com/'+slug)
   assert.equal($('nav[aria-label="Breadcrumb"] [aria-current="page"]').length,1)
   assert.equal($('main h1').first().parent().children('.site-crumbs').length,1,slug)
  }
  if(slug==='about'||slug==='contact')assert.doesNotMatch($('meta[name=robots]').attr('content')||'',/noindex/)
  if(slug==='blog/ai-overviews')assert.match($('meta[name=robots]').attr('content')||'',/noindex/)
 }
 const setting=await one(sql`select id,data from records where kind='site_settings'`)
 try{
  await db.execute(sql`update records set data=jsonb_set(data,'{maintenance}','true'::jsonb) where id=${setting.id}`)
  const res=await serve(req,'')
  assert.equal(res.status,503)
  assert.equal(res.headers.get('Retry-After'),'900')
  assert.match(await res.text(),/Temporary maintenance/)
  assert.equal((await serve(req,'robots.txt')).status,200)
  assert.equal((await serve(req,'sitemap.xml')).status,200)
  assert.equal((await serve(req,'static/shared-chrome.css')).status,200)
  assert.equal((await workspace({role:'ADMIN',email:'owner@example.org',ip:'local'})).settings?.data.maintenance,true)
 }finally{await db.execute(sql`update records set data=jsonb_set(data,'{maintenance}','false'::jsonb) where id=${setting.id}`)}
 assert.equal((await serve(req,'')).status,200)
})

test('Author profile, Trash, restore and removal of a post with its sections',async()=>{
 const {save}=await import('../lib/store')
 const {serve}=await import('../lib/render')
 const actor={role:'ADMIN',email:'owner@example.org',ip:'local'}
 const settings=await one(sql`select * from records where kind='site_settings'`)
 const profile={id:crypto.randomUUID(),name:'Guest Writer',role:'Editor',bio:'Local test biography',photo:'',url:''}
 await save(actor,{kind:'site_settings',id:settings.id,version:settings.version,data:{...settings.data,authors:[profile]}})
 const post=await one(sql`select * from records where slug='blog/ai-overviews'`)
 const key={kind:'pages',id:post.id}
 const render=()=>serve(new Request('https://siamsamin.com/'),post.data.slug)
 let r=await save(actor,{...key,version:post.version,data:{...post.data,authorId:profile.id}})
 assert.match(await (await render()).text(),/Local test biography/)
 r=await save(actor,{...key,version:r.version,trash:true})
 assert.equal((await render()).status,404)
 r=await save(actor,{...key,version:r.version,trash:false})
 assert.equal((await render()).status,200)
 r=await save(actor,{...key,version:r.version,trash:true})
 await save(actor,{...key,version:r.version,remove:true})
 assert.equal((await render()).status,404)
})
test('PDF storage round trip and mislabeled media rejection',async()=>{
 const {uploadFile,readAsset,discard}=await import('../lib/media')
 const bytes=Buffer.from('%PDF-1.4\n%example\n%%EOF')
 const pdf=await uploadFile(bytes,'application/pdf')
 assert.deepEqual(Buffer.from(await readAsset(pdf.key)),bytes)
 await discard(pdf.key)
 await assert.rejects(uploadFile(bytes,'video/mp4'))
 await assert.rejects(uploadFile(Buffer.alloc(40),'application/pdf'))
})

test('Site backups, scoped snippets, page Trash and inquiry attribution',async()=>{
 const {serve}=await import('../lib/render')
 const {save}=await import('../lib/store')
 const {snapshot,backups,restoreSource,removeBackup,archive,importArchive}=await import('../lib/backups')
 const user={role:'ADMIN',email:'owner@example.org',ip:'local'}
 const req=new Request('https://siamsamin.com/')
 const setting=await one(sql`select * from records where kind='site_settings'`)
 const snippet={id:crypto.randomUUID(),title:'Test schema',path:'/about',type:'JSON-LD',location:'Head',code:'{"@context":"https://schema.org","@type":"Thing","name":"Scoped example"}',enabled:true}
 await save(user,{kind:'site_settings',id:setting.id,version:setting.version,data:{...setting.data,snippets:[snippet]}})
 assert.match(await (await serve(req,'about')).text(),/Scoped example/)
 const html=await (await serve(req,'')).text()
 assert.doesNotMatch(html,/Scoped example/)
 assert.match(html,/sourcePage:location.pathname/)
 for(const slug of ['about','case-study/dental-clinic-seo']){
  const page=await one(sql`select id,version from records where slug=${slug}`)
  const r=await save(user,{kind:'pages',...page,trash:true})
  assert.equal((await serve(req,slug)).status,404)
  await save(user,{kind:'pages',...r,trash:false})
  assert.equal((await serve(req,slug)).status,200)
 }
 const snap=await snapshot('Manual')
 assert.equal((await backups())[0].id,snap.id)
 const source=await restoreSource(snap.id)
 const uploaded=await importArchive(new File([new Uint8Array(await archive(snap.id))],"test.json.gz"))
 assert.equal(uploaded.records.length,snap.count)
 assert.equal(Object.keys(source.files).length,snap.assets)
 assert.equal(source.records.length,snap.count)
 for(const b of await backups())await removeBackup(b.id)
 assert.equal((await backups()).length,0)
})

test('schema output, scoped replacement, duplicate suppression and fallback',async()=>{
 const {serve}=await import('../lib/render')
 const {save}=await import('../lib/store')
 const {checkJSON,nodes}=await import('../lib/structured')
 const req=new Request('https://siamsamin.com/')
 const read=async(slug:string)=>await (await serve(req,slug,undefined,true)).json()
 const setting=await one(sql`select * from records where kind='site_settings'`)
 const change=async(snippets:any[])=>{
  const {version}=await one(sql`select version from records where id=${setting.id}`)
  await save({role:'ADMIN',email:'owner@example.org',ip:'local'},{kind:'site_settings',id:setting.id,version,data:{...setting.data,snippets}})
 }
 const home=await read('')
 assert.equal(checkJSON(JSON.stringify(home.automatic)), '')
 assert.ok(checkJSON('{"@type":"Person"}'))
 const item={id:crypto.randomUUID(),title:'Duplicate',path:'/',type:'JSON-LD',location:'Head',code:JSON.stringify(home.automatic[0]),enabled:true}
 await change([item])
 assert.deepEqual((await read('')).skipped,['Duplicate'])
 await change([{...item,replace:true,code:JSON.stringify({'@context':'https://schema.org','@type':'WebPage',name:'New home'})}])
 assert.equal(nodes((await read('')).output)[0].name,'New home')
 assert.ok(nodes((await read('about')).output).some(x=>x['@type']==='ProfilePage'))
 await change([])
 assert.deepEqual((await read('')).output,home.output)
})
