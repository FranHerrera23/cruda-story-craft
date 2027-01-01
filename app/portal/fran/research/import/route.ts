import { createHash } from 'node:crypto'
import { brotliCompressSync, constants } from 'node:zlib'
import { franViewer, sameOrigin } from '../../../../../portal/server/fran-auth'
import { redis, storeReady } from '../../../../../portal/server/store'
import { RESEARCH_HEADERS, RESEARCH_PREFIX as prefix } from '../../../../../portal/server/research'
export const dynamic='force-dynamic'
const reply=(data:object,status=200)=>Response.json(data,{status,headers:RESEARCH_HEADERS})
const pack=(b:Buffer)=>brotliCompressSync(b,{params:{[constants.BROTLI_PARAM_QUALITY]:4}}).toString('base64')
const nameOK=(s:unknown)=>typeof s==='string'&&/^[a-f0-9]{10}-[^/\\\x00-\x1f]{1,220}\.(jpg|jpeg|png|webp|md|txt|pdf|json|csv)$/i.test(s)
const mime:Record<string,string>={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',md:'text/markdown; charset=utf-8',txt:'text/plain; charset=utf-8',pdf:'application/pdf',json:'application/json',csv:'text/csv; charset=utf-8'}
export async function POST(req:Request) {
  if(!franViewer(req))return reply({error:'Sesión requerida.'},401)
  if(!sameOrigin(req))return reply({error:'Origen inválido.'},403)
  if(!storeReady())return reply({error:'Sin conexión.'},503)
  if(Number(req.headers.get('content-length'))>3800000)return reply({error:'Archivo demasiado grande.'},413)
  const text=await req.text()
  if(text.length>3800000)return reply({error:'Archivo demasiado grande.'},413)
  try {
    const b=JSON.parse(text)
    if(b.kind==='begin')return reply({version:(await redis(['GET',prefix+'active'])).result||null})
    if(b.kind==='asset'){
      if(!nameOK(b.name)||!Number.isInteger(b.part)||!Number.isInteger(b.parts)||b.parts<1||b.parts>8||b.part<0||b.part>=b.parts||typeof b.data!=='string'||b.data.length>3000000||(b.data.length%4!==0||!/^[A-Za-z0-9+/]*={0,2}$/.test(b.data))||!/^[a-f0-9]{64}$/.test(b.sha))return reply({error:'Archivo inválido.'},400)
      const pending=prefix+'upload:'+b.sha+':'+b.parts+':'
      await redis(['SET',pending+b.part,b.data,'EX',3600])
      if(b.part<b.parts-1)return reply({stored:true})
      const chunks=await Promise.all(Array.from({length:b.parts},(_,i)=>redis(['GET',pending+i]).then(r=>r.result)))
      if(chunks.some(c=>typeof c!=='string'))return reply({error:'Faltan partes del archivo.'},409)
      const bytes=Buffer.concat(chunks.map(c=>Buffer.from(String(c),'base64')))
      if(bytes.length>16000000||createHash('sha256').update(bytes).digest('hex')!==b.sha)return reply({error:'Archivo incompleto.'},400)
      const type=mime[b.name.split('.').at(-1).toLowerCase()]
      const key=prefix+'asset:'+b.name,old=(await redis(['GET',key])).result
      // Large originals use independent small values; the asset pointer is published last.
      const packed=pack(bytes)
      const partKeys=packed.length>3000000?Array.from({length:b.parts},(_,i)=>prefix+'asset-part:'+b.sha+':'+i):null
      const packet=JSON.stringify(partKeys?{type,chunks:partKeys,sha:b.sha}:{type,data:packed})
      if(old&&old!==packet){
        const previous=JSON.parse(String(old))
        if(previous.sha===b.sha)return reply({stored:true,complete:true})
        if(previous.data&&previous.type===type&&previous.data===packed)return reply({stored:true,complete:true})
        return reply({error:'El nombre ya identifica otro archivo.'},409)
      }
      if(!old){
        if(partKeys)for(let i=0;i<partKeys.length;i++)await redis(['SET',partKeys[i],pack(Buffer.from(String(chunks[i]),'base64')),'NX'])
        await redis(['SET',key,packet,'NX'])
      }
      return reply({stored:true,complete:true})
    }
    if(b.kind==='publish'){
      const data=b.library
      if(!data||!Array.isArray(data.collections)||data.collections.length>100||!data.collections.length)return reply({error:'Biblioteca inválida.'},400)
      const ids=new Set<string>()
      for(const c of data.collections){
        if(typeof c.id!=='string'||!/^[a-z0-9-]{1,80}$/.test(c.id)||ids.has(c.id)||!Array.isArray(c.docs)||c.docs.length>100||!Array.isArray(c.points)||c.points.some(p=>typeof p!=='string')||['title','short','description','thesis','question','status','date','category'].some(k=>typeof c[k]!=='string'))return reply({error:'Colección inválida.'},400)
        ids.add(c.id)
        for(const d of c.docs){if(typeof d.id!=='string'||!/^[a-z0-9-]{1,80}$/.test(d.id)||ids.has(d.id)||['title','description','html','search','original'].some(k=>typeof d[k]!=='string')||d.html.length>400000||!['chapter','source','reference'].includes(d.kind))return reply({error:'Documento inválido.'},400);ids.add(d.id)}
      }
      const raw=JSON.stringify(data)
      const names=[...new Set([...raw.matchAll(/\/portal\/fran\/research\/assets\/([^"<>\\]+)/g)].map(m=>decodeURIComponent(m[1].split(/[?#]/)[0])))]
      if(names.some(name=>!nameOK(name)) || (names.length && (await redis(['EXISTS',...names.map(name=>prefix+'asset:'+name)])).result!==names.length))return reply({error:'Falta un archivo de la biblioteca.'},400)
      const version=createHash('sha256').update(raw).digest('hex')
      await redis(['SET',prefix+'version:'+version,pack(Buffer.from(raw)),'NX'])
      const saved=await redis(['EVAL',"local old=redis.call('GET',KEYS[1]) or ''; if old~=ARGV[1] then return 0 end; redis.call('SET',KEYS[1],ARGV[2]); return 1",1,prefix+'active',typeof b.previous==='string'?b.previous:'',version])
      return saved.result===1?reply({version,collections:data.collections.length,documents:data.collections.reduce((n,c)=>n+c.docs.length,0)}):reply({error:'La biblioteca cambió en otra sesión.'},409)
    }
    return reply({error:'Operación inválida.'},400)
  }catch{return reply({error:'No se pudo guardar. La biblioteca anterior sigue disponible.'},500)}
}
