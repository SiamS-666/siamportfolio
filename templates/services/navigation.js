
(function(){
'use strict';
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
let reduce=motion.matches;
try{reduce=reduce||localStorage.getItem('siam-motion')==='off'}catch(e){}
function applyMotion(){document.body.classList.toggle('no-motion',reduce);document.documentElement.classList.toggle('no-motion',reduce);$('#motionToggle').setAttribute('aria-pressed',String(reduce));$('#motionToggle').textContent=reduce?'Enable motion':'Reduce motion'}
applyMotion();$('#motionToggle').addEventListener('click',()=>{reduce=!reduce;applyMotion();try{localStorage.setItem('siam-motion',reduce?'off':'on')}catch(e){}});
// Desktop flyouts and mobile accordion
const menu=$('#navlinks'),mobile=$('#mobileToggle'),drops=$$('.navdrop');
function showDrop(b,open,hover=false){
 b.setAttribute('aria-expanded',String(open));
 b.classList.toggle('hovered',hover&&open);
 document.getElementById(b.getAttribute('aria-controls')).classList.toggle('open',open);
}
function closeDrops(except){drops.forEach(b=>{if(b!==except)showDrop(b,false)})}
function closeMenu(){
 menu.classList.remove('open');mobile.setAttribute('aria-expanded','false');
 mobile.innerHTML='Menu <span>+</span>';closeDrops()
}
mobile.onclick=()=>{
 if(menu.classList.contains('open'))closeMenu();
 else{palette(false);menu.classList.add('open');mobile.setAttribute('aria-expanded','true');mobile.innerHTML='Close <span>×</span>'}
};
drops.forEach(b=>{
 const li=b.parentElement,box=b.nextElementSibling;
 let timer;
 li.onpointerenter=e=>{
  clearTimeout(timer);
  if(innerWidth<=1000||e.pointerType!=='mouse')return;
  closeDrops(b);palette(false);
  if(!box.classList.contains('open'))showDrop(b,true,true);
 };
 li.onpointerleave=e=>{
  if(innerWidth>1000&&e.pointerType==='mouse')timer=setTimeout(()=>{
   if(b.classList.contains('hovered')||!li.contains(document.activeElement)||b===document.activeElement)showDrop(b,false)
  },180);
 };
 b.onclick=e=>{
  closeDrops(b);
  if(b.classList.contains('hovered')&&e.detail){b.classList.remove('hovered');return}
  showDrop(b,!box.classList.contains('open'));
 };
 b.onkeydown=e=>{
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   e.preventDefault();closeDrops(b);showDrop(b,true);
   let links=[...box.querySelectorAll('a')];
   (e.key==='ArrowDown'?links[0]:links.at(-1)).focus()
  }
 };
 li.onfocusout=e=>{if(!li.contains(e.relatedTarget))showDrop(b,false)};
});
menu.onclick=e=>{if(e.target.closest('a'))closeMenu()};
document.addEventListener('click',e=>{if(!e.target.closest('.nav')||e.target.closest('.brand'))closeMenu()});
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape')return;
 const open=drops.find(b=>b.getAttribute('aria-expanded')==='true');
 if(open){closeDrops();open.focus()}
 else if(menu.classList.contains('open')){closeMenu();mobile.focus()}
});
$$('.traced').forEach(el=>{
 el.addEventListener('pointermove',e=>{
  if(reduce||e.pointerType==='touch')return;
  const r=el.getBoundingClientRect();
  el.style.setProperty('--x',(e.clientX-r.left)+'px');
  el.style.setProperty('--y',(e.clientY-r.top)+'px');
 },{passive:true})
});
const ring=$('#cursor');if(matchMedia('(pointer:fine)').matches){document.addEventListener('pointermove',e=>{if(reduce||e.pointerType==='touch'||e.target.closest('textarea,input,select')){ring.classList.remove('on');return}ring.classList.add('on');ring.style.left=e.clientX+'px';ring.style.top=e.clientY+'px';ring.classList.toggle('over',!!e.target.closest('a,button,summary'))},{passive:true});document.addEventListener('pointerleave',()=>ring.classList.remove('on'))}
const footer=$('#footerName');footer.addEventListener('pointermove',e=>{const r=footer.getBoundingClientRect();footer.style.setProperty('--mx',e.clientX-r.left+'px');footer.style.setProperty('--my',e.clientY-r.top+'px')},{passive:true});
$('#backTop').addEventListener('click',()=>window.scrollTo({top:0,behavior:reduce?'auto':'smooth'}));
function updateClock(){const t=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Dhaka',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(new Date());$('#clock').textContent='BANGLADESH TIME · '+t+' UTC+6'}updateClock();setInterval(updateClock,1000);$('#year').textContent=new Date().getFullYear();
const colors=$('#colors'),swatches=$('#swatches');
const themes=[
['Forest','#f7f9f7','#102f3e','#007963','#d6f77c','#e2f2ed','#0b2029','#4c6266','#d9e4e1'],
['Cobalt','#f5f8ff','#102953','#2458b9','#a3e5ff','#e3edff','#112240','#526580','#d3deef'],
['Amethyst','#faf8ff','#322453','#6c47ae','#dfcaff','#eee8fc','#282036','#625974','#ded8ee'],
['Copper','#fcf8f2','#48281d','#a14422','#ffce8e','#f3e8dc','#36241b','#705e55','#e6d8cc'],
['Graphite','#f6f7f8','#17202d','#314961','#abf1e5','#e8edf1','#16232d','#566572','#d9e1e8']];
function palette(open){swatches.hidden=!open;colors.setAttribute('aria-expanded',String(open))}
function choose(i){let t=themes[i]||themes[0];['bg','deep','accent','lime','soft','ink','muted','line'].forEach((v,j)=>document.documentElement.style.setProperty('--'+v,t[j+1]));$$('#swatches button').forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));$('meta[name="theme-color"]').content=t[1];try{localStorage.setItem('siam-theme',i)}catch(e){}}
themes.forEach((t,i)=>{let b=document.createElement('button'),c=document.createElement('i');c.style.background='linear-gradient(135deg,'+t[2]+' 50%,'+t[4]+' 50%)';b.append(c,t[0]);b.onclick=()=>{choose(i);palette(false);colors.focus()};swatches.append(b)});
let themeIndex=0;try{themeIndex=Number(localStorage.getItem('siam-theme'))||0}catch(e){}choose(themeIndex);
colors.onclick=()=>{closeMenu();palette(swatches.hidden)};
document.addEventListener('click',e=>{if(!e.target.closest('.palette'))palette(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!swatches.hidden){palette(false);colors.focus()}});
document.addEventListener('focusin',e=>{if(!e.target.closest('.nav'))closeMenu();if(!e.target.closest('.palette'))palette(false)});
window.matchMedia('(max-width:1000px)').addEventListener('change',closeMenu);
motion.addEventListener('change',e=>{reduce=e.matches;applyMotion()});
})();
