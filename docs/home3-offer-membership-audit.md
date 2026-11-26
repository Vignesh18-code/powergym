# Home 3 offer and membership comparison

Compared on 26 November 2026 against https://demo.bravisthemes.com/hadkaur/home-3/.

Replaced the partners component with source sections `eeafe14` (GET 30% OFF IN HARDKAUR) and `11db612` (JOIN TODAY ON Latest EVENTS). The latter includes the source Monthly/Yearly membership panels. Existing events, news, contact, Instagram, and footer remain.

Original image assets are bundled locally. Selected post-3516 rules and the nested post-3722/post-3803 membership styles retain their source declarations and responsive conditions. Existing reference reveal, particle, parallax, and letter-animation adapters handle the new markup. Register Now links to the local contact section; other demo links retain their original placeholders.

Browser checks compared section-relative element geometry, typography, padding, and margins. Settled desktop measurements at 1710 × 896 matched for the selected columns, widgets, headings, image, pricing cards, and navigation. Offer/membership heights: 599/901px. Tablet at 1024 × 900 matched measured widths, heights, typography, padding, and margins, with section heights 599/1207.5px. Phone at 390 × 900 matched those properties, with section heights 849.6172/1854.6953px. Hidden tab-panel coordinates were excluded.

The follow-up audit found two behavioral differences: clicking an already active toggle side must flip the selection, and the reference queues its jQuery effects during repeated clicks. Both are corrected. The implementation now uses the original jQuery 3.7.1 factory, with its original `slideUp(300)` / `slideDown(300)` behavior and no global registration. Keyboard activation and reduced motion remain supported. The original card hover emphasis is verified with native pointer movement: only the hovered card retains the popular background and ribbon.

The follow-up browser comparison checked 75 elements and 20 computed-style properties at 1710 × 896 and 390 × 844. All measured stable section-relative boxes (0.1px tolerance) and styles match except the independently running floating-dot decoration's animation phase. Membership buttons now retain their original inner markup before first hover: source and local width is 225.5703125px. After splitting into letters on hover, measured widths are 225.6171875px source and 225.609375px local, a 0.0078125px difference. The 14 letters retain 50ms staggering, 300ms x-spin keyframes, and the original 250ms background-half transitions.

Collected 100 ordered DOM observations per page through the same Yearly-to-Monthly transition, including intermediate panel heights and knob opacities, and another 50 observations per page on mobile. Desktop panels finish at 631px and mobile Yearly panels at 1303px in both versions. The knobs retain the source's 250ms cubic-bezier(.645,.045,.355,1) opacity transition. These asynchronous observations are not synchronized video frames or a universal pixel-identity guarantee; independent animation phases and browser frame scheduling remain outside that claim.

Validation: all 34 regression tests passed, including new tests for original effects-factory fidelity, active-side/repeated toggles, keyboard/reduced-motion activation, and cleanup. No membership purchase or form submission was performed.
