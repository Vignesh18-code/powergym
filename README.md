# Power Gym Karama — React + Vite

Power Gym content and branding in the existing Hadkaur-derived homepage design. The original excluded pricing and testimonial sections remain excluded; the separately requested Home 3 membership and onboarding sections are retained.

The Contact section and Instagram strip from [Home 2](https://demo.bravisthemes.com/hadkaur/home-2/) follow News, immediately before the existing single footer. Contact is part of this homepage, not a separate page.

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
- `src/content/Contact.html` and `src/content/Instagram.html` contain the added Home 2 sections. Their scoped reference styles are in `public/assets/595650c3-home2-contact-instagram.css`; form adjustments are in `src/components/ContactForm.css`.
- `src/components/ContactForm.jsx` owns accessible field labels, browser validation, and the email-app handoff. Change `contactRecipient` in `src/contact.js` to configure its recipient, currently `vignesh.teach01@gmail.com`. Submission opens a populated `mailto:` draft; the visitor must send it in their email app. There is no automatic server delivery, and no test email was sent.
- Instagram links open the official `@drjaisonspowergym` account (https://www.instagram.com/drjaisonspowergym/). Phone, map, email, WhatsApp and social links use published Power Gym details.

Content and branding come from https://powergymuae.com/ and its About, Team, Classes and Contact pages. Dr Jaison Paulson appears in the original team-card design. Portraits, the original Power Gym logo and gym photography are stored in `public/assets/powergym/`; the asset manifest records their source URLs. Decorative hero and cutout imagery remain in their original frames.

Membership cards use enquiries instead of invented prices. The timetable shows the gym as open 24/7 and lists its programs (cardio, HIIT, aerobics, boxing, personal training, rehabilitation training, Zumba and group classes); the class times in `src/content/Timetable.html` are a starter schedule for the gym to confirm. Update `Membership.html` and `Timetable.html` when confirmed prices and sessions are available. The onboarding section replaces outdated demo events. Articles link to the existing Power Gym site. The mobile menu search searches this homepage locally.

See [the content migration audit](docs/powergym-content-audit.md) for verification and remaining content decisions.

## Verification

Run `npm test` for source-differential animation, lifecycle, responsive-resize, vendor-safety, contact/Instagram and production-content checks. Run `npm run build` for the production bundle.

The latest browser audit compares 133 retained Elementor nodes at desktop and mobile sizes, including relative geometry and computed styles. It also measures the scrolling header, desktop panel, mobile navigation, and toolbar. Deterministic tests execute the original downloaded scripts alongside the replacements and compare smoke drawing commands, parallax frames, counter values, easing samples, and cursor states.

The smoke now uses the texture from the same repository, branch, and path named by the original script, with the original particle and drawing algorithm. The obsolete RawGit endpoint used by the live demo returns 404; the bundled texture repairs that failure without a procedural substitute.

See [the visual audit](docs/visual-audit.md) for measurements and verification boundaries. These checks establish source-algorithm agreement and sampled browser geometry; they are not a synchronized pixel comparison of every whole-page frame.

The [Contact and Instagram audit](docs/home2-contact-instagram-audit.md) records 38 selected nodes across six viewport sizes, 18 computed-style properties, and live carousel/button transition samples. All compared styles match in the stable, unfocused state; the largest measured bounds difference is 0.039px.

## Fixed-term Stripe memberships

The protected staff desk at `/staff/memberships` supports customer-specific AED amounts and 3, 6 or 12-month terms. Customer pages show the complete commitment before Stripe checkout. D1 stores offers and payment history; signed webhooks reconcile successful/failed payments and finite subscription schedules. The first payment is taken at checkout; the remaining monthly instalments use a schedule that ends automatically.

Use `npm run build:site` for the Sites Worker deployment. `npm run build` remains the static GitHub Pages build. `npm run dev` includes a loopback-only staff preview with an in-memory database and no real Stripe connection.

**Billing is disabled pending Stripe credentials, a public webhook endpoint and sandbox end-to-end verification.** See [Stripe membership setup](docs/stripe-memberships.md) for configuration, authorisation, event types and remaining activation steps.

## Power Gym AI chat

A chat assistant (bottom-right "Ask Power Gym" button) answers gym, website and social-media questions in the visitor's language. It never shows prices: price and membership questions go to WhatsApp **056 669 4915**. Gym facts live in `src/chat/gymFacts.js`; update them there.

- **AI answers** come from `POST /api/chat` (`server/chat.js`), which calls OpenAI with the server-side secret `OPENAI_API_KEY` (optional `OPENAI_MODEL`, default `gpt-4.1-mini`). The key is never sent to the browser. Locally, put it in `.env` (git-ignored) and run `npm run dev`. When deploying the Worker, set it as a secret in the hosting settings, never in code.
- **Static hosts** such as GitHub Pages can't run the API, so the widget uses built-in answers (`src/chat/fallback.js`). To get AI answers on GitHub Pages, deploy the Worker and build with `VITE_CHAT_API_URL=https://<worker-host>/api/chat`. The Worker already allows requests from `https://vignesh18-code.github.io`; add more sites with `CHAT_ALLOWED_ORIGINS`.
