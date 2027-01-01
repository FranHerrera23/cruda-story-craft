import { franViewer } from '../../../../../portal/server/fran-auth'
import { readLibrary, RESEARCH_HEADERS } from '../../../../../portal/server/research'
export const dynamic = 'force-dynamic'
export async function GET(req: Request) {
  if (!franViewer(req)) return Response.json({error:'Sesión requerida.'}, {status:401, headers:RESEARCH_HEADERS})
  try {
    const library = await readLibrary()
    if (!library) return Response.json({error:'La biblioteca todavía no está disponible.'}, {status:503, headers:RESEARCH_HEADERS})
    if (new URL(req.url).searchParams.get('index') === '1') return Response.json({collections:library.collections.map(c=>({id:c.id, short:c.short, description:c.description, docs:c.docs.map(d=>({id:d.id,title:d.title,description:d.description}))}))}, {headers:RESEARCH_HEADERS})
    return Response.json(library, {headers:RESEARCH_HEADERS})
  } catch { return Response.json({error:'No pudimos cargar la biblioteca. Probá de nuevo.'}, {status:503, headers:RESEARCH_HEADERS}) }
}
