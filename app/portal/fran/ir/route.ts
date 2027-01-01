import { NextResponse } from 'next/server'
import { validStudioKey, sessionToken, FRAN_COOKIE, sameOrigin } from '../../../../portal/server/fran-auth'
import { checkLink, issueLink } from '../../../../portal/server/fran-link'

export const dynamic='force-dynamic'
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow, noarchive','Referrer-Policy':'no-referrer',
 'Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"}
const deny=()=>new Response(null,{status:403,headers})

export async function PUT(req:Request) {
  if(!sameOrigin(req) || req.headers.get('x-fran-action')!=='issue' || !validStudioKey(await req.text()))return deny()
  return NextResponse.json({link:'/portal/fran/ir#'+await issueLink()},{headers})
}
export async function POST(req:Request) {
  if(!sameOrigin(req)||req.headers.get('x-fran-action')!=='open')return deny()
  const value=await req.text()
  if(!await checkLink(value))return deny()
  const response=new NextResponse(null,{status:204,headers})
  response.cookies.set(FRAN_COOKIE,sessionToken(),{httpOnly:true,path:'/portal',maxAge:604800,secure:new URL(req.url).protocol==='https:',sameSite:'lax'})
  return response
}
// Old personal links now open the portal directly, with no credential exchange.
export async function GET(){
  return new Response(null,{status:303,headers:{...headers,Location:'/portal/fran'}})
}
