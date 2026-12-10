/* One motion system: arrival, navigation, scene changes and native-scroll reveals. */
window.CrudaMotion = (() => {
 'use strict';
 const root = document.documentElement;
 const reduced = matchMedia('(prefers-reduced-motion: reduce)');
 const ease = 'cubic-bezier(.22,.68,0,1)';
 const animations = new Set();
 const imageRequests = new Map();
 const galleryStates = new WeakMap();
 const arrival = document.getElementById('arrival');
 let lenis, revealObserver, arrivalFinished = false, arrivalClosing = false;
 let arrivalExitTimer;
 let scrollFrame = 0;

 function animate(element, frames, options = {}) {
  if (!element || reduced.matches || !element.animate) return Promise.resolve();
  const animation = element.animate(frames, {duration: 850, easing: ease, ...options});
  animations.add(animation);
  return animation.finished.catch(() => {}).finally(() => animations.delete(animation));
 }
 const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
 function configureScroll() {
  lenis?.destroy();
  lenis = undefined;
  if (!reduced.matches && window.Lenis) {
   lenis = new Lenis({autoRaf: true, lerp: .085, smoothWheel: true, syncTouch: false,
    prevent: node => node.matches?.('dialog, textarea, select, [data-lenis-prevent]')});
   if (root.classList.contains('is-arriving') || document.querySelector('dialog[open]')) lenis.stop();
  }
 }
 function resumeScroll() { if (!root.classList.contains('is-arriving') && !document.querySelector('dialog[open]')) lenis?.start(); }

 function releaseArrival() {
  window.releaseArrival();
 }
 window.addEventListener('arrival:released', () => {
  arrivalFinished = true;
  clearTimeout(arrivalExitTimer);
  resumeScroll();
  lenis?.resize();
 });
 function closeArrival(skip = false) {
  if (arrivalFinished) return;
  if (skip || reduced.matches) { releaseArrival(); return; }
  if (arrivalClosing) return;
  arrivalClosing = true;
  // One state controls the veil and the hero, including CSS-only fallbacks.
  root.classList.add('arrival-opening');
  arrivalExitTimer = setTimeout(releaseArrival, 1350);
 }
 arrival.addEventListener('transitionend', event => {
  if (event.target === arrival && event.propertyName === 'opacity' && arrivalClosing && !arrivalFinished) releaseArrival();
 });
 async function enter() {
  if (!root.classList.contains('is-arriving')) { arrivalFinished = true; return; }
  document.querySelectorAll('body > header, body > main, body > footer').forEach(el => {
   if (!el.inert) { el.inert = true; el.setAttribute('data-arrival-inert',''); }
  });
  const hero = document.querySelector('.hero-image');
  const ready = Promise.allSettled([hero.decode(), document.fonts.ready]);
  const brandReady = Promise.allSettled([arrival.querySelector('img').decode(), document.fonts.ready]);
  await Promise.race([brandReady, pause(1200)]);
  if (arrivalFinished || !root.classList.contains('is-arriving')) return;
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  if (arrivalFinished || !root.classList.contains('is-arriving')) return;
  const brand = arrival.querySelector('.arrival-inner');
  const presented = new Promise(resolve => {
   const finish = () => { clearTimeout(fallback); brand.removeEventListener('transitionend', onEnd); resolve(); };
   const onEnd = event => { if (event.target === brand && event.propertyName === 'opacity') finish(); };
   const fallback = setTimeout(finish, 1000);
   brand.addEventListener('transitionend', onEnd);
   root.classList.add('arrival-presented');
  });
  // Reading time begins when the brand finishes appearing, not at navigation.
  await Promise.all([presented.then(() => pause(1450)), Promise.race([ready, pause(2400)])]);
  closeArrival();
 }
 document.getElementById('skip-arrival').addEventListener('click', () => {closeArrival(true);document.querySelector('.hero .button').focus({preventScroll:true});});
 window.addEventListener('pageshow', event => { if (event.persisted) {releaseArrival();lenis?.resize();requestAnimationFrame(()=>lenis?.scrollTo(scrollY,{immediate:true,force:true}));} });

 function goTo(target) {
  if (!arrivalFinished) releaseArrival();
  if (lenis) lenis.scrollTo(target.getBoundingClientRect().top+scrollY-document.querySelector('.site-header').offsetHeight-24, {duration:1.05,easing:t=>1-Math.pow(1-t,3)});
  else target.scrollIntoView({behavior:reduced.matches?'instant':'smooth'});
  target.setAttribute('tabindex','-1');target.focus({preventScroll:true});
 }
 document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !arrivalFinished) {
   releaseArrival();document.querySelector('.hero .button').focus({preventScroll:true});
  }
 });

 function setUpReveals() {
  revealObserver?.disconnect();
  document.querySelectorAll('[data-reveal]').forEach(el => el.removeAttribute('data-reveal'));
  if (reduced.matches || !window.IntersectionObserver) return;
  revealObserver = new IntersectionObserver(entries => entries.forEach(entry => {
   if (!entry.isIntersecting) return;
   const el = entry.target;
   revealObserver.unobserve(el);el.removeAttribute('data-reveal');
   animate(el,[{opacity:0,transform:'translateY(32px)'},{opacity:1,transform:'translateY(0)'}],{duration:1000});
  }),{threshold:.08,rootMargin:'0px 0px -35px 0px'});
  document.querySelectorAll('.section-heading > div, .review-steps li, .contact-copy, .contact-actions, .residence-close, .questions > div').forEach(el => {
   if (el.getBoundingClientRect().top > window.innerHeight - 30) {el.dataset.reveal='pending';revealObserver.observe(el);}
  });
 }
 function paintScroll() {
  scrollFrame = 0;
  const y = window.scrollY, hero = document.querySelector('.hero');
  document.getElementById('reading-progress').style.transform = `scaleX(${y / Math.max(1,root.scrollHeight-innerHeight)})`;
  if (!reduced.matches && innerWidth > 800 && y < hero.offsetHeight) hero.style.setProperty('--hero-shift',`${y*.11}px`);
  else hero.style.setProperty('--hero-shift','0px');

 }
 window.addEventListener('scroll',()=>{if(!scrollFrame)scrollFrame=requestAnimationFrame(paintScroll);},{passive:true});
 window.addEventListener('resize',paintScroll,{passive:true});

 function preload(source) {
  const key = source.src + (source.srcset || '');
  if (!imageRequests.has(key)) {
   const image = new Image();
   image.sizes = source.sizes || '100vw';
   if (source.srcset) image.srcset = source.srcset;
   image.src = source.src;
   const request = new Promise((resolve,reject) => {
    const timeout = setTimeout(()=>reject(new Error('Image timed out')),8000);
    image.decode().then(()=>{clearTimeout(timeout);resolve(image);},error=>{clearTimeout(timeout);reject(error);});
   }).catch(error=>{imageRequests.delete(key);throw error;});
   imageRequests.set(key,request);
  }
  return imageRequests.get(key);
 }
 async function swapImage(image, source, caption, text, panel, commit) {
  let state = galleryStates.get(image);
  if (!state) {
   const status=document.createElement('p');status.className='sr-only';status.setAttribute('role','status');panel.append(status);
   state={request:0,status};galleryStates.set(image,state);
  }
  const request = ++state.request;
  const isCurrent = () => request === state.request;
  panel.setAttribute('aria-busy','true');state.status.textContent='';
  try {
   await preload(source);
   if (!isCurrent()) return false;
   state.previous?.getAnimations().forEach(animation=>animation.cancel());
   state.previous?.remove();
   const previous=image.cloneNode();
   previous.removeAttribute('id');previous.alt='';previous.setAttribute('aria-hidden','true');previous.className='scene-previous';
   image.parentElement.append(previous);state.previous=previous;
   if(source.srcset) image.srcset=source.srcset;else image.removeAttribute('srcset');
   image.src=source.src;image.alt=source.alt;
   caption.textContent=text;
   commit?.();
   await animate(previous,[{opacity:1},{opacity:0}],{duration:680});
   previous.remove();
   if(state.previous===previous)state.previous=null;
   return true;
  } catch {
   if(isCurrent()) state.status.textContent='This view could not be loaded. The previous view is still available. Please try again.';
   return false;
  } finally {
   if(isCurrent())panel.setAttribute('aria-busy','false');
  }
 }
 reduced.addEventListener('change',()=>{
  animations.forEach(animation=>animation.cancel());
  if(reduced.matches) releaseArrival();
  configureScroll();setUpReveals();paintScroll();
 });
 configureScroll();setUpReveals();paintScroll();enter();
 return {goTo,swapImage,preload,restoreScroll:y=>{if(lenis)lenis.scrollTo(y,{immediate:true,force:true});else window.scrollTo({top:y,behavior:'instant'});},stop:()=>lenis?.stop(),resume:resumeScroll,animate};
})();
