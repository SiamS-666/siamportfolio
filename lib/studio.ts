import {read as readState} from './sia-state'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { db, one, rows, sql, isMySQL, type Tx } from './db'
import { change, requireOK, type Actor } from './store'
import { schemas } from './model'
import { password } from './auth'
import { serve } from './render'

export async function workspace(user: Actor) {
  const profile=await one(sql`select id,display_name from users where email=${user.email}`)
  const admin = user.role === 'ADMIN'
  const records = await rows(
    sql`select id,version,kind,updated,data from records where kind in ('pages','projects','categories','media','site_settings') order by updated desc,id`,
  )
  const pages = records
    .filter((r) => r.kind === 'pages')
    .map(({ data, ...r }) => {
      const { fields, collections, working, ...summary } = data
      return { ...r, data: summary, hasDraft: !!working }
    })
  const settings = records.find((r) => r.kind === 'site_settings')
  return {
    user,
    displayName:profile?.display_name||'',
    photo:profile?(await readState('avatar:'+profile.id))?.photo||'':'',
    pages,
    siaCount:admin?await one(isMySQL()?sql`select count(*) as n from sia_state where k like 'chat:%' and json_unquote(json_extract(data,'$.read'))='false' and json_unquote(json_extract(data,'$.archived'))='false'`:sql`select count(*) as n from sia_state where k like 'chat:%' and data->>'read'='false' and data->>'archived'='false'`).then(r=>Number(r.n)).catch(()=>0):0,
    authors: settings?.data.authors || [],
    settings: admin ? settings : null,
    indexable: process.env.INDEXABLE === 'true',
    engine: isMySQL() ? 'MySQL' : 'PostgreSQL',
    projects: records.filter((r) => r.kind === 'projects'),
    categories: records.filter((r) => r.kind === 'categories'),
    media: records.filter((r) => r.kind === 'media'),
    usage: await rows(sql`select asset_id,count(*) as total from media_usage group by asset_id`),
    leads: admin
      ? await rows(
          sql`select id,version,updated,kind,data from records where kind='inquiries' and ${isMySQL()?sql`coalesce(json_unquote(json_extract(data,'$.details.conversation')),'')=''`:sql`coalesce(data->'details'->>'conversation','')=''`} order by updated desc limit 500`,
        )
      : [],
    activity: admin ? await rows(sql`select * from audit_logs order by created_at desc limit 100`) : [],
    users: admin
      ? await rows(
          sql`select id,email,display_name,role,created_at,last_login_at,(select count(*) from sessions s where s.uid=users.id and expires>now()) as active from users`,
        )
      : [],
    redirects: admin ? await rows(sql`select redirects.slug,target from redirects order by slug`) : [],
  }
}
const children = (id: string, t: Tx = db) =>
  rows(
    sql`select r.id,r.version,r.data from records r join page_sections s on s.id=r.id where page_id=${id} order by sort_order,r.id`,
    t,
  )
export async function documentFor(id: string) {
  const rec = await one(
    sql`select id,version,data from records where kind='pages' and id=${z.uuid().parse(id)}`,
  )
  requireOK(rec, 404)
  const { working, ...page } = rec.data
  const items = await children(id)
  return {
    id,
    version: rec.version,
    base: items.map((r) => [r.id, r.version]),
    live: page,
    ...(working || { page, blocks: items.map((r) => r.data) }),
  }
}
const payload = z.object({
  id: z.uuid(),
  version: z.number().int().optional(),
  base: z.array(z.tuple([z.uuid(), z.number()])).default([]),
  intent: z.enum(['draft', 'publish', 'preview', 'discard', 'unpublish']),
  page: schemas.pages.omit({ working: true }),
  blocks: z.array(schemas.sections).max(120),
})
export async function writeDocument(user: Actor, input: any, request: Request) {
  const { id, version, base, intent, page, blocks } = payload.parse(input)
  const admin = user.role === 'ADMIN'
  requireOK(admin || intent === 'draft' || intent === 'preview', 403)
  const clean = blocks.map((block, i) => ({ ...block, page: id, order: i * 10 }))
  if (intent === 'preview') {
    const res = await serve(request, 'preview', { id, data: page, blocks: clean })
    return { html: await res.text() }
  }
  return db.transaction(async (t) => {
    const old = await one(sql`select * from records where id=${id} for update`, t)
    requireOK(old ? old.kind === 'pages' && old.version === version : !version, 409)
    requireOK(admin || !old || old.data.status === 'DRAFT', 403)
    requireOK(!old?.data.archived, 409)
    const current = await children(id, t)
    requireOK(JSON.stringify(base) === JSON.stringify(current.map((x) => [x.id, x.version])), 409)
    const home = old?.data.slug === ''
    requireOK(home ? page.slug === '' && !page.publishAt : !!page.slug, 409)
    requireOK(!['robots.txt', 'sitemap.xml', 'siam-samin.webp'].includes(page.slug))
    const { working, ...live } = old?.data || {}
    const prior = old ? { ...live, snapshot: current.map((r) => r.data) } : undefined
    if (intent === 'discard') {
      requireOK(working, 409)
      return change(t, user, { kind: 'pages', id, version, data: live })
    }
    if (intent === 'draft' && live.status === 'PUBLISHED') {
      return change(t, user, {
        kind: 'pages',
        id,
        version,
        data: { ...live, working: { page, blocks: clean } },
      })
    }
    requireOK(!home || intent === 'publish', 409)
    if (
      intent === 'publish' &&
      live.status === 'PUBLISHED' &&
      (!live.publishAt || Date.parse(live.publishAt) <= Date.now())
    )
      requireOK(!page.publishAt || Date.parse(page.publishAt) <= Date.now(), 409)
    const data = { ...page, status: intent === 'publish' ? 'PUBLISHED' : 'DRAFT', archived: false }
    if (intent === 'publish' && page.format === 'post' && !data.publishAt) {
      // Keep the original publication date on edits, but let a cleared schedule publish now.
      data.publishAt = live.publishAt && Date.parse(live.publishAt) <= Date.now()
        ? live.publishAt
        : new Date().toISOString()
    }
    const result = await change(t, user, { kind: 'pages', id, version, data }, false, prior)
    for (let i = 0; i < Math.max(current.length, clean.length); i++) {
      const row = current[i],
        block = clean[i]
      if (row && block && JSON.stringify(row.data) === JSON.stringify(block)) continue
      await change(t, user, {
        kind: 'sections',
        id: row?.id,
        version: row?.version,
        ...(block ? { data: block } : { remove: true }),
      })
    }
    return result
  })
}
export async function manage(user: Actor, b: any) {
  requireOK(user.role === 'ADMIN', 403)
  const action = z
    .enum(['add-editor', 'remove-editor', 'revoke', 'redirect', 'remove-redirect'])
    .parse(b.action)
  return db.transaction(async (t) => {
    let target = ''
    if (action === 'add-editor') {
      const email = z.email().max(254).parse(b.email.trim().toLowerCase())
      const secret = z.string().min(15).max(200).parse(b.password)
      requireOK(secret.trim().length >= 15)
      target = randomUUID()
      await t.execute(
        sql`insert into users(id,email,password,role) values(${target},${email},${await password(secret)},'EDITOR')`,
      )
    } else if (action === 'remove-editor') {
      target = z.uuid().parse(b.id)
      requireOK(await one(sql`select id from users where id=${target} and role='EDITOR' for update`, t), 403)
      await t.execute(sql`delete from sessions where uid=${target}`)
      await t.execute(sql`delete from users where id=${target} and role='EDITOR'`)
    } else if (action === 'revoke') {
      target = z.uuid().parse(b.id)
      requireOK(await one(sql`select id from users where id=${target} and role='EDITOR' for update`,t),403)
      await t.execute(sql`delete from sessions where uid=${target}`)
    } else {
      const slug = z
        .string()
        .max(200)
        .regex(/^[a-z0-9-]+(\/[a-z0-9-]+)*$/)
        .parse(b.slug)
      requireOK(!/^(admin|api|media|static|preview)(\/|$)/.test(slug))
      target = z.uuid().parse(b.target)
      if (action === 'redirect') {
        requireOK(!(await one(sql`select id from records where slug=${slug}`, t)), 409)
        requireOK(
          await one(sql`select id from records where id=${target} and kind in ('pages','projects')`, t),
        )
        await t.execute(sql`insert into redirects values(${slug},${target})`)
      } else await t.execute(sql`delete from redirects where slug=${slug} and target=${target}`)
    }
    await t.execute(
      sql`insert into audit_logs(id,actor,action,entity,entity_id,ip) values(${randomUUID()},${user.email},${action},'settings',${target},${user.ip})`,
    )
    return { success: true }
  })
}
