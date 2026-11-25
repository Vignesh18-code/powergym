import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
import {
  swing, counterValue, parallaxTarget, parallaxValue,
  REFERENCE_TIMING, REFERENCE_XSPIN_KEYFRAMES, REFERENCE_XSPIN_OPTIONS,
} from '../src/motion/referenceTiming.js';

const fixture = name => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');
const parallaxSource = fixture('referenceParallax.original.js');
const numeratorSource = fixture('referenceNumerator.original.js');
const jquerySource = fixture('referenceJquery.original.js');
const mainSource = fixture('referenceMain.original.js');
// Evaluate the exact easing function in the downloaded jQuery, not a duplicate
// handwritten formula that would silently agree with an incorrect port.
const swingDefinition = jquerySource.match(/swing:(function\(\w+\)\{[^}]+\})/);
assert.ok(swingDefinition, 'published jQuery swing must be present');
const originalSwing = vm.runInNewContext(`(${swingDefinition[1]})`);

function originalNumerator(start, end) {
  const element = { text: String(start) };
  let tween;
  const cache = new WeakMap();
  function jquery(value) {
    return {
      text(next) { if (arguments.length) element.text = next; return element.text; },
      animate(target, options) { tween = { start: value.value, end: target.value, options }; },
    };
  }
  jquery.extend = Object.assign;
  jquery.trim = text => text.trim();
  jquery.fn = {};
  jquery.data = (node, key, value) => {
    if (value !== undefined) cache.set(node, { ...cache.get(node), [key]: value });
    return cache.get(node)?.[key];
  };
  vm.runInNewContext(numeratorSource, { jQuery: jquery });
  jquery.fn.numerator.call({ each(callback) { callback.call(element); } }, { toValue: end });
  return {
    sample(progress) {
      // jQuery Tween.run applies its easing before numerator's actual step.
      const value = (tween.end - tween.start) * originalSwing(progress) + tween.start;
      tween.options.step(value, {});
      return element.text;
    },
    tween,
  };
}

function originalParallax({ initialScroll, viewport = 900, top = 0, settings }) {
  const data = new Map([['parallax', settings]]);
  const attributes = new Map();
  const element = {};
  const frames = [];
  let scroll = initialScroll;
  const document = {};
  const window = { requestAnimationFrame(callback) { frames.push(callback); } };
  const wrapped = {
    data(key, value) { if (arguments.length > 1) data.set(key, value); return data.get(key); },
    attr(key, value) { if (arguments.length > 1) attributes.set(key, value); return attributes.get(key); },
    offset() { return { top }; },
    parent() { return wrapped; },
  };
  function jquery(value) {
    if (value === document) return { ready: callback => callback(), scrollTop: () => scroll };
    if (value === window) return { height: () => viewport };
    if (value === '[data-parallax]') return { each: callback => callback(0, element) };
    assert.equal(value, element);
    return wrapped;
  }
  jquery.proxy = (callback, context, ...args) => callback.bind(context, ...args);
  vm.runInNewContext(parallaxSource, { jQuery: jquery, document, window });
  return {
    value(key) { return data.get(`_${key}`) ?? (key === 'scale' ? 1 : 0); },
    frame(nextScroll) { scroll = nextScroll; frames.shift()(); },
  };
}

test('swing matches the downloaded jQuery at 1001 animation samples', () => {
  for (let index = 0; index <= 1000; index += 1) {
    assert.equal(swing(index / 1000), originalSwing(index / 1000));
  }
});

test('integer counter frames match the original numerator plugin', () => {
  for (const [start, end] of [[1, 30], [0, 1500], [100, 0], [-50, 10]]) {
    const original = originalNumerator(start, end);
    assert.equal(original.tween.options.easing, 'swing');
    for (let index = 0; index <= 300; index += 1) {
      assert.equal(counterValue(start, end, index / 300), original.sample(index / 300));
    }
  }
});

test('hero translate and scale match original initialization and each subsequent RAF', () => {
  const cases = [
    { top: 0, viewport: 900, initialScroll: 217.5, settings: { y: 80, scale: 1.08 } },
    { top: 1250.75, viewport: 768, initialScroll: 100, settings: { y: -23.9, scale: 0.92 } },
    { top: 0, viewport: 900, initialScroll: 140.5, settings: { y: 80, scale: 1.08, 'from-scroll': 20.9, 'to-scroll': 380.7, smoothness: 7 } },
    { top: 0, viewport: 900, initialScroll: 600, settings: { y: 80, scale: 1.08, smoothness: 0 } },
  ];
  for (const options of cases) {
    const original = originalParallax(options);
    const { settings, viewport, top, initialScroll } = options;
    const from = (settings['from-scroll'] ?? Math.max(0, top - viewport)) | 0;
    const to = (settings['to-scroll'] ?? from + viewport) | 0;
    const finals = { y: settings.y | 0, scale: settings.scale };
    const state = { y: 0, scale: 1 };
    const sample = (scroll, smoothness) => {
      for (const key of ['y', 'scale']) {
        const target = parallaxTarget(scroll, from, to, settings[key], key === 'scale' ? 1 : 0);
        state[key] = parallaxValue(state[key], target, finals[key], smoothness);
        assert.equal(state[key], original.value(key), `${key}, scroll=${scroll}, smoothness=${smoothness}`);
      }
    };
    sample(initialScroll, 1);
    // Includes fractional scroll, both endpoints, extended stillness, reversal,
    // and a changing target. Original remains one step per RAF at every rate.
    const scrolls = [
      ...Array.from({ length: 90 }, (_, index) => from + index * 13.35),
      ...Array(180).fill(to + 500),
      ...Array.from({ length: 90 }, (_, index) => to - index * 11.75),
      ...Array(180).fill(0),
    ];
    for (const scroll of scrolls) {
      original.frame(scroll);
      sample(scroll, settings.smoothness);
    }
  }
});

test('descending ceiling-rounding snap matches source at the final endpoint only', () => {
  // The first plateau occurs only .001 above final: ceil would otherwise leave
  // this value unchanged forever. Midrange plateaus deliberately do not snap.
  assert.equal(parallaxValue(0.921, 0.92, 0.92), 0.92);
  assert.equal(parallaxValue(0.961, 0.96, 0.92), 0.961);
});

test('backtop and wobble timing stay tied to published script and CSS keyframes', () => {
  const backtop = mainSource.match(/animate\(\{scrollTop:0\},(\d+)\)/);
  const stagger = mainSource.match(/s\.forEach\(function\(e,n\)\{setTimeout\(function\(\)\{e\.classList\.add\(t\)\},(\d+)\*n\)/);
  assert.ok(backtop);
  assert.ok(stagger);
  assert.equal(REFERENCE_TIMING.backToTopDuration, Number(backtop[1]));
  assert.equal(REFERENCE_TIMING.letterStagger, Number(stagger[1]));

  const css = readFileSync(new URL('../public/assets/d4662fe1-pxl-style.min.css', import.meta.url), 'utf8');
  const declaration = css.match(/\.pxl-wobble span\.pxl-xspin\{([^}]+)\}/)?.[1];
  assert.ok(declaration);
  const animation = declaration.match(/(?:^|;)animation:pxl-xspin ([.\d]+)s (\d+)(?:;|$)/);
  assert.ok(animation, 'original shorthand omits timing-function, whose CSS default is ease');
  assert.equal(REFERENCE_XSPIN_OPTIONS.duration, Number(animation[1]) * 1000);
  assert.equal(REFERENCE_XSPIN_OPTIONS.iterations, Number(animation[2]));
  const midpoint = css.match(/@keyframes pxl-xspin\{([.\d]+)%\{[^}]*?transform:([^;}]+)[^}]*\}\}/);
  assert.ok(midpoint);
  assert.equal(REFERENCE_XSPIN_KEYFRAMES[1].offset, Number(midpoint[1]) / 100);
  assert.equal(REFERENCE_XSPIN_KEYFRAMES[1].transform, midpoint[2]);
  assert.deepEqual(REFERENCE_XSPIN_KEYFRAMES.slice(0, -1).map(frame => frame.easing), ['ease', 'ease']);
  assert.equal(REFERENCE_XSPIN_OPTIONS.easing, 'linear', 'effect-level easing must not replace the CSS interval curves');
});

test('original fixtures and CSS match their recorded SHA-256 provenance', () => {
  const sources = JSON.parse(fixture('referenceTiming.sources.json'));
  for (const source of sources) {
    const data = readFileSync(new URL(`./fixtures/${source.file}`, import.meta.url));
    assert.equal(createHash('sha256').update(data).digest('hex'), source.sha256, source.file);
  }
});
