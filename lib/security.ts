import { randomBytes, randomInt, randomUUID, createHmac, timingSafeEqual } from 'node:crypto'
import { Secret, TOTP } from 'otpauth'
import { z } from 'zod'
import type { NextRequest } from 'next/server'
import { db, one, rows, sql } from './db'
import { limit, password, verifyPassword } from './auth'
import { requireOK, type Actor } from './store'
import { canEncrypt, read, write, seal, open } from './sia-state'
import {
  audit,
  owner,
  notify,
  checkFactor,
  alertOwner,
  mailConfig,
  factorKey,
  digestCode,
} from './protection'
import { snapshot, backups, removeBackup } from './backups'

const actions = z.enum([
  'begin',
  'enable',
  'disable',
  'add',
  'request',
  'remove',
  'transfer',
  'test',
  'automatic',
])
const pin = (scope: string, value: string) =>
  createHmac('sha256', process.env.SIA_ENCRYPTION_KEY!)
    .update(scope + '|' + value)
    .digest('hex')
export async function security(r: NextRequest, user: Actor) {
  const sid = digestCode(r.cookies.get('session')?.value || '')
  const me = await one(sql`select id,email,password,role from users where email=${user.email}`)
  requireOK(me, 401)
  const key = factorKey(me.id),
    admin = me.role === 'ADMIN'
  if (r.method === 'GET') {
    const f = await read(key),
      id = await owner(),
      mail = admin ? await mailConfig() : null
    return {
      enabled: !!f?.secret,
      legacy: !!process.env[me.role + '_TOTP'],
      ready: canEncrypt(),
      remaining: f?.recovery?.length || 0,
      owner: admin ? id : null,
      me: me.id,
      mail: !!(mail?.key && mail.from),
      automatic: admin && !!(await read('security-backup'))?.enabled,
      events: admin
        ? await rows(
            sql`select actor,action,created_at from audit_logs where entity='security' order by created_at desc limit 40`,
          )
        : [],
    }
  }
  await limit('security:' + me.id, 18)
  const b = await r.json(),
    action = actions.parse(b.action)
  const current = z.string().min(1).max(200).parse(b.current)
  await limit('reauth:' + me.id, 12)
  requireOK(await verifyPassword(current, me.password), 403)
  const result: any = await db.transaction(async (t) => {
    await one(sql`select id from studio_state where id=true for update`, t)
    requireOK(
      await one(
        sql`select users.id from users join sessions on users.id=uid where token=${sid} and uid=${me.id} and expires>now() and password=${me.password} for update`,
        t,
      ),
      401,
    )
    const id = await owner(t),
      f = (await read(key, t, true)) || {}
    const code = z
      .string()
      .max(20)
      .parse(b.code || '')
    let out: any = {},
      target = me.id
    if (action === 'begin') {
      requireOK(!f.secret && canEncrypt(), 409)
      await checkFactor(t, me, code)
      const secret = new Secret({ size: 20 }).base32
      await write(t, key, { ...f, pending: seal(key, secret), until: Date.now() + 600000, sid })
      return { secret }
    }
    if (action === 'enable') {
      requireOK(!f.secret && f.sid === sid && f.pending && f.until > Date.now(), 409)
      const secret = open(key, f.pending)
      requireOK(secret && /^\d{6}$/.test(code), 403)
      const now = Date.now(),
        delta = new TOTP({ secret: Secret.fromBase32(secret) }).validate({
          token: code,
          timestamp: now,
          window: 1,
        })
      requireOK(delta !== null, 403)
      const recovery = Array.from({ length: 8 }, () => randomBytes(10).toString('hex'))
      await write(t, key, {
        secret: f.pending,
        step: Math.floor(now / 30000) + delta,
        recovery: recovery.map(digestCode),
      })
      out = { recovery }
    } else {
      await checkFactor(t, me, code)
      if (action === 'disable') {
        requireOK(f.secret, 409)
        await write(t, key, {})
      } else {
        requireOK(admin && id, 403)
        if (action === 'test') return { test: true }
        requireOK(f.secret && /^\d{6}$/.test(code), 403)
        if (action === 'automatic') {
          requireOK(id === me.id, 403)
          await write(t, 'security-backup', { enabled: z.boolean().parse(b.enabled) })
        } else if (action === 'add') {
          requireOK(id === me.id, 403)
          const email = z.email().max(254).parse(b.email.trim().toLowerCase())
          const pass = z.string().min(15).max(200).parse(b.password)
          requireOK(pass.trim().length >= 15 && pass !== current)
          target = randomUUID()
          await write(t, 'security-owner', { id })
          await t.execute(
            sql`insert into users(id,email,password,role) values(${target},${email},${await password(pass)},'ADMIN')`,
          )
        } else {
          target = z.uuid().parse(b.id)
          const other = await one(
            sql`select id,email,last_login_at from users where id=${target} and role='ADMIN' for update`,
            t,
          )
          requireOK(other && target !== me.id && target !== id, 403)
          const transfer = action === 'transfer' || (action === 'request' && b.transfer === true)
          if (transfer)
            requireOK(me.id === id && other.last_login_at && (await read(factorKey(target), t))?.secret, 403)
          const scope = [sid, target, transfer ? 'transfer' : 'remove', id].join('|'),
            k = 'approval:' + me.id
          const a = await read(k, t, true)
          if (action === 'request') {
            requireOK(!a || Date.now() - a.at > 60000, 429)
            const value = String(randomInt(10000000, 100000000))
            await write(t, k, { scope, at: Date.now(), hash: pin(scope, value) })
            return {
              to: transfer ? me.email : other.email,
              subject: transfer ? 'Transfer ownership' : 'Administrator removal',
              body:
                me.email +
                ' requested ' +
                (transfer ? 'ownership transfer to ' : 'removal of ') +
                other.email +
                '. Only approve if intended. Code valid for ten minutes: ' +
                value,
            }
          }
          requireOK(
            a?.scope === scope &&
              Date.now() - a.at < 600000 &&
              /^\d{8}$/.test(b.pin) &&
              timingSafeEqual(Buffer.from(a.hash), Buffer.from(pin(scope, b.pin))),
            403,
          )
          await write(t, k, {})
          if (transfer) await write(t, 'security-owner', { id: target })
          else {
            await t.execute(sql`delete from sessions where uid=${target}`)
            await t.execute(sql`delete from users where id=${target}`)
            await t.execute(
              sql`delete from sia_state where k in (${factorKey(target)},${'approval:' + target})`,
            )
          }
        }
      }
    }
    if (action === 'enable' || action === 'disable')
      await t.execute(sql`delete from sessions where uid=${me.id} and token<>${sid}`)
    await audit(
      t,
      me.email,
      action === 'automatic'
        ? b.enabled
          ? 'Backups enabled'
          : 'Backups disabled'
        : (
            {
              enable: '2FA enabled',
              disable: '2FA disabled',
              add: 'Admin added',
              remove: 'Admin removed',
              transfer: 'Owner transferred',
            } as any
          )[action],
      target,
      user.ip,
    )
    return out
  })
  if (result.to || result.test) {
    const sent = await notify(
      result.to || me.email,
      result.subject || 'Security test',
      result.body || 'Security notification test.',
    )
    await audit(
      db,
      me.email,
      sent ? (result.test ? 'Test email accepted' : 'Approval email accepted') : 'Alert delivery failed',
      me.id,
      user.ip,
    )
    requireOK(sent, 502)
  } else if (!result.secret) await alertOwner('Security change · ' + action, me.email).catch(() => {})
  return { ok: true, secret: result.secret, recovery: result.recovery }
}

export async function dailyBackup() {
  const k = 'security-backup'
  if (!(await read(k))?.enabled) return
  const claim = await db.transaction(async (t) => {
    const b = await read(k, t, true)
    if (!b?.enabled || Date.now() - (b.last || 0) < 86400000) return false
    await write(t, k, { ...b, last: Date.now() })
    return true
  })
  if (!claim) return
  const id = randomUUID()
  try {
    const reason = 'Daily Studio backup'
    await snapshot(reason)
    for (const item of (await backups()).filter((x) => x.reason === reason).slice(7))
      await removeBackup(item.id)
    await audit(db, 'system', 'Backup completed', id, 'local')
  } catch {
    await audit(db, 'system', 'Backup failed', id, 'local')
    await alertOwner('Backup failed', 'system')
  }
}
