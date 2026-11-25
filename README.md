# Hadkaur Fitness — React + Vite

Full homepage recreation of https://demo.bravisthemes.com/hadkaur/, excluding **Pricing Plans** and **Client Testimonials / Reviews** as requested.

## Run

```sh
npm install
npm run dev
```

Vite serves http://127.0.0.1:5173. `npm run build` produces the static site in `dist/`; `npm run preview` serves that build.

## Edit content and images

- `src/App.jsx` controls the complete page section order.
- `src/content/` contains separate editable templates for the homepage sections, header panels, and reference toolbar. React renders these without a WordPress server. The original animation runtimes and reference styles are bundled locally.
- Update text directly in the corresponding template. Update image `src` and background-image URLs to replace photography.
- `public/assets/` contains locally bundled source images, logos, fonts, and reference styles. `scripts/asset-manifest.json` maps each original URL to its local file.
- `src/styles.css` contains targeted layout, accessibility, and mobile adjustments.
- `src/useMotion.js` coordinates carousels, reveal animations, counters, image tilt, smoke, cursor behavior, event interactions, navigation, and the timetable. `src/motion/` contains the source-derived animation implementations and lifecycle adapters. Wheel scrolling is native, as in the reference; Lenis has been removed.
- `src/vendor/` contains the reference Swiper 5.3.6, WOW, and VanillaTilt runtimes, with licenses and provenance. Swiper includes a narrowly scoped prototype-pollution guard that preserves its rendering and transition code.
- `src/components/BmiCalculator.jsx` owns the interactive calculator. Values are computed locally and never submitted.
- `src/components/BmiSelect.jsx` renders the reference-style dropdown with its original classes and CSS animation. `src/components/Overlay.jsx` renders the reference navigation panels.

The homepage keeps the reference's demo copy, people, dates, contact details, and branding. Replace these before using this as the public site for a different business. Supporting article, service, trainer, and class links open the original reference detail pages in a new tab; those pages are not part of this homepage build. YouTube playback requires an internet connection; local images, fonts, and styles do not.

## Verification

Run `npm test` for the 25 source-differential, lifecycle, responsive-resize, and vendor-safety tests. Run `npm run build` for the production bundle.

The latest browser audit compares 133 retained Elementor nodes at desktop and mobile sizes, including relative geometry and computed styles. It also measures the scrolling header, desktop panel, mobile navigation, and toolbar. Deterministic tests execute the original downloaded scripts alongside the replacements and compare smoke drawing commands, parallax frames, counter values, easing samples, and cursor states.

The smoke now uses the texture from the same repository, branch, and path named by the original script, with the original particle and drawing algorithm. The obsolete RawGit endpoint used by the live demo returns 404; the bundled texture repairs that failure without a procedural substitute.

See [the visual audit](docs/visual-audit.md) for measurements and verification boundaries. These checks establish source-algorithm agreement and sampled browser geometry; they are not a synchronized pixel comparison of every whole-page frame.
