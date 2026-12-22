# Power Gym content migration

## Sources and content decisions

Content was checked against https://powergymuae.com/, /about.html, /team.html, /class.html and /contact.html. The original Power.png logo is used, not the separate Body Perfect graphic. Dr Jaison Paulson's portrait comes from the About page's img/3.jpg; the Nithin, Bijesh and Raj images and names follow the published site. Asset provenance is in scripts/asset-manifest.json.

The existing layout, source CSS, hero illustration, cutout illustration, smoke, hover effects and carousel/membership timing are retained. Power Gym text, local photographs, contact information and official social destinations replace demo content. The original five social-icon positions now represent Facebook, Instagram, YouTube, WhatsApp and email.

The site uses the consistently published mobile number +971 56 663 1355 and info@powergymuae.com. Its two published landlines conflict, so neither was added. The gym is open 24/7 (confirmed by the gym, matching its Instagram bio); the timetable lists cardio, HIIT, aerobics, boxing, personal training, rehabilitation training, Zumba and group classes, with starter class times for the gym to confirm. The source's undated seasonal discount, placeholder class instructors and unsupported medical promises were not carried forward. Membership prices and current class sessions remain enquiry based, as authorized by the owner. The events layout presents four steps for joining/training, without invented event dates.

## Verification

- Browser inspection at 1710×896, 1440×900 and 390×844 covered branding, hero, About, team, opening-hours table, onboarding and membership content.
- Corrected the longer hero headline, overlapping About portrait and long team heading. Dr Jaison remains in the team-card frames; the original transparent decorative athlete remains in About.
- Checked mobile menu opening, local menu search, closing and membership switching in both directions, including clicking the selected side.
- No page-level horizontal overflow at 390px or 1440px; the timetable retains its horizontal scrolling container on small screens. Oversized hero lettering retains the original mobile composition.
- Browser console returned no errors during the inspected flow.
- Automated tests check local image availability, internal navigation, removal of demo destinations/content, brand/team identity, opening hours and enquiry membership wording.
- Existing source-differential tests continue to validate smoke draw commands over 500 frames, easing at 1,001 samples, carousel breakpoints, counters, parallax, cursor, toggle queueing, teardown and reduced motion. Contact and Instagram tests now allow the requested business content while preserving original field and image-frame geometry, overlays and motion settings.

This is sampled visual and functional verification plus deterministic animation testing, not proof that every whole-page frame is pixel-identical. Earlier reference comparison records describe the UI before this content migration; changed text and images necessarily produce different pixels.

## Remaining owner updates

Replace enquiry wording with confirmed membership rates and class sessions when available. The form still opens a populated email draft to vignesh.teach01@gmail.com; visitors must send that draft in their email app. No server email provider has been configured and no test enquiry was sent. This release preserves the existing owner-private Sites audience; it does not replace powergymuae.com or change DNS.
