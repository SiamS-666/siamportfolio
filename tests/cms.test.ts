import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import sharp from 'sharp'
import {randomUUID} from 'node:crypto'
import {blank} from '../lib/model'
delete process.env.S3_BUCKET
delete process.env.DATABASE_URL
process.env.LOCAL_DB='memory://'
process.env.PREVIEW_SECRET=randomUUID()
const {db,one,sql}=await import('../lib/db')
const {save}=await import('../lib/store')
const {serve}=await import('../lib/render')
const {upload,discard}=await import('../lib/media')
const client:any=db.$client
await client.exec(readFileSync('migrations/001.sql','utf8'))
const a={email:'test',role:'ADMIN',ip:'local'},e={...a,role:'EDITOR'}
await save(a,{kind:'site_settings',data:blank('site_settings')})
const data={...blank('pages'),title:'Private page',slug:'demo'}
const p=await save(e,{kind:'pages',data})
const get=(slug:string)=>serve(new Request('http://localhost/'+slug),slug)
test('editor can create drafts but cannot publish or edit settings',async()=>{
 await assert.rejects(save(e,{kind:'pages',...p,data:{...data,status:'PUBLISHED'}}))
 await assert.rejects(save(e,{kind:'site_settings',data:blank('site_settings')}))
 assert.equal((await get('demo')).status,404)
})
test('admin publish, optimistic conflict, editor lockout, revision, delete and restore',async()=>{
 const pub={...data,status:'PUBLISHED'}
 const r=await save(a,{kind:'pages',...p,data:pub})
 assert.match(await (await get('demo')).text(),/Private page/)
 await assert.rejects(save(a,{kind:'pages',...p,data}))
 await assert.rejects(save(e,{kind:'sections',data:{...blank('sections',p.id),title:'Injected'}}))
 await save(a,{kind:'pages',...r,remove:true})
 assert.equal((await get('demo')).status,404)
 const rev=await one(sql`select id from content_revisions where entity_id=${p.id} and version=2`)
 await save(a,{kind:'pages',restore:rev.id})
 assert.equal((await get('demo')).status,200)
})
test('image decoding and size validation',async()=>{
 await assert.rejects(upload(Buffer.from('<svg/>')))
 await assert.rejects(upload(Buffer.alloc(8000001)))
 const img=await upload(await sharp({create:{width:12,height:9,channels:3,background:'white'}}).png().toBuffer())
 assert.equal(img.width,12);assert.equal(img.mime,'image/webp');await discard(img.key)
})
test.after(async()=>{await client.close()})