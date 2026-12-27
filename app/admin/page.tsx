'use client'
import Access from './Access'
import {useState,useEffect,useRef} from 'react'
import {blank,blankItem,kinds,types} from '../../lib/model'
const labels:any={overview:'Overview',pages:'Pages',sections:'Sections',projects:'Projects',categories:'Categories',media:'Media library',inquiries:'Inquiries',site_settings:'Site settings',history:'Revisions',audit:'Activity'}
const choices:any={status:['DRAFT','PUBLISHED','ARCHIVED'],theme:['default','dark','light','accent'],type:types}
const defaults:any={items:blankItem,faq:{question:'',answer:''},nav:{label:'',url:'',children:[]},footer:{label:'',links:[]},links:{label:'',url:''},children:{label:'',url:''},social:{label:'',url:''}}
const slugify=(s:string)=>s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
function diff(a:any,b:any,path=''):any[]{
 if(JSON.stringify(a)===JSON.stringify(b))return []
 if(a&&b&&typeof a==='object'&&typeof b==='object')return Array.from(new Set([...Object.keys(a),...Object.keys(b)])).flatMap(k=>diff(a[k],b[k],path+'.'+k))
 return [{field:path,before:a,now:b}]
}
function Field({name:n,v,set}:{name:string,v:any,set:(x:any)=>void}){
 if(['slot','key','createdAt','mime','size','width','height','source','template','page'].includes(n))return null
 if(n==='schema'||v===null)return <label>{n}<textarea rows={5} defaultValue={JSON.stringify(v,null,2)} onBlur={e=>{try{set(JSON.parse(e.target.value))}catch{alert('Invalid JSON. Last valid value retained.')}}}/></label>
 if(Array.isArray(v))return <details><summary>{n} · {v.length}</summary>{v.map((item,i)=><div className="group" key={i}><Field name={'Item '+(i+1)} v={item} set={value=>set(v.map((x,j)=>i===j?value:x))}/><div className="flex gap-2 flex-wrap"><button disabled={!i} onClick={()=>{let a=[...v];a.splice(i-1,0,...a.splice(i,1));set(a)}}>Move up</button><button onClick={()=>set([...v,structuredClone(item)])}>Duplicate</button><button onClick={()=>set(v.filter((_,j)=>i!==j))}>Remove</button></div></div>)}<button onClick={()=>set([...v,structuredClone(defaults[n]??v.at(-1)??'')])}>+ Add item</button></details>
 if(typeof v==='object'){
  const body=Object.entries(v).map(([k,x])=><Field key={k} name={k} v={x} set={y=>set({...v,[k]:y})}/>)
  return n?<details><summary>{n==='seo'?'SEO · AEO · GEO':n==='fields'?'Text, links & labels':n}</summary>{body}</details>:<>{body}</>
 }
 if(typeof v==='boolean')return <label><input type="checkbox" checked={v} onChange={e=>set(e.target.checked)}/> {n}</label>
 return <label>{n==='publishAt'?'Publish at (ISO 8601 with timezone)':n}{choices[n]?<select value={v} onChange={e=>set(e.target.value)}>{choices[n].map((x:string)=><option key={x}>{x}</option>)}</select>:typeof v==='number'?<input type="number" step="any" value={v} onChange={e=>set(+e.target.value)}/>:v.length>85||['body','html','message','description'].includes(n)?<textarea rows={4} value={v} onChange={e=>set(e.target.value)}/>:<input value={v} onChange={e=>set(e.target.value)}/>}</label>
}
export default function Admin(){
 const [copyFrom,Copy]=useState<string>()
 const [info,I]=useState<any>(),[k,K]=useState('overview'),[list,L]=useState<any[]>([]),[edit,E]=useState<any>(),[msg,M]=useState(''),[filter,F]=useState(''),[q,Q]=useState(''),[parent,P]=useState(''),[page,N]=useState(1),[sel,S]=useState<string[]>([]),[raw,R]=useState(''),[version,V]=useState(0)
 const drag=useRef(0),admin=info?.user.role==='ADMIN',logs=['history','audit'].includes(k)
 async function api(path:string,b?:any){
  const form=b instanceof FormData
  const res=await fetch('/api/cms/'+path,{method:b?'POST':'GET',headers:{'X-CMS':'1',...(!form?{'Content-Type':'application/json'}:{})},body:b?form?b:JSON.stringify(b):undefined})
  const data=await res.json()
  if(!res.ok){if(res.status===401)I(null);throw Error(data.error)}
  return data
 }
 async function run(fn:()=>Promise<any>){M('');try{await fn()}catch(e:any){M(e.message)}}
 function go(key:string,p=''){Copy(undefined);K(key);P(p);E(null);R('');N(1);Q('');F('');S([]);M('');V(x=>x+1)}
 useEffect(()=>{let active=true;run(async()=>{
  const summary=await api('overview')
  const items=k==='overview'?[]:await api(logs?k+(parent?'?id='+parent:''):'list?'+new URLSearchParams({kind:k,parent,q,filter,page:String(page)}))
  if(active){I(summary);L(items);S([])}
 });return ()=>{active=false}},[k,q,filter,parent,page,version])
 const update=(r:any,data:any)=>({kind:k,id:r.id,version:r.version,data,...(!r.id&&copyFrom?{copyFrom}:{})})
 function save(batch:any[]){run(async()=>{await api('save',batch);Copy(undefined);E(null);R('');M('Saved');V(x=>x+1)})}
 function reorder(i:number,j:number){
  if(i===j||j<0||j>=list.length)return
  const a=[...list];a.splice(j,0,...a.splice(i,1));L(a)
  run(async()=>{try{await api('save',a.map((r,index)=>update(r,{...r.data,order:(page-1)*500+index*10})));V(x=>x+1)}catch(e){L(list);throw e}})
 }
 function upload(file?:File,id?:string){if(file)run(async()=>{const f=new FormData();f.set('file',file);if(id)f.set('id',id);await api('upload',f);V(x=>x+1)})}
 function download(v:any,name:string){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(v,null,2)],{type:'application/json'}));a.download=name+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
 if(info===undefined)return <main className="p-10">{msg||'Loading studio…'}{msg&&<button onClick={()=>location.reload()}>Retry</button>}</main>
 if(!info)return <Access onLogin={()=>location.replace('/admin')}/>
 const count=(key:string)=>info.counts.find((x:any)=>x.kind===key)||{}
 const chosen=list.filter(x=>sel.includes(x.id))
 const preview=(slug:string)=>run(async()=>{const link=await api('preview?slug='+encodeURIComponent(slug));location.assign(link.url)})
 return <div className="shell"><aside><strong>SIAM SAMIN<span> / Studio</span></strong>{['overview',...kinds,'history','audit'].filter(x=>admin||!['history','audit','inquiries','site_settings'].includes(x)).map(x=><button aria-current={k===x?'page':undefined} key={x} onClick={()=>go(x)}>{labels[x]}</button>)}<button onClick={()=>run(async()=>{await api('logout',{});location.replace('/admin')})}>Sign out</button></aside>
 <main><header><small style={{overflowWrap:"anywhere"}}>{info.user.email} · {info.user.role}</small><a style={{marginLeft:"auto",fontWeight:700}} href="/admin/profile">My profile</a><a href="/" target="_blank">View site ↗</a></header>
 <h1>{edit?edit.id?'Edit record':'New record':labels[k]}</h1><p role="status">{msg}</p>
 {k==='overview'?<><div className="cards">{['pages','sections','projects','media',...(admin?['inquiries']:[])].map(key=><button key={key} onClick={()=>go(key)}>{labels[key]}<b>{count(key).total||0}</b>{key==='media'?((+count(key).bytes||0)/1048576).toFixed(2)+' MB':key==='inquiries'?(count(key).unread||0)+' unread':key==='pages'||key==='projects'?(count(key).drafts||0)+' drafts':''}</button>)}</div>
 {admin&&<section><h2>Content backup</h2><button onClick={()=>run(async()=>download(await api('export'),'siam-backup'))}>Export JSON</button><label>Import JSON<input type="file" accept=".json" onChange={e=>{const f=e.target.files?.[0];if(f&&confirm('Merge records and overwrite matching IDs?'))run(async()=>{await api('import',JSON.parse(await f.text()));go('overview')})}}/></label></section>}</>:edit?<section>
 <div className="toolbar"><button onClick={()=>{Copy(undefined);E(null);R('')}}>Cancel</button><button onClick={()=>{if(raw){try{E({...edit,data:JSON.parse(raw)});R('')}catch{M('Invalid JSON')}}else R(JSON.stringify(edit.data,null,2))}}>{raw?'Apply JSON':'Edit JSON'}</button>
 <button className="primary" onClick={()=>{try{save([update(edit,raw?JSON.parse(raw):edit.data)])}catch{M('Invalid JSON')}}}>Save changes</button></div>
 {raw?<textarea rows={26} className="font-mono" value={raw} onChange={e=>R(e.target.value)}/>:<Field name="" v={edit.data} set={data=>{if(!edit.id&&'slug'in data&&data.title!==edit.data.title&&(!data.slug||data.slug===slugify(edit.data.title)))data.slug=slugify(data.title);E({...edit,data})}}/>}
 </section>:logs?<>{list.map(r=><details key={r.id}><summary>{r.created_at} · {r.action||r.kind} {r.data?.title||r.entity}</summary><pre>{JSON.stringify(k==='history'?diff(r.data,r.current_data):r,null,2)}</pre>{k==='history'&&<button onClick={()=>{if(confirm('Restore this version?'))save([{kind:r.kind,restore:r.id}])}}>Restore</button>}</details>)}</>:<>
 <div className="toolbar"><input aria-label="Search" placeholder="Search titles" value={q} onChange={e=>{Q(e.target.value);N(1)}}/><select aria-label="Filter" value={filter} onChange={e=>{F(e.target.value);N(1)}}><option value="">All</option>{['DRAFT','PUBLISHED','ARCHIVED','archived','unread'].map(f=><option key={f}>{f}</option>)}</select>
 {['pages','categories','projects','sections'].includes(k)&&<button className="primary" onClick={()=>{if(k==='sections'&&!parent){M('Open Pages and choose Sections first.');return}E({data:{...blank(k as any,parent),order:list.length*10}})}}>+ Add</button>}
 {sel.length>0&&<button onClick={()=>save(chosen.map(r=>update(r,{...r.data,archived:true})))}>Archive {sel.length}</button>}
 {k==='inquiries'&&<button onClick={()=>run(async()=>download((await api('export')).records.filter((r:any)=>r.kind==='inquiries'),'inquiries'))}>Export inquiries</button>}</div>
 {k==='media'&&<section onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();upload(e.dataTransfer.files[0])}}><label>Drop an image or choose a file<input type="file" accept="image/*" onChange={e=>upload(e.target.files?.[0])}/></label>{admin&&<button onClick={()=>confirm('Remove archived assets without references?')&&run(async()=>{await api('cleanup',{});go('media')})}>Clean up unused archived assets</button>}</section>}
 {list.map((r,i)=><section key={r.id} draggable={!q&&!filter} onDragStart={()=>drag.current=i} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!q&&!filter)reorder(drag.current,i)}}>
 <div className="line"><input aria-label={'Select '+r.data.title} type="checkbox" checked={sel.includes(r.id)} onChange={()=>S(sel.includes(r.id)?sel.filter(x=>x!==r.id):[...sel,r.id])}/><h2>{r.data.title}</h2><small>{r.data.archived?'Archived':r.data.status||r.data.type||''}</small></div>
 {k==='media'&&<><img width="120" src={'/media/'+r.id} alt={r.data.alt}/><p>{r.data.width} × {r.data.height} · {r.uses} references</p><button onClick={()=>navigator.clipboard.writeText(location.origin+'/media/'+r.id)}>Copy URL</button><button onClick={()=>navigator.clipboard.writeText(r.id)}>Copy ID</button>{admin&&<label>Replace<input type="file" onChange={e=>upload(e.target.files?.[0],r.id)}/></label>}</>}
 <div className="flex flex-wrap gap-2"><button onClick={()=>E(r)}>Edit</button>
 {k==='pages'&&<button onClick={()=>go('sections',r.id)}>Sections</button>}
 {['pages','projects'].includes(k)&&<button onClick={()=>preview(r.data.slug)}>Preview</button>}
 {k==='sections'&&<button onClick={()=>save([update(r,{...r.data,visible:!r.data.visible})])}>{r.data.visible?'Hide':'Show'}</button>}
 {!q&&!filter&&<><button aria-label="Move up" disabled={!i} onClick={()=>reorder(i,i-1)}>↑</button><button aria-label="Move down" disabled={i===list.length-1} onClick={()=>reorder(i,i+1)}>↓</button></>}
 {['pages','sections','categories','projects'].includes(k)&&<button onClick={()=>{const d={...r.data,title:r.data.title+' copy'};if('slug'in d)d.slug=(d.slug||'home')+'-copy';if(d.status){d.status='DRAFT';d.seo={...d.seo,canonical:''}}if(k==='pages')Copy(r.id);E({data:d})}}>Duplicate</button>}
 {admin&&<button onClick={()=>go('history',r.id)}>History</button>}
 {k!=='site_settings'&&<><button onClick={()=>save([update(r,{...r.data,archived:!r.data.archived})])}>{r.data.archived?'Unarchive':'Archive'}</button><button onClick={()=>{if(r.uses)return M('Remove media references first');if(confirm('Delete '+r.data.title+'?'))save([{kind:k,id:r.id,version:r.version,remove:true}])}}>Delete</button></>}</div></section>)}
 {!list.length&&<p>No matching records.</p>}<button disabled={page===1} onClick={()=>N(page-1)}>Previous</button> {page} <button disabled={!(list[0]?.total>page*50)} onClick={()=>N(page+1)}>Next</button></>}
 </main></div>
}
