import { brotliDecompressSync } from 'node:zlib'
import { redis, storeReady } from '../../../../../../portal/server/store'
import { RESEARCH_HEADERS, RESEARCH_PREFIX } from '../../../../../../portal/server/research'
export const dynamic = 'force-dynamic'
const fail = (status:number) => new Response(null,{status,headers:RESEARCH_HEADERS})
export async function GET(req:Request,{params}:{params:{name:string}}) {
  if (!/^[a-f0-9]{10}-[^/\\\x00-\x1f]{1,220}\.(jpg|jpeg|png|webp|md|txt|pdf|json|csv)$/i.test(params.name)) return fail(404)
  if (!storeReady()) return fail(503)
  try {
    const packet = (await redis(['GET', RESEARCH_PREFIX + 'asset:' + params.name])).result
    if (typeof packet !== 'string') return fail(404)
    const {type,data,chunks} = JSON.parse(packet)
    if(chunks&&(!Array.isArray(chunks)||chunks.length>8||chunks.some(k=>typeof k!=='string'||!k.startsWith(RESEARCH_PREFIX+'asset-part:'))))return fail(503)
    const encoded:string[]=chunks?await Promise.all(chunks.map(async(k:string)=>{
      const r=(await redis(['GET',k])).result
      if(typeof r!=='string')throw Error('Missing asset part')
      return r
    })):[data]
    const parts=encoded.map(s=>new Uint8Array(brotliDecompressSync(Buffer.from(s,'base64'))))
    const stream=new ReadableStream<Uint8Array>({start(controller){
      for(const bytes of parts)for(let i=0;i<bytes.length;i+=1024*1024)controller.enqueue(bytes.subarray(i,i+1024*1024))
      controller.close()
    }})
    const image = ['image/jpeg','image/png','image/webp'].includes(type)
    return new Response(stream, {headers:{...RESEARCH_HEADERS,'Content-Type':type,'Content-Disposition':`${image?'inline':'attachment'}; filename*=UTF-8''${encodeURIComponent(params.name)}`}})
  } catch { return fail(503) }
}
