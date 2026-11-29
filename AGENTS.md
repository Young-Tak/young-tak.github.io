# Maintaining young-tak.github.io

Academic homepage of Young-Tak Kim, PhD (MGH / Harvard Medical School), used in
US faculty applications. Static site on GitHub Pages, `main` branch, repository root.

## How the homepage is built

`index.html` is **generated**. Never edit it by hand.

```
node tools/build.js        # writes index.html
node tools/serve.js . 8200 # local preview at http://127.0.0.1:8200/
```

| File | Role |
|---|---|
| `tools/template.html` | Page structure and all research copy: header, hero, In brief, Research (chapters 01–03, results row), contact, footer. **Edit copy here.** |
| `tools/source/profile-sections.html` | Publications, Background, Service & Recognition, Patents. **Edit publications here** (ids `pub-01`…, journal metrics, research films). |
| `tools/build.js` | Assembles `index.html`: inserts the profile sections at `<!--SECTIONS-->`, replaces `<!--SVG:name-->` with the matching `data-scene` SVG from `research/index.html` (thinning strokes and lightening type weights), draws the hero scale ticks. Fails if the analytics tag is missing. |
| `redesign.css` | All homepage styles. Geist (display) + Roboto (body), accent `#1f52c4`. All motion is inside `prefers-reduced-motion: no-preference` and the `.js` class. |
| `redesign.js` | Hero decision scale, header state and progress, network fade on scroll, scroll reveals, figure animation engine and Replay, publication filter, "Research film" links, copy e-mail. |
| `network-hero.js`, `assets/network/`, `assets/vendor/three-0.185.1/` | Three.js terrain behind the hero. Unchanged from the earlier site. |
| `research/index.html` | Click-through research story. Also the **source of the homepage figures**: editing an SVG scene here changes the homepage after a rebuild. Uses `styles.css`, `refinements.css`, `story-stage.css`, `research-motion.js`, plus `story-redesign.css` (masthead and type restyle). |
| `analytics.js`, `admin/`, `privacy/` | Private visit analytics. See below. Do not remove. |
| `app.js`, `entrance.*`, `navigation.css`, `scroll-reveal.*`, `research-motion.css` | Left from the earlier homepage. The new `index.html` does not load them. |

After any change to `tools/template.html`, `tools/source/profile-sections.html` or a
scene in `research/index.html`: run `node tools/build.js`, preview, then commit
the sources **and** the regenerated `index.html`. When `redesign.css` or `redesign.js`
changes, bump the `?v=` value on their tags in `tools/template.html`.

## Analytics must keep working

`analytics.js` is loaded by `index.html` and `research/index.html` and relies on these hooks:

- `.section-nav a` on the header navigation (section clicks)
- `.cv-link` on every CV link (CV downloads)
- `.publication` with id `pub-NN`, `.pub-title a`, and `.publication video` (paper clicks, film starts and completions)
- `?utm_source=` on inbound links: `google_scholar`, `threads`, `linkedin`, `cv`, `cover_letter`

The owner dashboard is `/admin/` (not linked publicly, `Disallow`ed in `robots.txt`).
The API runs separately; a local preview answers `404` on `/api/collect`, which is expected.

## Content rules (set by the site owner)

- Site copy in natural English. Explanations to the owner in Korean.
- Facts follow the papers and CV. Keep **done** work, the **reader study**, and **planned** work visibly separate. The reader study is a pilot in a simulated reading setting: never describe it as clinical deployment, and keep the caveat under the results row.
- Do not state the number of readers in the reader study on the homepage.
- No contrived or inflated claims; do not add anything that is not true of the owner's record.
- Nothing institution-specific (the site serves several applications at once).
- Chapter 01 (Clinical AI safety) is the core program. Chapters 02 and 03 are "the same question, extended" and stay visually quieter; their future work is labelled longer term.
- Journal names in italics (`<cite>`).
- Look: white paper, edited science-journal feel, blue accent, fine lines, restrained motion. No badges, card grids, background gradients or decorative AI illustrations. Keep the two-line headline and the Three.js terrain.
- In brief: the three lead sentences stay at three lines each on desktop; the three path steps under chapter 01 stay at a similar length so their columns end together.

## Sources for the research results on the page

- SA-ROC: *npj Digital Medicine* 2026;9:281, doi:10.1038/s41746-026-02450-7.
- Reader study: *BMJ Quality & Safety* (accepted). Figures on the page are medians across readers, standard AI versus AI with safety-zone guidance: grey-zone accuracy 37.5% → 50% (50% without AI), correction of incorrect AI output 0% → 25%, joint reader–AI failure 50% → 25%, sensitivity 80% → 90% (60% without AI), no increase in reading time.
- BMJ Quality & Safety metrics on the page (impact factor 6.8, Health Policy & Services 3/125) were supplied by the owner; the "Clarivate JCR 2025 data" label should be confirmed by the owner.
