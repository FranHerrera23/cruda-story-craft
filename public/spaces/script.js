const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
// Keep canonical and trailing-slash URLs on the same page when following anchors.
document.querySelectorAll('a[href*="#"]').forEach(link => link.addEventListener('click', event => {
  const destination = new URL(link.href);
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target) return;
  if (destination.origin !== location.origin || destination.pathname.replace(/\/$/, '') !== location.pathname.replace(/\/$/, '')) return;
  const target = document.getElementById(destination.hash.slice(1));
  if (!target) return;
  event.preventDefault();
  history.pushState(null, '', location.pathname+location.search+destination.hash);
  window.CrudaMotion.goTo(target);
}));
const header = document.querySelector('#site-header');
function updateHeader() { header.classList.toggle('is-scrolled', window.scrollY > 120); }
window.addEventListener('scroll', updateHeader, {passive: true});
updateHeader();

const scenes = {
 living: {file:'living',alt:'A quiet living room opens onto the sea through full-height glazing',caption:'The living room. Framing the horizon.'},
 dining: {file:'dining',alt:'A warm dining room with sculptural chairs and a long table',caption:'The dining room. A place to gather.'},
 porch: {file:'porch',alt:'A sheltered outdoor living area opens to the coast',caption:'The outdoors. Extending the day.'},
 collection: {file:'collection-detail',alt:'A private collection of classic cars displayed within a warm timber-lined gallery',caption:'The collection. A room with a personal story.'}
};
// Keep the selected tab aligned with the last successfully loaded image.
function setUpTabs(selector, sourceFor, imageId, captionId, onCommit) {
 const list=document.querySelector(selector), tabs=[...list.querySelectorAll('[role="tab"]')];
 const panel=document.getElementById(tabs[0].getAttribute('aria-controls'));
 const image=document.getElementById(imageId), caption=document.getElementById(captionId);
 let committed=tabs.find(tab=>tab.getAttribute('aria-selected')==='true'), pending, request=0;
 function select(tab) {
  tabs.forEach(button=>{const active=button===tab;button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;});
  panel.setAttribute('aria-labelledby',tab.id);
 }
 tabs.forEach((tab,index)=>{
  tab.addEventListener('click',async()=>{
   if(tab===committed && !pending)return;
   const token=++request, source=sourceFor(tab);
   pending=tab;select(tab);
   const success=await window.CrudaMotion.swapImage(image,source,caption,source.caption,panel,()=>{committed=tab;onCommit?.(source);});
   if(token!==request)return;
   pending=null;if(!success)select(committed);
  });
  tab.addEventListener('keydown',event=>{
   const vertical=list.getAttribute('aria-orientation')==='vertical';let next;
   if(event.key===(vertical?'ArrowDown':'ArrowRight'))next=(index+1)%tabs.length;
   else if(event.key===(vertical?'ArrowUp':'ArrowLeft'))next=(index-1+tabs.length)%tabs.length;
   else if(event.key==='Home')next=0;else if(event.key==='End')next=tabs.length-1;
   if(next!==undefined){event.preventDefault();tabs.forEach((button,i)=>button.tabIndex=i===next?0:-1);tabs[next].focus();}
  });
 });
}
setUpTabs('.scene-tabs',tab=>{
 const scene=scenes[tab.dataset.scene];return {...scene,src:`assets/marbella-${scene.file}-1800.webp`,srcset:`assets/marbella-${scene.file}-900.webp 900w, assets/marbella-${scene.file}-1800.webp 1800w`,sizes:'92vw'};
},'scene-image','scene-caption');

// Native scroll keeps images available without JavaScript or a loading curtain.
document.querySelectorAll('[data-carousel]').forEach(carousel => {
 const track=carousel.querySelector('.project-track'), slides=[...track.children];
 const title=carousel.querySelector('[data-carousel-title]'), count=carousel.querySelector('[data-carousel-count]');
 const previous=carousel.querySelector('[data-carousel-prev]'), next=carousel.querySelector('[data-carousel-next]');
 let current=0, intended=0, settle, frame;
 function update() {
  frame=0;
  const width=track.clientWidth;
  if(!width)return;
  current=Math.max(0,Math.min(slides.length-1,Math.round(track.scrollLeft/width)));
  title.textContent=slides[current].dataset.title;
  count.textContent=`${String(current+1).padStart(2,'0')} / ${String(slides.length).padStart(2,'0')}`;
  previous.setAttribute('aria-disabled',String(current===0));next.setAttribute('aria-disabled',String(current===slides.length-1));
 }
 function goTo(index) {
  intended=Math.max(0,Math.min(slides.length-1,index));
  track.scrollTo({left:intended*track.clientWidth,behavior:reducedMotion.matches?'instant':'smooth'});
 }
 previous.addEventListener('click',()=>goTo(intended-1));
 next.addEventListener('click',()=>goTo(intended+1));
 track.addEventListener('keydown',event=>{
  const directions={ArrowLeft:current-1,ArrowRight:current+1,Home:0,End:slides.length-1};
  if(event.key in directions){event.preventDefault();goTo(directions[event.key]);}
 });
 track.addEventListener('scroll',()=>{
  if(!frame)frame=requestAnimationFrame(update);
  clearTimeout(settle);settle=setTimeout(()=>{intended=current;},160);
 },{passive:true});
 // Warm the second image shortly before the gallery enters the viewport.
 if(window.IntersectionObserver){
  const observer=new IntersectionObserver(entries=>{
   if(!entries.some(entry=>entry.isIntersecting))return;
   slides.forEach(slide=>slide.querySelector('img').loading='eager');observer.disconnect();
  },{rootMargin:'700px'});observer.observe(track);
 }
 new ResizeObserver(()=>{track.scrollTo({left:current*track.clientWidth,behavior:'instant'});}).observe(track);
 update();
});

// Native disclosure semantics remain intact; only its measured height is animated.
document.querySelectorAll('.questions details').forEach(details=>{
 const summary=details.querySelector('summary');let animation,expanded=details.open;
 summary.addEventListener('click',event=>{
  if(reducedMotion.matches || !details.animate)return;
  event.preventDefault();
  const start=details.getBoundingClientRect().height;
  animation?.cancel();expanded=!expanded;
  details.dataset.expanded=String(expanded);summary.setAttribute('aria-expanded',String(expanded));
  details.open=true;
  const end=expanded?details.getBoundingClientRect().height:summary.getBoundingClientRect().height+1;
  details.style.overflow='hidden';
  animation=details.animate([{height:`${start}px`},{height:`${end}px`}],{duration:420,easing:'cubic-bezier(.22,.68,0,1)'});
  animation.onfinish=()=>{details.open=expanded;details.style.overflow='';animation=null;window.CrudaMotion?.resume();};
 });
 details.addEventListener('toggle',()=>{if(!animation){expanded=details.open;details.dataset.expanded=String(expanded);summary.setAttribute('aria-expanded',String(expanded));}});
 reducedMotion.addEventListener('change',()=>{if(animation){animation.cancel();animation=null;details.open=expanded;details.style.overflow='';}});
});
