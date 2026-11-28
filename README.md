# Young-Tak Kim

Academic homepage: **https://young-tak.github.io/**

Static HTML, CSS, and JavaScript, published with GitHub Pages from the
`main` branch and repository root. No build step or dependency installation.

## Updating the website

- `index.html`: introduction, research, publications, and background.
- `refinements.css` and `styles.css`: typography and layout.
- `entrance.css` and `entrance.js`: opening screen and direct profile links.
- `network-hero.js`: landing network lifecycle, pause control, and static fallback.
- `assets/network/`: framework-free RadPathway graphics port; see its [maintenance notes](assets/network/README.md).
- `app.js`: publication filters, navigation, and video controls.
- `navigation.css`: translucent mobile section navigation; `app.js` moves the
  same menu outside the profile on small screens so it stays sticky through the page.
- `scroll-reveal.js` and `scroll-reveal.css`: once-only upward content entrances,
  with reduced-motion, keyboard, direct-link, and no-JavaScript fallbacks.
- `research/index.html` is the standalone research story. Each article contains
  its text, figure, and credit. Its `data-scene` value pairs it with a chapter
  button. `research-motion.js` and `story-stage.css` enhance the static articles.
- `research-motion.css` styles the figures and source links in the full profile.
- `assets/`: CV, research films, cover image, photographs, fonts, and icons.

Edit the files and push to `main`; GitHub Pages publishes the update.
For a local preview, run `python -m http.server 8000` and open
`http://localhost:8000`.

The initial release uses the approved version 15 of the website.
Asset attribution and license notices are retained alongside the assets.

Typography uses self-hosted Roboto variable fonts, including true italic journal
titles. Body text uses Light (300); headings and emphasis retain stronger weights.
The shared font declarations and license are in `assets/fonts/`.

The root URL opens with a typographic landing screen. “Explore my research”
leads to `/research/`. “Read full profile” opens the original biography at
`/#top`. Existing links to sections and papers still open the full profile.

The landing effect uses self-hosted Three.js 0.185.1 without React, Fiber, or a CDN.
It preserves the supplied RadPathway shaders, camera, geometry, and default settings.
Reduced motion or unavailable WebGL uses an SVG fallback; animation pauses when
offscreen, in a hidden tab, or after entering the profile. No RadPathway login or
authentication code is included.

The research slides sit in the normal page flow. Previous, Next, the chapter
buttons, and the left and right arrow keys within the carousel select a slide.
Each slide introduces its main question, then reveals the supporting text and
any accompanying figure together. The figure rests on its final frame. With
reduced motion, the entire slide appears immediately. “Read full profile”
opens the full profile. Browser Back returns to the same slide. Printing the
story or viewing it with JavaScript disabled displays all eight articles in order.

Photo credit for the archived `clinician-at-monitor.webp` asset:
[César Badilla Miranda](https://unsplash.com/photos/a-man-in-scrubs-and-a-stethoscope-looking-at-a-monitor-0Fv4M2hSZJU) · [Unsplash License](https://unsplash.com/license).

The gray-zone case illustration uses an NCI teaching mammogram. Its magnified
inset is a native-resolution crop of the same radiograph. The white arrow is
part of the original.
[National Cancer Institute, Visuals Online 2553, public domain](https://commons.wikimedia.org/wiki/File:Mammogram_showing_small_lesion.jpg).

The brain MRI in the explainable AI slide is an axial slice of a T1-weighted scan.
The reader and model markings are illustrative. Image credit: Gorgolewski KJ,
Storkey A, Bastin ME, Whittle IR, Wardlaw JM and Pernet CR.
[Original study](https://pmc.ncbi.nlm.nih.gov/articles/PMC3641991/) ·
[OpenNeuro ds000114 v1.0.2](https://openneuro.org/datasets/ds000114/versions/1.0.2) ·
[Dataset license (CC0)](https://github.com/OpenNeuroDatasets/ds000114/blob/1.0.2/dataset_description.json).

## Private website analytics

The owner dashboard is at `https://young-tak.github.io/admin/`.
It is intentionally absent from the public navigation and requires server-verified
login. The public files contain no credentials or password verification logic.

- `analytics.js`: lightweight, optional collection on the homepage.
- `admin/`: login, reports, and CSV export.
- `privacy/`: collection details and a browser-level opt-out.

The API and database run separately on Sites at
`https://youngtak-site-analytics.wellchar512.chatgpt.site`.
Authentication secrets are configured as server runtime environment variables.
Reports cover the most recent 90 days. Older records are pruned during later
service requests. Logging begins with this installation; past visits cannot be
reconstructed. Login automatically excludes that browser's subsequent visits.

An ordinary static preview does not include the analytics API. The production
dashboard only talks to the configured API; authentication is never simulated.

Shared profile links can use `?utm_source=google_scholar`, `?utm_source=threads`,
`?utm_source=linkedin`, `?utm_source=cv`, or `?utm_source=cover_letter`.
In CV and cover letter documents, the visible link text can remain
`young-tak.github.io` while the hyperlink target includes the appropriate tag.
CV inbound pageviews are separate from the existing `cv_download` event for
opening the CV from the homepage. Only the bounded source slug is collected; full URLs
and other query parameters are not sent. The admin source report counts pageviews,
separately from referrer domains, and exports `utm_source` in CSV. Untagged records
remain untagged. A tag describes the shared link, including when it is reposted.
Source context stays within the existing tab session for internal navigation,
reload, and history; a new untagged arrival clears it. Opt-out still applies.
