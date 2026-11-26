# Reference animation runtimes

## jQuery effects for Home 3 membership

`jquery.reference.js` retains the complete factory from the reference's jQuery 3.7.1, whose source and SHA-256 are recorded in `scripts/fixtures/referenceTiming.sources.json`. Only the UMD wrapper and WordPress global `noConflict()` invocation are replaced with an ESM factory export. Calling it with the `noGlobal` argument keeps `$` and `jQuery` off the window. The factory body is checked byte-for-byte by `membership-motion.test.mjs`; its MIT license is in `jquery.LICENSE`.

The scoped membership adapter uses the source's `slideUp(300)` / `slideDown(300)` calls, including its effects queues and vertical property tweens. Cleanup stops queued work and restores panel styles. No general WordPress runtime is loaded.

These are the exact public scripts used by the reference website, not an inferred package version. Retrieved 26 November 2026. Both are MIT licensed; license texts are included alongside the code.

## WOW

- Source: https://demo.bravisthemes.com/hadkaur/wp-content/themes/hadkaur/assets/js/libs/wow.min.js?ver=1.0.0
- Source banner: WOW 1.3.0, 2016-10-04, Thomas Grainger, MIT.
- Downloaded source SHA-256: `44dc90566ee47db3aad870a75a34d42fb1a38a2b6093b83bbfb44993a9034152`.
- `wow.reference.js` retains the complete runtime. The UMD/global export is replaced with an ESM export and the theme's automatic initialization is removed.
- One cleanup-only addition retains the library's existing mutation observer as `_referenceObserver`. No visibility, polling, or animation algorithms are changed.
- Upstream license: https://github.com/graingert/WOW/blob/master/LICENSE

Use `createReferenceReveal()` from `src/motion/referenceReveal.js` after the React content mounts. It creates the original configuration, including the 50ms visibility checks and live DOM observation. Call the returned instance's `destroy()` when unmounting or disabling motion. `destroy()` stops polling, disconnects its observer, removes event listeners, cancels pending style frames, and makes any pending content visible.

## VanillaTilt

- Source: https://demo.bravisthemes.com/hadkaur/wp-content/themes/hadkaur/assets/js/libs/tilt.min.js?ver=1.0.0
- The reference file omits its upstream version banner; no package version is assumed.
- Downloaded source SHA-256: `48c90acd53180fdf66eac22319c0ce3a6990aeeebd654f84bdd3767a26a1e000`.
- `vanilla-tilt.reference.js` retains the complete constructor, pointer/gyroscope handlers, transform calculations, transitions, and destruction behavior. Only automatic global registration and `[data-tilt]` initialization are removed; an ESM default export is added.
- Upstream license: https://github.com/micku7zu/vanilla-tilt.js/blob/master/LICENSE

```js
import VanillaTilt from './vendor/vanilla-tilt.reference';

const instances = [...document.querySelectorAll('.pxl-image-tilt')].map(element => {
  element.closest('.elementor-top-section')?.classList.add('pxl-image-tilt-active');
  return new VanillaTilt(element, {
    max: Number(element.dataset.maxtilt),
    speed: Number(element.dataset.speedtilt),
    perspective: Number(element.dataset.perspectivetilt),
  });
});

// On unmount or when enabling reduced motion:
instances.forEach(instance => instance.destroy());
```

Use these source runtimes directly instead of also attaching the former custom reveal or tilt handlers. The reference's `pxl-image-tilt-active` class supplies overflow clipping from the bundled stylesheet.
