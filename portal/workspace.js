(()=>{
'use strict'
const $=s=>document.querySelector(s), root=$('#workspace'), modal=$('#editor'), api='/portal/api/meetings'
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const fmt=d=>d?new Date(d.slice(0,10)+'T12:00Z').toLocaleDateString('es-AR',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}):''
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
const icons={
 all:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 essay:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 article:'M4 3h16v18H4zM8 7h8M8 11h8M8 15h5',
 ig:'M9 3h6q6 0 6 6v6q0 6-6 6H9q-6 0-6-6V9q0-6 6-6M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M17.5 6.8h.15v.15h-.15z',
 li:'M4 3h16q1 0 1 1v16q0 1-1 1H4q-1 0-1-1V4q0-1 1-1M7.5 10v7m0-10v.2M11.5 10v7m0-4q.4-3 3-3t2.6 3v4',
 x:'M4 3h5l11 18h-5ZM20 3l-6.6 7.5M4 21l6.7-7.7',
 yt:'M6 5h12q4 0 4 4v6q0 4-4 4H6q-4 0-4-4V9q0-4 4-4M10 9l5 3-5 3Z',
 next:'M9 6l6 6-6 6',prev:'M15 6l-6 6 6 6',arrow:'M5 12h14m-6-6 6 6-6 6',plus:'M5 12h14M12 5v14',
 search:'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0M15 15l5 5',
 close:'M6 6l12 12M18 6L6 18',play:'M9 5l10 7-10 7Z',check:'M4 12l5 5L20 6',calendar:'M4 5h16v16H4zM8 3v5m8-5v5M4 10h16',
 copy:'M8 8h12v13H8z M4 16V3h12',out:'M6 18L18 6M7 6h11v11'
}
const icon=k=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[k]||icons.article}"/></svg>`
const channels=[['essay','Ensayos',['Ensayo']],['article','Artículos',['Artículo']],['ig','Instagram',['Reel','Carrusel','Post IG']],['li','LinkedIn',['LinkedIn']],['x','X',['X']],['yt','YouTube',['YouTube','Short']]]
const chan=p=>channels.find(c=>c[2].includes(p.format))||['all','Otros',['Otra']]
const states={'review':['En revisión'],'changes':['Cambios pedidos'],'work':['Idea','En desarrollo','Para grabar','Grabada'],'approved':['Aprobada'],'calendar':['Programada'],'published':['Publicada'],'archive':['Archivada']}
const labels={review:'Para revisar',changes:'Cambios',work:'En producción',approved:'Aprobadas',calendar:'Programadas',published:'Publicadas',archive:'Archivo'}
const kind=p=>Object.keys(states).find(k=>states[k].includes(p.stage))
const tag=p=>`<span class="status ${kind(p)}">${p.stage==='En revisión'?(p.log?.some(l=>l.label==='Cambios pedidos')?'Revisión final':'Primera revisión'):e(p.stage)}</span>`
const anchor=p=>`#pieza/${p.id}`
const art=p=>p.media?.split('\n').filter(Boolean)||[]
const src=x=>/^[a-f0-9]{64}$/.test(x)?'/portal/api/media?id='+x:x
const portrait=p=>({['piscina-pezet']:'/karen-mannheim.webp',mesa:'/jack-yeager.jpeg',mike:'/mike-kaeding.webp',busca:'/fran-herrera.webp'}[p.id])
const thumb=p=>art(p)[0]&&!art(p)[0].startsWith('https:')?src(art(p)[0]):portrait(p)
const sub=p=>[chan(p)[0]==='ig'?'IG '+p.format:p.format,p.language,p.stage==='Programada'?p.when?.replace('T',' · '):fmt(p.when)].filter(Boolean).join(' · ')
const meet=m=>'/portal/fran/meetings#'+m.id
const ext=(u,label)=>`<a class="out" href="${e(u)}" target="_blank" rel="noopener noreferrer">${e(label)} ${icon('out')}</a>`
const buttons=(a,b)=>`<button class="circle" aria-label="Anterior" data-cmd="${a}">${icon('prev')}</button><button class="circle" aria-label="Siguiente" data-cmd="${b}">${icon('next')}</button>`
let book,revision,busy=false,toastTimer,query='',channel='',stage='',feature=0,slide=0,previous='',route='',format='',selected=[],item
const notify=msg=>{clearTimeout(toastTimer);$('#notice').textContent=msg;toastTimer=setTimeout(()=>$('#notice').textContent='',3300)}
const find=id=>book.pieces.find(p=>p.id===id)
const byState=k=>book.pieces.filter(p=>kind(p)===k)
const family=o=>book.pieces.filter(p=>(p.family||p.id)===(o.family||o.id)&&o.id!==p.id)
const newButton=`<button class="primary" data-cmd="new">${icon('plus')} Nueva pieza</button>`
function rail(){
 return `<div class="channels">${channels.map(([id,name])=>{
  const rows=book.pieces.filter(p=>chan(p)[0]===id&&kind(p)!=='archive')
  return `<a href="#contenido/${id}" class="${channel===id?'chosen':''}">${icon(id)}<span>${name}</span><strong>${rows.length}</strong></a>`
 }).join('')}</div>`
}
function row(p){
 const t=thumb(p)
 return `<a class="piece" href="${anchor(p)}"><span class="tile ${chan(p)[0]}">${t?`<img src="${e(t)}" alt="" loading="eager">`:icon(chan(p)[0])}</span><div><small>${e(sub(p))}${p.version>1?' · v'+p.version:''}</small><b>${e(p.title)}</b></div>${tag(p)}${icon('next')}</a>`
}
function featureCard(){
 const ideas=byState('work').filter(p=>chan(p)[0]==='yt').sort((a,b)=>Number(!!portrait(b))-Number(!!portrait(a))||Number(b.id==='piscina-pezet')-Number(a.id==='piscina-pezet'))
 if(!ideas.length)return ''
 feature=(feature+ideas.length)%ideas.length
 const p=ideas[feature],m=book.meetings.find(x=>p.meetingIds.includes(x.id))
 return `<div class="featureTitle"><h2><a href="#contenido/yt/work">Ideas para grabar</a></h2><div class="actions"><small>${feature+1} / ${ideas.length}</small>${buttons('lastIdea','nextIdea')}</div></div>
 <a class="feature" href="${anchor(p)}"><img alt="" src="${portrait(p)||'/fran-herrera.webp'}"><div><span>${icon('yt')} ${e(m?.who||p.format)}</span><b>${e(p.title)}</b><strong>Abrir idea ${icon('arrow')}</strong></div></a>`
}
function home(){
 const queue=[...byState('review'),...byState('changes')]
 const pending=book.meetings.filter(m=>['TBD','Por revisar'].includes(m.state))
 const first=pending.sort((a,b)=>b.date.localeCompare(a.date))[0]
 const planned=byState('calendar').sort((a,b)=>a.when.localeCompare(b.when))
 return `<div class="title"><h1>Inicio</h1>${newButton}</div>${rail()}
 <div class="home"><div><div class="line"><h2>Para revisar <em>${queue.length}</em></h2><a href="#contenido/all/inbox" class="text">Ver todas ${icon('arrow')}</a></div>
 <div class="sheet">${queue.length?queue.slice(0,5).map(row).join(''):'<p class="empty">Todo revisado. Podés retomar las ideas que estás preparando.</p>'}</div>
 ${queue.length>5?'<a class="text" href="#contenido/all/inbox">Ver toda la cola →</a>':''}
 <div class="line more"><h2>${planned.length?'Agenda':'Últimas publicaciones'}</h2><a class="text" href="#contenido/all/${planned.length?'calendar':'published'}">Ver todas ${icon('arrow')}</a></div>
 <div class="sheet">${(planned.length?planned:byState('published').sort((a,b)=>(b.when||'').localeCompare(a.when||''))).slice(0,3).map(row).join('')||'<p class="empty">Todavía no hay publicaciones.</p>'}</div></div>
 <aside><div id="feature">${featureCard()}</div><div class="line more"><h2>Seguimiento</h2>${pending.length?'<a class="text" href="/portal/fran/meetings#pendientes">Ver pendientes →</a>':""}</div>
 <div class="sheet"><a class="task" href="/portal/fran/research"><div><small>Biblioteca</small><b>Investigación y documentación de CRUDA</b></div>${icon('essay')}</a>${first?`<a class="task" href="${meet(first)}"><div><small>Meetings · ${pending.length} pendientes</small><b>${e(first.who)} · ${first.state==='TBD'?'Falta el resumen':'Revisar la llamada'}</b></div>${icon('next')}</a>`:''}
 <a class="task" href="/portal/fran?view=sales#sales"><div><small>Sales</small><b>Contactos y próximos pasos</b></div>${icon('next')}</a><a class="task" href="/portal/fran?view=sales&list=review#sales"><div><small>Sales</small><b>Revisar mensajes</b></div>${icon('next')}</a></div></aside></div>`
}
const positions=new Map()
let quote='',sideScroll=0
const mobile=()=>matchMedia('(max-width:760px)').matches
const keyFor=p=>p.id+'-'+(p.version||1)
function remember(){
 const doc=$('#reading')
 if(item&&doc)positions.set(keyFor(item),{scroll:doc.scrollTop,slide})
 if($('#rows'))sideScroll=$('#rows').scrollTop
}
function filters(){
 const list=book.pieces.filter(p=>(!channel||channel==='all'||chan(p)[0]===channel)&&(!format||p.format===format)&&(!query||norm([p.title,p.family,p.format,p.body,p.angle,p.outline,...book.meetings.filter(m=>p.meetingIds.includes(m.id)).map(m=>m.who)].join(' ')).includes(norm(query))))
 const accepts=(p,k)=>k==='inbox'?['review','changes'].includes(kind(p)):k?kind(p)===k:kind(p)!=='archive'
 selected=list.filter(p=>accepts(p,stage))
 const rank=p=>Object.keys(states).indexOf(kind(p))
 selected.sort((a,b)=>rank(a)-rank(b)||(kind(a)==='calendar'?(a.when||'').localeCompare(b.when||''):(b.when||b.updated||'').localeCompare(a.when||a.updated||'')))
 return ['', 'inbox',...Object.keys(labels)].map(k=>`<option value="${k}" ${stage===k?'selected':''}>${labels[k]||(k?'Revisión y cambios':'Todas las etapas')} · ${list.filter(p=>accepts(p,k)).length}</option>`).join('')
}
function engine(){
 const options=filters()
 if(!item&&selected.length&&!mobile())item=selected[0]
 const saved=item&&positions.get(keyFor(item))
 slide=saved?.slide||0
 if(item&&slide>=art(item).length)slide=0
 if(item&&!selected.some(p=>p.id===item.id))selected.unshift(item)
 const formats=channels.find(c=>c[0]===channel)?.[2]||[]
 let group=''
 const rows=selected.map(p=>{
   const k=kind(p)
   const header=k!==group?`<h3 class="section-name">${labels[k]} <em>${selected.filter(x=>kind(x)===k).length}</em></h3>`:''
   group=k
   return header+`<a class="piece" aria-current="${p.id===item?.id}" href="${anchor(p)}">${icon(chan(p)[0])}<div><small>${e(sub(p))}${p.version>1?' · v'+p.version:''}</small><b>${e(p.title)}</b></div>${tag(p)}</a>`
 }).join('')
 return `<aside class="cr-index"><div class="cr-sidehead"><h1>Content Engine</h1>${newButton}</div>
 <div class="cr-fields"><label>${icon('search')}<input aria-label="Buscar pieza" placeholder="Buscar título, tema o persona" type="search" value="${e(query)}"></label>
 <div><select aria-label="Canal" id="channels"><option value="all">Todos los canales</option>${channels.map(([id,name])=>`<option value="${id}" ${channel===id?'selected':''}>${name}</option>`).join('')}</select><select id="stages" aria-label="Etapa">${options}</select></div>
 ${formats.length>1?`<select id="format" aria-label="Formato"><option value="">Todos los formatos</option>${formats.map(x=>`<option ${format===x?'selected':''}>${x}</option>`).join('')}</select>`:''}</div>
 <div id="rows">${rows||'<p class="empty">Sin resultados. <button class="text" data-cmd="clear">Ver todo</button></p>'}</div></aside>
 ${item?reader(item):'<section class="empty cr-placeholder">No hay piezas en esta vista.</section>'}`
}
function preview(p){
 const files=art(p), file=files[slide]
 if(!file)return ''
 const isVideo=x=>/\.(mp4|webm|mov)(\?|$)/i.test(x)
 return `<div class="preview">${isVideo(file)?`<video controls preload="metadata" src="${e(file)}"></video>`:`<button class="fullmedia" aria-label="Ampliar imagen" data-cmd="zoom"><img src="${e(src(file))}" alt="Imagen ${slide+1} de ${files.length}"></button>`}
 ${files.length>1?`<div class="film">${files.map((x,i)=>`<button aria-label="Lámina ${i+1}" data-slide="${i}" aria-current="${i===slide}">${isVideo(x)?icon('play'):`<img loading="lazy" alt="" src="${e(src(x))}">`}</button>`).join('')}</div><div class="controls"><small>Lámina ${slide+1} de ${files.length}</small>${buttons('last','next')}</div>`:''}</div>`
}
function centerSlide(){
 const strip=$('.film'), t=strip?.querySelector('[aria-current=true]')
 if(t)strip.scrollLeft=t.offsetLeft-strip.clientWidth/2+t.offsetWidth/2
}
function moveSlide(i){
 if(!item||!art(item)[i])return
 slide=i;quote='';$('#preview').innerHTML=preview(item);centerSlide()
}
function fragment(p){
 const ref=art(p)[slide]
 if(ref&&!quote)return 'Lámina '+(slide+1)+' de '+art(p).length+' · v'+(p.version||1)
 if(quote)return '«'+quote+'» · v'+(p.version||1)
 return ''
}
function note(p,change){
 const context=fragment(p)
 const max=3900-context.length
 show(change?'Pedir cambios':'Comentar',`<p class="quiet">${e(p.format)} · ${e(p.title)}</p>${context?`<blockquote>${e(context)}</blockquote>`:''}<label>${change?'¿Qué habría que cambiar?':'Nota para el equipo'}<textarea name="note" maxlength="${max}" required rows="5"></textarea></label>`,change?'Guardar pedido':'Guardar comentario',d=>{
   if(!d.get('note').trim())throw Error('Escribí una nota.')
   return commit({...p,...(change?{stage:'Cambios pedidos'}:{})},[context,d.get('note').trim()].filter(Boolean).join('\n'))
 })
 modal.querySelector('textarea').focus()
}
document.addEventListener('selectionchange',()=>{
 const s=getSelection()
 if(s&&!s.isCollapsed&&$('#reading')?.contains(s.anchorNode)&&$('#reading')?.contains(s.focusNode))quote=s.toString().trim().slice(0,540)
})
document.addEventListener('pointerdown',ev=>{if(!ev.target.closest('[data-cmd=change],[data-cmd=note],dialog'))quote=''})
document.addEventListener('keydown',ev=>{
 if(!item||modal.open||ev.metaKey||ev.ctrlKey||ev.altKey||ev.shiftKey||ev.target.closest('input,textarea,select,dialog,video')||art(item).length<2)return
 if(ev.key==='ArrowRight'||ev.key==='ArrowLeft'){ev.preventDefault();moveSlide(slide+(ev.key==='ArrowRight'?1:-1))}
})
let touch
root.addEventListener('touchstart',ev=>{touch=ev.target.closest('.fullmedia')?ev.touches[0]:null},{passive:true})
root.addEventListener('touchend',ev=>{
 if(!touch)return
 const dx=ev.changedTouches[0].clientX-touch.clientX,dy=ev.changedTouches[0].clientY-touch.clientY
 if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy))moveSlide(slide+(dx<0?1:-1))
 touch=null
},{passive:true})
const cmd=(id,name,primary=false)=>`<button class="${primary?'primary':'secondary'}" data-cmd="${id}">${name}</button>`
function actions(p){
 let options=''
 if(kind(p)==='review')options=cmd('approve',icon('check')+' Aprobar',true)+cmd('change','Pedir cambios')
 if(['work','changes'].includes(kind(p)))options=cmd('review',kind(p)==='changes'?'Pasar a revisión final':'Pasar a revisión',true)
 if(kind(p)==='approved')options=cmd('plan',icon('calendar')+' Agendar',true)+cmd('published','Registrar publicación')
 if(kind(p)==='calendar')options=cmd('published','Registrar publicación',true)+cmd('unplan','Quitar de agenda')
 if(['approved','changes'].includes(kind(p)))options+=cmd('undo',kind(p)==='approved'?'Retirar aprobación':'Retirar pedido')
 if(kind(p)==='archive')options=cmd('restore','Recuperar como borrador')
 return `<footer class="cr-dock"><div>${tag(p)}<small>${kind(p)==='calendar'?e(p.when.replace('T',' '))+' · Tashkent':'Publicación manual'}</small></div><div class="actions">${options||cmd('adapt','Crear versión',true)}</div></footer>`
}
function reader(p){
 const related=family(p), m=book.meetings.filter(m=>p.meetingIds.includes(m.id))
 const log=[...(p.log||[])].reverse(),at=selected.findIndex(o=>o.id===p.id)
 const back=previous||'#contenido'
 const social=['ig','x','li'].includes(chan(p)[0])
 return `<section class="cr-reader">
 <div class="cr-bar"><a class="text back" href="${e(back)}">${icon('prev')} Piezas</a>
 <span class="count">${at+1} de ${selected.length}</span>
 <div class="actions">${cmd('note','Comentar')}${!['archive','published'].includes(kind(p))?cmd('edit','Editar'):''}${at>=0&&selected.length>1?buttons('prevPiece','nextPiece'):''}${window.CRReadingMode.button()}</div></div>
 <div id="reading" tabindex="0"><div class="reader"><article>
 <div class="meta">${icon(chan(p)[0])} ${e(sub(p))} · v${p.version||1}</div>
 <h1>${e(p.title)}</h1>
 ${p.angle?`<p class="lead">${e(p.angle)}</p>`:''}
 ${p.next?`<section class="callout"><small>Próximo paso</small>${e(p.next)}</section>`:''}
 <div id="preview">${preview(p)}</div>
 ${p.url?ext(p.url,kind(p)==='published'?'Ver publicación':'Abrir material'):''}
 ${p.body?`<div class="copyhead"><small>${social?'Texto · '+Array.from(p.body).length+' caracteres':p.format==='YouTube'?'Descripción':'Lectura · '+Math.ceil(p.body.split(/\s+/).length/210)+' min'}</small><button data-cmd="copy" class="text">${icon('copy')} Copiar</button></div><div class="prose ${social?'social':''}">${e(p.body)}</div>`:''}
 ${p.outline?`<h2>${chan(p)[0]==='yt'?'Para contar y mostrar':'Notas de producción'}</h2><div class="outline">${e(p.outline)}</div>`:''}
 ${p.credit?`<small class="credit">${e(p.credit)}</small>`:''}
 <div class="actions more-actions">${kind(p)!=='published'?cmd('adapt','Crear versión'):''}${kind(p)==='review'?cmd('undo','Volver a borrador'):''}${kind(p)!=='archive'&&kind(p)!=='published'?cmd('archive','Archivar'):''}<button class="text" data-cmd="history">Ver historial</button></div>
 </article><aside>
 ${m.length||related.length||p.family?`<section class="panel"><h3>${e(p.family||'Origen')}</h3>
 ${m.map(x=>`<a class="task" href="${meet(x)}"><div><small>${fmt(x.date)} · ${e(x.use)}</small><b>${e(x.who)}</b>${e(x.title)}</div>${icon('next')}</a>`).join('')}
 ${related.map(o=>`<a class="task" href="${anchor(o)}"><div><small>${e(o.format)} · ${e(o.stage)}</small><b>${e(o.title)}</b></div>${icon('next')}</a>`).join('')}</section>`:''}
 <section class="panel" id="history"><h3>Comentarios e historial</h3>
 <form id="comment"><textarea name="text" maxlength="4000" required placeholder="Dejá una nota para esta versión" aria-label="Comentario" rows="3"></textarea><button class="secondary">Comentar</button><p role="alert"></p></form>
 ${log.map(l=>`<div class="entry"><small>v${l.version} · ${new Date(l.at).toLocaleString('es-AR',{timeZone:'Asia/Tashkent',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</small><b>${e(l.label)}</b><p>${e(l.text)}</p>${l.prior?`<details><summary>Ver versión anterior</summary><b>${e(l.prior.title)}</b><p>${e(l.prior.body||l.prior.outline)}</p></details>`:''}</div>`).join('')}
 </section></aside></div></div>${actions(p)}</section>`
}
function paint(){
 remember()
 const [page,id,status]=location.hash.slice(1).split('/')
 const libraryMode=page==='contenido'||page==='pieza'
 if(page==='sales'||page?.startsWith('item')){location.replace('/portal/fran?view=sales'+location.hash);return}
 const savedFocus=document.activeElement?.id==='cr-piece-search'
 const pos=document.activeElement?.selectionStart
 const before=item
 item=page==='pieza'?find(id):null
 quote=''
 if(page==='contenido'){
   if(channel!==id)format=''
   channel=channels.some(c=>c[0]===id)?id:'all'
   stage=Object.hasOwn(states,status)||status==='inbox'?status:''
   previous='#contenido/'+channel+(stage?'/'+stage:'')
 }else if(!libraryMode){previous='';channel=stage=query=format='';sideScroll=0}
 if(page==='pieza'&&!previous){
   previous='#contenido'
   if(['review','changes'].includes(kind(item||{}))){stage='inbox';previous='#contenido/all/inbox'}
   else if(item&&kind(item)==='work'){stage='work';previous='#contenido/all/work'}
 }
 if(item&&before?.id!==item.id&&!selected.some(x=>x.id===item.id)&&before){query=format=stage='';channel='all';previous='#contenido'}
 document.querySelectorAll('[data-nav]').forEach(el=>{if(el.dataset.nav===(libraryMode?'content':'home'))el.setAttribute('aria-current','page');else el.removeAttribute('aria-current')})
 root.className=libraryMode?'cr-split'+(page==='pieza'&&item?' reading':''):'cr-overview'
 if(page!=='pieza')window.CRReadingMode.exit()
 root.innerHTML=libraryMode?engine():home()
 if(!item)window.CRReadingMode.exit()
 if(libraryMode){
  const field=root.querySelector('input[type=search]')
  field.id='cr-piece-search'
  const applyFilters=()=>{
    const hash='#contenido/'+$('#channels').value+($('#stages').value?'/'+$('#stages').value:'')
    history.replaceState(null,'',hash)
    $('#rows').scrollTop=0
    paint()
  }
  field.oninput=ev=>{query=ev.target.value;applyFilters()}
  $('#channels').onchange=applyFilters
  $('#stages').onchange=applyFilters
  if($('#format'))$('#format').onchange=ev=>{format=ev.target.value;applyFilters()}
  $('#rows').scrollTop=sideScroll
  if(item){
    $('#reading').scrollTop=positions.get(keyFor(item))?.scroll||0
    const current=$('#rows [aria-current=true]')
    if(current&&!mobile())current.scrollIntoView({block:'nearest'})
    centerSlide()
  }
  if(savedFocus){field.focus({preventScroll:true});field.setSelectionRange(pos,pos)}
 }
 document.title=(item?item.title:libraryMode?'Content Engine':'Inicio')+' · CRUDA / Fran'
 root.setAttribute('aria-busy','false')
 if(route!==location.hash)window.scrollTo(0,0)
 route=location.hash
}
matchMedia('(max-width:760px)').addEventListener('change',()=>{if(book&&!modal.open)paint()})
function show(title,body,save,handler){
 modal.innerHTML=`<form><div class="line"><h2>${title}</h2><button type="button" class="circle" aria-label="Cerrar" data-cmd="close">${icon('close')}</button></div>${body}<footer><p role="alert"></p><div class="line"><button type="button" data-cmd="close">Cancelar</button><button class="primary">${save}</button></div></footer></form>`
 modal.setAttribute('aria-label',title);modal.showModal();modal.scrollTop=0
 modal.querySelector('form').onsubmit=async ev=>{
   ev.preventDefault()
   if(busy)return
   try{await handler(new FormData(ev.currentTarget))}
   catch(err){modal.querySelector('[role=alert]').textContent=err.message}
 }
}
async function commit(row,text=''){
 if(busy)return
 busy=true
 const payload=structuredClone(book),i=payload.pieces.findIndex(x=>x.id===row.id)
 if(i<0)payload.pieces.unshift(row)
 else payload.pieces[i]=row
 document.body.classList.add('saving')
 try{
   const r=await fetch(api,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({book:payload,revision,comment:text?{id:row.id,text}:null})})
   if(r.status===401)throw Error('No se pudo guardar. Recargá y probá de nuevo.')
   const data=await r.json()
   if(!r.ok)throw Error(data.error||'No se guardó. Volvé a intentar.')
   book=window.crBook=data.book;revision=data.revision
   if(modal.open)modal.close()
   if(location.hash!==anchor(row))location.hash=anchor(row)
   else paint()
   notify('Guardado en el portal')
 }finally{busy=false;document.body.classList.remove('saving')}
}
function edit(mode){
 const editing=mode==='edit',adapt=mode==='adapt'
 const p=(editing||adapt)?item:{}
 const currentMeeting=new URLSearchParams(location.search).get('meeting')
 const attach=new URLSearchParams(location.search).get('attach')
 const picked=[...(p.meetingIds||[]),currentMeeting,attach]
 const defaultFormat=channels.find(c=>c[0]===channel)?.[2][0]
 const initial=p.format||format||defaultFormat||'Artículo'
 const stageList=states.work
 const field=(k,label,limit,rows=0,value=p[k]||'',type='text')=>`<label>${label}${rows?`<textarea name="${k}" rows="${rows}" maxlength="${limit}">${e(value)}</textarea>`:`<input type="${type}" name="${k}" maxlength="${limit}" value="${e(value)}" ${k==='title'?'required':''}>`}</label>`
 const options=(list,v)=>list.map(x=>`<option ${v===x?'selected':''}>${e(x)}</option>`).join('')
 const start=editing&&stageList.includes(p.stage)?p.stage:editing&&['approved','review','calendar'].includes(kind(p))?'En revisión':editing?'En desarrollo':'Idea'
 const head=field('title','Título',220)+`<div class="pair"><label>Formato<select name="format">${options([...channels.flatMap(c=>c[2]),'Otra'],initial)}</select></label><label>Etapa<select name="stage">${options([...stageList,'En revisión'],start)}</select></label></div>`
 show(editing?'Editar pieza':adapt?'Nueva versión por canal':'Nueva pieza',head+
 (editing&&['approved','calendar','review','changes'].includes(kind(p))?'<p class="quiet">Al guardar, esta versión queda pendiente de una nueva aprobación.</p>':'')+
 field('family','Tema común a las versiones',180,0,p.family||(adapt?p.id:''))+field('language','Idioma',10,0,p.language||'ES')+
 field('body','Texto, descripción o guion',65000,8)+
 field('angle','Pregunta o enfoque',1800,2)+field('outline','Qué contar y mostrar',8000,4)+field('next','Próximo paso',500)+
 `<details ${art(p).length?'open':''}><summary>Imágenes, video y enlace</summary>${field('media','Material en orden · un enlace HTTPS o referencia por línea',16000,3)}
 <label>Agregar imágenes · hasta 3 MB por archivo<input type="file" accept="image/jpeg,image/png,image/webp" multiple id="files"></label><small id="uploaded"></small>
 ${field('url','Enlace a la pieza',900,0,editing?p.url||'':'','url')}</details>
 <details ${currentMeeting||attach||p.meetingIds?.length?'open':''}><summary>Reuniones de origen · opcional</summary><div class="checks">${book.meetings.map(m=>`<label><input type="checkbox" name="meetingIds" value="${m.id}" ${picked.includes(m.id)?'checked':''}>${e(m.who)} · ${fmt(m.date)} · ${e(m.title)}</label>`).join('')}</div></details>`,'Guardar',async d=>{
 const row={...(editing?p:{}),...Object.fromEntries(Array.from(d,([k,v])=>[k,v.trim()])),meetingIds:d.getAll('meetingIds'),id:editing?p.id:crypto.randomUUID()}
 if(!row.title)throw Error('Escribí un título.')
 if(row.url&&!/^https:\/\//i.test(row.url))throw Error('Usá un enlace HTTPS.')
 if(row.stage==='En revisión'&&!row.body&&!row.outline&&!row.url&&!row.media)throw Error('Agregá el texto o el material para revisar.')
 if(editing && row.when)row.when=''
 if(adapt&&!row.family)row.family=p.family||p.id
 await commit(row)
 })
 $('#files').onchange=async ev=>{
 const btn=modal.querySelector('footer .primary'), ta=modal.querySelector('[name=media]'),status=$('#uploaded')
 btn.disabled=true
 try{for(const file of ev.target.files){
   status.textContent='Subiendo '+file.name
   const r=await fetch('/portal/api/media',{method:'POST',body:file})
   if(!r.ok)throw Error('Usá una imagen PNG, JPEG o WebP de hasta 3 MB.')
   ta.value=[ta.value.trim(),(await r.json()).id].filter(Boolean).join('\n')
   status.textContent='Imágenes cargadas · '+ta.value.split('\n').length
 }}catch(err){status.textContent=err.message}finally{btn.disabled=false}
 }
}

document.addEventListener('click',async ev=>{
 const b=ev.target.closest('button')
 if(!b||busy)return
 if(b.hasAttribute('data-reading-toggle')&&item){
  if(b.getAttribute('aria-pressed')==='true'){
   history.replaceState(null,'',anchor(item));route=location.hash;root.classList.add('reading')
  }
  return
 }
 if(b.hasAttribute('data-slide'))return moveSlide(Number(b.dataset.slide))
 if(b.hasAttribute('data-filter')){
  location.hash='#contenido/'+(channel||'all')+(b.dataset.filter?'/'+b.dataset.filter:'');return
 }
 const cmd=b.dataset.cmd
 if(!cmd)return
 try{
  if(cmd==='close'){modal.close();return}
  if(cmd==='clear'){query=format='';location.hash='#contenido';paint()}
  if(cmd==='lastIdea'||cmd==='nextIdea'){feature+=cmd==='lastIdea'?-1:1;$('#feature').innerHTML=featureCard()}
  if(cmd==='new'||cmd==='edit'||cmd==='adapt')return edit(cmd)
  if(!item)return
  const p=item
  if(cmd==='copy'){await navigator.clipboard.writeText(p.body);notify('Texto copiado')}
  if(cmd==='last'||cmd==='next')return moveSlide((slide+art(p).length+(cmd==='last'?-1:1))%art(p).length)
  if(cmd==='zoom'){
    modal.innerHTML=`<div class="line"><b>Lámina ${slide+1} de ${art(p).length}</b><button class="secondary" data-cmd="close">Cerrar</button></div><img class="zoom" src="${e(src(art(p)[slide]))}" alt="Lámina ampliada">`
    modal.setAttribute('aria-label','Lámina ampliada');modal.showModal();return
  }
  if(cmd==='history')return $('#history').scrollIntoView({block:'start'})
  if(cmd==='prevPiece'||cmd==='nextPiece'){
   const i=selected.findIndex(o=>o.id===p.id)
   location.hash=anchor(selected[(i+selected.length+(cmd==='nextPiece'?1:-1))%selected.length])
  }
  if(cmd==='change'||cmd==='note')return note(p,cmd==='change')
  if(cmd==='plan'||cmd==='published'){
    const plan=cmd==='plan'
    return show(plan?'Agendar publicación':'Registrar publicación',`<label>Fecha y hora · Tashkent<input type="datetime-local" required name="when" value="${e(p.when||'')}"></label>
     ${plan?'':`<label>Enlace publicado<input type="url" name="url" required value="${e(p.url)}" pattern="https://.+"></label>`}<p class="quiet">Este registro es interno. No se envía a ninguna red.</p>`,'Guardar',d=>commit({...p,stage:plan?'Programada':'Publicada',when:d.get('when'),url:d.get('url')||p.url}))
  }
  if(cmd==='review'&&!(p.body||p.outline||p.url||p.media))return notify('Agregá material antes de pasar a revisión.')
  const stage={review:'En revisión',approve:'Aprobada',undo:p.stage==='En revisión'?'En desarrollo':'En revisión',archive:'Archivada',restore:'En desarrollo',unplan:'Aprobada'}[cmd]
  if(stage)await commit({...p,stage,...(cmd==='unplan'?{when:''}:{})})
 }catch(err){notify(err.message)}
})
modal.oncancel=ev=>{if(busy)ev.preventDefault()}
root.onsubmit=async ev=>{
 ev.preventDefault()
 const f=ev.target,text=f.elements.text.value.trim()
 if(!text)return
 try{await commit({...item},text)}catch(err){f.querySelector('[role=alert]').textContent=err.message}
}
async function load(){
 const r=await fetch(api,{cache:'no-store'})
 if(!r.ok)throw Error()
 const data=await r.json()
 book=window.crBook=data.book;revision=data.revision
 paint()
 window.addEventListener('hashchange',paint)
 window.addEventListener('pageshow',ev=>{if(ev.persisted&&!modal.open)location.reload()})
 const params=new URLSearchParams(location.search)
 if(params.has('attach')&&item){edit('edit');history.replaceState(null,'','/portal/fran'+location.hash)}
 if(params.has('meeting')||params.has('new')){
   edit('new');history.replaceState(null,'','/portal/fran#contenido')
 }
}
load().catch(()=>{root.innerHTML='<p>No se pudo abrir el contenido. <a href="/portal/fran">Reintentar</a></p>'})
})()
