import {useEffect,useRef,useState} from 'react'
import {ChevronRight} from 'lucide-react'

const groups=[
 ['Dashboard'],
 ['Pages','Pages','Projects'],
 ['Blog posts','Blog posts','Write post','Categories','Authors'],
 ['Case studies','Case studies','Categories'],
 ['Media','Media library','Videos'],
 ['Appearance','Menus & footer','Global styles'],
 ['Inquiries'],
 ['Sia','Conversations','Knowledge & training','AI settings'],
 ['Search & SEO','Search & SEO','Sitemap & robots','Code snippets'],
 ['Administration','My profile','Security','Users','Activity & revisions','Site settings','Maintenance mode'],
 ['Backups','System & backups','Import & export']
]
export function StudioMenu({menu,view,go,ws}:any){
 const [active,set]=useState(''),[top,T]=useState(0)
 const ref=useRef<HTMLElement>(null)
 const close=()=>set('')
 useEffect(()=>{
   const outside=(e:PointerEvent)=>{if(!ref.current?.contains(e.target as Node))close()}
   document.addEventListener('pointerdown',outside)
   window.addEventListener('resize',close)
   return ()=>{document.removeEventListener('pointerdown',outside);window.removeEventListener('resize',close)}
 },[])
 const items=new Map<string,any>(menu.map((row:any)=>[row[1],row[2]]))
 const visit=(key:string)=>{close();go(key)}
 return <nav ref={ref} aria-label="Studio" onScroll={close} onKeyDown={e=>{
   if(e.key==='Escape'&&active){ref.current?.querySelector<HTMLButtonElement>('[aria-expanded=true]')?.focus();close();e.stopPropagation()}
 }}>
 {groups.map(([label,...keys])=>{
   const children=keys.filter(k=>items.has(k))
   const Icon=items.get(label)||items.get(children[0])
   if(!Icon)return null
   const open=active===label, nested=children.length>1
   const show=(el:HTMLElement)=>{
     T(Math.max(8,Math.min(el.getBoundingClientRect().top,innerHeight-children.length*44-40)))
     set(label)
   }
   const count=label==='Inquiries'?ws.leads.filter((r:any)=>!r.data.archived&&!r.data.read).length:label==='Sia'?ws.siaCount:0
   return <div key={label} className="studio-group"
    onMouseEnter={e=>{if(nested&&matchMedia('(min-width:971px) and (hover:hover)').matches)show(e.currentTarget)}}
    onMouseLeave={e=>{if(open&&matchMedia('(min-width:971px) and (hover:hover)').matches&&!e.currentTarget.contains(document.activeElement))close()}}
    onBlur={e=>{if(open&&!e.currentTarget.contains(e.relatedTarget))close()}}>
    <button title={label} aria-label={label} aria-expanded={nested?open:undefined}
     aria-current={label===view||children.includes(view)&&!(view==='Categories'&&label==='Case studies')?'page':undefined}
     onClick={e=>{
       if(!nested)return visit(children[0]||label)
       if(e.detail&&matchMedia('(min-width:971px) and (hover:hover)').matches&&items.has(label))return visit(label)
       if(open&&(!e.detail||!matchMedia('(min-width:971px) and (hover:hover)').matches))close()
       else show(e.currentTarget)
     }}>
     <Icon/><span>{label}</span>{count>0&&<em>{count}</em>}{nested&&<ChevronRight className="branch"/>}
    </button>
    {nested&&open&&<div className="studio-fly" style={{top}}>{children.map(key=>{
      const Child=items.get(key)
      return <button key={key} aria-current={key===view?'page':undefined} onClick={()=>visit(key)}>
       <Child/>{key==='Blog posts'?'All posts':key==='Write post'?'Write Post':key==='Code snippets'?'Code snippets & schema':key==='Pages'?'All pages':key==='Case studies'?'All case studies':key}
      </button>
    })}</div>}
   </div>
 })}
 </nav>
}
