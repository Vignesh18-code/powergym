import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Exercise the hook's scheduling contract without a DOM/browser dependency.
// Visual measurements remain browser checks; these regressions cover lifecycle
// leaks that are difficult to see in screenshots.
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
      listeners.get(type)?.forEach(callback => callback({ type, detail }));
    },
  };
}

function mountMotion() {
  const preference = { ...eventTarget(), matches: false };
  const text = { nodeType: 3, nodeValue: '1' };
  const counter = {
    dataset: { endnumber: '251', startnumber: '1', duration: '2000' },
    childNodes: [text],
  };
  let resolveFonts;
  const fontsReady = new Promise(resolve => { resolveFonts = resolve; });
  const document = {
    ...eventTarget(),
    hidden: false,
    fonts: { ready: fontsReady },
    body: { classList: { toggle() {} } },
    documentElement: { clientWidth: 1700 },
    querySelector: () => null,
    querySelectorAll: selector => selector === '[data-endnumber]' ? [counter] : [],
  };
  const window = { ...eventTarget(), scrollY: 0, innerWidth: 1700, innerHeight: 900 };
  const observers = [];
  class IntersectionObserver {
    constructor(callback) { this.callback = callback; this.targets = []; observers.push(this); }
    observe(target) { this.targets.push(target); }
    unobserve(target) { this.targets = this.targets.filter(item => item !== target); }
    disconnect() { this.disconnected = true; this.targets = []; }
  }
  const scrollingInstances = [];
  class Lenis {
    constructor() { this.stopped = false; scrollingInstances.push(this); }
    raf() {}
    resize() {}
    stop() { this.stopped = true; }
    start() { this.stopped = false; }
    destroy() { this.destroyed = true; }
  }
  let nextFrame = 0;
  const frames = new Map();
  const requestFrame = callback => { const id = ++nextFrame; frames.set(id, callback); return id; };
  const cancelFrame = id => frames.delete(id);
  let cleanup;
  const invoke = new Function(
    'useEffect', 'Swiper', 'Pagination', 'Keyboard', 'A11y', 'Lenis',
    'matchMedia', 'document', 'window', 'IntersectionObserver',
    'requestAnimationFrame', 'cancelAnimationFrame', 'Node',
    `${source}; useMotion(() => {});`,
  );
  invoke(callback => { cleanup = callback(); }, class {}, null, null, null, Lenis,
    () => preference, document, window, IntersectionObserver, requestFrame, cancelFrame,
    { TEXT_NODE: 3 });
  return {
    document, window, preference, observers, frames, counter, text, scrollingInstances,
    cleanup: () => cleanup(), resolveFonts,
    frame(time) {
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
  const motion = mountMotion();
  motion.revealCounter();
  for (let time = 0; time <= 2000; time += 100) motion.frame(time);
  assert.equal(motion.text.nodeValue, '251');
  assert.equal(motion.counter.childNodes[0], motion.text);
  assert.equal(motion.frames.size, 1, 'scrolling and effects share one driver');
  motion.cleanup();
});

test('hidden pages stop work and resume counters without a time jump', () => {
  const motion = mountMotion();
  motion.revealCounter();
  motion.frame(0);
  motion.frame(100);
  const visibleValue = motion.text.nodeValue;
  motion.document.hidden = true;
  motion.document.emit('visibilitychange');
  assert.equal(motion.frames.size, 0);
  assert.equal(motion.scrollingInstances.at(-1).stopped, true);
  motion.document.hidden = false;
  motion.document.emit('visibilitychange');
  motion.frame(10_000);
  assert.equal(motion.text.nodeValue, visibleValue);
  assert.equal(motion.scrollingInstances.at(-1).stopped, false);
  motion.cleanup();
});

test('live reduced-motion preference ends counters and removes the idle RAF', () => {
  const motion = mountMotion();
  motion.revealCounter();
  motion.preference.matches = true;
  motion.preference.emit('change');
  motion.frame(100);
  assert.equal(motion.text.nodeValue, '251');
  assert.equal(motion.frames.size, 0);
  assert.equal(motion.scrollingInstances.at(-1).destroyed, true);
  motion.preference.matches = false;
  motion.preference.emit('change');
  assert.equal(motion.frames.size, 1);
  motion.cleanup();
});

test('opening an overlay locks scrolling, including after returning to the tab', () => {
  const motion = mountMotion();
  motion.window.emit('hadkaur:overlaychange', { open: true });
  assert.equal(motion.scrollingInstances.at(-1).stopped, true);
  motion.document.hidden = true;
  motion.document.emit('visibilitychange');
  motion.document.hidden = false;
  motion.document.emit('visibilitychange');
  assert.equal(motion.scrollingInstances.at(-1).stopped, true);
  motion.window.emit('hadkaur:overlaychange', { open: false });
  assert.equal(motion.scrollingInstances.at(-1).stopped, false);
  motion.cleanup();
});

test('unmount clears frames/listeners/observers and ignores late font readiness', async () => {
  const motion = mountMotion();
  motion.revealCounter();
  motion.cleanup();
  assert.equal(motion.frames.size, 0);
  assert.equal(motion.document.listeners.size, 0);
  assert.equal(motion.window.listeners.size, 0);
  assert.equal(motion.preference.listeners.size, 0);
  assert.ok(motion.observers.every(observer => observer.disconnected));
  assert.ok(motion.scrollingInstances.every(instance => instance.destroyed));
  motion.resolveFonts();
  await Promise.resolve();
  assert.equal(motion.frames.size, 0);
});
