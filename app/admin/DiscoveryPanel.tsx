import {useState} from 'react'
import {eligibility,robots,type Discovery} from '../../lib/discovery'
import {useUI,Check} from './widgets'
import {schemas} from '../../lib/model'

export function DiscoveryPanel(){
 const {ws,mutate,run,notify,busy,setDirty}=useUI()
 const r=ws.settings, base=new URL(r.data.domain).origin
 const [d,D]=useState<Discovery>(r.data.discovery||{})
 const [raw,R]=useState((d.rules||[]).join('\n'))
 const [q,Q]=useState('')
 const rows=[...ws.pages,...ws.projects].filter(x=>!x.data.trashed)
  .sort((a,b)=>a.data.slug.localeCompare(b.data.slug))
 const count=rows.filter(x=>eligibility(base,x,d)==='Included').length
 const change=(v:Discovery)=>{setDirty(true);D({...d,...v})}
 const rules=(value:string)=>{
   R(value)
   change({rules:[...new Set(value.split('\n').map(x=>x.trim()).filter(Boolean))]})
 }
 const save=()=>run(async()=>{
   const data={...r.data,discovery:d}
   if(!schemas.site_settings.safeParse(data).success)return notify('Check your paths. Use /folder/ or /page, without a domain or wildcard.')
   if(!confirm('Apply these search settings to the public site?'))return
   await mutate([{id:r.id,kind:r.kind,version:r.version,data}])
   setDirty(false)
 })
 return <>
 <div className="titlebar"><div><h1>Sitemap & robots</h1><p>{base} · Owner settings</p></div>
 <button disabled={busy} onClick={save} className="primary">Save changes</button></div>
 {!ws.indexable&&<p className="notice">Hostinger has indexing disabled. The public sitemap stays empty until INDEXABLE is true.</p>}
 <div className="discovery-grid">
 <section className="pad">
  <h2>XML sitemap · {ws.indexable?count:0} URLs</h2>
  <p>Published canonical URLs update automatically. Unchecking a URL removes it from the sitemap. Use Noindex in its editor to keep it out of search.</p>
  <a href="/sitemap.xml" target="_blank" rel="noopener">Open live sitemap ↗</a>
  <input type="search" aria-label="Filter URLs" placeholder="Find a title or URL…" value={q} onChange={e=>Q(e.target.value)}/>
  <div className="discovery-list">{rows.filter(x=>(x.data.title+' /'+x.data.slug).toLowerCase().includes(q.toLowerCase())).map(x=>{
   const state=eligibility(base,x,d)
   return <label className="discovery-row" key={x.id}>
    <input type="checkbox" checked={state==='Included'} disabled={!['Included','Excluded'].includes(state)}
      onChange={e=>change({excluded:e.target.checked?(d.excluded||[]).filter(id=>id!==x.id):[...d.excluded||[],x.id]})}/>
    <span>/{x.data.slug}</span><small>{state}</small>
   </label>
  })}</div>
 </section>
 <section className="pad">
  <h2>Robots.txt</h2><p>Control crawling by path prefix. Keep the default rules unless you need additional exclusions. These rules do not protect private data.</p>
  <a href="/robots.txt" target="_blank" rel="noopener">Open live robots.txt ↗</a>
  <label>Additional blocked paths
   <textarea rows={4} maxLength={8000} placeholder="One path per line, e.g. /archive/" spellCheck={false} value={raw} onChange={e=>rules(e.target.value)}/>
  </label>
  <button onClick={()=>rules('')}>Reset rules</button>
  <h3>Preview</h3><pre>{robots(base,d,ws.indexable)}</pre>
 </section>
 </div></>
}

export function SchemaPanel({add}:{add:(path:string)=>void}){
 const {ws,mutate,run,busy,open}=useUI()
 const r=ws.settings,config:Discovery=r.data.discovery||{}
 const pages=[...ws.pages,...ws.projects].filter(p=>!p.data.trashed).sort((a,b)=>a.data.slug.localeCompare(b.data.slug))
 const [id,I]=useState('')
 const page=pages.find(p=>p.id===id)||pages[0]
 if(!page)return null
 const off=config.schemaOff||[],active=!off.includes(page.id)
 const toggle=()=>run(async()=>{
   if(!confirm((active?'Disable':'Restore')+' automatic schema on /'+page.data.slug+'? Custom snippets stay independent.'))return
   const schemaOff=active?[...off,page.id]:off.filter(x=>x!==page.id)
   await mutate([{id:r.id,kind:r.kind,version:r.version,data:{...r.data,discovery:{...config,schemaOff}}}])
 })
 return <section className="pad schema-tools">
  <h2>Structured data</h2>
  <p>Keep automatic schema for standard pages, articles and breadcrumbs. Add JSON-LD for other visible content. Disable automatic schema here only when replacing it.</p>
  <select aria-label="Schema page" value={page.id} onChange={e=>I(e.target.value)}>
   {pages.map(p=><option key={p.id} value={p.id}>/{p.data.slug} · {p.data.title}</option>)}
  </select>
  <div className="line">
   <Check label="Automatic schema" v={active} set={()=>!busy&&toggle()}/>
   <button onClick={()=>add('/'+page.data.slug)}>Add JSON-LD</button>
   {page.kind==='pages'&&<button onClick={()=>open(page)}>Edit page schema</button>}
   <a target="_blank" rel="noopener" href={'https://search.google.com/test/rich-results?url='+encodeURIComponent(new URL(r.data.domain).origin+'/'+page.data.slug)}>Test live URL ↗</a>
  </div>
 </section>
}
