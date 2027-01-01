(async()=>{
'use strict';
const $=s=>document.querySelector(s),view=$('#workspace');
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let data;
try{const r=await fetch('/portal/fran/research/data',{cache:'no-store'});if(!r.ok)throw Error();data=await r.json();}
catch{view.className='';view.removeAttribute('aria-busy');view.innerHTML='<div class="loading"><h1>La biblioteca no pudo cargar.</h1><p>Tu material sigue guardado. Podés volver a intentarlo.</p><button class="primary" id="retry">Volver a cargar</button></div>';$('#retry').onclick=()=>location.reload();return;}
const collections=data.collections,KEY='cruda-reading-room-v1';
let canSave=true,state;try{state=JSON.parse(localStorage.getItem(KEY)||'{}');}catch{state={};canSave=false;}
state={read:{},positions:{},expanded:{},size:19,theme:'light',focus:false,fullscreen:false,...state};
if(![19,22,25].includes(state.size))state.size=19;if(!['light','dark'].includes(state.theme))state.theme='light';
let query='',filter='all',currentRoute='',currentC,currentD,timer,noticeTimer,renderedCollection='',scrollFrame;
const norm=s=>String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const href=(c,d)=>`#/leer/${c.id}/${d?d.id:'resumen'}`;
const required=c=>{const chapters=c.docs.filter(d=>d.kind==='chapter');return chapters.length?chapters:c.docs;};
const readCount=c=>required(c).filter(d=>state.read[d.id]).length;
const isRead=c=>required(c).length>0&&readCount(c)===required(c).length;
const icon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M3 5q5-2 9 1 4-3 9-1v15q-5-2-9 1-4-3-9-1Z M12 6v15"/></svg>';
function persist(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch{canSave=false;}}
function flash(t){$('#notice').textContent=t;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('#notice').textContent='',3500);}
function settings(){document.documentElement.dataset.theme=state.theme;document.body.style.setProperty('--read-size',state.size+'px');document.body.classList.toggle('focus-mode',state.focus);document.querySelectorAll('[data-size]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.size)===state.size));document.querySelectorAll('[data-theme]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.theme===state.theme));$('#focus-toggle').checked=state.focus;}
settings();
for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>document.getElementById(b.dataset.close).close();
for(const b of document.querySelectorAll('[data-size]'))b.onclick=()=>{const restore=readingAnchor();state.size=Number(b.dataset.size);settings();persist();requestAnimationFrame(restore);};
for(const b of document.querySelectorAll('[data-theme]'))b.onclick=()=>{state.theme=b.dataset.theme;settings();persist();};
$('#focus-toggle').onchange=ev=>{const restore=readingAnchor();state.focus=ev.target.checked;settings();persist();requestAnimationFrame(restore);};
view.innerHTML=`<aside class="cr-index" aria-label="Biblioteca de CRUDA"><div class="cr-sidehead"><h1>Biblioteca</h1><span>${collections.reduce((n,c)=>n+c.docs.length,0)} documentos</span></div><div class="cr-fields"><label><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/></svg><input type="search" id="search" aria-label="Buscar en la biblioteca" placeholder="Buscar tema, persona o industria"></label><select id="read-filter" aria-label="Filtrar por lectura"><option value="all">Todas las lecturas</option><option value="pending">Por leer</option><option value="read">Leídas</option></select></div><div id="resume-slot"></div><div class="cr-scroll" id="library-list"></div><div class="cr-footnote" id="library-count" role="status"></div></aside><section class="cr-reader" aria-label="Documento"><div class="cr-bar"><a class="back" href="#/">← Biblioteca</a><a class="count" id="collection-link"></a><div class="actions"><button id="chapters-open">Índice</button><button id="settings-open">Aa · Lectura</button><button id="fullscreen-toggle" aria-label="Pantalla completa" aria-pressed="false" title="Leer en pantalla completa"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/></svg><span class="fullscreen-label">Pantalla completa</span></button></div></div><div id="reading" tabindex="-1"><div class="reader" id="main"></div></div><div class="cr-dock" id="dock"></div></section>`;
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
function fullscreenLayout(on,preservePosition=true){
 const restore=preservePosition?readingAnchor():()=>{};
 fullscreenReading=on;document.body.classList.toggle('fullscreen-reading',on);
 state.fullscreen=on;persist();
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
fullscreenButton.onclick=()=>{if(currentRoute==='#/'){currentRoute=href(currentC);history.replaceState(null,'',currentRoute);view.classList.add('reading');}savePosition();fullscreenLayout(!fullscreenReading);};
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&fullscreenReading&&!document.querySelector('dialog[open]')){ev.preventDefault();void leaveFullscreen();}});
$('.cr-bar .back').addEventListener('click',ev=>{if(fullscreenReading){ev.preventDefault();void leaveFullscreen();}});

$('#chapters-open').onclick=()=>{$('#chapter-picker')?.remove();const dialog=document.createElement('dialog');dialog.id='chapter-picker';dialog.setAttribute('aria-label','Índice de '+currentC.short);dialog.innerHTML=`<div class="dialog-head"><h2>${e(currentC.short)}</h2><button aria-label="Cerrar índice">✕</button></div><nav class="chapter-picker">${nav(currentC,currentD)}</nav>`;document.body.append(dialog);dialog.querySelector('button').onclick=()=>dialog.close();dialog.querySelectorAll('a').forEach(a=>a.onclick=ev=>{dialog.close();if(a.hash===location.hash){ev.preventDefault();scrollToDoc(currentC.docs.find(d=>d.id===a.hash.split('/')[3]));}});dialog.showModal();};
$('#search').oninput=ev=>{query=ev.target.value;renderList();};$('#read-filter').onchange=ev=>{filter=ev.target.value;renderList();};
function renderList(){
 const last=state.last&&collections.find(c=>c.id===state.last.collection),lastDoc=last&&last.docs.find(d=>d.id===state.last.doc);
 $('#resume-slot').innerHTML=last&&currentRoute==='#/'?`<a class="resume-reading" href="${href(last,lastDoc)}"><small>Retomar lectura →</small><b>${e(lastDoc?.title||last.short)}</b></a>`:'';
 const needle=norm(query.trim());
 const matches=collections.filter(c=>(filter==='all'||(filter==='read'?isRead(c):!isRead(c)))&&norm([c.title,c.short,c.description,...c.docs.map(d=>d.title+' '+d.search)].join(' ')).includes(needle));
 const groups=[['Para revisar',['pendientes','capital','industrias','china']],['Referencias de contenido',['oren','mahdi','fede','youtube']],['Fran y CRUDA',['funnel','founder','karen']],['Archivo y base vigente',['visual','experiencia','sports','spaces','antecedente']]];
 const render=c=>`<div class="collection"><a class="piece" href="${href(c)}" ${currentC?.id===c.id?'aria-current="true"':''}><span class="book-icon">${icon}</span><div><small>${e(c.category)}${isRead(c)?' · Leído':''}</small><b>${e(c.short)}</b><p>${e(c.description)}</p></div><span class="read-dot ${isRead(c)?'done':''}" aria-label="${isRead(c)?'Leído':'Por leer'}"></span></a>${(currentC?.id===c.id&&location.hash||needle)?`<nav class="side-chapters" aria-label="Índice de ${e(c.short)}">${c.docs.filter(d=>!needle||norm(d.title+' '+d.search).includes(needle)).map(d=>`<a href="${href(c,d)}" ${currentD?.id===d.id?'aria-current="page"':''}><span>${state.read[d.id]?'✓':'—'}</span>${e(d.title)}<small>${d.minutes} min</small></a>`).join('')}</nav>`:''}</div>`;
 let html=groups.map(([name,ids])=>{const list=matches.filter(c=>ids.includes(c.id));return list.length?`<section class="library-group"><h2>${name}<span>${list.length}</span></h2>${list.map(render).join('')}</section>`:'';}).join('');
 const known=groups.flatMap(g=>g[1]);html+=matches.filter(c=>!known.includes(c.id)).map(render).join('');
 $('#library-list').innerHTML=html||'<div class="empty"><p>No hay lecturas con ese filtro.</p><button id="clear-search">Ver toda la biblioteca</button></div>';
 $('#clear-search')?.addEventListener('click',()=>{query='';filter='all';$('#search').value='';$('#read-filter').value='all';renderList();});
 $('#library-count').textContent=`${matches.length} colecciones · ${canSave?'Tu avance se guarda en este navegador.':'No se pudo guardar el avance.'}`;
}
 function ordered(c){return [...c.docs.filter(d=>d.kind!=='source'),...c.docs.filter(d=>d.kind==='source')];}
 function nav(c,d){return `<a href="${href(c)}">Inicio</a>`+ordered(c).map((x,i)=>`<a href="${href(c,x)}" ${d?.id===x.id?'aria-current="page"':''}><span class="chapter-no">${x.kind==='source'?'Respaldo':String(i+1).padStart(2,'0')}</span>${e(x.title)}</a>`).join('');}
 function continuousPage(c){return `<header class="research-opening" id="research-start"><p class="eyebrow">${e(c.category)} <span> / </span> ${e(c.date)}</p><h1>${e(c.title)}</h1><p class="dek">${e(c.thesis)}</p></header>${c.cover?`<figure class="research-hero"><img src="${e(c.cover)}" alt="${e(c.coverCaption||c.short)}" width="${c.coverWidth||1280}" height="${c.coverHeight||720}" decoding="async"><figcaption>${e(c.coverCaption||"Vista de referencia del research")}</figcaption></figure>`:""}<div class="research-opening"><div class="research-findings">${c.points.map((p,i)=>`<div><span>${String(i+1).padStart(2,'0')}</span><p>${e(p)}</p></div>`).join('')}</div><p class="research-question">${e(c.question)}</p><nav class="inline-index" aria-label="Índice del research">${ordered(c).map((d,i)=>`<a href="${href(c,d)}"><span>${String(i+1).padStart(2,'0')}</span>${e(d.title)}<span aria-hidden="true">↓</span></a>`).join('')}</nav></div>${ordered(c).map((d,i)=>`<section class="research-chapter ${d.kind==='source'?'research-sources':''}" id="${e(d.id)}" data-doc="${e(d.id)}"><header class="chapter-heading"><p class="eyebrow">${d.kind==='source'?'Fuentes y archivo':String(i+1).padStart(2,'0')+' / '+e(c.short)}</p><h2>${e(d.title)}</h2><p>${e(d.description)}</p></header><article class="prose">${d.html}</article><a class="source-download" href="${e(d.original)}" download>Documento original ↗</a></section>`).join('')}<div class="research-finish"><p>Fin del research</p><a href="#/">Volver a Biblioteca ↗</a></div>`;}
 function transformTables(){document.querySelectorAll('.prose table').forEach(table=>{
 const headers=[...table.querySelectorAll('thead th')].map(x=>x.innerHTML),rows=[...table.querySelectorAll('tbody tr')];
 if(!headers.length||!rows.length)return;
 if(table.closest('.research-sources')){const wrap=document.createElement('div');wrap.className='source-table';table.replaceWith(wrap);wrap.append(table);return;}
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
  list.append(item);
 });
 if(numeric){const wrap=document.createElement('div');wrap.className='numeric-table';table.replaceWith(wrap);wrap.append(table);wrap.after(list);}else table.replaceWith(list);
 });}
function positionKey(c){return 'continuous:'+c.id;}
function savePosition(){if(!currentC)return;const pane=$('#reading');state.positions[positionKey(currentC)]=pane.scrollTop;state.last={collection:currentC.id,doc:currentD?.id,route:currentRoute};persist();}
function updateProgress(){
 const pane=$('#reading'),top=pane.getBoundingClientRect().top;
 const sections=[...$('#main').querySelectorAll('[data-doc]')];
 const section=[...sections].reverse().find(el=>el.getBoundingClientRect().top<=top+90);
 const nextD=currentC.docs.find(d=>d.id===section?.dataset.doc);
 if(currentD!==nextD){currentD=nextD;document.querySelectorAll('.side-chapters a').forEach(a=>{if(nextD&&a.hash===href(currentC,nextD))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});}
 const progress=Math.round(100*pane.scrollTop/Math.max(1,pane.scrollHeight-pane.clientHeight));
 $('#reading-progress').textContent=progress+'%';$('#reading-section').textContent=currentD?.title||'Inicio';
 $('#progress-line').style.width=progress+'%';
}
$('#reading').addEventListener('scroll',()=>{clearTimeout(timer);timer=setTimeout(savePosition,220);if(!scrollFrame)scrollFrame=requestAnimationFrame(()=>{scrollFrame=null;updateProgress();});},{passive:true});
window.addEventListener('pagehide',savePosition);
function renderDocument(c){
 document.title=c.short+' · Biblioteca · CRUDA';
 $('#main').innerHTML=continuousPage(c);
 $('#collection-link').textContent=c.short;$('#collection-link').href=href(c);
 $('#dock').innerHTML=`<div class="reading-track"><span id="reading-section">Inicio</span><span id="reading-progress">0%</span></div><button id="mark-read" aria-pressed="${isRead(c)}">${isRead(c)?'✓ Leído':'Marcar leído'}</button><div id="progress-line" aria-hidden="true"></div>`;
 $('#mark-read').onclick=()=>{const done=!isRead(c);(required(c).length?required(c):c.docs).forEach(d=>state.read[d.id]=done);persist();$('#mark-read').textContent=done?'✓ Leído':'Marcar leído';$('#mark-read').setAttribute('aria-pressed',done);renderList();};
 transformTables();
 $('#main').querySelectorAll('.prose').forEach((article,idx)=>{
  article.querySelectorAll('h2,h3').forEach((h,i)=>{h.id=c.id+'-part-'+idx+'-'+i;});
  article.querySelectorAll('img').forEach(img=>{if(img.closest('figure'))return;const fig=document.createElement('figure');img.parentNode.insertBefore(fig,img);fig.append(img);const cap=document.createElement('figcaption');cap.textContent=img.alt||'Captura del research';fig.append(cap);});
 });
 $('#main').querySelectorAll('img').forEach(img=>{img.tabIndex=0;img.setAttribute('role','button');img.setAttribute('aria-label','Ampliar: '+img.alt);const open=()=>{$('#image-title').textContent=img.alt;$('#large-image').src=img.src;$('#large-image').alt=img.alt;$('#image-original').href=img.src;$('#image-dialog').showModal();};img.onclick=open;img.onkeydown=ev=>{if(['Enter',' '].includes(ev.key)){ev.preventDefault();open();}};});
 renderedCollection=c.id;
}
view.addEventListener('click',ev=>{const a=ev.target.closest('a');if(!a)return;if(a.dataset.section){ev.preventDefault();document.getElementById(a.dataset.section)?.scrollIntoView({block:'start',behavior:'instant'});}if(a.dataset.unavailable){ev.preventDefault();flash('La referencia está indicada en el documento original.');}});
function scrollToDoc(d){const pane=$('#reading'),target=d&&document.getElementById(d.id);pane.scrollTop=target?pane.scrollTop+target.getBoundingClientRect().top-pane.getBoundingClientRect().top-24:0;updateProgress();}
function route(initial=false){
 clearTimeout(timer);if(currentRoute)savePosition();
 const parts=location.hash.replace(/^#\/?/,'').split('/');
 let c=collections.find(x=>x.id===parts[1]);const valid=parts[0]==='leer'&&c;
 if(fullscreenReading&&!valid)leaveFullscreen();
 c=c||collections[0];const d=valid&&c.docs.find(x=>x.id===parts[2]);
 const changed=renderedCollection!==c.id;
 currentRoute=valid?href(c,d):'#/';currentC=c;currentD=d;
 view.classList.toggle('reading',!!valid);
 renderList();if(changed)renderDocument(c);
 if(initial&&valid&&state.fullscreen===true)fullscreenLayout(true,false);
 requestAnimationFrame(()=>{if(initial&&state.positions[positionKey(c)]&&state.last?.route===currentRoute){$('#reading').scrollTop=state.positions[positionKey(c)];updateProgress();}else scrollToDoc(d);if(valid)$('#reading').focus({preventScroll:true});});
}
view.addEventListener('click',ev=>{const a=ev.target.closest('a');if(!a||!a.hash.startsWith('#/leer/'))return;const parts=a.hash.split('/');if(parts[2]===currentC.id&&a.hash===location.hash){ev.preventDefault();scrollToDoc(currentC.docs.find(d=>d.id===parts[3]));}});
window.addEventListener('hashchange',()=>route());route(true);
})();
