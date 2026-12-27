(() => {
  const $ = s=>document.querySelector(s), all = s=>Array.from(document.querySelectorAll(s));
  const collection=$('#collection'), filterLinks=all('[data-filter]'), cards=all('.tile');
  const event=(action,item)=>document.dispatchEvent(new CustomEvent('siam:work',{detail:{action,item}}));
  const widgets=[];
  for (const widget of all('[data-tabs]')) {
    const set=widget.querySelector('.choices'), tabs=Array.from(set.querySelectorAll('a'));
    const panels=tabs.map(t=>document.getElementById(t.hash.slice(1)));
    set.setAttribute('role','tablist');
    const vertical=widget.classList.contains('method');
    if (vertical) set.setAttribute('aria-orientation','vertical');
    function select(index,focus=false) {
      panels.forEach((el,i)=>{
        el.hidden=i!==index;
        tabs[i].tabIndex=i===index?0:-1;
        tabs[i].setAttribute('aria-selected',String(i===index));
      });
      if(focus){tabs[index].focus({preventScroll:true});event('tab',panels[index].id)}
    }
    tabs.forEach((t,i)=>{
      t.setAttribute('role','tab');t.setAttribute('aria-controls',panels[i].id);
      panels[i].setAttribute('role','tabpanel');panels[i].setAttribute('aria-labelledby',t.id);panels[i].tabIndex=0;
      t.addEventListener('click',e=>{
        if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
        e.preventDefault();select(i,true)
      });
      t.onkeydown=e=>{
        const keys={Home:0,End:tabs.length-1,' ':i,ArrowLeft:(i+tabs.length-1)%tabs.length,ArrowRight:(i+1)%tabs.length};
        if(vertical){keys.ArrowDown=keys.ArrowRight;keys.ArrowUp=keys.ArrowLeft}
        if(typeof keys[e.key]==='number'){e.preventDefault();select(keys[e.key],true)}
      };
    });
    select(0);widgets.push({panels,select,widget});
  }
  let active='projects',previous=null;
  function filter(key) {
    active=key;document.querySelector('.tiles').classList.toggle('filtered',key!=='projects');let count=0;
    for(const card of cards){
      card.hidden=key!=='projects'&&card.dataset.group!==key;
      if(!card.hidden)count++;
    }
    filterLinks.forEach(a=>a.setAttribute('aria-pressed',String(a.dataset.filter===key)));
    $('#matches').textContent=String(count).padStart(2,'0')+(count===1?' project':' projects');
    event('filter',key);
  }
  const topOf=el=>el.scrollIntoView({block:'start',behavior:'instant'});
  const reports=collection?all('.report'):[];
  function route(initial=false) {
    if(!collection)return;
    const key=location.hash.slice(1),target=reports.find(r=>r.id===key);
    collection.hidden=!!target;
    for (const r of reports)r.hidden=r!==target;
    if(target){
      target.querySelector('h2').focus({preventScroll:true});
      window.scrollTo({top:0,behavior:'instant'});event('case_open',key);
    }else{
      if(filterLinks.some(a=>a.dataset.filter===key)){
        filter(key);
        if(initial||previous||key!=='projects')topOf($('#projects'));
      }else if(!key && active!=='projects')filter('projects');
      widgets.forEach(({panels,select,widget})=>{
        const idx=panels.findIndex(p=>p.id===key);
        if(idx!==-1){select(idx);topOf(widget)}
      });
      if(previous){
        const dest=document.getElementById(key)||$('#start');
        topOf(dest);dest.setAttribute('tabindex','-1');dest.focus({preventScroll:true});
      }
    }
    previous=target;
  }
  function changeHash(k) {
    try{history.pushState(null,'','#'+k);filter(k)}
    catch(e){location.hash=k;filter(k)}
  }
  for(const a of filterLinks){
    a.addEventListener('click',e=>{
      if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
      e.preventDefault();
      if(active!==a.dataset.filter)changeHash(a.dataset.filter);
    });
    a.addEventListener('keydown',e=>{if(e.key===' '){e.preventDefault();a.click()}});
  }
  if(collection){window.addEventListener('hashchange',()=>route());route(true)}
  document.addEventListener('click',e=>{
    const a=e.target.closest('a');if(!a)return;
    if(a.hostname==='calendly.com')event('booking_start','calendar');
    if(a.pathname==='/contact/')event('contact_open',new URL(a.href).searchParams.get('case')||'archive');
    if(a.classList.contains('tile')) event('project_select',a.getAttribute('href'));
    if(collection&&a.hash==='#projects'&&active!=='projects'&&a.dataset.filter===undefined) filter('projects');
  });
  if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(entries=>entries.forEach(e=>{
      const node=e.target;
      node.classList.toggle('offscreen',!e.isIntersecting);
      if(e.isIntersecting)node.classList.add('seen');
    }));
    all('.reveal,.dashboard,.tile,#talk,#start,.quotes').forEach(el=>observer.observe(el))
  }
  const sync=()=>$('#progress').style.width=(100*Math.min(1,scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight)))+'%';
  window.addEventListener('scroll',sync,{passive:true});window.addEventListener('resize',sync);
  document.addEventListener('toggle',sync,true);sync();
})();
