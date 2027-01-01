import type { Viewer } from './keys'
export const publicFranViewer: Viewer = {name:'Fran', account:'cruda', team:false}

// Rendering guard only; API mutation routes independently require authentication.
export function publicFranHtml(html:string, readOnly:boolean) {
 if (!readOnly) return html
 const commands=['new','edit','note','approve','change','review','plan','published','unplan','undo','restore','adapt','archive']
 const selectors=[...commands.map(c=>`[data-cmd="${c}"]`), ...['add','edit','summary','piece','attach'].map(c=>`[data-action="${c}"]`), '[data-review-action]','[data-act]','[data-undo]','[data-send]','form[data-note]','form#comment','.operation-edit']
 const style=`<style>${selectors.join(',')}{display:none!important}.fran-read-access{position:fixed;right:12px;bottom:12px;z-index:1000;background:#fff;color:#333;border:1px solid #ddd;border-radius:8px;padding:8px 12px;font:12px system-ui;box-shadow:0 2px 10px #0001}.fran-read-access a{color:inherit;text-decoration:underline}</style>`
 const script=`<script>window.FRAN_READ_ONLY=true;document.addEventListener('submit',function(e){e.preventDefault();e.stopImmediatePropagation()},true);document.addEventListener('click',function(e){if(e.target.closest(${JSON.stringify(selectors.join(','))})){e.preventDefault();e.stopImmediatePropagation()}},true);</script>`
 return html.replace('</head>',style+'</head>').replace(/<body([^>]*)>/,`<body$1>${script}<aside class="fran-read-access">Vista de lectura · <a href="/portal/fran?login=1">Entrar para editar</a></aside>`)
}
