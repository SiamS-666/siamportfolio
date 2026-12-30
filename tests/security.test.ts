import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { NextRequest } from 'next/server'
import { TOTP, Secret } from 'otpauth'
delete process.env.DATABASE_URL
delete process.env.SETUP_KEY_HASH
delete process.env.ADMIN_TOTP
delete process.env.S3_BUCKET
process.env.LOCAL_DB = 'memory://'
const origin = (process.env.APP_URL = 'https://test.example.org')
const key = (process.env.SETUP_KEY = randomBytes(32).toString('hex'))
process.env.SIA_ENCRYPTION_KEY = randomBytes(32).toString('hex')
process.env.SECURITY_FROM = 'alerts@example.org'
process.env.SECURITY_RESEND_KEY = 'mock'
const { GET, POST } = await import('../app/api/cms/[action]/route')
const { db, one, sql } = await import('../lib/db')
const { dailyBackup } = await import('../lib/security')
const { backups } = await import('../lib/backups')
const password = randomBytes(24).toString('hex'),
  email = 'owner@example.org'
let cookie = ''
async function request(action: string, data?: any) {
  const r = new NextRequest(origin + '/api/cms/' + action, {
    method: data ? 'POST' : 'GET',
    headers: { origin, 'X-CMS': '1', 'Content-Type': 'application/json', cookie },
    body: data ? JSON.stringify(data) : undefined,
  })
  return (data ? POST : GET)(r, { params: Promise.resolve({ action }) })
}
test('Authenticator, recovery replay, protected owner, target approval and daily backup', async () => {
  const original = global.fetch
  const sent: any[] = []
  global.fetch = async (url, init) => {
    assert.equal(url, 'https://api.resend.com/emails')
    sent.push(JSON.parse(String(init?.body)))
    return new Response('{}')
  }
  try {
    assert.equal((await request('setup', { key, email, password })).status, 200)
    const login = await request('login', { email, password })
    cookie = login.headers.get('set-cookie')!.split(';')[0]
    const security = (action: string, v = {}) => request('security', { action, current: password, ...v })
    const status = await (await request('security')).json()
    assert.ok(status.owner && status.owner === status.me)
    assert.equal((await security('add', { email: 'admin@example.org', password: key })).status, 403)
    const { secret } = await (await security('begin')).json()
    const totp = new TOTP({ secret: Secret.fromBase32(secret) })
    const code = totp.generate()
    const { recovery } = await (await security('enable', { code })).json()
    assert.equal(recovery.length, 8)
    assert.equal((await request('login', { email, password, code })).status, 401)
    assert.equal((await request('login', { email, password })).status, 401)
    assert.equal((await request('login', { email, password, code: recovery[0] })).status, 200)
    assert.equal((await request('login', { email, password, code: recovery[0] })).status, 401)
    const now = Date.now
    let clock = now()
    try {
      Date.now = () => clock
      const step = async (action: string, args = {}) => {
        clock += 30000
        return security(action, { ...args, code: totp.generate({ timestamp: clock }) })
      }
      assert.equal((await step('add', { email: 'admin@example.org', password: key })).status, 200)
      const { id } = await one(sql`select id from users where email='admin@example.org'`)
      assert.equal((await step('request', { id: status.me })).status, 403)
      assert.equal((await step('request', { id, transfer: true })).status, 403)
      assert.equal((await step('request', { id })).status, 200)
      assert.equal(sent.at(-1).to[0], 'admin@example.org')
      const pin = sent.at(-1).text.match(/minutes: (\d+)/)[1]
      assert.equal((await step('remove', { id, pin: 'bad' })).status, 403)
      assert.equal((await step('remove', { id, pin })).status, 200)
      assert.ok(!(await one(sql`select id from users where id=${id}`)))
      assert.equal((await step('automatic', { enabled: true })).status, 200)
      await dailyBackup()
      await dailyBackup()
      assert.equal((await backups()).length, 1)
    } finally {
      Date.now = now
    }
  } finally {
    global.fetch = original
    await (db.$client as any).close()
  }
})
