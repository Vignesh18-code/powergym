# Swiper 5.3.6 provenance and security guard

The reference homepage loads Swiper 5.3.6. This project bundles the exact npm
version's ESM browser distribution to preserve its carousel layout and motion.

- Package: [`swiper@5.3.6`](https://www.npmjs.com/package/swiper/v/5.3.6).
- Archive: [`swiper-5.3.6.tgz`](https://registry.npmjs.org/swiper/-/swiper-5.3.6.tgz).
- Original archive SHA-256: `92558a44b706e84bbd75db66483849bf5eec6277a8503752fdc94e4b347cd06c`.
- Original JavaScript path: `package/js/swiper.esm.browser.bundle.js`.
- Original JavaScript SHA-256: `481a2ae108b396d1fa18eaa335ecfbac649d68a5434b58bc22e58f3e24022a3a`.
- Bundled JavaScript: `swiper-5.3.6.js`.
- Bundled JavaScript SHA-256: `d42cb29d045f4167e49da8e9758e4813a8a9862b17de9208e25d7fe83f94ab61`.
- `swiper-5.3.6.css` is byte-identical to `package/css/swiper.css`.
- `swiper-LICENSE.txt` is byte-identical to `package/LICENSE` (MIT).

Comparison against the downloaded npm archive confirms exactly two JavaScript
changes: removal of the source-map comment and this guard in `Utils.extend`,
immediately after selecting each source key:

```js
if (nextKey === "__proto__" || nextKey === "constructor" || nextKey === "prototype") continue;
```

This blocks prototype-mutating keys encountered by the merge routine. It is a
targeted backport for [GHSA-p3hc-fv2j-rp68 / CVE-2021-23370](https://github.com/advisories/GHSA-p3hc-fv2j-rp68),
which affects upstream Swiper versions below 6.5.1. Carousel rendering,
transitions, breakpoint behavior, and event handling retain the 5.3.6 source.

`scripts/vendor-safety.test.mjs` imports the real bundled runtime in Node and
exercises `Swiper.extendDefaults` with JSON-parsed prototype-pollution payloads,
recursive merges, and ordinary nested carousel options. It verifies that
`Object.prototype` remains unchanged and normal parameters and callbacks survive.
Run it with `node --test scripts/vendor-safety.test.mjs`, or run `npm test` for all
motion, lifecycle, and vendor regressions.
