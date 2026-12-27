/* Page-specific enhancements. All service copy and destination links are in HTML. */
(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const signal = (action, item) => document.dispatchEvent(
    new CustomEvent('siam:services', {detail: {action, item}})
  );
  const choices=all('input[name="goal"]');
  const result=$('.pick'), link=$('#go-match');
  let bearing=38;
  function recommend(input, interact) {
    const {label,note,turn}=input.dataset;
    $('#match').textContent=label;
    $('#reason').textContent=note;
    link.href='#'+input.value;
    bearing+=((Number(turn)-bearing)%360+540)%360-180;
    result.style.setProperty('--bearing',bearing+'deg');
    if(interact){
      result.classList.remove('changed');
      requestAnimationFrame(()=>requestAnimationFrame(()=>result.classList.add('changed')));
      signal('goal_selected',input.value);
    }
  }
  choices.forEach(el=>el.addEventListener('change',()=>recommend(el,true)));
  const restore=()=>recommend(choices.find(el=>el.checked)||choices[choices.length-1],false);
  restore();
  window.addEventListener('pageshow',restore);
  link.addEventListener('click',()=>signal('recommendation_open',link.hash.slice(1)));

  const tabs=all('.example-tab'), panels=all('.example');
  const list=$('.tabs');
  list.setAttribute('role','tablist');
  list.setAttribute('aria-label','Business examples');
  function selectTab(i,focus=false){
    tabs.forEach((tab,n)=>{
      tab.setAttribute('aria-selected',String(n===i));
      tab.tabIndex=n===i?0:-1;
      panels[n].hidden=n!==i;
    });
    if(focus){
      tabs[i].focus({preventScroll:true});
      signal('example_open',tabs[i].id);
    }
  }
  tabs.forEach((tab,i)=>{
    tab.setAttribute('role','tab');
    tab.setAttribute('aria-controls',panels[i].id);
    panels[i].setAttribute('role','tabpanel');
    panels[i].setAttribute('aria-labelledby',tab.id);
    panels[i].tabIndex=0;
    tab.addEventListener('click',e=>{
      if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
      e.preventDefault();selectTab(i,true);
    });
    tab.addEventListener('keydown',e=>{
      const keys={'ArrowRight':(i+1)%tabs.length,'ArrowLeft':(i+tabs.length-1)%tabs.length,Home:0,End:tabs.length-1,' ':i};
      if(Object.hasOwn(keys,e.key)){e.preventDefault();selectTab(keys[e.key],true);}
    });
  });
  function fromHash(){
    const n=panels.findIndex(el=>'#'+el.id===location.hash);
    if(n>=0)selectTab(n);
    const destination=document.getElementById(location.hash.slice(1));
    if(destination?.classList.contains('service')) destination.focus({preventScroll:true});
  }
  selectTab(0);
  fromHash();window.addEventListener('hashchange',fromHash);
  all('.scope').forEach(scope=>scope.addEventListener('toggle',()=>{
    if(scope.open)signal('scope_open',scope.closest('article').id);
  }));
  all('main a').forEach(a=>a.addEventListener('click',()=>{
    if(a.href.startsWith('https://calendly.com/'))signal('booking_start','services');
    else if(a.href.startsWith('https://siamsamin.com/contact/'))signal('contact_open',a.closest('article')?.id||'general');
    else if(a.closest('.service'))signal('service_open',a.closest('article').id);
  }));
  if('IntersectionObserver' in window){
    const appear=new IntersectionObserver(events=>{
      events.forEach(entry=>{
        if(entry.isIntersecting){entry.target.classList.add('arrived');appear.unobserve(entry.target);}
      });
    },{threshold:.07});
    all('.reveal').forEach(el=>appear.observe(el));
  }
  let busy=false;
  function sync(){
    const max=document.documentElement.scrollHeight-window.innerHeight;
    $('#progress').style.width=(max>0?Math.max(0,Math.min(100,100*scrollY/max)):0)+'%';
    busy=false;
  }
  function frame(){if(!busy){busy=true;requestAnimationFrame(sync);}}
  window.addEventListener('scroll',frame,{passive:true});
  window.addEventListener('resize',frame);
  document.addEventListener('toggle',frame,true);
  sync();
})();
