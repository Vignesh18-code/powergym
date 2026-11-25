import test from 'node:test';
import assert from 'node:assert/strict';
import Swiper from '../src/vendor/swiper-5.3.6.js';

// Exercise the public merge entry point in the actual SSR-capable vendor build.
// JSON.parse is essential: a literal __proto__ property changes the payload's
// prototype instead of reproducing the advisory's enumerable JSON input.
const marker = '__hadkaur_swiper_regression_marker__';

function resetDefaults() {
  for (const key of Object.keys(Swiper.extendedDefaults)) delete Swiper.extendedDefaults[key];
  delete Object.prototype[marker];
}

test('Swiper rejects top-level prototype-mutating JSON keys', () => {
  resetDefaults();
  try {
    const payload = JSON.parse(`{"__proto__":{"${marker}":"polluted"},"constructor":{"prototype":{"${marker}":"polluted"}},"prototype":{"${marker}":"polluted"},"speed":500}`);
    Swiper.extendDefaults(payload);
    assert.equal(Object.prototype[marker], undefined);
    assert.equal(({})[marker], undefined);
    assert.equal(Object.getPrototypeOf(Swiper.extendedDefaults), Object.prototype);
    for (const key of ['__proto__', 'constructor', 'prototype']) {
      assert.equal(Object.hasOwn(Swiper.extendedDefaults, key), false, key);
    }
    assert.equal(Swiper.extendedDefaults.speed, 500);
  } finally {
    resetDefaults();
  }
});

test('Swiper rejects prototype keys encountered during recursive parameter merges', () => {
  resetDefaults();
  try {
    const payload = JSON.parse(`{"pagination":{"clickable":true,"__proto__":{"${marker}":"polluted"},"prototype":{"${marker}":"polluted"}},"breakpoints":{"768":{"slidesPerView":2,"__proto__":{"${marker}":"polluted"}}}}`);
    Swiper.extendDefaults(payload);
    assert.equal(Object.prototype[marker], undefined);
    assert.deepEqual(Swiper.extendedDefaults.pagination, { clickable: true });
    assert.deepEqual(Swiper.extendedDefaults.breakpoints, { 768: { slidesPerView: 2 } });
    // A nested own constructor can make a value non-plain to the original
    // isObject check. It still must never write to Object.prototype.
    Swiper.extendDefaults(JSON.parse(`{"nested":{"constructor":{"prototype":{"${marker}":"polluted"}}}}`));
    assert.equal(Object.prototype[marker], undefined);
    assert.equal(({})[marker], undefined);
  } finally {
    resetDefaults();
  }
});

test('Swiper still merges ordinary carousel parameters and preserves callbacks', () => {
  resetDefaults();
  try {
    const onResize = () => {};
    Swiper.extendDefaults({
      speed: 500,
      loop: true,
      pagination: { clickable: true, bulletClass: 'pxl-swiper-pagination-bullet' },
      breakpoints: { 768: { slidesPerView: 2 } },
      on: { resize: onResize },
    });
    Swiper.extendDefaults({
      speed: 650,
      pagination: { modifierClass: 'pxl-swiper-pagination-' },
      breakpoints: { 768: { spaceBetween: 30 }, 1200: { slidesPerView: 3 } },
    });
    assert.equal(Swiper.extendedDefaults.speed, 650);
    assert.equal(Swiper.extendedDefaults.loop, true);
    assert.deepEqual(Swiper.extendedDefaults.pagination, {
      clickable: true,
      bulletClass: 'pxl-swiper-pagination-bullet',
      modifierClass: 'pxl-swiper-pagination-',
    });
    assert.deepEqual(Swiper.extendedDefaults.breakpoints, {
      768: { slidesPerView: 2, spaceBetween: 30 },
      1200: { slidesPerView: 3 },
    });
    assert.equal(Swiper.extendedDefaults.on.resize, onResize);
    assert.equal(Object.prototype[marker], undefined);
  } finally {
    resetDefaults();
  }
});
