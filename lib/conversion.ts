import type {CheerioAPI} from 'cheerio'

export function conversion($: CheerioAPI) {
  const old = $('section#talk,section#contact.contact,section#contact.night,section#audit.band')
  const id = old.first().attr('id') || 'talk'
  const audit = $('form#project').length ? 'href="#brief" data-audit' : 'href="/contact?intent=audit#brief"'
  old.remove()
  $('.site-footer').first().before(`
  <section class="ss-next" id="${id}" aria-labelledby="ss-next-title">
    <svg class="ss-lines" aria-hidden="true" viewBox="0 0 1440 300" preserveAspectRatio="none" fill="none" stroke="currentColor">
      ${Array.from({length:14},(_,i)=>`<path d="M0 ${320-i*4} Q530 ${395-i*6} 820 ${220+i*6} T1440 ${30+i*8}"/>`).join('')}
    </svg>
    <div class="ss-inner">
      <div><div class="ss-eyebrow">Growth for ambitious brands</div><h2 id="ss-next-title">Turn search traffic<br><em>into enquiries.</em></h2>
      <p>Share your website and your goals. I’ll show you where to start.</p></div>
      <div class="ss-links">
        <a ${audit}>Request a free audit <b aria-hidden="true">↗</b></a>
        <a class="ss-book" href="https://calendly.com/siamsamin/free-seo-discovery-call" target="_blank" rel="noopener noreferrer">
          <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 2v6m10-6v6M3 11h18"/></svg>
          Schedule a meeting
          <span class="ss-meeting" aria-hidden="true">
    <svg class="ss-receiver" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"><path d="M5.3 2.8h2.3Q9 2.8 9.2 4l.9 3.7q.3 1.1-.6 1.8L8 11q1.6 3.5 5 5l1.6-1.6q.7-.8 1.8-.5l3.6.9q1.2.3 1.2 1.5v2.4q0 2.7-2.6 2.5C10.5 20.5 3.5 13.5 2.8 5.4q-.2-2.6 2.5-2.6Z"/><path class="ss-sound" d="M14 3a8 8 0 0 1 7 7m-7-3a4 4 0 0 1 3 3"/></svg>
    <svg class="ss-camera" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.9"><rect x="2" y="5.5" width="13.5" height="13" rx="3.5"/><path d="M15.5 10 22 6v12l-6.5-4Z"/><circle cx="6.4" cy="10" r="1.15" fill="currentColor" stroke="none"/></svg>
   </span>
        </a>
      </div>
    </div>
  </section>`)
  $('head').append(`<style>
  section.ss-next{position:relative;isolation:isolate;overflow:hidden;background:radial-gradient(ellipse at 85% 140%,#1b5359,transparent 60%),#102f3e;color:white;padding:clamp(48px,6vw,88px) 5%;margin:0;text-align:left}
  .ss-next .ss-lines{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;color:#a2e7ce;opacity:.085;z-index:-1}
  form button.cmsSend{display:inline-flex;align-items:center;justify-content:center;gap:18px;min-height:50px;padding:12px 24px;border:0;border-radius:99px;font:inherit;font-weight:700;font-size:15px;cursor:pointer;grid-column:1/-1;margin-top:12px}
  form button.cmsSend:after{content:"↗";font-size:19px}
  form button.cmsSend:hover{background:#105647}
  form button.cmsSend:disabled{opacity:.65}
  .ss-links a:focus-visible,form .cmsSend:focus-visible{outline:3px solid #59bf99;outline-offset:4px}
  .ss-inner{max-width:1200px;margin:auto;display:flex;align-items:center;justify-content:space-between;gap:32px}
  .ss-next .ss-eyebrow{color:var(--lime,#dcfa79);font:700 11px/1.4 var(--mono,ui-monospace,monospace);letter-spacing:.16em;text-transform:uppercase;display:flex;gap:10px;align-items:center;margin:0 0 18px}
  .ss-next .ss-eyebrow:before{content:"";width:18px;height:1px;background:currentColor;flex:none}
  .ss-next h2{font-size:clamp(36px,4.6vw,68px);line-height:1.04;letter-spacing:-.045em;color:white;margin:0}
  .ss-next h2 em{font-family:Georgia,serif;font-weight:400;color:var(--lime,#dcfa79)}
  .ss-next p{color:#d7e7e7;margin:20px 0 0;line-height:1.6;font-size:16px}
  .ss-links{display:grid;gap:14px;flex:none}
  .ss-links a{display:flex;align-items:center;gap:10px;background:transparent;color:white;position:relative;isolation:isolate;overflow:hidden;border:1px solid #ffffff70;border-radius:99px;padding:10px 12px 10px 21px;font-size:15px;font-weight:700;text-decoration:none;transition:color .3s}
  .ss-links a:first-child{background:var(--lime,#dcfa79);color:#102f3e;border-color:transparent}
  .ss-links b{margin-left:auto;display:grid;place-items:center;width:32px;height:32px;border-radius:50%;font-size:19px;background:var(--lime,#dcfa79);color:#102f3e;transition:transform .35s,background .35s}
  .ss-links a:before{content:"";position:absolute;z-index:-1;background:var(--lime,#dcfa79);bottom:-12%;left:50%;width:145%;aspect-ratio:1;border-radius:50%;transform:translate(-50%,100%) scale(.1);transition:transform .52s cubic-bezier(.2,.75,.2,1)}
  .ss-links a:first-child:before{background:white}
  .ss-links a:is(:hover,:focus-visible):before{transform:translate(-50%,25%) scale(1)}
  .ss-links a:is(:hover,:focus-visible){color:#102f3e}
  .ss-links a:first-child b,.ss-links a:is(:hover,:focus-visible) b{background:#102f3e;color:var(--lime,#dcfa79)}
  .ss-links a:first-child:is(:hover,:focus-visible) b{transform:rotate(45deg)}
  .ss-links .ss-book{transition:color .3s,border-color .3s,transform .3s,box-shadow .3s}
  .ss-links .ss-book:before{transition:transform .52s var(--ease,cubic-bezier(.22,.75,.23,1))}
  .ss-links .ss-book:is(:hover,:focus-visible,:active){color:#102f3e;border-color:var(--lime,#dcfa79)}
  .ss-links .ss-book:is(:hover,:focus-visible){transform:translateY(-2px);box-shadow:0 12px 22px #081e2b32}
  .ss-links .ss-book:active:before{transform:translate(-50%,25%) scale(1)}
  .ss-links .ss-meeting{position:relative;display:grid;place-items:center;margin-left:auto;width:32px;height:32px;flex:0 0 32px;border-radius:50%;background:var(--lime,#dcfa79);transition:background .3s;overflow:hidden}
  .ss-links .ss-meeting svg{position:absolute;color:#102f3e;transition:transform .4s var(--ease,cubic-bezier(.22,.75,.23,1)),opacity .27s}
  .ss-links .ss-meeting .ss-camera{opacity:0;transform:translateY(21px) scale(.65);color:var(--lime,#dcfa79)}
  .ss-links .ss-meeting .ss-sound{animation:ss-meeting-signal 4.5s ease-in-out infinite}
  @keyframes ss-meeting-signal{0%,25%,100%{opacity:1}8%,18%{opacity:.1}13%{opacity:.9}}
  .ss-links .ss-book:is(:hover,:focus-visible,:active) .ss-meeting{background:#102f3e}
  .ss-links .ss-book:is(:hover,:focus-visible,:active) .ss-receiver{transform:translateY(-23px) rotate(-24deg);opacity:0}
  .ss-links .ss-book:is(:hover,:focus-visible,:active) .ss-camera{opacity:1;transform:none}
  .no-motion .ss-links .ss-book,.no-motion .ss-links .ss-book:before,.no-motion .ss-links .ss-meeting,.no-motion .ss-links .ss-meeting svg{transition:none!important}
  .no-motion .ss-links .ss-sound{animation:none}
  .no-motion .ss-links .ss-book:is(:hover,:focus-visible){transform:none}
  @media(max-width:760px){.ss-inner{align-items:stretch;flex-direction:column}.ss-links{max-width:340px}}
  @media(prefers-reduced-motion:reduce){.ss-links a,.ss-links b,.ss-links a:before,.ss-links .ss-meeting,.ss-links .ss-meeting svg{transition:none!important}.ss-links .ss-sound{animation:none}.ss-links .ss-book:is(:hover,:focus-visible){transform:none}}
  form .cmsSend[hidden],#project #submit-brief,#brief .actions:has(#copy){display:none!important}
  form output.ss-received{display:flex;align-items:center;gap:10px;background:#effbf4;color:#106443;border:1px solid #92d5b0;border-radius:12px;padding:14px 16px;font-size:15px;line-height:1.5;grid-column:1/-1}
  form output.ss-received:before{content:"✓";font-size:22px}
  </style>`)
  const forms=$('form#brief,form#project')
  if(!forms.length)return
  $('#brief .actions:has(#copy)').prev('p').remove()
  $('#project .privacy').text('Siam will use your details to respond to your enquiry.')
  forms.append('<input hidden name="trap" tabindex="-1" autocomplete="off"><button type="submit" class="cmsSend">Send to Siam</button><output role="status" tabindex="-1" aria-live="polite"></output>')
  $('body').append(`<script>
  document.querySelectorAll('.cmsSend').forEach(b=>{
    const f=b.form,out=b.nextElementSibling;
    function reset(){if(b.hidden){b.hidden=false;b.disabled=false;out.className='';out.textContent=''}}
    f.addEventListener('input',reset);
    f.addEventListener('reset',reset);
    f.addEventListener('submit',async e=>{
      e.preventDefault();e.stopImmediatePropagation();
      if(b.disabled||!f.reportValidity())return;
      const data=new FormData(f),body=Object.fromEntries([...new Set(data.keys())].map(k=>[k,data.getAll(k).join(', ')]));
      Object.assign(body,{sourcePage:location.pathname});
      if(f.id==='project')body.intent=document.getElementById('audit-note')?.hidden?'project':'audit';
      b.disabled=true;f.inert=true;out.textContent='Sending…';
      try{
        const r=await fetch('/api/cms/inquiry',{method:'POST',headers:{'Content-Type':'application/json','X-CMS':'1'},body:JSON.stringify(body)});
        if(!r.ok||!(await r.json()).received)throw Error();
        f.reset();b.hidden=true;out.className='ss-received';
        out.textContent='Thank you for your message. Siam will reply personally within one business day.';
      }catch{out.textContent='Unable to send. Please try again or email Siam.';b.disabled=false}
      finally{f.inert=false;out.focus()}
    },true)
  })
  </script>`)
}
