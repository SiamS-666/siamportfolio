import { cleanGraph, preferred } from './site-seo'

export function defaultIdentity(base: string) {
  return {
    name: 'Siam Samin',
    jobTitle: 'SEO & AI Search Strategist',
    description:
      'Bangladesh-based SEO consultant and founder of Averpeak, helping businesses improve search visibility and attract qualified enquiries.',
    image: base + '/siam-samin.webp',
    email: 'siam@siamsamin.com',
    sameAs: [
      'https://www.linkedin.com/in/siamsamin',
      'https://www.facebook.com/siamsamin.me/',
      'https://siamsamin.medium.com/',
    ],
    knowsAbout: [
      'Search engine optimization',
      'Technical SEO',
      'Local SEO',
      'Answer engine optimization',
      'Generative engine optimization',
      'AI search optimization',
      'Content strategy',
      'Meta Ads',
      'Digital marketing',
    ],
    knowsLanguage: ['Bengali', 'English'],
    country: 'Bangladesh',
    company: 'Averpeak',
    companyUrl: 'https://averpeak.com/',
  }
}
export function nodes(v: any): any[] {
  if (Array.isArray(v)) return v.flatMap(nodes)
  if (!v || typeof v !== 'object') return []
  return Array.isArray(v['@graph']) ? v['@graph'].flatMap(nodes) : [v]
}
export function checkJSON(code: string) {
  try {
    const v = JSON.parse(code)
    const valid = (x: any): boolean =>
      Array.isArray(x)
        ? !!x.length && x.every(valid)
        : !!x &&
          typeof x === 'object' &&
          ('@graph' in x
            ? Array.isArray(x['@graph']) && valid(x['@graph'])
            : [x['@type']].flat().length > 0 &&
              [x['@type']].flat().every((t) => typeof t === 'string' && t.trim()))
    if (!valid(v)) return 'Each entity needs an @type. Use a JSON-LD object, array or @graph.'
    if (![v].flat().every((x) => x['@context']))
      return 'Include @context on each top-level object, for example https://schema.org.'
    const ids = nodes(v)
      .map((x) => x['@id'])
      .filter(Boolean)
    if (new Set(ids).size !== ids.length) return 'Duplicate @id in this snippet.'
    return ''
  } catch (e) {
    return e instanceof Error ? e.message : 'Invalid JSON'
  }
}
export function conflict(a: any[], b: any[]) {
  return a.some((x) =>
    b.some(
      (y) =>
        (x['@id'] && x['@id'] === y['@id']) ||
        (x['@type'] &&
          x['@type'] === y['@type'] &&
          (!x['@id'] || !y['@id']) &&
          ([
            'WebSite',
            'WebPage',
            'BreadcrumbList',
            'ProfilePage',
            'ContactPage',
            'BlogPosting',
            'Article',
          ].includes(x['@type']) ||
            (!!x.name && x.name === y.name))),
    ),
  )
}
export function structured(settings: any, rec: any, trail: any, blog: any) {
  const d = rec.data,
    base = new URL(settings.domain).origin,
    url = preferred(base, d)
  const profile = settings.identity || defaultIdentity(base)
  const { company, companyUrl, country, ...fields } = profile
  const personId = base + '/#siam',
    siteId = base + '/#site',
    ref = { '@id': personId }
  const person = {
    '@type': 'Person',
    ...ref,
    url: base + '/about',
    ...fields,
    homeLocation: country ? { '@type': 'Country', name: country } : undefined,
    worksFor: company
      ? { '@type': 'Organization', name: company, url: companyUrl || undefined, founder: ref }
      : undefined,
  }
  const website = {
    '@type': 'WebSite',
    '@id': siteId,
    url: base + '/',
    name: profile.name,
    publisher: ref,
    inLanguage: 'en',
  }
  const raw = cleanGraph(d.seo.schema, base, trail)
  const stored = nodes(raw)
  const standard = stored.some((x) => x['@id'] === personId && x['@type'] === 'Person')
  const graph: any[] = []
  const add = (x: any) => {
    if (x && !conflict(graph, [x])) graph.push(x)
  }
  const page: any = {
    '@type': 'WebPage',
    '@id': url + '#page',
    url,
    name: d.seo.title || d.title,
    description: d.seo.description || undefined,
    ...(trail ? { breadcrumb: { '@id': trail['@id'] } } : {}),
  }
  if (standard) {
    add(person)
    add(website)
    for (const n of stored) {
      if (
        n['@id'] === personId ||
        n['@id'] === siteId ||
        (n['@type'] === 'Organization' && n.founder?.['@id'] === personId)
      )
        continue
      if (['WebPage', 'ProfilePage', 'CollectionPage', 'ContactPage'].includes(n['@type'])) {
        Object.assign(n, {
          url,
          name: page.name,
          description: page.description || n.description,
          isPartOf: { '@id': siteId },
        })
        if (!d.slug || d.slug === 'about') n.mainEntity = ref
      }
      if (n['@type'] === 'Article')
        Object.assign(n, {
          url,
          author: ref,
          headline: d.title,
          ...(d.publishAt ? {datePublished:d.publishAt} : {}),
          description: page.description || n.description,
        })
      if (n['@type'] === 'Service') Object.assign(n, { url, provider: ref })
      add(n)
    }
  } else if (!blog) {
    if (!d.slug || d.slug === 'about') {
      add(person)
      add(website)
      page.mainEntity = ref
      page.isPartOf = { '@id': siteId }
    }
    if (d.slug === 'about') page['@type'] = 'ProfilePage'
    if (d.slug === 'contact') page['@type'] = 'ContactPage'
    if (['services', 'case-study'].includes(d.slug)) page['@type'] = 'CollectionPage'
    if (d.format === 'case' || d.slug.startsWith('case-study/')) {
      add(person)
      add({
        '@type': 'Article',
        '@id': url + '#article',
        url,
        headline: d.title,
        author: ref,
        description: page.description,
        mainEntityOfPage: url,
      })
    } else if (d.format === 'service' && d.slug !== 'services') {
      add(person)
      page.mainEntity = { '@id': url + '#service' }
      add({
        '@type': 'Service',
        ...page.mainEntity,
        provider: ref,
        url,
        name: d.title,
        description: page.description,
      })
    }
    if (!stored.some((n) => ['WebPage', 'ProfilePage', 'CollectionPage', 'ContactPage'].includes(n['@type'])))
      add(page)
  }
  if (blog) {
    const item = { ...blog, url, '@id': url + (d.format === 'post' ? '#article' : '#blog') }
    if (d.format === 'post') {
      const own = !d.author || d.author === profile.name || d.author === 'Siam Samin'
      if (own) add(person)
      item.author = own
        ? ref
        : { '@type': 'Person', name: d.author, url: d.authorProfile?.url || undefined }
      item.mainEntityOfPage = url
      if (d.publishAt && rec.updated && Date.parse(rec.updated) >= Date.parse(d.publishAt))
        item.dateModified = new Date(rec.updated).toISOString()
    }
    add(item)
  }
  if (!standard && raw)
    for (const n of stored)
      add({ ...n, '@context': n['@context'] || raw['@context'] || 'https://schema.org' })
  if (d.seo.person && d.seo.person !== profile.name) add({ '@type': 'Person', name: d.seo.person })
  add(trail)
  return [{ '@context': 'https://schema.org', '@graph': graph }]
}
