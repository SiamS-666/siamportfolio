// Check the deployment artifact itself. Never connect to production or print secrets during a build.
import {existsSync,readFileSync,readdirSync} from 'node:fs'
import {createRequire} from 'node:module'
import {resolve,relative,isAbsolute} from 'node:path'
const standalone=existsSync('.next/standalone/server.js')
const root=resolve(standalone?'.next/standalone':'.')
const requireHere=createRequire(resolve(root,'package.json'))
const driver=relative(root,requireHere.resolve('mysql2/promise'))
if(driver.startsWith('..')||isAbsolute(driver))throw Error('MySQL driver missing from application package')
const files=['templates','migrations'].flatMap(dir=>readdirSync(dir,{recursive:true,withFileTypes:true})
 .filter(entry=>entry.isFile()).map(entry=>relative('.',resolve(entry.parentPath,entry.name))))
for(const file of ['templates/index.html','templates/siam-samin.webp','migrations/mysql-001.sql',...files]){
 if(!existsSync(resolve(root,file)))throw Error('Missing deployment file '+file)
}
const build=readFileSync('.next/BUILD_ID','utf8').trim()
console.log('Portfolio Studio | mysql2 verified | '+files.length+' site and migration files | '+(standalone?'standalone':'standard')+' | '+build)
