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
export async function GET(){
  return new Response(`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>CRUDA · Fran</title><style>body{font:18px/1.5 Arial,sans-serif;margin:9vw}b{letter-spacing:-1px}</style>
  <b>CRUDA / FRAN</b><p id="msg">Abriendo tu portal…</p>
  <script>
  (async()=>{
    const key=location.hash.slice(1)
    history.replaceState(null,'',location.pathname)
    const msg=document.getElementById('msg')
    if(!key){msg.textContent='Abrí el enlace completo de tu portal.';return}
    try{
      const reply=await fetch(location.pathname,{method:'POST',headers:{'X-Fran-Action':'open'},body:key,redirect:'error'})
      if(reply.status===204)location.replace('/portal/fran')
      else msg.textContent='Este enlace ya no está disponible. Usá el último enlace de tu portal.'
    }catch{msg.textContent='No pudimos conectar. Volvé a abrir el enlace.'}
  })()
  </script></html>`,{headers:{...headers,'Content-Type':'text/html; charset=utf-8'}})
}
