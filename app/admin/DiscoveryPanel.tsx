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

