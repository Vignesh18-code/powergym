import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { setupReferenceCursor } from '../src/motion/referenceCursor.js';

// The fixture is the unmodified script from the reference theme:
// https://demo.bravisthemes.com/hadkaur/wp-content/themes/hadkaur/assets/js/libs/cursor.js?ver=1.0.0
const reference = readFileSync(new URL('./fixtures/reference-cursor.js', import.meta.url), 'utf8');

class Events {
  listeners = new Map();
  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type).add(fn);
  }
  removeEventListener(type, fn) { this.listeners.get(type)?.delete(fn); }
  emit(type, event = {}) { this.listeners.get(type)?.forEach(fn => fn({ target: this, ...event })); }
}

class Element extends Events {
  constructor(tag = 'div') {
    super(); this.tagName = tag; this.children = []; this.attributes = {}; this.style = {};
    this.classes = new Set(); this.textContent = ''; this.offsetWidth = 24; this.offsetHeight = 24;
    this.classList = {
      add: (...names) => names.forEach(name => this.classes.add(name)),
      remove: (...names) => names.forEach(name => this.classes.delete(name)),
      toggle: (name, force = !this.classes.has(name)) => force ? this.classes.add(name) : this.classes.delete(name),
    };
  }
  set className(value) { this.classes = new Set(value.split(/\s+/)); }
  get className() { return [...this.classes].join(' '); }
  get innerHTML() { return this.textContent; }
  set innerHTML(value) { this.textContent = value; }
  setAttribute(name, value) { this.attributes[name] = value; }
  getAttribute(name) { return this.attributes[name] ?? null; }
  appendChild(child) { this.children.push(child); child.parentElement = this; return child; }
  remove() { this.parentElement.children = this.parentElement.children.filter(child => child !== this); this.parentElement = null; }
  get isConnected() { return this.tagName === 'body' || Boolean(this.parentElement?.isConnected); }
  matches(selector) {
    if (selector.startsWith('.')) return this.classes.has(selector.slice(1));
    if (selector.startsWith('[')) return selector.slice(1, -1) in this.attributes;
    return this.tagName === selector;
  }
  querySelectorAll(selector) {
    const selectors = String(selector).split(',');
    return this.children.flatMap(child => [...(selectors.some(s => child.matches(s)) ? [child] : []), ...child.querySelectorAll(selector)]);
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
}

function environment() {
  const body = new Element('body');
  const doc = Object.assign(new Events(), {
    body, hidden: false, createElement: tag => new Element(tag),
    querySelectorAll: selector => body.querySelectorAll(selector),
    querySelector: selector => selector === 'body' ? body : body.querySelector(selector),
  });
  let frameId = 0;
  const frames = new Map();
  const win = Object.assign(new Events(), {
    document: doc, innerWidth: 1440,
    requestAnimationFrame: fn => { const id = ++frameId; frames.set(id, fn); return id; },
    cancelAnimationFrame: id => frames.delete(id),
    MutationObserver: class { observe() {} disconnect() {} },
  });
  const link = body.appendChild(new Element('a'));
  const drag = body.appendChild(new Element()); drag.setAttribute('data-cursor-drap', 'DRAG');
  const animatedSection = body.appendChild(new Element()); animatedSection.className = 'pxl-mouse-animation-yes';
  return {
    doc, win, link, drag, animatedSection, frames,
    frame() { const callbacks = [...frames.values()]; frames.clear(); callbacks.forEach(fn => fn()); },
    snapshot() {
      const cursor = doc.querySelector('.pxl-js-cursor');
      return {
        classes: [...cursor.classes].sort(), transform: cursor.style.transform,
        sectionClasses: [...doc.querySelector('.pxl-cursor-section').classes].sort(),
        bodyClasses: [...body.classes].sort(), label: cursor.querySelector('.pxl-js-drap').textContent,
      };
    },
  };
}

function mountReference(env) {
  // Build the same original markup without running the replacement behavior.
  const cursor = env.doc.body.appendChild(new Element()); cursor.className = 'pxl-cursor pxl-js-cursor style-default';
  const wrapper = cursor.appendChild(new Element()); wrapper.className = 'pxl-cursor-wrapper';
  for (const part of ['follower', 'label', 'drap', 'icon']) {
    wrapper.appendChild(new Element()).className = `pxl-cursor--${part} pxl-js-${part}`;
  }
  env.doc.body.appendChild(new Element()).className = 'pxl-cursor-section';
  const context = env.win;
  context.window = context; context.jQuery = {};
  vm.runInNewContext(reference, context);
  context.onload();
}

test('cursor frame positions and interaction classes match the original script', () => {
  const original = environment(); mountReference(original);
  const current = environment(); const cleanup = setupReferenceCursor({ document: current.doc, window: current.win });
  const actions = [
    e => e.frame(),
    e => { e.doc.emit('mousemove', { clientX: 321, clientY: 654 }); e.frame(); },
    e => e.drag.emit('mouseenter'),
    e => e.doc.emit('mousedown'),
    e => e.doc.emit('mouseup'),
    e => e.drag.emit('mouseleave'),
    e => e.link.emit('mouseenter'),
    e => e.link.emit('mouseleave'),
    e => e.animatedSection.emit('mouseenter'),
    e => e.animatedSection.emit('mouseleave'),
    e => { e.win.innerWidth = 991; e.win.emit('resize'); },
    e => { e.win.innerWidth = 992; e.win.emit('resize'); },
  ];
  actions.forEach((action, index) => {
    action(original); action(current);
    assert.deepEqual(current.snapshot(), original.snapshot(), `source parity after action ${index}`);
  });
  cleanup();
});

test('cursor cleanup removes its nodes, scheduled frame, and listeners', () => {
  const env = environment();
  const cleanup = setupReferenceCursor({ document: env.doc, window: env.win });
  env.drag.emit('mouseenter'); cleanup();
  assert.equal(env.doc.querySelector('.pxl-js-cursor'), null);
  assert.equal(env.doc.querySelector('.pxl-cursor-section'), null);
  assert.equal(env.frames.size, 0);
  for (const target of [env.doc, env.win, env.link, env.drag, env.animatedSection]) {
    assert.ok([...target.listeners.values()].every(set => set.size === 0));
  }
});
