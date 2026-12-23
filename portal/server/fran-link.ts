import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { redis, storeReady } from './store'

const key = 'portal:fran:link:v1'
const digest = (value:string)=>createHash('sha256').update(value).digest('hex')

// A single revocable capability scoped to Fran’s workspace.
export async function issueLink() {
  const value=randomBytes(24).toString('base64url')
  if ((await redis(['SET',key,digest(value)])).result!=='OK') throw Error('Link unavailable')
  return value
}
export async function checkLink(value:string) {
  if (!/^[a-zA-Z0-9_-]{32}$/.test(value) || !storeReady()) return false
  const expected=String((await redis(['GET',key])).result||'')
  return expected.length===64 && timingSafeEqual(Buffer.from(expected,'hex'),Buffer.from(digest(value),'hex'))
}
