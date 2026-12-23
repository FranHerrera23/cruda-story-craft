import { createHash } from 'node:crypto'
import { franViewer, sameOrigin } from '../../../../portal/server/fran-auth'
import { redis, storeReady } from '../../../../portal/server/store'
export const dynamic='force-dynamic'
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'}
const fail=(status:number)=>new Response(null,{status,headers})
const prefix='portal:cruda:media:v1:'
export async function GET(req:Request){
  if(!franViewer(req))return fail(401)
  const id=new URL(req.url).searchParams.get('id')||''
  if(!/^[a-f0-9]{64}$/.test(id)||!storeReady())return fail(404)
  const packet=(await redis(['GET',prefix+id])).result
  if(!packet)return fail(404)
  const [type,data]=String(packet).split(',')
  return new Response(new Uint8Array(Buffer.from(data,'base64')),{headers:{...headers,'Content-Type':type}})
}
export async function POST(req:Request){
  if(!franViewer(req)||!sameOrigin(req))return fail(403)
  if(!storeReady())return fail(503)
  if(Number(req.headers.get('content-length'))>3000000)return fail(413)
  const data=Buffer.from(await req.arrayBuffer())
  if(data.length>3000000)return fail(413)
  const sig=data.subarray(0,8).toString('hex')
  const type=sig==='89504e470d0a1a0a'?'image/png':sig.startsWith('ffd8ff')?'image/jpeg':data.toString('ascii',0,4)==='RIFF'&&data.toString('ascii',8,12)==='WEBP'?'image/webp':''
  if(!type)return fail(415)
  const id=createHash('sha256').update(data).digest('hex')
  await redis(['SET',prefix+id,type+','+data.toString('base64'),'NX'])
  return Response.json({id},{headers})
}
