## V4 — single-pass CPU/product fixes (preview pending)

Country and worldwide percentiles use the complete paginated `list_leaderboard_passports` RPC cohort (public, opted-in, consent v1; no demo rows); each appears independently only with a cohort of at least 100 and a top-half result. If neither qualifies, cards use positive counts, and nonpositive, fractional, or non-finite stats are omitted. The v4 rendering fingerprint, v5 public-card cache key, and manifest render-version check reject stale renders; a stale or missing manifest triggers regeneration. Demo PNGs have no manifest and use the same versioned storage directory. Onboarding can await `ensureStoredCard(username, expectedVersion?)` after its final save; generation errors reject and must be caught so a saved passport remains accessible. Existing account writes already invalidate the stored publication and debounce regeneration.

Share images now render in the owner's browser after saved data changes and persist to Supabase Storage. Both themes use only Feed 1600×900, Square 1600×1600 and Story 1080×1920; public URLs have one-year cache headers. Content revisions include home country and score, while database generation tokens prevent an older render replacing newer metadata. A manifest is published only after all six files exist. Demo PNGs are prebuilt static files; the legacy OG GET cannot render a PNG.

Marketing/cabin pages remain static. Public profile metadata and leaderboard JSON use ten-minute ISR with authenticated mutation invalidation; comparison/passport/detail shells are static and private data still loads in the browser. Theme changes no longer save a server-side profile setting. The production middleware manifest is empty, so no middleware runs on assets or public routes.

The landing passport now scrubs page curls with native scroll, with controls, mobile stamps-first mode and a reduced-motion stack. Default profile globes show country pins and ten recent routes (including lazily resolved manual airport entries). Visible flags use local SVGs; share cards expose percentile text in alt and dialog copy. Transient leaderboard reads get one bounded retry and status/body diagnostics; the failed country was Sudan, but its original response was not retained.

Migrations 0006–0008 are applied. Privacy writes withdraw cached listings in the same server request; other invalidations are deduplicated against the owner's database/card revision. Old query-stat links resolve canonical data rather than trusting supplied stats. Immutable shared PNGs can remain accessible after privacy changes, as can previously downloaded copies; username links follow the current passport. Browser-only prototype sharing remains an explicit review decision because no canonical database record exists.

Local typecheck and production build pass for this fix list. Per Nazeeh: no browser QA, Playwright, Lighthouse, axe, screenshots or recordings for this pass. Automatic non-production deployment stays disabled; only one manual preview is requested, with production untouched and the hosted 825f67f candidate frozen. Function-level CPU queries return 402 (paid Observability Plus required), so no top-function attribution or measured CPU savings are claimed.

## V4 — working preview build (historical)

Round-one QA remediation corrects Feed/Square exports to 1600×900/1600×1600 (Story remains1080×1920), uses theme ink in the Compare header, and restores focus after native Share dismissal. Public rankings now derive scores, home countries and percentiles from anonymous, opted-in public passports; Following uses actual follow records. The paginated public-reader migration is committed but must be applied only to the selected QA backend. Failed leaderboard reads are not cached.

Profiles now keep the painted globe until Explore, defer inactive tabs/studios and avoid speculative header/profile navigation downloads. A fixed-axis, brand-only Fraunces subset preserves the wordmark without loading a full italic alphabet on first paint. Mobile-hidden passport leaves are CSS-hidden before hydration so their lazy scans stay off the initial path. Long names wrap within both the profile heading and cover. Fresh focused Chromium checks passed in both themes, including320px long-name covers and desktop spreads; [recording](https://app.devin.ai/sessions/c727df47a2b74db28fa4469aef67f87a?testRecording=b6a01c77-32e3-435c-b17e-5ff914177139).

579 unit tests, typecheck, optimized build and preserved design/passport checks pass. Local profile Lighthouse is90 Day/91 Night, accessibility100. Vercel SSO protection is off; V4-only empty Supabase overrides prevent new previews from reaching production while the isolated backend decision remains pending. Hosted performance, real-account writes and the separate full QA gate remain outstanding; no production merge/deploy is authorized.

Preproduction polish: leaderboard filters and the current-user row now use paired Day/Night tokens rather than light backgrounds with Night foregrounds. Share serial/footer labels use the theme's readable muted ink. The live globe has no panel/radial fill; desktop headline lines and the handwritten note have dedicated breathing room.

The landing header scrolls normally so it cannot paint over the reveal. The real class first slide is server-rendered at its intrinsic height instead of sitting in a 600px reserve; only its share dialog is deferred. The final Next state is neutral and disabled. Profile stats use lining Fraunces numerals; profile globes retain the shared embossed material but show at most ten recent unique flight routes in lighter, finer ink.

Passport leaves use larger, rotated, unframed ink impressions with small overlaps, not thumbnail cards. Country/date grouping keeps entry/exit pairs on one leaf, and verified ink has a small tick. Warm Day paper and cooler Night paper retain the original scan colours; helper copy remains available to screen readers rather than printed on the UI. The explicit Grid view, date privacy, page controls and hidden-stamp rules remain.

After the refined frames were sent, Nazeeh’s instruction (relayed by Product Engineer) authorizes the preview build. The preview branch now implements the paper-sky landing, three.js painted Natural Earth globe with a crinkle bump map and theme-specific lighting, shared dotted route/pin endpoints, a lightweight static fallback, site-wide paper, local-time day/night with persistent override, softened cards, actual interactive booklet/class showcases and themed PNG shares. Technical/privacy/import detail lives at `/how-it-works`. V1–V3 are preserved. No production deploy or merge is authorized: Nazeeh must approve the working preview first.

Final craft polish: Night background relief is reduced about 40%; the stray Day disc is removed from the study (the app already renders the moon only at Night); atlas land/sea contrast is stronger and LIS/RAK have separate, opaque high-contrast paper labels. Day globe pigment is warmer without losing its embossed surface. Below 480px the Marrakesh postmark is hidden, and the approved mobile Sign up pill remains beside an icon-only theme toggle. Explore globe sits below the profile card rather than behind it.

Browser follow-up: decorative postmarks do not intercept globe controls. The embedded landing class reveal omits the detailed formula panel (the full profile keeps it), and its intrinsic first-slide markup avoids lazy-hydration gaps. All six class slides and sharing remain interactive.

Live-globe colour parity: Day uses the same muted sand/ochre stops and middle teal as the approved poster, illuminated neutrally rather than adding a second yellow cast. Bump relief and directional shading remain; the approved poster and Night material are unchanged.

The upload, class and rotated friend-card surfaces have bounded compositor layers to prevent Chromium scrolling tiles from exposing raw grey texture, without changing the paper, colours or shadows. This was reproduced and checked in Day/Night desktop/mobile runtime A/Bs.

Account handle checks now reuse the lightweight, parity-tested demo JSON instead of constructing airport-backed demo fixtures in the initial client bundle. This removes the airport catalog from landing startup without changing reserved handles or account import behaviour.

Latest hosted evidence, mobile audits and account-testing scope are maintained in [PR #18](https://github.com/naz3eh/travel-memories/pull/18). UI theme choice stays device-local (or follows the viewer's current clock); an account's palette snapshot does not silently become a manual override. No paid assets or services; generation spend remains $0. Production approval remains outstanding.

## V4 — approved mood-frame history

The isolated `design/reviews/v4` review explores a paper-sky hero, original painted Natural Earth atlas, tactile passport showcase and current-live-site before/after in day/night, with desktop/mobile frames. Existing header branding/navigation, real ink and class/score semantics are kept. Teardown, source licences, original texture recipe and tradeoffs are in `DESIGN.md`, `ASSETS.md` and the V4 decisions file. No paid requests; total asset spend remains $0. V1–V3 and production `src/` are untouched.

Nazeeh approved the direction and requested refinements before building. The updated frames add clearly visible non-grid paper relief, three-tone torn clouds, embossed/desaturated globe land and moonlit pin glow, consistent labelled theme pills, frosted apricot/navy profile cards below the landmass, a flat route sheet instead of a second globe, demo-backed stats, a pinned Marrakesh postmark and no handwriting below 400px. The technical material note is removed from the page. Send updated desktop/mobile day/night hero and route-section screenshots first, then proceed to the preview build if they look right. **Production still requires a separate explicit OK.**

The atlas remains a static material/fallback study, not production three.js. Figma stays on free Starter with no existing page edited. Lighthouse ≥90 mobile, a full two-theme AA audit and product/device regression checks belong to the later working preview, not this mood-frame handoff. All generation spend remains $0.

## Phase 2 — MVP engineering

- **Foundation (PR #3, merged):** Next.js 15 App Router, TypeScript, Tailwind CSS v4, multi-modal Postgres/Supabase migration (`journeys` + `journey_legs` with `mode` column, privacy-safe `get_passport_by_username` RPC, private storage buckets with owner RLS, `ink_verified` guard trigger), ISO countries with `rarity_2019_v1`, airport Haversine lookup, Traveller Score/Class engine, Flighty/OpenFlights/myFR24 CSV importers + OpenFlights exporter, pixel-baked stamp redaction/EXIF-stripping pipeline, and 21 passing Vitest unit tests.
- **Core MVP UI (PR #5, merged):** Built the full V3 experience using the approved variable Fraunces italic (`SOFT 100`, `WONK 0`, `opsz 24`) wordmark, tracked 12.5px IBM Plex Mono nav, Manrope 600 coral CTAs, and Night Flight mode across landing (`/`), 30-second onboarding (`/onboarding`), `/@username` passport profile (Three.js globe with reduced-motion fallback, Passport Booklet + Grid, Real Stamp Upload & Pixel-Redaction Privacy Studio, POAP-style Memories + shareable `/@username/memory/:serial`, Flighty/OpenFlights/myFR24 CSV import + OpenFlights export + manual flight entry, 6-slide Traveller Class Reveal, inline privacy settings), `/@you/vs/@friend` comparison, `/classes`, `/leaderboards`, and dynamic `/api/og` card generation.
- **V3 Visual Polish & Vercel Production Fix:** Switched Vercel project framework from `null` to `nextjs` so production deployments serve the Next.js App Router instead of 404; upgraded `/api/og` (Node.js runtime with bundled Fraunces/Manrope/IBM Plex Mono TTFs + faded stamp scatter watermarks + class mascot SVGs + percentile row + 16:9 / 1:1 / 9:16 formats) and `ShareCardModal` to match the approved V3 paper share cards; updated `TravelGlobe.tsx` to match V3's bright day-earth lighting, soft cream Fresnel atmosphere, unclipped camera framing, and front-hemisphere culling for dots and route arcs; removed em dashes from landing hero copy.
- **Decisions logged:** Because no `travel-memories` Supabase project exists yet and the connected Supabase MCP is read-only, the MVP runs with full interactive browser persistence + rich `@demo` / `@maya` seed data and is ready to switch onto live Supabase as soon as `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are configured in Vercel.
- **Mobile first visit:** Shared cards carry only the displayed summary in a standalone link, so X and signed-out visitors can open them while demo passports stay in their creators’ browsers. Onboarding starts blank and goes straight from choosing countries to the skippable Traveller Class reveal.

---

## V3 approved direction — final refinements

Nazeeh approved V3 and selected the journal header: actual variable Fraunces italic 500, SOFT 100 / WONK 0, without a mark or full stop. The header, footer, cards and cover share it; navigation uses tracked 12.5px Plex Mono. Coral buttons use Manrope 600. Mobile has a single-line “Sign up” pill and disclosure menu. Focused local Chrome verification passed on `9fe8fe7`, covering desktop/touch-mobile branding, menu focus and simulated Safari null-focus ordering. [Branding recording](https://app.devin.ai/sessions/4e5bb9040e8746999a6c0db6d3a1c758?testRecording=1b7437e0-d116-4774-9a6c-c6a1de1d2204). Actual Safari, physical devices and native Figma remain untested; editable Auto Layout frames still need access. Phase 2 belongs to its separate build session.

The final pass removes every `tm` badge and illustrated-stamp `/ TM` label, improves route anchoring/atmosphere and percentile emphasis, and unifies passport paper with mixed real/illustrated spreads. Mobile backward turns are fixed in the pinned page-flip build and covered by a Node regression check. Recorded local Chrome verification passed on `5d43869` at 1440px desktop and 390px touch-emulated mobile, including restored cover colours and complete preview/download cards. [V3 recording](https://app.devin.ai/sessions/4e5bb9040e8746999a6c0db6d3a1c758?testRecording=cfd38213-c4d1-4158-978b-ae5a72dffd43). Physical devices, device performance, native Figma and accessibility certification are not claimed.

---

# Progress

## Profile and leaderboard feedback slice — based on 91cda9b

- Stamp uploads start blank except for the owner's latest known visited country; profile Add countries and account-menu Edit passport both link to `/onboarding?edit=1`, with the country editor and edit-mode redirect owned by integration.
- The shared `SearchableCombobox` is not present on this base; `StampUploadStudio` uses the agreed `@/components/SearchableCombobox` import and must not grow a local duplicate.
- Zero-value passport stats and reveal slides are omitted; stamps and memories have owner actions in their empty states. Requested labels/help/formula/settings UI were removed without changing privacy enforcement or stored account data.
- Compare search lists public usernames only. Comparison reads use anonymous Supabase access and return only profile display fields, score summary, and visible visited-country codes; private/unlisted profiles, hidden rows, image paths, photos, and originals are not returned. The public comparison endpoint performs no writes.
- Flights, onboarding implementation, the preview/build/typecheck, and QA remain with their assigned owners. No deployment or production data changes were made in this slice.

## Current — V3 core approved, final handoff pending

Nazeeh requested V3 while preserving V1/V2. The separate `design/reviews/v3` study replaces fixed text positions with responsive document flow, explores three font pairings/five taglines, returns memories/stamps to the hero, uses the full Sunset palette, adds an original NASA-textured three.js earth with static/low-end/reduced-motion paths, and updates all three social-card formats. Passport exploration includes a generic colour-selectable cover, a real page curl, mobile single pages, a filterable grid and the UX recommendation. Classes/rules/formula are preserved; mascots, demo rarity, leaderboards and comparison are revised.

Native Auto Layout Figma frames are **not delivered yet**: Starter MCP quota was exhausted, and the browser file URL returned CloudFront 403. The lead is resolving access and will confirm before any Figma editing. SVG exports are not being substituted for the requested native deliverable. V3 and the final header are approved; Phase 2 is in its separate build session.

The V1/V2 package below is historical and remains preserved. V3 assets/copy decisions and known verification gaps are documented under `design/reviews/v3/docs`.

The [V3 hosted review](https://travel-memories-v3-review--f862l8ei.preview.devinapps.com) is live behind org sign-in; keep this managing session unarchived. Static checks pass for V1/V2 and V3, including the 12-class demo distribution, SVG/font integrity and all three PNG dimensions. The font board was revised after lead feedback: editorial Fraunces, typewriter Special Elite and playful-modern Bricolage Grotesque are deliberately distinct. The fresh recorded V3 interaction pass is complete.

## Phase 0 — research

Competitor/demand research, flight-import options, domain findings and the recommended real-stamp-first MVP are in RESEARCH.md. Traveller Score/Class research is integrated as section 7.

## Phase 1 — design approval gate

V1 is preserved unchanged under `design/reviews/v1` and in its existing Figma/hosted review. V2 is a separate static study under `design/reviews/v2`: Sunset boarding-pass palette, original travel icons and twelve mascot studies, editorial landing/profile/day/night, motion sequence, six-slide class reveal, exact-aspect share cards, comparison, leaderboards and legacy passport flows.

Nazeeh selected **hosted prototype + SVG frames**, with no Figma upgrade. Leave Figma untouched. Review V2 at https://travel-memories-v2-review--berl10rt.preview.devinapps.com; org sign-in is required. The App is session-backed, not a permanent public launch.

V1-vs-V2 landing/profile captures, SVG frames, final share-card PNGs and the supplied stamp kit are included. X-card spacing/safe-area and stats separation were revised after lead review; the approved Story card was preserved. The derived demo is 1,168 points / Business / The Ink Collector; the Wanderer fallback closes the 25+ countries/fewer-than-four-continents gap.

Validation: dependency install/build, JS/Python syntax, asset/action resolution, unique scene IDs, SVG XML parsing, card dimensions and score-fixture arithmetic. Visual captures reviewed locally. Recorded local Chrome interaction checks passed after fixing the leaderboard period selector: reveal/keyboard navigation, both PNG downloads, mobile comparison, scope/year filters, Night flight and the demo private-save guard. A reduced-motion spot check also passed. Physical touch swipe remains untested. Hosted review deploys successfully; this VM's browser reaches the org sign-in gate, not an authenticated external review session.

## Outstanding

- Native editable Figma Auto Layout frames remain outstanding. Phase 2 belongs to a separate build session.
- Generated hero film/textures remain undelivered (Higgsfield API returned insufficient credits; spend $0). Code/SVG/photo motion fallback is in the review.
- Native Figma import is not part of the selected V2 handoff; SVG import fidelity/components/hotspots are not claimed.
- Phase 2 must include score, class, share-card export, compare and opt-in leaderboards alongside the original MVP. Phase 4 leads with “What kind of traveller are you?” and includes both social formats and comparison/challenge assets.

No backend, production app, paid top-up, domain purchase or public social post has been made.

[Chaptered interaction recording](https://app.devin.ai/sessions/4e5bb9040e8746999a6c0db6d3a1c758?testRecording=638e2c7a-2393-484b-b348-c00e2725b987). Devin Review skipped the full source/asset diff for size; the owner explicitly accepted that limitation for this design-only PR. The design CI passes. Mobile Skip goes straight to sharing without the final-slide Compare CTA; this is a nonblocking UX suggestion for design review.
