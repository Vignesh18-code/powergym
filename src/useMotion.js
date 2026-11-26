import { useEffect } from 'react';
import Swiper from './vendor/swiper-5.3.6';
import {createReferenceSmoke} from './motion/referenceSmoke';
import {setupReferenceCursor} from './motion/referenceCursor';
import {swing, counterValue, parallaxValue} from './motion/referenceTiming';
import {createReferenceReveal} from './motion/referenceReveal';
import VanillaTilt from './vendor/vanilla-tilt.reference';

export default function useMotion(setOverlay) {
  useEffect(() => {
    const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
    let reduced = motionPreference.matches;
    let disposed = false;
    const wobbleTimers = new Set();
    let scrollAnimation = null;
    let reveal = null;
    let tiltInstances = [];
    let frameId = null;
    let layoutPending = true;
    const cleanups = [];
    const activeCounters = new Map();
    const smokeLayers = new Map();
    const tiltElements = [...document.querySelectorAll('.pxl-image-tilt')];
    const outlineElements = [...document.querySelectorAll('.pxl-heading .pxl-item--svg-stroke')];
    const offsetElements = [...document.querySelectorAll('.pxl-section-offset-left > .elementor-widget-wrap')];
    const parallaxItems = [...document.querySelectorAll('[data-parallax]')].flatMap(element => {
      let settings;
      try { settings = JSON.parse(element.dataset.parallax); } catch { return []; }
      if (!settings || Array.isArray(settings) || (settings.y == null && settings.scale == null)) return [];
      return [{ element, settings, top: 0, y: 0, scale: 1, initialized: false }];
    });

    function on(element, type, callback, options) {
      element.addEventListener(type, callback, options);
      cleanups.push(() => element.removeEventListener(type, callback, options));
    }

    function requestFrame() {
      if (!disposed && !document.hidden && frameId === null) {
        frameId = requestAnimationFrame(tick);
      }
    }

    // Read every affected box before applying styles, rather than alternating reads
    // and writes for each heading or every pointer event.
    function flushLayout() {
      const outlines = layoutPending ? outlineElements.flatMap(svg => {
        const text = svg.querySelector('text');
        if (!text || !svg.isConnected) return [];
        const box = text.getBBox();
        return [{ svg, width: box.width, height: box.height }];
      }) : [];
      const padding = layoutPending ? (window.innerWidth > 1200 ? `${Math.max(0, (document.documentElement.clientWidth - 1300) / 2)}px` : '') : null;
      const parallaxPositions = layoutPending ? parallaxItems.map(item => ({ item, top: item.element.parentElement.getBoundingClientRect().top + window.scrollY })) : [];
      parallaxPositions.forEach(({ item, top }) => { item.top = top; });
      outlines.forEach(({ svg, width, height }) => {
        svg.setAttribute('width', width);
        svg.setAttribute('height', height);
      });
      if (layoutPending) {
        const mobile = document.querySelector('#pxl-header-mobile');
        const header = document.querySelector('#pxl-header-elementor');
        if (header && mobile) header.style.minHeight = window.innerWidth < 1200 ? `${mobile.offsetHeight}px` : '';
      }
      if (padding !== null) offsetElements.forEach(element => { element.style.paddingLeft = padding; });
      layoutPending = false;
    }

    function writeCounter(counter, value) {
      // Keep React's original text node; replacing textContent removes that node
      // and can break a later React reconciliation during development.
      counter.text.nodeValue = String(value);
    }

    function updateParallax() {
      // Published reference: from=max(0, top-viewport), distance=viewport,
      // smoothness=30, rounded up to three decimals, one step per rendered frame.
      const scroll = window.scrollY;
      const viewport = window.innerHeight;
      parallaxItems.forEach(item => {
        const { element, settings } = item;
        if (reduced) { element.style.transform = ''; return; }
        const from = (settings['from-scroll'] ?? Math.max(0, item.top - viewport)) | 0;
        const distance = Math.max(1, Number(settings.distance) || viewport);
        const to = (settings['to-scroll'] ?? from + distance) | 0;
        const progress = Math.min(1, Math.max(0, (scroll - from) / Math.max(1, to - from)));
        const smoothness = Math.max(1, settings.smoothness ?? 30);
        const divisor = item.initialized ? smoothness : 1;
        const nextY = ((Number(settings.y) || 0) | 0) * progress;
        const nextScale = 1 + ((Number(settings.scale) || 1) - 1) * progress;
        item.y = parallaxValue(item.y, nextY, Number(settings.y) || 0, divisor);
        item.scale = parallaxValue(item.scale, nextScale, Number(settings.scale) || 1, divisor);
        item.initialized = true;
        element.style.transform = `translate3d(0px, ${item.y}px, 0px) scale3d(${item.scale}, ${item.scale}, ${item.scale})`;
      });
    }

    function tick(time) {
      frameId = null;
      if (disposed || document.hidden) return;
      flushLayout();
      updateParallax();
      for (const [element, counter] of activeCounters) {
        counter.elapsed = Math.max(0, time - counter.startedAt);
        const progress = reduced ? 1 : Math.min(counter.elapsed / counter.duration, 1);
        writeCounter(counter, counterValue(counter.start, counter.end, progress));
        if (progress === 1) activeCounters.delete(element);
      }
      if (scrollAnimation) {
        scrollAnimation.elapsed = Math.max(0, time - scrollAnimation.startedAt);
        const progress = reduced ? 1 : Math.min(scrollAnimation.elapsed / 800, 1);
        window.scrollTo(0, scrollAnimation.start * (1 - swing(progress)));
        if (progress === 1) { document.documentElement.style.scrollBehavior = scrollAnimation.previousBehavior; scrollAnimation = null; }
      }
      if (!reduced) smokeLayers.forEach(layer => layer.update());
      if (activeCounters.size || scrollAnimation || (!reduced && (parallaxItems.length || [...smokeLayers.values()].some(layer => layer.status === 'ready')))) requestFrame();
    }

    const swipers = [...document.querySelectorAll('.pxl-swiper-container')].flatMap(element => {
      let settings;
      try { settings = JSON.parse(element.dataset.settings || '{}'); }
      catch { settings = {}; }
      const wrapper = element.querySelector('.pxl-swiper-wrapper');
      if (!wrapper) return [];
      const parent = element.closest('.pxl-swiper-slider') || element.parentElement;
      const pagination = parent.querySelector('.pxl-swiper-dots') || parent.querySelector('.pxl-swiper-pagination');
      const speed = Number(settings.speed) || 500;
      // The reference initializes these responsive rows before Elementor adds its
      // 30px stretch. Preserve the observed card width with a stable viewport
      // constraint, recalculated on resize rather than leaving stale geometry.
      const isServiceRow = Boolean(element.closest('.pxl-service-carousel1'));
      const isTeamRow = Boolean(element.closest('.pxl-team-layout1'));
      const isGalleryRow = Boolean(element.closest('.pxl-gallery-carousel1'));
      const measuredWidth = () => ((isServiceRow || isGalleryRow) && window.innerWidth < 1200) || (isTeamRow && window.innerWidth < 768)
        ? Math.max(1, element.clientWidth - 30) : undefined;
      const instance = new Swiper(element, {
        wrapperClass: 'pxl-swiper-wrapper',
        slideClass: 'pxl-swiper-slide',
        width: measuredWidth(),
        on: { beforeResize() {
          // Swiper 5 restores originalParams when crossing its smallest
          // breakpoint. Update both copies so that resize cannot restore the
          // width measured at mount.
          this.params.width = this.originalParams.width = measuredWidth();
        } },
        direction: settings.slide_direction || 'horizontal',
        effect: settings.slide_mode || 'slide',
        slidesPerGroup: Number(settings.slides_to_scroll) || 1,
        slidesPerColumn: Number(settings.slide_percolumn) || 1,
        watchSlidesProgress: true,
        watchSlidesVisibility: true,
        speed: reduced ? 0 : speed,
        loop: settings.loop === 'true',
        slidesPerView: Number(settings.slides_to_show_xs) || 1,
        spaceBetween: 0,
        autoplay: false,
        pagination: pagination ? { el: pagination, clickable: true, modifierClass: 'pxl-swiper-pagination-', bulletClass: 'pxl-swiper-pagination-bullet', bulletActiveClass: 'swiper-pagination-bullet-active', type: settings.pagination_type || 'bullets' } : { enabled: false },
        breakpoints: {
          576: { slidesPerView: Number(settings.slides_to_show_sm) || 2 },
          768: { slidesPerView: Number(settings.slides_to_show_md) || 2 },
          1025: { slidesPerView: Number(settings.slides_to_show_lg) || 2 },
          1200: { slidesPerView: Number(settings.slides_to_show) || 3 },
          1600: { slidesPerView: Number(settings.slides_to_show_xxl) || Number(settings.slides_to_show) || 3 },
        },
      });
      return [{ instance, speed }];
    });

    const revealElements = [...document.querySelectorAll('.wow')];
    const counterObserver = new IntersectionObserver(entries => {
      if (disposed) return;
      entries.forEach(({ isIntersecting, target }) => {
        if (!isIntersecting) return;
        counterObserver.unobserve(target);
        const end = Number(target.dataset.toValue || target.dataset.endnumber);
        if (!Number.isFinite(end)) return;
        const text = [...target.childNodes].find(node => node.nodeType === Node.TEXT_NODE);
        if (!text) return;
        const counter = { text, start: Number(target.dataset.fromValue) || parseInt(text.nodeValue, 10) || 0, end, elapsed: 0, startedAt: performance.now(), duration: Number(target.dataset.duration) || 2000 };
        if (reduced) writeCounter(counter, end);
        else { activeCounters.set(target, counter); requestFrame(); }
      });
    }, { threshold: 0, rootMargin: `0px 0px -${window.innerHeight * .05}px 0px` });
    document.querySelectorAll('[data-endnumber]').forEach(element => counterObserver.observe(element));

    function later(callback, delay) {
      const id = setTimeout(() => { wobbleTimers.delete(id); if (!disposed) callback(); }, delay);
      wobbleTimers.add(id);
    }
    document.querySelectorAll('.pxl-wobble').forEach(element => {
      const letters = [...element.children].filter(child => child.classList.contains('letter'));
      const animationClass = element.dataset.animation || 'pxl-jump';
      function animateLetters() {
        if (reduced || element.classList.contains('animating') || element.classList.contains('mouseover')) return;
        element.classList.add('animating', 'mouseover');
        letters.forEach(letter => letter.classList.remove(animationClass));
        // Restart the exact source CSS keyframes without replacing React nodes.
        void element.offsetWidth;
        later(() => element.classList.remove('animating'), (letters.length + 1) * 50);
        letters.forEach((letter, index) => later(() => letter.classList.add(animationClass), index * 50));
      }
      on(element, 'mouseover', animateLetters);
      on(element, 'mouseout', () => element.classList.remove('mouseover'));
      on(element, 'focusin', animateLetters);
      on(element, 'focusout', () => element.classList.remove('mouseover'));
      cleanups.push(() => { element.classList.remove('animating', 'mouseover'); letters.forEach(letter => letter.classList.remove(animationClass)); });
    });
    const scheduleLayout = () => { layoutPending = true; requestFrame(); };
    document.fonts.ready.then(() => { if (!disposed) scheduleLayout(); });
    on(window, 'resize', scheduleLayout, { passive: true });

    const stickyHeaders = [...document.querySelectorAll('.pxl-header-elementor-sticky')];
    const mobileHeader = document.querySelector('#pxl-header-mobile');
    const updateScrollState = () => {
      const fixed = window.scrollY > 100;
      document.body.classList.toggle('page-scrolled', fixed);
      document.body.classList.add('pxl-header-sticky');
      document.querySelector('.pxl-scroll-top')?.classList.toggle('pxl-on', window.scrollY > window.innerHeight);
      stickyHeaders.forEach(header => header.classList.toggle('pxl-header-fixed', fixed));
      mobileHeader?.classList.toggle('pxl-header-mobile-fixed', fixed);
    };
    on(window, 'scroll', updateScrollState, { passive: true });
    updateScrollState();

    document.querySelectorAll('.pxl-scroll-top').forEach(anchor => on(anchor, 'click', event => {
      event.preventDefault();
      if (reduced) { window.scrollTo(0, 0); return; }
      scrollAnimation = {start: window.scrollY, elapsed: 0, startedAt: performance.now(), previousBehavior: document.documentElement.style.scrollBehavior};
      document.documentElement.style.scrollBehavior = 'auto';
      requestFrame();
    }));

    const eventCards = [...document.querySelectorAll('.pxl-event-list .pxl-item--container')];
    const activateEvent = element => eventCards.forEach(card => {
      card.classList.toggle('is-popular', card === element);
      card.querySelectorAll('.btn-event').forEach(button => { button.style.display = card === element ? '' : 'none'; });
    });
    eventCards.forEach(element => {
      element.tabIndex = 0;
      on(element, 'mouseenter', () => activateEvent(element));
      on(element, 'focus', () => activateEvent(element));
      on(element, 'click', () => activateEvent(element));
    });
    if (eventCards[0]) activateEvent(eventCards[0]);

    const membershipCards = [...document.querySelectorAll('#membership .pxl-pricing1')];
    membershipCards.forEach(card => {
      const emphasize = () => membershipCards.forEach(item => item.classList.toggle('is-popular', item === card));
      on(card, 'mouseenter', emphasize);
      on(card, 'focusin', emphasize);
    });
    const tabFrames = new Map();
    cleanups.push(() => tabFrames.forEach(frame => cancelAnimationFrame(frame)));
    document.querySelectorAll('#membership .pxl-tab--title').forEach(tab => {
      tab.setAttribute('aria-selected', String(tab.classList.contains('active')));
      const section = tab.closest('#membership');
      const activate = () => {
        const target = tab.dataset.target;
        section.querySelectorAll('.pxl-tab--title').forEach(item => {
          const active = item.dataset.target === target;
          item.classList.toggle('active', active);
          item.setAttribute('aria-selected', String(active));
        });
        section.querySelectorAll('.pxl-tab--content').forEach(panel => {
          cancelAnimationFrame(tabFrames.get(panel));
          const opening = '#' + panel.id === target;
          const start = panel.getBoundingClientRect().height;
          panel.style.display = 'block';
          panel.style.height = '';
          const end = opening ? panel.getBoundingClientRect().height : 0;
          panel.style.overflow = 'hidden';
          const began = performance.now();
          let frame;
          const tick = now => {
            const progress = reduced ? 1 : Math.min(1, (now - began) / 300);
            panel.style.height = `${start + (end - start) * swing(progress)}px`;
            if (progress < 1) { frame = requestAnimationFrame(tick); tabFrames.set(panel, frame); }
            else {
              tabFrames.delete(panel);
              panel.style.height = '';
              panel.style.overflow = '';
              panel.style.display = opening ? 'block' : 'none';
            }
          };
          frame = requestAnimationFrame(tick);
          tabFrames.set(panel, frame);
        });
      };
      on(tab, 'click', activate);
      on(tab, 'keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); activate(); }
      });
    });

    const tables = [...document.querySelectorAll('.mptt-shortcode-table')];
    tables.forEach((element, index) => { element.style.display = index === 0 ? 'table' : 'none'; });
    document.querySelectorAll('.mptt-navigation-tabs a').forEach(anchor => {
      on(anchor, 'click', event => {
        event.preventDefault();
        tables.forEach(table => { table.style.display = table.id === anchor.getAttribute('href') ? 'table' : 'none'; });
        document.querySelectorAll('.mptt-navigation-tabs li').forEach(item => item.classList.remove('active'));
        anchor.parentElement.classList.add('active');
      });
    });

    document.querySelectorAll('.pxl-hidden-panel-button,.pxl-nav-mobile-button').forEach(element => {
      element.setAttribute('role', 'button');
      const type = element.matches('.pxl-nav-mobile-button') ? 'menu-mobile' : 'menu-desktop';
      element.setAttribute('aria-label', type === 'menu-mobile' ? 'Open navigation' : 'Open contact panel');
      element.tabIndex = 0;
      on(element, 'click', () => setOverlay(type));
      on(element, 'keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          setOverlay(type);
        }
      });
    });
    document.querySelectorAll('a[href*="youtube.com/watch"]').forEach(anchor => {
      on(anchor, 'click', event => { event.preventDefault(); setOverlay('video'); });
    });

    document.querySelectorAll('.smoke-canvas').forEach(canvas => {
      const layer = createReferenceSmoke(canvas);
      smokeLayers.set(canvas, layer);
      layer.ready.then(({status, error}) => {
        if (disposed) return;
        if (error) console.error(error);
        if (status === 'ready') requestFrame();
      });
    });
    cleanups.push(setupReferenceCursor());

    function updateMotionPreference() {
      reduced = motionPreference.matches;
      swipers.forEach(({ instance, speed }) => { instance.params.speed = reduced ? 0 : speed; });
      reveal?.destroy();
      reveal = null;
      tiltInstances.forEach(instance => instance.destroy());
      tiltInstances = [];
      if (!reduced) {
        reveal = createReferenceReveal();
        tiltInstances = tiltElements.map(element => {
          element.closest('.elementor-top-section')?.classList.add('pxl-image-tilt-active');
          return new VanillaTilt(element, {max: Number(element.dataset.maxtilt) || 10, speed: Number(element.dataset.speedtilt) || 400, perspective: Number(element.dataset.perspectivetilt) || 1000});
        });
      }
      if (reduced) {
        wobbleTimers.forEach(clearTimeout);
        wobbleTimers.clear();
        revealElements.forEach(element => { element.style.visibility = 'visible'; });
        activeCounters.forEach(counter => writeCounter(counter, counter.end));
        activeCounters.clear();
        tiltElements.forEach(element => { element.style.transform = ''; });
      }
      requestFrame();
    }
    on(motionPreference, 'change', updateMotionPreference);
    on(document, 'visibilitychange', () => {
      if (document.hidden) {
        if (frameId !== null) cancelAnimationFrame(frameId);
        frameId = null;
      } else {
        scheduleLayout();
      }
    });
    updateMotionPreference();

    return () => {
      disposed = true;
      if (frameId !== null) cancelAnimationFrame(frameId);
      reveal?.destroy();
      tiltInstances.forEach(instance => instance.destroy());
      counterObserver.disconnect();
      activeCounters.clear();
      smokeLayers.forEach(layer => layer.cleanup());
      smokeLayers.clear();
      wobbleTimers.forEach(clearTimeout);
      wobbleTimers.clear();
      if (scrollAnimation) document.documentElement.style.scrollBehavior = scrollAnimation.previousBehavior;
      cleanups.forEach(cleanup => cleanup());
      swipers.forEach(({ instance }) => { if (!instance.destroyed) instance.destroy(true, true); });
      tiltElements.forEach(element => { element.style.transform = ''; });
      parallaxItems.forEach(({ element }) => { element.style.transform = ''; });
    };
  }, [setOverlay]);
}
