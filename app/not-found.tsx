import {lostContent,lostCss} from '../lib/not-found'
export const metadata={title:'404 · Page not found | Siam Samin',robots:{index:false}}
export default function NotFound(){
 return <><style>{lostCss}</style><div dangerouslySetInnerHTML={{__html:lostContent}}/></>
}
