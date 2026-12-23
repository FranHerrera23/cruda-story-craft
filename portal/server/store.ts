
/* Decisions and notes, append-only, one Redis list per client: portal:events:<account>.
   Upstash Redis over REST. In Vercel: Storage → Upstash for Redis → connect to this project;
   it sets KV_REST_API_URL and KV_REST_API_TOKEN (UPSTASH_REDIS_REST_* also accepted). */

export type PortalEvent = { id: string; acct: string; itemId: string; who: string; kind: string; text?: string; ref?: string; at: string; version?: number; decision?: string; reviewVersion?: string; fields?: Record<string, string> }

const url = () => process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL
const token = () => process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN
export const storeReady = () => Boolean(url() && token())
const key = (acct: string) => `portal:events:${acct}`

export async function redis(cmd: (string | number)[]) {
  const res = await fetch(url()!, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd),
    cache: 'no-store',
  })
  if (!res.ok) throw new Error(`store ${res.status}`)
  const data = await res.json()
  if (data.error) throw new Error("Comment storage rejected the operation")
  return data as { result: unknown }
}

export async function listEvents(acct: string): Promise<PortalEvent[]> {
  const { result } = await redis(['LRANGE', key(acct), 0, -1])
  return ((result as string[]) ?? []).map((s) => JSON.parse(s) as PortalEvent)
}

export async function addEvent(e: PortalEvent) {
  await redis(['RPUSH', key(e.acct), JSON.stringify(e)])
}

// Compare the last decision and append atomically. A second tab must not replace
// a more recent decision with the text of an older draft.
const saveReview = `
local previous = ''
local last
local lastSales
local personal = ARGV[6] == 'yes'
for _, raw in ipairs(redis.call('LRANGE', KEYS[1], 0, -1)) do
  local event = cjson.decode(raw)
  if event.kind == 'sales' and event.itemId == ARGV[1] then lastSales = event.decision end
  if event.kind == ARGV[5] and event.itemId == ARGV[1] then
    if event.id == ARGV[2] then return raw end
    previous = event.id
    if event.decision == 'known' then personal = true end
    if event.decision == 'reset' and last and last.decision == 'known' then personal = ARGV[6] == 'yes' end
    last = event
  end
end
if previous ~= ARGV[3] then return false end
local nextReview = cjson.decode(ARGV[4])
local action = nextReview.decision
if ARGV[5] == 'handoff' and (lastSales == 'skip' or (action == 'release' and (not last or last.decision ~= 'take')) or (action == 'take' and last and last.decision == 'take')) then return false end
if action == 'personalDraft' or action == 'personalApprove' then
  if not personal then return false end
elseif (action == 'draft' or action == 'approve') and personal then
  return false
end
if last and action ~= 'reset' and ARGV[5] == 'sales' then
  if last.decision == 'skip' or last.decision == 'handle' then return false end
  if (last.decision == 'approve' or last.decision == 'personalApprove') and last.reviewVersion == nextReview.reviewVersion then return false end
end
redis.call('RPUSH', KEYS[1], ARGV[4])
return ARGV[4]
`

export async function saveSalesReview(event: PortalEvent, known: boolean) {
  const { result } = await redis(['EVAL', saveReview, 1, key(event.acct), event.itemId, event.id, event.ref || '', JSON.stringify(event), event.kind, known ? 'yes' : 'no'])
  return typeof result === 'string' ? JSON.parse(result) as PortalEvent : null
}
