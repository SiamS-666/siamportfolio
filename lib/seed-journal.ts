import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { one, sql, type Tx } from './db'
import { change } from './store'
import { blank, blankItem } from './model'
import { upload } from './media'
import notes from './notes.json' with { type: 'json' }

const topics: Record<string, string> = {
  seo: 'SEO strategy',
  local: 'Local SEO',
  shop: 'Ecommerce',
  ai: 'AI search',
}
const services: Record<string, string> = {
  'seo-consulting': '/services#strategy',
  'local-seo': '/services#local',
  geo: '/services#geo',
  aeo: '/answer-engine-optimization-aeo',
  'ecommerce-seo': '/services#ecommerce',
}

// The bootstrap transaction holds the migration lock on both supported databases.
// A second deploy must never overwrite a draft or recreate an archived/deleted post.
export async function seedJournal(tx: Tx) {
  if (await one(sql`select version from studio_migrations where version='journal-001'`, tx)) return
  const actor = { email: 'journal', ip: 'local', role: 'ADMIN' }
  const used = async (slug: string) =>
    (await one(sql`select id from records where slug=${slug}`, tx)) ||
    (await one(sql`select target from redirects where slug=${slug}`, tx))
  const save = (kind: string, data: any, id = randomUUID()) => change(tx, actor, { kind, id, data }, true)
  const page = blank('pages')
  const published = new Date().toISOString()
  if (!(await used('blog'))) {
    await save('pages', {
      ...page,
      slug: 'blog',
      format: 'blog',
      status: 'PUBLISHED',
      title: 'SEO & AI search field notes.',
      excerpt:
        'Why did clicks drop? Can nearby customers find you? Here’s what to check before you spend more on search.',
      seo: {
        ...page.seo,
        title: 'SEO & AI Search Blog | Field Notes by Siam Samin',
        description:
          'Practical guides to search visibility, local SEO, AI answers and ecommerce. Find the cause of traffic drops and help buyers reach the right page.',
      },
    })
    for (const [index, n] of notes.entries()) {
      const slug = 'blog/' + n.id
      if (await used(slug)) continue
      const cover = await save('media', {
        ...(await upload(readFileSync('templates/journal/cover-' + index + '.webp'), true, tx)),
        title: n.name,
        alt: '',
        x: 0.5,
        y: 0.5,
      })
      const hero =
        n.id === 'ranking'
          ? await save('media', {
              ...(await upload(readFileSync('templates/journal/search-guide.webp'), true, tx)),
              title: 'Search visibility guide',
              alt: '',
              x: 0.5,
              y: 0.5,
            })
          : null
      const { id } = await save('pages', {
        ...page,
        title: n.name,
        format: 'post',
        slug,
        cover: cover.id,
        order: index + 1,
        author: 'Siam Samin',
        excerpt: n.summary,
        heroImage: hero?.id,
        quickAnswer: n.answer || n.intro,
        checklist: n.checklist || '',
        topic: topics[n.topic],
        tags: n.id === 'buyer-questions' ? 'Ecommerce' : n.id === 'better-enquiries' ? 'Local SEO' : '',
        noteType: n.kind,
        featured: index < 3,
        seedNote: n.id,
        status: 'PUBLISHED',
        publishAt: published,
        seo: { ...page.seo, description: n.summary, robots: 'noindex,follow' },
      })
      const sections = [
        ...(n.answer ? [['Introduction', n.intro]] : []),
        ...n.steps,
        ...(n.take ? [['Try this', n.take]] : []),
      ]
      for (const [i, [title, body, visual, rows]] of sections.entries()) {
        await save('sections', {
          ...blank('sections', id),
          type: 'about',
          order: i * 10,
          title,
          visual,
          rows,
          items: [{ ...blankItem, body }],
        })
      }
      const links = [
        { ...blankItem, button: 'Explore ' + topics[n.topic] + ' services', url: services[n.target] },
      ]
      if (n.source) links.push({ ...blankItem, button: n.ref, url: n.source })
      if (n.case) links.push({ ...blankItem, button: n.caseName, url: '/case-study/' + n.case })
      await save('sections', {
        ...blank('sections', id),
        type: 'cta',
        order: sections.length * 10,
        title: 'Further reading',
        items: links,
      })
    }
  }
  await tx.execute(sql`insert into studio_migrations(version) values('journal-001')`)
}
