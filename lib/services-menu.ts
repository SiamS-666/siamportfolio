import type { CheerioAPI } from 'cheerio'

// Shared by the original site templates. Custom navigation remains CMS-controlled.
const groups = [
  {
    title: 'SEO foundations',
    links: [
      ['strategy', 'SEO strategy & consulting', 'Audits, priorities and roadmaps', 'M4 19V5M4 19h16M7 14l4-4 3 3 6-7M15 6h5v5'],
      ['technical', 'Technical SEO', 'Crawling, indexing and speed', 'M7 7l-5 5 5 5M17 7l5 5-5 5M14 4l-4 16'],
      ['content', 'On-Page & Content SEO', 'Search intent and internal links', 'M13 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5M17 3l4 4-10 10-5 1 1-5zM15 5l4 4'],
      ['off-page', 'Off-page SEO', 'Link building and digital PR', 'M10 14l4-4M8 9l-3 3a5 5 0 0 0 7 7l3-3M16 15l3-3a5 5 0 0 0-7-7L9 8'],
    ],
  },
  {
    title: 'Specialist SEO & AI search',
    links: [
      ['local', 'Local SEO', 'Google Maps and local listings', 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0'],
      ['ecommerce', 'Ecommerce SEO', 'Product and category pages', 'M4 8h16l1 13H3L4 8zM8 10V6a4 4 0 0 1 8 0v4'],
      ['geo', 'AI search & GEO', 'Brand mentions and AI citations', 'M11 3Q12 11 20 12Q12 13 11 21Q10 13 2 12Q10 11 11 3ZM19 2v5M16.5 4.5h5'],
      ['aeo', 'Answer optimization (AEO)', 'Answers to buyer questions', 'M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6 4V6a2 2 0 0 1 2-2ZM8 9h8M8 13h5'],
    ],
  },
]
const arrow = '<span aria-hidden="true"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19 19 5M6 5h13v13"/></svg></span>'
const servicePages:Record<string,string>={
  aeo:'/answer-engine-optimization-aeo',
  technical:'/services/technical-seo',
  content:'/services/on-page-seo',
}
const markup = '<div class="service-groups">' + groups.map(({title,links}) =>
  `<div role="group" aria-label="${title}"><p class="micro">${title}</p>${links.map(([key,label,hint,path]) =>
    `<a class="service-choice" href="${servicePages[key]||'/services#'+key}">
      <i aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg></i>
      <span>${label}<small>${hint}</small></span></a>`
  ).join('')}</div>`
).join('') + `</div><div class="service-actions">
 <a href="/services">All services ${arrow}</a>
 <a href="/#lab">Try the AI search demo ${arrow}</a>
</div>`

const styles = `<style>
#servicesMenu.drop{padding:16px;border-radius:22px;overscroll-behavior:contain}
@media(min-width:1001px){#servicesMenu.drop{width:640px;left:-150px;box-shadow:0 18px 54px #1032401c,0 3px 8px #10324008}}
#servicesMenu :is(.service-groups,.service-actions){display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
#servicesMenu .service-groups>div+div{border-left:1px solid var(--line);padding-left:14px}
#servicesMenu .service-groups .micro{margin:7px 9px 10px;letter-spacing:.11em}
#servicesMenu a{display:flex;align-items:center;gap:11px;padding:10px;border-radius:13px;color:var(--ink);font-size:14px;line-height:1.25;font-weight:700;text-align:left;white-space:normal;transition:background .2s,color .2s}
#servicesMenu a small{display:block;margin-top:4px;color:var(--muted);font-size:12px;font-weight:400}
#servicesMenu a i{display:grid;place-items:center;flex:none;width:36px;height:36px;border-radius:11px;background:var(--fog);color:var(--accent);transition:background .22s,color .22s,transform .22s}
#servicesMenu .service-choice:is(:hover,:focus-visible){background:var(--fog);color:var(--accent)}
#servicesMenu .service-choice:is(:hover,:focus-visible) i{background:var(--deep);color:var(--lime);transform:translateY(-1px)}
#servicesMenu a:focus-visible{outline:2px solid var(--accent);outline-offset:1px}
#servicesMenu .service-actions{border-top:1px solid var(--line);padding-top:14px;margin-top:12px;gap:10px}
#servicesMenu .service-actions a{padding:9px 11px 9px 17px;min-height:46px;justify-content:space-between;background:var(--soft);color:var(--deep)}
#servicesMenu .service-actions a:first-child{background:var(--deep);color:white}
#servicesMenu .service-actions span{display:grid;place-items:center;flex:none;width:28px;height:28px;border-radius:50%;font:18px/1 Arial;background:white;color:var(--deep);transition:transform .32s var(--ease),background .25s,color .25s}
#servicesMenu .service-actions a:first-child span{background:var(--lime)}
#servicesMenu .service-actions a:is(:hover,:focus-visible){background:var(--lime);color:var(--ink)}
#servicesMenu .service-actions a:is(:hover,:focus-visible) span{transform:rotate(45deg);background:var(--deep);color:white}
@media(max-width:1000px){#servicesMenu.drop{padding:9px;border-radius:16px}}
@media(max-width:680px){
 #servicesMenu :is(.service-groups,.service-actions){grid-template-columns:1fr;gap:6px}
 #servicesMenu .service-groups>div+div{border-left:none;border-top:1px solid var(--line);padding:7px 0 0}
 #servicesMenu .service-groups .micro{margin:6px 6px 5px;font-size:10px}
 #servicesMenu .service-choice{padding:7px 6px;gap:9px}
 #servicesMenu .service-choice small{margin-top:2px}
 #servicesMenu .service-actions{margin-top:5px;padding-top:10px}
}
</style>`

export function servicesMenu($: CheerioAPI) {
  const menu = $('#navlinks #servicesMenu')
  if(!menu.length)return
  menu.html(markup)
  $('head').append(styles)
}
