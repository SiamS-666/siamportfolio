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
    lock:'M6 10h12v11H6zM8 10V7a4 4 0 0 1 8 0v3m-4 5v2',
    reset:'M3 11a9 9 0 1 1 3 8M3 4v7h7',
    close:'M6 6l12 12M6 18 18 6',
    send:'M12 20V4m-7 7 7-7 7 7',
    calendar:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M3 10h18M8 3v4m8-4v4m-8 8 2 2 5-5',
    wa:'M4 17a9.5 9.5 0 1 1 3 3l-5 2 2-5ZM9 7l1 3-1 1q1 3 4 4l1-1 3 1q-1 4-6 1t-4-7q0-2 2-2Z',
    mail:'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2ZM3 7l9 6 9-6',
    arrow:'M5 19 19 5M7 5h12v12',
  }
  const icon = key => '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[key]+'"/></svg>'
  const orb = `<span class="orb"><svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
    <rect x="3" y="7" width="26" height="20" rx="10" fill="white"/>
    <g fill="var(--navy)" class="eyes"><ellipse cx="11" cy="16" rx="2" ry="3"/><ellipse cx="21" cy="16" rx="2" ry="3"/></g>
    <path d="M13 21q3 3 6 0" fill="none" stroke="var(--navy)" stroke-linecap="round"/>
    <path d="M16 8V4" stroke="white"/><circle cx="16" cy="3" r="2" fill="var(--lime)"/>
  </svg></span>`
  root.innerHTML = `<style>
  :host{all:initial;position:fixed;z-index:1200;right:max(22px,env(safe-area-inset-right));bottom:max(22px,env(safe-area-inset-bottom));font:14px/1.5 DM,system-ui,sans-serif;color:#102f3e;--sia:#007963;--navy:#102f3e;--lime:#53d6b0;color-scheme:light}
  [hidden]{display:none!important}
  button,a{-webkit-tap-highlight-color:transparent}
  svg,.orb{flex:none}
  .orb{position:relative;display:grid;place-items:center;border-radius:50%;width:34px;height:34px;background:radial-gradient(circle at 25% 20%,#f8ffe6,#a8ffe3 14%,#53d6b0 36%,#089579 58%,#084c50 72%,#a9ffcb);box-shadow:inset 0 0 5px #fbffbe,0 0 14px #78f7be55}
  .orb svg{color:white;filter:drop-shadow(0px 1px 2px #005e5b);stroke-width:2}
  #launcher{border:1px solid #ffffff50;background:linear-gradient(120deg,var(--navy) 15%,var(--sia) 160%);color:white;box-shadow:0 8px 26px #062d3040,0 2px 6px #042e2f1f;display:flex;align-items:center;gap:10px;font:700 14px DM,system-ui,sans-serif;border-radius:32px;padding:8px 17px 8px 8px;cursor:pointer;transition:transform .2s ease}
  #launcher:focus-visible,a:focus-visible,button:focus-visible{outline:3px solid #15b493;outline-offset:3px}
  @media(hover:hover){#launcher:hover{transform:translateY(-3px)}}
  #peek .wave{display:inline-block;transform-origin:75% 85%}
  @media(prefers-reduced-motion:no-preference){
    #peek .wave{animation:wave .42s ease-in-out 4 alternate}
    #peek:not([hidden]) + #launcher .orb,#launcher:hover .orb{animation:nod .7s ease-in-out 2}
    #launcher .eyes{transform-origin:center;animation:blink 5s infinite}
    @keyframes wave{to{transform:rotate(28deg)}}
    @keyframes nod{50%{transform:translateY(-3px) rotate(-10deg)}}
    @keyframes blink{0%,93%,99%,100%{transform:scaleY(1)}96%{transform:scaleY(.08)}}
  }
  @media(max-width:600px){:host{right:14px;bottom:calc(14px + env(safe-area-inset-bottom))}#launcher{font-size:13px;padding:6px 14px 6px 6px;gap:7px}}
  @media print{:host{display:none!important}}
  #peek{position:absolute;bottom:calc(100% + 14px);right:0;width:min(265px,85vw);border-radius:20px 20px 5px;background:white;box-shadow:0 10px 38px #102f3e26;border:1px solid #daeae6}
  #peek button{cursor:pointer;border:0;background:none;color:var(--navy);font:inherit;text-align:left;padding:17px 38px 17px 18px}
  #peek strong{display:block;font-size:16px;line-height:1.35;margin-bottom:5px}
  #peek #dismiss{position:absolute;top:0;right:0;padding:10px}
  #log .reply{position:relative}
  #log .reply .orb{position:absolute;left:-25px;top:6px;width:18px;height:18px}
  #notice{font:12px/1.4 system-ui;color:#46615e;text-align:center;margin-top:7px}
  #notice svg{width:14px;height:14px;vertical-align:-2px}
  @media(prefers-reduced-motion:no-preference){
    #peek,.arrive{animation:rise .32s ease-out both}
    #status.typing:after{content:'•••';letter-spacing:3px;margin-left:6px;display:inline-block;animation:breathe .65s ease-in-out infinite alternate}
    @keyframes rise{from{opacity:0;transform:translateY(7px)}}
    @keyframes breathe{to{opacity:.35;transform:translateY(-3px)}}
  }
  @media(max-height:480px){#peek{display:none}}
  </style>
  <div id="peek" hidden><button id="hello"><strong><span class="wave" aria-hidden="true">👋</span> <span id="hi"></span></strong><span id="line"></span></button><button id="dismiss" aria-label="Dismiss greeting">${icon('close')}</button></div>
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
  const peek=$('#peek')
  let reminder, stopped=!ai
  try{stopped ||= !!(sessionStorage.getItem(key)||sessionStorage.getItem('sia-muted'))}catch{}
  function hidePeek(){
    clearTimeout(reminder)
    peek.hidden=true
  }
  function schedule(delay=10000){
    hidePeek()
    if(!stopped&&!document.hidden)reminder=setTimeout(greet,delay)
  }
  function greet(){
    if(stopped||document.hidden)return
    if(document.querySelector('dialog[open]')||document.activeElement?.matches('input,textarea,select,[contenteditable]'))return schedule()
    const line='How can I help you?'
    $('#hi').textContent='Hi, I’m '+name+', Siam’s AI assistant.'
    $('#hello').setAttribute('aria-label',$('#hi').textContent+' '+line)
    peek.hidden=false
    const until=Date.now()+10000
    let i=matchMedia('(prefers-reduced-motion: reduce)').matches?line.length:0
    function type(){
      $('#line').textContent=line.slice(0,++i)
      reminder=i<line.length?setTimeout(type,55):setTimeout(()=>schedule(),Math.max(0,until-Date.now()))
    }
    type()
  }
  const dismiss=()=>{
    stopped=true
    hidePeek()
    try{sessionStorage.setItem('sia-muted','1')}catch{}
  }
  $('#dismiss').onclick=dismiss
  $('#hello').onclick=()=>launch.click()
  document.addEventListener('visibilitychange',()=>schedule())
  schedule(0)
  function create(){
    const css=document.createElement('link')
    css.rel='stylesheet'
    css.href='/static/sia.css?v=4'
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
        <div id="bar"><textarea aria-label="Message" placeholder="Ask about your business…" id="question" maxlength="1000" rows="1" required></textarea><button type="submit" id="send" aria-label="Send message">${icon('send')}</button></div>
        <div id="notice">${icon('lock')} ${location.protocol==='https:'?'Encrypted in transit. ':''}By sending, you agree to Cloudflare or Groq processing messages and Siam saving the chat.</div>
      </form>
      <nav aria-label="Contact Siam"><a id="book" target="_blank" rel="noopener noreferrer">${icon('calendar')}Book a meeting</a><a id="whatsapp" target="_blank" rel="noopener noreferrer">${icon('wa')}WhatsApp</a><a id="contact" href="/contact">${icon('mail')}Contact</a></nav>`
    const toggle=document.createElement('button')
    toggle.id='chat-toggle'
    toggle.type='button'
    toggle.setAttribute('aria-label','Minimize chat')
    toggle.innerHTML=orb+icon('close')
    toggle.onclick=()=>dialog.close()
    dialog.append(toggle)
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
      if(!m.sent)article.insertAdjacentHTML('afterbegin',orb)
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
      $('#log').lastElementChild.classList.add('arrive')
      session.history.push(m)
      session.history=session.history.slice(-50)
      persist()
    }
    const askingName=()=>!session.introduced&&!session.token
    function controls(){
      $('#title').textContent=fallback?'Talk to Siam':name
      $('header small').textContent=fallback?'Choose a direct contact option':"Siam’s AI growth assistant"
      $('#reset').hidden=!ai
      $('#reset').disabled=busy
      const choices=prompts()&&!askingName()
      $('#prompts').hidden=fallback||busy||!choices||!lead.hidden||session.submitted
      question.placeholder=({goal:'Tell me what you need…',social:'Facebook Page link or Instagram @handle…',site:'Website or business name…',name:'Type your name…',contact:'Email or WhatsApp with +country code…',more:'Add a detail or choose below…',extra:'What else should Siam know?'})[session.step] || (askingName()?'Type your name...':choices?'Or type your own reply...':'Type a message...')
      question.setAttribute('aria-label',askingName()?'Your name':'Message')
      $('#status').classList.toggle('typing',busy)
      $('#actions').hidden=fallback||session.submitted||!lead.hidden||askingName()||!!session.step&&session.step!=='chat'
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
      const intro=(config.greeting||'Hi, I’m '+name+', Siam’s personal AI assistant.\nAsk me about his services, or tell me what you need and I’ll pass it to him. First, what’s your name?').replace(/What would you like to improve for your business\?$/i,'').trim()||'Hi, I’m '+name+', Siam’s AI assistant.'
      session.welcome=ai?(/your name/i.test(intro)?intro:intro+' What’s your name?'):'Book a meeting, chat on WhatsApp or send a message through the contact form below.'
      display({text:session.welcome})
      if(ai)session.history.forEach(display)
      status('')
      controls()
    }
    async function send(payload){
      if(busy||fallback||session.submitted)return
      busy=true
      session.started=true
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
        fallback=!payload.lead
        status(payload.lead?'I couldn’t confirm your request. You can choose Send to Siam again, or use the direct contact options.':'Chat is temporarily unavailable. You can still book a meeting, message Siam on WhatsApp or use the contact form below.')
      }finally{
        clearTimeout(timer)
        busy=false
        lead.hidden=true
        lead.reset()
        controls()
        bottom()
      }
    }
    const services={
      'Improve my SEO':'SEO helps people find your business when they’re already looking for what you sell.',
      'AI search (AEO / GEO)':'Clear answers and credible mentions help AI search tools understand when to recommend your business.',
      'Local SEO':'An accurate Google Business Profile can turn nearby searches into calls and visits.',
      'Technical SEO':'Fixing slow pages and crawl issues helps customers and search engines reach the right pages.',
      'Meta Ads':'A focused offer and conversion tracking help you see which ads bring customers, not just clicks.',
      'Get more leads':'We can look at where visitors drop off and make it easier for them to enquire.',
      'Website design':'A fast, clear website gives potential customers a place to explore your services and contact you.',
      'Discuss pricing':'Siam can tailor a quote to your goals and the amount of work your site needs.'
    }
    function prompts(){
      const stage=session.step
      const options=stage==='social'?['No account yet','Skip for now']:stage==='site'?['No website yet']:stage==='more'?['Yes','No, send to Siam']:stage==='extra'?['Send to Siam']:stage==='contact'?['Skip for now']:stage==='goal'||!stage&&!session.started&&!session.token?[...Object.keys(services),'Something else']:[]
      $('#prompts').replaceChildren()
      for(const label of options){
        const b=document.createElement('button')
        b.textContent=label
        b.onclick=()=>{
          if(label==='Something else'||question.value.trim()){question.focus();return}
          question.value=label
          compose.requestSubmit()
        }
        $('#prompts').append(b)
      }
      return options.length>0
    }
    function guide(message){
      const stage=session.step
      const reply=(next,text)=>{
        add({sent:true,text:message})
        session.step=next
        busy=true
        status(name+' is typing')
        controls()
        bottom()
        setTimeout(()=>{busy=false;status('');add({text});controls();bottom()},350)
        return true
      }
      if(stage==='goal'||!stage&&!session.started&&!session.token){
        if(!services[message]&&(/\?|^(how|why|can|do|what|when|where|is|are)\b/i.test(message)))return false
        session.interest=message
        if(/^(meta|facebook|instagram|fb)( ads?)?$/i.test(message)){
          return reply('social','Great! To plan ads that reach the right customers, could you share your Facebook business Page link or Instagram business @handle?')
        }
        return reply('site',(services[message]?'Great! '+services[message]:'Thanks for explaining. Seeing your current online presence will help Siam suggest a practical next step.')+' What’s your website or business name?')
      }
      if(stage==='social'){
        if(message.length>200)return reply('social','A public Page link or @handle is enough. Please keep it under 200 characters.')
        const none=/^(no( account| page)?( yet)?|none|not yet)[.! ]*$/i.test(message)
        session.social=/^skip( for now)?$/i.test(message)?'Not shared':none?'No account yet':message
        const context=none?'No problem. Siam can help you set up a business page. ':'Thanks! '
        return reply('site',context+'Do you also have a website? Share its address or choose “No website yet”.')
      }
      if(stage==='site'){
        session.noSite=/^(no|none|no (web)?site( yet)?|not yet|not website yet|n\/a|i (don.t|do not) have (a )?(web)?site( yet)?)[.! ]*$/i.test(message)
        if(!session.noSite&&message.length>200)return reply('site','Please send just the website address or business name.')
        session.website=session.noSite?'':message
        const context=session.noSite?'That’s fine! For SEO, a website or an eligible Google Business Profile is a good starting point. Siam can help you build a site, too. ':'Thanks! '
        return reply(session.visitor?'contact':'name',context+(session.visitor?'Where can Siam follow up? Share an email or WhatsApp number with country code, or skip for now.':'What name should Siam use for your follow-up?'))
      }
      if(stage==='name'){
        if(message.length>80||/[\r\n]/.test(message))return reply('name','A short name is enough. What should Siam call you?')
        session.introduced=true
        session.visitor=message
        return session.interest?reply('contact','What email or WhatsApp number can Siam reach you on? Please include the country code.'):reply('goal','Nice to meet you, '+message+'! What would you like Siam to help you achieve?')
      }
      if(stage==='contact'){
        if(/^skip( for now)?$/i.test(message))return reply('chat','Of course. What else would you like to know?')
        const phone=message.replace(/[\s().-]/g,'').replace(/^00/,'+')
        if(/^\+[1-9]\d{7,14}$/.test(phone))session.whatsapp=phone
        else if(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(message)&&message.length<=254)session.email=message
        else return reply('contact','Please enter a valid email or a WhatsApp number starting with + and your country code.')
        return reply('more','Anything else you’d like Siam to know before I send your details and chat to him?')
      }
      if(stage==='more'||stage==='extra'){
        if(/^(no|nope|no thanks|no, send to siam|send( to siam)?|nothing else|that.s all|done)[.! ]*$/i.test(message)){
          add({sent:true,text:message})
          if(!session.visitor||!session.interest||!session.website&&!session.noSite||!session.email&&!session.whatsapp){
            session.step=!session.visitor?'name':!session.interest?'goal':!session.website&&!session.noSite?'site':'contact'
            add({text:{name:'What name should Siam use?',goal:'What would you like to achieve?',site:'What is your website address? Choose No website yet if needed.',contact:'What email or WhatsApp number can Siam reach you on?'}[session.step]})
            controls();bottom();return true
          }
          const transcript=[{role:'assistant',content:session.welcome||config.greeting},...session.history.map(m=>({role:m.sent?'user':'assistant',content:m.text.slice(0,1800)}))].slice(-50)
          while(new Blob([JSON.stringify(transcript)]).size>45000&&transcript.length>1)transcript.splice(transcript.length>2?1:0,1)
          session.submissionKey ||= Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('')
          persist()
          send({submissionKey:session.submissionKey,lead:{transcript,name:session.visitor,email:session.email||'',whatsapp:session.whatsapp,website:session.website||'',interest:session.interest,extra:session.extra,noSite:!!session.noSite,social:session.social,consent:true}})
          return true
        }
        if(/^(yes|yeah|sure)[.! ]*$/i.test(message))return reply('extra','I’m listening. Tell me about your priorities, deadline or anything else that matters.')
        const extra=[session.extra,message].filter(Boolean).join(' · ')
        if(extra.length>1000)return reply('extra','Your earlier notes are saved. Please shorten that last detail or choose Send to Siam.')
        session.extra=extra
        return reply('extra','Got it. I’ll include that. Add another detail or choose “Send to Siam” when you’re ready.')
      }
      return false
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
      if(askingName()){
        const candidate=message.replace(/^(?:(?:hi|hello|hey)[, ]+)?(?:my name is|i am|i['’]m|this is|আমার নাম)\s+/i,'').trim()
        const greeting=/^(hi|hello|hey|yo|hiya|hello there|hey there|good (morning|evening|afternoon)|হাই|হ্যালো)[.! ]*$/i.test(message)
        const skip=/^(skip|anonymous|prefer not to say|no thanks)$/i.test(message)
        const isName=/^[\p{L}][\p{L}\p{M}.'’ -]{0,49}$/u.test(candidate)&&candidate.split(/\s+/).length<=5&&!/\b(seo|ads|marketing|help|need|want|can|what|how|website|pricing|traffic|leads|business|audit|improve|search|hello|hey|hi|i|my|services|sales|price|cost)\b/i.test(candidate)
        if(greeting||skip||isName){
          if(!greeting){
            session.introduced=true
            session.step='goal'
            session.visitor=skip?'':candidate
          }
          add({sent:true,text:message})
          busy=true
          status(name+' is typing')
          controls()
          bottom()
          setTimeout(()=>{
            busy=false
            status('')
            add({text:greeting?'Hi there! What should I call you? You can also type “skip”.':(skip?'No problem!':'Nice to meet you, '+candidate+'!')+' What would you like to achieve for your business? Choose a service or tell me in your own words.'})
            controls()
            bottom()
          },450)
          return
        }
        session.introduced=true
      }
      if(!guide(message))send({message})
    }
    $('#handover').onclick=()=>{
      session.step=!session.visitor?'name':!session.interest?'goal':!session.website&&!session.noSite?'site':'contact'
      add({text:{name:'Of course! What name should Siam use for your follow-up?',goal:'Of course! What would you like Siam to help you achieve?',site:'What is your website address? Choose No website yet if needed.',contact:'What email or WhatsApp number can Siam reach you on?'}[session.step]})
      controls();question.focus();bottom()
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
    dismiss()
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
