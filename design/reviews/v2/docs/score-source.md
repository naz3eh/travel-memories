# Traveller Score — original research proposal

Source proposal supplied by the separate research workstream. V2 clarifications are in the current DESIGN.md.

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

Next-tier progress is always shown ("212 pts to Business — one Rare country gets you there"), which turns the score into a to-do list for the next trip.

### Traveller Classes (12)

One class per user, assigned by rules on data they already have. For each class we compute **strength = the user's value ÷ the class threshold** (on the class's main measure); among classes with strength ≥ 1, the highest wins, ties go to the order below. The runner-up becomes the "with a hint of…" line ("Ink Collector with a hint of Long Hauler"). Fallbacks: _The Fledgling_ under 3 non-home countries, otherwise _The Wanderer_ or _The Globetrotter_. The reveal always says why in one sentence ("Because 31 of your 44 countries have real ink").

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
| 11 | **The Wanderer** | Curious, unhurried, always planning the next one. | Fallback: 3–24 countries | Fox with a rolled map |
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
- **Share cards:** X 16:9 and Stories 9:16; score, tier, class, mascot, top 3 stats, mini globe, `travelmemories.com/@username`, and **"Can you beat me?"**. Never a low percentile on the default card.

### Reveal story (for V2 Figma)
Tap-to-advance, 6 cards, ≤ 30 s, skip always visible: 1) "Your passport has been busy" → 2) countries + continents with globe spin-to-rest → 3) rarest country with rarity label → 4) real stamps / flights / borders highlight (whichever is strongest) → 5) score and tier, split-flap count-up → 6) class reveal: mascot stamp slams in, one-liner, "because…" line, runner-up, then Share / Compare with a friend.
