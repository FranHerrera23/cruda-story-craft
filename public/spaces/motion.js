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
  clearTimeout(window.arrivalFallback);
  arrivalFinished = true;
  arrival.getAnimations({subtree: true}).forEach(animation => animation.cancel());
  resumeScroll();
  lenis?.resize();
 }
 function revealHero() {
  animate(document.querySelector('.hero-image'), [{transform:'scale(1.09)'},{transform:'scale(1)'}], {duration:2000});
  const items = [document.querySelector('.hero .eyebrow'), ...document.querySelectorAll('.hero-line > span'), document.querySelector('.hero-body'), document.querySelector('.hero .button')];
  items.forEach((el, i) => animate(el, [{opacity:0,transform:`translateY(${el.parentElement.classList.contains('hero-line')?'110%':'22px'})`},{opacity:1,transform:'translateY(0)'}], {duration:1150,delay:i*105,fill:'backwards'}));
  animate(document.querySelector('.site-header'), [{opacity:0,transform:'translateY(-12px)'},{opacity:1,transform:'translateY(0)'}], {duration:900,delay:250,fill:'backwards'});
  animate(document.querySelector('.hero-footer'), [{opacity:0},{opacity:1}], {duration:1000,delay:600,fill:'backwards'});
 }
 async function closeArrival(skip = false) {
  if (arrivalFinished) return;
  if (skip || reduced.matches) { releaseArrival(); return; }
  if (arrivalClosing) return;
  arrivalClosing = true;
  animate(arrival.querySelector('.arrival-inner'), [{opacity:1,transform:'translateY(0)'},{opacity:0,transform:'translateY(-28px)'}], {duration:350,fill:'forwards'});
  // The opening and hero choreography overlap, so arrival feels continuous.
  revealHero();
  await animate(arrival, [{clipPath:'inset(0 0 0 0)'},{clipPath:'inset(0 0 100% 0)'}], {duration:1000,delay:120,fill:'forwards'});
  releaseArrival();
 }
 async function enter() {
  if (!root.classList.contains('is-arriving')) { arrivalFinished = true; return; }
  document.querySelectorAll('body > header, body > main, body > footer').forEach(el => {el.inert = true; el.setAttribute('data-arrival-inert','');});
  animate(arrival.querySelector('.arrival-inner'), [{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'translateY(0)'}], {duration:700});
  const hero = document.querySelector('.hero-image');
  const ready = Promise.allSettled([hero.decode(), document.fonts.ready]);
  await Promise.all([Promise.race([ready,pause(2400)]), pause(Math.max(0,1150-(performance.now()-(window.arrivalStarted || 0))))]);
  closeArrival();
 }
 document.getElementById('skip-arrival').addEventListener('click', () => {closeArrival(true);document.querySelector('.hero .button').focus({preventScroll:true});});
 window.addEventListener('arrival:timeout', releaseArrival);
 window.addEventListener('pageshow', event => { if (event.persisted) {releaseArrival();lenis?.resize();} });

 function goTo(target) {
  if (!arrivalFinished) releaseArrival();
  if (lenis) lenis.scrollTo(target, {immediate:true});
  else target.scrollIntoView({behavior:'instant'});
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
  image.getAnimations().forEach(animation=>animation.cancel());
  panel.setAttribute('aria-busy','true');state.status.textContent='';
  try {
   await preload(source);
   if (!isCurrent()) return false;
   if(source.srcset) image.srcset=source.srcset;else image.removeAttribute('srcset');
   image.src=source.src;image.alt=source.alt;
   caption.textContent=text;
   commit?.();
   await animate(image,[{opacity:.7},{opacity:1}],{duration:500});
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
 return {goTo,swapImage,preload,stop:()=>lenis?.stop(),resume:resumeScroll,animate};
})();
