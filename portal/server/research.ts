import { brotliDecompressSync } from 'node:zlib'
import { redis, storeReady } from './store'
import { navigation } from './workspace'
import { RESEARCH_CSS, RESEARCH_JS } from '../research.generated'

export const RESEARCH_PREFIX = 'portal:cruda:research:v1:'
export const RESEARCH_HEADERS = {
  'Cache-Control':'private, no-store',
  'X-Robots-Tag':'noindex, nofollow, noarchive',
  'X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer',
  'Cross-Origin-Resource-Policy':'same-origin',
}
export async function readLibrary() {
  if (!storeReady()) throw Error('Library unavailable')
  const version = (await redis(['GET', RESEARCH_PREFIX + 'active'])).result
  if (typeof version !== 'string' || !/^[a-f0-9]{64}$/.test(version)) return null
  const packet = (await redis(['GET', RESEARCH_PREFIX + 'version:' + version])).result
  return typeof packet === 'string' ? JSON.parse(brotliDecompressSync(Buffer.from(packet, 'base64')).toString()) : null
}
export function researchHome(nonce:string) {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow"><link rel="icon" href="/icon.svg"><title>Biblioteca · CRUDA / Fran</title><style>${RESEARCH_CSS}</style></head><body class="cr-research">${navigation('research').replaceAll('<script>', `<script nonce="${nonce}">`)}
  <main id="workspace" class="cr-split" aria-busy="true"><p class="loading">Cargando tu biblioteca…</p></main>
  <dialog id="settings" aria-labelledby="settings-title"><div class="dialog-head"><h2 id="settings-title">Ajustar lectura</h2><button data-close="settings" aria-label="Cerrar ajustes">✕</button></div><p>Estos ajustes y tu avance se guardan en este navegador.</p>
  <fieldset><legend>Tamaño del texto</legend><div class="segmented"><button data-size="21">Cómodo</button><button data-size="23">Grande</button><button data-size="26">Muy grande</button></div></fieldset>
  <fieldset><legend>Fondo del documento</legend><div class="segmented"><button data-theme="light">Claro</button><button data-theme="dark">Oscuro</button></div></fieldset>
  <label class="toggle"><input type="checkbox" id="focus-toggle">Ocultar el índice mientras leo</label><p class="sample">Las buenas ideas merecen espacio para entenderse.</p><button class="primary" data-close="settings">Seguir leyendo</button></dialog>
  <dialog id="image-dialog" aria-labelledby="image-title"><div class="dialog-head"><p id="image-title"></p><button data-close="image-dialog" aria-label="Cerrar imagen">✕</button></div><img id="large-image" alt=""><a id="image-original" target="_blank" rel="noopener">Abrir captura a tamaño completo ↗</a></dialog>
  <div id="notice" role="status" aria-live="polite"></div><noscript>Activá JavaScript para abrir los capítulos de la biblioteca.</noscript><script nonce="${nonce}">${RESEARCH_JS}</script></body></html>`
}
