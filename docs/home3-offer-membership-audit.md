# Home 3 offer and membership comparison

Compared on 26 November 2026 against https://demo.bravisthemes.com/hadkaur/home-3/.

Replaced the partners component with source sections `eeafe14` (GET 30% OFF IN HARDKAUR) and `11db612` (JOIN TODAY ON Latest EVENTS). The latter includes the source Monthly/Yearly membership panels. Existing events, news, contact, Instagram, and footer remain.

Original image assets are bundled locally. Selected post-3516 rules and the nested post-3722/post-3803 membership styles retain their source declarations and responsive conditions. Existing reference reveal, particle, parallax, and letter-animation adapters handle the new markup. Register Now links to the local contact section; other demo links retain their original placeholders.

Browser checks compared section-relative element geometry, typography, padding, and margins. Settled desktop measurements at 1710 × 896 matched for the selected columns, widgets, headings, image, pricing cards, and navigation. Offer/membership heights: 599/901px. Tablet at 1024 × 900 matched measured widths, heights, typography, padding, and margins, with section heights 599/1207.5px. Phone at 390 × 900 matched those properties, with section heights 849.6172/1854.6953px. Hidden tab-panel coordinates were excluded.

Inspected source tab JavaScript: slideUp/slideDown use 300ms and jQuery swing easing. The implementation uses the same easing formula with requestAnimationFrame, cancels superseded panel animations, and supports keyboard activation and reduced motion. Collected 35 ordered DOM observations per page during tab transitions; these showed intermediate expanding/collapsing heights and the correct 631px desktop endpoint. These asynchronous samples are not synchronized video frames or a universal pixel-identity guarantee. Source and local transitions were sampled in opposite directions. Original hover emphasis was added after comparison showed that the hovered pricing card alone retains the popular background and ribbon.

Validation: 31 existing regression tests passed; production build and whitespace check passed. No membership purchase or form submission was performed.
