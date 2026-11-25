import { useEffect } from 'react';
import Swiper from 'swiper';
import { Pagination, Keyboard, A11y } from 'swiper/modules';
import Lenis from 'lenis';

export default function useMotion(setOverlay) {
  useEffect(() => {
    const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
    let reduced = motionPreference.matches;
    let disposed = false;
    let lenis = null;
    let overlayOpen = false;
    const activeLetterAnimations = new Set();
    const transitionTimers = new Map();
    const tiltBounds = new Map();
    let frameId = null;
    let previousTime = null;
    let layoutPending = true;
    const cleanups = [];
    const activeCounters = new Map();
    const visibleSmoke = new Set();
    const pendingTilts = new Map();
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
      const padding = layoutPending ? Math.max(15, (document.documentElement.clientWidth - 1300) / 2) : null;
      const parallaxPositions = layoutPending ? parallaxItems.map(item => ({ item, top: item.element.parentElement.getBoundingClientRect().top + window.scrollY })) : [];
      const tilts = [...pendingTilts].map(([element, point]) => {
        if (!point) return { element, transform: '' };
        const bounds = tiltBounds.get(element) || element.getBoundingClientRect();
        if (!bounds.width || !bounds.height) return { element, transform: '' };
        const x = Math.min(1, Math.max(0, (point.x - bounds.left) / bounds.width));
        const y = Math.min(1, Math.max(0, (point.y - bounds.top) / bounds.height));
        const maxTilt = Number(element.dataset.maxtilt) || 10;
        const perspective = Number(element.dataset.perspectivetilt) || 1000;
        return { element, transform: `perspective(${perspective}px) rotateX(${(y * maxTilt * 2 - maxTilt).toFixed(2)}deg) rotateY(${(maxTilt - x * maxTilt * 2).toFixed(2)}deg)` };
      });
      parallaxPositions.forEach(({ item, top }) => { item.top = top; });
      outlines.forEach(({ svg, width, height }) => {
        svg.setAttribute('width', width);
        svg.setAttribute('height', height);
      });
      if (padding !== null) offsetElements.forEach(element => { element.style.paddingLeft = `${padding}px`; });
      tilts.forEach(({ element, transform }) => { element.style.transform = transform; });
      layoutPending = false;
      pendingTilts.clear();
    }

    function writeCounter(counter, value) {
      // Keep React's original text node; replacing textContent removes that node
      // and can break a later React reconciliation during development.
      counter.text.nodeValue = String(value);
    }

    function drawSmoke(layer, frameScale) {
      const { context, particles } = layer;
      context.clearRect(0, 0, 960, 400);
      for (const particle of particles) {
        particle.x += particle.vx * frameScale;
        particle.y += particle.vy * frameScale;
        if (particle.x < 0 || particle.x > 960) particle.vx *= -1;
        if (particle.y < 0 || particle.y > 400) particle.vy *= -1;
        const gradient = context.createRadialGradient(particle.x, particle.y, 0, particle.x, particle.y, particle.radius);
        gradient.addColorStop(0, 'rgba(210,200,215,.035)');
        gradient.addColorStop(1, 'rgba(210,200,215,0)');
        context.fillStyle = gradient;
        context.fillRect(particle.x - particle.radius, particle.y - particle.radius, particle.radius * 2, particle.radius * 2);
      }
    }

    function updateParallax(delta) {
      // Published reference: from=max(0, top-viewport), distance=viewport,
      // smoothness=30, rounded up to three decimals. Normalize to 60 Hz.
      const scroll = window.scrollY;
      const viewport = window.innerHeight;
      parallaxItems.forEach(item => {
        const { element, settings } = item;
        if (reduced) { element.style.transform = ''; return; }
        const from = settings['from-scroll'] ?? Math.max(0, item.top - viewport);
        const distance = Math.max(1, Number(settings.distance) || viewport);
        const to = settings['to-scroll'] ?? from + distance;
        const progress = Math.min(1, Math.max(0, (scroll - from) / Math.max(1, to - from)));
        const smoothness = Math.max(1, settings.smoothness ?? 30);
        const factor = item.initialized ? 1 - Math.pow(1 - 1 / smoothness, delta / (1000 / 60)) : 1;
        const nextY = (Number(settings.y) || 0) * progress;
        const nextScale = 1 + ((Number(settings.scale) || 1) - 1) * progress;
        item.y = Math.ceil((item.y + (nextY - item.y) * factor) * 1000) / 1000;
        item.scale = Math.ceil((item.scale + (nextScale - item.scale) * factor) * 1000) / 1000;
        item.initialized = true;
        element.style.transform = `translate3d(0px, ${item.y}px, 0px) scale3d(${item.scale}, ${item.scale}, ${item.scale})`;
      });
    }

    function tick(time) {
      frameId = null;
      if (disposed || document.hidden) return;
      const delta = previousTime === null ? 0 : Math.min(time - previousTime, 100);
      previousTime = time;
      flushLayout();
      lenis?.raf(time);
      updateParallax(delta);
      for (const [element, counter] of activeCounters) {
        counter.elapsed += delta;
        const progress = reduced ? 1 : Math.min(counter.elapsed / counter.duration, 1);
        writeCounter(counter, Math.round(counter.start + (counter.end - counter.start) * (1 - (1 - progress) ** 3)));
        if (progress === 1) activeCounters.delete(element);
      }
      if (!reduced) visibleSmoke.forEach(layer => drawSmoke(layer, delta / (1000 / 60)));
      if (lenis || activeCounters.size || (!reduced && visibleSmoke.size)) requestFrame();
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
      const measuredWidth = () => (isServiceRow && window.innerWidth < 1200) || (isTeamRow && window.innerWidth < 768)
        ? Math.max(1, element.clientWidth - 30) : null;
      const instance = new Swiper(element, {
        modules: [Pagination, Keyboard, A11y],
        wrapperClass: 'pxl-swiper-wrapper',
        slideClass: 'pxl-swiper-slide',
        width: measuredWidth(),
        on: { beforeResize(instance) { instance.params.width = measuredWidth(); } },
        watchSlidesProgress: true,
        speed: reduced ? 0 : speed,
        loop: settings.loop === 'true',
        slidesPerView: Number(settings.slides_to_show_xs) || 1,
        spaceBetween: 0,
        grabCursor: true,
        keyboard: { enabled: true, onlyInViewport: true },
        pagination: pagination ? { el: pagination, clickable: true, modifierClass: 'pxl-swiper-pagination-', bulletClass: 'pxl-swiper-pagination-bullet', bulletActiveClass: 'swiper-pagination-bullet-active' } : { enabled: false },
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

    const revealObserver = new IntersectionObserver(entries => {
      if (disposed) return;
      entries.forEach(({ isIntersecting, target }) => {
        if (!isIntersecting) return;
        target.style.animationDelay = target.dataset.wowDelay || '0ms';
        target.style.visibility = 'visible';
        target.classList.add('animated');
        revealObserver.unobserve(target);
      });
    }, { threshold: 0 });
    const revealElements = [...document.querySelectorAll('.wow')];
    revealElements.forEach(element => {
      element.style.visibility = reduced ? 'visible' : 'hidden';
      if (element.dataset.wowDuration) element.style.animationDuration = element.dataset.wowDuration;
      if (!reduced) revealObserver.observe(element);
      on(element, 'animationend', event => {
        if (event.target === element) element.classList.remove('animated');
      });
    });

    const counterObserver = new IntersectionObserver(entries => {
      if (disposed) return;
      entries.forEach(({ isIntersecting, target }) => {
        if (!isIntersecting) return;
        counterObserver.unobserve(target);
        const end = Number(target.dataset.endnumber);
        if (!Number.isFinite(end)) return;
        const text = [...target.childNodes].find(node => node.nodeType === Node.TEXT_NODE);
        if (!text) return;
        const counter = { text, start: Number(target.dataset.startnumber) || 1, end, elapsed: 0, duration: Number(target.dataset.duration) || 2000 };
        if (reduced) writeCounter(counter, end);
        else { activeCounters.set(target, counter); requestFrame(); }
      });
    }, { threshold: 0.5 });
    document.querySelectorAll('[data-endnumber]').forEach(element => counterObserver.observe(element));

    document.querySelectorAll('.pxl-wobble').forEach(element => {
      const letters = [...element.children].filter(child => child.classList.contains('letter'));
      const animateLetters = () => {
        if (reduced || !letters.length || element.classList.contains('animating')) return;
        element.classList.add('animating');
        const animations = letters.map((letter, index) => {
          const animation = letter.animate([
            { transform: 'scaleX(1)' },
            { transform: 'scaleX(0)', offset: 0.5 },
            { transform: 'scaleX(1)' },
          ], { duration: 300, delay: index * 50, easing: 'ease' });
          activeLetterAnimations.add(animation);
          return animation;
        });
        Promise.allSettled(animations.map(animation => animation.finished)).then(() => {
          animations.forEach(animation => activeLetterAnimations.delete(animation));
          if (!disposed) element.classList.remove('animating');
        });
      };
      on(element, 'mouseenter', animateLetters);
      on(element, 'focusin', animateLetters);
      cleanups.push(() => element.classList.remove('animating'));
    });
    const scheduleLayout = () => { layoutPending = true; requestFrame(); };
    document.fonts.ready.then(() => { if (!disposed) scheduleLayout(); });
    on(window, 'resize', scheduleLayout, { passive: true });

    const stickyHeaders = [...document.querySelectorAll('.pxl-header-elementor-sticky')];
    const mobileHeader = document.querySelector('#pxl-header-mobile');
    const updateScrollState = () => {
      const fixed = window.scrollY > 100;
      document.body.classList.toggle('page-scrolled', fixed);
      stickyHeaders.forEach(header => header.classList.toggle('pxl-header-fixed', fixed));
      mobileHeader?.classList.toggle('pxl-header-mobile-fixed', fixed);
    };
    on(window, 'scroll', updateScrollState, { passive: true });
    updateScrollState();

    const destinations = ['home', 'timetable', 'services', 'about', 'news', 'contact'];
    document.querySelectorAll('.pxl-menu-primary').forEach(menu => {
      [...menu.children].forEach((item, index) => {
        if (destinations[index]) item.querySelector('a')?.setAttribute('href', `#${destinations[index]}`);
      });
    });

    const eventCards = [...document.querySelectorAll('.pxl-event-list .pxl-item--container')];
    const activateEvent = element => eventCards.forEach(card => card.classList.toggle('is-popular', card === element));
    eventCards.forEach(element => {
      element.tabIndex = 0;
      on(element, 'mouseenter', () => activateEvent(element));
      on(element, 'focus', () => activateEvent(element));
      on(element, 'click', () => activateEvent(element));
    });
    if (eventCards[0]) activateEvent(eventCards[0]);

    const tables = [...document.querySelectorAll('.mptt-shortcode-table')];
    tables.forEach((element, index) => { element.style.display = index === 0 ? 'table' : 'none'; });
    document.querySelectorAll('.mptt-navigation-tabs a').forEach(anchor => {
      on(anchor, 'click', event => {
        event.preventDefault();
        tables.forEach(table => { table.style.display = table.id === anchor.getAttribute('href') ? 'table' : 'none'; });
        document.querySelectorAll('.mptt-navigation-tabs li').forEach(item => item.classList.remove('active'));
        anchor.parentElement.classList.add('active');
        lenis?.resize();
      });
    });

    document.querySelectorAll('.pxl-hidden-panel-button,.pxl-nav-mobile-button').forEach(element => {
      element.setAttribute('role', 'button');
      element.setAttribute('aria-label', 'Open navigation');
      element.tabIndex = 0;
      on(element, 'click', () => setOverlay('menu'));
      on(element, 'keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          setOverlay('menu');
        }
      });
    });
    document.querySelectorAll('a[href*="youtube.com/watch"]').forEach(anchor => {
      on(anchor, 'click', event => { event.preventDefault(); setOverlay('video'); });
    });

    tiltElements.forEach(element => {
      const initialTransition = element.style.transition;
      const transition = () => {
        clearTimeout(transitionTimers.get(element));
        element.style.transition = `${Number(element.dataset.speedtilt) || 400}ms cubic-bezier(.03,.98,.52,.99)`;
        transitionTimers.set(element, setTimeout(() => {
          transitionTimers.delete(element);
          if (!disposed) element.style.transition = 'none';
        }, Number(element.dataset.speedtilt) || 400));
      };
      on(element, 'pointerenter', event => {
        if (reduced || event.pointerType === 'touch') return;
        const bounds = element.getBoundingClientRect();
        tiltBounds.set(element, { left: bounds.left, top: bounds.top, width: element.offsetWidth, height: element.offsetHeight });
        transition();
      });
      cleanups.push(() => { element.style.transition = initialTransition; });
      on(element, 'pointermove', event => {
        if (reduced || event.pointerType === 'touch') return;
        pendingTilts.set(element, { x: event.clientX, y: event.clientY });
        requestFrame();
      }, { passive: true });
      on(element, 'pointerleave', () => { if (!reduced) transition(); tiltBounds.delete(element); pendingTilts.set(element, null); requestFrame(); });
    });

    // The same subtle smoke is drawn only while its section is onscreen. The
    // delta multiplier preserves 60 Hz motion speed on 120/144 Hz displays.
    const smokeLayers = new Map();
    document.querySelectorAll('.smoke-canvas').forEach(canvas => {
      const context = canvas.getContext('2d');
      if (!context) return;
      canvas.width = 960;
      canvas.height = 400;
      smokeLayers.set(canvas, {
        context,
        particles: Array.from({ length: 5 }, () => ({
          x: Math.random() * 960,
          y: Math.random() * 400,
          vx: (Math.random() - 0.5) * 0.4,
          vy: (Math.random() - 0.5) * 0.15,
          radius: 130 + Math.random() * 140,
        })),
      });
    });
    const smokeObserver = new IntersectionObserver(entries => {
      if (disposed) return;
      entries.forEach(({ target, isIntersecting }) => {
        const layer = smokeLayers.get(target);
        if (isIntersecting) visibleSmoke.add(layer);
        else visibleSmoke.delete(layer);
      });
      if (!reduced && visibleSmoke.size) requestFrame();
    });
    smokeLayers.forEach((_, canvas) => smokeObserver.observe(canvas));

    function updateMotionPreference() {
      reduced = motionPreference.matches;
      lenis?.destroy();
      lenis = reduced ? null : new Lenis({ duration: 1.15, smoothWheel: true, anchors: { offset: -85 } });
      if (overlayOpen || document.hidden) lenis?.stop();
      swipers.forEach(({ instance, speed }) => { instance.params.speed = reduced ? 0 : speed; });
      if (reduced) {
        activeLetterAnimations.forEach(animation => animation.cancel());
        activeLetterAnimations.clear();
        revealObserver.disconnect();
        revealElements.forEach(element => { element.style.visibility = 'visible'; });
        activeCounters.forEach(counter => writeCounter(counter, counter.end));
        activeCounters.clear();
        tiltElements.forEach(element => { element.style.transform = ''; });
        pendingTilts.clear();
        smokeLayers.forEach(({ context }) => context.clearRect(0, 0, 960, 400));
      }
      previousTime = null;
      requestFrame();
    }
    on(motionPreference, 'change', updateMotionPreference);
    on(window, 'hadkaur:overlaychange', event => {
      overlayOpen = Boolean(event.detail?.open);
      if (overlayOpen) lenis?.stop();
      else if (!document.hidden) lenis?.start();
      swipers.forEach(({ instance }) => {
        if (overlayOpen) instance.keyboard?.disable();
        else instance.keyboard?.enable();
      });
    });
    on(document, 'visibilitychange', () => {
      previousTime = null;
      if (document.hidden) {
        if (frameId !== null) cancelAnimationFrame(frameId);
        frameId = null;
        lenis?.stop();
        activeLetterAnimations.forEach(animation => animation.pause());
      } else {
        activeLetterAnimations.forEach(animation => animation.play());
        if (!overlayOpen) lenis?.start();
        scheduleLayout();
      }
    });
    updateMotionPreference();

    return () => {
      disposed = true;
      if (frameId !== null) cancelAnimationFrame(frameId);
      lenis?.destroy();
      revealObserver.disconnect();
      counterObserver.disconnect();
      smokeObserver.disconnect();
      activeCounters.clear();
      visibleSmoke.clear();
      pendingTilts.clear();
      activeLetterAnimations.forEach(animation => animation.cancel());
      activeLetterAnimations.clear();
      transitionTimers.forEach(timer => clearTimeout(timer));
      transitionTimers.clear();
      tiltBounds.clear();
      cleanups.forEach(cleanup => cleanup());
      swipers.forEach(({ instance }) => { if (!instance.destroyed) instance.destroy(true, true); });
      tiltElements.forEach(element => { element.style.transform = ''; });
      parallaxItems.forEach(({ element }) => { element.style.transform = ''; });
    };
  }, [setOverlay]);
}
