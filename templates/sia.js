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
    const bottom=()=>{
      const last=$('#log').lastElementChild
      scroll.scrollTop=scroll.scrollHeight
      if(!busy&&lead.hidden&&last?.classList.contains('reply')){
        const offset=last.getBoundingClientRect().top-scroll.getBoundingClientRect().top
        if(offset<8)scroll.scrollTop+=offset-8
      }
    }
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
    const askingName=()=>!session.introduced&&!session.token&&!session.step
    function controls(){
      $('#title').textContent=fallback?'Talk to Siam':name
      $('header small').textContent=fallback?'Choose a direct contact option':"Siam’s AI growth assistant"
      $('#reset').hidden=!ai
      $('#reset').disabled=busy
      const choices=prompts()&&!askingName()
      $('#prompts').hidden=fallback||busy||!choices||!lead.hidden||session.submitted
      question.placeholder=session.paused?'Ask anything or continue below…':({goal:'Tell me what you need…',social:'Facebook Page link or Instagram @handle…',site:'Website or business name…',name:'Type your name…',contact:'Email, WhatsApp or ask a question…',more:'Add a detail or choose below…',extra:'What else should Siam know?'})[session.step] || (askingName()?'Type your name...':choices?'Or type your own reply...':'Type a message...')
      question.setAttribute('aria-label',askingName()?'Your name':'Message')
      $('#status').classList.toggle('typing',busy)
      $('#actions').hidden=fallback||session.submitted||!lead.hidden||askingName()||!!session.step&&session.step!=='chat'&&!session.paused||session.paused&&!!session.interest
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
      if(payload.message){
        // Supply only minimal guided context. Never send the lead form or its transcript to the model.
        payload.context={step:session.step||'chat',goal:session.interest||(session.menu||session.step==='goal'?'Exploring Siam’s services':''),noSite:!!session.noSite}
        add({sent:true,text:payload.message})
      }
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
        if(payload.message){
          if(data.intent==='goal'&&!session.interest)session.interest=payload.message
          session.menu=data.intent==='services'
          session.paused=true
        }
        status('')
        add({text:data.answer||'Thanks! Your request was sent to Siam.',links:data.links})
      }catch{
        if(payload.lead)status('I couldn’t confirm your request. Choose Send to Siam again or use the direct contact options.')
        else{
          session.paused=true
          session.menu=true
          status('')
          add({text:'I can’t get a personalised answer just now. You can still explore services, request a follow-up, book a meeting or use WhatsApp.',links:[{label:'All services',url:'/services'}]})
        }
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
      'On-page & content SEO':'Clear service pages and useful internal links help the right visitors decide whether to enquire.',
      'Ecommerce SEO':'Improving product and category pages helps shoppers find the right products and compare their options.',
      'Meta Ads':'A focused offer and conversion tracking help you see which ads bring customers, not just clicks.',
      'Get more leads':'We can look at where visitors drop off and make it easier for them to enquire.',
      'Website design':'A fast, clear website gives potential customers a place to explore your services and contact you.',
      'Discuss pricing':'Siam can tailor a quote to your goals and the amount of work your site needs.'
    }
    function prompts(){
      const stage=session.step
      const fields={
        social:['No account yet','Skip for now'],site:['No website yet'],
        contact:['Skip for now'],more:['Yes','No, send to Siam'],extra:['Send to Siam']
      }
      const options=session.menu||stage==='goal'&&!session.paused
        ? [...Object.keys(services),'Something else']
        : session.paused ? ['Explore services'] : fields[stage]||[]
      if(session.paused&&session.interest)options.unshift('Continue follow-up')
      $('#prompts').replaceChildren()
      for(const label of options){
        const b=document.createElement('button')
        b.textContent=label
        b.onclick=()=>{
          if(question.value.trim()){question.focus();return}
          if(label==='Continue follow-up'){followUp();return}
          if(label==='Something else'){
            session.menu=false
            session.paused=true
            add({text:'Tell me what’s happening in your own words. What would you like to change?'})
            controls();bottom();question.focus();return
          }
          question.value=label
          compose.requestSubmit()
        }
        $('#prompts').append(b)
      }
      return options.length>0
    }
    function guide(message){
      const stage=session.step
      const reply=(next,text,links=[],pause=false,menu=false)=>{
        session.menu=menu
        session.paused=pause
        session.introduced=true
        add({sent:true,text:message})
        session.step=next
        busy=true
        status(name+' is typing')
        controls()
        bottom()
        setTimeout(()=>{busy=false;status('');add({text,links});controls();bottom()},300)
        return true
      }
      // Interruptions take precedence over whichever field we last asked for.
      const clean=message.trim().replace(/[.!।,\s]+$/u,'')
      const greeting=/^(?:(?:hi|hey|hello|hiya|good morning|good afternoon|good evening|হাই|হ্যালো)(?:\s+there)?[\s,!.-]*(?:sia|সিয়া|সিয়া)?|sia|সিয়া|সিয়া)[\s,!.-]*$/iu
      const intro=clean.replace(/^(?:hi|hey|hello|হাই|হ্যালো)\b[\s,!.-]*(?:(?:sia|সিয়া|সিয়া)\b[\s,!.-]*)?/iu,'')
      const identity=intro.match(/^(?:i am|i['’]?m|my name is|this is|call me|আমার নাম|আমি)\s+(.+)$/iu)
      const candidate=(identity?.[1]||intro).trim()
      const isName=/^[\p{L}][\p{L}\p{M}.'’ -]{0,49}$/u.test(candidate)&&candidate.split(/\s+/).length<=4
        &&!/(?:^|\s)(?:i|am|you|me|my|we|and|a|an|the|is|do|does|where|who|why|when|which|tell|show|please|can|could|what|how|seo|aeo|geo|ads?|meta|marketing|help|need|want|looking|interested|from|website|pricing|traffic|leads|business|audit|improve|search|services?|sales|price|cost|hello|hey|hi|sia|thanks|thank|no|yes|ok|skip|google|local|more|ranking|rank|design|content|support|কী|কি|চাই|আমার|সেবা|সার্ভিস)(?:\s|$)/iu.test(candidate)
      const service=Object.keys(services).find(k=>k.toLowerCase()===clean.toLowerCase())||
        (/^(meta|facebook|instagram|fb)( ads?)?$/i.test(clean)?'Meta Ads':/^seo$/i.test(clean)?'Improve my SEO':null)
      const catalogue=/^(?:services?|explore services|your services|list services|show (?:me )?(?:your |the )?services|what (?:can|does) (?:you|siam) do|what do you do|what (?:do you|does siam) offer)\??$/i.test(clean)
        ||(/\bservices?\b/i.test(clean)&&/\b(?:what|which|list|offer|provide|available|show|tell)\b/i.test(clean)&&! /\b(?:price|cost|charge|how much|recommend|best|suit|difference|include|need|should|for my|local|technical|seo|ads)\b/i.test(clean))
        ||/(?:কি|কী|কোন|কোনটা).*(?:সেবা|সার্ভিস)|(?:সেবা|সার্ভিস).*(?:দেন|আছে|কি|কী)|ki ki (?:service|seba)/iu.test(clean)
      const questionLike=/[?？]|^(?:how|why|can|could|would|will|should|do|does|did|what|which|who|when|where|is|are|tell|explain|show|give|help|please|pricing|price|cost|examples?|any|recommend|describe|suggest|compare|ki|kivabe|kibhabe|koto|keno|amar|ami|apni|tumi)\b|(?:কি|কী|কেন|কত|কিভাবে|বলুন|কেমন)/iu.test(clean)
      const skip=/^(?:skip(?: for now)?|anonymous|prefer not to say|no thanks|rather not|not now)$/i.test(clean)
      if(greeting.test(clean)){
        if(askingName())return reply('name','Hi! What should I call you? You can also ask me a question or type “skip”.')
        return reply(stage||'chat','Hi'+(session.visitor?', '+session.visitor:'')+'! What would you like to talk about?',[],true,true)
      }
      if(session.visitor&&/^(?:what(?:'s| is) my name|do you (?:know|remember) my name|who am i)\??$/i.test(clean))
        return reply(stage||'chat','You introduced yourself as '+session.visitor+'. Would you like me to call you something else?',[],true)
      if(!service&&catalogue){
        const bangla=/[\u0980-\u09ff]/.test(clean)
        return reply(stage||'goal',bangla?'সিয়াম SEO, লোকাল ও টেকনিক্যাল SEO, কনটেন্ট, ইকমার্স, AI সার্চ (AEO/GEO), Meta Ads ও ওয়েবসাইট ডিজাইন নিয়ে কাজ করেন। আপনার ব্যবসার জন্য কী দরকার?':'Siam helps businesses get found through SEO, local search, content, ecommerce and AI search (AEO/GEO). He also helps with Meta Ads and website design. Which would you like to explore?',
          [{label:'View all services',url:'/services'}],true,true)
      }
      if(!service&&isName&&(identity||!questionLike)&&(identity||askingName()||stage==='name'&&!session.paused)){
        const visitor=candidate.replace(/(^|\s)\p{Ll}/gu,c=>c.toUpperCase())
        session.visitor=visitor
        if(session.interest&&/^((hi|hey|hello)\b|i am |my name is )/i.test(session.interest))delete session.interest
        if(stage==='name'&&session.interest&&(session.website||session.noSite))
          return reply('contact','Thanks, '+visitor+'! Where can Siam follow up? An email or WhatsApp number with country code works.')
        return reply('goal',(/[\u0980-\u09ff]/.test(visitor)?'পরিচিত হয়ে ভালো লাগল, '+visitor+'! কীভাবে সাহায্য করতে পারি?':'Nice to meet you, '+visitor+'! What can I help you with? Pick a service or tell me in your own words.'))
      }
      if(skip&&(askingName()||stage==='name'))return reply('goal','No problem! What can I help you with?')
      if(service){
        session.interest=service
        if(service==='Meta Ads')
          return reply('social','Great! To plan ads that reach the right customers, could you share your Facebook business Page link or Instagram business @handle?')
        if(session.website||session.noSite)return reply(session.email||session.whatsapp?'more':session.visitor?'contact':'name',services[service]+' What would you like to know about it?',[],true)
        return reply('site',services[service]+' What’s your website or business name?')
      }
      if(/^(?:thanks|thank you|thanks sia|thanks a lot|ধন্যবাদ)$/iu.test(clean))return reply(stage||'chat','You’re welcome! I’m here if you have another question.',[],true)
      if(/^(?:stop|cancel|no follow.?up|i (?:don.t|do not) want (?:a )?follow.?up)$/i.test(clean)||skip&&stage==='contact')
        return reply('chat','Of course. You can keep chatting without sharing contact details.',[],true)
      const url=/^(?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?:[/?#][^\s]*)?$/i.test(message)
      if(questionLike&&!url&&!(stage==='contact'&&/^[^\s@]+@[^\s@]+$/.test(message)))return false
      if(session.paused&&!(stage==='contact'&&/^(?:\S+@\S+|[+\d][\d ().-]+)$/.test(message))&&!(stage==='site'&&url))return false
      if(stage==='social'){
        if(!url&&!/^(@[\w.]+|skip( for now)?|no( account| page)?( yet)?|none|not yet)$/i.test(clean))return false
        if(message.length>200)return reply('social','A public Page link or @handle is enough. Please keep it under 200 characters.')
        const none=/^(no( account| page)?( yet)?|none|not yet)[.! ]*$/i.test(message)
        session.social=/^skip( for now)?$/i.test(message)?'Not shared':none?'No account yet':message
        const context=none?'No problem. Siam can help you set up a business page. ':'Thanks! '
        return reply('site',context+'Do you also have a website? Share its address or choose “No website yet”.')
      }
      if(stage==='site'){
        session.noSite=/^(no|none|no (web)?site( yet)?|not yet|not website yet|n\/a|i (don.t|do not) have (a )?(web)?site( yet)?)[.! ]*$/i.test(message)
        if(!session.noSite&&!url&&(!/^[\p{L}\p{M}\d &.'’-]{1,100}$/u.test(message)||message.split(/\s+/).length>6||/^(i|my|we|our|you|need|want|not|please|just|actually|yes|ok|maybe)\b/i.test(clean)))return false
        if(!session.noSite&&message.length>200)return reply('site','Please send just the website address or business name.')
        session.website=session.noSite?'':message
        const context=session.noSite?'That’s fine! For SEO, a website or an eligible Google Business Profile is a good starting point. Siam can help you build a site, too. ':'Thanks! '
        return reply(session.visitor?'contact':'name',context+(session.visitor?'Where can Siam follow up? Share an email or WhatsApp number with country code, or skip for now.':'What name should Siam use for your follow-up?'))
      }
      if(stage==='contact'){
        const phone=message.replace(/[\s().-]/g,'').replace(/^00/,'+')
        if(/^\+[1-9]\d{7,14}$/.test(phone))session.whatsapp=phone
        else if(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(message)&&message.length<=254)session.email=message
        else if(/^(?:\S*@\S*|[+\d][\d ().-]*)$/.test(message))return reply('contact','That looks incomplete. Please check your email or include + and your country code for WhatsApp. You can also skip this step.')
        else return false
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
      if(!guide(message)){
        session.introduced=true
        session.step ||= 'chat'
        send({message})
      }
    }
    function followUp(){
      session.paused=session.menu=false
      session.step=!session.visitor?'name':!session.interest?'goal':session.step==='social'&&!session.social?'social':!session.website&&!session.noSite?'site':!session.email&&!session.whatsapp?'contact':'more'
      add({text:{name:'What name should Siam use?',social:'What’s your Facebook Page or Instagram handle?',goal:'What would you like Siam to help you achieve?',site:'What’s your website or business name?',contact:'Where can Siam follow up? Share an email or WhatsApp number with country code, or skip for now.',more:'Anything else you’d like to add before sending your details to Siam?'}[session.step]})
      controls();question.focus();bottom()
    }
    $('#handover').onclick=followUp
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
