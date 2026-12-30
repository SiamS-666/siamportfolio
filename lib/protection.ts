import { randomUUID, createHash } from 'node:crypto'
import { Secret, TOTP } from 'otpauth'
import { db, sql, one, type Tx } from './db'
import { read, write, credentials, open } from './sia-state'
import { requireOK } from './store'

export const digestCode = (v: string) => createHash('sha256').update(v).digest('hex')
export const factorKey = (id: string) => 'factor:' + id
export async function checkFactor(t: Tx, u: any, code = '', status = 403) {
  const key = factorKey(u.id),
    f = (await read(key, t, true)) || {}
  const secret = f.secret ? open(key, f.secret) : process.env[u.role + '_TOTP']
  if (!secret) {
    requireOK(!f.secret, 503)
    return
  }
  if (f.secret && /^[a-f0-9]{20}$/.test(code) && f.recovery?.includes(digestCode(code))) {
    await write(t, key, { ...f, recovery: f.recovery.filter((h: string) => h !== digestCode(code)) })
    return
  }
  requireOK(/^\d{6}$/.test(code), status)
  const now = Date.now(),
    delta = new TOTP({ secret: Secret.fromBase32(secret) }).validate({
      token: code,
      window: 1,
      timestamp: now,
    })
  requireOK(delta !== null, status)
  const step = Math.floor(now / 30000) + delta
  requireOK(step > (f.step || 0), status)
  await write(t, key, { ...f, step })
}
export async function owner(t: Tx = db) {
  const stored = await read('security-owner', t)
  if (stored) return stored.id
  const users = (await t.execute(sql`select id,email from users where role='ADMIN' order by created_at,id`))
    .rows
  const email = process.env.STUDIO_OWNER_EMAIL?.toLowerCase()
  if (email) return users.find((u) => u.email === email)?.id
  if (process.env.APP_URL?.includes('siamsamin.com'))
    return users.find(
      (u) =>
        digestCode(u.email.toLowerCase()) ===
        '8628325aae1d031c8e32754d4cd69831c4193a9a01f2c212edc94ab079130af0',
    )?.id
  return users.length === 1 ? users[0].id : undefined
}
export async function mailConfig() {
  const c = await read('config')
  return {
    key: process.env.SECURITY_RESEND_KEY || (c && credentials(c).resendKey),
    from: process.env.SECURITY_FROM || c?.config.from,
  }
}
export async function notify(to: string, subject: string, body: string) {
  try {
    const { key, from } = await mailConfig()
    if (!key || !from || !to) return false
    return (
      await fetch('https://api.resend.com/emails', {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(4500),
        headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from,
          to: [to],
          subject: 'Siam Studio · ' + subject,
          text:
            body +
            '\n\n' +
            new Date().toISOString() +
            ' (UTC)\nIf unexpected, sign in directly at siamsamin.com/admin and review Security.',
        }),
      })
    ).ok
  } catch {
    return false
  }
}
export async function audit(t: Tx, actor: string, action: string, id: string, ip: string) {
  await t.execute(
    sql`insert into audit_logs(id,actor,action,entity,entity_id,ip) values(${randomUUID()},${actor},${action},'security',${id},${ip.slice(0, 100)})`,
  )
}
export async function alertOwner(action: string, actor: string) {
  const id = await owner()
  if (!id) return
  const u = await one(sql`select email from users where id=${id}`)
  if (u && !(await notify(u.email, action, action + ' · ' + actor)))
    await audit(db, 'system', 'Alert delivery failed', id, 'local')
}
