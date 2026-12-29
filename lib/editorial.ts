import { one, rows, sql, type Tx } from './db'
import { change } from './store'
import { portrait } from './model'

export async function editorialDefaults(t: Tx) {
  const key = 'editorial-20261229-v1'
  if (await one(sql`select version from studio_migrations where version=${key}`, t)) return
  const user = { role: 'ADMIN', email: 'studio-setup', ip: 'local' }
  const existing = await rows(sql`select data from records where kind='categories'`, t)
  const topics = [
    'SEO strategy',
    'Technical SEO',
    'On-page SEO',
    'Local SEO',
    'Ecommerce',
    'AI search',
    'GEO',
    'AEO',
    'Content marketing',
    'Google Ads',
    'Meta Ads',
    'Analytics',
    'Conversion optimization',
    'SEO',
  ]
  for (const title of topics) {
    const slug = title.toLowerCase().replace(/ /g, '-')
    if (!existing.some((c) => c.data.slug === slug || c.data.title.toLowerCase() === title.toLowerCase()))
      await change(t, user, { kind: 'categories', data: { title, slug } })
  }
  const r = await one(sql`select * from records where kind='site_settings' for update`, t)
  const authors = r?.data.authors || []
  if (r && !authors.some((a: any) => a.name.trim().toLowerCase() === 'siam samin')) {
    const profile = {
      id: 'ee03fa10-43b0-4cd0-9541-315c544257fe',
      name: 'Siam Samin',
      photo: portrait,
      url: 'https://siamsamin.com/about',
      role: 'SEO & AI Search Consultant · Founder of Averpeak',
      bio: 'I help businesses turn search traffic into sales, bookings and qualified leads through technical SEO, local search and AI search optimization.',
    }
    await change(t, user, {
      kind: r.kind,
      id: r.id,
      version: r.version,
      data: { ...r.data, authors: [profile, ...authors] },
    })
  }
  await t.execute(sql`insert into studio_migrations(version) values(${key})`)
}
