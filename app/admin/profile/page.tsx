import {initialize} from '../../../lib/bootstrap'
import {cookies} from 'next/headers'
import {redirect} from 'next/navigation'
import {account} from '../../../lib/auth'
import Profile from './Profile'
export const dynamic='force-dynamic'
export default async function ProfilePage(){
 const sid=(await cookies()).get('session')?.value
 if(!sid)redirect('/admin')
 try{await initialize()}catch{redirect('/admin')}
 const current=await account(sid)
 if(!current)redirect('/admin')
 return <Profile initial={current}/>
}
