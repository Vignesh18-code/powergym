import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
import { createReferenceSmoke, REFERENCE_SMOKE } from '../src/motion/referenceSmoke.js';

const originalSource = readFileSync(new URL('./fixtures/referenceSmoke.original.js', import.meta.url), 'utf8');

function seededRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function createCanvas() {
  const trace = [];
  const context = {
    set fillStyle(value) { trace.push(['fillStyle', value]); },
    fillRect(...args) { trace.push(['fillRect', ...args]); },
    drawImage(_image, ...args) { trace.push(['drawImage', ...args]); },
    clearRect() { throw new Error('The original trail fill must not be replaced by clearRect.'); },
  };
  return { width: 0, height: 0, trace, getContext: () => context };
}

function createOriginal(random) {
  const canvas = createCanvas();
  const callbacks = [];
  let image;
  let start;
  const math = Object.create(Math);
  math.random = random;
  vm.runInNewContext(originalSource, {
    Math: math,
    document: {
      addEventListener(type, callback) { if (type === 'DOMContentLoaded') start = callback; },
      querySelectorAll() { return [canvas]; },
    },
    Image: class { constructor() { image = this; } },
    requestAnimationFrame(callback) { callbacks.push(callback); },
  });
  start();
  return {
    canvas,
    load() { image.onload(); },
    frame() { callbacks.shift()(); },
  };
}

function createPort(random) {
  const canvas = createCanvas();
  const image = {};
  const controller = createReferenceSmoke(canvas, { random, createImage: () => image });
  return { canvas, image, controller, load: () => image.onload() };
}

test('every draw command equals the published renderer over 500 successive frames', async () => {
  const original = createOriginal(seededRandom(0xa48d3));
  const port = createPort(seededRandom(0xa48d3));
  assert.deepEqual([port.canvas.width, port.canvas.height], [original.canvas.width, original.canvas.height]);
  assert.equal(port.canvas.trace.length, 0, 'canvas stays transparent until the original texture loads');
  assert.equal(port.controller.update(), false);
  original.load();
  port.load();
  assert.equal((await port.controller.ready).status, 'ready');
  assert.deepEqual(port.canvas.trace, original.canvas.trace, 'first frame runs immediately on image load');
  for (let frame = 1; frame <= 500; frame += 1) {
    original.frame();
    port.controller.update();
  }
  assert.deepEqual(port.canvas.trace, original.canvas.trace);
  assert.ok(port.canvas.trace.filter(command => command[0] === 'drawImage').every(command => command.length === 3), 'native-size three-argument drawImage');
  port.controller.cleanup();
});

test('inclusive boundary reflection and overshoot exactly match the original', () => {
  const original = createOriginal(() => 0);
  const port = createPort(() => 0);
  original.load();
  port.load();
  assert.deepEqual(port.canvas.trace.find(command => command[0] === 'drawImage'), ['drawImage', -128.7, -128.7]);
  for (let frame = 0; frame < 4; frame += 1) {
    original.frame();
    port.controller.update();
  }
  assert.deepEqual(port.canvas.trace, original.canvas.trace);
  port.controller.cleanup();
});

test('texture failure exposes an error and draws no approximate fallback', async () => {
  const port = createPort(() => 0.5);
  port.image.onerror();
  const outcome = await port.controller.ready;
  assert.equal(outcome.status, 'error');
  assert.match(outcome.error.message, /original smoke texture could not be loaded/);
  assert.equal(port.controller.update(), false);
  assert.deepEqual(port.canvas.trace, []);
  port.controller.cleanup();
});

test('cleanup before loading settles ready and ignores late callbacks', async () => {
  const port = createPort(() => 0.5);
  const lateLoad = port.image.onload;
  port.controller.cleanup();
  assert.equal((await port.controller.ready).status, 'disposed');
  assert.equal(port.image.onload, null);
  assert.equal(port.image.onerror, null);
  lateLoad();
  assert.equal(port.controller.update(), false);
  assert.deepEqual(port.canvas.trace, []);
});

test('bundled source texture bytes and dimensions match recorded provenance', () => {
  const image = readFileSync(new URL('../public/assets/reference-clouds.png', import.meta.url));
  const provenance = JSON.parse(readFileSync(new URL('../public/assets/reference-clouds.provenance.json', import.meta.url), 'utf8'));
  assert.equal(createHash('sha256').update(image).digest('hex'), provenance.sha256);
  assert.equal(image.length, provenance.bytes);
  assert.deepEqual([image.readUInt32BE(16), image.readUInt32BE(20)], [905, 780]);
  assert.deepEqual([REFERENCE_SMOKE.width, REFERENCE_SMOKE.height], [1920, 400]);
  assert.equal(createHash('sha256').update(originalSource).digest('hex'), provenance.originalScriptSha256);
});
