import { WORKSPACE_CSS, WORKSPACE_JS, NAVIGATION_CSS, NAVIGATION_JS, READING_MODE_CSS, READING_MODE_JS } from '../workspace.generated'
import { portalHtml } from './page'

const sections=[
 ['home','Inicio','/portal/fran','M3 10l9-7 9 7v10h-6v-7H9v7H3Z'],
 ['content','Content Engine','/portal/fran#contenido','M4 4h16v16H4z M8 9h8M8 13h8M8 17h4'],
 ['research','Biblioteca','/portal/fran/research','M3 5q5-2 9 1 4-3 9-1v15q-5-2-9 1-4-3-9-1Z M12 6v15'],
 ['meetings','Meetings','/portal/fran/meetings','M3 6h12v12H3z M15 10l6-3v10l-6-3'],
 ['sales','Sales','/portal/fran?view=sales#sales','M2 19v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1 M12.5 7a3.5 3.5 0 1 1-7 0a3.5 3.5 0 0 1 7 0 M16 4a3 3 0 0 1 0 6m2 4q4 1 4 5']
]
export function navigation(active:string){
 return `<style>${NAVIGATION_CSS}${READING_MODE_CSS}</style><header id="cr-nav"><div class="cr-wrap">
 <a class="cr-brand" href="/portal/fran">CRUDA<span>/</span><strong>Fran</strong></a>
 <nav aria-label="Secciones de Fran">${sections.map(([id,label,href,path])=>`<a href="${href}" data-nav="${id}" ${id===active?'aria-current="page"':''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="${path}"/></svg>${label}</a>`).join('')}</nav>
 <div class="cr-user"><button id="cr-search" aria-label="Buscar en el portal"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/></svg><span>Buscar</span><kbd>⌘ K</kbd></button><img src="/fran-herrera.webp" width="36" height="36" alt="Fran Herrera"></div></div></header><script>${NAVIGATION_JS}</script><script>${READING_MODE_JS}</script>`
}
export function workHome(){
 return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><link rel="icon" href="/icon.svg"><title>CRUDA / Fran</title><style>${WORKSPACE_CSS}</style></head>
 <body class="cr-work">${navigation('home')}<main id="workspace" aria-busy="true"><p class="dim">Cargando tu contenido…</p></main><dialog id="editor"></dialog><div id="notice" role="status"></div><script>${WORKSPACE_JS}</script></body></html>`
}
export function salesHome(viewer:string,accounts:unknown,readOnly=false){
 const html=portalHtml('CRUDA / Fran · Sales',{viewer,readOnly,team:false,account:'cruda',key:'',api:'/portal/api/events'},accounts)
 return html.replace('lang="en"','lang="es"').replace('<body>',`<body class="cr-sales">${navigation('sales')}<script>if(!location.hash)history.replaceState(null,'','#sales')</script>`)
}
