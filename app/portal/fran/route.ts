import { publicFranViewer } from '../../../portal/server/public-fran'
import { workHome, salesHome } from '../../../portal/server/workspace'
import { NextResponse } from 'next/server'
import { validStudioKey, sessionToken, FRAN_COOKIE, sameOrigin } from '../../../portal/server/fran-auth'
import { accountsFor } from '../../../portal/server/accounts'
import { HEADERS } from '../../../portal/server/page'
export const dynamic = 'force-dynamic'
export async function GET(req: Request) {
  const url = new URL(req.url)
  if (url.searchParams.get('login')==='1') {
    const next = url.searchParams.get('next')
    return new Response(null,{status:303,headers:{...HEADERS,Location:next==='research'?'/portal/fran/research':next==='meetings'?'/portal/fran/meetings':'/portal/fran'}})
  }
  const html = url.searchParams.get('view')==='sales' ? salesHome(publicFranViewer.name,await accountsFor(publicFranViewer)) : workHome()
  return new Response(html,{headers:HEADERS})
}
// Legacy machine-only authentication for bulk imports; no portal screen uses it.
export async function POST(req: Request) {
  if (!sameOrigin(req)) return new Response('Forbidden',{status:403,headers:HEADERS})
  const data = await req.formData()
  if (!validStudioKey(String(data.get('key') || ''))) return new Response(null,{status:401,headers:HEADERS})
  const response = new NextResponse(null,{status:303,headers:{Location:new URL(req.url).searchParams.get('next') === 'meetings' ? '/portal/fran/meetings' : new URL(req.url).searchParams.get('next') === 'research' ? '/portal/fran/research' : '/portal/fran'}})
  response.cookies.set(FRAN_COOKIE,sessionToken(),{httpOnly:true,secure:new URL(req.url).protocol==='https:',sameSite:'strict',path:'/portal',maxAge:604800})
  response.headers.set('Cache-Control','private, no-store')
  return response
}
