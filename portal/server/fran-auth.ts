import { createHmac, timingSafeEqual } from 'node:crypto'
import type { Viewer } from './keys'
export const FRAN_COOKIE = 'cruda_fran_session'
const equal = (a: string, b: string) => { const x=Buffer.from(a), y=Buffer.from(b); return x.length===y.length && timingSafeEqual(x,y) }
const signingKey = () => process.env.CRUDA_PORTAL_KEY || process.env.PORTAL_TEAM_KEY
export function validStudioKey(key: string) {
  const expected = signingKey() || ''
  return expected.length >= 12 && equal(key, expected)
}
export function sessionToken(expires = Math.floor(Date.now()/1000) + 604800) {
  const signature = createHmac('sha256', signingKey()!).update(`fran:${expires}`).digest('hex')
  return `${expires}.${signature}`
}
export function franViewer(req: Request): Viewer | null {
  if (!signingKey()) return null
  const token = req.headers.get('cookie')?.split(';').map(s=>s.trim()).find(s=>s.startsWith(FRAN_COOKIE+'='))?.slice(FRAN_COOKIE.length+1) || ''
  if (!/^\d{10}\.[a-f0-9]{64}$/.test(token)) return null
  const expires = Number(token.split('.')[0])
  if (expires < Date.now()/1000 || expires > Date.now()/1000 + 604860 || !equal(token, sessionToken(expires))) return null
  return {name:'Fran', account:'cruda', team:false}
}
export function sameOrigin(req: Request) {
  try { const origin=new URL(req.headers.get('origin') || ''); return origin.host === req.headers.get('host') && ['http:','https:'].includes(origin.protocol) } catch { return false }
}
