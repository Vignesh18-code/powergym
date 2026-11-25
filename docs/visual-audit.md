# Reference parity audit

Audited 26 November 2026 against <https://demo.bravisthemes.com/hadkaur/> in Chrome.

## Scope and method

The homepage retains Header, Hero, Services, About, Exercise Marquee, Features, BMI Calculator, Trainers, Timetable, Partners, Events, News, and Footer. Pricing and Testimonials / Reviews remain excluded as requested. Supporting article, service, trainer, and class links lead to the external reference detail pages.

The reference and React implementation were inspected at matching viewport sizes. Geometry is measured in CSS pixels after fonts and entrance effects settle. Content boxes are compared relative to their own sections: excluding two sections intentionally changes later absolute page positions. The scrollbar occupied 10px in these browser checks.

## Latest browser measurements

| Surface | Measured sample | Observed result |
| --- | --- | --- |
| Homepage at 1440 × 900 and 390 × 844 | 133 retained Elementor `data-id` nodes; relative section geometry and 17 computed CSS properties | Compared CSS properties match. A footer policy-link width differs by 0.078px. |
| Scrolling desktop header at a 1710px viewport | Full header and internal positions | Width 1700px and height 76px match; maximum sampled internal position difference is 0.016px. |
| Desktop navigation panel | 8 widget positions and sizes | Match the reference measurements. |
| Mobile navigation | 10 bounding boxes | Match the reference measurements. |
| Reference toolbar | 4 control rectangles | Match the reference measurements. |

The computed-style comparison includes padding, margin, font family, font size, weight, line height, letter spacing, foreground and background colors, borders, gaps, display, and alignment. The audit also found a 15px mobile Partners offset caused by an added padding floor. The source applies the calculated offset only above 1200px; smaller layouts now retain their original stylesheet padding. Repeating the desktop/mobile comparison after cycling through breakpoints confirmed the same results.

The scrolling header now uses the original full-width stretched geometry. Its source markup, 100px activation threshold, 76px height, and original transition styles are retained. Desktop and mobile menu panels use the reference content, layouts, and transitions. The four-control theme toolbar is also restored.

## Earlier section-spacing pass

These are the measurements from the preceding pass, retained separately from the deeper node-level audit above:

| Viewport | Retained content rows measured | Largest height difference | Largest heading-box difference (x/y/width/height) |
| --- | ---: | ---: | ---: |
| 1440 × 900 | 16 | 0px | 0px |
| 1024 × 900 | 16 | 0px | 0px |
| 390 × 844 | 16 | 0px | 0px |

Those rows cover the hero, services, about, marquee, two feature rows, calculator, two trainer rows and divider, timetable heading and table, partners heading and logos, events, and news. The 1024px result is from that preceding pass, not a new full audit of the latest runtime. The timetable retains horizontal scrolling on small screens.

## Smoke and texture recovery

The radial-gradient smoke approximation has been removed. The implementation now uses the source renderer's 1920 × 400 canvas, five particles, random call order, velocity range, update order, inclusive edge reflection, native-size texture drawing, and half-alpha black trail fill. Motion advances once per animation frame, as in the original; it is not normalized to elapsed time.

The RawGit texture URL in the published script currently returns HTTP 404. The texture was recovered from the same GitHub repository, branch, and file path identified by that URL and is bundled locally with dimensions and SHA-256 provenance. If loading fails, the renderer reports the error and draws no approximate fallback.

A deterministic differential test executes the original downloaded smoke script and the replacement with the same random sequence. All canvas drawing commands match across **501 frames**: the immediate image-load frame and 500 subsequent frames. Boundary behavior and the bundled texture's recorded bytes and dimensions are tested separately.

This repairs a broken texture dependency in the live demo. It should not be described as reproducing the demo's current failed-image state, in which that effect may be absent.

## Motion implementation and differential checks

| Behavior | Implemented source behavior | Verification |
| --- | --- | --- |
| Wheel and anchor scrolling | Native wheel scrolling and the reference's CSS smooth anchor scrolling; Lenis removed | Original HTML, styles, and scripts inspected. |
| Parallax | Source initialization, per-frame smoothness, integer scroll boundaries, three-decimal ceiling, and endpoint snapping | 2,164 frame states compared against the original parallax script. |
| Counters | Original numerator interpolation, `swing` easing, integer truncation, duration, and 95% viewport trigger | 1,204 counter values compared against the original numerator plugin. |
| Easing | Original jQuery `swing` function | 1,001 samples compared against the downloaded jQuery implementation. |
| Button letters | Source 50ms stagger, 300ms flip, per-keyframe easing, and reentry timing | Timing and keyframes checked against the original script and bundled CSS. |
| Cursor | Original markup, pointer positioning, drag labels, hover and mouse-down classes, and 992px breakpoint | 12 successive frame/interaction/resize states compared against the original cursor script. |
| Reveal animations | Actual reference WOW 1.3.0 runtime, including its 50ms visibility checks | Runtime retained with documented module-export and cleanup changes. |
| Image tilt | Actual reference VanillaTilt constructor and event/transform logic | Runtime retained; source parameters and overflow-clipping class restored. |
| Carousels | Reference Swiper 5.3.6 runtime and configuration | Original loop and transition behavior retained; prototype-pollution guard covered by dedicated tests. |
| Startup loader | Original style-event markup outside the React root; 600ms `swing` fade after load | Opacity checked at seven checkpoints, plus loaded-state, fallback, reduced-motion, and cleanup cases. |
| Back to top | Original markup and styles, viewport-height visibility threshold, and 800ms `swing` scrolling | Timing tied to the downloaded reference script. |

The continuous CSS effects retain the bundled source keyframes: hero particles use 6s and 12s ease-out cycles, marquee movement uses 30s linear cycles, rotating symbols use 8s ease-out cycles, and outlined text uses 5s linear/ease-in cycles.

Reduced-motion support and lifecycle cleanup remain explicit. Animation adapters release frames, listeners, observers, and vendor instances on teardown. Counter writes preserve React-owned text nodes. These lifecycle safeguards do not substitute a different visible animation algorithm during ordinary motion-enabled playback.

## Controls, content, and validation commands

BMI dropdowns now render the reference's `nice-select` structure, classes, and CSS transitions through React; they no longer expose the operating system's native popup as the visible interaction. The original 48px control geometry is retained. The calculator computes results locally, and animated-button labels remain readable as normal words by assistive technology.

Source images, fonts, styles, recovered smoke texture, and selected animation runtimes are bundled locally. Provenance records and license notices are included in `public/assets/`, `scripts/fixtures/`, and `src/vendor/`.

Run:

```sh
npm test
npm run build
```

All **25 tests** and the production build pass. The suite covers source-differential animation behavior, texture provenance and failure handling, lifecycle cleanup, reduced-motion changes, elapsed-time counter/back-to-top behavior, Swiper's actual breakpoint fallback, and its prototype-pollution guard.

The final browser checks exercised mobile menu opening after scrolling, close focus and accordion expansion, desktop/mobile breakpoint cycling, News pagination, and back-to-top completion. The mobile panel's initially hidden text layer was corrected without changing its slide transition or geometry. Video playback and closing worked. The calculator sample (180cm, 80kg, age 30, male, activity 1.2, weight loss) returned BMI 24.7, BMR 1780, TDEE 2136, and target 1636. No new application errors appeared after the corrected resize callback; earlier errors remain in the development tab's historical log.

## Verification boundaries

The animation tests compare deterministic algorithms against the original downloaded code, frame by frame or sample by sample. The browser audit compares selected rendered boxes, computed styles, and interaction states. It is not a synchronized screenshot recording and pixel diff of every whole-page browser frame.

Independent page loads choose different random smoke positions and start continuous animations at different times. Device refresh rate, browser rasterization, and font rendering can also affect the resulting frames. The numerical frame tests control their inputs so they can verify the algorithm independently of those differences.

This remains a static React/Vite homepage. Business-specific backend workflows, payments, member accounts, and internal detail pages are outside this implementation. The original demo copy, branding, dates, and contact details remain editable in `src/content/`.
