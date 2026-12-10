/* Small, progressive navigation enhancement shared by Spaces and its viewing. */
(() => {
 'use strict';
 const root=document.documentElement, reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const key='cruda-spaces-journey', returnKey='cruda-spaces-return';
 const read=key=>{try{return JSON.parse(sessionStorage.getItem(key));}catch{return null;}};
 const save=(key,value)=>{try{sessionStorage.setItem(key,JSON.stringify(value));}catch{}};
 const remove=key=>{try{sessionStorage.removeItem(key);}catch{}};
 const path=url=>new URL(url,location.href).pathname.replace(/\/$/,'');
 const isLanding=path(location.href)==='/spaces';
 let returnPosition;
 let pending=false,timer,resetTimer,initialHistoryLength=history.length;
 const incoming=read(key);
 if(incoming?.to===path(location.href) && Date.now()-incoming.at<20000 && !reduced.matches){
  root.classList.add('journey-entering');
  // A blocked resource must never keep the page covered.
  setTimeout(()=>root.classList.remove('journey-entering'),1800);
 }
 remove(key);
 const reset=()=>{
  pending=false;clearTimeout(timer);clearTimeout(resetTimer);
  root.classList.remove('journey-leaving','journey-entering');
  document.querySelectorAll('[data-journey-pending]').forEach(link=>{link.removeAttribute('aria-busy');link.removeAttribute('data-journey-pending');});
 };
 function restoreReturn(){
  const position=read(returnKey)||returnPosition;
  if(!isLanding || !position?.restore)return;
  returnPosition=position;remove(returnKey);
  const restore=()=>{
   if(window.CrudaMotion)window.CrudaMotion.restoreScroll(position.y);else window.scrollTo({top:position.y,behavior:'instant'});
   document.getElementById(position.focus)?.focus({preventScroll:true});
  };
  restore();requestAnimationFrame(()=>requestAnimationFrame(restore));document.fonts.ready.then(restore);
 }
 const ready=()=>{
  if(isLanding)document.querySelectorAll('a[data-journey]').forEach((link,index)=>{if(!link.id)link.id=`spaces-return-${index}`;});
  restoreReturn();
  Promise.race([document.fonts.ready,new Promise(resolve=>setTimeout(resolve,500))]).then(()=>{
   restoreReturn();requestAnimationFrame(()=>requestAnimationFrame(()=>root.classList.remove('journey-entering')));
  });
 };
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready,{once:true});else ready();
 window.addEventListener('pageshow',event=>{if(event.persisted)reset();restoreReturn();requestAnimationFrame(()=>{returnPosition=null;});});
 window.addEventListener('pagehide',reset);
 document.addEventListener('click',event=>{
  const link=event.target.closest?.('a[data-journey]');
  if(!link || event.defaultPrevented || event.button!==0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target || link.hasAttribute('download'))return;
  const destination=new URL(link.href);
  if(destination.origin!==location.origin)return;
  event.preventDefault();if(pending)return;
  pending=true;
  let returnViaHistory=false;
  if(isLanding){
   if(!link.id)link.id=`spaces-return-${[...document.querySelectorAll('a[data-journey]')].indexOf(link)}`;
   save(returnKey,{y:scrollY,focus:link.id,at:Date.now(),restore:false});
  }else if(link.hasAttribute('data-journey-return')){
   const position=read(returnKey);
   if(position && Date.now()-position.at<86400000){
    save(returnKey,{...position,restore:true});
    // An iframe may add history entries. In that case use the real fallback link.
    returnViaHistory=!!document.referrer && new URL(document.referrer).origin===location.origin && path(document.referrer)==='/spaces' && history.length===initialHistoryLength && history.length>1;
   }
  }
  const navigate=()=>{
   save(key,{to:path(destination),at:Date.now()});
   if(returnViaHistory)history.back();else location.assign(destination.href);
   resetTimer=setTimeout(reset,1800);
  };
  link.setAttribute('aria-busy','true');link.setAttribute('data-journey-pending','');
  if(reduced.matches){navigate();return;}
  root.classList.add('journey-leaving');timer=setTimeout(navigate,440);
 });
 document.addEventListener('keydown',event=>{if(event.key==='Escape' && pending){reset();remove(key);}});
 reduced.addEventListener('change',()=>{if(reduced.matches)root.classList.remove('journey-entering');});
})();
