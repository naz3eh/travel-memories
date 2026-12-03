# Travel Memories

Travel passport built with Next.js, TypeScript and the approved Fraunces / IBM Plex Mono / Manrope type system. Real immigration-stamp memories lead the product; illustrations are original travel art, never official records. The V4 golden-hour restyle is on a preview branch; **production requires Nazeeh’s explicit approval of that preview**. V1–V3 design reviews are preserved below.

## Run the app

At the repo root: `npm install`, `npm run dev` (port 3000), or `npm run build` then `npm start`. Verify with `npm run typecheck` and `npm test`. The demo/local-browser passport flows need no credentials; real account provisioning is separate. See `.env.example` for optional backend configuration.

V4 materials are checked in under `public/assets/v4`, so production builds do not run a map generator. To regenerate: install root/review dependencies, run `node design/reviews/v4/build.mjs` then `node design/reviews/v4/build-materials.mjs`. Natural Earth map data and asset provenance are in `ASSETS.md`.

The global provider uses a checked-in, tested demo seed rather than shipping the airport catalog to the landing header. After changing `src/lib/demo-data.ts`, run `node_modules/.bin/vite-node scripts/build-demo-snapshot.ts`. The passport demo loads near the viewport; the class reveal server-renders its first slide at its intrinsic height and defers its share dialog. To reproduce UI font subsets, install Python `fonttools` + `brotli` and run `python3 scripts/build-ui-fonts.py`; original fonts and review files remain unchanged.

Profile globes remain painted until the visitor chooses Explore, and inactive tabs/studios load on demand. Lazy stamp scans on the mobile-hidden right page stay off the initial network path. Shared header and profile links avoid speculative route prefetch so unrelated onboarding downloads do not compete with the first view.

## Review

- [Hosted V3 review](https://travel-memories-v3-review--f862l8ei.preview.devinapps.com) — responsive memories-first landing, three distinct font pairings/five taglines, original NASA-textured earth, three share-card formats and a flip-through passport exploration. Native Figma Auto Layout delivery awaits restored access; see [V3 decisions](design/reviews/v3/docs/DESIGN.md).
- [Hosted V2 review](https://travel-memories-v2-review--berl10rt.preview.devinapps.com) — Sunset boarding-pass direction, score/class reveal, share cards, comparison and leaderboards. Org sign-in required; the App is session-backed.
- [Preserved V1 review](https://travel-memories-review--s9y1zrl5.preview.devinapps.com).
- [Existing V1 Figma](https://www.figma.com/design/2VSMxmYYVXNahWfiVqX11K?node-id=4-2) — left untouched. Nazeeh chose hosted prototype + SVG frames for V2 instead of a Figma upgrade.
- [Landing comparison](design/comparisons/V1-vs-V2-landing.png) · [Profile comparison](design/comparisons/V1-vs-V2-profile.png).

Read [RESEARCH.md](RESEARCH.md), [DESIGN.md](DESIGN.md), [ASSETS.md](ASSETS.md) and [PROGRESS.md](PROGRESS.md). The latest research includes the Phase 0 work plus Traveller Score/Class research.

## Package

| Location | Contents |
|---|---|
| `design/reviews/v1` | Preserved V1 source, scene data, asset kit and design documentation |
| `design/reviews/v2` | V2 source, scene builders, original icons/mascots, assets and motion study |
| `design/reviews/v2/exports/figma-ready` | 48 self-contained SVG review frames; not audited native Figma components |
| `design/reviews/v2/exports/share` | X 1600×900 and Story 1080×1920 PNGs |
| `design/reviews/v3` | Separate responsive V3 design study; V1/V2 are not modified |
| `design/stamp-kit` | Original supplied stamp-kit ZIP; extracted masters/specs are also in both reviews |

## Run a review locally

V3: `cd design/reviews/v3`, `npm ci`, `npm run build`, then `REVIEW_PORT=4320 npm start`.

V2: `cd design/reviews/v2`, `npm ci`, `npm run build`, then `REVIEW_PORT=4180 npm start`.

V1: `cd design/reviews/v1`, `npm ci`, then `npm start` (port 4173). The checked-in V1 scene data is preserved; do not regenerate it when reviewing V2.

These are static clickable design studies, not a product implementation. No authentication, uploads, privacy processing, CSV parsing, real sharing or persistence is implemented. All scores/rankings/cohorts are illustrative. Do not use the privacy demonstration to redact real passports. Higgsfield spend is $0; no generated film/textures were delivered.
