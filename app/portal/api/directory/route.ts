import { createHash } from 'node:crypto'
import { brotliCompressSync, brotliDecompressSync } from 'node:zlib'
import { franViewer, sameOrigin } from '../../../../portal/server/fran-auth'
import { redis, storeReady } from '../../../../portal/server/store'
export const dynamic = 'force-dynamic'
const KEY = 'portal:directory:cruda:v1'
const headers = {'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'}
const fail = (status:number,error:string)=>Response.json({error},{status,headers})
const revision = (raw:string)=>createHash('sha256').update(raw).digest('hex')
export async function GET(req:Request) {
  if (!franViewer(req)) return fail(401,'Private directory.')
  if (!storeReady()) return fail(503,'Storage unavailable.')
  const raw = String((await redis(['GET',KEY])).result || '')
  const directory = raw ? JSON.parse(brotliDecompressSync(Buffer.from(raw,'base64')).toString()) : {people:[]}
  return Response.json({directory,revision:revision(raw)},{headers})
}
export async function PUT(req:Request) {
  if (!franViewer(req)) return fail(401,'Private directory.')
  if (!sameOrigin(req)) return fail(403,'Origin not allowed.')
  if (!storeReady()) return fail(503,'Storage unavailable.')
  const raw = await req.text()
  if(raw.length>2000000)return fail(413,'Directory too large.')
  let b:any;try{b=JSON.parse(raw)}catch{return fail(400,'Invalid JSON.')}
  const d=b.directory
  if(!d || typeof d.asOf!=='string' || !/^\d{4}-\d{2}-\d{2}$/.test(d.asOf) || !Array.isArray(d.people) || d.people.length>2000 || !d.people.length) return fail(400,'Invalid directory.')
  if(new Set(d.people.map((p:any)=>p.id)).size!==d.people.length || d.people.some((p:any)=>!/^cruda-[a-z0-9-]+$/.test(p.id) || typeof p.name!=='string' || !p.name || ['profile','demo','website'].some(k=>p[k] && !/^https:\/\//.test(p[k]))))return fail(400,'Invalid identity or URL.')
  const old = String((await redis(['GET',KEY])).result || '')
  if (b.revision!==revision(old)) return fail(409,'Directory changed; read latest first.')
  if(old){const previous=JSON.parse(brotliDecompressSync(Buffer.from(old,'base64')).toString());const ids=new Set(d.people.map((p:any)=>p.id));if(previous.people.some((p:any)=>!ids.has(p.id)))return fail(400,'Keep existing records; mark excluded or closed instead of removing them.')}
  const packet=brotliCompressSync(Buffer.from(JSON.stringify(d))).toString('base64')
  const script="local old=redis.call('GET',KEYS[1]) or ''; if old~=ARGV[1] then return 0 end; redis.call('SET',KEYS[1],ARGV[2]); return 1"
  const saved=await redis(['EVAL',script,1,KEY,old,packet])
  if(saved.result!==1)return fail(409,'Directory changed; try again.')
  return Response.json({ok:true,count:d.people.length,revision:revision(packet)},{headers})
}
