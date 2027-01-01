/* Contact preview. The optional form endpoint is disabled until explicitly configured. */
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const all = s => [...document.querySelectorAll(s)];
  const form = $('#project'), submit = $('#submit-brief'), review = $('#review');
  const status = $('#form-status'), draft = $('#draft'), extras = $('.extras');
  const sendEmail = $('#send-email'), sendWA = $('#send-wa');
  const email = 'siam@siamsamin.com', whatsapp = 'https://wa.me/8801701336464';
  const endpoint = form.dataset.endpoint || '';
  const live = location.protocol === 'https:' && /^\/[a-z0-9/_-]+$/i.test(endpoint)
    && new URL(endpoint,location.origin).origin === location.origin;
  const val = id => document.getElementById(id).value.trim();
  const goals = all('input[name="goals"]');
  const event = action => document.dispatchEvent(new CustomEvent('siam:contact',{detail:{action}}));
  let started = false, audit = false, sending = false;
  function error(id,text='') {
    const field = document.getElementById(id);
    document.getElementById(id+'-error').textContent = text;
    if (text) field.setAttribute('aria-invalid','true');
    else field.removeAttribute('aria-invalid');
  }
  function updatePreference() {
    const required = val('reply') === 'WhatsApp';
    $('#phone').required = required;
    $('label[for="phone"] span small').hidden = required;
    error('phone');
  }
  const query=new URLSearchParams(location.search);
  const contentReview=query.get('service')==='on-page-seo';
  if(contentReview){
    const serviceField=document.createElement('input');
    serviceField.type='hidden';
    serviceField.name='service';
    serviceField.value='On-Page & Content SEO';
    form.append(serviceField);
    $('#audit-note').textContent='Send one public page. I’ll suggest the first edit I’d make to help a customer take the next step.';
    $('#website').placeholder='example.com/your-service';
    $('#message').placeholder='For example, we want more quote requests from wholesale buyers.';
  }
  function changeMode(asAudit) {
    audit = asAudit;
    $('#exit-audit').hidden = $('#audit-note').hidden = !audit;
    $('#website').required = audit;
    $('label[for="website"] span small').hidden = audit;
    $('#form-title').textContent = audit ? 'Request a free SEO audit' : 'Tell me about your business.';
    $('#question').textContent = audit ? 'What should I look at first?' : 'What’s the main challenge?';
    if(contentReview){
      $('#form-title').textContent=audit?'Get a free page review':'Discuss on-page SEO';
      $('#question').textContent='Who would you like to hear from, and what should they do on this page?';
    }
    submit.firstElementChild.textContent = live ? (audit?'Send audit request':'Send my enquiry') : (audit?'Review audit request':'Review my enquiry');
    error('website');
    status.textContent = '';
    $('#success').hidden = true;
    form.hidden = false;
  }
  function begin(asAudit) {
    if (sending) return;
    changeMode(asAudit);
    $('#form-title').focus({preventScroll:true});
    $('#brief').scrollIntoView({block:'start'});
  }
  all('a[href="#brief"]').forEach(a => a.addEventListener('click',e=>{
    e.preventDefault();
    begin(a.hasAttribute('data-audit'));
  }));
  $('#exit-audit').onclick = () => begin(false);
  $('#reply').onchange = updatePreference;
  goals.forEach(c => c.onchange = () => {
    if(c.checked) {
      goals.forEach(other => {
        if(other!==c && (c.value==='advice' || other.value==='advice')) other.checked=false;
      });
      event('goal_selected');
    }
  });
  form.addEventListener('input',e => {
    if(!started){ event('form_start'); started=true; }
    if(e.target.id && document.getElementById(e.target.id+'-error')) error(e.target.id);
    status.textContent = '';
  });
  function websiteOK(raw) {
    if (/\s|\\/.test(raw) || (/^[a-z]+:/i.test(raw) && !/^https?:\/\//i.test(raw))) return false;
    try {
      const u = new URL(/^https?:\/\//i.test(raw) ? raw : 'https://'+raw);
      return !u.username && !u.password && u.hostname.includes('.') &&
        u.hostname.split('.').every(p => /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(p));
    } catch {return false;}
  }
  function validate() {
    const invalid = {
      name: !val('name') && 'Please enter your name.',
      email: (!val('email') || !$('#email').validity.valid || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(val('email'))) && 'Enter an email address such as you@company.com.',
      website: (val('website') ? !websiteOK(val('website')) : audit) && 'Enter a website such as example.com.',
      message: !val('message') && 'Tell me a little about your goal or challenge.',
      phone: (val('phone') ? !/^\+?[0-9() .-]+$/.test(val('phone')) || !/^\d{7,15}$/.test(val('phone').replace(/\D/g,'')) : $('#phone').required) && 'Add your WhatsApp number with the country code.'
    };
    Object.keys(invalid).forEach(id=>error(id,invalid[id]||''));
    const first=Object.keys(invalid).find(id=>invalid[id]);
    if(invalid.phone) extras.open=true;
    if(first) {
      status.textContent='Please check the highlighted fields.';
      document.getElementById(first).focus();
      event('form_error');
      return false;
    }
    status.textContent='';
    return true;
  }
  function payload() {
    const data = {intent:audit?'audit':'project',goals:goals.filter(c=>c.checked).map(c=>c.value)};
    for (const k of ['name','email','website','message','company','market','budget','start','phone','reply']) data[k]=val(k);
    data.reply ||= 'Email';
    return data;
  }
  function preview(data,failed=false) {
    const subject = audit?'Free SEO audit request':'Project enquiry';
    const list = goals.filter(c=>c.checked).map(c=>c.nextElementSibling.textContent.trim());
    const lines = [['Name',data.name],['Email',data.email],['Website',data.website],['Goals',list.join(', ')],
      ['Company',data.company],['Market',data.market],['Budget',data.budget],['Ideal start',data.start],
      ['WhatsApp',data.phone],['Preferred reply',data.reply]];
    draft.value = 'Hi Siam,\n\n'+(audit?'I’d like a free SEO audit.':'I’d like to discuss a project.')+'\n\n'+
      data.message+'\n\n'+lines.filter(row=>row[1]).map(row=>row.join(': ')).join('\n');
    const body = encodeURIComponent(draft.value);
    sendEmail.href = 'mailto:'+email+'?subject='+encodeURIComponent(subject)+'&body='+body;
    sendWA.href = whatsapp+'?text='+body;
    $('#copy-status').textContent='';
    $('#review p').textContent=(failed?'I couldn’t confirm receipt. You can send a copy directly. ':'Nothing has been sent yet. ')+
      'Choose email or WhatsApp, then press Send in that app.'+(body.length>1700?' For long messages, copy the text if your app cuts it short.':'');
    review.showModal();
    event('brief_review');
  }
  review.onclose = () => {
    draft.value='';
    [sendEmail,sendWA].forEach(el=>el.removeAttribute('href'));
  };
  $('#review .dismiss').onclick = $('#edit-brief').onclick = () => review.close();
  $('#again').onclick = () => begin(false);
  form.onsubmit = async e => {
    e.preventDefault();
    if(sending || !validate()) return;
    const data = payload();
    if(!live) return preview(data);
    const controller = new AbortController();
    const timer = setTimeout(()=>controller.abort(),15000);
    sending = true;
    form.inert = true;
    form.setAttribute('aria-busy','true');
    submit.firstElementChild.textContent='Sending…';
    try {
      const res = await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},redirect:'error',
        body:JSON.stringify(data),signal:controller.signal});
      if(!res.ok || (await res.json()).received!==true) throw Error('Unconfirmed');
      form.reset(); updatePreference(); extras.open=false;
      form.hidden=true; $('#success').hidden=false; $('#exit-audit').hidden=true;
      $('#form-title').textContent='Message received';
      $('#success').focus(); started=false;
      event('generate_lead');
    } catch {
      status.textContent='Receipt unconfirmed. You can try again or contact me directly.';
      preview(data,true);
    } finally {
      clearTimeout(timer);
      sending=false; form.inert=false;
      form.removeAttribute('aria-busy');
      submit.firstElementChild.textContent=audit?'Send audit request':'Send my enquiry';
    }
  };
  form.noValidate = true;
  submit.disabled = false;
  if(live) $('#notice').textContent='Your details will be used to respond to your enquiry.';
  submit.classList.toggle('direct-send',live);
  const service=new Map([['technical-seo','technical'],['local-seo','local'],['aeo','ai'],['geo','ai'],
    ['ecommerce-seo','sales'],['on-page-seo','leads'],['seo-consulting','advice']]).get(query.get('service'));
  if(service && !goals.some(c=>c.checked)) goals.find(c=>c.value===service).checked=true;
  changeMode(query.get('intent')==='audit');
  updatePreference();
  async function copy(value,target,field) {
    try {
      if(!navigator.clipboard) throw Error();
      await navigator.clipboard.writeText(value);
      target.textContent='Copied';
    } catch {
      if(field){field.focus();field.select();}
      else {
        const range = document.createRange();
        range.selectNodeContents($('.channel a[href^="mailto:"]'));
        const selection=window.getSelection(); selection.removeAllRanges(); selection.addRange(range);
      }
      target.textContent='Selected. Use Copy.';
    }
    setTimeout(()=>{target.textContent='';},3200);
  }
  $('#copy-brief').onclick=()=>copy(draft.value,$('#copy-status'),draft);
  $('.copy-email').onclick=()=>copy(email,$('.copy-state'));
  document.addEventListener('click', e=>{
    const a=e.target.closest('a');
    if(!a) return;
    if(a.href.startsWith(whatsapp)) event('whatsapp_click');
    else if(a.href.startsWith('mailto:')) event('email_click');
    else if(a.href.startsWith('https://calendly.com/')) event('booking_start');
    else if(a.hasAttribute('data-audit')) event('audit_start');
  });
  // One example across the three steps. Text stays accessible on touch devices.
  const demo = $('#example-toggle');
  demo.hidden = false;
  demo.addEventListener('click', () => {
    const showExample = demo.getAttribute('aria-checked') !== 'true';
    demo.setAttribute('aria-checked', String(showExample));
    $('#phases').classList.toggle('example',showExample);
    all('.phase-body').forEach(section => section.hidden = showExample);
    all('.phase-example').forEach(section => section.hidden = !showExample);
    $('#process-status').textContent = showExample
      ? 'The three steps now show an illustrative online shop scenario.'
      : 'The three steps now show the project process.';
  });

  const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Dhaka',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const updateTime=()=>{$('#local-time').textContent=clock.format(new Date());};
  updateTime(); setInterval(updateTime,15000);
  function scrollState(){
    const max=document.documentElement.scrollHeight-innerHeight;
    $('#progress').style.width=(max?Math.min(100,Math.max(0,scrollY/max*100)):0)+'%';
    $('.dock').hidden=innerWidth>740 || $('#brief').getBoundingClientRect().bottom>0 ||
      $('#audit').getBoundingClientRect().top<innerHeight || review.open || !!document.querySelector('.navlinks.open');
  }
  let scheduled=false;
  function schedule(){if(!scheduled){scheduled=true;requestAnimationFrame(()=>{scrollState();scheduled=false;});}}
  ['scroll','resize','click','keydown','focusin'].forEach(t=>window.addEventListener(t,schedule,{passive:true}));
  scrollState();
  if('IntersectionObserver' in window) {
    const observer=new IntersectionObserver(entries=>entries.forEach(e=>{
      if(e.isIntersecting){e.target.classList.add('seen');observer.unobserve(e.target);}
    }),{threshold:.08});
    all('.lift').forEach(el=>observer.observe(el));
  }
})();
