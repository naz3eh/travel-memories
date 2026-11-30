## V3 approved direction — final refinements

Nazeeh approved the core design. Three text-only header options are with him; final selection and native editable Auto Layout frames remain. Phase 2 belongs to a separate build session, not this design review.

The final pass removes every `tm` badge and illustrated-stamp `/ TM` label, improves route anchoring/atmosphere and percentile emphasis, and unifies passport paper with mixed real/illustrated spreads. Mobile backward-turn regression is fixed in the pinned page-flip build and covered by a Node regression check; a fresh recorded UI pass is still outstanding.

---

# Progress

## Current — V3 design revision, not production approval

Nazeeh requested V3 while preserving V1/V2. The separate `design/reviews/v3` study replaces fixed text positions with responsive document flow, explores three font pairings/five taglines, returns memories/stamps to the hero, uses the full Sunset palette, adds an original NASA-textured three.js earth with static/low-end/reduced-motion paths, and updates all three social-card formats. Passport exploration includes a generic colour-selectable cover, a real page curl, mobile single pages, a filterable grid and the UX recommendation. Classes/rules/formula are preserved; mascots, demo rarity, leaderboards and comparison are revised.

Native Auto Layout Figma frames are **not delivered yet**: Starter MCP quota is exhausted, and the browser file URL returns CloudFront 403. The lead is asking Nazeeh to upgrade and will confirm access before any Figma editing. SVG exports are not being substituted for the requested native deliverable. The current V2 approval ask was answered with these changes; a new explicit V3 approval is required before production.

The V1/V2 package below is historical and remains preserved. V3 assets/copy decisions and known verification gaps are documented under `design/reviews/v3/docs`.

The [V3 hosted review](https://travel-memories-v3-review--f862l8ei.preview.devinapps.com) is live behind org sign-in; keep this managing session unarchived. Static checks pass for V1/V2 and V3, including the 12-class demo distribution, SVG/font integrity and all three PNG dimensions. The font board was revised after lead feedback: editorial Fraunces, typewriter Special Elite and playful-modern Bricolage Grotesque are deliberately distinct. Recorded V3 interaction testing is not yet performed.

## Phase 0 — research

Competitor/demand research, flight-import options, domain findings and the recommended real-stamp-first MVP are in RESEARCH.md. Traveller Score/Class research is integrated as section 7.

## Phase 1 — design approval gate

V1 is preserved unchanged under `design/reviews/v1` and in its existing Figma/hosted review. V2 is a separate static study under `design/reviews/v2`: Sunset boarding-pass palette, original travel icons and twelve mascot studies, editorial landing/profile/day/night, motion sequence, six-slide class reveal, exact-aspect share cards, comparison, leaderboards and legacy passport flows.

Nazeeh selected **hosted prototype + SVG frames**, with no Figma upgrade. Leave Figma untouched. Review V2 at https://travel-memories-v2-review--berl10rt.preview.devinapps.com; org sign-in is required. The App is session-backed, not a permanent public launch.

V1-vs-V2 landing/profile captures, SVG frames, final share-card PNGs and the supplied stamp kit are included. X-card spacing/safe-area and stats separation were revised after lead review; the approved Story card was preserved. The derived demo is 1,168 points / Business / The Ink Collector; the Wanderer fallback closes the 25+ countries/fewer-than-four-continents gap.

Validation: dependency install/build, JS/Python syntax, asset/action resolution, unique scene IDs, SVG XML parsing, card dimensions and score-fixture arithmetic. Visual captures reviewed locally. Recorded local Chrome interaction checks passed after fixing the leaderboard period selector: reveal/keyboard navigation, both PNG downloads, mobile comparison, scope/year filters, Night flight and the demo private-save guard. A reduced-motion spot check also passed. Physical touch swipe remains untested. Hosted review deploys successfully; this VM's browser reaches the org sign-in gate, not an authenticated external review session.

## Outstanding

- Explicit V3 design approval before any production app code; native Figma Auto Layout frames and final V3 interaction audit remain outstanding.
- Generated hero film/textures remain undelivered (Higgsfield API returned insufficient credits; spend $0). Code/SVG/photo motion fallback is in the review.
- Native Figma import is not part of the selected V2 handoff; SVG import fidelity/components/hotspots are not claimed.
- Phase 2 must include score, class, share-card export, compare and opt-in leaderboards alongside the original MVP. Phase 4 leads with “What kind of traveller are you?” and includes both social formats and comparison/challenge assets.

No backend, production app, paid top-up, domain purchase or public social post has been made.

[Chaptered interaction recording](https://app.devin.ai/sessions/4e5bb9040e8746999a6c0db6d3a1c758?testRecording=638e2c7a-2393-484b-b348-c00e2725b987). Devin Review skipped the full source/asset diff for size; the owner explicitly accepted that limitation for this design-only PR. The design CI passes. Mobile Skip goes straight to sharing without the final-slide Compare CTA; this is a nonblocking UX suggestion for design review.
