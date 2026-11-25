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
- `src/content/` contains a separate editable HTML template for Header, Hero, Services, About, ExerciseMarquee, Features, BmiCalculator, Trainers, Timetable, Partners, Events, News, and Footer. React parses these into elements; no WordPress server or WordPress JavaScript is used.
- Update text directly in the corresponding template. Update image `src` and background-image URLs to replace photography.
- `public/assets/` contains locally bundled source images, logos, fonts, and reference styles. `scripts/asset-manifest.json` maps each original URL to its local file.
- `src/styles.css` contains targeted layout, accessibility, and mobile adjustments.
- `src/useMotion.js` owns Lenis scrolling, Swiper carousels, reveal animations, counters, image tilt, canvas smoke, event interactions, navigation, and timetable behavior.
- `src/components/BmiCalculator.jsx` owns the interactive calculator. Values are computed locally and never submitted.

The homepage keeps the reference's demo copy, people, dates, contact details, and branding. Replace these before using this as the public site for a different business. Supporting article, service, trainer, and class links open the original reference detail pages in a new tab; those pages are not part of this homepage build. YouTube playback requires an internet connection; local images, fonts, and styles do not.

## Verification

Run `npm test` for the five motion lifecycle regressions and `npm run build` for the production bundle.

The latest browser audit compares the reference at 1440px, 1024px, and 390px, with matching measured heights and heading boxes for all 16 retained content rows. See [the visual audit](docs/visual-audit.md) for corrected differences, interaction checks, animation timings, and verification limits. Motion is recreated with the listed libraries; absolute pixel or frame identity across every browser or device is not guaranteed.
