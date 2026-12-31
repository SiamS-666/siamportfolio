import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import type {CheerioAPI} from 'cheerio'

// Cache only immutable template text. Always bind CMS fields to a fresh document.
const sources=new Map<string,string>()
const fonts=['DM-Sans','DM-Sans-Bold','Space-Grotesk-Bold']
export function source(name:string){
 const cached=sources.get(name)
 if(cached)return cached
 let html=readFileSync(join('templates',name),'utf8')
 if(html.includes('data:font/woff2;base64,')){
  for(const font of fonts){
   const file='services/assets/'+font+'.woff2'
   const bytes=readFileSync(join('templates',file)).toString('base64')
   html=html.replaceAll('data:font/woff2;base64,'+bytes,'/static/'+file)
  }
 }
 if(process.env.NODE_ENV!=='development')sources.set(name,html)
 return html
}

// Read layout before changing styles. Only measure the steps near the viewport.
export const scrollScript=`
const progressBar=$('#progress');
progressBar.style.cssText='width:100%;transform-origin:left;transform:scaleX(0)';
const timeline=$('#protocol .steps');
let nearTimeline=!!timeline;
if(timeline && 'IntersectionObserver' in window){
 const visibility=new IntersectionObserver(entries=>{
  nearTimeline=entries[entries.length-1].isIntersecting;
  if(nearTimeline)scheduleUpdate();
 },{rootMargin:'300px'});
 visibility.observe(timeline);
}
function updateProgress(){
 framePending=false;
 const total=document.documentElement.scrollHeight-innerHeight;
 const ratio=total>0?Math.max(0,Math.min(1,scrollY/total)):0;
 if(nearTimeline){
  const cursor=innerHeight*.6;
  const bounds=progressSteps.map(step=>step.querySelector('.num').getBoundingClientRect());
  const offsets=progressSteps.map(step=>step.getBoundingClientRect().top);
  progressSteps.forEach((step,i)=>{
   const marker=bounds[i],next=bounds[i+1];
   step.classList.toggle('reached',reduce||cursor>=marker.top);
   if(!next)return;
   const gap=Math.max(1,next.top-marker.bottom);
   const fill=reduce?1:Math.max(0,Math.min(1,(cursor-marker.bottom)/gap));
   step.style.setProperty('--line-start',(marker.bottom-offsets[i])+'px');
   step.style.setProperty('--line-length',gap+'px');
   step.style.setProperty('--progress',fill.toFixed(4));
  });
 }
 progressBar.style.transform='scaleX('+ratio+')';
}
`

export function optimizePublicPage($:CheerioAPI){
 $('main img').each((i,n)=>{
  const img=$(n)
  if(!img.attr('decoding'))img.attr('decoding','async')
  if(i>0&&!img.attr('loading')&&!img.attr('fetchpriority'))img.attr('loading','lazy')
 })
 // Only pause decorative loops. Reveal animations and interactive transitions
 // must finish normally, even when users scroll past them quickly.
 $('head').append(`<style>
 #intro .intro-track i{width:100%;transform-origin:left;transform:scaleX(0)}
 #intro .curtain{transition-duration:.42s}
 #intro.done{transition-delay:.44s}
 .loop-away.traced::before,.loop-away.waves,.loop-away.reel,
 .loop-away.radar i,.loop-away.radar s,.loop-away.orbit i,.loop-away.orbit i::after,
 .loop-away.gauge path,.loop-away.map i,.loop-away.doc i,.loop-away.doc b,
 .loop-away.trend i,.loop-away.spin-art,.loop-away.phone-art,.loop-away.pin-art{
 animation-play-state:paused!important}
 </style>`)
 $('body').append(`<script>
 (function(){
  if(!('IntersectionObserver' in window))return;
  const loops=new IntersectionObserver(entries=>{
   for(const entry of entries)entry.target.classList.toggle('loop-away',!entry.isIntersecting);
  },{rootMargin:'180px'});
  document.querySelectorAll('main .traced,main .waves,main .reel,main .radar,main .orbit,main .gauge,main .map,main .doc,main .trend,main .spin-art,main .phone-art,main .pin-art').forEach(el=>loops.observe(el));
 })();
 </script>`)
}
