# Travel Memories · Illustrated stamp system

**Phase 1 design proposal — not production UI.** Twelve fictional visit samples, six original shapes and four ink colors. The companion Figma review file, screens and overall `DESIGN.md` belong to the main design workstream; import these assets there.

## The idea

**A little ink. A whole world.** The collection takes the rhythm of a travel diary — place, port, date, direction — without copying any government's stamp. Generated art fills the places where a traveler has no ink to upload. Real passport-stamp photos remain the primary collectible.

Each piece visibly says **ILLUSTRATED / TM**, including the transparent exports. No coat of arms, national emblem, government seal, flag, immigration-office name, admission status, permission-to-enter wording, security feature or official serial is used. Shape and color are artistic choices, never a claim about a country's actual stamp. All sample dates and travel events are fictional; an airport label does not imply it is a real immigration port.

## Review files / Figma import

| File | Use |
| --- | --- |
| `exports/stamp-sheet.svg` | 1800 × 2160 review board containing all 12 samples, with outlined text |
| `exports/stamp-system.svg` | 1800 × 1420 anatomy, palette, direction and motion board; outlined text |
| `exports/stamps/*.svg` | Twelve transparent 360 × 300 masters; outlined text, vector geometry |
| `exports/text-source/*.svg` | The same masters with real text for editing; requires JetBrains Mono |
| `exports/previews/*.png` | Transparent 2× (720 × 600) per-stamp references |
| `exports/stamp-*.png` | Full-size visual review references |
| `exports/stamp-*.pdf` | Vector review copies for readers outside Figma |
| `exports/samples.json` | Sample parameters and palette |
| `generate_stamps.py` | Deterministic design-asset generator, not app code |

1. Add a **Generated stamps** page to the shared review file.
2. Drag `stamp-sheet.svg` and `stamp-system.svg` onto it. Keep them at 1× scale and preserve their aspect ratios. Text is already outlined, so the boards need no font installation.
3. Import the transparent masters into a separate **Illustrated stamp / masters** section. Each has named border and lettering groups. Create components only after reviewing the composition; use the text-source versions if you need editable fields.
4. For the album screens, place 240–300 px-wide stamps on the same warm paper as the boards. Rotate the containing instance by −5° to +5°, not its lettering independently. Give the shapes room; do not force every stamp into a visible rectangular card.
5. Keep the sample label **Fictional visit data** on the review sheet. In an eventual product, use the traveler's actual data, not these sample events.

**Verified here:** SVG XML parses, transparent PNGs render, both boards render to PNG/PDF, text is outlined, and no external image/font links, filters or masks are required. **Not verified here:** import fidelity inside the shared Figma file; that belongs to the main design workstream. The PNGs are visual references for checking the import.

## Visual tokens

| Token | Value | Role |
| --- | --- | --- |
| Paper | `#F3EBDD` | Warm album page, never a baked-in fill on individual stamps |
| Text | `#182F3B` | Board headings and editorial ink |
| Secondary | `#685F53` | Annotations |
| Rule | `#CFC4B2` | Board dividers, not meaningful text |
| Red ink | `#984737` | Oxide red |
| Blue ink | `#294D69` | Faded midnight blue |
| Purple ink | `#68506F` | Visa-plum mood, not an official visa mark |
| Green ink | `#3D6253` | Bottle green |
| Label/code face | JetBrains Mono regular / bold | Mechanical travel-diary character |
| Editorial face | FreeSerif regular / italic | Review-board titles, not a product-wide font mandate |

All four stamp inks meet WCAG AA 4.5:1 normal-text contrast on this paper (verified by the export check). Color has **no semantic meaning**: it never signals entry, exit, verified travel or rarity. Do not put these dark inks directly onto a cabin-blue background; in night flight mode keep a paper album surface behind the stamp. A light-ink alternate palette is a later design decision, not silently included in this proposal.

### Geometry and typography

- Master canvas: **360 × 300**, transparent. Do not crop a master to its outline before making components; uniform canvas sizing preserves its optical balance.
- Forms: circle, rectangle, triangle, oval, hexagon, clipped ticket. Two samples of each demonstrate variation without a country-by-country catalogue.
- Outer stroke: **2.8** master units. Inner stroke: **0.85**, inset **7** units. Date rule: **0.9**. Monochrome lettering and borders.
- Border vocabulary: double rule, broken dash (`6 4`), dotted (`0.1 5` with round ends), perforation-style inner dash (`2 3`), inset corner brackets.
- Country: **17–20**, bold, tracked. IATA: **35–43**, bold; date: **13–14**, bold. Port/direction: **10**. Provenance: **8–8.5**. Triangle has a narrower layout, not scaled-down rectangular content.
- Art wear: sparse, deterministic, low-opacity vector flecks beside the border. No fake paper background, raster distress, expensive SVG filters, or wear over meaningful text. Real ink texture remains the domain of the real-stamp photos.
- Sheet rotations are presentation only. The exported masters are upright. No individual shape, ink or border is reserved for a nationality.

## Parametric model for the later build

The Python file is a **fixed design-export tool**, not a general arbitrary-input renderer. It draws the reviewed samples; these product rules describe how to implement the eventual component after design approval.

| Parameter | Design rule |
| --- | --- |
| `provenance` | Always `illustrated`; immutable label stays visible in exports and shares |
| `country` / `countryCode` | Traveler-selected country/territory; use the product's country catalogue, not the shape or airport to infer it |
| `port` / `portCode` | Optional, traveler-provided. Airport IATA is shown only for air travel; support text-only ports and land/sea labels later |
| `date` / `datePrecision` | Full date, month/year, year, or absent. Never invent a date; public exports use the public precision, not private raw data |
| `direction` | Entry: right arrow toward the boundary + ENTRY. Exit: left arrow away from the same boundary + EXIT. Unknown: VISIT with no arrow |
| `shape` | One of the six forms; chosen stable per country or explicitly by traveler, never using an official stamp as reference |
| `ink` | One of the four inks; stable within a saved design, independently adjustable |
| `border` | Double, dashed, dotted, open-corner or perforation-style; only use combinations whose layout has been checked |
| `wearSeed` | Stable hash of an internal art ID. Never change during re-render; do not display it as an official-looking number |
| `rotation` | Display-only, clamped to −5°…+5°. Not a data value or an animation that continually moves |

Suggested defaults: use a stable hash of the selected country code for one of the six forms and one of the four inks, persist the resulting choice, and allow changing the art later without changing visit data. Keep the sample manifest's hand-picked combinations for the demo review only.

### Content resilience and privacy

- Missing port: omit it, recenter remaining fields. Missing IATA: make the port/place the primary text. Never put a made-up airport code into the stamp.
- No date or date hidden: show **DATE NOT SHARED** or omit the date band, matching the user's choice. Year only: **2025**, not **01 JAN 2025**. A public share cannot reveal a private exact date.
- Unknown direction: **VISIT**, with no arrow; do not default an imported record to entry.
- Long country/port: allow two lines within a tested layout; switch to the rectangle or ticket if needed. Do not shrink meaningful text indefinitely. Use localized display names; the all-caps sample style does not authorize dropping diacritics or transliterating names.
- At <240 px width, treat a stamp as thumbnail art and pair it with a readable UI label and **Illustrated** badge. Open a ≥320 px-wide detail view for its small metadata. Do not rely on small embedded lettering as the only accessible content.
- Provide an accessible name outside any outlined SVG, for example: **Illustrated stamp, Japan, Tokyo Haneda, entry, 12 April 2025**. Exported SVGs also have titles/descriptions. Hide purely decorative duplicates from assistive technology.
- Do not conflate an illustrated design with a verification badge. Existing real-stamp photos should be clearly labeled **Real stamp photo** in the surrounding UI, without adding art over the photo.

## Motion handoff: stamp-slam

One deliberate 440 ms reveal on creation, not every time a grid scrolls into view. Rotate as one object; no text skew or looping wobble. Transform + opacity only, no full-screen filter or layout animation.

| Time | Pose / ink |
| --- | --- |
| 0–100 ms | Art invisible; an optional pointer/press cue does not reveal private data |
| 100–180 ms | Whole stamp fades in and scales **1.12 → 0.985**; downward movement **−12 → 0 px** |
| 180–300 ms | Small rebound **0.985 → 1.015**; 1° overshoot toward the saved rotation |
| 300–440 ms | Settle to scale **1**, saved rotation, final opacity; show confirmation text |

Ink-spread illusion: an outline layer may appear at contact, then lettering fades in over 70 ms. Do not generate new randomness per frame. A soft thunk is **off by default**, optional only after a user action and preference. With `prefers-reduced-motion`, render the final stamp immediately with a polite status message and no sound; keep it immediate in reduced-data/low-power contexts too. The companion system board summarizes this motion; the main design workstream owns the prototype.

## Origin, dependencies and spend

- All artwork is original code-built geometry created for Travel Memories; no official stamp image or reference was traced, copied or used as an input.
- **Higgsfield generations: 0. External asset spend: $0.** This stamp workstream consumes none of the project's capped generation budget.
- Fonts used to create outlines: JetBrains Mono (SIL Open Font License 1.1) and GNU FreeSerif (GPL with font embedding exception). No font binary is bundled. Text-source files request JetBrains Mono; outlined boards and masters do not request a font.
- Regenerate with Python 3.10+, `fonttools` and, for PNG/PDF, `cairosvg`. Install JetBrains Mono and GNU FreeFont locally or change `FONTS` to valid local font paths. Then run `python3 generate_stamps.py --render`. `requirements-design.txt` pins the two direct Python dependencies used here.
- This is a design-only deliverable under the Phase 1 approval gate. No application, user-facing production UI, Figma publication or deployment is included.
