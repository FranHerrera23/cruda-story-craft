import { publicFranViewer, publicFranHtml } from '../../../portal/server/public-fran'
import { workHome, salesHome } from '../../../portal/server/workspace'
import { NextResponse } from 'next/server'
import { franViewer, validStudioKey, sessionToken, FRAN_COOKIE, sameOrigin } from '../../../portal/server/fran-auth'
import { accountsFor } from '../../../portal/server/accounts'
import { HEADERS, messageHtml } from '../../../portal/server/page'
export const dynamic = 'force-dynamic'
function login(error = false) {
  return new Response(messageHtml('CRUDA · Fran', `${error ? 'La clave no es correcta. ' : ''}Ingresá para editar contenido, ventas y reuniones.</p><form method="post"><label for="key">Clave de CRUDA</label><input style="display:block;padding:12px;margin:12px 0;width:100%" id="key" name="key" type="password" autocomplete="current-password" required maxlength="256"><button class="btn pri" type="submit">Entrar</button></form><p>`), {status:error?401:200,headers:{...HEADERS,'Referrer-Policy':'same-origin'}})
}
export async function GET(req: Request) {
  const session = franViewer(req)
  if (!session && new URL(req.url).searchParams.get('login')==='1') return login()
  const v = session || publicFranViewer
  const html = new URL(req.url).searchParams.get('view')==='sales' ? salesHome(v.name,await accountsFor(v),!session) : workHome()
  return new Response(publicFranHtml(html,!session),{headers:HEADERS})
}
export async function POST(req: Request) {
  if (!sameOrigin(req)) return new Response('Forbidden',{status:403,headers:HEADERS})
  const data = await req.formData()
  if (!validStudioKey(String(data.get('key') || ''))) return login(true)
  const response = new NextResponse(null,{status:303,headers:{Location:new URL(req.url).searchParams.get('next') === 'meetings' ? '/portal/fran/meetings' : new URL(req.url).searchParams.get('next') === 'research' ? '/portal/fran/research' : '/portal/fran'}})
  response.cookies.set(FRAN_COOKIE,sessionToken(),{httpOnly:true,secure:new URL(req.url).protocol==='https:',sameSite:'strict',path:'/portal',maxAge:604800})
  response.headers.set('Cache-Control','private, no-store')
  return response
}
