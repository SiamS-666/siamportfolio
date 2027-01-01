import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { z } from 'zod'
import { db, isMySQL, json, one, rows, sql, type Tx } from './db'
import { requireOK } from './store'

const email = z.email().max(254)
const link = (host: string) =>
  z
    .url()
    .max(350)
    .refine((s) => {
      const u = new URL(s)
      return (
        u.protocol === 'https:' &&
        u.hostname === host &&
        !u.username &&
        !u.password &&
        !u.port &&
        u.pathname.length > 1
      )
    })
export const settings = z.strictObject({
  mode: z.enum(['off', 'ai', 'contact']),
  name: z.string().trim().min(1).max(40),
  greeting: z.string().trim().min(1).max(500),
  accent: z.string().regex(/^#[a-f0-9]{6}$/i),
  calendly: link('calendly.com'),
  whatsapp: link('wa.me'),
  instructions: z.string().max(8000),
  knowledge: z.string().max(20000),
  provider: z.enum(['cloudflare', 'groq']),
  fallback: z.boolean(),
  model: z.enum(['gpt-oss-120b', 'gpt-oss-20b']),
  cfAccount: z.string().regex(/^([a-f0-9]{32})?$/i),
  recipient: email,
  from: z.union([email, z.literal('')]),
  notifications: z.boolean(),
  transcript: z.boolean(),
  dailyLimit: z.number().int().min(1).max(1000),
  retention: z.number().int().min(1).max(365),
})
export const defaults: z.infer<typeof settings> = {
  mode: 'off',
  name: 'Sia',
  greeting: 'Hi, I’m Sia, Siam’s personal AI assistant.\nAsk me about his services, or tell me what you need and I’ll pass it to him. First, what’s your name?',
  accent: '#007963',
  calendly: 'https://calendly.com/siamsamin/free-seo-discovery-call',
  whatsapp: 'https://wa.me/8801701336464',
  instructions:
    'Start with useful advice. Ask one relevant question at a time. Recommend a relevant case study or a discovery call when helpful. Keep replies warm and concise. Match the visitor’s language.',
  knowledge: '',
  provider: 'cloudflare',
  fallback: true,
  model: 'gpt-oss-120b',
  cfAccount: '',
  recipient: 'siamsamin.contact@gmail.com',
  from: '',
  notifications: false,
  transcript: false,
  dailyLimit: 100,
  retention: 30,
}
export async function prepareSia() {
  if (isMySQL())
    await db.execute(
      sql`create table if not exists sia_state(k varchar(64) primary key,stamp bigint not null,data json not null,index by_time(stamp)) engine=InnoDB default charset=utf8mb4 collate=utf8mb4_bin`,
    )
  else
    await db.transaction(async (t) => {
      await t.execute(
        sql`create table if not exists sia_state(k varchar(64) primary key,stamp bigint not null,data jsonb not null)`,
      )
      await t.execute(sql`alter table sia_state enable row level security`)
      await t.execute(sql`revoke all on sia_state from public`)
      await t.execute(
        sql.raw(
          `DO $$ DECLARE r text; BEGIN FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname=r) THEN EXECUTE format('REVOKE ALL ON sia_state FROM %I',r); END IF; END LOOP; END $$;`,
        ),
      )
    })
  const initial = { config: defaults, keys: {}, version: 0 }
  await db.execute(
    sql`insert into sia_state(k,stamp,data) values('config',0,${json(initial)}) ${isMySQL() ? sql`on duplicate key update k=k` : sql`on conflict do nothing`}`,
  )
  // Apply the requested welcome once, retaining later owner edits.
  await db.transaction(async t=>{
    const current=await read('config',t,true)
    if(await read('migration:sia-greeting-20270101',t))return
    if(current?.config?.name==='Sia'){
      const config={...current.config,greeting:defaults.greeting}
      await write(t,'config',{...current,config,version:current.version+1})
      await write(t,'public',publicConfig(config))
    }
    await write(t,'migration:sia-greeting-20270101',{done:true})
  })
}
export async function read(k: string, t: Tx = db, lock = false) {
  return (await one(sql`select data from sia_state where k=${k} ${lock ? sql`for update` : sql``}`, t))?.data
}
export async function write(t: Tx, k: string, v: any) {
  await t.execute(
    sql`insert into sia_state(k,stamp,data) values(${k},${Date.now()},${json(v)}) ${isMySQL() ? sql`on duplicate key update stamp=values(stamp),data=values(data)` : sql`on conflict(k) do update set stamp=excluded.stamp,data=excluded.data`}`,
  )
}
export function publicConfig(c: typeof defaults) {
  const { name, greeting, mode, accent, calendly, whatsapp } = c
  return { name, greeting, mode, accent, calendly, whatsapp }
}
export const keyNames = ['cfToken', 'groqKey', 'resendKey'] as const
export const canEncrypt = () => (process.env.SIA_ENCRYPTION_KEY || '').length >= 32
function master() {
  requireOK(canEncrypt(), 409)
  return createHash('sha256').update(process.env.SIA_ENCRYPTION_KEY!).digest()
}
export function seal(name: string, value: string) {
  const iv = randomBytes(12),
    cipher = createCipheriv('aes-256-gcm', master(), iv)
  cipher.setAAD(Buffer.from(name))
  const body = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64')
}
export function open(name: string, value: string) {
  try {
    const raw = Buffer.from(value, 'base64'),
      cipher = createDecipheriv('aes-256-gcm', master(), raw.subarray(0, 12))
    cipher.setAAD(Buffer.from(name))
    cipher.setAuthTag(raw.subarray(12, 28))
    return Buffer.concat([cipher.update(raw.subarray(28)), cipher.final()]).toString()
  } catch {
    return ''
  }
}
export function credentials(row: any) {
  const env = {
    cfToken: process.env.SIA_CF_TOKEN,
    groqKey: process.env.SIA_GROQ_KEY,
    resendKey: process.env.SIA_RESEND_KEY,
  }
  return Object.fromEntries(keyNames.map((k) => [k, row.keys[k] ? open(k, row.keys[k]) : env[k] || '']))
}
export const usageKey = () => 'usage:' + new Date().toISOString().slice(0, 10)
export async function reserve(max: number) {
  return db.transaction(async (t) => {
    const k = usageKey()
    await read('config', t, true)
    const count = (await read(k, t, true))?.n || 0
    if (count >= max) return false
    await write(t, k, { n: count + 1 })
    return true
  })
}
export async function expire(days: number) {
  await db.execute(
    sql`delete from sia_state where (k like 'chat:%' or k like 'usage:%') and stamp<${Date.now() - 86400000 * days}`,
  )
}
export function visible({ secret, busyUntil, handoffKey, ...chat }: any) {
  return chat
}
export async function conversations(t: Tx = db) {
  const records = await rows(sql`select data from sia_state where k like 'chat:%' order by stamp desc`, t)
  return records.map((x) => visible(x.data))
}

// Restored chats are historical only. Never restore visitor tokens, pending sends or provider secrets.
const savedChat=z.object({
 id:z.uuid(),created:z.iso.datetime(),updated:z.iso.datetime(),path:z.string().max(210),
 messages:z.array(z.object({role:z.enum(['user','assistant']),content:z.string().max(1800),at:z.iso.datetime()})).max(60),
 lead:z.object({name:z.string().max(80),email:z.union([z.email(),z.literal('')]),whatsapp:z.string().regex(/^\+[1-9]\d{7,14}$/).optional(),website:z.string().max(200),interest:z.string().max(1000).optional(),extra:z.string().max(1000).optional(),noSite:z.boolean().optional(),social:z.string().max(200).optional(),consent:z.literal(true)}).optional(),
 summary:z.string().max(800),service:z.string().max(90),priority:z.enum(['High','Medium','Low']),
 read:z.boolean(),archived:z.boolean(),notes:z.string().max(4000),stage:z.enum(['New','Contacted','Qualified','Won','Closed']),
 followUp:z.string().max(10),provider:z.string().max(24),consentAt:z.iso.datetime(),sharedAt:z.iso.datetime().optional(),
 inquiryId:z.uuid().optional()
})
export async function restoreChats(t:Tx,source:unknown){
 if(!source)return
 const days=(await read('config',t)).config.retention
 for(const chat of z.array(savedChat).parse(source)){
  const stamp=Date.parse(chat.updated)
  if(stamp<Date.now()-days*86400000)continue
  const k='chat:'+chat.id
  await t.execute(sql`insert into sia_state(k,stamp,data) values(${k},${stamp},${json({...chat,mail:'none'})}) ${isMySQL()?sql`on duplicate key update k=k`:sql`on conflict do nothing`}`)
 }
}
