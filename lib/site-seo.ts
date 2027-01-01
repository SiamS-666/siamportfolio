import type { CheerioAPI } from 'cheerio'
const escape=(v:string)=>v.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const short:Record<string,string>={services:'Services','services/technical-seo':'Technical SEO','services/on-page-seo':'On-Page & Content SEO','case-study':'Case studies',blog:'Blog',about:'About',contact:'Contact','answer-engine-optimization-aeo':'Answer engine optimization (AEO)'}

export function normalizedUrl(value:string,base:string){
 try{
  const u=new URL(value)
  if(u.origin===base){
   u.pathname=u.pathname.replace(/\/+$/,'')||'/'
   if(u.pathname==='/service')u.pathname='/services'
   if(/^\/(?:services|case-study|answer-engine-optimization-aeo)\/assets\/[\w.-]+\.(?:png|webp|woff2)$/.test(u.pathname))u.pathname='/static'+u.pathname
  }
  return u.href
 }catch{return value}
}
export function preferred(base:string,d:any){
 const own=base+'/'+d.slug
 try{const u=new URL(normalizedUrl(d.seo.canonical||own,base));if(!['https:','http:'].includes(u.protocol))return own;u.hash='';return u.href}catch{return own}
}
export function breadcrumb($:CheerioAPI,base:string,d:any){
 const old=$('nav[aria-label="Breadcrumb"],nav[aria-label="Breadcrumbs"]')
 if(!d.slug){old.remove();return undefined}
 const parent=d.slug.startsWith('blog/')?'blog':d.slug.startsWith('case-study/')?'case-study':d.slug==='answer-engine-optimization-aeo'||d.slug.startsWith('services/')?'services':''
 const label=short[d.slug]||$('main h1').first().text().trim()||d.title
 const crumbs=[{name:'Home',path:'/'},...(parent?[{name:short[parent],path:'/'+parent}]:[]),{name:label,path:'/'+d.slug}]
 const chevron='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>'
 const html='<nav class="site-crumbs" aria-label="Breadcrumb">'+crumbs.map((c,i)=>(i?chevron:'')+(i===crumbs.length-1?'<span aria-current="page">'+escape(c.name)+'</span>':'<a href="'+escape(c.path)+'">'+escape(c.name)+'</a>')).join('')+'</nav>'
 // Place the trail in the heading's own content column, not in a separate band.
 const heading=$('main h1').first(), kicker=heading.prevAll('.kicker,.tag').first()
 const anchor=kicker.length?kicker:heading
 old.remove()
 if(anchor.length)anchor.before(html)
 else $('main').first().prepend(html)
 return {'@context':'https://schema.org','@type':'BreadcrumbList','@id':preferred(base,d)+'#breadcrumb',itemListElement:crumbs.map((c,i)=>({'@type':'ListItem',position:i+1,name:c.name,item:i===crumbs.length-1?preferred(base,d):base+c.path}))}
}
// Retain the CMS's structured entities, align their internal URLs, and replace
// any obsolete breadcrumb graph with the same trail displayed to visitors.
export function cleanGraph(value:any,base:string,trail:any):any{
 if(typeof value==='string')return value.startsWith(base+'/')?normalizedUrl(value,base):value
 if(Array.isArray(value))return value.map(x=>cleanGraph(x,base,trail)).filter(x=>x!==undefined)
 if(value&&typeof value==='object'){
  if(value['@type']==='BreadcrumbList'||Array.isArray(value['@type'])&&value['@type'].includes('BreadcrumbList'))return undefined
  const result:Record<string,any>={}
  for(const [key,v] of Object.entries(value)){
   if(key==='breadcrumb'){if(trail)result[key]={'@id':trail['@id']};continue}
   const cleaned=cleanGraph(v,base,trail)
   if(cleaned!==undefined)result[key]=cleaned
  }
  return result
 }
 return value
}
