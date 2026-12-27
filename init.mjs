import {readFileSync, writeFileSync} from 'node:fs'
import {randomBytes,createHash} from 'node:crypto'
const secret=()=>randomBytes(32).toString('hex')
const key=randomBytes(32).toString('base64url')
const digest=createHash('sha256').update(key).digest('hex')
if(process.argv.includes('--key-only')){
 console.log('Private setup key for the browser\n'+key+'\n\nSet this variable on the server and restart the app\nSETUP_KEY_HASH='+digest)
 process.exit(0)
}
const data=readFileSync(new URL('./.env.example', import.meta.url),'utf8')
 .replace('POSTGRES_PASSWORD=', 'POSTGRES_PASSWORD='+secret())
 .replace('PREVIEW_SECRET=', 'PREVIEW_SECRET='+secret())
 .replace('SETUP_KEY_HASH=', 'SETUP_KEY_HASH='+digest)
try{
 writeFileSync(new URL('./.env',import.meta.url),data,{flag:'wx',mode:0o600})
 console.log('Created .env for Docker. Save this private first-run key in your password manager.\n'+key+'\nOpen /admin after starting the app. Never share the key.')
}catch(e){
 if(e.code!=='EEXIST')throw e
 console.error('Existing .env preserved. See START-HERE.md to provision a key manually.')
 process.exitCode=1
}
