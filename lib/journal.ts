import { readFileSync } from 'node:fs'
import { load, type CheerioAPI } from 'cheerio'
import { rows, sql } from './db'
import { publicRecord } from './model'
import { safe } from './template'

// Only the unmodified layout is shared. Each request renders fresh CMS data and filters.
const layouts = new Map<string, string>()
function file(name: 'layout' | 'article' | 'archive') {
  const cached = layouts.get(name)
  if (cached !== undefined) return cached
  const html = readFileSync('templates/journal/' + name + '.html', 'utf8')
  if (process.env.NODE_ENV === 'production') layouts.set(name, html)
  return html
}
const esc = (s: unknown) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const image = (s: string) =>
  /^[a-f0-9-]{36}$/i.test(s) ? '/media/' + s : safe(s || '/static/journal/cover-0.webp')
const fmt = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  year: 'numeric',
  day: 'numeric',
  timeZone: 'Asia/Dhaka',
})
const icons: Record<string, string> = {
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',
  calendar:
    '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M8 14h1m3 0h1m3 0h1m-9 3h1m3 0h1"/>',
  arrow: '<path d="M5 19 19 5M6 5h13v13"/>',
  save: '<path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16l-6-4Z"/>',
  eye: '<path d="M2 12Q12 -4 22 12Q12 28 2 12Z"/><circle cx="12" cy="12" r="3"/>',
}
const icon = (name: string, size = 16) =>
  `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`
const postDate = (s: string) =>
  s
    ? `<time datetime="${esc(s)}">${icon('calendar')} ${fmt.format(new Date(s))}</time><b aria-hidden="true">·</b>`
    : ''
const details = (p: any) =>
  `<div class="details">${postDate(p.publishAt)}<span>${icon('clock')} ${p.minutes} min read</span></div>`
const typeLabel = (p: any) => esc([p.topic, p.noteType].filter(Boolean).join(' / '))
const thumb = (p: any, high = false) =>
  `<img alt="" width="699" height="372" src="${esc(image(p.cover))}" ${high ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`
const getText = (b: any) =>
  [
    b.title,
    b.rows,
    ...b.items.flatMap((x: any) => (x.hidden ? [] : [x.title, x.body])),
    b.html ? load(b.html).text() : '',
  ].join(' ')
function describe(id: string, p: any, content: string) {
  const words = [p.quickAnswer, content, p.checklist].join(' ').trim().split(/\s+/).filter(Boolean).length
  return {
    ...p,
    id,
    searchTerms: [...new Set(content.toLowerCase().split(/\s+/))].join(' ').slice(0, 5000),
    minutes: p.readMinutes || Math.max(1, Math.ceil(words / 200)),
    topic: p.topic?.trim() || 'SEO strategy',
    words,
  }
}
function assetURL(v: string, base: string) {
  try {
    return new URL(image(v), base).href
  } catch {
    return undefined
  }
}
const recent = (a: any, b: any) => (Date.parse(b.publishAt) || 0) - (Date.parse(a.publishAt) || 0)
const tagKey = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, '-')
    .replace(/^-|-$/g, '')
const tags = (p: any) =>
  [p.topic, ...(p.tags || '').split(',')].map((x: string) => x.trim()).filter((x: string) => tagKey(x))
function tagMap(posts: any[]) {
  const m = new Map<string, string>()
  for (const p of posts) for (const t of tags(p)) if (!m.has(tagKey(t))) m.set(tagKey(t), t)
  return m
}
function archive($: CheerioAPI, d: any, posts: any[], tag: string) {
  const heading = d.title.trim().split(/\s+/)
  const ending = heading.splice(-2).join(' ')
  $('.lead h1')
    .text(heading.length ? heading.join(' ') + ' ' : '')
    .append('<em>' + esc(ending) + '</em>')
  $('.lead>p').text(d.excerpt || 'Practical advice on search and growth for business owners.')
  const topics = tagMap(posts)
  const selected = topics.has(tag) ? tag : ''
  for (const [k, t] of topics)
    $('.filters [data-show=saved]').before(
      `<button data-show="tag-${k}" aria-pressed="${selected === k}">${esc(t)}</button>`,
    )
  if (selected) $('.filters [data-show=all]').attr('aria-pressed', 'false')
  const matches = (p: any) => !selected || tags(p).map(tagKey).includes(selected)
  const picks = posts.filter((p) => p.featured)
  const slides = (picks.length ? picks : posts).slice(0, 5)
  $('#position').text('01 / ' + String(slides.length).padStart(2, '0'))
  if (slides.length < 2) $('.turn').remove()
  if (!slides.length) $('.cover').remove()
  $('.cover').append(
    slides
      .map(
        (p, i) =>
          `<div class="slide" ${i ? 'hidden' : ''}><a href="/${p.slug}"><div class="hero-art">${thumb(p, !i)}</div><div class="cover-row"><div><span class="micro">${typeLabel(p)}</span><h2>${esc(p.title)}</h2>${details(p)}</div><i>${icon('arrow', 22)}</i></div></a></div>`,
      )
      .join(''),
  )
  $('#result-count').text(
    posts.filter(matches).length + (posts.filter(matches).length === 1 ? ' note' : ' notes'),
  )
  $('.catalog').html(
    posts
      .map(
        (
          p,
          i,
        ) => `<article class="entry" data-id="${p.id}" data-minutes="${p.minutes}" data-date="${Date.parse(p.publishAt) || 0}" data-topic="${tags(p).map(tagKey).join(' ')}" ${matches(p) ? '' : 'hidden'} data-keywords="${esc(p.searchTerms || '')}">
 <a aria-labelledby="title-${i}" href="/${p.slug}"><div class="art">${thumb(p)}</div>
 <div class="entry-body"><span class="micro">${typeLabel(p)}</span><h3 id="title-${i}">${esc(p.title)}</h3><p>${esc(p.excerpt || p.seo.description)}</p><div class="open-link">${details(p)}<span class="go-read">${icon('arrow', 19)}</span></div></div></a>
 <button class="save tool" aria-label="Save ${esc(p.title)}" data-save="${p.id}" aria-pressed="false" title="Save note">${icon('save', 19)}</button>
 <button class="peek tool" data-preview="/${p.slug}" aria-label="Quick read – ${esc(p.title)}" title="Quick read">${icon('eye', 20)}</button></article>`,
      )
      .join(''),
  )
  $('.paths [data-note]').each((_, a) => {
    const p = posts.find((x) => x.seedNote === $(a).attr('data-note'))
    if (!p) {
      $(a).remove()
      return
    }
    $(a)
      .attr('href', '/' + p.slug)
      .find('span')
      .text(p.title)
  })
  $('.paths article').each((_, a) => {
    if (!$(a).find('a').length) $(a).remove()
  })
  if (!$('.paths a').length) $('#paths').remove()
  else
    $('.paths article').each((i, a) => {
      $(a)
        .find('.micro')
        .text('0' + (i + 1) + ' / 0' + $('.paths article').length)
    })
}
function article($: CheerioAPI, p: any, others: any[], base: string) {
  const author = p.author || 'Siam Samin'
  $('[data-article]').attr('data-article', p.id)
  $('.front .tag').text([p.topic, p.noteType].filter(Boolean).join('  //  '))
  $('.path b').text(p.topic)
  const split = p.title.split(' '),
    tail = split.length > 4 ? split.splice(-2).join(' ') : ''
  $('.hero h1')
    .text(split.join(' '))
    .append(tail ? ' <em>' + esc(tail) + '</em>' : '')
  $('.front>div>p').text(p.excerpt || p.seo.description)
  $('.visual img').attr('src', image(p.heroImage || p.cover))
  $('.by b,.author h3').text(author)
  if(p.authorProfile){
    const a=p.authorProfile
    $('.author').empty()
    if(a.photo) $('.by img').attr({src:image(a.photo),alt:a.name})
    else $('.by img').remove()
    if(a.url) $('.by a').attr('href',a.url)
    else $('.by a').removeAttr('href')
    $('.author').append('<div><h3>'+esc(a.name)+'</h3><strong>'+esc(a.role)+'</strong><p>'+esc(a.bio)+'</p></div>')
  }else if (author !== 'Siam Samin') {
    $('.author,.by img').remove()
    $('.by a').removeAttr('href')
  }
  $('.by').append(details(p))
  $('#save').attr('data-save', p.id)
  const address = encodeURIComponent(base + '/' + p.slug)
  $('.share a').each((i, a) => {
    $(a).attr(
      'href',
      [
        'https://www.linkedin.com/sharing/share-offsite/?url=',
        'https://www.facebook.com/sharer/sharer.php?u=',
        'mailto:?subject=' + encodeURIComponent(p.title) + '&body=',
      ][i] + address,
    )
  })
  if (p.quickAnswer) $('#answer p').text(p.quickAnswer)
  else $('#answer').remove()
  const tasks =
    p.checklist
      ?.split('\n')
      .map((s: string) => s.trim())
      .filter(Boolean) || []
  if (tasks.length)
    $('.check-tools').before(
      tasks.map((s: string) => '<label><input type="checkbox"><span>' + esc(s) + '</span></label>').join(''),
    )
  else $('#checklist').remove()
  $('.reference').remove()
  const allTags = tagMap([p, ...others])
  const ownTags = tags(p).map(tagKey)
  $('.jump').after(
    '<section class="topics"><h2 class="tag">Browse by topic</h2><div>' +
      [...allTags]
        .map(
          ([key, name]) =>
            `<a class="${ownTags.includes(key) ? 'current' : ''}" href="/blog?tag=${encodeURIComponent(key)}#library">${esc(name)}</a>`,
        )
        .join('') +
      '</div></section>',
  )
  const byTopic = others.filter((x) => tags(x).some((t: string) => ownTags.includes(tagKey(t))))
  const related = [...new Set([...byTopic, ...others])],
    featured = others.filter((x) => x.featured)
  const groups = [
    ['Related', related],
    ['Latest', [...others].sort((a, b) => recent(a, b) || b.order - a.order)],
    ['Featured', [...new Set([...featured, ...others])]],
  ] as const
  for (const [title, list] of groups) {
    const ids = list
      .slice(0, 2)
      .map((x) => x.id)
      .join(' ')
    if (!ids || (title === 'Featured' && !featured.length)) continue
    $('.reading-tabs').append(
      `<button data-picks="${ids}" aria-pressed="${title === 'Related'}">${title}</button>`,
    )
  }
  if (!others.length) $('.related').remove()
  if (others.length <= 2) $('#next').remove()
  related
    .slice(0, 2)
    .forEach((x) =>
      $('.recommendations').append(
        `<a class="mini" data-note="${x.id}" href="/${x.slug}">${thumb(x)}<span><strong>${esc(x.title)}</strong><small>${x.minutes} min read</small></span></a>`,
      ),
    )
  const mini = related.slice(0, 2)
  $('.cards').html(
    related
      .slice(0, 5)
      .map(
        (x) =>
          `<article data-id="${x.id}" ${mini.includes(x) ? 'hidden' : ''}><a href="/${x.slug}">${thumb(x)}<div><div class="tag">${esc(x.topic)}</div><h3>${esc(x.title)}</h3><div class="row">${details(x)}<b>${icon('arrow', 19)}</b></div></div></a></article>`,
      )
      .join(''),
  )
  // Additional candidates are inert until the reader changes recommendation tabs.
  const ids = new Set(
    $('.reading-tabs button')
      .map((_, a) => $(a).attr('data-picks') || '')
      .get()
      .join(' ')
      .split(' '),
  )
  for (const x of related.slice(5))
    if (ids.has(x.id))
      $('.cards').append(
        `<article data-id="${x.id}" hidden><a href="/${x.slug}">${thumb(x)}<div><div class="tag">${esc(x.topic)}</div><h3>${esc(x.title)}</h3><div class="row">${details(x)}</div></div></a></article>`,
      )
}
export async function journal(d: any, id: string, blocks: any[], base: string, tag: string) {
  const post = d.format === 'post'
  const $ = load(file('layout'))
  if (post) $('link[href$="/journal.css"]').attr('href', '/static/journal/article.css')
  $('head').append('<link rel="stylesheet" href="/static/journal/finish.css">')
  $('main').html(file(post ? 'article' : 'archive'))
  const all = await rows(sql`select id,data from records where kind='pages'`)
  const listed = all.filter((r) => r.data.format === 'post' && publicRecord(r.data) && r.id !== id)
  const text = new Map<string, string>()
  if (listed.length) {
    const sections = await rows(
      sql`select s.page_id,r.data from page_sections s join records r on r.id=s.id where s.page_id in (${sql.join(
        listed.map((p) => sql`${p.id}`),
        sql`,`,
      )})`,
    )
    for (const { page_id, data } of sections)
      if (data.visible && !data.archived) text.set(page_id, (text.get(page_id) || '') + ' ' + getText(data))
  }
  const posts = listed
    .map((r) => describe(r.id, r.data, text.get(r.id) || ''))
    .sort((a, b) => a.order - b.order || recent(a, b) || a.slug.localeCompare(b.slug))
  const self = describe(id, d, blocks.map(getText).join(' '))
  if (post) article($, self, posts, base)
  else archive($, d, posts, tag)
  const schema = post
    ? {
        '@type': 'BlogPosting',
        headline: d.title,
        datePublished: d.publishAt || undefined,
        wordCount: self.words,
        articleSection: self.topic,
        author: { '@type': 'Person', name: d.author || 'Siam Samin' },
        image: assetURL(d.heroImage || d.cover, base),
      }
    : {
        '@type': 'Blog',
        name: d.title,
        blogPost: posts.map((p) => ({
          '@type': 'BlogPosting',
          headline: p.title,
          url: base + '/' + p.slug,
          datePublished: p.publishAt || undefined,
        })),
      }
  return { $, schema: { '@context': 'https://schema.org', url: base + '/' + d.slug, ...schema } }
}

export function blockVisual(b: any) {
  if (!b.visual || !b.rows) return ''
  const lines: string[] = b.rows.trim().split('\n')
  const [head, ...rows] = lines.map((s) => s.split('|').map((t) => esc(t.trim())))
  if (b.visual === 'table')
    return `<table class="matrix"><thead><tr><th scope="col">${head[0]}</th><th scope="col">${head[1] || ''}</th></tr></thead><tbody>${rows.map(([a, b]) => `<tr><th scope="row">${a}</th><td>${b || ''}</td></tr>`).join('')}</tbody></table>`
  if (b.visual === 'compare')
    return `<div class="compare"><div><div class="tag">Before</div><p>${esc(lines[0])}</p></div><div><div class="tag">After</div><p>${esc(lines[1])}</p></div></div><p class="caption">${esc(lines[2])}</p>`
  const values = rows.map((r) =>
    [r[1], r[2]].map((s) => (Number.isFinite(+s) ? Math.max(0, Math.min(1e9, +s)) : 0)),
  )
  const max = Math.max(1, ...values.map(([a, b]) => a + b))
  return `<div class="chart"><div class="row"><div class="tag">${head[0]}</div><small>Worked example</small></div>${values.map((v, i) => `<div class="barrow"><b>${rows[i][0]}</b><div>${v.map((n) => `<i style="width:${(n * 100) / max}%" ${n ? '' : 'hidden'}>${n}</i>`).join('')}</div><b>${v[0] + v[1]}</b></div>`).join('')}<div class="key"><b></b>${head[1] || ''}<b></b>${head[2] || ''}</div></div>`
}
export function outline($: CheerioAPI) {
  let number = 0
  $('.copy>.cms').each((i, s) => {
    const section = $(s).addClass('chapter').removeClass('cms')
    section.find('h3:empty,p:empty').remove()
    const title = section.children('h2').first()
    if (i === 0 && title.text() === 'Introduction') {
      title.remove()
      return
    }
    title.attr('id', 'section-' + (i + 1))
  })
  $('.copy h2[id],.copy .answer,.copy .check').each((_, element) => {
    const el = $(element)
    const h = el.is('h2') ? el : el.find('h2').first()
    const label = h.text().trim()
    $('.jump .line').append(`<a href="#${el.attr('id')}">${esc(label)}</a>`)
    if (el.is('h2')) h.prepend(`<small aria-hidden="true">${String(++number).padStart(2, '0')}</small>`)
  })
}
