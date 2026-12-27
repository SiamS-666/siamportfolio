import {readFileSync as read,readdirSync} from 'node:fs'
import {createHash,randomUUID} from 'node:crypto'
import {load} from 'cheerio'
import {db,one,sql} from './lib/db'
import {change,requireOK} from './lib/store'
import {password} from './lib/auth'
import {blank,portrait} from './lib/model'
import {upload} from './lib/media'
import {template} from './lib/template'
const html=read('templates/index.html','utf8')
const guide={name:'Siam Samin',sections:['home','shift','lab','services','proof','protocol','profile','voices','insights','faq','contact'],
 sha256:'9555d87f79b825e87741a3ea19eb7bedb04a81024a460509fb3b82d05c68ad4d'}
requireOK(createHash('sha256').update(html).digest('hex')===guide.sha256)
const $=load(html),image=read('templates/siam-samin.webp')
requireOK(html.includes(image.toString('base64'))&&guide.sections.every(id=>$('#'+id).length))
console.log('Source inventory',Object.fromEntries(['section','a','button','form','style','script','img','dialog'].map(k=>[k,$(k).length])))
const ddl=['001','002','003'].map(n=>read('migrations/'+n+'.sql','utf8')).join('\n'); if(process.env.DATABASE_URL)await (db.$client as any).query(ddl);else await (db.$client as any).exec(ddl)
const actor={role:'ADMIN',email:'seed',ip:'local'}
await db.transaction(async t=>{
 for(const role of ['EDITOR']){
  const email=process.env[role+'_EMAIL']?.toLowerCase(),p=process.env[role+'_PASSWORD']
  if(!email||await one(sql`select id from users where email=${email}`,t))continue
  requireOK(email&&p&&p.length>=14)
  await t.execute(sql`insert into users(email,password,role) values(${email},${await password(p)},${role}) on conflict(email) do nothing`)
 }
 if(await one(sql`select id from records limit 1`,t))return
 const asset=await upload(image,true)
 await change(t,actor,{id:portrait,kind:'media',data:{...asset,title:'Siam Samin',alt:$('img').first().attr('alt'),x:.5,y:.5}},true)
 await change(t,actor,{kind:'site_settings',data:{...blank('site_settings'),title:guide.name}},true)
 for(const n of readdirSync('templates',{recursive:true,encoding:'utf8'}).map(x=>x.replaceAll('\\','/')).filter(x=>x.endsWith('index.html'))){
  const {data,sections}=template(n)
  data.status='PUBLISHED'
  if(!data.slug)requireOK(sections.length===guide.sections.length)
  const page=randomUUID()
  await change(t,actor,{kind:'pages',id:page,data},true)
  for(const b of sections)await change(t,actor,{kind:'sections',data:{...b,page}},true)
  console.log(n,sections.length,Object.keys(data.collections))
 }
})
console.log('Seed complete')
const client:any=db.$client
if(client.end)await client.end();else await client.close()


