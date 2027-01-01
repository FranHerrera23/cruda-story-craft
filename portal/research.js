(async()=>{
'use strict';
const $=s=>document.querySelector(s),view=$('#workspace');
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let data;
try{const r=await fetch('/portal/fran/research/data',{cache:'no-store'});if(!r.ok)throw Error();data=await r.json();}
catch{view.className='';view.removeAttribute('aria-busy');view.innerHTML='<div class="loading"><h1>La biblioteca no pudo cargar.</h1><p>Tu material sigue guardado. Podés volver a intentarlo.</p><button class="primary" id="retry">Volver a cargar</button></div>';$('#retry').onclick=()=>location.reload();return;}
const collections=data.collections,KEY='cruda-reading-room-v1';
let canSave=true,state;try{state=JSON.parse(localStorage.getItem(KEY)||'{}');}catch{state={};canSave=false;}
state={read:{},positions:{},expanded:{},size:21,theme:'light',focus:false,...state};
if(![21,23,26].includes(state.size))state.size=21;if(!['light','dark'].includes(state.theme))state.theme='light';
let query='',filter='all',currentRoute='',currentC,currentD,timer,noticeTimer;
const norm=s=>String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const href=(c,d)=>`#/leer/${c.id}/${d?d.id:'resumen'}`;
const required=c=>c.docs.filter(d=>d.kind==='chapter');
const readCount=c=>required(c).filter(d=>state.read[d.id]).length;
const isRead=c=>required(c).length>0&&readCount(c)===required(c).length;
const icon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M3 5q5-2 9 1 4-3 9-1v15q-5-2-9 1-4-3-9-1Z M12 6v15"/></svg>';
function persist(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch{canSave=false;}}
function flash(t){$('#notice').textContent=t;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('#notice').textContent='',3500);}
function settings(){document.documentElement.dataset.theme=state.theme;document.body.style.setProperty('--read-size',state.size+'px');document.body.classList.toggle('focus-mode',state.focus);document.querySelectorAll('[data-size]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.size)===state.size));document.querySelectorAll('[data-theme]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.theme===state.theme));$('#focus-toggle').checked=state.focus;}
settings();
for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>document.getElementById(b.dataset.close).close();
for(const b of document.querySelectorAll('[data-size]'))b.onclick=()=>{state.size=Number(b.dataset.size);settings();persist();};
for(const b of document.querySelectorAll('[data-theme]'))b.onclick=()=>{state.theme=b.dataset.theme;settings();persist();};
$('#focus-toggle').onchange=ev=>{state.focus=ev.target.checked;settings();persist();};
view.innerHTML=`<aside class="cr-index" aria-label="Biblioteca de CRUDA"><div class="cr-sidehead"><h1>Biblioteca</h1><span>${collections.reduce((n,c)=>n+c.docs.length,0)} documentos</span></div><div class="cr-fields"><label><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/></svg><input type="search" id="search" aria-label="Buscar en la biblioteca" placeholder="Buscar tema, persona o industria"></label><select id="read-filter" aria-label="Filtrar por lectura"><option value="all">Todas las lecturas</option><option value="pending">Por leer</option><option value="read">Leídas</option></select></div><div id="resume-slot"></div><div class="cr-scroll" id="library-list"></div><div class="cr-footnote" id="library-count" role="status"></div></aside><section class="cr-reader" aria-label="Documento"><div class="cr-bar"><a class="back" href="#/">← Biblioteca</a><a class="count" id="collection-link"></a><div class="actions"><button id="chapters-open">Capítulos</button><button id="settings-open">Aa · Lectura</button><button id="fullscreen-toggle" aria-label="Pantalla completa" aria-pressed="false" title="Leer en pantalla completa"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/></svg><span class="fullscreen-label">Pantalla completa</span></button></div></div><div id="reading" tabindex="-1"><div class="reader" id="main"></div></div><div class="cr-dock" id="dock"></div></section>`;
view.removeAttribute('aria-busy');
$('#settings-open').onclick=()=>$('#settings').showModal();
let fullscreenReading=false;
const fullscreenButton=$('#fullscreen-toggle');
function readingAnchor(){
 const pane=$('#reading'),top=pane.getBoundingClientRect().top;
 const anchor=[...$('#main').querySelectorAll('h1,h2,h3,p,li,figure,.comparison-item')].find(el=>el.getBoundingClientRect().bottom>top+8);
 const offset=anchor?anchor.getBoundingClientRect().top-top:0;
 return ()=>{if(anchor?.isConnected)pane.scrollTop+=anchor.getBoundingClientRect().top-pane.getBoundingClientRect().top-offset;};
}
function fullscreenLayout(on){
 const restore=readingAnchor();
 fullscreenReading=on;document.body.classList.toggle('fullscreen-reading',on);
 fullscreenButton.setAttribute('aria-pressed',String(on));
 fullscreenButton.setAttribute('aria-label',on?'Salir de pantalla completa':'Pantalla completa');
 fullscreenButton.title=on?'Salir de pantalla completa · Esc':'Leer en pantalla completa';
 fullscreenButton.querySelector('span').textContent=on?'Salir':'Pantalla completa';
 fullscreenButton.querySelector('path').setAttribute('d',on?'M3 8h5V3m8 0v5h5M8 21v-5H3m13 5v-5h5':'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5');
 requestAnimationFrame(restore);
}
function leaveFullscreen(){
 fullscreenLayout(false);fullscreenButton.focus({preventScroll:true});
}
fullscreenButton.onclick=()=>{savePosition();fullscreenLayout(!fullscreenReading);};
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&fullscreenReading&&!document.querySelector('dialog[open]')){ev.preventDefault();void leaveFullscreen();}});
$('.cr-bar .back').addEventListener('click',ev=>{if(fullscreenReading){ev.preventDefault();void leaveFullscreen();}});

$('#chapters-open').onclick=()=>{$('#chapter-picker')?.remove();const dialog=document.createElement('dialog');dialog.id='chapter-picker';dialog.setAttribute('aria-label','Capítulos de '+currentC.short);dialog.innerHTML=`<div class="dialog-head"><h2>${e(currentC.short)}</h2><button aria-label="Cerrar capítulos">✕</button></div><nav class="chapter-picker">${nav(currentC,currentD)}</nav>`;document.body.append(dialog);dialog.querySelector('button').onclick=()=>dialog.close();dialog.querySelectorAll('a').forEach(a=>a.onclick=()=>dialog.close());dialog.showModal();};
$('#search').oninput=ev=>{query=ev.target.value;renderList();};$('#read-filter').onchange=ev=>{filter=ev.target.value;renderList();};
function renderList(){
 const last=state.last&&collections.find(c=>c.id===state.last.collection),lastDoc=last&&last.docs.find(d=>d.id===state.last.doc);
 $('#resume-slot').innerHTML=last&&currentRoute==='#/'?`<a class="resume-reading" href="${href(last,lastDoc)}"><small>Retomar lectura →</small><b>${e(lastDoc?.title||last.short)}</b></a>`:'';
 const needle=norm(query.trim());
 const matches=collections.filter(c=>(filter==='all'||(filter==='read'?isRead(c):!isRead(c)))&&norm([c.title,c.short,c.description,...c.docs.map(d=>d.title+' '+d.search)].join(' ')).includes(needle));
 const groups=[['Investigaciones',['capital','industrias','china']],['Referencias de contenido',['oren','mahdi']],['Documentación',['funnel']],['Antecedentes',['antecedente']]];
 const render=c=>`<div class="collection"><a class="piece" href="${href(c)}" ${currentC?.id===c.id?'aria-current="true"':''}><span class="book-icon">${icon}</span><div><small>${e(c.category)}${isRead(c)?' · Leído':''}</small><b>${e(c.short)}</b><p>${e(c.description)}</p></div><span class="read-dot ${isRead(c)?'done':''}" aria-label="${isRead(c)?'Leído':'Por leer'}"></span></a>${(currentC?.id===c.id&&location.hash||needle)?`<nav class="side-chapters" aria-label="Capítulos de ${e(c.short)}">${c.docs.filter(d=>!needle||norm(d.title+' '+d.search).includes(needle)).map(d=>`<a href="${href(c,d)}" ${currentD?.id===d.id?'aria-current="page"':''}><span>${state.read[d.id]?'✓':'—'}</span>${e(d.title)}<small>${d.minutes} min</small></a>`).join('')}</nav>`:''}</div>`;
 let html=groups.map(([name,ids])=>{const list=matches.filter(c=>ids.includes(c.id));return list.length?`<section class="library-group"><h2>${name}<span>${list.length}</span></h2>${list.map(render).join('')}</section>`:'';}).join('');
 const known=groups.flatMap(g=>g[1]);html+=matches.filter(c=>!known.includes(c.id)).map(render).join('');
 $('#library-list').innerHTML=html||'<div class="empty"><p>No hay lecturas con ese filtro.</p><button id="clear-search">Ver toda la biblioteca</button></div>';
 $('#clear-search')?.addEventListener('click',()=>{query='';filter='all';$('#search').value='';$('#read-filter').value='all';renderList();});
 $('#library-count').textContent=`${matches.length} colecciones · ${canSave?'Tu avance se guarda en este navegador.':'No se pudo guardar el avance.'}`;
}
 function nav(c,d){let i=0;return `<a href="${href(c)}" ${!d?'aria-current="page"':''}>Lo esencial</a>`+c.docs.map(x=>{const num=x.kind==='chapter'?String(++i).padStart(2,'0'):x.kind==='source'?'Fuentes':'Consulta';return `<a href="${href(c,x)}" ${d&&d.id===x.id?'aria-current="page"':''}>${state.read[x.id]?'<span class="read-tick" aria-label="Leído">✓</span>':''}<span class="chapter-no">${num}</span>${e(x.title)}</a>`}).join('');}
 function chapterEntry(c,d,i){return `<a class="chapter-entry" href="${href(c,d)}"><span class="n">${state.read[d.id]?'✓':String(i+1).padStart(2,'0')}</span><div><h3>${e(d.title)}</h3><p>${e(d.description)}</p></div><span class="length">${d.minutes}<br>min</span></a>`;}
 function overview(c){const core=c.docs.filter(d=>d.kind==='chapter'), other=c.docs.filter(d=>d.kind!=='chapter');return `<div class="reader-top"><p class="eyebrow">Lo esencial · 2 minutos</p><span class="text-button">${isRead(c)?'✓ Leído':e(c.status)}</span></div><h1>${e(c.title)}</h1><p class="dek">${e(c.thesis)}</p><div class="meta"><span>${e(c.date)}</span><span>${core.length} capítulos${c.minutes?' · '+c.minutes+' min en detalle':''}</span></div><div class="summary-block">${c.points.map(p=>`<p>${e(p)}</p>`).join('')}</div><p class="question">${e(c.question)}</p>${core.length?`<h2 class="section-label">Elegí por dónde seguir.</h2><div class="chapter-list">${core.map((d,i)=>chapterEntry(c,d,i)).join('')}</div>`:''}${other.length?`<h2 class="section-label">Para consultar</h2><div class="chapter-list">${other.map((d,i)=>chapterEntry(c,d,i)).join('')}</div>`:''}${c.cover?`<figure class="overview-visual"><img src="${e(c.cover)}" alt="${e(c.id==='mahdi'?'Esquema de las vías de captación en el video de Mahdi':c.id==='oren'?'Captura documentada del perfil de Instagram de Oren':c.id==='china'?'Captura documentada de la historia de Songmont':c.id==='industrias'?'Captura documentada de Material Bank':'Captura documentada de las condiciones de Hexa')}" loading="lazy"><figcaption>Evidencia del research original · Tocá la captura para ampliarla.</figcaption></figure>`:''}<p class="coverage">Las síntesis facilitan la entrada. Los capítulos conservan el análisis, sus fuentes y sus límites. Esta presentación no cambia el estado de aprobación.</p>`;}
 function documentPage(c,d){return `<div class="reader-top"><p class="eyebrow">${e(c.short)} · ${d.minutes} min</p><button class="text-button" id="top-button">Volver al inicio ↑</button></div><h1>${e(d.title)}</h1><p class="dek">${e(d.description)}</p><div id="chapter-toc"></div><article class="prose" id="article">${d.html}</article><div class="chapter-end"><div class="next-prev">${navigationPair(c,d)}</div><a class="source-download" href="${e(d.original)}" download>Descargar el documento original ↗</a></div>`;}
 function navigationPair(c,d){const idx=c.docs.findIndex(x=>x.id===d.id), prev=c.docs[idx-1], next=c.docs[idx+1];return `<a href="${href(c,prev)}"><small>← ${prev?'Capítulo anterior':'Volver al resumen'}</small>${e(prev?prev.title:'Lo esencial')}</a><a href="${next?href(c,next):'#/'}"><small>${next?'Siguiente capítulo':'Volver a la biblioteca'} →</small>${e(next?next.title:'Seguir con otra lectura')}</a>`;}
 function transformTables(){document.querySelectorAll('.prose table').forEach(table=>{
 const headers=[...table.querySelectorAll('thead th')].map(x=>x.innerHTML),rows=[...table.querySelectorAll('tbody tr')];
 if(!headers.length||!rows.length)return;
 if(headers.length===2){
  const list=document.createElement('dl');list.className='facts-list';
  list.setAttribute('aria-label',table.querySelector('th').textContent);
  rows.forEach(tr=>{const cells=[...tr.querySelectorAll('td')];const row=document.createElement('div');row.className='fact-row';row.innerHTML=`<dt>${cells[0].innerHTML}</dt><dd>${cells[1].innerHTML}</dd>`;list.append(row);});
  table.replaceWith(list);return;
 }
 const numeric=rows.every(tr=>[...tr.querySelectorAll('td')].every(td=>/^[\s\d.,%−–+()$€£-]+$/.test(td.textContent)));
 const list=document.createElement('div');list.className='comparison-list'+(numeric?' numeric-mobile':'');
 list.setAttribute('aria-label','Comparación: '+table.querySelector('th').textContent);
 rows.forEach((tr,i)=>{const cells=[...tr.querySelectorAll('td')],item=document.createElement('section');item.className='comparison-item';item.innerHTML=`<span class="row-label">${headers[0]}</span><h3>${cells[0].innerHTML}</h3><dl>${cells.slice(1).map((td,j)=>`<dt>${headers[j+1]||''}</dt><dd>${td.innerHTML}</dd>`).join('')}</dl>`;
  if(i===3&&rows.length>7){const details=document.createElement('details');details.className='more-rows';const sum=document.createElement('summary');sum.textContent=`Ver las otras ${rows.length-3} fichas`;details.append(sum);list.append(details);}
  (i>=3&&rows.length>7?list.querySelector('details'):list).append(item);
 });
 if(numeric){const wrap=document.createElement('div');wrap.className='numeric-table';table.replaceWith(wrap);wrap.append(table);wrap.after(list);}else table.replaceWith(list);
 });}
function savePosition(){if(!currentRoute)return;state.positions[currentRoute]=$('#reading').scrollTop;persist();}
$('#reading').addEventListener('scroll',()=>{clearTimeout(timer);timer=setTimeout(savePosition,180);},{passive:true});
window.addEventListener('pagehide',savePosition);
function renderDocument(c,d){
 document.title=(d?d.title:c.short)+' · Biblioteca · CRUDA';
 $('#main').innerHTML=d?documentPage(c,d):overview(c);
 $('#collection-link').textContent=c.short;$('#collection-link').href=href(c);
 const next=d?c.docs[c.docs.indexOf(d)+1]:c.docs[0];
 $('#dock').innerHTML=`<small>${d?'Leído registra tu avance.<br>No aprueba la propuesta.':e(c.status)+'<br>'+c.docs.length+' documentos disponibles.'}</small><div class="actions">${d?`<button id="mark-read" class="secondary" aria-pressed="${!!state.read[d.id]}">${state.read[d.id]?'✓ Leído':'Marcar leído'}</button>`:''}${next?`<a class="primary" href="${href(c,next)}">${d?'Siguiente →':'Empezar a leer →'}</a>`:`<a class="primary" href="#/">Volver a biblioteca</a>`}</div>`;
 if(d){
  transformTables();
  const headings=[...$('#article').querySelectorAll('h2')];headings.forEach((h,i)=>h.id='section-'+i);
  if(headings.length>2)$('#chapter-toc').innerHTML=`<details class="in-this-chapter"><summary>En este capítulo · ${headings.length} apartados</summary><ul>${headings.map((h,i)=>`<li><a href="#section-${i}" data-section="section-${i}">${e(h.textContent)}</a></li>`).join('')}</ul></details>`;
  $('#top-button').onclick=()=>$('#reading').scrollTo({top:0,behavior:'instant'});
  $('#mark-read').onclick=()=>{state.read[d.id]=!state.read[d.id];persist();$('#mark-read').textContent=state.read[d.id]?'✓ Leído':'Marcar leído';$('#mark-read').setAttribute('aria-pressed',!!state.read[d.id]);renderList();flash(state.read[d.id]?'Capítulo marcado como leído.':'Capítulo marcado como pendiente.');};
  $('#article').querySelectorAll('img').forEach(img=>{if(img.closest('figure'))return;const fig=document.createElement('figure');img.parentNode.insertBefore(fig,img);fig.append(img);const cap=document.createElement('figcaption');cap.textContent=(img.alt||'Captura del research')+' · Ampliar';fig.append(cap);});
 }
 $('#main').querySelectorAll('img').forEach(img=>{img.tabIndex=0;img.setAttribute('role','button');img.setAttribute('aria-label','Ampliar: '+img.alt);const open=()=>{$('#image-title').textContent=img.alt;$('#large-image').src=img.src;$('#large-image').alt=img.alt;$('#image-original').href=img.src;$('#image-dialog').showModal();};img.onclick=open;img.onkeydown=ev=>{if(['Enter',' '].includes(ev.key)){ev.preventDefault();open();}};});
 $('#main').querySelectorAll('details').forEach((details,i)=>{const key=currentRoute+':'+i;if(state.expanded[key])details.open=true;details.addEventListener('toggle',()=>{state.expanded[key]=details.open;persist();});});
}
view.addEventListener('click',ev=>{const a=ev.target.closest('a');if(!a)return;if(a.dataset.section){ev.preventDefault();document.getElementById(a.dataset.section)?.scrollIntoView({block:'start',behavior:'instant'});}if(a.dataset.unavailable){ev.preventDefault();flash('La referencia está indicada en el documento original.');}});
function route(){
 clearTimeout(timer);if(currentRoute)savePosition();
 const parts=location.hash.replace(/^#\/?/,'').split('/');
 let c=collections.find(x=>x.id===parts[1]);const valid=parts[0]==='leer'&&c;
 if(fullscreenReading&&!valid)leaveFullscreen();
 c=c||collections[0];const d=valid&&c.docs.find(x=>x.id===parts[2]);
 currentRoute=valid?href(c,d):'#/';currentC=c;currentD=d;
 view.classList.toggle('reading',!!valid);
 if(valid){state.last={collection:c.id,doc:d?.id};persist();}
 renderList();renderDocument(c,d);
 requestAnimationFrame(()=>{$('#reading').scrollTop=state.positions[currentRoute]||0;if(valid)$('#reading').focus({preventScroll:true});});
}
window.addEventListener('hashchange',route);route();
})();
