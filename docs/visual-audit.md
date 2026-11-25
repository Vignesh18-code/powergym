# Reference parity audit

Verified 26 November 2026 against <https://demo.bravisthemes.com/hadkaur/> in Chrome.

## Scope and measurement method

The homepage retains Header, Hero, Services, About, Exercise Marquee, Features, BMI Calculator, Trainers, Timetable, Partners, Events, News, and Footer. Pricing and Testimonials / Reviews remain excluded as requested. Detail pages are external reference links.

The reference and React implementation were loaded in the same browser at the same viewport sizes, with fonts and entrance effects settled. Measurements use DOM bounding boxes in CSS pixels. Each retained content row is compared independently because removing two sections changes subsequent absolute page positions. The browser's scrollbar occupied 10px in these tests.

| Viewport | Content rows measured | Largest height difference | Largest heading box difference (x/y/width/height) |
| --- | ---: | ---: | ---: |
| 1440 × 900 | 16 | 0px | 0px |
| 1024 × 900 | 16 | 0px | 0px |
| 390 × 844 | 16 | 0px | 0px |

Measurements include the hero, services, about, marquee, two feature rows, calculator, two trainer rows and divider, timetable heading and table, partners heading and logos, events, and news. Header and footer were inspected visually; they are not included in the 16-row measurement count. No document-level horizontal overflow was observed at 390px or 1024px. The timetable intentionally scrolls horizontally on small screens.

## Corrections from this pass

- Removed duplicate widget rotations that were being added on top of the original container rotations.
- Restored the source mobile hero typography, crop, padding, and artwork placement.
- Restored the separate original sticky header, its 100px activation threshold, and its bundled transition styles.
- Restored the original carousel pagination structure and bullet classes, eliminating a 20px News-section discrepancy.
- Matched the reference's initial service-card widths below 1200px and trainer-card widths below 768px. Swiper's geometry is recalculated on resize, keeping card size and drag calculations consistent.
- Matched the 48px inline-flex BMI controls. The form retains native select keyboard interaction and validation.
- Waited for stylesheet readiness and display fonts before mounting, and preloaded the hero image to stabilize startup geometry. The original loading visual is shown during preparation.

## Motion verification

The following computed animation properties match the reference: hero particles (6s and 12s, ease-out), marquee movement (30s, linear), rotating marquee symbols (8s, ease-out), and outline animations (5s, linear/ease-in). Settled entrance-animation properties also match.

JavaScript motion was checked against the downloaded reference scripts: hero parallax uses y=80 and scale=1.08 with smoothness 30; image tilt uses the reference ±10-degree range and 400ms cubic-bezier transition; button letters use a 50ms stagger and 300ms flip; reveal activation uses viewport intersection and removes the completed animation class.

One tracked animation-frame driver coordinates scrolling and effects. Hidden tabs suspend the driver; reduced-motion changes are honored live; offscreen smoke is not redrawn; cleanup cancels frames, observers, listeners, and letter animations. Counter updates preserve React-owned text nodes.

## Functional and source checks

- Desktop and mobile navigation opens, locks background scrolling, focuses Close, closes with Escape, and restores focus to its trigger.
- Animated button names expose normal words to assistive technology; the calculator is announced as “CALCULATE BMI”.
- BMI sample: height 180cm, weight 80kg, age 30, male, activity 1.2, weight loss produces BMI 24.7, BMR 1780, TDEE 2136, and target 1636 using the implemented formula. Calculation remains entirely local.
- Event interaction activates the selected card; News pagination activates and moves to slide 2 with the correct active bullet state.
- Chrome reported no application errors or warnings during the final checks.
- 175 unique referenced local assets and 125 CSS URL references resolve. The 23 bundled stylesheets and production HTML asset references were checked.
- Five retained lifecycle regressions cover counter completion/text identity, hidden-tab suspension, reduced motion, modal locking across visibility changes, and unmount/late-font cleanup. Run `npm test`.

## Verification boundaries

This is a measured responsive layout and motion-timing audit, not a synchronized recording and pixel comparison of every rendered frame. Independent page loads start continuous animations at different times. Browser rasterization, device refresh rates, and font rendering can also differ.

The smoke is still a procedural reconstruction rather than the original cloud-texture effect. Smooth scrolling is provided by Lenis. Select popups use the operating system's native picker, and the navigation overlay is a React implementation. These should not be described as proven frame-identical to the original WordPress runtime.

This remains the requested static React/Vite homepage. Business-specific backend workflows, payments, member accounts, and internal detail pages are outside this implementation. The original demo copy, branding, dates, and contact details remain editable in `src/content/`.
