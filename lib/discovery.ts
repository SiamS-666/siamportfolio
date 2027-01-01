import {preferred} from './site-seo'
import {publicRecord} from './model'

export type Discovery = {excluded?:string[], rules?:string[], schemaOff?:string[]}
export function robots(base:string,options:Discovery={},live=true){
 if(!live)return 'User-agent: *\nDisallow: /\n'
 const paths=new Set(['/admin','/api/','/preview',...options.rules||[]])
 return ['User-agent: *','Allow: /',...Array.from(paths,p=>'Disallow: '+p),'','Sitemap: '+base+'/sitemap.xml',''].join('\n')
}
export function eligibility(base:string,r:any,options:Discovery={}){
 const d=r.data
 if(!publicRecord(d)||d.trashed)return 'Not published'
 if(/\b(noindex|none)\b/i.test(d.seo.robots))return 'Noindex'
 if(preferred(base,d)!==base+'/'+d.slug)return 'Alternate canonical'
 if(options.rules?.some(p=>('/'+d.slug).startsWith(p)))return 'Blocked by robots'
 return options.excluded?.includes(r.id)?'Excluded':'Included'
}
