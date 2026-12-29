;(() => {
  const script = document.currentScript
  if (!script?.dataset.sia || document.getElementById('sia-widget') || window !== window.top) return
  const config = JSON.parse(script.dataset.sia)
  const name = config.name || 'Sia'
  const ai = config.mode === 'ai'
  const host = document.createElement('div')
  host.id = 'sia-widget'
  const root = host.attachShadow({mode:'open'})
  const $ = selector => root.querySelector(selector)
  const icons = {
    sparkle:'M11 4C10 10 9 11 3 12c6 1 7 2 8 8 1-6 2-7 8-8-6-1-7-2-8-8ZM19 2v6m-3-3h6',
    reset:'M3 11a9 9 0 1 1 3 8M3 4v7h7',
    close:'M6 6l12 12M6 18 18 6',
    send:'M12 20V4m-7 7 7-7 7 7',
    calendar:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M3 10h18M8 3v4m8-4v4m-8 8 2 2 5-5',
    wa:'M4 17a9.5 9.5 0 1 1 3 3l-5 2 2-5ZM9 7l1 3-1 1q1 3 4 4l1-1 3 1q-1 4-6 1t-4-7q0-2 2-2Z',
    mail:'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2ZM3 7l9 6 9-6',
    arrow:'M5 19 19 5M7 5h12v12',
  }
  const icon = key => '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[key]+'"/></svg>'
  const orb = '<span class="orb">'+icon('sparkle')+'</span>'
  root.innerHTML = `<style>
  :host{all:initial;position:fixed;z-index:1200;right:max(22px,env(safe-area-inset-right));bottom:max(22px,env(safe-area-inset-bottom));font:14px/1.5 DM,system-ui,sans-serif;color:#102f3e;--sia:#007963;--navy:#102f3e;--lime:#d6f77c;color-scheme:light}
  [hidden]{display:none!important}
  button,a{-webkit-tap-highlight-color:transparent}
  svg,.orb{flex:none}
  .orb{position:relative;display:grid;place-items:center;border-radius:50%;width:34px;height:34px;background:radial-gradient(circle at 25% 20%,#f8ffe6,#b3f790 14%,#15b493 46%,#084c50 72%,#a9ffcb);box-shadow:inset 0 0 5px #fbffbe,0 0 14px #78f7be55}
  .orb svg{color:white;filter:drop-shadow(0px 1px 2px #005e5b);stroke-width:2}
  #launcher{border:1px solid #ffffff50;background:linear-gradient(120deg,var(--navy) 15%,var(--sia) 160%);color:white;box-shadow:0 8px 26px #062d3040,0 2px 6px #042e2f1f;display:flex;align-items:center;gap:10px;font:700 14px DM,system-ui,sans-serif;border-radius:32px;padding:8px 17px 8px 8px;cursor:pointer;transition:transform .2s ease}
  #launcher:focus-visible,a:focus-visible,button:focus-visible{outline:3px solid #15b493;outline-offset:3px}
  @media(hover:hover){#launcher:hover{transform:translateY(-3px)}}
  @media(prefers-reduced-motion:no-preference){#launcher:hover .orb svg{animation:sia-spin .6s ease-out}@keyframes sia-spin{to{transform:rotate(360deg)}}}
  @media(max-width:600px){:host{right:14px;bottom:calc(14px + env(safe-area-inset-bottom))}#launcher{font-size:13px;padding:6px 14px 6px 6px;gap:7px}}
  @media print{:host{display:none!important}}
  </style>
  <button id="launcher" type="button" aria-expanded="false" aria-controls="panel">${orb}<span></span></button>`
  if (/^#[\da-f]{6}$/i.test(config.accent))host.style.setProperty('--sia',config.accent)
  const launch=$('#launcher')
  $('#launcher span:last-child').textContent=ai?'Ask '+name:'Talk to Siam'
  document.body.append(host)
  const safeLink=(value,domains,defaultURL='/contact')=>{
    try{
      const u=new URL(value,location.href)
      if(u.origin===location.origin||u.protocol==='https:'&&domains.includes(u.hostname))return u.href
    }catch{}
    return defaultURL
  }
  const key='sia-chat-v1'
  let dialog, ready, busy=false, session={}, fallback=!ai
  const persist=()=>{
    try{sessionStorage.setItem(key,JSON.stringify(session))}catch{}
  }
  function create(){
    const css=document.createElement('link')
    css.rel='stylesheet'
    css.href='/static/sia.css'
    ready=new Promise(resolve=>{
      css.onload=resolve
      css.onerror=()=>{location.href='/contact'}
    })
    root.append(css)
    dialog=document.createElement('dialog')
    dialog.id='panel'
    dialog.setAttribute('aria-labelledby','title')
    dialog.innerHTML=`
      <header>${orb}<div><strong id="title"></strong><small></small></div>
      <button id="reset" aria-label="Start new chat" title="Start new chat">${icon('reset')}</button>
      <button id="close" aria-label="Close chat" autofocus>${icon('close')}</button></header>
      <div id="confirm" hidden>Start fresh? This clears chat history in this tab only.
      <div><button id="cancel">Keep chat</button><button id="clear">Start fresh</button></div></div>
      <div class="scroll" tabindex="0" aria-label="Conversation">
      <div id="log" aria-live="polite" role="log"></div>
      <div id="prompts"></div>
      <div id="status" role="status"></div>
      <form id="lead" hidden>
        <b>Request a follow-up</b>
        <label>Your name<input name="name" required autocomplete="name" maxlength="80" /></label>
        <label>Email<input name="email" required type="email" autocomplete="email" maxlength="254"/></label>
        <label>Website (optional)<input name="website" inputmode="url" placeholder="example.com" maxlength="200"/></label>
        <label class="permission"><input type="checkbox" required id="share"/>I agree to share my details and chat with Siam for a reply.</label>
        <div><button type="button" id="back">Cancel</button><button type="submit">Send to Siam ${icon('arrow')}</button></div>
      </form>
      </div>
      <div id="actions"><button id="handover">Request a follow-up ${icon('arrow')}</button></div>
      <form id="compose">
        <label class="permission" id="notice"><input type="checkbox" id="consent" required/>I agree to Cloudflare or Groq processing my messages and Siam saving this chat. Avoid sharing sensitive details.</label>
        <div id="bar"><textarea aria-label="Message" placeholder="Ask about your business…" id="question" maxlength="1000" rows="1" required></textarea><button type="submit" id="send" aria-label="Send message">${icon('send')}</button></div>
      </form>
      <nav aria-label="Contact Siam"><a id="book" target="_blank" rel="noopener noreferrer">${icon('calendar')}Book a meeting</a><a id="whatsapp" target="_blank" rel="noopener noreferrer">${icon('wa')}WhatsApp</a><a id="contact" href="/contact">${icon('mail')}Contact</a></nav>`
    root.append(dialog)
    $('#book').href=safeLink(config.calendly,['calendly.com','www.calendly.com'])
    $('#whatsapp').href=safeLink(config.whatsapp,['wa.me','api.whatsapp.com'])
    const question=$('#question'),lead=$('#lead'),compose=$('#compose'),scroll=$('.scroll')
    const bottom=()=>{scroll.scrollTop=scroll.scrollHeight}
    const status=text=>{$('#status').textContent=text}
    function display(m){
      const article=document.createElement('article')
      article.className=m.sent?'sent':'reply'
      article.setAttribute('aria-label',m.sent?'You':name)
      article.dir='auto'
      article.textContent=m.text
      if(!m.sent&&Array.isArray(m.links))for(const item of m.links.slice(0,3)){
        const a=document.createElement('a')
        a.href=safeLink(item.url,[])
        a.textContent=item.label+' ↗'
        article.append(a)
      }
      $('#log').append(article)
    }
    function add(m){
      display(m)
      session.history.push(m)
      session.history=session.history.slice(-50)
      persist()
    }
    function controls(){
      $('#title').textContent=fallback?'Talk to Siam':name
      $('header small').textContent=fallback?'Choose a direct contact option':"Siam’s AI growth assistant"
      $('#reset').hidden=!ai
      $('#reset').disabled=busy
      $('#notice').hidden=!!session.consented
      $('#consent').checked=!!session.consented
      $('#prompts').hidden=fallback||!!session.history.length||!lead.hidden
      $('#actions').hidden=fallback||session.submitted||!lead.hidden
      compose.hidden=fallback||!lead.hidden||session.submitted
      for(const b of root.querySelectorAll('form button,#handover'))b.disabled=busy
      question.readOnly=busy
      dialog.classList.toggle('direct',fallback)
    }
    function init(){
      try{session=JSON.parse(sessionStorage.getItem(key))||{}}catch{}
      if(!Array.isArray(session.history))session={history:[]}
      $('#log').replaceChildren()
      fallback=!ai
      display({text:ai?(config.greeting||'How can I help you grow your business?'):'Book a meeting, chat on WhatsApp or send a message through the contact form below.'})
      if(ai)session.history.forEach(display)
      status('')
      controls()
    }
    async function send(payload){
      if(busy||fallback||session.submitted)return
      busy=true
      session.consented=true
      if(payload.message)add({sent:true,text:payload.message})
      controls()
      status(payload.lead?'Sending your request…':name+' is thinking…')
      bottom()
      const controller=new AbortController()
      const timer=setTimeout(()=>controller.abort(),25000)
      try{
        const res=await fetch('/api/cms/sia-chat',{method:'POST',headers:{'X-CMS':'1','Content-Type':'application/json'},body:JSON.stringify({...payload,path:location.pathname,token:session.token,consent:true}),signal:controller.signal})
        if(!res.ok)throw Error()
        const data=await res.json()
        if(data.token)session.token=data.token
        if(data.submitted)session.submitted=true
        if(data.fallback||!data.answer&&!data.submitted||payload.lead&&!data.submitted)throw Error()
        status('')
        add({text:data.answer||'Thanks! Your request was sent to Siam.',links:data.links})
      }catch{
        fallback=true
        status(payload.lead?'I couldn’t confirm your request. Please contact Siam directly below.':'Chat is temporarily unavailable. You can still book a meeting, message Siam on WhatsApp or use the contact form below.')
      }finally{
        clearTimeout(timer)
        busy=false
        lead.hidden=true
        lead.reset()
        controls()
        bottom()
      }
    }
    for(const label of ['Improve my SEO','Show up in AI search','Get more leads','Discuss pricing']){
      const b=document.createElement('button')
      b.textContent=label
      b.onclick=()=>{question.value=label;question.focus();resize()}
      $('#prompts').append(b)
    }
    function resize(){
      question.style.height='auto'
      question.style.height=Math.min(96,question.scrollHeight)+'px'
    }
    question.oninput=resize
    question.onkeydown=e=>{
      if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&matchMedia('(pointer:fine)').matches){e.preventDefault();compose.requestSubmit()}
    }
    compose.onsubmit=e=>{
      e.preventDefault()
      const message=question.value.trim()
      if(!message||busy)return
      question.value=''
      resize()
      send({message})
    }
    $('#handover').onclick=()=>{
      lead.hidden=false
      controls()
      lead.elements.namedItem('name').focus()
      bottom()
    }
    lead.onsubmit=e=>{
      e.preventDefault()
      const data=Object.fromEntries(new FormData(lead))
      if(!data.name.trim()){lead.elements.namedItem('name').focus();return}
      send({lead:{...data,consent:true}})
    }
    $('#back').onclick=()=>{
      lead.hidden=true;controls();$('#handover').focus();bottom()
    }
    $('#reset').onclick=()=>{$('#confirm').hidden=false;$('#cancel').focus()}
    $('#cancel').onclick=()=>{$('#confirm').hidden=true;$('#reset').focus()}
    $('#clear').onclick=()=>{
      $('#confirm').hidden=true
      session={history:[]}
      persist()
      lead.hidden=true
      compose.reset()
      lead.reset()
      init()
      $('#close').focus()
    }
    $('#close').onclick=()=>dialog.close()
    dialog.onclose=()=>{
      $('#confirm').hidden=true
      launch.hidden=false
      launch.setAttribute('aria-expanded','false')
      launch.focus({preventScroll:true})
      window.visualViewport?.removeEventListener('resize',fit)
      window.visualViewport?.removeEventListener('scroll',fit)
    }
    init()
  }
  function fit(){
    const vv=window.visualViewport
    dialog.style.setProperty('--vh',(vv?.height||innerHeight)+'px')
    dialog.style.setProperty('--offset',(vv?.offsetTop||0)+'px')
  }
  launch.onclick=async()=>{
    if(!dialog)create()
    await ready
    if(dialog.open)return
    fit()
    launch.hidden=true
    launch.setAttribute('aria-expanded','true')
    dialog.showModal()
    const scroll=$('.scroll')
    scroll.scrollTop=scroll.scrollHeight
    window.visualViewport?.addEventListener('resize',fit)
    window.visualViewport?.addEventListener('scroll',fit)
  }
})()
