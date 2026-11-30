# Travel Memories — design approval study

**Phase 1. Not production UI. Do not start Phase 2 until Nazeeh explicitly approves the Figma designs.**

- [Editable Figma file](https://www.figma.com/design/2VSMxmYYVXNahWfiVqX11K?node-id=4-2)
- [Clickable review preview](https://travel-memories-design-review--6m1615p6.preview.devinapps.com/#landing)
- Prototype data is fictional; `travelmemories.example` is a reserved placeholder.

## The idea

**Some journeys leave a mark.** An album of being there, not a dashboard of destinations. The passport is the organizing object; a photo of real ink is the primary collectible. Illustrated stamps are honest substitutes when a journey left no ink, never official records or verification badges.

### How research shaped the design

Phase 0's `RESEARCH.md` identifies the opportunity as preservation of disappearing physical stamps rather than another visited-country counter. Therefore the first meaningful action after selecting countries is **Add a real passport stamp**, real photographs lead the public profile, and memories sit next to the album rather than in a separate analytics product. Country totals use a visible denominator; territories are an explicit alternative, not an inflated hidden count. Flighty is a CSV upload with preview, duplicates and repair—not an API/account-connection promise. Sharing is optional and starts private.

## Moodboard references

| Reference | What we borrow | What we do not copy |
|---|---|---|
| A worn travel notebook and an open passport spread | Forest leather edge, warm paper, a central spine, quiet page numbers | No national emblem, official passport cover or security pattern |
| [Flickr Commons travel ephemera](https://www.flickr.com/commons) and [Smithsonian collections](https://www.si.edu/collections) | Ticket proportions, perforation, luggage labels, personal archive quality | No unlicensed found artwork is embedded |
| [Solari split-flap displays](https://www.solarisdisplays.com/) | Dark mechanical tiles, horizontal seam, short readable flips | No perpetual ticking, airport imitation or noisy dashboard |
| [Natural Earth](https://www.naturalearthdata.com/) | Geographic context, old-atlas restraint, dotted routes | No leaderboard or claim that a map determines borders |
| Real Brazil exit-stamp reference photograph | Ink fade, paper fibres and imperfect impressions | Never synthesize a government mark or imply ownership by the fictional collector |
| Kyoto dusk photograph | Human travel memory and evening atmosphere | Not a generic travel stock-photo collage |

The pattern behind the pages is original wave geometry: a decorative notebook reference, not a replica of official guilloché. Decorative monospaced codes are fictional memory IDs and IATA/date labels, never a valid MRZ.

## Palette

| Token | Hex | Use |
|---|---|---|
| Paper | `#F5F0E4` | Main canvas |
| Page | `#FBF7ED` | Album pages and controls |
| Ink | `#193B33` | Primary text, leather edge, main action |
| Muted | `#65716A` | Supporting copy on paper only |
| Rule | `#D3D2C2` | Non-semantic fine rules |
| Stamp red | `#A4493D` | Editorial accent and focus |
| Visa purple | `#6C587E` | Real-photo provenance label |
| Ink blue | `#345F78` | Illustrated accent |
| Sage | `#DDE4D2` | Luggage tags and selected countries |
| Cabin blue | `#101F2C` | Night-flight canvas and departure board |
| Night rule | `#34515B` | Night separators |
| Brass | `#D1B57A` | Night labels and route glow |

These are local, bound Figma color variables with WEB code syntax. Text always names provenance; color is not its sole signal. Stamp masters retain the supplied stamp-system inks, which are intentionally independent art tokens. In night mode, real/illustrated stamps remain on light paper, never inverted into invented “official” marks.

## Type and layout

| Role | Face | Desktop / mobile | Notes |
|---|---|---|---|
| Hero | Cormorant Garamond Medium | 103/100 · 61/61 | Editorial, not theatrical |
| Screen title | Cormorant Garamond Medium | 62–68/70 · 43–51/47–53 | Wrap intentionally |
| Section title | Cormorant Garamond Medium | 34–48 · 30–34 | Let the ink breathe |
| Body | DM Sans Regular | 16–20/26–31 · 14–16/24–26 | Calm supporting voice |
| Action | DM Sans SemiBold | 15/21 | 48px control height |
| Code / label | IBM Plex Mono Regular | 11–14/16–20 | Short uppercase labels, dates, IATA |

Primary frames: 1440px desktop, 390px mobile. Desktop margin 64px; mobile 22px; spacing base 4px. Editorial spreads use 24px or larger gutters. Controls have a restrained 3px radius; paper corners are slightly softer. Stamp art may rotate −5° to +5° as a whole, not individual lettering. Keep decorative text out of the reading order in production.

The Figma file has native editable text, rectangles, vector art, local color variables, text styles and reusable auto-layout action components with editable Label properties. The unrelated Material/Simple Design System assets discovered in the team library did not match this product's visual direction, so the review uses a small custom system. Photographs alone are raster. Supplied stamp lettering is outlined intentionally; editable text-source SVG masters remain in the kit.

## Components

- **Passport spread:** leather edge, cream sheets, spine, page numbers, real photo and labelled illustrated counterpart. On phones the album becomes one readable page, not a squashed two-page UI.
- **Stamp photo:** explicit REAL STAMP label, country/date/port metadata, link to a memory. The reference photo's historical date stays 2012; fictional visit dates are separate.
- **Illustrated stamp:** original art with `ILLUSTRATED / TM`, six shapes, four inks, varied dates/ports/directions. See `docs/STAMPS.md` for parameters and master geometry.
- **Departure board:** cabin-blue chassis, individual dark number tiles and visible split seams. A short one-shot flip settles on a readable count.
- **Boarding-pass flight card:** notched perforation, route, flight number, date and tear-off stub. Stub movement is an optional hover affordance, never required to access information.
- **Luggage tag:** sage paper and small rotation for contextual editorial copy. It can swing subtly on fine-pointer hover.
- **Country picker:** searchable selected-state cards, explicit UN-member denominator, separate territories toggle, large primary action.
- **Privacy workbench:** crop/rotate, cover sensitive regions, review the safe derivative, then save privately.
- **Sharing panel:** private, unlisted and public concepts; hide dates/items; public-profile preview is explicitly a preview.

## Screen inventory and review paths

Figma page **01 · Screens & field guide** pairs desktop and mobile product frames. **02 · Generated stamps** contains both final vector boards and twelve transparent vector masters. **03 · Components & sources** contains actions, original vector utilities and the two reference photos. Brand, motion and hero remain named frames on page 01 because the Starter plan refused a fourth page.

| Area | Review route | Design purpose |
|---|---|---|
| Landing | `#landing` | Real ink within the first impression; passport-opening camera glide |
| Cinematic hero study | `#hero` | Three-beat storyboard and replayable code-built camera direction |
| Country picker → first stamp | `#countries` → `#first` | Light setup; illustrated gift; prompt real-photo preservation next |
| Public passport | `#profile` | Globe, denominator, ink, memory, album and flight navigation |
| Night flight | `#profile-night` | Cabin blue, bright paper, glowing map and routes; Daylight return |
| Album | `#album` | Open desktop spread, single mobile page, next-page motion |
| Upload / safe copy | `#upload` → `#upload-review` | Explicit personal-data warning and deliberate review |
| Memory | `#memories` | Human story with location, date and photo |
| Flight log / import | `#flights` → `#import` | Boarding-pass records, CSV-only preview and repair |
| Privacy / sharing | `#share` | Private-by-default and separate publishing decision |
| Brand | `#style` | Palette, type and reusable controls |
| Motion | `#motion` | Stamp slam, split-flap and spine-hinged page replay |
| Illustrated atlas | `#stamps`, `#stamp-system` | Final supplied boards, not earlier exports |

The web review screen picker is for navigating design studies, not proposed product navigation. Figma has desktop/mobile starting points, but final hotspot re-wiring after the refined screens was blocked by the Starter MCP quota; treat final native navigation as incomplete. The hosted study is the richer, working navigation/motion demonstration. Some settings/import actions are visual states rather than a working data system. No account, image, CSV or share link is persisted.

## Privacy and accessibility

1. Originals are private by default. Crop to the ink, cover **names, passport numbers, portraits/photo pages and MRZ zones**, then inspect the final derivative. Never ask a user to upload a whole passport page as the default.
2. In production, safe export must be baked pixels, with metadata/GPS stripped, a new object key and no access to the original through public URLs. A CSS blur is not a privacy boundary. This study uses a visibly fictional personal-data strip and does not implement an image-processing backend.
3. Save requires an explicit safe-copy check in the web study. Publishing is a separate decision. Do not assume automatic detection guarantees safety.
4. Maintain readable AA text contrast, visible keyboard focus, real buttons, selected-state semantics and live status. Large editorial labels are not substitutes for meaningful control names.
5. Honor `prefers-reduced-motion`; no audio by default, no forced swipes, no interaction dependent on animation, no motion gating the main call to action.
6. Production acceptance still includes keyboard/screen-reader QA, image export tests, responsive layout and Lighthouse ≥90. This prototype is not evidence those production targets have been met.

## Motion principles and timings

| Motion | Timing | Specification | Reduced motion |
|---|---|---|---|
| Stamp slam | 540ms | Scale 1.8 → .96 → 1.02 → 1; rotate −8° → −4°; ink opacity settles on contact; optional opt-in thunk | Immediate final stamp or brief fade |
| Split-flap | ≤480ms | One brief mechanical flip; seam/chassis remain fixed; final value announced once | Static final number |
| Booklet flip | 650ms | Hinge at page/spine, slight perspective; retain previous/next controls; full curl is a production refinement | Immediate page change |
| Hero arrival | 4s once | Close real-ink crop at 1.12×; camera eases back as the book opens; settle without looping or blocking input | Still composition |
| Globe / routes | 900–1400ms direction | Draw dotted route then settle; production globe rotates to selected country, not perpetual spinning | Static destination and route |
| Ticket / luggage tag | 180–240ms | Stub lifts at perforation; tag swings a few degrees on fine-pointer hover | No transform |

The study uses CSS to demonstrate impact, split-flap, camera glide and a spine hinge. Realistic page curl, destination-driven interactive 3D globe, route drawing and audible thunk remain build-phase work, not delivered production behavior. The hero storyboard records all three beats rather than presenting a still as a generated film.

## Asset exception and approval gate

Higgsfield authentication succeeds, but the still test was rejected with `not_enough_credits`. **Successful generations: zero; spend: $0.** No video request or top-up was made. The current cinematic treatment is code-built with self-hosted photography/SVG; the requested generated hero loop and generated texture suite are **not delivered**. See `ASSETS.md` for exact prompt, checked price, failed request and budget ledger. Ask the owner whether to accept this fallback for design approval or fund the API balance; never silently waive the request.

Approval asks: (1) real-ink-first passport direction, (2) paper/forest and cabin-blue visual system, (3) screen and privacy flow, (4) illustrated stamp system, and (5) accept the code-built hero fallback or keep generated film pending. **No production UI has been built.** Repository/PR handoff waits on the owner's repository-creation approval.
