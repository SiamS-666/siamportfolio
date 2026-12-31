import {load} from 'cheerio'
import {source,scrollScript} from './performance'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseExpressionAt} from 'acorn'
import {blank,portrait} from './model'
const js=(v:any)=>JSON.stringify(v).replaceAll('<','\\u003c')
export const safe=(s:string)=>/^([\w.-]+(?:\/|$)|https?:\/\/|mailto:|tel:|[/?#])/i.test(s)&&!/[\x00-\x1f\\]/.test(s)&&!s.startsWith('//')?s:'#'
function literal(n:any):any{if(n.type==='ArrayExpression')return n.elements.map(literal);if(n.type==='Literal')return n.value;throw Error('Unexpected array data')}
export function template(name:string,page?:any){
 if(!/^(?:index|[a-z0-9-]+(?:\/[a-z0-9-]+)*\/index)\.html$/.test(name))throw Error('Invalid template')
 const $=load(source(name))
 // Match the supplied homepage Strategist portrait dimensions, without touching the hero.
 if(name==='index.html')$('head').append(`<style id="strategist-portrait-size">
 #profile .portrait-group{max-width:425px}
 #profile .portrait-group .portrait{width:100%;max-width:425px;padding:10px}
 #profile .portrait-group .portrait-pic{aspect-ratio:405/470}
 #profile .portrait-group .portrait-pic img{display:block;width:100%;height:100%;object-fit:cover;object-position:center top}
 #profile .portrait .caption{padding:13px 5px 5px;display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap}
 #profile .portrait .caption strong{font-weight:700;font-size:21px}
 #profile .portrait .caption small{font-size:13px;line-height:1.4;color:#385453}
 @media(min-width:1101px){#profile .about-top{grid-template-columns:minmax(300px,425px) minmax(0,1fr)}}
 @media(max-width:850px){#profile .portrait-group{max-width:365px}}
 </style>`)
 const data=blank('pages')
 data.template=name;data.slug=name.replace(/\/?index\.html$/,'');data.title=$('title').first().text()
 const meta=(n:string)=>$('meta[name="'+n+'"],meta[property="'+n+'"]').first().attr('content')||''
 data.seo={...data.seo,title:data.title,description:meta('description'),canonical:$('link[rel=canonical]').attr('href')||'',robots:meta('robots')||'index,follow',image:meta('og:image').replace('https://siamsamin.com/siam-samin.webp',portrait),schema:JSON.parse($('script[type="application/ld+json"]').first().html()||'null')}
 $('script:not([src]):not([type])').each((_,node)=>{
  let code=$(node).html()||''
  for(const key of ['reviews','notes','highlights','themes']){
   const m=new RegExp('const\\s+'+key+'\\s*=\\s*(?=\\[)').exec(code)
   if(!m)continue
   const start=m.index+m[0].length,expr=parseExpressionAt(code,start,{ecmaVersion:'latest'})
   try{data.collections[key]=literal(expr)}catch{continue}
   if(page?.collections[key]?.length)code=code.slice(0,start)+js(page.collections[key])+code.slice(expr.end)
  }
  // The original scripts assume every optional section is mounted.
  // Keep shared navigation and contact controls usable when a section is removed.
  if(name==='index.html'&&code.includes('function generateAi(')){
   // Keep the real current-page menu state; scrolling must not select other menus.
   code=code.replace(/const navTargets=[\s\S]*?let current='',framePending=false;/,'let framePending=false;')
    .replace(/function updateProgress\(\)\{[\s\S]*?(?=function scheduleUpdate\()/,()=>scrollScript)
    .replace("let brandDelay;","")
    .replace("$('#labForm').onsubmit","let brandDelay; if($('#labForm')){ $('#labForm').onsubmit")
    .replace(/^generateAi\(false\);/m,'generateAi(false); }')
    .replace("$('#openStudies').onclick", "if($('#openStudies')&&detailButtons.length)$('#openStudies').onclick")
    .replaceAll(/(\$\('#(?:prevReview|nextReview|slides)'\))\.addEventListener/g,'$1?.addEventListener')
  }
  if(name==='about/index.html'){
   code=code.replace("bd();setInterval(bd,15000)","if($('#bdtime')){bd();setInterval(bd,15000)}")
    .replace("const canvas=$('.terrain canvas')","if(!$('.terrain canvas'))return;const canvas=$('.terrain canvas')")
    .replace("value=Number(label.match(/[\\d.]+/)[0])","value=Number(label.match(/[\\d.]+/)?.[0]||0)")
  }
  if(code.includes('function openIntro()')){
   code=code.replace(/if\(!reduce(?:&&!location.hash)?\)openIntro\(\)/, `let playIntro=!reduce&&!location.hash&&!document.hidden&&!navigator.connection?.saveData;
    try{if(sessionStorage.getItem('siam-intro'))playIntro=false;if(playIntro)sessionStorage.setItem('siam-intro','1')}catch{}
    if(playIntro)openIntro()`)
    .replace(/\(t-opening\)\/\d+/, '(t-opening)/410')
    .replace(/t-opening>\d+/, 't-opening>440')
    .replace("$('.intro-track i').style.width=pct+'%';","$('.intro-track i').style.transform='scaleX('+pct/100+')';")
  }
  $(node).text(code)
 })
 const prefix='/static/'+(data.slug?data.slug+'/':'')
 $('link[href],script[src],img[src],source[src]').each((_,n)=>{
  const a=n.name==='link'?'href':'src',v=$(n).attr(a)||''
  if(v.startsWith('data:image/webp')||v.endsWith('siam-samin.webp'))$(n).attr(a,'/media/'+portrait)
  else if(/^[.\w/-]+$/.test(v)&&!v.startsWith('/')&&existsSync(join('templates',data.slug,v)))$(n).attr(a,new URL(prefix+v,'http://local').pathname)
 })
 $('a[href]').each((_,n)=>{const a=$(n),v=a.attr('href')||'';if(!v.startsWith('#')&&!v.startsWith('/')&&!v.includes(':')){const u=new URL(v,'https://local/'+(data.slug?data.slug+'/':''));a.attr('href',u.pathname+u.search+u.hash)}})
 function fields(el:any,target:any,values?:any,skipGroups=false){
  let i=0
  el.find('*').addBack().each((_:number,node:any)=>{
   const a=$(node)
   if(skipGroups&&a.parents('.services-grid,.blog-grid,.faq,.steps,.principles,.metrics,.results-grid,.project-grid,.cards-grid,.stats-grid,.foot-col').toArray().some(parent=>$(parent).children().length>1))return
   if(a.closest('style,script,svg,noscript,template').length)return
   function bind(key:string,old:string,put:(s:string)=>void){
    const k=++i+' '+node.name+' '+key
    target[k]=old
    if(values&&typeof values[k]==='string')put(values[k])
   }
   a.contents().each((_,c:any)=>{if(c.type==='text'&&c.data.trim())bind('copy',c.data,(s)=>{c.data=s})})
   for(const attr of ['href','alt','placeholder','aria-label','data-project','src','title']){
    const val=a.attr(attr)
    if(val===undefined||val.length>3900||attr==='src'&&node.name!=='img')continue
    bind(attr,val,s=>a.attr(attr,['href','src'].includes(attr)?safe(s):s))
   }
  })
 }
 let blocks=$('main section').filter((_,n)=>!$(n).parents('section').length)
 if(!blocks.length)blocks=$('main').children().not('script,style')
 function groups(a:any,b:any,apply=false){
  const result:any={}
  a.find('.services-grid,.blog-grid,.faq,.steps,.principles,.metrics,.results-grid,.project-grid,.cards-grid,.stats-grid,.foot-col').each((i:number,n:any)=>{
   const group=$(n),key=i+' '+group.attr('class'),kids=group.children().toArray()
   if(kids.length<2)return
   if(!apply){
    result[key]=kids.map((kid:any,slot:number)=>{const f={};fields($(kid),f);return {slot,hidden:false,fields:f}})
   }else if(Array.isArray(b.groups?.[key])){
    const copies=kids.map((kid:any)=>$(kid).clone()),seen=new Set()
    group.empty()
    for(const row of b.groups[key]){
     if(!copies[row.slot]||row.hidden)continue
     const child=copies[row.slot].clone()
     if(seen.has(row.slot))child.removeAttr('id').find('[id]').removeAttr('id')
     seen.add(row.slot)
     fields(child,{},row.fields);group.append(child)
    }
   }
  })
  return result
 }
 const originals=new Map<string,any>(),sections:any[]=[]
 blocks.each((i,n)=>{
  const a=$(n),key=a.attr('id')||'block-'+i,b={...blank('sections'),type:'original',title:a.find('h1,h2,h3').first().text().trim().slice(0,240)||key,items:[],source:key,order:i*10}
  b.groups=groups(a,b);fields(a,b.fields,undefined,true);sections.push(b);originals.set(key,a.clone())
  if(!i)a.before('<div id="cms-slot"></div>')
  a.remove()
 })
 fields($('body'),data.fields,page?.fields)
 return {$,data,sections,clone:(b:any)=>{const a=originals.get(b.source)?.clone();if(!a)return '';fields(a,{},b.fields,true);groups(a,b,true);return a}}
}
