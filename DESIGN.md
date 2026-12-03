# Travel Memories — design approval studies

## V4 refresh

**Working-preview implementation:** the approved composition is now implemented on the preview branch with a real painted three.js globe, static reduced-motion fallback, local-time theme, site-wide crumple, functional booklet/class showcases, restrained card treatments and day/night share exports. Product Engineer requested the build after sending the revised screenshots. Production is still separately gated on Nazeeh’s preview approval; the mood-frame notes below describe the preceding isolated design stage.

**Direction approved, 1 December 2026:** Nazeeh approved V4’s pastel sky, painted globe, night theme and shorter copy, with craft refinements before building. The separate [V4 mood review](design/reviews/v4/README.md) now has visible grid-free crinkle, three-tone torn clouds, embossed day/moonlit night globe, matching icon-and-label controls, a lower-left theme-matched profile card, and a flat route sheet instead of a repeated globe. Stats match Sam’s seeded demo (26 countries, 18 countries stamped, 5 continents); the postmark is Marrakesh, a visible pin. The handwritten note is hidden below 400px. Send the revised desktop/mobile day/night frames before proceeding to the preview build; production still requires Nazeeh’s later explicit OK. No production code or V1–V3 review page is changed. Free Starter Figma limits remain: do not alter the existing Figma file or request an upgrade.

### Golden Hour visual teardown

Primary references: [App Store screenshots — Golden Hour: Catch the Light, Luke Cassady-Dorion](https://apps.apple.com/us/app/golden-hour-catch-the-light/id6840033536), retrieved through Apple’s lookup/search API, and [the supplied launch post](https://x.com/spaceagente/status/2127566785679601993), read through X’s public syndication endpoint. The first three App Store screenshots were inspected directly. Their assets are research references only and are not copied into this repository or review.

| Element | Observed in the reference | Travel Memories interpretation |
|---|---|---|
| Palette | Blue-teal sky through dusty lavender and apricot; deep blue type | Airy paper sky, existing cream/apricot/coral/navy roots; teal confined to atlas ocean |
| Texture | Irregular paper creases visible across sky and globe | Original seamless 1024px relief tile, about 39KB, visible in day/night without a grid; no full-screen photo |
| Type | Compact, confident serif statements above product screenshots | Keep Fraunces + Plex Mono + Manrope; one headline and one support sentence per section |
| Layering | Soft cut-paper horizons and clouds; globe depth; translucent round sheets | New original cloud/hill geometry, a paper atlas, frosted keepsake tag and a tactile open passport |
| Product staging | A single large product moment, rather than a grid of explanations | Passport spread as hero feature, actual approved ink/photo assets, no invented app-device chrome |
| Motion | The launch post describes a sunset atmosphere; screenshots cannot establish animation timing | Proposed 24–36s float/drift and restrained scroll parallax; no spring/bounce, disabled for reduced motion |

The emotional transfer is **warm, handmade, calm, travel**. No Golden Hour illustration, layout, globe bitmap, cloud shape, headline or screen is reproduced. The journal composition, material generator and atlas projection are original. Keep the approved wordmark and four navigation labels; keep the compact mobile signup/menu. The night crescent has its own empty sky area so it never sits over annotation or headline text.

### Mood-frame scope and build acceptance

Day is local 07:00–18:59, night 19:00–06:59, with a persisted manual toggle. The globe in this round is a **static SVG material/fallback study**, not the requested production three.js normal-mapped implementation. Three sample dotted routes share their exact projected start/end coordinates with Lisbon, Marrakesh, Istanbul and Mumbai dots. Globe material/route reproducibility is in `build.mjs`; source/licence in `ASSETS.md`.

After approval: hero → three.js atlas → backgrounds/local-time theme → soft cards → shorter landing copy plus FAQ/how-it-works → passport/upload/class/compare showcases → share cards/mascot texture. Preserve passport flip/grid and all class/score rules. Before any production OK, verify both themes and desktop/mobile before/after, all text-over-gradient combinations to WCAG AA, Lighthouse mobile ≥90, bounded texture sizes, endpoint culling, static fallback and reduced-motion behavior. These mood frames make **no production Lighthouse or accessibility-certification claim**. See [V4 decisions](design/reviews/v4/docs/DECISIONS.md).

## Previous: V3 revisions

Nazeeh approved V3 and selected Fraunces italic 500 with SOFT 100 / WONK 0, no mark or trailing full stop, and tracked IBM Plex Mono navigation. The [V3 design specification](design/reviews/v3/docs/DESIGN.md) records the exact type tokens, three explored pairings, five hero taglines, the memories-first landing, original NASA-textured earth, updated cards, class rarity treatments and passport recommendation. V1/V2 source and previews remain unchanged. Native editable Auto Layout frames still need restored Figma access; an SVG fallback does not satisfy that request. Phase 2 is a separate build session.

## Archived: V2 design approval study

**Phase 1 only. Explicit approval is required again before Phase 2. No production UI/backend has been built.**

V1 is preserved in its original Figma file and separate hosted study. V2 is a separate local review. **No Figma page has yet been renamed or duplicated**: `whoami` works, but `use_figma` rejects the Starter MCP quota before execution. The lead is waiting on the owner's choice of upgrade or hosted/SVG fallback and instructed this session not to touch Figma meanwhile. SVG exports are not proof of native import, components or prototype links.

## Direction

**What kind of traveller are you?** Real ink is the thing worth collecting; the score and class are the reason to show a friend. V2 replaces green archive styling with warm paper, navy editorial type, sky globes and coral accents. Fewer boxes, more whitespace, one idea per section. A smiling luggage tag and original mascots make it cute without confetti or a loud rainbow.

Keep real photographs, honest real/illustrated labels, private originals, visible counting rules, boarding-pass flight records and CSV preview. V1's full specification is archived in `docs/DESIGN-V1.md`. Existing secondary flows are recoloured studies; the deeper editorial redesign focuses on landing/profile and the requested sharing features.

## Palette exploration

Review: `#palettes`.

| Direction | Palette | Decision |
|---|---|---|
| **Sunset boarding pass** | Cream `#FCF8F2`, apricot `#F3C9AD`, coral `#CD624D`, sky `#DCEAF2`, navy `#202D48` | **Selected.** Warm paper makes real ink tactile; sky lightens the globe; small coral accents add delight. Navy is crisp and premium. |
| Airmail | Off-white `#FAF8F3`, red `#C74D48`, blue `#3F6F9B`, kraft `#B69F81`, navy `#273B50` | Travel-native runner-up, but stripes add graphic noise. Better as one small ephemera detail. |
| Golden-hour sky | Pink `#F8EBEA`, lavender `#E6DDF2`, blue `#DCEAF6`, violet `#6E6B87`, charcoal `#303440` | Dreamy for a reveal; an all-gradient UI weakens real-ink contrast. Keep a quiet blush stage instead. |

The interface stays neutral plus coral/sky. Collectible stamp inks can remain varied. Night flight is cabin navy, not green.

## Type, shape and original assets

Cormorant Garamond display (roughly 68–103px desktop / 39–60px mobile), DM Sans body/UI (15–21px) and IBM Plex Mono for short dates/codes/metadata (11–16px). Source frames are 1440px desktop and 390px mobile, with 64–80px / 22px margins. Generous gutters, mostly unboxed content, soft 24–40px stages and pill actions. Photograph cards get quiet paper shadows, not heavy borders.

`#icons` shows nine **original** 24px icons: plane, train, ferry, passport, stamp, globe, suitcase, camera and compass. One 1.5px round-capped line family; no outside icon licence or font dependency. `#classes` shows twelve original vector mascot studies matching the research: albatross, blushing stamp, goat, globe-shell tortoise, backpack frog, sleepy owl, sunglasses plane, weekend tote, camera, balloon, fox and suitcase chick. These are initial character directions, not commissioned final illustrations. No official seal, coat of arms or government security mark is replicated.

## Motion — V2

### Flighty observation

[flighty.com](https://flighty.com) was observed live at 1440×1000 on 30 November 2026 at arrival and after scrolling 1,050px. One large phone remains the anchor; alerts soften into the periphery. The stage changes from light to dark without losing the object. Quiet compressed navigation and a stage rail structure the story. Whitespace makes small movement noticeable.

Browser animation samples included 360ms transitions with 0/100/200ms stagger and 460ms transitions. The runtime's linear outer timing does **not** prove every visual easing curve is linear. The timing/easing below is our proposal, not a claim about Flighty's internals. No Flighty layout, phone/hand asset, yellow navigation, copy or screenshot appears in the product/exported artboards.

| Principle | V2 application | Reduced motion |
|---|---|---|
| One anchor, then rest | Globe settles 24px over 1.1s; no endless spin/camera loop. | Final still. |
| Small reveals, real pauses | Content rises 22px in 500ms, `cubic-bezier(.2,.8,.2,1)`. | Content visible without transforms. |
| Motion explains data | Dotted flight routes reveal; split-flap settles once in about 420ms. | Static route and final count. |
| Tiny personality | Stamp arrives 16px with one restrained 3° wobble, about 520ms; tag swings on fine-pointer hover. | No wobble/swing. |
| Reader controls pace | Tiny plane follows scroll on fine pointers; no scroll hijacking, snapping or forced wait. | Plane hidden, route readable. |
| Reveal, don't trap | Six manual slides; swipe, buttons and arrow keys; skip always visible; no autoplay. | No transition dependency. |

Annotated sequence: `#landing-state-0` hero → `#landing-state-1` routes/count → `#landing-state-2` real ink → `#landing-state-3` class invitation. The hosted landing demonstrates lightweight motion; full destination-driven 3D globe rotation and realistic page curl remain production work, not delivered systems.

## Review inventory

| Area | Routes |
|---|---|
| Landing / profile / night, desktop and mobile | `#landing`, `#profile`, `#profile-night` |
| Palette, icon family, 12 mascots | `#palettes`, `#icons`, `#classes` |
| Manual six-slide reveal and new-user state | `#reveal-1` through `#reveal-6`, `#score-empty` |
| Score and share choice | `#score`, `#share-result` |
| Exact X / Stories artboards | `#card-x` (1600×900), `#card-story` (1080×1920) |
| Comparison / leaderboard | `#compare`, `#leaderboard` |
| Recoloured passport context | `#countries`, `#first`, `#album`, `#upload`, `#upload-review`, `#memories`, `#flights`, `#import`, `#privacy` |

The design-review bar is not product navigation. No account, upload, import, score, public link or leaderboard is persisted. The requested `travelmemories.com/@sam` is card copy, not a claim the domain was purchased or deployed.

## Demo data and trust

The sample is derived: 26 countries including home, 25 non-home at average rarity .35, five continents, 18 stamped countries (six reviewed), 192,400km across 42 lifetime flights, seven unique borders and 12 memories. Score = 610 + 125 + 252 + 101.452 + 56 + 24 = **1,168**, rounded once. **Business**, 332 to First; **The Ink Collector**, because 18/26 countries have ink; runner-up The Globetrotter. Twelve flights in the last year avoids falsely assigning The Window Seat.

Maya is a second fictional fixture: 31 countries, six continents, eight stamped countries, 400,000km/48 flights, score 1,240, Business, The Long Hauler. Comparison shows shared countries, only-you/only-friend places, five head-to-head rows and a two-colour map direction. The top-4%-in-India example is labelled an **illustrative cohort of 2,500**. No real percentile is claimed. The new-user/small-cohort state leads with personality instead.

Private originals stay private. Crop/redact names, numbers, portraits/photo pages and MRZ, then deliberately review a safe derivative. In production redaction must be baked into pixels with metadata stripped; CSS blur is not a privacy boundary. “Ink-verified” describes a reviewed stamp photo under a future policy, not government verification or proof of identity. Comparison/leaderboards are public opt-in. Rarity means visitation frequency, not a destination's value or safety.

## Scope changes

**Phase 2 MVP:** score, tier and class; six-slide reveal; X 16:9 and Stories 9:16 exports; `/@you/vs/@friend`; Following/home-country/global boards with year/all-time views. Store home country, visited/transit status, land-border pairs and versioned rarity values. After approval, implement parser/score/export/privacy tests. This static study is not that implementation.

**Phase 4 launch kit:** lead with **“What kind of traveller are you?”** Include the twelve-mascot grid, founder card, friend challenge, comparison card and product link. Later publish an aggregate State of travel only with a real privacy-safe cohort. No public post under Nazeeh's name without final-copy approval. Phase 3 yearly Wrapped is the yearly freeze/rerun of this reveal.

## Approval gates still open

1. Approve V2 palette, hierarchy, mascots and sharing direction.
2. Approve/calibrate the proposed score, class rules and trust policy below.
3. Resolve the Figma write quota. V1 is untouched; native V2 duplication/import is not yet delivered. SVG fallback lacks native components/variables/prototype links and needs an import audit.
4. Higgsfield film/textures remain unavailable: **0** successful generations, **$0** spend, **$8** cap unchanged. No top-up or paid alternative. Accept code/SVG fallback or leave film pending.
5. Repository approval is pending; no remote push or PR exists. Final UI-driven end-to-end testing has not been run.

**Wait for explicit approval before production.**


## Traveller Score


_V2 share hook. Evidence in `RESEARCH.md` §7. Every user gets a **score**, a **tier** and a **class**, revealed in a Wrapped-style story and built to be shared and compared._

### The formula (one line)

**Score = Countries + Continents + Ink + Flights + Borders + Memories**

Each part is published on the user's own "How your score works" sheet, with their numbers filled in.

| Part | Points | Why it is hard to game |
|---|---|---|
| **Countries** | Each visited country (not home): **10 + 40 × rarity** → 10 to 50 pts. Home country: flat 10. | One entry per country, ever. Transit/airport-only doesn't count (MTP rule). |
| **Continents** | **25** per continent; Antarctica **50**. | Bounded at 200. |
| **Ink** (real stamps) | For each country with ≥1 real stamp photo: **+50%** of that country's points; **+75%** once a stamp is ink-verified. | Once per country, not per photo, so uploading 40 stamps from one trip earns nothing extra. |
| **Flights** | **40 × log₂(1 + km ÷ 40,075)** (40,075 km = one lap of the Earth). 1 lap = 40, 3 laps = 80, 7 laps = 120, 15 laps = 160. | Logarithmic, so mileage runs barely move the score; only imported or airport-pair flights count, de-duplicated. |
| **Borders** | **8** per unique land border crossed (France↔Spain counts once, either direction). | Unique pairs only; there are only a few hundred land borders. |
| **Memories** | **2** per memory, max one per country per day, capped at **100**. | Hard cap: memories are free to create, so they add charm, not rank. |

**Rarity** (0 to 1) per country = `(log₁₀ 217.9M − log₁₀ arrivals) ÷ (log₁₀ 217.9M − log₁₀ 3,600)`, clamped. It uses World Bank ST.INT.ARVL 2019 international arrivals (the last complete pre-pandemic year), frozen as `rarity_2019_v1`. Anchors: France (217.9M) = 0, Tuvalu (≈3,600) = 1. Missing data = 0.5 (neutral, never 0). A country with ~30M arrivals scores ≈0.18 (17 pts); one with ~300k ≈0.60 (34 pts). The table is versioned and only changes at the yearly Wrapped, so scores never shift under people mid-year.

Display rarity as a loot-style label on every country chip and stamp: **Common** (< 0.33) · **Uncommon** (0.33–0.59) · **Rare** (0.60–0.84) · **Legendary** (≥ 0.85).

**Worked examples**

| Traveller | Inputs | Score | Tier |
|---|---|---|---|
| First trip | Home + 2 common countries, 1 continent beyond home, 1 stamp, 12k km | 10 + 36 + 50 + 9 + 15 + 4 ≈ **125** | Economy |
| Typical friend | Home + 6 mostly common countries, 2 continents, 2 stamps, 60k km, 12 memories | 10 + 108 + 50 + 18 + 53 + 24 ≈ **263** | Premium Economy |
| Keen collector | 60 countries (avg rarity 0.4), 6 continents, 40 stamped, 600k km, 20 borders, 50+ memories | 1,560 + 150 + 520 + 160 + 160 + 100 ≈ **2,650** | First |
| Country counter | 150 countries (avg 0.5), 7 continents, 100 stamped | ≈ **7,000** | Private Jet |

### Tiers (cabin classes)

| Tier | Score | Card treatment |
|---|---|---|
| **Economy** | 0–149 | Cream ticket, single stripe |
| **Premium Economy** | 150–499 | Two stripes |
| **Business** | 500–1,499 | Foil edge |
| **First** | 1,500–3,999 | Embossed seal (original art, never an official mark) |
| **Private Jet** | 4,000+ | Dark night-flight card with brass type |
| _Orbit_ (secret) | 8,000+ and all 7 continents | Easter egg: the tiny plane becomes a satellite |

Next-tier progress is always shown ("332 pts to First — plenty of world left"), which turns the score into a to-do list for the next trip.

### Traveller Classes (12)

One class per user, assigned by rules on data they already have. V2 closes the original fallback gap: 25+ countries across fewer than four continents still receive The Wanderer when no specialist qualifies. For each class we compute **strength = the user's value ÷ the class threshold** (on the class's main measure); among classes with strength ≥ 1, the highest wins, ties go to the order below. The runner-up becomes the "with a hint of…" line ("Ink Collector with a hint of Long Hauler"). Fallbacks: _The Fledgling_ under 3 non-home countries, otherwise _The Wanderer_ or _The Globetrotter_. The reveal always says why in one sentence ("Because 31 of your 44 countries have real ink").

| # | Class | One-liner | Rule (main measure first) | Mascot / icon idea |
|---|---|---|---|---|
| 1 | **The Centurion** | Triple digits. The club notices you. | ≥ 100 countries (nod to TCC's 100) | Albatross wearing a tiny laurel wreath |
| 2 | **The Ink Collector** | Your passport is a gallery. | ≥ 10 countries with real stamps **and** ≥ 40% of visited countries stamped | Smiling rubber stamp with ink-pad blush |
| 3 | **The Off-Map Explorer** | You go where the guidebooks run out. | Avg rarity of non-home countries ≥ 0.55, with ≥ 6 countries | Mountain goat with a compass on a string |
| 4 | **The Full Set** | Every continent, ticked. | ≥ 6 continents (Antarctica optional) | Tortoise whose shell is a little globe |
| 5 | **The Border Hopper** | Who needs airports? | ≥ 8 unique land borders **and** borders ≥ flights in the last 3 years | Frog with a backpack mid-leap over a dotted line |
| 6 | **The Long Hauler** | Ten hours? That's a nap. | ≥ 5 flights, average flight ≥ 5,000 km | Sleepy owl with neck pillow and eye mask |
| 7 | **The Window Seat** | Your second home is 35,000 ft. | ≥ 40 flights in the last 12 months (or ≥ 5 Earth laps lifetime with flights ≥ 3 × countries) | Paper plane in sunglasses |
| 8 | **The Weekend Escapist** | Friday flight, Monday desk. | ≥ 8 short-haul (< 1,500 km) round trips in the last 12 months | Tote bag with a sun hat and a 48h tag |
| 9 | **The Memory Keeper** | You don't just go. You remember. | ≥ 20 memories **and** memories ≥ 3 × countries | Polaroid camera with big eyes |
| 10 | **The Globetrotter** | Passport always within reach. | Fallback: ≥ 25 countries and ≥ 4 continents | Hot-air balloon with a striped envelope |
| 11 | **The Wanderer** | Curious, unhurried, always planning the next one. | Fallback: ≥ 3 non-home countries when no specialist or Globetrotter rule qualifies | Fox with a rolled map |
| 12 | **The Fledgling** | First stamps. Big plans. | Fallback: < 3 non-home countries | Chick peeking out of a half-zipped suitcase (the smiling luggage tag's friend) |

These replace the brief's examples: Frequent Flyer → _Window Seat_, Digital Nomad → not measurable without stay length (Phase 3, once journeys have durations), Weekend Warrior → _Weekend Escapist_, Backpacker → _Border Hopper_, Globetrotter kept, Homebody-in-Training → _Fledgling_ (friendlier). Classes are recomputed live; the **yearly reveal** freezes the year's class for Wrapped.

### Hard-to-game rules
1. Countries are self-reported (like been/Visited), so the score is a fun self-portrait first. **Ink-verified** is the trust layer: a stamp is verified after a sampled human/automated review (NomadMania model), shown as a small seal.
2. **Leaderboard crowns need ink.** The global top 100, each home-country top 10, and anyone claiming 150+ countries must have ≥ 50% of countries ink-verified or backed by imported flights; otherwise they are listed as "self-reported" without a rank badge.
3. Rate limits: after onboarding week, adding more than 10 countries in a day queues them as "pending" for the score (they still show on the map).
4. Logarithmic flights, capped memories, once-per-country ink and unique borders mean no single cheap action can farm points.
5. Home country is set at signup and can change once a year (prevents cohort shopping for a better percentile).

### Comparison hooks
- **Percentile:** "You're in the **top 4%** of travellers from **India**." Cohort = home country if ≥ 200 public scored users, else region, else global. Show only when flattering (top 50% or better); otherwise the card leads with class and best stat ("Your rarest country: Bhutan — Rare").
- **Friend vs friend card** (`/@you/vs/@friend`): shared countries count and mini globe with both colours, "only you" and "only them" lists, then five head-to-head rows (score, countries, rarest country, real stamps, km flown) with a tick per row winner, and the class pair ("Ink Collector vs Long Hauler"). Footer CTA: "Can you beat us both?"
- **Leaderboards:** Following (default tab), Home country, Global; filters for All-time and This year. Rows are boarding-pass strips with mascot, class, tier and score; your row is pinned.
- **Share cards:** X 16:9 and Stories 9:16; score, tier, class, mascot, top 3 stats, mini globe, `passport.naz3eh.com/@username`, and **"Can you beat me?"**. Never a low percentile on the default card.

### Reveal story (for V2 Figma)
Tap-to-advance, 6 cards, ≤ 30 s, skip always visible: 1) "Your passport has been busy" → 2) countries + continents with globe spin-to-rest → 3) rarest country with rarity label → 4) real stamps / flights / borders highlight (whichever is strongest) → 5) score and tier, split-flap count-up → 6) class reveal: mascot stamp slams in, one-liner, "because…" line, runner-up, then Share / Compare with a friend.


## Confirmed review format
Nazeeh chose the hosted prototype plus SVG frame package on 30 November 2026. No Figma upgrade is planned; leave the existing Figma file untouched. V2 design approval is still pending. No production UI is authorised.
