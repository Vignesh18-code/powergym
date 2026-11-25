import {useEffect} from 'react';
import Swiper from 'swiper';
import {Pagination,Keyboard,A11y} from 'swiper/modules';
import Lenis from 'lenis';
export default function useMotion(setOverlay){useEffect(()=>{
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const lenis=reduced?null:new Lenis({duration:1.15,smoothWheel:true,anchors:{offset:-85}});
 let raf;const tick=time=>{lenis?.raf(time);raf=requestAnimationFrame(tick);};raf=requestAnimationFrame(tick);
 const cleanups=[];
 const on=(el,type,fn,opts)=>{el.addEventListener(type,fn,opts);cleanups.push(()=>el.removeEventListener(type,fn,opts));};
 const swipers=[...document.querySelectorAll('.pxl-swiper-container')].map(el=>{
  const c=JSON.parse(el.dataset.settings||'{}');
  const parent=el.closest('.pxl-swiper-slider')||el.parentElement;
  let pagination=parent.querySelector('.pxl-swiper-dots,.pxl-swiper-pagination');
  el.classList.add('swiper');el.querySelector('.pxl-swiper-wrapper')?.classList.add('swiper-wrapper');
  el.querySelectorAll('.pxl-swiper-slide').forEach(s=>s.classList.add('swiper-slide'));
  return new Swiper(el,{modules:[Pagination,Keyboard,A11y],watchSlidesProgress:true,speed:reduced?0:Number(c.speed)||500,loop:c.loop==='true',slidesPerView:Number(c.slides_to_show_xs)||1,spaceBetween:0,grabCursor:true,keyboard:{enabled:true,onlyInViewport:true},pagination:pagination?{el:pagination,clickable:true}:{enabled:false},breakpoints:{576:{slidesPerView:Number(c.slides_to_show_sm)||2},768:{slidesPerView:Number(c.slides_to_show_md)||2},1200:{slidesPerView:Number(c.slides_to_show)||3},1600:{slidesPerView:Number(c.slides_to_show_xxl)||Number(c.slides_to_show)||3}}});
 });
 const observer=new IntersectionObserver(entries=>entries.forEach(({isIntersecting,target})=>{
  if(!isIntersecting)return;target.classList.add('animated');target.style.visibility='visible';target.style.animationDelay=target.dataset.wowDelay||'0ms';observer.unobserve(target);
 }),{threshold:.08});
 document.querySelectorAll('.wow').forEach(el=>{if(reduced){el.style.visibility='visible';return;}el.style.visibility='hidden';observer.observe(el);});
 const counters=new IntersectionObserver(entries=>entries.forEach(({isIntersecting,target})=>{if(!isIntersecting)return;counters.unobserve(target);const end=Number(target.dataset.endnumber),start=performance.now();function count(now){const t=Math.min((now-start)/2000,1);target.textContent=Math.round(1+(end-1)*(1-(1-t)**3));if(t<1&&!reduced)requestAnimationFrame(count);else target.textContent=end;}requestAnimationFrame(count);}),{threshold:.5});
 document.querySelectorAll('[data-endnumber]').forEach(el=>counters.observe(el));
 document.querySelectorAll('.pxl-wobble span').forEach((el,i)=>{el.style.animationDelay=(i%24)*.025+'s';});
 const sizeOutline=()=>document.querySelectorAll('.pxl-heading .pxl-item--svg-stroke').forEach(svg=>{const text=svg.querySelector('text');if(!text)return;const box=text.getBBox();svg.setAttribute('width',box.width);svg.setAttribute('height',box.height);});document.fonts.ready.then(sizeOutline);on(window,'resize',sizeOutline);
 const offsets=()=>document.querySelectorAll('.pxl-section-offset-left > .elementor-widget-wrap').forEach(el=>{el.style.paddingLeft=Math.max(15,(document.documentElement.clientWidth-1300)/2)+'px';});offsets();on(window,'resize',offsets);
 const scroll=()=>{document.body.classList.toggle('page-scrolled',window.scrollY>160);};on(window,'scroll',scroll,{passive:true});scroll();
 const nav=document.querySelectorAll('.pxl-menu-primary');const destinations=['home','timetable','services','about','news','contact'];nav.forEach(menu=>[...menu.children].forEach((li,i)=>{li.querySelector('a')?.setAttribute('href','#'+destinations[i]);}));
 const eventCards=[...document.querySelectorAll('.pxl-event-list .pxl-item--container')];
 const activate=el=>eventCards.forEach(card=>card.classList.toggle('is-popular',card===el));
 eventCards.forEach(el=>{el.tabIndex=0;on(el,'mouseenter',()=>activate(el));on(el,'focus',()=>activate(el));on(el,'click',()=>activate(el));});if(eventCards[0])activate(eventCards[0]);
 const tables=[...document.querySelectorAll('.mptt-shortcode-table')];tables.forEach((el,i)=>{el.style.display=i===0?'table':'none';});
 document.querySelectorAll('.mptt-navigation-tabs a').forEach(a=>on(a,'click',e=>{e.preventDefault();tables.forEach(t=>{t.style.display=t.id===a.getAttribute('href')?'table':'none';});document.querySelectorAll('.mptt-navigation-tabs li').forEach(li=>li.classList.remove('active'));a.parentElement.classList.add('active');lenis?.resize();}));
 document.querySelectorAll('.pxl-hidden-panel-button,.pxl-nav-mobile-button').forEach(el=>{el.setAttribute('role','button');el.setAttribute('aria-label','Open navigation');el.tabIndex=0;on(el,'click',()=>setOverlay('menu'));on(el,'keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setOverlay('menu');}});});
 document.querySelectorAll('a[href*="youtube.com/watch"]').forEach(a=>on(a,'click',e=>{e.preventDefault();setOverlay('video');}));
 document.querySelectorAll('.pxl-image-tilt').forEach(el=>{if(reduced)return;on(el,'pointermove',e=>{if(e.pointerType==='touch')return;const r=el.getBoundingClientRect();const x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;el.style.transform=`perspective(1000px) rotateX(${-y*7}deg) rotateY(${x*7}deg)`;});on(el,'pointerleave',()=>el.style.transform='');});
 // Soft smoke drifts over the same original background and decorative particle layers.
 const canvases=[...document.querySelectorAll('.smoke-canvas')];let smokeRaf;
 const layers=canvases.map(canvas=>{canvas.width=960;canvas.height=400;const ctx=canvas.getContext('2d');return{canvas,ctx,particles:Array.from({length:5},()=>({x:Math.random()*960,y:Math.random()*400,vx:(Math.random()-.5)*.4,vy:(Math.random()-.5)*.15,r:130+Math.random()*140}))};});
 function smoke(){for(const {canvas,ctx,particles} of layers){const box=canvas.getBoundingClientRect();if(box.bottom<0||box.top>innerHeight)continue;ctx.clearRect(0,0,960,400);for(const p of particles){p.x+=p.vx;p.y+=p.vy;if(p.x<0||p.x>960)p.vx*=-1;if(p.y<0||p.y>400)p.vy*=-1;const g=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,p.r);g.addColorStop(0,'rgba(210,200,215,.035)');g.addColorStop(1,'rgba(210,200,215,0)');ctx.fillStyle=g;ctx.fillRect(p.x-p.r,p.y-p.r,p.r*2,p.r*2);}}smokeRaf=requestAnimationFrame(smoke);}if(!reduced)smoke();
 return()=>{cancelAnimationFrame(raf);cancelAnimationFrame(smokeRaf);lenis?.destroy();observer.disconnect();counters.disconnect();swipers.forEach(s=>s.destroy(true,true));cleanups.forEach(fn=>fn());};
},[setOverlay]);}
