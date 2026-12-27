export default {
 outputFileTracingIncludes:{'/*':['./templates/**/*','./migrations/*.sql']},
 serverExternalPackages:['@electric-sql/pglite','pg','mysql2','sharp','cheerio','@aws-sdk/client-s3'],poweredByHeader:false,
 async headers(){
   return ['/admin/:path*','/api/cms/:path*'].map(source=>({source,headers:[
     {key:'X-Frame-Options',value:'DENY'},
     {key:'X-Content-Type-Options',value:'nosniff'},
     {key:'X-Robots-Tag',value:'noindex, nofollow'},
     {key:'Referrer-Policy',value:'no-referrer'},
     {key:'Content-Security-Policy',value:"frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'"}
   ]}))
 },experimental:{cpus:2}}