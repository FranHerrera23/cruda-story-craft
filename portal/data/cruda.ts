import { brotliDecompressSync } from 'node:zlib'
import { redis, storeReady } from '../server/store'
import { createHash } from 'node:crypto'
async function directory(): Promise<{asOf?: string; people: any[]; totals?: any}> {
  try {
    const packet = process.env.CRUDA_SALES_DIRECTORY || (storeReady() ? (await redis(['GET','portal:directory:cruda:v1'])).result as string : undefined)
    if (!packet) return {people:[]}
    const parsed = JSON.parse(brotliDecompressSync(Buffer.from(packet,'base64')).toString('utf8'))
    if (!parsed.asOf || !Array.isArray(parsed.people) || parsed.people.some((p:any)=>!p.id || !p.name)) throw Error('Invalid directory')
    return parsed
  } catch { console.error('CRUDA directory unavailable'); return {people:[]} }
}
export async function crudaAccount() {
const data = await directory()
if(storeReady() && data.people.length){
  const packet=(await redis(['GET','portal:meetings:cruda:v1'])).result
  if(packet){
    const {meetings}=JSON.parse(brotliDecompressSync(Buffer.from(String(packet),'base64')).toString())
    const latest=new Map<string,any>()
    for(const m of meetings){
      if(m.salesId && m.call==='Realizada' && (!latest.has(m.salesId)||latest.get(m.salesId).date<m.date))latest.set(m.salesId,m)
    }
    for(const person of data.people){
      const m=latest.get(person.id)
      if(!m)continue
      person.meetingId=m.id
      if((person.checkedAt||'').slice(0,10)>=m.date)continue
      Object.assign(person,{reviewMessage:'',message:'',reviewReason:'',crmHold:true,crmStatus:'Llamada realizada',outreachStage:'meeting',nextAction:m.next||'Revisar la reunión antes de definir el próximo paso.',evidence:'Reunión realizada · '+m.date+' · '+m.state,checkedAt:m.date,nextReview:''})
    }
  }
}
return {
  slug:'cruda', name:'CRUDA · Fran', clients:['Fran'], internalSales:true, reviewer:'Fran', reviewHub:true,
  updatedAt:data.asOf ? data.asOf+'T12:00:00Z' : undefined, updatedBy:'CRUDA', salesAsOf:data.asOf,
  objective:'Account-based relationships. One next action per contact.', phase:'Outbound',
  channels:{Sales:{label:'Sales'}}, scope:{lines:[]}, results:[], totals:data.totals,
  items:data.people.map((p:any)=>({...p,channel:'Sales',sales:true,recordType:'Person',kind:'Contact',title:p.name,owner:p.owner||'Fran',status:'Research',version:1,
    reviewVersion:createHash('sha256').update(JSON.stringify([p.id,p.profile,p.connectionState,p.reviewMessage,p.email,p.subject,p.cc,p.bcc,p.attachments])).digest('hex'),
    reviewRank:p.reviewRank ?? (p.nextReview ? 10 : 50),
  })),
}

}
