import { NextResponse } from 'next/server'
import { viewerForKey } from '../../../../portal/server/keys'
import { accountsFor } from '../../../../portal/server/accounts'
import { addEvent, listEvents, saveSalesReview, storeReady, type PortalEvent } from '../../../../portal/server/store'

export const dynamic = 'force-dynamic'
const NO_STORE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }
const KINDS = new Set(['approve', 'changes', 'sent', 'note', 'undo', 'sales'])
const ID = /^[A-Za-z0-9-]{8,64}$/
const fail = (status: number, error: string) => NextResponse.json({ error }, { status, headers: NO_STORE })

function viewer(req: Request) {
  return viewerForKey(new URL(req.url).searchParams.get('k'))
}

export async function GET(req: Request) {
  const v = viewer(req)
  if (!v) return fail(401, 'Your link has expired.')
  if (!storeReady()) return fail(503, 'Storage is not connected yet.')
  const accts = Object.keys(accountsFor(v))
  const events = (await Promise.all(accts.map(listEvents))).flat()
  return NextResponse.json({ events }, { headers: NO_STORE })
}

export async function POST(req: Request) {
  const v = viewer(req)
  if (!v) return fail(401, 'Your link has expired.')
  if (!storeReady()) return fail(503, 'Storage is not connected yet.')
  let b: any
  try { b = await req.json() } catch { return fail(400, 'Bad request.') }
  const accounts = accountsFor(v) as Record<string, any>
  const acct = String(b?.acct ?? '')
  if (!accounts[acct]) return fail(403, 'Not your space.')
  if (!KINDS.has(b?.kind)) return fail(400, 'Unknown action.')
  if (!ID.test(String(b?.id ?? ''))) return fail(400, 'Bad id.')
  const item = accounts[acct].items.find((i: any) => i.id === b.itemId)
  if (!item) return fail(404, 'This piece no longer exists.')
  if (b.kind === 'sales') {
    if (v.team || v.account !== 'm2d' || v.name !== 'Ryan' || !item.sales || item.recordType !== 'Person')
      return fail(403, 'Only Ryan can decide on a contact.')
    if (b.ref && !ID.test(b.ref)) return fail(400, 'Review unavailable.')
    if (!item.reviewVersion || b.reviewVersion !== item.reviewVersion)
      return fail(409, 'The profile or introduction has changed.')
    if (!['approve', 'draft', 'known', 'skip', 'handle', 'reset', 'personalDraft', 'personalApprove', 'take', 'release'].includes(b.decision))
      return fail(400, 'Choose a review decision.')
    const handoff = b.decision === 'take' || b.decision === 'release'
    if (handoff && (!item.meetingQueue || item.excluded)) return fail(409, 'Meeting handoff unavailable.')
    const personal = b.decision === 'personalDraft' || b.decision === 'personalApprove'
    const usesMessage = personal || b.decision === 'approve' || b.decision === 'draft'
    if (usesMessage && (item.excluded || item.crmHold || item.connectionState !== 'connected' || !item.profile || (!personal && (!item.reviewMessage || item.known))))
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
