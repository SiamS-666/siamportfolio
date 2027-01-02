import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
if(process.env.MYSQL_TEST_URL&&new URL(process.env.MYSQL_TEST_URL).hostname==='127.0.0.1'&&new URL(process.env.MYSQL_TEST_URL).pathname==='/portfolio_test')process.env.DATABASE_URL=process.env.MYSQL_TEST_URL
else delete process.env.DATABASE_URL
delete process.env.S3_BUCKET
process.env.LOCAL_DB='memory://'
process.env.MEDIA_STORE='database'
process.env.SIA_ENCRYPTION_KEY=randomBytes(32).toString('hex')
const {db,sql,one}=await import('../lib/db')
const {initialize}=await import('../lib/bootstrap')
const {serve}=await import('../lib/render')
const {siaAdmin,chatRequest}=await import('../lib/sia')
const user={role:'ADMIN',email:'owner@example.org',ip:'local'}
test.after(async()=>{const client:any=db.$client;await (client.close?client.close():client.end())})
test('Sia consent, provider fallback, lead, notifications, quota and admin isolation',async()=>{
 await initialize()
 const admin=async(b?:any):Promise<any>=>siaAdmin(user,b)
 await assert.rejects(siaAdmin({...user,role:'EDITOR'}))
 const {config,version}=await admin()
 const html=async()=> (await serve(new Request('https://siamsamin.com/'),'')).text()
 assert.doesNotMatch(await html(),/data-sia=/)
 const key='secret-for-test'
 await admin({action:'settings',config:{...config,cfAccount:'a'.repeat(32),from:'sia@example.org',notifications:true,mode:'ai',dailyLimit:1},keys:{cfToken:key,groqKey:key,resendKey:key},version})
 assert.ok(!JSON.stringify(await admin()).includes(key))
 const publicPage=await html()
 assert.match(publicPage,/data-sia=/)
 assert.ok(!publicPage.includes(config.recipient))
 const calls:string[]=[]
 const original=globalThis.fetch
 globalThis.fetch=async(input,init)=>{
  const host=new URL(String(input)).hostname
  calls.push(host)
  if(host==='api.cloudflare.com')return new Response(null,{status:429})
  if(host==='api.resend.com'){
   assert.equal(JSON.parse(String(init?.body)).to[0],config.recipient)
   return Response.json({id:'test'})
  }
  assert.equal(host,'api.groq.com')
  const payload=JSON.parse(String(init?.body))
  assert.deepEqual(JSON.parse(payload.messages.at(-1).content),{
   previousTopic:'Local SEO contact [email]',noWebsiteYet:true,pausedStep:'contact',visitorMessage:'Local SEO for dental clinic'
  })
  return Response.json({choices:[{message:{content:JSON.stringify({answer:'Test answer',intent:'question',summary:'Dental client',service:'Local SEO',priority:'Medium',sources:[1]})}}]})
 }
 try{
  const msg={message:'Local SEO for dental clinic',path:'/services',consent:true,context:{step:'contact',goal:'Local SEO contact test@example.org',noSite:true}}
  await assert.rejects(chatRequest({...msg,context:{step:'invalid'}},'local'))
  await assert.rejects(chatRequest({...msg,consent:false},'local'))
  const result:any=await chatRequest(msg,'local')
  assert.equal(result.intent,'question')
  assert.equal(result.answer,'Test answer')
  assert.ok((await chatRequest(msg,'local')).fallback)
  const b={token:result.token,consent:true,path:'/contact',submissionKey:'a'.repeat(64),lead:{name:'Test',email:'test@example.org',website:'example.org',interest:'Local SEO',transcript:[{role:'user',content:'Local SEO for dental clinic'},{role:'assistant',content:'Test answer'}],consent:true}}
  await assert.rejects(chatRequest({...b,lead:{...b.lead,interest:''}},'local'))
  await assert.rejects(chatRequest({...b,lead:{...b.lead,website:''}},'local'))
  await assert.rejects(chatRequest({...b,lead:{...b.lead,email:''}},'local'))
  await chatRequest(b,'local')
  await chatRequest(b,'local')
  assert.deepEqual(calls,['api.cloudflare.com','api.groq.com','api.resend.com'])
  const record=(await admin()).threads.find((x:any)=>x.lead)
  assert.equal(record.mail,'sent')
  assert.equal(record.path,'/services')
  assert.equal(record.messages.length,3)
  assert.equal(record.lead.interest,'Local SEO')
  assert.equal(record.messages[1].content,'Test answer')
  assert.equal((await one(sql`select count(*) as n from records where kind='inquiries'`)).n.toString(),'0')
  const {archive,snapshot}=await import('../lib/backups')
  const {restoreChats}=await import('../lib/sia-state')
  const {gunzipSync}=await import('node:zlib')
  const copy=JSON.parse(gunzipSync(await archive((await snapshot('Manual')).id)).toString())
  assert.equal(copy.chats.length,2)
  assert.ok(!copy.chats.some((c:any)=>c.secret))
  await admin({action:'delete',id:record.id})
  await db.transaction(t=>restoreChats(t,copy.chats))
  assert.equal((await admin()).threads.length,2)
  await assert.rejects(chatRequest(b,'local'))
  const request={consent:true,path:'/',submissionKey:'b'.repeat(64),lead:{name:'Buyer',whatsapp:'+8801700000000',interest:'SEO',noSite:true,extra:'Local clients',consent:true}}
  await assert.rejects(chatRequest({...request,lead:{...request.lead,whatsapp:'invalid'}},'local'))
  await chatRequest(request,'local')
  await chatRequest(request,'local')
  const phone=(await admin()).threads.find((x:any)=>x.lead?.whatsapp)
  assert.equal(phone.lead.whatsapp,request.lead.whatsapp)
  assert.equal(phone.lead.extra,'Local clients')
  assert.equal(phone.lead.noSite,true)
  assert.equal(calls.filter(h=>h==='api.resend.com').length,2)
  assert.equal((await one(sql`select count(*) as n from records where kind='inquiries'`)).n.toString(),'0')
 }finally{globalThis.fetch=original}
})
