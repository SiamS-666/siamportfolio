'use client'
import {useState} from 'react'
import type {Account} from '../../../lib/auth'
import './profile.css'
export default function Profile({initial}:{initial:Account}){
 const [user,update]=useState(initial),[notice,say]=useState(''),[busy,wait]=useState(false)
 const [photo,P]=useState(user.photo)
 async function choose(file?:File){
  if(!file)return
  if(file.size>8000000||!['image/jpeg','image/webp','image/png'].includes(file.type))return say('Choose a JPG, PNG or WebP up to 8 MB.')
  wait(true)
  try{
   const image=await createImageBitmap(file)
   const canvas=document.createElement('canvas')
   canvas.width=canvas.height=256
   const side=Math.min(image.width,image.height)
   canvas.getContext('2d')!.drawImage(image,(image.width-side)/2,(image.height-side)/2,side,side,0,0,256,256)
   image.close()
   P(canvas.toDataURL('image/jpeg',.9))
   say('Preview ready. Save your photo to apply it.')
  }catch{say('Could not load this image. Try another file.')}
  finally{wait(false)}
 }
 const date=(d:string|null)=>d?d.slice(0,10):'—'
 async function submit(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault()
  if(busy)return
  const form=event.currentTarget
  const values=Object.fromEntries(new FormData(form))
  if(values.action==='password'&&values.next!==values.confirm){say('The two new passwords must match.');return}
  delete values.confirm
  wait(true);say('')
  try{
   const result=await fetch('/api/cms/profile',{method:'POST',headers:{'Content-Type':'application/json','X-CMS':'1'},body:JSON.stringify(values)})
   if(result.status===401){location.replace('/admin');return}
   if(!result.ok){say(values.action==='photo'?'Unable to save this photo. Try a different image.':result.status===403?'Check the current password and any authenticator code.':result.status===429?'Please try again in ten minutes.':'Check the name or use a different password with 15–200 characters.');return}
   const body=await result.json()
   if(body.signedOut||!body.profile){location.replace('/admin');return}
   update(body.profile)
   say(values.action==='photo'?'Profile photo updated.':values.action==='revoke'?'Other sessions signed out.':'Display name saved.')
  }catch{say('Unable to connect. Reload the page to check your changes.')}
  finally{wait(false)}
 }
 return <main className="member">
 <header><a href="/admin">← Dashboard</a><strong>Siam Samin · Studio</strong></header>
 <h1>My profile<span>.</span></h1>
 <p role="status" aria-live="polite">{notice}</p>
 <div className="profileGrid">
 <div><div className="identity"><b>{photo?<img src={photo} width="68" height="68" style={{borderRadius:'50%'}} alt="Profile preview"/>:(user.name||user.email).slice(0,1).toUpperCase()}</b><small>{user.role}</small>
 <h2>{user.name||'Your account'}</h2><div>{user.email}</div>
 <dl><dt>Created</dt><dd>{date(user.created)}</dd><dt>Last login</dt><dd>{date(user.lastLogin)}</dd><dt>Authenticator</dt><dd>{user.mfa?'Enabled':'Off'}</dd><dt>Active sessions</dt><dd>{user.sessions}</dd></dl>
 <form onSubmit={submit} method="post"><input type="hidden" name="action" value="revoke"/><button disabled={busy}>Sign out other sessions</button></form></div></div>
 <div>
 <form onSubmit={submit} method="post">
 <input type="hidden" name="action" value="photo"/><input type="hidden" name="photo" value={photo}/>
 <label>Profile photo<input type="file" disabled={busy} accept="image/jpeg,image/png,image/webp" onChange={e=>{choose(e.target.files?.[0]);e.target.value=''}}/></label>
 <p>Private to Studio · JPG, PNG or WebP up to 8 MB. Your public author photo stays separate.</p>
 <button disabled={busy||user.photo===photo} className="primary">{photo?'Save photo':'Save removal'}</button>{photo&&<button type="button" disabled={busy} onClick={()=>{P('');say('Save removal to confirm.')}}>Remove photo</button>}
 </form>
 <form onSubmit={submit} method="post"><input type="hidden" name="action" value="name"/>
 <label>Display name<input name="name" autoComplete="name" defaultValue={user.name} required maxLength={80}/></label>
 <p>Visible only in your private account.</p><button disabled={busy}>Save name</button></form>
 <form onSubmit={submit} method="post"><h2>Change password</h2><p>Use 15–200 characters. Saving signs you out on every device.</p>
 <input hidden readOnly autoComplete="username" value={user.email}/><input type="hidden" name="action" value="password"/>
 <label>Current password<input type="password" name="current" autoComplete="current-password" required/></label>
 <label>New password<input type="password" name="next" autoComplete="new-password" required minLength={15}/></label>
 <label>Confirm new password<input type="password" name="confirm" autoComplete="new-password" required minLength={15}/></label>
 {user.mfa&&<label>Authenticator code<input name="code" autoComplete="one-time-code" pattern="[0-9]{6}" inputMode="numeric" required/></label>}
 <button className="primary" disabled={busy}>Update password</button></form>
 </div></div></main>
}
