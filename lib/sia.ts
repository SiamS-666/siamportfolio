import { randomBytes, randomUUID, createHash } from 'node:crypto'
import { z } from 'zod'
import { db, sql, one } from './db'
import { requireOK, type Actor } from './store'
import { limit } from './auth'
import {
  canEncrypt,
  conversations,
  credentials,
  expire,
  keyNames,
  publicConfig,
  read,
  reserve,
  seal,
  settings,
  usageKey,
  write,
} from './sia-state'
import { respond, testProvider } from './sia-model'

const date = () => new Date().toISOString()
const hash = (value: string) => createHash('sha256').update(value).digest('hex')
const fallback = { fallback: true, answer: '' }
const schema = z
  .strictObject({
    token: z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .optional(),
    submissionKey: z.string().regex(/^[a-f0-9]{64}$/).optional(),
    consent: z.literal(true),
    path: z
      .string()
      .max(210)
      .regex(/^\/(?:[a-zA-Z0-9-]+\/)*[a-zA-Z0-9-]*$/),
    context: z.strictObject({
      step: z.enum(['goal','social','site','name','contact','more','extra','chat']),
      goal: z.string().max(1000),
      noSite: z.boolean(),
    }).optional(),
    message: z.string().trim().min(1).max(1000).optional(),
    lead: z
      .strictObject({
        name: z
          .string()
          .trim()
          .min(1)
          .max(80)
          .regex(/^[^\r\n]+$/),
        email: z.union([z.email().max(254), z.literal('')]).default(''),
        whatsapp: z.string().regex(/^\+[1-9]\d{7,14}$/).optional(),
        interest: z.string().trim().min(1).max(1000),
        extra: z.string().trim().max(1000).optional(),
        answers: z.array(z.string().max(1000)).max(12).optional(),
        noSite: z.boolean().optional(),
        social: z.string().trim().max(200).optional(),
        transcript: z.array(z.object({role:z.enum(['user','assistant']),content:z.string().min(1).max(1800)})).max(50).optional(),
        website: z.string().trim().max(200).optional().default(''),
        consent: z.literal(true),
      }).refine(v => !!(v.email || v.whatsapp) && (!!v.website || v.noSite === true))
      .optional(),
  })
  .refine((v) => !!v.message !== !!v.lead)

async function sendMail(c: any, chat?: any) {
  if (!c.resendKey || !c.from) return false
  const l = chat?.lead
  const text = l
    ? [
        'Someone requested a follow-up through Sia.',
        'Name: ' + l.name,
        l.email ? 'Email: ' + l.email : 'WhatsApp: ' + l.whatsapp,
        'Website: ' + (l.website || (l.noSite?'No website yet':'Not supplied')),
        ...(l.social?['Facebook / Instagram: '+l.social]:[]),
        ...(l.interest?['Goal / service: '+l.interest]:[]),
        ...(l.extra?['Additional message: '+l.extra]:[]),
        'Source: ' + chat.path,
        'Interest: ' + chat.service,
        'Estimated priority: ' + chat.priority,
        'Summary: ' + (chat.summary || 'Direct follow-up requested'),
        'Open in Siam Studio: https://siamsamin.com/admin?sia=' + chat.id,
        ...(c.transcript
          ? ['Conversation', ...chat.messages.map((m: any) => m.role + ': ' + m.content)]
          : []),
      ].join('\n\n')
    : 'Sia notification test. Your email connection is working.'
  try {
    const result = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(5500),
      headers: {
        Authorization: 'Bearer ' + c.resendKey,
        'Content-Type': 'application/json',
        'Idempotency-Key': 'sia/' + (chat?.id || randomUUID()),
      },
      body: JSON.stringify({
        from: c.from,
        to: [c.recipient],
        reply_to: l?.email || undefined,
        subject: l ? 'Sia · New follow-up request · ' + chat.id.slice(0, 8) : 'Sia · Email connection test',
        text,
      }),
    })
    return result.ok && !!(await result.json()).id
  } catch {
    return false
  }
}

// Claim a pending delivery before contacting Resend. Stable idempotency keys protect retries.
async function deliver(k: string, c: any, manual = false) {
  if (!c.notifications) return
  const thread = await db.transaction(async (t) => {
    const chat = await read(k, t, true)
    if (
      !chat?.lead ||
      !['pending', 'failed'].includes(chat.mail) ||
      (chat.nextAttempt > Date.now() && (!manual || chat.mail === 'pending'))
    )
      return
    chat.mail = 'pending'
    chat.attempts = (chat.attempts || 0) + 1
    chat.nextAttempt = Date.now() + 60000
    await write(t, k, chat)
    return chat
  })
  if (!thread) return
  const sent = await sendMail(c, thread)
  await db.transaction(async (t) => {
    const chat = await read(k, t, true)
    if (!chat || chat.attempts !== thread.attempts) return
    chat.mail = sent ? 'sent' : 'failed'
    chat.nextAttempt = Date.now() + 60000 * chat.attempts
    await write(t, k, chat)
  })
}
export async function maintainSia() {
  const row = await read('config')
  if (!row) return
  await expire(row.config.retention)
  if (!row.config.notifications) return
  const threads = await conversations()
  const due = threads.find(
    (r) => r.lead && ['pending', 'failed'].includes(r.mail) && r.attempts < 3 && r.nextAttempt <= Date.now(),
  )
  if (due) await deliver('chat:' + due.id, { ...row.config, ...credentials(row) })
}
export async function chatRequest(body: unknown, ip: string) {
  const b = schema.parse(body)
  const row = await read('config')
  if (row?.config.mode !== 'ai') return fallback
  const c = { ...row.config, ...credentials(row) }
  await limit('sia:' + ip, ip === 'local' || ip === 'unknown' ? 120 : 30)
  const token = b.token || (b.lead && b.submissionKey) || randomBytes(32).toString('hex')
  const secret = hash(token)
  const key =
    'chat:' +
    secret.slice(0, 8) +
    '-' +
    secret.slice(8, 12) +
    '-4' +
    secret.slice(13, 16) +
    '-a' +
    secret.slice(17, 20) +
    '-' +
    secret.slice(20, 32)
  const id = key.slice(5)
  const at = date()
  if (b.lead) await limit('sia-handoff:' + ip, ip === 'local' || ip === 'unknown' ? 25 : 5)
  const thread = await db.transaction(async (t) => {
    let chat = await read(key, t, true)
    if(chat?.lead && b.lead && b.submissionKey && chat.secret===secret && chat.handoffKey===hash(b.submissionKey))return chat
    if (b.token)
      requireOK(
        chat && chat.secret === secret && Date.parse(chat.updated) > Date.now() - 86400000 * c.retention,
        404,
      )
    else {
      requireOK(!chat, 409)
      chat = {
        id,
        created: at,
        path: b.path,
        secret,
        consentAt: at,
        messages: [],
        stage: 'New',
        archived: false,
        summary: '',
        priority: 'Low',
        service: 'General',
        provider: '',
        notes: '',
        followUp: '',
        mail: 'none',
      }
    }
    requireOK(!chat.lead && !(chat.busyUntil > Date.now()), 409)
    chat.read = false
    chat.updated = at
    if (b.lead) {
      const {interest, extra, noSite, social, transcript, answers, ...contact} = b.lead
      chat.lead = {...contact,interest,extra,noSite,social}
      if(b.submissionKey)chat.handoffKey=hash(b.submissionKey)
      if(interest || extra || noSite){
        const brief = [interest, noSite ? 'No website yet' : contact.website, social && ('Facebook / Instagram: '+social), extra].filter(Boolean).join(' · ')
        chat.service = interest?.slice(0,90) || chat.service
        chat.summary = brief.slice(0,800)
        const replies = (answers?.length ? answers : [brief]).map(content => ({role:'user' as const, content:content.slice(0,1800), at}))
        // Client transcript is historical display only, never model instructions.
        chat.messages = transcript?.length ? transcript.map(m=>({...m,at})) : [...chat.messages.slice(replies.length - 60), ...replies]
      }
      chat.sharedAt = at
      if (c.notifications) {
        chat.mail = 'pending'
        chat.attempts = 0
        chat.nextAttempt = 0
      }
      chat.messages.push({role:'assistant',content:'Thank you, '+contact.name+'! Your details are saved for Siam. He can follow up personally. I appreciate your time.',at})
      chat.messages=chat.messages.slice(-60)
    } else {
      requireOK(chat.messages.length < 60, 429)
      chat.messages.push({ role: 'user', content: b.message, at })
      chat.busyUntil = Date.now() + 30000
    }
    await write(t, key, chat)
    return chat
  })
  if (b.lead) {
    if (c.notifications) await deliver(key, c).catch(() => {})
    return {
      token,
      answer: 'Thank you, ' + thread.lead.name + '! Your details are saved for Siam. He can follow up personally. I appreciate your time.',
      submitted: true,
      fallback: false,
    }
  }
  const answer = (await reserve(c.dailyLimit))
    ? await respond(c, thread.messages, b.path, b.context).catch(() => null)
    : null
  await db.transaction(async (t) => {
    const chat = await read(key, t, true)
    if (!chat || chat.busyUntil !== thread.busyUntil) return
    chat.busyUntil = 0
    if (answer) {
      chat.messages.push({ role: 'assistant', content: answer.answer, at: date() })
      chat.updated = date()
      chat.service = answer.service
      chat.priority = answer.priority
      chat.provider = answer.provider
      chat.summary = answer.summary
    }
    await write(t, key, chat)
  })
  return answer
    ? { token, answer: answer.answer, intent: answer.intent, links: answer.links, fallback: false }
    : { token, ...fallback }
}

const patch = z.object({
  notes: z.string().max(4000),
  read: z.boolean(),
  stage: z.enum(['New', 'Contacted', 'Qualified', 'Won', 'Closed']),
  followUp: z.union([z.literal(''), z.iso.date()]),
  archived: z.boolean(),
})
export async function siaAdmin(user: Actor, b?: any) {
  requireOK(user.role === 'ADMIN', 403)
  const row = await read('config')
  requireOK(row, 503)
  const keys = credentials(row),
    c = { ...row.config, ...keys }
  if (!b) {
    await expire(c.retention)
    return {
      version: row.version,
      config: row.config,
      canEncrypt: canEncrypt(),
      keys: Object.fromEntries(keyNames.map((k) => [k, !!keys[k]])),
      threads: await conversations(),
      usage: (await read(usageKey()))?.n || 0,
    }
  }
  if (b.action === 'settings') {
    const config = settings.parse(b.config)
    const secrets = z.partialRecord(z.enum(keyNames), z.string().trim().max(512)).parse(b.keys || {})
    const next = { ...row.keys }
    for (const k of keyNames)
      if (secrets[k] !== undefined) {
        if (secrets[k]) next[k] = seal(k, secrets[k])
        else delete next[k]
      }
    const updated = { config, keys: next, version: row.version + 1 }
    const available = credentials(updated)
    if (config.mode === 'ai')
      requireOK(
        config.provider === 'cloudflare' ? config.cfAccount && available.cfToken : available.groqKey,
        422,
      )
    if (config.notifications) requireOK(config.from && available.resendKey, 422)
    await db.transaction(async (t) => {
      const current = await read('config', t, true)
      requireOK(current.version === b.version, 409)
      await write(t, 'config', updated)
      await write(t, 'public', publicConfig(config))
      await t.execute(
        sql`insert into audit_logs(id,actor,action,entity,entity_id,ip) values(${randomUUID()},${user.email},'UPDATE','sia_settings',${randomUUID()},${user.ip})`,
      )
    })
    return { ok: true }
  }
  if (['trial', 'test', 'test-email'].includes(b.action)) {
    await limit('sia-tests:' + user.email, 15)
    if (b.action === 'trial') {
      requireOK(await reserve(c.dailyLimit), 429)
      const result = await respond(
        c,
        [{ role: 'user', content: z.string().trim().min(1).max(1000).parse(b.message) }],
        '/',
      )
      return { answer: result.answer, provider: result.provider }
    }
    if (b.action === 'test-email') requireOK(await sendMail(c), 502)
    else requireOK(await testProvider(c, z.enum(['groq', 'cloudflare']).parse(b.provider)), 502)
    return { ok: true }
  }
  const k = 'chat:' + z.uuid().parse(b.id)
  if (b.action === 'retry') {
    requireOK(c.notifications && (await read(k))?.mail === 'failed', 409)
    await deliver(k, c, true)
    requireOK((await read(k))?.mail === 'sent', 502)
  } else
    await db.transaction(async (t) => {
      const chat = await read(k, t, true)
      requireOK(chat, 404)
      if (b.action === 'delete') await t.execute(sql`delete from sia_state where k=${k}`)
      else {
        requireOK(b.action === 'update')
        await write(t, k, { ...chat, ...patch.parse(b) })
      }
    })
  return { ok: true }
}
