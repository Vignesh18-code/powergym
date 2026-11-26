import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { swing, counterValue, parallaxValue } from '../src/motion/referenceTiming.js';
import ReferenceSwiper from '../src/vendor/swiper-5.3.6.js';

// Run the actual hook with observable adapter doubles. Source-math fidelity is
// tested separately against the original scripts; this suite covers scheduling,
// React text identity, preference changes, and disposal across async boundaries.
const source = readFileSync(new URL('../src/useMotion.js', import.meta.url), 'utf8')
  .replace(/^import .*;\n/gm, '')
  .replace('export default function useMotion', 'function useMotion');

function eventTarget() {
  const listeners = new Map();
  return {
    listeners,
    addEventListener(type, callback) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(callback);
    },
    removeEventListener(type, callback) {
      listeners.get(type)?.delete(callback);
      if (!listeners.get(type)?.size) listeners.delete(type);
    },
    emit(type, detail) {
      listeners.get(type)?.forEach(callback => callback({ type, detail, preventDefault() {} }));
    },
  };
}

function classList() {
  const values = new Set();
  return {
    add: (...names) => names.forEach(name => values.add(name)),
    remove: (...names) => names.forEach(name => values.delete(name)),
    contains: name => values.has(name),
    toggle(name, enabled) {
      const next = enabled ?? !values.has(name);
      if (next) values.add(name); else values.delete(name);
      return next;
    },
  };
}

function mountMotion({ reduced = false, continuous = true, carouselKind = 'generic' } = {}) {
  const preference = { ...eventTarget(), matches: reduced };
  const text = { nodeType: 3, nodeValue: '1' };
  const counter = {
    dataset: { endnumber: '251', startnumber: '1', duration: '2000' },
    childNodes: [text],
  };
  const hero = {
    dataset: { parallax: '{"y":80,"scale":1.08}' }, style: {},
    parentElement: { getBoundingClientRect: () => ({ top: 0 }) },
  };
  const tilt = {
    dataset: { maxtilt: '10', speedtilt: '400', perspectivetilt: '1000' },
    style: {}, closest: () => ({ classList: classList() }),
  };
  const revealElement = { style: {} };
  const carousel = {
    dataset: { settings: '{"speed":"500"}' },
    clientWidth: 1000,
    querySelector: () => ({}),
    closest: selector => {
      if (selector === '.pxl-swiper-slider') return { querySelector: () => ({}) };
      if (selector === '.pxl-service-carousel1' && carouselKind === 'service') return {};
      if (selector === '.pxl-team-layout1' && carouselKind === 'team') return {};
      return null;
    },
  };
  const backtop = { ...eventTarget(), classList: classList() };
  const canvas = {};
  const elements = new Map([
    ['[data-endnumber]', [counter]], ['[data-parallax]', continuous ? [hero] : []],
    ['.pxl-image-tilt', [tilt]], ['.wow', [revealElement]],
    ['.pxl-swiper-container', [carousel]], ['.smoke-canvas', [canvas]],
    ['.pxl-scroll-top', [backtop]],
  ]);
  let resolveFonts;
  const document = {
    ...eventTarget(), hidden: false,
    fonts: { ready: new Promise(resolve => { resolveFonts = resolve; }) },
    body: { classList: classList() },
    documentElement: { clientWidth: 1700, style: {} },
    querySelector: () => null,
    querySelectorAll: selector => elements.get(selector) || [],
  };
  const window = {
    ...eventTarget(), scrollY: 0, innerWidth: 1700, innerHeight: 900,
    scrollTo(_x, y) { this.scrollY = y; },
  };
  const observers = [];
  class IntersectionObserver {
    constructor(callback, options) { Object.assign(this, { callback, options, targets: [] }); observers.push(this); }
    observe(target) { this.targets.push(target); }
    unobserve(target) { this.targets = this.targets.filter(item => item !== target); }
    disconnect() { this.disconnected = true; this.targets = []; }
  }
  const swipers = [];
  class Swiper {
    constructor(element, params) {
      Object.assign(this, { element, params, originalParams: { ...params } });
      swipers.push(this);
    }
    destroy(...args) { this.destroyed = true; this.destroyArgs = args; }
  }
  const tilts = [];
  class VanillaTilt {
    constructor(element, options) { Object.assign(this, { element, options }); tilts.push(this); }
    destroy() { this.destroyed = true; }
  }
  const reveals = [];
  function createReferenceReveal() {
    const instance = { destroy() { this.destroyed = true; } };
    reveals.push(instance);
    return instance;
  }
  let resolveSmoke;
  const smoke = {
    status: 'loading', updates: 0, disposed: false,
    ready: new Promise(resolve => { resolveSmoke = resolve; }),
    update() { if (this.status === 'ready') this.updates += 1; },
    cleanup() { this.disposed = true; this.status = 'disposed'; },
  };
  const cursor = { disposed: false };
  let clock = 0;
  let nextFrame = 0;
  const frames = new Map();
  const requestFrame = callback => { const id = ++nextFrame; frames.set(id, callback); return id; };
  const cancelFrame = id => frames.delete(id);
  let cleanup;
  const dependencies = {
    useEffect: callback => { cleanup = callback(); },
    Swiper, VanillaTilt, createReferenceReveal, setupReferenceMembership: () => () => {},
    createReferenceSmoke: () => smoke,
    setupReferenceCursor: () => () => { cursor.disposed = true; },
    swing, counterValue, parallaxValue,
    matchMedia: () => preference,
    document, window, IntersectionObserver,
    performance: { now: () => clock },
    requestAnimationFrame: requestFrame, cancelAnimationFrame: cancelFrame,
    Node: { TEXT_NODE: 3 },
  };
  new Function(...Object.keys(dependencies), `${source}; useMotion(() => {});`)(...Object.values(dependencies));
  return {
    document, window, preference, observers, frames, counter, text, swipers, tilts, reveals, smoke, cursor, hero, carousel, backtop,
    cleanup: () => cleanup(), resolveFonts,
    loadSmoke() { smoke.status = 'ready'; resolveSmoke({ status: 'ready' }); },
    frame(time) {
      clock = time;
      const pending = [...frames.values()];
      frames.clear();
      pending.forEach(callback => callback(time));
    },
    revealCounter() {
      observers.find(observer => observer.targets.includes(counter))
        .callback([{ isIntersecting: true, target: counter }]);
    },
  };
}

test('counter updates preserve React text nodes and finish at the supplied value', () => {
  const motion = mountMotion({ continuous: false });
  motion.revealCounter();
  for (let time = 0; time <= 2000; time += 100) motion.frame(time);
  assert.equal(motion.text.nodeValue, '251');
  assert.equal(motion.counter.childNodes[0], motion.text);
  assert.equal(motion.frames.size, 0, 'completed counters alone do not retain an idle animation loop');
  motion.cleanup();
});

test('hidden pages stop the frame driver while counters catch up to elapsed wall time on return', () => {
  const motion = mountMotion();
  motion.revealCounter();
  motion.frame(0);
  motion.frame(100);
  const visibleValue = motion.text.nodeValue;
  assert.notEqual(visibleValue, '1', 'counter has begun before the tab is hidden');
  motion.document.hidden = true;
  motion.document.emit('visibilitychange');
  assert.equal(motion.frames.size, 0);
  motion.document.hidden = false;
  motion.document.emit('visibilitychange');
  assert.equal(motion.frames.size, 1);
  motion.frame(10_000);
  assert.equal(motion.text.nodeValue, '251', 'original jQuery counters finish according to elapsed time, including hidden time');
  motion.cleanup();
});

test('a counter revealed later uses its observation time and does not cap sparse frame intervals', () => {
  const motion = mountMotion({ continuous: false });
  motion.frame(5000);
  motion.revealCounter();
  motion.frame(5000);
  assert.equal(motion.text.nodeValue, '1');
  motion.frame(7000);
  assert.equal(motion.text.nodeValue, '251', 'two seconds elapsed even though there was only one intervening animation frame');
  assert.equal(motion.frames.size, 0);
  motion.cleanup();
});

test('back-to-top uses the click time and completes its 800ms wall-clock animation across sparse frames', () => {
  const motion = mountMotion({ continuous: false });
  motion.frame(5000);
  motion.window.scrollY = 1000;
  motion.document.documentElement.style.scrollBehavior = 'smooth';
  motion.backtop.emit('click');
  assert.equal(motion.document.documentElement.style.scrollBehavior, 'auto');
  motion.frame(5000);
  assert.equal(motion.window.scrollY, 1000);
  motion.frame(5800);
  assert.equal(motion.window.scrollY, 0);
  assert.equal(motion.document.documentElement.style.scrollBehavior, 'smooth');
  assert.equal(motion.frames.size, 0);
  motion.cleanup();
});

test('responsive widths survive Swiper 5 restoring originalParams below its smallest breakpoint', () => {
  // The real constructor installs the vendor's prototype methods. No browser
  // or carousel is mounted by this SSR-safe init:false instance.
  new ReferenceSwiper({ init: false });
  for (const [kind, mobileWidth, expected] of [['service', 376, 346], ['team', 380, 350]]) {
    const motion = mountMotion({ carouselKind: kind });
    const swiper = motion.swipers[0];
    assert.equal(swiper.params.width, undefined, 'desktop lets Swiper measure its own width');
    motion.window.innerWidth = 390;
    motion.carousel.clientWidth = mobileWidth;
    swiper.params.on.beforeResize.call(swiper);
    assert.equal(swiper.params.width, expected);
    assert.equal(swiper.originalParams.width, expected, 'the vendor fallback copy must receive the new measurement too');
    swiper.currentBreakpoint = '768';
    swiper.getBreakpoint = () => 'max'; // Swiper 5 returns max below 576.
    swiper.emit = () => {};
    ReferenceSwiper.prototype.setBreakpoint.call(swiper);
    assert.equal(swiper.params.width, expected, 'actual vendor fallback must not restore the mount-time width');
    motion.window.innerWidth = 1700;
    swiper.params.on.beforeResize.call(swiper);
    assert.equal(swiper.params.width, undefined);
    assert.equal(swiper.originalParams.width, undefined);
    motion.cleanup();
  }
});

test('live reduced motion finishes counters, disposes animation vendors, and suspends continuous work', () => {
  const motion = mountMotion();
  motion.revealCounter();
  motion.preference.matches = true;
  motion.preference.emit('change');
  motion.frame(100);
  assert.equal(motion.text.nodeValue, '251');
  assert.equal(motion.frames.size, 0);
  assert.equal(motion.hero.style.transform, '');
  assert.equal(motion.swipers[0].params.speed, 0);
  assert.ok(motion.tilts.every(instance => instance.destroyed));
  assert.ok(motion.reveals.every(instance => instance.destroyed));
  motion.preference.matches = false;
  motion.preference.emit('change');
  assert.equal(motion.frames.size, 1);
  assert.equal(motion.swipers[0].params.speed, 500);
  assert.equal(motion.tilts.length, 2);
  assert.equal(motion.reveals.length, 2);
  assert.equal(motion.tilts.at(-1).destroyed, undefined);
  motion.cleanup();
});

test('an initial reduced-motion preference never creates reveal or tilt runtimes', () => {
  const motion = mountMotion({ reduced: true });
  motion.revealCounter();
  motion.frame(0);
  assert.equal(motion.text.nodeValue, '251');
  assert.equal(motion.tilts.length, 0);
  assert.equal(motion.reveals.length, 0);
  assert.equal(motion.frames.size, 0);
  assert.equal(motion.smoke.updates, 0);
  motion.cleanup();
});

test('a ready smoke layer shares the frame driver and pauses while hidden', async () => {
  const motion = mountMotion({ continuous: false });
  motion.frame(0);
  assert.equal(motion.frames.size, 0);
  motion.loadSmoke();
  await Promise.resolve();
  assert.equal(motion.frames.size, 1);
  motion.frame(100);
  assert.equal(motion.smoke.updates, 1);
  assert.equal(motion.frames.size, 1);
  motion.document.hidden = true;
  motion.document.emit('visibilitychange');
  assert.equal(motion.frames.size, 0);
  motion.frame(5000);
  assert.equal(motion.smoke.updates, 1);
  motion.cleanup();
});

test('unmount disposes every adapter and ignores late fonts and smoke readiness', async () => {
  const motion = mountMotion();
  motion.revealCounter();
  motion.cleanup();
  assert.equal(motion.frames.size, 0);
  assert.equal(motion.document.listeners.size, 0);
  assert.equal(motion.window.listeners.size, 0);
  assert.equal(motion.preference.listeners.size, 0);
  assert.ok(motion.observers.every(observer => observer.disconnected));
  assert.ok(motion.tilts.every(instance => instance.destroyed));
  assert.ok(motion.reveals.every(instance => instance.destroyed));
  assert.ok(motion.swipers.every(instance => instance.destroyed));
  assert.deepEqual(motion.swipers[0].destroyArgs, [true, true]);
  assert.equal(motion.cursor.disposed, true);
  assert.equal(motion.smoke.disposed, true);
  motion.resolveFonts();
  motion.loadSmoke();
  await Promise.resolve();
  assert.equal(motion.frames.size, 0);
  assert.equal(motion.smoke.updates, 0);
});
