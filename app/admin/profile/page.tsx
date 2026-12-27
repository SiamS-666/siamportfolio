import {cookies} from 'next/headers'
import {redirect} from 'next/navigation'
import {account} from '../../../lib/auth'
import Profile from './Profile'
export const dynamic='force-dynamic'
export default async function ProfilePage(){
 const current=await account((await cookies()).get('session')?.value)
 if(!current)redirect('/admin')
 return <Profile initial={current}/>
}
