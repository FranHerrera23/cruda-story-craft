import { brotliDecompressSync } from 'node:zlib'
import { franViewer } from '../../../../../../portal/server/fran-auth'
import { redis, storeReady } from '../../../../../../portal/server/store'
import { RESEARCH_HEADERS, RESEARCH_PREFIX } from '../../../../../../portal/server/research'
export const dynamic = 'force-dynamic'
const fail = (status:number) => new Response(null,{status,headers:RESEARCH_HEADERS})
export async function GET(req:Request,{params}:{params:{name:string}}) {
  if (!franViewer(req)) return fail(401)
  if (!/^[a-f0-9]{10}-[^/\\\x00-\x1f]{1,220}\.(jpg|jpeg|png|webp|md|txt|pdf|json|csv)$/i.test(params.name)) return fail(404)
  if (!storeReady()) return fail(503)
  try {
    const packet = (await redis(['GET', RESEARCH_PREFIX + 'asset:' + params.name])).result
    if (typeof packet !== 'string') return fail(404)
    const {type,data} = JSON.parse(packet)
    const image = ['image/jpeg','image/png','image/webp'].includes(type)
    return new Response(new Uint8Array(brotliDecompressSync(Buffer.from(data,'base64'))), {headers:{...RESEARCH_HEADERS,'Content-Type':type,'Content-Disposition':`${image?'inline':'attachment'}; filename*=UTF-8''${encodeURIComponent(params.name)}`}})
  } catch { return fail(503) }
}
