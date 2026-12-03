# V4 — a passport in golden-hour light

Isolated mood review, **not a production implementation**. V1–V3 and `src/` are unchanged. Nazeeh approved the V4 direction on 1 December and requested the craft refinements now shown here; updated screenshots precede the preview build. Deployment must separately wait for his approval of the eventual working preview.

## Open the review

From this directory: `npm ci && npm run build`, then `REVIEW_PORT=4440 npm start`. Open port 4440 using Devin’s authorized browser preview. Day and night can be selected with `?time=day` and `?time=night`; the control persists a manual choice in review-only local storage, otherwise it follows local time (07:00–18:59 day, 19:00–06:59 night). No location permission or analytics.

The server resolves existing fonts, sample ink, photo and stamp assets from the repo’s `public/` directory. It does not run Next.js or expose any credentials. Review CTAs jump between study sections; they do not create real accounts. No paid services are used.

## What to review

- Hero: current typography and memories/stamps message, softer paper sky, original cut-paper layers, painted atlas, coral CTA.
- Feature: original passport journal spread with existing real ink samples and memory photo; soft paper and frosted sheet, no heavy outlines.
- Globe: public-domain Natural Earth outlines, desaturated embossed pigment, warm day light versus dimmer cool moonlight and pin glow. Existing visible route endpoints are unchanged. No duplicate globe: the later section is a torn-edge flat route sheet.
- Craft: seamless 1024px relief (no grid), three stacked torn-cloud tones with padded shadows, labelled icon pills in both themes, frosted apricot/navy tag tucked lower-left, handwriting hidden below 400px. Stats use Sam’s seeded demo; Marrakesh postmark matches a pin.
- Before/after: screenshots of the actual current live homepage beside this proposed day/night direction. Source captured on 1 December 2026; not V3 passed off as the current site.

The SVG globe is intentionally the static fallback/material study. It does not demonstrate three.js lighting, camera rotation or physical normal mapping. Those are build-stage work after approval. The slowly floating composition and drifting clouds communicate the motion direction; reduced motion disables both and scroll parallax. The night globe emits a soft halo but never becomes a bright game globe.

## Exports and verification

`node export-study.mjs --before` captures the live baseline. `node export-study.mjs` renders desktop/mobile day/night frames and full comparison boards with the existing Chrome CDP session. It is a frame renderer, not a functional UI test suite. The PNG exports are ignored; compressed before/after assets used by the review are committed. `python3 make-paper.py` regenerates the optional original texture (Pillow + NumPy).

No Lighthouse score, production AA audit, physical-device test or native Figma delivery is claimed. See `DESIGN.md` → “V4 refresh” for the teardown and implementation acceptance gates. Figma’s previously confirmed free Starter editing limit is respected; no existing file/page is altered and no upgrade is requested.
