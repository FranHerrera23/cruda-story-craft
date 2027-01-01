(() => {
  const $=s=>document.querySelector(s), root=$('#root'), modal=$('dialog')
  const api='/portal/api/meetings'
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
  const plain=s=>String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
  const date=s=>new Date(s+'T12:00:00Z').toLocaleDateString('es-AR',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
  const info={call:['Realizada','Agendada','Cancelada'],state:['TBD','Por revisar','Documentada','Archivada'],use:['Privada','Solo anónimo','Uso acordado'],format:['YouTube','Reel','Short','LinkedIn','X','Ensayo','Carrusel','Otra'],stage:['Idea','En desarrollo','Para grabar','Grabada','En revisión','Cambios pedidos','Aprobada','Programada','Publicada','Archivada']}
  const url=(href,label)=>`<a class="ext" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`
  const tag=(label,hot=false)=>`<span class="tag${hot?' hot':''}">${esc(label)}</span>`
  const group=(name,text)=>text?`<section><h3>${name}</h3><p>${esc(text)}</p></section>`:''
  const related=m=>book.pieces.filter(p=>p.meetingIds.includes(m.id))
  const sources=p=>book.meetings.filter(m=>p.meetingIds.includes(m.id))
  let book, revision, pieces=false, current='', filter='', query='', detailOpen=false, saving=false, timer
  const data=()=>pieces?book.pieces.filter(p=>p.meetingIds.length):book.meetings
  const notify=text=>{clearTimeout(timer);$('#notice').textContent=text;timer=setTimeout(()=>$('#notice').textContent='',3300)}
  function marks(m) {
    if(!m.moments)return ''
    const lines=m.moments.split('\n').filter(Boolean).map(line=>{
      const t=line.match(/^((?:\d+:)?\d+:[0-5]\d)\s*(.*)$/)
      if(!t || !/^https:\/\/app\.fireflies\.ai\/view\//i.test(m.url))return `<li>${esc(line)}</li>`
      const link=new URL(m.url)
      link.searchParams.set('t',t[1].split(':').reduce((n,x)=>n*60+Number(x),0))
      return `<li>${url(link.href,t[1])}<span>${esc(t[2])}</span></li>`
    }).join('')
    return `<section><h3>Momentos para volver a escuchar</h3><ul>${lines}</ul></section>`
  }
  function linkRow(o,toPiece) {
    const meta=toPiece?o.format+' · '+o.stage:date(o.date)+' · '+o.use
    return `<button class="related" data-go="${toPiece?'p':'m'}/${o.id}"><span><small>${esc(meta)}</small>${esc(toPiece?o.title:o.who+' · '+o.title)}</span>→</button>`
  }
  function details(o) {
    if(!o)return '<div class="empty">No hay resultados con estos filtros.</div>'
    const m=!pieces
    const meta=m?[date(o.date),o.project,o.call].filter(Boolean).join(' · '):o.format
    const head=`<div class="bar"><span>${tag(m?o.state:o.stage,['TBD','Para grabar'].includes(o.state||o.stage))} ${m?tag(o.use):''}</span></div>
      <p class="meta">${esc(meta)}</p><h2>${esc(m?o.who:o.title)}</h2>${m?`<p class="subject">${esc(o.title)}</p>`:''}`
    const next=o.next?`<aside><h3>Próximo paso</h3>${esc(o.next)}</aside>`:''
    if(m){
      const links=related(o)
      return head+next+group('Qué pasó y qué decidimos',o.summary)+`<section><h3>Cómo quedó documentada</h3><p>${esc(o.source||'Fuente por confirmar')}</p>${o.url?url(o.url,'Abrir fuente'):''}${o.phone?`<p class="phone">Celular · ${esc(o.phone)}</p>`:''}</section>`+marks(o)+
        `<section><div class="bar"><h3>Piezas · ${links.length}</h3>${o.state==='TBD'?'<button class="secondary" data-action="piece">+ Crear pieza</button>':''}</div>
        ${links.map(p=>linkRow(p,true)).join('')||'<p class="muted">Sin piezas vinculadas.</p>'}${book.pieces.some(p=>!p.meetingIds.includes(o.id))?'<button class="attach" data-action="attach">Vincular a una pieza existente</button>':''}</section>`
    }
    return head+next+group('La pregunta',o.angle)+group('Para contar y mostrar',o.outline)+(o.url?url(o.url,'Abrir pieza'):'')+
      `<section><h3>Reuniones de origen · ${o.meetingIds.length}</h3>${sources(o).map(x=>linkRow(x,false)).join('')}<p class="muted">Revisá qué podés usar de cada fuente antes de compartir.</p></section>`
  }
  function results() {
    const rows=data().filter(o=>{
      const state=o.stage||o.state
      if(filter==='Pendientes'? !['TBD','Por revisar'].includes(state) : filter==='Sin pieza'?state==='Archivada'||related(o).length : filter?state!==filter:state==='Archivada')return false
      const rel=pieces?sources(o):related(o)
      return !query||plain([...Object.values(o),...rel.flatMap(x=>[x.title,x.who,x.project])].join(' ')).includes(plain(query))
    })
    if(!rows.some(o=>o.id===current))current=rows[0]?.id||''
    $('#list').innerHTML=rows.map(o=>`<button class="row" data-id="${o.id}" aria-current="${o.id===current}"><span class="bar"><small>${esc(pieces?o.format:date(o.date))}</small>${tag(o.state||o.stage,['TBD','Para grabar'].includes(o.state||o.stage))}</span>
      <strong>${esc(pieces?o.title:o.who)}</strong><small>${esc(pieces?sources(o).map(m=>m.who).filter((v,i,a)=>a.indexOf(v)===i).join(' · '):[o.project,o.title].filter(Boolean).join(' · '))}</small>${pieces?'':`<small>${esc(o.call)} · ${related(o).length} pieza${related(o).length===1?'':'s'}</small>`}</button>`).join('')||'<p class="empty">Sin resultados.</p>'
    const obj=rows.find(o=>o.id===current),index=rows.indexOf(obj)
    const prev=rows[index-1],next=rows[index+1]
    if(!obj)window.CRReadingMode.exit()
    $('#detail').innerHTML=obj?`<div class="cr-bar"><button class="back" data-action="back">‹ Lista</button><span class="count">${index+1} de ${rows.length}</span><div class="actions"><button data-action="edit">${pieces?'Abrir pieza':'Editar'}</button><button aria-label="Anterior" ${prev?'data-jump="'+prev.id+'"':'disabled'}>‹</button><button aria-label="Siguiente" ${next?'data-jump="'+next.id+'"':'disabled'}>›</button>${window.CRReadingMode.button()}</div></div>
    <div class="cr-scroll"><div class="meeting-doc">${details(obj)}</div></div>
    <div class="cr-dock"><div><small>${pieces?'Contenido':obj.use}</small></div><div class="actions">${pieces?'<button class="main" data-action="edit">Abrir en Content Engine</button>':`${obj.salesId?`<a class="profile-link" href="/portal/fran?view=sales&person=${esc(obj.salesId)}#sales">Ver contacto ↗</a>`:''}${obj.state==='TBD'?'<button class="main" data-action="summary">Completar resumen</button>':'<button class="main" data-action="piece">+ Crear pieza</button>'}`}</div></div>`:'<p class="empty">Sin resultados.</p>'
    if(detailOpen&&!pieces&&current)history.replaceState(null,'','#'+current)
    else if(location.hash)history.replaceState(null,'',location.pathname+location.search)
    $('#panes').classList.toggle('reading',detailOpen&&!!current)
  }
  function render(){
    const pending=book.meetings.filter(m=>['TBD','Por revisar'].includes(m.state)).length
    const ready=book.pieces.filter(p=>p.meetingIds.length&&p.stage==='Para grabar').length
    const filters=pieces?info.stage:['Pendientes',...info.state,'Sin pieza']
    root.innerHTML=`<div id="panes" class="cr-split"><div class="index cr-index"><div class="cr-sidehead"><h1>Meetings</h1><button class="main" data-action="add">+ Nueva ${pieces?'pieza':'reunión'}</button></div>
      <div class="modes" role="group" aria-label="Vistas de reuniones">${[[false,'Reuniones',book.meetings.filter(m=>m.state!=='Archivada').length,''],[false,'Pendientes',pending,'Pendientes'],[true,'Piezas',book.pieces.filter(p=>p.meetingIds.length&&p.stage!=='Archivada').length,''],[true,'Para grabar',ready,'Para grabar']].map(([tab,label,n,f])=>`<button data-tab="${tab?'p':'m'}" data-filter="${f}" aria-pressed="${pieces===tab&&(filter===f||(!f&&!['Pendientes','Para grabar'].includes(filter)))}">${label} <b>${n}</b></button>`).join('')}</div>
      <div class="tools"><input type="search" aria-label="Buscar" placeholder="Buscar en ${pieces?'piezas':'reuniones'}" value="${esc(query)}"><select aria-label="Estado" id="filter"><option value="">Activas</option>${filters.map(x=>`<option ${filter===x?'selected':''}>${x}</option>`).join('')}</select></div><div id="list"></div></div><article id="detail"></article></div>`
    $('input[type=search]').oninput=e=>{query=e.target.value;results()}
    $('#filter').onchange=e=>{filter=e.target.value;results()}
    results()
  }
  function go(tab,id='',f=''){
    if(!id)window.CRReadingMode.exit()
    pieces=tab==='p';current=id;filter=f;query='';detailOpen=!!id
    if(data().find(o=>o.id===id && (o.stage||o.state)==='Archivada'))filter='Archivada'
    render();window.scrollTo(0,0)
    $('#list [aria-current=true]')?.scrollIntoView({block:'nearest'})
  }
  let directory
  async function people(){
    if(!directory){
      const r=await fetch('/portal/api/directory',{cache:'no-store'})
      if(!r.ok)throw Error()
      directory=(await r.json()).directory.people.map(({id,name,company})=>({id,name,company})).sort((a,b)=>a.name.localeCompare(b.name))
    }
    return directory
  }
  function edit(existing,person){
    const o=existing||{date:new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tashkent'}).format(new Date()),who:person?.name,project:person?.company,salesId:person?.id}
    const field=(key,label,size,required=false,kind='text',hint='')=>{
      const attrs=`name="${key}" ${required?'required':''} maxlength="${size}" placeholder="${esc(hint)}"`
      return `<label>${label}${required?' *':''}${info[key]?`<select name="${key}">${info[key].map(v=>`<option ${o[key]===v?'selected':''}>${v}</option>`).join('')}</select>`:kind==='area'?`<textarea ${attrs} rows="${size>1800?5:3}">${esc(o[key])}</textarea>`:`<input type="${kind}" ${attrs} value="${esc(o[key])}">`}</label>`
    }
    const pair=(a,b)=>`<div class="pair">${a}${b}</div>`
    const body=
      `<label>Contacto de Sales · opcional<select name="salesId" disabled><option>Cargando contactos…</option></select></label>`+
      pair(field('who','Con quién',140,true),field('project','Proyecto',160))+
      field('title','Tema de la reunión',220,true)+pair(field('date','Fecha',10,true,'date'),field('call','Reunión'))+
      pair(field('state','Documentación'),field('use','Uso del material'))+
      field('source','Fuentes y faltantes',500,false,'text','Ej. resumen de Fran + Fireflies')+
      field('url','Enlace a la fuente',900,false,'url','https://…')+field('phone','Toma del celular',300,false,'text','Nombre del archivo y minuto local')+
      field('summary','Qué pasó y qué decidimos',8000,false,'area','Separá lo que pasó de lo que te quedó dando vueltas.')+
      field('moments','Momentos de la fuente · uno por línea',8000,false,'area','02:18 Qué dijo o qué cambió')
    modal.innerHTML=`<form><div class="bar"><h2>${existing?'Editar':'Nueva'} reunión</h2><button type="button" data-close aria-label="Cerrar">✕</button></div>${body}${field('next','Próximo paso',500)}<div class="save"><p role="alert"></p><div class="bar"><button type="button" data-close>Cancelar</button><button class="main" type="submit">Guardar</button></div></div></form>`
    modal.setAttribute('aria-label',modal.querySelector('h2').textContent)
    modal.showModal();modal.scrollTop=0
    const menu=modal.querySelector('[name=salesId]')
    people().then(list=>{
      if(!menu.isConnected)return
      menu.innerHTML='<option value="">Sin vincular</option>'
      if(o.salesId&&!list.some(p=>p.id===o.salesId))menu.add(new Option(o.who,o.salesId))
      for(const p of list)menu.add(new Option([p.name,p.company].filter(Boolean).join(' · '),p.id))
      menu.value=o.salesId||'';menu.disabled=false
      menu.onchange=()=>{
        const p=list.find(x=>x.id===menu.value)
        if(!p)return
        const fields=menu.form.elements
        if(!fields.who.value)fields.who.value=p.name
        if(!fields.project.value)fields.project.value=p.company||''
      }
    }).catch(()=>{menu.innerHTML='<option>Contactos no disponibles</option>'})
    modal.querySelector('form').onsubmit=async e=>{
      e.preventDefault()
      if(saving)return
      const form=e.currentTarget, fields=new FormData(form), show=msg=>form.querySelector('[role=alert]').textContent=msg
      const row=Object.fromEntries(Array.from(fields,([k,v])=>[k,v.trim()]))
      if(!fields.has('salesId')&&existing?.salesId)row.salesId=existing.salesId
      if(!row.salesId)delete row.salesId
      row.id=o.id||crypto.randomUUID()
      if(row.state==='Documentada' &&(!row.source||!row.summary))return show('Para marcarla como documentada, agregá la fuente y el resumen.')
      if(row.url&&!/^https:\/\//i.test(row.url))return show('Usá un enlace que empiece con https://')
      const next=structuredClone(book), rows=next.meetings
      if(existing)rows[rows.findIndex(x=>x.id===row.id)]=row
      else rows.unshift(row)
      next.meetings.sort((a,b)=>b.date.localeCompare(a.date))
      saving=true;show('');form.querySelector('[type=submit]').disabled=true
      try{
        const r=await fetch(api,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision,book:next})})
        const result=await r.json()
        if(!r.ok)return show(result.error||'No se guardó. Reintentá.')
        book=window.crBook=result.book||next;revision=result.revision;modal.close();go('m',row.id);notify('Guardado en tu portal privado.')
      }catch{show('No se pudo confirmar el guardado. Conservá tus notas y revisá la conexión.')}
      finally{saving=false;form.querySelector('[type=submit]').disabled=false}
    }
  }
  modal.oncancel=e=>{if(saving)e.preventDefault()}
  modal.onclick=e=>{
    if(!saving&&e.target.closest('[data-close]'))modal.close()
    const id=e.target.closest('[data-link]')?.dataset.link
    if(id)location.href='/portal/fran?attach='+current+'#pieza/'+id
  }
  root.onclick=e=>{
    const d=e.target.closest('button')?.dataset
    if(!d)return
    if('readingToggle' in d){
      detailOpen=true;$('#panes').classList.add('reading')
      if(!pieces&&current)history.replaceState(null,'','#'+current)
      return
    }
    if(d.tab)return go(d.tab,'',d.filter)
    if(d.go?.startsWith('p/'))return location.href='/portal/fran#pieza/'+d.go.slice(2)
    if(d.go)return go(...d.go.split('/'))
    if(d.action==='summary'){edit(data().find(o=>o.id===current));modal.querySelector('[name=summary]').focus();return}
    if(d.jump){current=d.jump;detailOpen=true;results();$('#list [aria-current=true]')?.scrollIntoView({block:'nearest'});return}
    if(d.id){
      if(pieces)return location.href='/portal/fran#pieza/'+d.id
      current=d.id;detailOpen=true;results()
      $('#list [aria-current=true]')?.scrollIntoView({block:'nearest'})
      if(matchMedia('(max-width:760px)').matches)window.scrollTo(0,0)
      return
    }
    if(d.action==='back'){window.CRReadingMode.exit();detailOpen=false;results();$('#list [aria-current=true]')?.scrollIntoView({block:'center'})}
    if(d.action==='add')return pieces?location.href='/portal/fran?new=1#contenido':edit()
    if(d.action==='edit')return pieces?location.href='/portal/fran#pieza/'+current:edit(data().find(o=>o.id===current))
    if(d.action==='piece')return location.href='/portal/fran?meeting='+current+'#contenido'
    if(d.action==='attach'){
      modal.innerHTML='<div class="bar"><h2>Elegí una pieza</h2><button data-close>Cerrar</button></div>'+book.pieces.filter(p=>!p.meetingIds.includes(current)&& !["Publicada","Archivada"].includes(p.stage)).map(p=>`<button class="related" data-link="${p.id}">${esc(p.title)} →</button>`).join('')
      modal.setAttribute('aria-label','Elegí una pieza');modal.showModal()
    }
  }
  window.addEventListener('hashchange',()=>{if(book)go('m',location.hash.slice(1))})
  window.addEventListener('pageshow',ev=>{if(ev.persisted&&!modal.open)location.reload()})
  fetch(api,{cache:'no-store'}).then(async r=>{
    if(!r.ok)throw Error()
    const data=await r.json()
    revision=data.revision;book=window.crBook=data.book
    book.meetings.sort((a,b)=>b.date.localeCompare(a.date))
    if(location.hash==='#pendientes'){go('m','','Pendientes');return}
    const contact=new URLSearchParams(location.search).get('sales')
    if(contact){
      render()
      history.replaceState(null,'','/portal/fran/meetings')
      try{
        const p=(await people()).find(x=>x.id===contact)
        if(p)edit(null,p)
        else notify('No se encontró el contacto.')
      }catch{notify('No se pudo cargar el contacto.')}
      return
    }
    const id=location.hash.slice(1)
    if(id&&book.meetings.some(m=>m.id===id))go('m',id);else render()
  }).catch(()=>{root.innerHTML='<p>No se pudieron cargar tus reuniones. <a class="ext" href="/portal/fran/meetings">Volver a entrar</a></p>'})
})()
