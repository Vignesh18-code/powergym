# Home 2 Contact and Instagram audit

Audited 26 November 2026 against [Hadkaur Home 2](https://demo.bravisthemes.com/hadkaur/home-2/) in Chrome. Only Contact (`6a166e7`) and the following Instagram gallery (`d11b3d5`) were added after News and before the existing single footer. Contact remains a homepage section.

## Layout and styles

Compared 38 selected nodes—23 Contact and 15 gallery—using section-relative bounds and 18 computed-style properties at **390 × 844, 800 × 900, 1024 × 900, 1200 × 900, 1440 × 900, and 1710 × 896**.

All compared CSS properties match in the stable, unfocused state: padding, margin, font family, font size, weight, line height, letter spacing, color, background color, border width, border color, border radius, display, gap, transition, animation, object fit, and opacity. No measured bounds difference exceeds 0.05px; the maximum is 0.039px on the CTA. Contact height is 955.5px at the 390px viewport and 483px at 1710px. The gallery is 384px high at every sampled size.

The comparison led to three corrections: retain the gallery width measured before Elementor adds its 30px stretch below 1200px, allow the outline SVG to exceed the generic maximum width, and preserve the CTA's plain text kerning until its first hover. These changes retain the source layout and interaction behavior.

## Motion samples

| Interaction | Observed source and local behavior |
| --- | --- |
| Gallery drag | 32 ordered live DOM samples per page after the same 400px drag at 1710px. Both start at translateX −1700px and finish at −2380px, moving from `blog6` to `about1`, with a 500ms CSS transition. |
| Gallery hover | Overlay scale/opacity and icon scale use the source's 800ms `ease` transitions. |
| Contact CTA | 40 samples per page; same 17-letter order, first `G` flip lasting 300ms, 50ms character stagger, and two background halves moving over 250ms `ease-in-out`. The initial plus icon disappears on first hover, as in the source. After hover, source width is 248.0078px and local width is 248px. |
| Outline CONTACT | The animation belongs to the subtitle container, not directly to the SVG or text. Original repeating `dash` and `filling` animations remain 5 seconds long. |

The gallery retains source Swiper 5.3.6, looping, zero gap, manual dragging, no autoplay, and responsive slide counts of 1/2/3/3/4/5 at 0/576/768/1025/1200/1600px. Neither section adds a scroll reveal, parallax, tilt, or smoke effect.

Transition sampling was asynchronous: source and local captures have different timestamps and 22 versus 19 unique gallery transforms. These are ordered live DOM observations, not matching frame indices or synchronized screenshot/pixel recordings. They verify the sampled geometry, endpoints, timing declarations, and interaction sequence within that limit.

## Form behavior and content

The source's visible default input strings are rendered as matching placeholders so empty fields can be validated. Accessible names were added; the textarea has no visible placeholder. Submitting an empty form focuses the first-name field and displays the browser's “Please fill out this field.” validation message. No application console errors were observed during these checks.

The configured recipient is the user-provided `vignesh.teach01@gmail.com`, editable in `src/contact.js`. After browser validation, submission opens a populated `mailto:` draft. The visitor must send it through their email app; the site does not deliver email automatically. No test email was sent. Instagram links retain the original `#` destinations because no real account URL was provided.

## Sources and checks

Layout and motion were traced to the [Home 2 page stylesheet](https://demo.bravisthemes.com/hadkaur/wp-content/uploads/elementor/css/post-3093.css?ver=1789503097), [theme stylesheet](https://demo.bravisthemes.com/hadkaur/wp-content/themes/hadkaur/assets/css/pxl-style.min.css?ver=1.0.0), and [source Swiper initialization](https://demo.bravisthemes.com/hadkaur/wp-content/uploads/siteground-optimizer-assets/pxl-swiper.min.js?ver=1.0.0). Selected styles and all five gallery images are bundled locally.

All **31 tests passed** with `npm test`, including the contact/Instagram additions. The final production build passed with `npm run build` (107 modules), and `git diff --check` passed. Earlier homepage measurements are recorded separately in [the reference parity audit](visual-audit.md).
