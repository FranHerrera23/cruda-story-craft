// Included only for the M2Develop client. All state and decisions use the portal's existing handlers.
clientDesk = (() => {
 const channels=[['Website','Articles'],['Instagram','IG Carousels'],['IG Reels','IG Reels'],['LinkedIn','LinkedIn'],['X','X'],['Hull Notes','Hull Notes']]
 const icons={
  Website:'M5 3h14v18H5z M9 8h6M9 12h6M9 16h4',
  Instagram:'M8 3h8q5 0 5 5v8q0 5-5 5H8q-5 0-5-5V8q0-5 5-5 M16 12a4 4 0 1 1-8 0a4 4 0 0 1 8 0 M17.5 6.5h.01',
  'IG Reels':'M3 8h18M3 8V6q0-3 3-3h12q3 0 3 3v12q0 3-3 3H6q-3 0-3-3z M7 3l3 5M13 3l3 5M10 12l5 3-5 3z',
  LinkedIn:'M3 3h18v18H3z M7.5 10v7M7.5 7v.2M11.5 10v7M11.5 13a3 3 0 0 1 6 0v4',
  X:'M3 3h5l13 18h-5z M3 21l7.7-8.2M13.4 10l6.5-7',
  'Hull Notes':'M3 5h18v14H3Z M3 6l9 7 9-7',
  overview:'M3 10l9-7 9 7v10h-6v-7H9v7H3Z',calendar:'M3 5h18v16H3zM7 3v4M17 3v4M3 10h18M8 15h2',
  meetings:'M3 6h12v12H3z M15 10l6-3v10l-6-3',sales:'M2 19v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1 M12.5 7a3.5 3.5 0 1 1-7 0a3.5 3.5 0 0 1 7 0 M16 4a3 3 0 0 1 0 6m2 4q4 1 4 5',
  search:'M16 10a6 6 0 1 1-12 0a6 6 0 1 1 12 0 M15 15l6 6',arrow:'M5 12h14m-6-6 6 6-6 6',
  history:'M4 6v5h5M4 11a8.5 8.5 0 1 1 1 6M12 7v5l3 2'
 }
 const ico=k=>`<svg class="ln" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="${icons[k]||icons.Website}"/></svg>`
 const nav=[['overview','Home'],['calendar','Calendar'],['meetings','Meetings'],['sales','Sales']]
 const link=(dest,body,style='',attrs='')=>`<a href="#${encodeURIComponent(dest)}" data-go="${esc(dest)}" class="${style}" ${attrs}>${body}</a>`
 const channelName=c=>channels.find(([key])=>key===c)?.[1]||c
 const plan=i=>i.kind==='Editorial plan'
 const part=(i,c)=>!i.sales&&!plan(i)&&(i.channel===c||(c==='X'&&i.xPost))
 const waiting=i=>canAct(i)&&i.status==='Needs approval'&&!i.publication&&!i.publicationSchedule
 const identify=i=>i.sales?'Sales':plan(i)?'Calendar':i.xPost?'LinkedIn + X':channelName(i.channel)
 const label=i=>i.publication?'Published':i.publicationSchedule?(i.publicationSchedule.network==='LinkedIn'?'LinkedIn scheduled · X pending':'Scheduled'):waiting(i)?(i.reviewStage==='final'?'Final review':'First review'):i.status==='Needs input'?'Your input':contentGroup(i)==='approved'?'Approved':i.status==='Drafting'?'With Fran':stateText(i)
 const labelOf=i=>i.sales?i.name||i.title:i.title
 const order=(a,b)=>Number(b.reviewStage==='final')-Number(a.reviewStage==='final')||sortDate(a,b)
 const stage=i=>waiting(i)?'pending':i.status==='Needs input'?'input':contentGroup(i)
 const stages=[['pending','To review'],['input','Your input'],['changes','Changes requested'],['approved','Approved'],['scheduled','Scheduled'],['live','Published'],['other','Other work']]
 const searchString=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
 const searchable=i=>searchString([i.title,i.kind,i.name,i.company,i.role,i.caption,i.post,i.xPost,i.series,i.excerpt,i.channel,i.activityNote].join(' '))
 
 let channel='',filter='',query='',parent='',current='',list=[],pos=0,scrollKey=''
 const positions=new Map()
 const lookup=document.createElement('dialog')
 lookup.id='cr-lookup';lookup.setAttribute('aria-label','Search');document.body.append(lookup)
 const findItem=id=>items().find(i=>i.id===id)
 const focusItem=i=>i.sales&&i.recordType==='Person'?'person:'+i.id:'item:'+i.id
 function shell(active,body){
  return `<header id="cr-nav"><div class="cr-wrap">${link('overview','CRUDA<span>/</span><strong>M2Develop</strong>','cr-brand')}
   <nav aria-label="Main">${nav.map(([k,title])=>link(k,ico(k)+title,'',active===k?'aria-current="page"':'')).join('')}</nav>
   <div class="cr-user"><button id="cr-search" aria-label="Search">${ico('search')}<span>Search</span><kbd>⌘ K</kbd></button><span class="av" title="Ryan">R</span></div>
   </div></header>${body}`
 }
 function tile(c,name,all){
  const group=all.filter(i=>part(i,c)),pending=group.filter(waiting).sort(order),first=pending[0]
  const more=group.filter(i=>i.status==='Needs input'&&canAct(i))
  const shared=c==='X'&&pending.every(i=>i.xPost)
  const action=first?(shared?'View with LinkedIn':pending.length+' to review'):more.length?'View request':'View work'
  return link('ch:'+c,`<div class="ry-name">${ico(c)}<h2>${name}</h2></div>
   <div class="ry-hint">${first?esc(first.title):more.length?esc(more[0].title):'Nothing to approve'}</div>
   <div class="ry-open">${first&&!shared?'<i></i>':''}${action} ${ico('arrow')}</div>`,'ry-tile',`data-channel="${c}"`)
 }
 const simple=(dest,title,small,icon)=>link(dest,`${ico(icon)}<div><b>${esc(title)}</b><small>${esc(small)}</small></div>${ico('arrow')}`,'ry-row')
 function home(){
  const all=items(),pieces=all.filter(i=>!i.sales),n=pieces.filter(waiting).length
  const peeps=all.filter(i=>i.recordType==='Person'),meet=peeps.filter(salesViews[0][2])
  const ready=meet.filter(i=>i.meetingQueue==='coordinate'&&!i.taken).length
  const pairs=pieces.filter(i=>i.xPost&&waiting(i)).length
  const input=toInput(pieces)
  return `<main class="ry-home">
    <div class="ry-title"><div><h1>Hi, Ryan.</h1><p>${n?`You have <b>${n} ${n===1?'item':'items'}</b> to review.`:'You’re up to date.'}</p></div>${link('history',ico('history')+'History','ry-history')}</div>
    <div class="ry-grid">${channels.map(([c,name])=>tile(c,name,all)).join('')}</div>
    ${pairs?`<p class="ry-pair">${pairs===1?'One post goes':pairs+' posts go'} on both LinkedIn and X. Approve each pair once.</p>`:''}
    <div class="ry-lower"><section><h2>People</h2>
    ${simple('meetings','Meetings',ready?ready+' ready to set up':meet.length+' conversations','meetings')}
    ${simple('sales','Sales',peeps.filter(reviewPeople).length+' messages to check','sales')}</section>
    <section><h2>For you</h2>${input.map(i=>simple('item:'+i.id,i.title,'Fran needs your help',i.channel)).join('')}
    ${simple('calendar','Calendar','See the plan and scheduled posts','calendar')}</section></div>
    ${stamp()}</main>`
 }
 function historyPage(){
  const all=items()
  const rows=events.filter(e=>e.acct===acct).slice().reverse().map(e=>{
   const i=all.find(x=>x.id===e.itemId)||all.find(x=>x.historyItemId===e.itemId||x.historyItemIds?.includes(e.itemId))
   const action=({sent:'Sent',approve:'Approved',changes:'Changes requested',undo:'Undone',sales:reviewLabels[e.decision],handoff:reviewLabels[e.decision],note:'Comment'})[e.kind]||e.kind
   const title=i?labelOf(i):e.itemId
   return `<article class="ry-event"><small>${esc(fmtT(e.at))} · ${esc(e.who)}${e.version?' · v'+esc(e.version):''}</small><h2>${esc(action)} · ${i?link('item:'+i.id,esc(title),'lnk'):esc(title)}</h2>${e.text?`<p>${esc(e.text)}</p>`:''}</article>`
  })
  return `<main class="ry-home ry-log">${link('overview','‹ Home','lnk')}<h1>History</h1>${rows.join('')||'No decisions yet.'}</main>`
 }
 function calendar(){
  const all=items().filter(i=>!i.sales),planItem=all.find(plan)
  const scheduled=all.filter(i=>i.publicationSchedule&&!i.publication).sort((a,b)=>a.publicationSchedule.at.localeCompare(b.publicationSchedule.at))
  const proposed=all.filter(i=>i.plannedPublication&&!i.publicationSchedule&&!i.publication).sort((a,b)=>a.plannedPublication.at.localeCompare(b.plannedPublication.at))
  return `<main class="ry-home ry-log"><h1>Calendar</h1>
    ${planItem?simple('item:'+planItem.id,planItem.title,'Open plan','calendar'):''}
    <h2>Scheduled posts</h2><p>Fort Lauderdale time. Instagram and LinkedIn post automatically. X is not scheduled. Ask Fran to change a date.</p>
    ${scheduled.map(i=>simple('item:'+i.id,i.title,(i.publicationSchedule.network||'Instagram')+' · '+fmtT(i.publicationSchedule.at),i.channel)).join('')||'No posts scheduled.'}
    ${proposed.length?'<h2>Next LinkedIn post · for approval</h2><p>One LinkedIn post each week. Proposed dates are not scheduled.</p>'+proposed.map(i=>simple('item:'+i.id,i.title,'Proposed · '+fmtT(i.plannedPublication.at)+' · '+(waiting(i)?'Please approve':label(i)),i.channel)).join(''):''}</main>`
 }


 function library(ch,id){
   const all=items(),target=all.find(i=>i.id===id)
   if(target?.sales||target&&plan(target)){
     list=[target];pos=0;current=id
     return `<main class="cr-split ry-single">${item(id)}</main>`
   }
   if(target&&!part(target,ch))ch=target.channel
   if(channel!==ch){channel=ch;filter=query=''}
   const matches=all.filter(i=>part(i,ch)&&(!query||searchable(i).includes(searchString(query))))
   if(target&&(!matches.some(i=>i.id===id)||filter&&filter!==stage(target))){
     query=filter=''
     return library(ch,id)
   }
   const groups=stages.map(([k,name])=>[k,name,matches.filter(i=>stage(i)===k).sort(order)])
   list=groups.filter(([k])=>!filter||k===filter).flatMap(x=>x[2])
   pos=Math.max(0,list.findIndex(i=>i.id===id));current=list[pos]?.id
   const sidebar=`<aside class="cr-index"><div class="cr-sidehead"><h1>${channelName(ch)}</h1>${link('overview','All channels','lnk')}</div>
     <div class="cr-fields"><label>${ico('search')}<input type="search" id="ry-filter" placeholder="Search ${channelName(ch)}" aria-label="Search this channel" value="${esc(query)}"></label>
     <select aria-label="Filter by status" id="ry-stage"><option value="">All work · ${matches.length}</option>${groups.map(([k,name,arr])=>`<option value="${k}" ${filter===k?'selected':''}>${name} · ${arr.length}</option>`).join('')}</select></div>
     <div id="rows">${groups.filter(([k,name,arr])=>arr.length&&(!filter||filter===k)).map(([k,name,arr])=>`<h3>${name}<span>${arr.length}</span></h3>`+arr.map(i=>link('item:'+i.id,`<small>${esc(i.xPost?'LinkedIn + X · ':'')}${esc(label(i))} · v${esc(i.version||1)}</small><b>${esc(i.title)}</b>`,'piece',`aria-current="${i.id===current}" data-group="${k}"`)).join('')).join('')||'<p class="empty">No matches. <button class="lnk" data-clear-ry>Show all</button></p>'}</div></aside>`
   return `<main class="cr-split ry-work ${target?'reading':''}">${sidebar}${current?item(current):'<div class="empty">Choose a different filter to see more work.</div>'}</main>`
 }
 function reader({it,panel,thread,files,sibs,priorDecisions}){
   const alone=it.sales||plan(it)
   const back=alone?(plan(it)?'calendar':parent||'sales'):'ch:'+channel
   const state=label(it),pair=!!it.xPost,scheduled=it.publicationSchedule
   const details=priorDecisions.map(d=>esc(d.who)+' '+(d.kind==='approve'?'approved':'asked for changes')+' on '+esc(fmtT(d.at))).join(' · ')
   const date=scheduled?fmtT(scheduled.at):it.publication?.at?fmtT(it.publication.at):when(it,true)
   const prev=list[pos-1],next=list[pos+1]
   const btn=(item,alt,symbol)=>item?link('item:'+item.id,symbol,'ry-step',`aria-label="${alt}"`):`<button disabled class="ry-step" aria-label="${alt}">${symbol}</button>`
   const title=it.sales?it.name||it.title:it.title
   return `<section class="cr-reader" data-ry-id="${esc(it.id)}">
    <div class="cr-bar">${link(back,'‹ '+(alone?'Back':'List'),alone?'ry-return':'back')}${alone?'':`<span class="count">${pos+1} of ${list.length}</span>`}
     <div class="actions"><button data-comment>Comment</button><button data-history>History</button>${alone?'':btn(prev,'Previous piece','‹')+btn(next,'Next piece','›')}</div></div>
    <div class="cr-scroll" id="reading" tabindex="0"><div class="reader">
      <div class="ry-meta">${ico(it.channel)} ${esc(identify(it))} · v${esc(it.version||1)}${it.series?' · '+esc(it.series):''}</div>
      <h1>${esc(title)}</h1>
      ${date?`<p class="ry-date">${esc(state)} · ${esc(date)}</p>`:''}
      ${waiting(it)&&it.reviewStage?`<div class="ry-round">${it.reviewHeading?esc(it.reviewHeading):it.reviewStage==='final'?'Fran made changes. Please check this version.':'First review. Tell Fran what you’d like to change.'}${it.reviewDetail?'<p>'+esc(it.reviewDetail)+'</p>':''}</div>`:''}
      ${pair&&waiting(it)?'<p class="ry-pair">One approval covers both posts.</p>':''}
      ${files.length?`<div class="ry-files">${files.join('')}</div>`:''}
      <div class="ry-copy">${preview(it)}</div>
      ${it.reviewNote?`<section class="doc"><h2>${it.decided?.kind==='approve'?'Image note':'Before you approve'}</h2><p>${esc(it.reviewNote)}</p></section>`:''}
      ${it.why?`<p class="ry-why">${esc(it.why)}</p>`:''}
      ${sibs.length?`<section class="ry-related"><h2>Related work</h2>${sibs.map(s=>simple('item:'+s.id,s.title,identify(s),s.channel)).join('')}</section>`:''}
      ${details?`<p class="ry-why">Earlier version · ${details}</p>`:''}
      ${thread}
    </div></div>
    <footer class="cr-dock">${panel.includes('data-decide')?`<span class="ry-status">${esc(label(it))}</span>`:''}${pair?panel.replace('>Approve</button>','>Approve both</button>'):panel}</footer>
   </section>`
 }
 function people({people,person,list,row,active,tabs,activities,fault}){
   const meet=active[0]==='meetings'
   const meetings=meet?['coordinate','check','waiting'].map(k=>{
    const rows=list.filter(i=>i.meetingQueue===k)
    return rows.length?`<h3>${esc(({coordinate:'Set a time',check:'Check what happened',waiting:'Waiting for a reply'})[k])}<span>${rows.length}</span></h3>${rows.map(row).join('')}`:''
   }).join(''):''

   salesId=person?.id||''
   return `<section class="cr-split people-frame ${salesBrowsing||!person?'browsing':''}">
    <aside class="cr-index"><div class="cr-sidehead"><h1>${meet?'Meetings':'Sales'}</h1><span>${meet?list.length+' meetings':people.length+' people'}</span></div>
    ${meet?'':`<div class="modes">${tabs}</div>`}
    <div class="tools"><input type="search" data-sales-search aria-label="Search people" value="${esc(salesQuery)}" placeholder="Name or company">
    ${meet?'':`<select aria-label="More views" data-sales-activity><option value="all">More views</option>${activities}</select>`}</div>
    <div class="people-list">${(meet?meetings:list.map(row).join(''))||'<p class="empty">No matches. <button class="lnk" data-sales-clear>Show all people</button></p>'}</div>
    <div class="cr-footnote">${meet?link('sales','Open Sales →','lnk'):'Checked '+esc(A().salesAsOf)+' · '+link('accounts','Companies →','lnk')}</div></aside>
    ${person?personDetail(person,list):'<p class="empty">No people in this view.</p>'}</section>`
 }
 function page(){
   const sales=route==='ch:Sales',assigned=route.startsWith('item:')&&findItem(route.slice(5))
   const active=sales?(salesFilter==='meetings'?'meetings':'sales'):route==='accounts'||assigned?.sales?'sales':route==='calendar'||assigned&&plan(assigned)?'calendar':'overview'
   let body
   if(!salesLoaded||salesLoadError)body=salesLoadError?'<p class="empty" role="alert">Couldn’t load your work. <button data-sales-retry class="lnk">Try again</button></p>':'<p class="empty" role="status">Loading your work…</p>'
   else if(sales)body=salesPage()
   else if(route==='calendar')body=calendar()
   else if(route==='history')body=historyPage()
   else if(route==='accounts')body=`<main class="ry-home ry-log">${link('sales','‹ Sales','lnk')}<h1>Companies</h1>${items().filter(i=>i.sales&&i.recordType!=='Person').map(i=>simple('item:'+i.id,i.title,i.company||i.role,'sales')).join('')}</main>`
   else if(assigned)body=library(channel,assigned.id)
   else if(route.startsWith('ch:')&&channels.some(([c])=>c===route.slice(3)))body=library(route.slice(3))
   else body=home()
   return shell(active,body)
 }


 function follow(dest,skip=false){
   if(!dest)return
   if(dest==='ch:Sales'&&route.startsWith('item:')&&findItem(route.slice(5))?.sales){
     route='ch:Sales';salesBrowsing=false
     history.replaceState(null,'',salesFilter==='meetings'?'#meetings':'#sales');render();return
   }
   if(dest==='sales'||dest==='meetings'||dest==='ch:Sales'||dest.startsWith('person:')){
     salesFilter=dest==='meetings'?'meetings':dest.startsWith('person:')?'all':'review'
     if(salesFilter==='review'&&!items().some(i=>i.sales&&reviewPeople(i)))salesFilter='all'
     salesId=dest.startsWith('person:')?dest.slice(7):''
     salesQuery='';salesBrowsing=!salesId;route='ch:Sales'
   }else{
     if(dest.startsWith('item:')){
        const id=dest.slice(5)
        const resolved=items().find(i=>i.id===id)||items().find(i=>i.historyItemId===id||i.historyItemIds?.includes(id))
        if(!resolved)return
        dest='item:'+resolved.id
        if(resolved.sales)parent=route==='accounts'?'accounts':route==='ch:Sales'?'ch:Sales':'sales'
     }else if(dest.startsWith('ch:')){
       if(!route.startsWith('item:')||channel!==dest.slice(3))query=filter=''
     }else query=filter=channel=''
     route=dest
   }
   if(!skip){
     const hash='#'+encodeURIComponent(dest)
     if(location.hash!==hash)history.pushState(null,'',hash)
     render()
   }
 }
 function fromHash(){
   let h=''
   try{h=decodeURIComponent(location.hash.slice(1))}catch{}
   
   if(['overview','sales','calendar','meetings','history','accounts','ch:Sales',...channels.map(([c])=>'ch:'+c)].includes(h)||h.startsWith('item:')||h.startsWith('person:'))follow(h,true)
   else if(!h)route='overview'
 }
 function remember(){
   const el=root.querySelector('#reading')
   if(el&&scrollKey)positions.set(scrollKey,el.scrollTop)
   const side=root.querySelector('#rows')
   if(side)positions.set('side:'+side.dataset.key,side.scrollTop)
 }
 function mount(){
   const $=s=>root.querySelector(s)
   const pane=$('[data-ry-id]'),side=$('#rows')
   scrollKey=pane?.dataset.ryId||''
   if(pane)$('#reading').scrollTop=positions.get(scrollKey)||0
   if(side){
     side.dataset.key=channel+'-'+query+'-'+filter
     side.scrollTop=positions.get('side:'+side.dataset.key)||0
     const cur=side.querySelector('[aria-current=true]')
     if(cur&&side.clientHeight)cur.scrollIntoView({block:'nearest'})
     const field=$('#ry-filter')
     field.oninput=()=>{query=field.value;const pos=field.selectionStart;render(false);$('#ry-filter').focus({preventScroll:true});$('#ry-filter').setSelectionRange(pos,pos)}
     $('#ry-stage').onchange=ev=>{filter=ev.target.value;render(false)}
   }
   document.title=(pane?pane.querySelector('h1')?.textContent||'Review':route==='overview'?'Home':route==='ch:Sales'?(salesFilter==='meetings'?'Meetings':'Sales'):channelName(route.replace('ch:','')))+' · M2Develop'
   const detail=$('.person-detail')
   if(detail){
     const bar=$('.people-nav'),actions=$('.person-actions')
     bar.classList.add('cr-bar')
     const doc=document.createElement('div'),scroller=document.createElement('div')
     doc.className='sales-doc';scroller.className='cr-scroll'
     for(const node of [...detail.children])if(node!==bar&&node!==actions)doc.append(node)
     scroller.append(doc);detail.append(scroller)
     const dock=document.createElement('footer');dock.className='cr-dock'
     const msg=document.createElement('small');msg.textContent='Approval does not send a message.'
     const sheet=doc.querySelector('.message-sheet')
     if(sheet&&!sheet.querySelector('.message-copy,textarea,.personal-help')&&sheet.querySelector('[data-review-action=edit]')){
       sheet.querySelector('[data-review-action=edit]').textContent='Write message'
       const help=document.createElement('p');help.className='personal-help';help.textContent='No draft yet.';sheet.append(help)
     }
     if(salesFilter==='meetings'){
       const hand=doc.querySelector('[data-review-action=take],[data-review-action=release]')
       dock.innerHTML=link('person:'+salesId,'Open in Sales →','lnk')
       if(hand)dock.append(hand)
     }else if(actions?.children.length){
       actions.classList.add('actions');dock.append(msg,actions)
     }else dock.innerHTML=link('item:'+salesId,'See full history →','lnk')
     detail.append(dock)
   }
   // Keep the reviewed item in place when a decision moves it to a different group.
   if(pane&&route.startsWith('ch:')){
     for(const el of pane.querySelectorAll('[data-act], [data-send]'))el.addEventListener('click',()=>{
       route='item:'+pane.dataset.ryId
       history.replaceState(null,'','#'+encodeURIComponent(route))
     })
   }
   const req=$('[data-act^="open:"]')
   if(req)req.onclick=()=>{const q=selection();if(q)queueMicrotask(()=>{const input=$('#ch');if(input)input.value=q})}
   $('#cr-search').onclick=search
   const comment=$('[data-comment]')
   if(comment)comment.onclick=()=>{
      const text=selection(),ta=$('[data-note] textarea')
      if(text&&!ta.value)ta.value=text
      ta.focus();ta.scrollIntoView({block:'center'})
   }
   if($('[data-history]'))$('[data-history]').onclick=()=>$('.comment-thread').scrollIntoView({block:'start'})
   if($('[data-clear-ry]'))$('[data-clear-ry]').onclick=()=>{filter=query='';render(false)}
 }
 function selection(){
   const s=getSelection()
   if(!s?.isCollapsed&&root.querySelector('#reading')?.contains(s?.anchorNode)&&s?.toString().trim())return '“'+s.toString().trim().slice(0,450)+'” · v'+findItem(current).version+'\n\n'
   return ''
 }
 function search(){
   if(lookup.open||document.querySelector('dialog[open]'))return
   lookup.innerHTML=`<div>${ico('search')}<input aria-label="Find work or people" placeholder="Find a post, person or company" type="search"><button>Close</button></div><section></section><small></small>`
   const input=lookup.querySelector('input'),out=lookup.querySelector('section')
   lookup.querySelector('button').onclick=()=>lookup.close()
   const entries=[...channels.map(([k,name])=>['ch:'+k,name,'Channel',searchString(name)]),...nav.map(([k,title])=>[k,title,'Page',searchString(title)]),...items().map(i=>[focusItem(i),labelOf(i),i.sales?i.company:identify(i)+' · '+label(i),searchable(i)])]
   input.oninput=()=>{
     const q=searchString(input.value.trim()),r=entries.filter(x=>x[3].includes(q)).sort((a,b)=>Number(searchString(b[1]).includes(q))-Number(searchString(a[1]).includes(q)))
     out.innerHTML=(q?r:entries.slice(0,6)).map(([id,title,meta])=>link(id,`<small>${esc(meta)}</small><b>${esc(title)}</b>`)).join('')
     lookup.lastElementChild.textContent=q?r.length+' results':'Use the arrows to move. Press Enter to open.'
   }
   lookup.onclick=e=>{if(e.target.closest('a'))lookup.close()}
   lookup.onkeydown=e=>{
     e.stopPropagation()
     const a=[...out.querySelectorAll('a')],i=a.indexOf(document.activeElement)
     if(e.key==='Escape'){e.preventDefault();lookup.close()}
     if(e.key==='Enter'&&input===document.activeElement){e.preventDefault();a[0]?.click()}
     if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();(e.key==='ArrowDown'?a[i+1]||input:i===-1?a.at(-1)||input:a[i-1]||input).focus()}
   }
   input.oninput();lookup.showModal();input.focus()
 }
 const editing=()=>!!root.querySelector('.decide.writing,#sales-draft')||[...root.querySelectorAll('[data-note] textarea')].some(t=>t.value)
 document.addEventListener('keydown',e=>{
   if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search();return}
   if(e.altKey||e.metaKey||e.ctrlKey||e.shiftKey||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||editing()||!['j','k'].includes(e.key))return
   const rows=[...root.querySelectorAll('#rows .piece,.people-list [data-person]')],index=rows.findIndex(r=>r.getAttribute('aria-current')==='true')
   if(index>=0)rows[index+(e.key==='j'?1:-1)]?.click()
 })
 fromHash()
 return {page,people,reader,remember,mount,follow,editing,linkChanged(){fromHash();render()}}
})()

