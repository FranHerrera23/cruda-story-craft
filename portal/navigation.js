(()=>{
 const prefix='/portal/fran', nav=document.getElementById('cr-nav')
 const palette=document.createElement('dialog')
 palette.id='cr-lookup'
 palette.setAttribute('aria-label','Buscar en el portal')
 window.addEventListener('DOMContentLoaded',()=>document.body.append(palette))
 const normal=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
 let people,research,loading
 async function read(url){
   const r=await fetch('/portal/api/'+url,{cache:'no-store'})
   if(!r.ok)throw Error()
   return r.json()
 }
 async function lookup(){
  if(document.querySelector('dialog[open]'))return
  palette.innerHTML='<div><input type="search" autocomplete="off" aria-label="Buscar en el portal" placeholder="Buscar contenido, research o contactos"><button aria-label="Cerrar búsqueda">Cerrar</button></div><section></section><small role="status">Buscando…</small>'
  const field=palette.querySelector('input'), list=palette.querySelector('section'), status=palette.querySelector('small')
  palette.querySelector('button').onclick=()=>palette.close()
  palette.showModal();field.focus()
  let book=window.crBook,errors=0
  const entries=()=>[
   ...Array.from(nav.querySelectorAll('[data-nav]'),el=>['Sección',el.textContent,el.href,'']),
   ...(book?.pieces||[]).map(p=>[p.format+' · '+p.stage,p.title,prefix+'#pieza/'+p.id,[p.body,p.family,p.angle,p.outline].join(' ')]),
   ...(book?.meetings||[]).map(m=>['Meetings · '+m.date,m.who+' · '+m.title,prefix+'/meetings#'+m.id,[m.summary,m.project,m.moments].join(' ')]),
   ...(research?.collections||[]).flatMap(c=>[['Biblioteca',c.short,prefix+'/research#/leer/'+c.id+'/resumen',c.description],...c.docs.map(d=>['Biblioteca · '+c.short,d.title,prefix+'/research#/leer/'+c.id+'/'+d.id,d.description])]),
   ...(people||[]).map(p=>['Sales',p.name+(p.company?' · '+p.company:''),prefix+'?view=sales&person='+encodeURIComponent(p.id)+'#sales',p.role||''])
  ]
  function results(){
    let q=normal(field.value.trim())
    const r=entries().map(([label,title,url,more])=>({label,title,url,score:normal(title).includes(q)?0:normal(label+' '+more).includes(q)?1:2})).filter(o=>o.score<2).sort((a,b)=>a.score-b.score)
    list.replaceChildren()
    for(const {label,title,url} of (q?r:r.slice(0,4))){
      const a=document.createElement('a'),small=document.createElement('small'),b=document.createElement('b')
      a.href=url;small.textContent=label;b.textContent=title
      a.append(small,b);a.onclick=()=>palette.close();list.append(a)
    }
    status.textContent=(q?(r.length?r.length+' resultados':'Sin resultados'):'↑ ↓ para navegar · Enter para abrir')+(errors?' · Algunas fuentes no están disponibles':'')
  }
  field.oninput=results
  palette.onkeydown=e=>{
    e.stopPropagation()
    if(e.key==="Escape"){e.preventDefault();palette.close();return}
    const all=Array.from(list.querySelectorAll('a')),i=all.indexOf(document.activeElement)
    if(!all.length)return
    if(e.key==='Enter'&&field===document.activeElement){e.preventDefault();all[0].click()}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();(e.key==='ArrowDown'?all[i+1]||field:i===-1?all.at(-1):all[i-1]||field).focus()}
  }
  results()
  await Promise.all([!research&&fetch(prefix+'/research/data?index=1',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>research=d).catch(()=>errors++),!book&&read('meetings').then(d=>book=d.book).catch(()=>errors++),!people&&read('directory').then(d=>people=d.directory.people.map(({name,id,company,role})=>({name,id,company,role}))).catch(()=>errors++)])
  if(field.isConnected&&palette.open)results()
 }
 nav.querySelector('#cr-search').onclick=lookup
 document.addEventListener('keydown',ev=>{
  if((ev.metaKey||ev.ctrlKey)&&ev.key.toLowerCase()==='k'){ev.preventDefault();lookup();return}
  if(ev.metaKey||ev.ctrlKey||ev.altKey||ev.shiftKey||document.querySelector('dialog[open]')||ev.target.closest('input,textarea,select,[contenteditable],form,details[open]')||!['j','k'].includes(ev.key))return
  const rows=[...document.querySelectorAll('#rows .piece,#list .row,.people-list [data-person]')]
  const i=rows.findIndex(r=>r.getAttribute('aria-current')==='true')
  const target=rows[i+(ev.key==='j'?1:-1)]
  if(target&&i>=0){ev.preventDefault();target.click()}
 })
})()
