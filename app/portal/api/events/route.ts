import { publicFranViewer } from '../../../../portal/server/public-fran'
import { franViewer, sameOrigin } from '../../../../portal/server/fran-auth'
import { NextResponse } from 'next/server'
import { viewerForKey } from '../../../../portal/server/keys'
import { accountsFor } from '../../../../portal/server/accounts'
import { addEvent, listEvents, saveSalesReview, storeReady, type PortalEvent } from '../../../../portal/server/store'

export const dynamic = 'force-dynamic'
const NO_STORE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }
const KINDS = new Set(['approve', 'changes', 'sent', 'note', 'undo', 'sales', 'operation'])
const ID = /^[A-Za-z0-9-]{8,64}$/
const fail = (status: number, error: string) => NextResponse.json({ error }, { status, headers: NO_STORE })

function viewer(req: Request) {
  return viewerForKey(new URL(req.url).searchParams.get('k')) || franViewer(req)
}

export async function GET(req: Request) {
  const v = viewer(req) || publicFranViewer
  if (req.method === 'POST' && !new URL(req.url).searchParams.get('k') && !sameOrigin(req)) return fail(403, 'Origin not allowed.')
  if (!storeReady()) return fail(503, 'Storage is not connected yet.')
  const accts = Object.keys(await accountsFor(v))
  const events = (await Promise.all(accts.map(listEvents))).flat()
  return NextResponse.json({ events }, { headers: NO_STORE })
}

export async function POST(req: Request) {
  const v = viewer(req)
  if (!v) return fail(401, 'Your link has expired.')
  if (req.method === 'POST' && !new URL(req.url).searchParams.get('k') && !sameOrigin(req)) return fail(403, 'Origin not allowed.')
  if (!storeReady()) return fail(503, 'Storage is not connected yet.')
  let b: any
  try { b = await req.json() } catch { return fail(400, 'Bad request.') }
  const accounts = await accountsFor(v) as Record<string, any>
  const acct = String(b?.acct ?? '')
  if (!accounts[acct]) return fail(403, 'Not your space.')
  if (!KINDS.has(b?.kind)) return fail(400, 'Unknown action.')
  if (!ID.test(String(b?.id ?? ''))) return fail(400, 'Bad id.')
  let item = accounts[acct].items.find((i: any) => i.id === b.itemId)
  if (!item) return fail(404, 'This piece no longer exists.')
  if (acct === 'cruda') {
    const latest = (await listEvents(acct)).filter(e=>e.itemId===item.id && e.kind==='operation').at(-1)
    item = {...item,...latest?.fields,crmHold:latest?.fields?.reviewReady === 'yes' ? false : item.crmHold}
  }
  if (b.kind === 'operation') {
    if (acct !== 'cruda' || v.name !== 'Fran') return fail(403,'Not your workflow.')
    if (b.ref && !ID.test(b.ref)) return fail(400,'Invalid revision.')
    const f = b.fields
    if (!f || !['research','invited','sent','replied','meeting','paused','closed'].includes(f.outreachStage) || !['unknown','connected','pending','not_accepted','unresolved'].includes(f.connectionState)) return fail(400,'Invalid status.')
    if (typeof f.nextAction !== 'string' || !f.nextAction.trim() || f.nextAction.length > 1500 || typeof f.evidence !== 'string' || !f.evidence.trim() || f.evidence.length > 2000) return fail(400,'Next action and evidence are required.')
    if (typeof f.nextReview !== 'string' || (f.nextReview && (!/^\d{4}-\d{2}-\d{2}$/.test(f.nextReview) || !Number.isFinite(Date.parse(f.nextReview))))) return fail(400,'Invalid date.')
    if (typeof f.owner !== 'string' || !f.owner.trim() || f.owner.length > 80) return fail(400,'Owner required.')
    const fields = {reviewReady:f.reviewReady === 'yes' ? 'yes' : 'no',outreachStage:f.outreachStage,connectionState:f.connectionState,nextAction:f.nextAction.trim(),nextReview:f.nextReview,owner:f.owner.trim(),evidence:f.evidence.trim(),checkedAt:new Date().toISOString().slice(0,10)}
    const saved = await saveSalesReview({id:b.id,acct,itemId:item.id,who:v.name,kind:'operation',decision:'update',fields,text:`${fields.outreachStage} · ${fields.nextAction} · ${fields.evidence}`,ref:b.ref||undefined,at:new Date().toISOString()},false)
    if (!saved) return fail(409,'A newer update exists. Reload before saving.')
    return NextResponse.json({ok:true,event:saved},{headers:NO_STORE})
  }
  if (b.kind === 'sales') {
    if (!((!v.team && v.account === 'm2d' && v.name === 'Ryan') || (acct === 'cruda' && v.name === 'Fran')) || !item.sales || item.recordType !== 'Person')
      return fail(403, 'Only the account reviewer can decide on a contact.')
    if (b.ref && !ID.test(b.ref)) return fail(400, 'Review unavailable.')
    if (!item.reviewVersion || b.reviewVersion !== item.reviewVersion)
      return fail(409, 'The profile or introduction has changed.')
    if (!['approve', 'draft', 'known', 'skip', 'handle', 'reset', 'personalDraft', 'personalApprove', 'take', 'release'].includes(b.decision))
      return fail(400, 'Choose a review decision.')
    const handoff = b.decision === 'take' || b.decision === 'release'
    if (handoff && (!item.meetingQueue || item.excluded)) return fail(409, 'Meeting handoff unavailable.')
    const personal = b.decision === 'personalDraft' || b.decision === 'personalApprove'
    const usesMessage = personal || b.decision === 'approve' || b.decision === 'draft'
    if (usesMessage && (item.excluded || item.crmHold || (!(acct === 'cruda' && item.messageChannel === 'email' && item.email && item.subject) && (item.connectionState !== 'connected' && !(item.reviewBeforeAcceptance && item.connectionState === 'pending'))) || (!item.profile && item.messageChannel !== 'email') || (!personal && (!item.reviewMessage || item.known))))
      return fail(409, 'This contact is not available for an introduction.')
    if (usesMessage && (typeof b.text !== 'string' || !b.text.trim() || b.text.length > 3000))
      return fail(400, 'A complete message of up to 3,000 characters is required.')
    if (personal && b.text.trim() === item.reviewMessage?.trim())
      return fail(400, 'Write a personal version before saving.')
    const saved = await saveSalesReview({
      id: b.id, acct, itemId: item.id, who: v.name, kind: handoff ? 'handoff' : 'sales',
      decision: b.decision, reviewVersion: item.reviewVersion,
      text: usesMessage ? b.text : undefined, ref: b.ref || undefined,
      at: new Date().toISOString(),
    }, !!item.known)
    if (!saved) return fail(409, 'A newer decision has already been saved.')
    return NextResponse.json({ ok: true, event: saved }, { headers: NO_STORE })
  }
  if (item.status === 'Approved' && b.kind !== 'note')
    return fail(409, 'Ryan already supplied final copy for this version.')
  if (item.channel === 'IG Reels' && item.owner === 'Fran' && b.kind !== 'note')
    return fail(409, 'This video is waiting for a revision.')
  if (item.captionSource && b.kind === 'approve') {
    const history = await listEvents(acct)
    const caption = history.find(e => e.id === item.captionSource && e.itemId === item.historyItemId && e.kind === 'changes' && e.who === 'Ryan')
    if (!caption?.text?.includes('#m2develop')) return fail(409, 'The caption is unavailable.')
  }
  if (item.sales && item.recordType === 'Person' && b.kind !== 'note')
    return fail(400, 'Use the individual contact review in Sales.')
  const text = typeof b.text === 'string' ? b.text.trim().slice(0, 4000) : undefined
  if ((b.kind === 'note' || b.kind === 'changes') && !text) return fail(400, 'Write something first.')
  if (b.kind === 'undo' && !ID.test(String(b.ref ?? ''))) return fail(400, 'Nothing to take back.')
  const e: PortalEvent = { id: b.id, acct, itemId: b.itemId, who: v.name, kind: b.kind, text, ref: b.kind === 'undo' ? b.ref : undefined, at: new Date().toISOString(), version: item.version }
  await addEvent(e)
  return NextResponse.json({ ok: true, event: e }, { headers: NO_STORE })
}
