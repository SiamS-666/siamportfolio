/* Progressive enhancement. With scripts disabled the examples follow their links in order. */
(() => {
 const signal=(action,item)=>document.dispatchEvent(new CustomEvent('siam:aeo',{detail:{action,item}}));
 document.querySelectorAll('[data-tabs]').forEach(group=>{
   const list=group.querySelector('.tabs'),tabs=Array.from(list.querySelectorAll('a'));
   const panels=tabs.map(el=>document.getElementById(el.hash.slice(1)));
   function choose(index,focus=false){
     group.dataset.selected=String(index);
     tabs.forEach((a,i)=>{
       a.tabIndex=i===index?0:-1;
       a.setAttribute('aria-selected',String(i===index));
       panels[i].hidden=i!==index;
     });
     if(focus){
       tabs[index].focus({preventScroll:true});
       signal('preview_open',panels[index].id);
     }
   }
   list.setAttribute('role','tablist');
   tabs.forEach((a,i)=>{
     a.setAttribute('role','tab');
     a.setAttribute('aria-controls',panels[i].id);
     panels[i].setAttribute('role','tabpanel');
     panels[i].setAttribute('aria-labelledby',a.id);
     panels[i].tabIndex=0;
     a.addEventListener('click',e=>{
       if(e.metaKey||e.shiftKey||e.ctrlKey||e.altKey)return;
       e.preventDefault();choose(i,true);
     });
     a.addEventListener('keydown',e=>{
       const idx={ArrowLeft:(i+tabs.length-1)%tabs.length,ArrowRight:(i+1)%tabs.length,Home:0,End:tabs.length-1,' ':i}[e.key];
       if(typeof idx==='number'){e.preventDefault();choose(idx,true)}
     });
   });
   const target=()=>tabs.findIndex(t=>t.hash===location.hash);
   choose(Math.max(0,target()));
   function openTarget(){
     const n=target();
     if(n<0)return;
     choose(n);
     const parent=group.closest('#examples');
     (parent || group).scrollIntoView({block:'start'});
     panels[n].focus({preventScroll:true});
   }
   window.addEventListener('hashchange',openTarget);
   if(target()>=0)window.addEventListener('load',openTarget,{once:true});
   for(const anchor of document.querySelectorAll('.offerings a[href^="#doc-"], .issues a[href^="#"]')){
     if(!tabs.some(t=>t.hash===anchor.hash))continue;
     anchor.addEventListener('click',e=>{
       if(location.hash===anchor.hash&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey){e.preventDefault();openTarget()}
     });
   }
 });
 document.querySelectorAll('main a').forEach(a=>a.addEventListener('click',()=>{
   const dest=new URL(a.href);
   if(dest.hostname==='calendly.com')signal('booking_start','aeo');
   else if(dest.pathname==='/contact/')signal('contact_open',a.closest('section')?.id);
   else if(dest.pathname==='/case-study/')signal('case_archive','aeo');
 }));
 if('IntersectionObserver' in window){
  // Stop purely decorative loops while their scene is outside the viewport.
  const motionView=new IntersectionObserver(entries=>entries.forEach(e=>{
    e.target.classList.toggle('out-of-frame',!e.isIntersecting);
  }));
  document.querySelectorAll('#start,.document,#talk,.meter,#scope').forEach(el=>motionView.observe(el));
  const view=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('arrived');view.unobserve(e.target)}}),{threshold:.05});
  document.querySelectorAll('.reveal').forEach(el=>view.observe(el));
 }
 const bar=document.getElementById('progress');
 const sync=()=>{if(bar)bar.style.width=Math.min(100,100*scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight))+'%'};
 addEventListener('scroll',sync,{passive:true});addEventListener('resize',sync);document.addEventListener('toggle',sync,true);sync();
})();

// Compare examples locally. Neither these controls nor the checklist send data.
(() => {
  for (const card of document.querySelectorAll('.compare')) {
    const group = card.querySelector('.switcher');
    const controls = [...group.querySelectorAll('button')];
    const versions = card.querySelectorAll('.version');
    function select(index) {
      controls.forEach((button, i) => {
        button.setAttribute('aria-pressed', String(i === index));
        versions[i].hidden = i !== index;
      });
    }
    controls.forEach((button, i) => button.addEventListener('click', () => select(i)));
    select(1);
    group.hidden = false;
  }
  const checks = [...document.querySelectorAll('.readiness input')];
  const reset = document.querySelector('#clear-checks');
  function update() {
    const done = checks.filter(box => box.checked).length;
    const next = checks.find(box => !box.checked);
    document.querySelector('#total').textContent = done;
    document.querySelector('#ring').setAttribute('stroke-dashoffset', checks.length - done);
    document.querySelector('#count').textContent = done + ' of ' + checks.length + ' checked. ';
    document.querySelector('#advice').textContent = next ? next.dataset.tip :
      'All five checks complete. Ask a new customer to find the answer on a phone, then see if they can take the next step unaided.';
  }
  checks.forEach(box => box.addEventListener('change', update));
  reset.addEventListener('click', () => {
    checks.forEach(box => box.checked = false);
    update();
    checks[0].focus({preventScroll:true});
  });
  reset.hidden = false;
  window.addEventListener('pageshow', update);
  update();
})();
