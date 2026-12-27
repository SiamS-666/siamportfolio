'use client'
import {useEffect,useState,useRef} from 'react'
type Status={mode:'setup'|'login'|'locked'|'offline',mfa:boolean}
const arrow=<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M3 12h17m-7-7 7 7-7 7"/></svg>
function Secret({name,title,create=false,tip}:{name:string,title:string,create?:boolean,tip?:string}){
 const [show,set]=useState(false)
 return <div className="field"><label htmlFor={name}>{title}</label>
 <div className="revealPass"><input id={name} name={name} type={show?'text':'password'} autoComplete={name==='key'?'off':create?'new-password':'current-password'} required minLength={create?15:1} spellCheck={false} autoCapitalize="none" aria-describedby={tip?name+'Hint':undefined}/>
 <button type="button" aria-controls={name} aria-label={(show?'Hide ':'Show ')+title.toLowerCase()} onClick={()=>set(!show)}>{show?'Hide':'Show'}</button></div>
 {tip&&<small id={name+'Hint'}>{tip}</small>}</div>
}
function Signal(){
 return <div className="constellation" aria-hidden="true">
 <div className="halo"/>
 <svg viewBox="0 0 520 430" fill="none" stroke="currentColor">
 <g transform="translate(260 215)">
 {[50,94,143,190].map(r=><circle key={r} r={r} strokeOpacity=".23" strokeDasharray={r===143?'3 6':undefined}/>)}
 {Array.from({length:120},(_,n)=><path key={n} d={n%5?'M0 -186v4':'M0 -186v10'} strokeOpacity={n%5?'.28':'.66'} transform={'rotate('+n*3+')'}/>)}
 <g strokeOpacity=".44" strokeDasharray="2 6"><path d="M-235 0H235M0 -211V211"/></g>
 <g className="spin"><path d="M-190 0a190 190 0 0 1 190-190" stroke="#b5fdb7" strokeWidth="1.6"/><circle cy="-190" r="5" fill="#d6f77c"/><circle cx="143" r="3.4" fill="#c6fbdd"/></g>
 <g transform="rotate(-21)"><ellipse rx="250" ry="67" stroke="#85cbbc" strokeOpacity=".7"/><ellipse rx="245" ry="58" strokeOpacity=".2"/><circle cx="217" cy="-33" r="5" fill="#d6f77c"/></g>
 <g transform="rotate(39)"><ellipse rx="204" ry="83" strokeOpacity=".37"/><circle cx="-165" cy="-49" r="4" fill="#e9ffff"/></g>
 <path d="M0 -83Q6 -8 72 0Q6 7 0 83Q-6 7 -72 0Q-6 -8 0 -83" fill="#d8ffb2" stroke="none"/>
 <path d="M-8 0H8M0 -8V8" stroke="#0c3f3b" strokeWidth="2"/>
 </g></svg>
 </div>
}
export default function Access({onLogin}:{onLogin:()=>void}){
 const [status,setStatus]=useState<Status>(),[error,setError]=useState(''),[busy,setBusy]=useState(false),[created,setCreated]=useState(false),[email,setEmail]=useState('')
 const alert=useRef<HTMLParagraphElement>(null)
 const create=status?.mode==='setup'
 useEffect(()=>{const ac=new AbortController()
 fetch('/api/cms/access',{cache:'no-store',signal:ac.signal}).then(async r=>{if(!r.ok)throw Error();setStatus(await r.json())}).catch(()=>{if(!ac.signal.aborted)setError('The studio is unavailable. Please try again.')})
 return ()=>ac.abort()},[])
 useEffect(()=>{if(error)alert.current?.focus()},[error])
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault()
  if(busy)return
  const data=Object.fromEntries(new FormData(e.currentTarget)) as Record<string,string>
  setError('')
  if(data.password.length>200){setError('Your password must be at most 200 characters.');return}
  if(create&&data.password.trim().length<15){setError('Use at least 15 characters, excluding spaces at the ends.');return}
  setBusy(true)
  try{
   const r=await fetch('/api/cms/'+(create?'setup':'login'),{method:'POST',headers:{'Content-Type':'application/json','X-CMS':'1'},body:JSON.stringify(data)})
   if(!r.ok){
    if(r.status===409){const state=await fetch('/api/cms/access',{cache:'no-store'});if(state.ok)setStatus(await state.json())}
    setError(r.status===429?'Too many attempts. Please wait ten minutes before trying again.':r.status===409?'Setup has changed or this email is already in use. Review the form and try again.':create?'Check your setup key, email and password.':'Sign-in failed. Check your email, password and any authenticator code.');return
   }
   if(create){setEmail(data.email.trim());setCreated(true);setStatus({mode:'login',mfa:!!status?.mfa})}
   else onLogin()
  }catch{setError('Unable to connect. Check your connection and try again.')}
  finally{setBusy(false)}
 }
 return <main className="access">
 <div className="scene">
 <a href="/" className="signature"><span>SS</span>Siam Samin<i>.</i></a>
 <Signal/>
 <div className="sceneCopy"><div className="mono"><i/> Private workspace</div><div className="wordmark">Portfolio <em>Studio.</em></div></div>
 </div>
 <div className="accessPanel">
 <a className="returnHome" href="/">{arrow} Back to website</a>
 <div className="entry">
 <div className="mono"><svg width="15" height="15" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8" fill="none" aria-hidden="true"><rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 14v4"/></svg> {create?'First-time setup':'Studio access'}</div>
 <h1>{create?'Create admin':status?.mode==='offline'?'Studio offline':status?.mode==='locked'?'Setup locked':status?'Welcome back':'Connecting…'}<em>.</em></h1>
 {status?.mode==='offline'?<p>The database is unavailable. Check the hosting configuration and reload this page.</p>:status?.mode==='locked'?<p>Configure the private setup key in your hosting dashboard and restart the app.</p>:status&&<>
 <p role="status" className="introText">{create?'Use your private setup key to create the first administrator.':created?'Account created. Sign in with your new password.':'Sign in to manage your website.'}</p>
 <form key={status.mode} method="post" onSubmit={submit}>
 {create&&<Secret name="key" title="Setup key" tip="Use the one-time key from the server setup."/>}
 <div className="field"><label htmlFor="email">Email address</label><input type="email" name="email" id="email" defaultValue={email} placeholder="you@example.com" autoComplete="username" autoCapitalize="none" maxLength={254} required/></div>
 <Secret name="password" title="Password" create={create} tip={create?'Use 15–200 characters. A long passphrase works well.':undefined}/>
 {!create&&status.mfa&&<div className="field"><label htmlFor="code">Authenticator code, if enabled</label><input id="code" name="code" placeholder="6-digit code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code"/></div>}
 <button type="submit" className="advance" disabled={busy}>{busy?'Please wait…':create?'Create admin account':'Sign in'}<span>{arrow}</span></button>
 </form></>}
 {error&&<p className="entryError" ref={alert} tabIndex={-1} role="alert">{error}</p>}
 {!status&&error&&<button type="button" onClick={()=>location.reload()}>Retry</button>}
 </div>
 <div className="baseNote">Siam Samin <span>/</span> Studio</div>
 </div></main>
}
