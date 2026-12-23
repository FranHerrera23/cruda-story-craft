import { createHash } from 'node:crypto'
import { brotliCompressSync, brotliDecompressSync } from 'node:zlib'
import { franViewer, sameOrigin } from '../../../../portal/server/fran-auth'
import { redis, storeReady } from '../../../../portal/server/store'

export const dynamic = 'force-dynamic'
const key = 'portal:meetings:cruda:v1'
const headers = {'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow, noarchive'}
const reply = (data:object,status=200)=>Response.json(data,{status,headers})
const revision = (raw:string)=>createHash('sha256').update(raw).digest('hex')
const fields = {
  meetings: {id:96, date:10, who:140, project:160, title:220, call:30, state:30, source:500, url:900, phone:300, use:40, summary:8000, moments:8000, next:500},
  pieces: {id:96, title:220, format:30, stage:30, angle:1800, outline:8000, next:500, url:900}
}
const extra = {body:65000, family:180, when:20, language:10, media:16000, credit:320}
const fieldsToReview=['title','format','body','outline','media','angle','credit','family','language','meetingIds']
function validate(book:any,old:any) {
  for (const type of ['meetings','pieces']) {
    const rows = book[type], schema = fields[type]
    if(!Array.isArray(rows) || rows.length>3000)return false
    for (const row of rows) {
      if(!row || Object.keys(row).some(k=>!Object.hasOwn(schema,k) && !(type==='meetings'&&k==='salesId'&&typeof row[k]==='string'&&/^cruda-[a-zA-Z0-9_-]{1,120}$/.test(row[k])) && !(type==='pieces' && (Object.hasOwn(extra,k)||['meetingIds','log','version','updated'].includes(k)))))return false
      if(type==='pieces'){
        if(Object.keys(extra).some(k=>k in row && (typeof row[k]!=='string'||row[k].length>extra[k])))return false
        if(row.when && !/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(row.when))return false
        if(row.media && row.media.split('\n').some(x=>!/^([a-f0-9]{64}|https:\/\/[^\s]+)$/.test(x)))return false
      }
      if(Object.keys(schema).some(k=>typeof row[k]!=='string'||row[k].length>schema[k]))return false
      if(!/^[a-zA-Z0-9_-]{1,96}$/.test(row.id)||!row.title.trim())return false
      if(row.url && (!/^https:\/\/[^\s\\]+$/i.test(row.url)||!URL.canParse(row.url)||new URL(row.url).username||new URL(row.url).password))return false
    }
    const ids=new Set(rows.map(r=>r.id))
    if(ids.size!==rows.length||old[type].some(r=>!ids.has(r.id)))return false
  }
  const ids = new Set(), fireflies = new Set()
  for (const m of book.meetings) {
    if(!m.who.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(m.date) || new Date(m.date).toISOString().slice(0,10)!==m.date)return false
    if(!['Agendada','Realizada','Cancelada'].includes(m.call) || !['TBD','Por revisar','Documentada','Archivada'].includes(m.state))return false
    if(m.state==='Documentada' && (!m.source.trim() || !m.summary.trim()))return false
    if(!['Privada','Solo anónimo','Uso acordado'].includes(m.use))return false
    const ff=m.url.match(/^https:\/\/app\.fireflies\.ai\/view\/([^?#/]+)/i)?.[1]?.toUpperCase()
    if(ff && fireflies.has(ff))return false
    if(ff)fireflies.add(ff)
    ids.add(m.id)
  }
  return book.pieces.every(p=>['YouTube','Reel','Short','LinkedIn','X','Ensayo','Artículo','Post IG','Carrusel','Otra'].includes(p.format)
    && ['Idea','En desarrollo','Para grabar','Grabada','En revisión','Cambios pedidos','Aprobada','Programada','Publicada','Archivada'].includes(p.stage)
    && Array.isArray(p.meetingIds) && p.meetingIds.length===new Set(p.meetingIds).size && p.meetingIds.every(id=>ids.has(id)))
}
function recordChanges(book:any,previous:any,comment:any){
  const index=new Map<string,any>(previous.pieces.map(o=>[o.id,o]))
  if(comment && (typeof comment.text!=='string'||!comment.text.trim()||comment.text.length>4000||!index.has(comment.id)))throw Error()
  const now=new Date().toISOString()
  for(const row of book.pieces){
    const prev=index.get(row.id)
    const text=comment?.id===row.id?comment.text.trim():''
    const changed=prev && fieldsToReview.some(k=>JSON.stringify(prev[k]??'')!==JSON.stringify(row[k]??''))
    const transition=prev?.stage!==row.stage
    const revised=changed||transition||text||['url','when','next'].some(k=>prev?.[k]!==row[k])
    for(const key of ['log','version','updated']){
      delete row[key]
      if(prev?.[key]!==undefined)row[key]=prev[key]
    }
    if(!revised)continue
    if(transition && row.stage==='Cambios pedidos'&&!text)throw Error()
    if(row.stage==='Programada'&&!row.when)throw Error()
    if(row.stage==='Aprobada' && !['En revisión','Aprobada','Programada'].includes(prev?.stage)) throw Error()
    if(transition && row.stage==='Programada'&&prev?.stage!=='Aprobada')throw Error()
    if(changed && ['Aprobada','Programada','Publicada'].includes(row.stage))throw Error()
    const version=(prev?.version||1)+(changed?1:0)
    row.version=version
    row.updated=now
    const label=transition?row.stage:changed?'Nueva versión':text?'Comentario':'Actualización'
    const entry={label,version,at:now,text,from:prev?.stage||'',...(changed?{prior:{title:prev.title,body:prev.body||'',outline:prev.outline,media:prev.media||''}}:{})}
    row.log=[...(prev?.log||[]),entry]
  }
}
async function read() {
  const raw=String((await redis(['GET',key])).result || '')
  const book=raw?JSON.parse(brotliDecompressSync(Buffer.from(raw,'base64')).toString()):{meetings:[],pieces:[]}
  return {raw,book,revision:revision(raw)}
}
export async function GET(req:Request) {
  if(!franViewer(req))return reply({error:'Sesión requerida.'},401)
  if(!storeReady())return reply({error:'Sin conexión.'},503)
  const {book,revision}=await read()
  return reply({book,revision})
}
export async function PUT(req:Request) {
  if(!franViewer(req))return reply({error:'Sesión requerida.'},401)
  if(!sameOrigin(req))return reply({error:'Origen inválido.'},403)
  if(!storeReady())return reply({error:'Sin conexión.'},503)
  const text=await req.text()
  if(text.length>2500000)return reply({error:'El cuaderno superó su capacidad.'},413)
  const current=await read()
  const conflict=()=>reply({error:'Hay cambios en otra ventana. Copiá tus notas y recargá antes de guardar.'},409)
  let book
  try {
    const body=JSON.parse(text)
    if(body.revision!==current.revision)return conflict()
    book={meetings:body.book.meetings,pieces:body.book.pieces}
    if(!validate(book,current.book))throw Error()
    recordChanges(book,current.book,body.comment)
  } catch {return reply({error:'Revisá los campos, las fuentes duplicadas y los enlaces HTTPS.'},400)}
  if(JSON.stringify(book).length>2380000)return reply({error:'El cuaderno está lleno.'},413)
  const packet=brotliCompressSync(Buffer.from(JSON.stringify(book)),{params:{1:4}}).toString('base64')
  const script="local old=redis.call('GET',KEYS[1]) or ''; if old~=ARGV[1] then return 0 end; redis.call('SET',KEYS[1],ARGV[2]); return 1"
  const saved=await redis(['EVAL',script,1,key,current.raw,packet])
  if(saved.result!==1)return conflict()
  return reply({revision:revision(packet),book})
}
