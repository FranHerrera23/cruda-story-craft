import { randomBytes } from 'node:crypto'
import { researchHome, RESEARCH_HEADERS } from '../../../../portal/server/research'
export const dynamic = 'force-dynamic'
export async function GET(req: Request) {
  const nonce=randomBytes(18).toString('base64')
  return new Response(researchHome(nonce), {headers:{...RESEARCH_HEADERS, 'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':`default-src 'self'; script-src 'nonce-${nonce}'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'; form-action 'self'`}})
}
