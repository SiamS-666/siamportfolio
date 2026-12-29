import {conversations} from './sia-state'
import { randomUUID, createHash } from 'node:crypto'
import { gzip, gunzip } from 'node:zlib'
import { promisify } from 'node:util'
import { db, sql, isMySQL, rows, one, type Tx } from './db'
import { requireOK } from './store'
import { readAsset, persist, uploadFile } from './media'
import { schemas } from './model'
import { z } from 'zod'

// Use private, non-media keys. Chunk large archives below MySQL packet limits.
const column = () => (isMySQL() ? sql`file_key` : sql`key`)
const digest = (b: Buffer) => createHash('sha256').update(b).digest('hex')
const put = async (t: Tx, k: string, body: Buffer) =>
  t.execute(
    isMySQL()
      ? sql`insert into studio_files(file_key,body) values(${k},${body})`
      : sql`insert into studio_files(key,body) values(${k},decode(${body.toString('base64')},'base64'))`,
  )
export async function backups() {
  const list = await rows(sql`select body from studio_files where ${column()} like 'snapshot:%'`)
  return list
    .map((r) => JSON.parse(Buffer.from(r.body).toString()))
    .sort((a, b) => b.time.localeCompare(a.time))
}
export async function snapshot(reason: string) {
  const id = randomUUID(),
    time = new Date().toISOString()
  const data = await db.transaction(async (t) => {
    const records = await rows(sql`select * from records`, t)
    const revisions = await rows(sql`select * from content_revisions`, t)
    const redirects = await rows(sql`select slug,target from redirects`, t)
    return { format: 1, records, revisions, redirects, chats:await conversations(t), files: {} as Record<string, string> }
  })
  const assets = data.records.filter((r) => r.kind === 'media')
  requireOK(assets.reduce((s, r) => s + r.data.size, 0) <= 64000000, 413)
  for (const r of assets) data.files[r.data.key] = Buffer.from(await readAsset(r.data.key)).toString('base64')
  const body = await promisify(gzip)(Buffer.from(JSON.stringify(data)))
  const meta = {
    id,
    time,
    reason,
    bytes: body.length,
    count: data.records.length,
    assets: assets.length,
    sha256: digest(body),
  }
  await db.transaction(async (t) => {
    for (let i = 0; i < body.length; i += 512000)
      await put(t, 'chunk:' + id + ':' + String(i).padStart(12, '0'), body.subarray(i, i + 512000))
    await put(t, 'snapshot:' + id, Buffer.from(JSON.stringify(meta)))
  })
  return meta
}
export async function archive(raw: unknown) {
  const id = z.uuid().parse(raw)
  const header = await one(sql`select body from studio_files where ${column()}=${'snapshot:' + id}`)
  requireOK(header, 404)
  const chunks = await rows(
    sql`select body from studio_files where ${column()} like ${'chunk:' + id + ':%'} order by ${column()}`,
  )
  const body = Buffer.concat(chunks.map((r) => Buffer.from(r.body)))
  requireOK(digest(body) === JSON.parse(Buffer.from(header.body).toString()).sha256, 409)
  return body
}
export async function importArchive(file: FormDataEntryValue | null) {
  requireOK(file instanceof File && file.size <= 11000000, 413)
  const data = JSON.parse(
    (
      await promisify(gunzip)(Buffer.from(await file.arrayBuffer()), { maxOutputLength: 110000000 })
    ).toString(),
  )
  requireOK(data.format === 1 && Array.isArray(data.records) && Array.isArray(data.redirects) && data.files)
  // Revalidate each external upload. Never accept a storage path from a file.
  for (const r of data.records)
    if (r.kind === 'media') {
      const m = schemas.media.parse(r.data)
      const file = Buffer.from(data.files[m.key], 'base64')
      requireOK(file.length === m.size && m.size <= 8000000, 409)
      let existing
      try {
        existing = await readAsset(m.key)
      } catch {}
      if (!existing || !file.equals(Buffer.from(existing))) {
        const info = await uploadFile(file, m.mime)
        r.data = { ...m, ...info }
      }
    }
  data.redirects = z.array(z.object({ slug: z.string().max(200), target: z.uuid() })).parse(data.redirects)
  return data
}
export async function restoreSource(id: unknown) {
  const data = JSON.parse((await promisify(gunzip)(await archive(id))).toString())
  await snapshot('Before restore')
  for (const r of data.records)
    if (r.kind === 'media') {
      const m = schemas.media.parse(r.data)
      const file = Buffer.from(data.files[m.key], 'base64')
      requireOK(file.length === m.size, 409)
      let existing
      try {
        existing = await readAsset(m.key)
      } catch {}
      if (!existing) await persist(file, m.key, m.mime, db)
    }
  return data
}
export async function removeBackup(raw: unknown) {
  const id = z.uuid().parse(raw)
  await db.execute(
    sql`delete from studio_files where ${column()}=${'snapshot:' + id} or ${column()} like ${'chunk:' + id + ':%'}`,
  )
}
