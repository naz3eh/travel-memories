# Travel Memories — V3 design review

**Design study only. Nazeeh approved V3 and the final journal header; Phase 2 is a separate build.** V1 and V2 source and hosted reviews are preserved. Native Figma delivery is pending restored edit access; SVG exports are not a substitute for the requested native Auto Layout frames.

## What changed

Memories and real stamps are the product’s identity again. Traveller Class is a later sharing feature, not the hero. The page uses warm cream, apricot sections, coral actions and ink-navy type; sky is a supporting character colour. Text is in normal document flow with responsive grid/flex layouts, not fixed-position headline boxes.

The landing shows six different assets: three real, credited reference photographs and three original illustrated memories. Brazil appears once, the earth appears once, and the copy is quieter. Photographs remain reference examples, not a fictional profile’s claimed official travel records.

## Typography: three complete pairings

| Direction | Display | UI | Codes | Decision |
|---|---|---|---|---|
| The personal journal | Fraunces | Manrope | IBM Plex Mono | **Pick:** warm editorial character, clear controls and clean score numerals |
| Stamped correspondence | Special Elite | Public Sans | Space Mono | Distressed typewriter ink; strongest stamp/letter character, best for short display copy |
| Playful modern | Bricolage Grotesque | Inter | JetBrains Mono | Cheerful and contemporary, slightly more app-like |

Big scores use **Manrope with lining figures**, not display-serif old-style numerals. All figures request `lnum`; score/stat lines also request tabular numerals. Font study route: `#fonts`. All fonts are self-hosted and openly licensed; see ASSETS.md.

## Five hero options

1. **Create memories. Collect stamps.** — preview pick; names both central actions.
2. Every stamp tells a story.
3. Collect the world. Keep the memories.
4. Your passport, beautifully kept.
5. Keep the places that stayed with you.

“What kind of traveller are you?” lives below the passport section as the Traveller Class CTA. It can still lead an explicitly score-focused launch post, but it no longer introduces the product.

## Original earth

The globe uses three.js and a NASA Blue Marble Next Generation texture, with original geometry, atmosphere, lighting, route positions and animation. No Flighty image, shader, asset or layout is copied. The Flighty landing and Passport pages were studied for restrained pacing, legible stat hierarchy, recognisable personal identity and a keepsake worth sharing.

The globe rotates slowly, with thin apricot route arcs and destination lights. A visible pause/resume control is available. Rendering is capped at 30fps and 1.5 device pixel ratio; mobile uses a 1024px texture. The scene pauses rendering while offscreen or in a background tab. Reduced motion, data saving, <=2GB reported memory, <=2 reported CPU cores, unavailable WebGL or `?static=1` use a locally rendered still with the same NASA source and route design. Still imagery is available before the WebGL module loads. This is a performance-conscious design implementation, not a real-device performance certification.

## Shareable keepsake

The card has a warm paper texture with a faded scatter of stamp derivatives and original travel art. The mascot sits deliberately beside the identity on X and above it in Stories. The class, tagline, big lining score, tier and three stats remain; the challenge/dare copy and awkward floating mini-globe are removed.

The exact demo line is **“Top 4% in India · Top 9% worldwide”**. `DEMO RESULT` remains only because this review contains fictional data. No cohort-size sentence is printed on the card. Production must omit percentile claims until its eligibility and minimum-cohort rules are satisfied; it must never reuse these hard-coded demo values.

Exports: X 1600×900, X square 1600×1600, Stories 1080×1920. All include `travelmemories.com/@sam`, a mock product URL rather than a live published profile. Only reviewed, consented, redacted stamp derivatives belong in a real person’s export. Originals, passport numbers, names, faces, MRZ and QR/barcode data never do.

## Passport exploration and recommendation

**Recommend a first-visit Passport view with a clear Grid toggle, remembering the view the person chooses in production.** A generic, colour-selectable Travel Memories cover opens into a curl-based book; no national emblem, country cover, official document language or security design is imitated. The cover says “Not a travel document.” Navy, coral and sand are explored.

The interactive study uses the MIT-licensed StPageFlip library. Desktop uses a spread; mobile uses one readable page. There are four stamps per page, varied angles and positions, little filler, and a real Japan entry/exit pair kept together. Reference photographs are clearly distinguished from original illustrated memories. Swipe, explicit buttons and focused-book arrow keys are available. Reduced motion uses an immediate page replacement with a short opacity fade, not a curling sweep. Every stamp has a descriptive alt label and page changes are announced.

The exploration route shows the cover, open spread, an authored mid-curl design frame and a grid. The interactive route uses a real curl rather than that static mid-flip illustration. The grid filters country, continent and year, with clear/reset and an empty state.

### UX costs to avoid

- Do not replay the cover on every return.
- Do not shrink a desktop spread until mobile stamps are unreadable.
- Horizontal page gestures must not block normal vertical scrolling.
- Keep page controls and Grid visible; do not rely on a corner hotspot.
- Keep a semantic, labelled list alongside visual pages in production.
- Remember the chosen view rather than forcing a book for retrieval tasks.

The production implementation must validate screen-reader reading order, physical-device swipe and touch/scroll arbitration before shipping. The current prototype is not a privacy/redaction pipeline or accessibility certification.

## Classes, comparison and leaderboard

All 12 supplied class rules and the approved score formula remain unchanged. Window Seat and Globetrotter now have faces in the same line-and-blush family as the other characters. The class gallery shows an explicitly **demo** rarity distribution that sums to 100%; 12% for Ink Collector is illustrative, not research data. Production hides class rarity until a suitable opt-in cohort exists.

Leaderboard rows each have their own class mascot and home-country flag. Sam’s row is apricot. “Self-reported” appears once in the footnote rather than on every row. Scope and period use the same visibly selected control pattern. Comparison uses the same circular backdrop for both mascots and the CTA **“Add yourself to the comparison.”** Skipping the reveal goes to the final result so comparison remains available.

## Approval gate and Figma

V1/V2 are not edited. V3 will be authored as native editable Auto Layout frames in the existing Figma file after access is restored, followed by text-reflow, mobile-overflow and hotspot checks. Existing quota/browser failures are not a native-Figma deliverable. No production app, account system, upload processing, live ranking, public social post or paid generation is included.


## Final V3 refinements after design approval

Nazeeh approved the memories-first hero, stamp row, Fraunces + Manrope + IBM Plex Mono system, globe direction, share card and passport recommendation, then selected the final journal header. This remains a design-only package; Phase 2 goes to its separate build session.

- **No badge:** remove the `tm` mark from header, footer, cover and cards; remove `/ TM` from all twelve illustrated stamp labels. The cover has an original neutral globe-line illustration and keeps “Not a travel document”. The favicon is a globe glyph.
- **Selected wordmark:** “Travel Memories”, plain text with no full stop, uses the actual variable Fraunces italic font at weight 500, SOFT 100 / WONK 0. Header and footer sizes are 24px desktop / 20px mobile. Pin opsz 24 so the small mobile wordmark keeps desktop letterforms instead of gaining small-optical-size heft. The card and larger cover title use the same axes and italic style. Earlier B/C directions remain labelled exploration, not product choices.
- **Navigation and CTA:** IBM Plex Mono 400, uppercase, 12.5px, 0.12em tracking, ink navy at 80% opacity and full opacity on hover/current. The footer and mobile disclosure use the same treatment. Buttons use Manrope 600 consistently; the coral header CTA reads “Create my passport” on desktop and single-line “Sign up” on mobile. The menu supports link selection and Escape-to-close/focus return.
- **Globe:** lower route arches, anchor both ends to visible surface markers and fade a whole route before either root crosses the perspective horizon. Depth testing masks the far side. A pale, low-opacity atmosphere replaces the cyan rim and dark CSS halo; the static fallback is regenerated from the same scene.
- **Share:** give the India/worldwide percentile line more size and weight in every format; preserve the separate score/stat hierarchy and URL safe area. The preview displays the exact downloadable PNG at its intrinsic ratio, so narrow screens cannot clip a separately reflowed card. Editable HTML remains the isolated export source. Header-query candidates preview historical navigation; cards use the selected product wordmark.
- **Passport:** use the same paper stock across live, miniature and mid-turn states. Both open desktop spreads mix real references with original art; Japan entry/exit remain paired. Reference images are not presented as this demo traveller’s records.
- **Interaction fixes:** dispose the book’s RAF/listeners on navigation; use printed stamp years; keep Skip to content on its route; disable reduced-motion curl gestures; guard cover boundaries; anchor ordinary portrait backward turns to the virtual book corner. The latter reproduced in touch emulation and in the actual pinned library’s corner-gate regression check.

Native editable Auto Layout frames still need restored Figma access. Hosted HTML or SVGs do not satisfy that part of the handoff.
