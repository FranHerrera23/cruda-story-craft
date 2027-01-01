// Private files stay OUTSIDE this public repository. The existing Fran login keeps storage credentials server-side.
// node scripts/import-research.mjs <private-library-directory> <https-portal-origin> <existing-key-file>
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
const [root,base,keyFile]=process.argv.slice(2)
if(!root||!base||!keyFile)throw Error('Provide library directory, portal origin and existing key file')
const origin=new URL(base).origin
if(new URL(origin).protocol!=='https:'&&!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin))throw Error('HTTPS required')
const login=await fetch(origin+'/portal/fran?login=1&next=research',{method:'POST',headers:{Origin:origin,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({key:readFileSync(keyFile,'utf8').trim()}),redirect:'manual'})
if(login.status!==303)throw Error('Fran login failed: '+login.status)
const cookie=login.headers.getSetCookie().find(v=>v.startsWith('cruda_fran_session='))?.split(';')[0]
if(!cookie)throw Error('No Fran session returned')
async function send(body){const r=await fetch(origin+'/portal/fran/research/import',{method:'POST',headers:{Cookie:cookie,Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)});const d=await r.json();if(!r.ok)throw Error(`Import ${r.status}: ${d.error}${body.name?' ('+body.name+')':''}`);return d}
const {version:previous}=await send({kind:'begin'})
// Only generated evidence URLs are rewritten. Source documents can mention unrelated assets/ paths.
const library=JSON.parse(readFileSync(join(root,'content.json'),'utf8').replace(/\bassets\/(?=[a-f0-9]{10}-)/g,'/portal/fran/research/assets/'))
for(const c of library.collections)for(const d of c.docs)delete d.path
const manifest=JSON.parse(readFileSync(join(root,'build-manifest.json'),'utf8'))
const files=[...new Set(Object.values(manifest.assets).map(p=>decodeURIComponent(p.replace(/^assets\//,''))))]
if(files.some(n=>!/^[a-f0-9]{10}-[^/\\]+\.(jpg|jpeg|png|webp|md|txt|pdf|json|csv)$/i.test(n)))throw Error('Invalid asset name in manifest')
let count=0,cursor=0
async function worker(){while(cursor<files.length){const name=files[cursor++],bytes=readFileSync(join(root,'assets',name)),sha=createHash('sha256').update(bytes).digest('hex'),size=1500000,parts=Math.ceil(bytes.length/size);for(let part=0;part<parts;part++)await send({kind:'asset',name,sha,part,parts,data:bytes.subarray(part*size,(part+1)*size).toString('base64')});count++;if(count%20===0)console.log(`${count}/${files.length} archivos guardados`)}}
await Promise.all(Array.from({length:3},()=>worker()))
const result=await send({kind:'publish',previous,library})
console.log(JSON.stringify({...result,assets:count}))
