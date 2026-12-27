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
 assert.equal((await one(sql`select count(*)::int as n from records where kind='pages'`)).n,11)
 const key=sign('case-study','123')
 await db.execute(sql`update records set data=jsonb_set(data,'{title}','"Owner edit"'::jsonb) where slug=''`)
 const restart=globalThis as typeof globalThis & {studioReady?:Promise<void>,studioPreviewKey?:string}
 delete restart.studioReady
 delete restart.studioPreviewKey
 await initialize()
 assert.equal(key,sign('case-study','123'))
 assert.equal((await one(sql`select data from records where slug=''`)).data.title,'Owner edit')
 assert.equal((await one(sql`select count(*)::int as n from studio_migrations`)).n,4)
 assert.equal((await one(sql`select count(*)::int as n from studio_files`)).n,1)
 const {data}=await one(sql`select data from records where kind='media'`)
 assert.deepEqual(Buffer.from(await readAsset(data.key)),readFileSync('templates/siam-samin.webp'))
})
