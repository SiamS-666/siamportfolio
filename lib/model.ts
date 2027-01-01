import {z} from 'zod'
export const kinds=['pages','sections','projects','categories','media','inquiries','site_settings'] as const
export type Kind=typeof kinds[number]
export const kind=z.enum(kinds)
const str=z.string().max(4000), title=z.string().trim().min(1).max(300), id=z.uuid()
const href=str.refine(s=>!s||/^(https?:\/\/|mailto:|tel:|[#/?]|[.\w-]+(?:\/|$))/i.test(s)&&!/[\u0000-\u001f\\]/.test(s)&&!s.startsWith('//'),'Use a safe URL')
const slug=z.string().max(200).regex(/^(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*)?$/).refine(x=>!(/^(admin|api|preview|media|_next|static)(\/|$)/.test(x)))
export const seo=z.strictObject({title:str,description:str,canonical:z.union([z.literal(''),z.httpUrl()]),image:str,robots:str,schema:z.json(),faq:z.array(z.strictObject({question:title,answer:str})),person:str,answer:str,location:str})
export const emptySEO={title:'',description:'',canonical:'',image:'',robots:'index,follow',schema:null,faq:[],person:'',answer:'',location:''}
const common={title,order:z.number().int().min(-1000000).max(1000000).default(0),archived:z.boolean().default(false)}
const publication={...common,slug,status:z.enum(['DRAFT','PUBLISHED','ARCHIVED']),publishAt:z.union([z.literal(''),z.iso.datetime({offset:true})]),seo}
const color=z.string().regex(/^#[a-fA-F0-9]{6}$/)
const design=z.strictObject({bg:color.optional(),text:color.optional(),align:z.enum(['left','center','right']).optional(),space:z.number().int().min(0).max(180).optional(),columns:z.number().int().min(1).max(4).optional(),hideMobile:z.boolean().optional(),hideDesktop:z.boolean().optional()})
const item=z.strictObject({button:str.optional(),title:str,body:str,url:href,image:str,hidden:z.boolean().optional()})
export const types=['hero','about','experience','projects','services','metrics','testimonials','faq','cta','custom_html','original'] as const
const block=z.strictObject({...common,design:design.optional(),page:id,type:z.enum(types),visual:z.enum(['','table','compare','chart']).optional(),rows:str.optional(),groups:z.record(z.string(),z.array(z.strictObject({slot:z.number().int().min(0),hidden:z.boolean(),fields:z.record(z.string(),str)})).max(100)).default({}),visible:z.boolean(),theme:z.enum(['default','light','dark','accent']),source:str,fields:z.record(z.string(),str),items:z.array(item).max(250),html:z.string().max(100000)})
const link=z.strictObject({label:title,url:href,pageId:id.optional()})

const pageData=z.strictObject({...publication,format:z.enum(["page","post","service","case","blog"]).optional(),author:str.optional(),authorId:id.optional(),trashed:z.boolean().optional(),tags:z.string().max(300).optional(),heroImage:str.optional(),quickAnswer:str.optional(),checklist:str.optional(),topic:z.string().max(60).optional(),noteType:z.string().max(48).optional(),featured:z.boolean().optional(),seedNote:z.string().max(90).optional(),readMinutes:z.number().int().min(0).max(999).optional(),cover:str.optional(),excerpt:str.optional(),keywords:str.optional(),template:str,fields:z.record(z.string(),str),collections:z.partialRecord(z.enum(['reviews','notes','highlights','themes']),z.array(z.array(z.union([str,z.array(str)])))).default({})})
export const schemas={
 pages:pageData.extend({working:z.object({page:pageData,blocks:z.array(block).max(120)}).optional()}),
 sections:block.superRefine((b,c)=>{if(b.type==='original'&&!b.source)c.addIssue({code:'custom',message:'Original block requires source'});if(b.type==='faq'&&b.items.some(i=>!i.title||!i.body))c.addIssue({code:'custom',message:'FAQ requires question and answer'});if(b.type==='custom_html'&&!b.html)c.addIssue({code:'custom',message:'HTML required'})}),
 projects:z.strictObject({...publication,slug:slug.min(1),summary:str,challenge:str,solution:str,outcome:str,tags:z.array(str),gallery:z.array(id),categories:z.array(id),live:href,repo:href,featured:z.boolean()}),
 categories:z.strictObject({...common,slug:slug.min(1)}),
 media:z.strictObject({...common,key:z.string().regex(/^[a-f0-9-]+\.(webp|pdf|mp4)$/),size:z.number().int().positive(),width:z.number().int().positive(),height:z.number().int().positive(),alt:str,x:z.number().min(0).max(1),y:z.number().min(0).max(1),mime:z.enum(['image/webp','application/pdf','video/mp4']),createdAt:str}),
 inquiries:z.strictObject({...common,receivedAt:str.optional(),followUp:str.optional(),stage:z.enum(['New','Contacted','Qualified','Won','Closed']).optional(),notes:str.optional(),email:z.union([z.email(),z.literal('')]),message:str,read:z.boolean(),details:z.record(z.string(),str)}).refine(v=>!!v.email||/^\+[1-9]\d{7,14}$/.test(v.details.whatsapp||''),'Provide an email or WhatsApp number'),
 site_settings:z.strictObject({...common,
 identity:z.strictObject({name:title,jobTitle:title,description:str,image:z.httpUrl(),email:z.email(),country:str,company:str,companyUrl:z.union([z.literal(''),z.httpUrl()]),sameAs:z.array(z.httpUrl()).max(40),knowsAbout:z.array(title).max(60),knowsLanguage:z.array(title).max(30)}).optional(),
 discovery:z.strictObject({
  excluded:z.array(id).max(5000).optional(),schemaOff:z.array(id).max(5000).optional(),
  rules:z.array(z.string().max(200).regex(/^\/[a-zA-Z0-9_-][a-zA-Z0-9._/-]*$/).refine(p=>!/^\/(?:static|media|_next|sitemap\.xml|robots\.txt)(?:\/|$)/.test(p))).max(100).optional()
 }).optional(),
 snippets:z.array(z.strictObject({id,title,replace:z.boolean().optional(),location:z.enum(['Head','Body','Footer']),type:z.enum(['JSON-LD','HTML','CSS','JavaScript']),path:z.string().max(201).regex(/^(?:\/[a-z0-9/-]*)?$/),code:z.string().trim().min(1).max(30000),enabled:z.boolean()}).refine(s=>{
  if(s.replace&&(s.type!=='JSON-LD'||!s.path))return false
  if(s.type!=='JSON-LD')return true
  try{const v=JSON.parse(s.code);return v&&typeof v==='object'}catch{return false}
 })).max(50).optional(),
 authors:z.array(z.strictObject({id,name:title,bio:str,role:str,photo:z.union([id,z.literal('')]),url:z.union([z.literal(''),z.httpUrl()])})).max(200).optional(),
 videos:z.array(z.strictObject({id,title,label:str,video:z.string().regex(/^[a-zA-Z0-9_-]{11}$/),hidden:z.boolean()})).max(200).optional(),appearance:z.strictObject({accent:color.optional(),background:color.optional(),ink:color.optional(),width:z.number().int().min(760).max(1600).optional(),radius:z.number().int().min(0).max(70).optional(),font:z.enum(['system-ui','Georgia','Arial']).optional()}).optional(),domain:z.httpUrl(),maintenance:z.boolean(),logo:str,favicon:str,analytics:z.string().regex(/^(G-[A-Z0-9]+)?$/),nav:z.array(link.extend({children:z.array(link)})),footer:z.array(z.strictObject({label:title,links:z.array(link)})),social:z.array(link)})
}
export function allowed(role:string,k:Kind,d:any,old?:any){
 return role==='ADMIN'||role==='EDITOR'&&['sections','pages','categories','projects','media'].includes(k)&&(!d?.status||d.status==='DRAFT')&&(!old?.status||old.status==='DRAFT')
}
export function publicRecord(d:any){return d.status==='PUBLISHED'&&!d.archived&&(!d.publishAt||Date.parse(d.publishAt)<=Date.now())}
export const portrait='ad3b6762-cc27-4dcd-a803-e80d66b43495'
export const blankItem={title:'',body:'',url:'',image:''}
export function blank(k:Kind,page=''):any{
 const base={title:'',order:0,archived:false},pub={...base,slug:'',status:'DRAFT',publishAt:'',seo:emptySEO}
 if(k==='pages')return {...pub,template:'',fields:{},collections:{}}
 if(k==='sections')return {...base,page,type:'hero',visible:true,theme:'default',source:'',fields:{},items:[blankItem],html:''}
 if(k==='projects')return {...pub,summary:'',challenge:'',solution:'',outcome:'',tags:[],gallery:[],categories:[],live:'',repo:'',featured:false}
 if(k==='site_settings')return {...base,title:'Siam Samin',domain:'https://siamsamin.com',maintenance:false,logo:'',favicon:'',analytics:'',nav:[],footer:[],social:[]}
 return {...base,slug:''}
}

