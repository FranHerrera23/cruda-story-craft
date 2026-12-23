import { navigation } from '../../../../portal/server/workspace'
import { franViewer } from '../../../../portal/server/fran-auth'
import { HEADERS } from '../../../../portal/server/page'
import { MEETINGS_CSS, MEETINGS_JS } from '../../../../portal/meetings.generated'
export const dynamic = 'force-dynamic'
export async function GET(req: Request) {
  if (!franViewer(req)) return new Response(null,{status:303,headers:{...HEADERS,Location:'/portal/fran?next=meetings'}})
  return new Response(`<!doctype html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>MEETINGS · CRUDA / Fran</title><link rel="icon" href="/icon.svg"><style>${MEETINGS_CSS}</style></head>
<body class="cr-meet">${navigation("meetings")}
<main id="root"><p>Cargando reuniones…</p></main><dialog></dialog><div role="status" id="notice"></div>
<script>${MEETINGS_JS}</script></body></html>`,{headers:{...HEADERS,'Content-Security-Policy':"default-src 'none'; connect-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"}})
}
