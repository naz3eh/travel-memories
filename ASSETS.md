# Travel Memories — asset ledger

## V4 working-preview materials

For mobile performance, globe/atlas SVG filter work is pre-rendered into WebP; original editable SVGs remain in the V4 review. UI-only font subsets preserve the approved 400/500 italic, SOFT=100/WONK=0, plus variable Manrope and Mono. Modified internal family names are `Travel Memories … UI` (including respect for the reserved Plex name); copyright and OFL records are kept, with licenses in `design/reviews/v3/assets/licenses`. `scripts/build-ui-fonts.py` reproduces these from the unmodified full fonts. Non-Latin glyphs use the existing system fallbacks. V1–V3 continue using their original fonts.

`public/assets/v4` contains the approved original crinkle (39KB WebP, plus a 512px PNG derivative for next/og), torn clouds (about 10KB SVG per theme), route sheets and static globe fallbacks, and new 2048×1024 painted day/night world textures (about 52/56KB WebP). `design/reviews/v4/build-materials.mjs` reproduces them from the same public-domain Natural Earth / world-atlas source and seeded relief, using d3-geo/topojson-client (ISC) and Sharp (Apache-2.0). No third-party artwork, NASA photography or Golden Hour assets are used in the V4 globe. The three.js material uses the crinkle as a bump map, rough paper shading, day highlight/terminator and cooler moonlight/rim at night. No-route fallbacks avoid showing sample routes as another traveller’s data. The four-city hero/route sheet is illustrative; stats and interactive showcases derive from Sam’s demo data. Generation spend remains $0; no paid API calls.

## V4 golden-hour mood review — 1 December 2026

| Asset | Source / licence | Treatment |
|---|---|---|
| `design/reviews/v4/assets/crinkle.webp` | Original deterministic Python/NumPy/Pillow material, seed 41; no outside artwork | Seamless 1024px WebP, about 39KB; irregular folded facets with paired relief highlights/shadows, no grid. Used across both themes and embedded in globe/map. Generator included. |
| `globe-day.svg`, `globe-night.svg`, `atlas-day.svg`, `atlas-night.svg` | Existing `design/reviews/v2/assets/world.json`, world-atlas/Natural Earth public-domain map data; world-atlas ISC; d3-geo ISC, topojson-client ISC | Original orthographic globe plus flat route sheet. Desaturated paper/pigment land with embossed fibres; warm day highlight/terminator, cooler dim moonlit globe and pin halos. Static SVGs, no NASA imagery. Existing globe-route endpoints unchanged. |
| `cloud-day.svg`, `cloud-night.svg`, hills, crescent, night stars, passport material | Original seeded SVG/CSS geometry | Three complete irregular torn-paper silhouettes, stacked tones and unclipped shadows; original texture/filter work. No Golden Hour assets reused. |
| Wordmark/fonts, passport stamps and Kyoto photo | Existing approved self-hosted `public/` assets; licences and existing photo attribution caveats above/below remain unchanged | Reused for this design study only. Fictional sample journal; real ink explicitly labelled. No new official marks. |
| Before/after WebPs | Browser captures of our current live site and original V4 review, 1 December 2026 | Compressed review comparisons, not stock assets; no user-provided passport or personal data. |
| Golden Hour App Store screenshots / supplied launch post | Luke Cassady-Dorion; [App Store](https://apps.apple.com/us/app/golden-hour-catch-the-light/id6840033536), [launch post](https://x.com/spaceagente/status/2127566785679601993) | Inspected for palette, texture, hierarchy and layering only; reference screenshots are not distributed in this repo, embedded in the product, or copied as artwork. |

**V4 paid generations: 0. V4 spend: $0. Cumulative Higgsfield spend: $0 of $8 cap.** No credit top-up, paid API, subscription, domain or other purchase. No publicly published launch content. Native Figma edits are not claimed; Starter limits respected.

V3 sources, font/library licences, NASA texture provenance, privacy-safe stamp crops and the unchanged **$0** generation ledger are in the [V3 asset ledger](design/reviews/v3/docs/ASSETS.md). The records below preserve the V1/V2 history.

Phase 1 design study only. Currency: USD. Entire-project Higgsfield hard cap: **$8**; target **≤ $5**. Stamp workstream reports **$0** paid generations.

## Higgsfield generation ledger

Before submitting each request, reserve its maximum published configuration price; never submit if the cumulative reserve could cross $8. Failed jobs remain listed. Final billed amounts are distinguished from list-price estimates.

| ID | Model and configuration | Prompt / purpose | Price checked | Reserved max | State | Running reserve |
|---|---|---|---|---:|---|---:|
| HF-001 | `higgsfield-ai/soul/v2/standard`; 720p; 16:9; batch 1; no enhancement | Macro editorial photograph of a well-loved travel notebook open to blank cream pages on a deep forest leather cover, airport window light, warm ivory paper fibres, subtle shadows, tactile analogue travel nostalgia, empty central pages, no writing, no stamps, no symbols, no official seal, no identity document, no people, no logos. Static composition for a subtle cinematic hero loop. | [Official model page](https://open.higgsfield.ai/models/higgsfield-ai/soul/v2/standard/api-reference), 30 Nov 2026: $0.0032–$0.0057/image; reserved top of range before submission | $0.0057 | Rejected before queue: `not_enough_credits`; no output; $0 charged. Reserve released. | $0 |

**Total successful generations: 0. Total generation spend: $0.** No video request was submitted because the required still test could not run. No top-up was attempted. The review uses the allowed CSS/SVG and free-photo fallback; a generated hero loop is explicitly outstanding, not silently claimed as delivered.

No payment method, top-up, subscription or other paid service has been purchased. Credentials are server-side only and are not part of this handoff.

## Self-hosted source assets

The generated airport time-zone database, `src/lib/airport-timezones.generated.json`, includes data from [OpenFlights](https://openflights.org/data), available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The generated database is distributed under the same license; see `scripts/generate-airport-catalog.py` for source revisions and reproduction steps.

| Asset | Source / licence | Treatment |
|---|---|---|
| Brazil exit stamp photo | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Brazil_exit_passport_stamp.png), Monocletophat; [mirror provenance](https://free-images.com/display/brazil_exit_passport_stamp.html) reports public domain/CC0; verify original licence before production | Real historical ink, 24 July 2012; reference sample, not the fictional collector's claimed travel. No names, passport numbers, portrait or MRZ visible. Displayed only as a sample. |
| Kyoto memory photograph | [Unsplash source image](https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e), Unsplash licence | Locally stored design-reference photograph. Fictional memory copy. Exact photographer attribution to verify before production reuse. |
| Country outlines | [world-atlas](https://github.com/topojson/world-atlas), Natural Earth public domain; world-atlas ISC | Orthographic globe SVG authored with d3-geo; country counting rule remains explicit. Map is illustrative, not political/legal advice. |
| Paper grain, guilloché-like waves, emblem | Original SVG geometry | Decorative notebook pattern only, not passport security artwork. No official marks. |
| Twelve illustrated stamps and two review boards | Parallel stamp workstream; original geometry and outlined lettering | Visible `ILLUSTRATED / TM`; fictional visits; no government seals. See `docs/STAMPS.md`. Zero paid generations. |
| Cormorant Garamond, DM Sans, IBM Plex Mono | Google Fonts, SIL Open Font License | Downloaded and self-hosted WOFF2 files; licence texts included in `assets/licenses`. |

## Budget and production notes

- Outputs are downloaded; no generated asset is hot-linked.
- Real stamp originals must never be public; share only a reviewed redacted derivative.
- UI motion is code-built, not baked into a generated video.
- The photographic hero is optional enhancement: retain the still/no-video path for reduced motion, data saving and mobile performance.


## V2 additions

- New Higgsfield requests: **0**. Cumulative successful generations **0**; generation spend **$0**. Budget unchanged.
- Nine original 24px line icons, a smiling tag and twelve original mascot studies were built as SVG geometry. No outside icon licence or paid asset required.
- Day/night globes reuse the credited Natural Earth/world-atlas outlines, recoloured to sky/navy.
- Flighty was observed for pacing, hierarchy and scroll restraint only. Research screenshots and HTML are local working references, excluded from the handoff/product exports. No Flighty assets, copy or layouts were reused.
- SVG frame exports embed reference photographs and fonts for portable review; Figma import/native component/prototype fidelity has **not** been tested because of the MCP quota. Verify photo/font permissions before production; existing reference-photo caveats above still apply.
- The share-card URL is mock product copy, not a live or purchased domain. All ranking/percentile examples are labelled fictional.

## V4 client wordmark subset

- `public/fonts/wordmark.woff2` is a reproducible OFL subset of the preserved Fraunces italic original, containing only the brand text at its existing wght=500, SOFT=100, WONK=0, opsz=24 settings. It keeps the approved outlines while avoiding the full italic alphabet on first paint. The renamed family preserves the original copyright/OFL records; regenerate with `python3 scripts/build-ui-fonts.py`.
