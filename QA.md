# V4 preview QA

Release gate: **do not share the preview or ship** until the same public, unprotected, dummy-data deployment has passed every automated and visual check with zero Blockers and zero Majors. Treat skip, tooling error, unreviewed surface and lack of evidence as **not passed**. Escalate any issue still failing in its third consecutive round or requiring a design decision.

**Approved live QA policy:** Run hosted rounds against Supabase project `lwqqrwnwycnxuulkhqwu`. Create only clearly labeled synthetic QA accounts, passport rows and redacted sample files. Do not use or modify real user data. After each round (including an aborted round), delete the QA auth users, their app rows and their physical storage objects; record the dry-run, deletion and verification under **Cleanup** in that round.

## Run a round

Use Node 22.19+ or 24+, install the locked dependencies with `npm ci`, install the Playwright engines with `npx playwright install --with-deps chromium webkit`, and provide Tesseract OCR with English data on PATH (used to check text in the actual downloaded PNG).

1. Deploy the pinned app commit to the public Vercel preview configured for the approved live project. Verify `/` and `/@demo` return HTTP 200 with no Vercel login, cookies or query bypass. Verify the demo profiles are seeded. Record the immutable deployment and app commit below.
2. Set `BASE_URL` and `QA_LIVE_WRITE_ORIGIN` to the exact verified deployment origin, `QA_SUPABASE_PROJECT_REF=lwqqrwnwycnxuulkhqwu`, `QA_ROUND` to a fresh round ID (1–10 lowercase letters/digits), and `QA_EMAIL_DOMAIN` to an approved QA-controlled mail domain. Confirm the signup flow works for those addresses without contacting real users, and that cleanup access is ready before creating accounts. The core, reduced-motion and per-country write tests skip without these variables; that is not a pass. Before signup, the suite records each label under `qa-results/accounts/<round>/` and its password separately under `qa-results/account-passwords/<round>/` in a file readable only by the current OS user. Keep both across interruptions until cleanup is verified. Do not upload the password directory as evidence or commit it. `QA_VERCEL_SHARE_URL` is only for preliminary diagnostics on a protected deployment: supply it privately, never record the URL or its token here.
3. Run `npm run qa`, then `npm run qa:lighthouse` alone (do not compete with other browsers for CPU), then `npm run qa:summary`. Playwright covers 320/390/768/1440 × day/night × Chromium/WebKit. Lighthouse runs mobile emulation at the same four widths and both themes in Chromium, its only supported engine. The default passport booklet is embedded on `/@demo`; its Lighthouse navigation score is the score for that same page, not a separate route. Keep the raw `qa-results/` directory per round; Playwright replaces its test results on the next run.
4. Review and log the visual results **after** automated testing. Read `qa-results/tests/` full-page screenshots and the actual downloaded share PNGs. The approved in-repo V4 reference is `design/reviews/v4/`, with Day/Night examples at `assets/after-day.webp` and `assets/after-night.webp` inside it. Its reference scope is landing hero, passport feature and atlas; check the rest against the brief and the approved component typography/palette, not against nonexistent reference frames. Inspect the exact display widths, scroll-sticky behavior, live globe and route endpoints, open passport pages, both auth modes and both upload states. OCR verifies expected words, not absence of clipping. For WCAG AA, review axe's incomplete targets and sample the actual rendered foreground/background in gradients, overlays, artwork and PNG micro-labels; include pills, highlighted leaderboard rows and disabled states in the visual review (purely inactive controls are exempt under WCAG). Check paper texture/continuity, all visible text and edges, no visible helper copy, consistent components/fonts, no blotchy night relief, and Day land distinguishable from the ocean.
5. For every failure log the page, width, theme, engine, screenshot path and severity. Group identical failures across cells and retain the detailed per-cell report. Once the gate passes, report the preview link, rounds and fixes, Lighthouse scores, serious/critical axe count, country pass total, browsers, retained Minors and any decision needed; do not send unsolicited screenshots or recordings.
6. Stop all tests and close any remaining QA sessions. With the same round ID, mail domain and project ref, run `npm run qa:cleanup -- --dry-run` first and review the exact recorded emails, app-row counts and object names. The command needs `psql` (Ubuntu package `postgresql-client`), `SUPABASE_DB_PASSWORD` supplied privately for the live session pooler, and the Supabase CA from Database Settings at `SUPABASE_DB_CA_FILE` for TLS hostname and certificate verification. Only exact manifest labels qualify: `qa+<round>-<nonce>@<domain>`, with the first 24 characters of `qa_<round>_<nonce>` as the handle and the full `QA TEST qa_<round>_<nonce>` as the display name if a profile exists. Use `--require-profile` on both dry-run and apply when recovery approval requires an exact existing profile. Do not manually add accounts to the manifest or use a broad QA-prefix delete. Run `npm run qa:cleanup -- --apply` after reviewing the inventory. With `SUPABASE_URL` and `SUPABASE_ANON_KEY` for the approved project, it signs in as each QA owner with files and removes only their inventoried objects through the Storage API; no service-role key is needed. If the owner cannot sign in or files remain, do not close the round. Auth deletion via the pooler cascades through app rows only after object removal; never delete from `storage.objects` directly. Successful cleanup removes the local QA passwords and retains the manifest for a repeat dry-run. Log zero matching users and no remaining QA objects under **Cleanup** before closing the round.

The home-country test publishes each synthetic passport and then explicitly opts it into public leaderboards through Passport privacy settings before checking its country ranking and share percentile. A separate test checks that public visibility alone does not enroll a passport and that revoking consent removes it. Ranking and share checks allow for cache propagation; allow extra time for the full country matrix.

A missing or empty manifest is an error, not evidence of an empty live round. Restore the original round manifest before attempting cleanup; if no write tests started, record that fact instead.

## Round 1 preliminary diagnostics — b5154c1 (superseded)

**Gate: Blocked.** Tested the immutable Vercel deployment `travel-memories-982v998qb-nazeeh21s-projects.vercel.app` using an authorized share link for read-only diagnostics. The signed-out URL returned HTTP 302 to `vercel.com/sso-api`; the share URL initially returned the app (200) with Sam/Maya demo data, then began redirecting fresh contexts and some page assets to Vercel SSO. Stopped the hosted run; Chromium and WebKit were both reached, but neither the completed matrix, full visual pass nor hosted Lighthouse can be claimed. No isolated authentication backend was confirmed; no account, passport, stamp or production writes were made.

**Cleanup:** Not applicable; no QA auth users, app rows or storage objects were created.

| Severity | Where | Finding and next action | Evidence |
| --- | --- | --- | --- |
| Blocker | All pages, widths, themes and browsers | Unauthenticated visitors are redirected to Vercel SSO. Have the deployment owner provide an unprotected preview with dummy data and disposable auth/storage; avoid changing protection on the existing project as a whole. | [Signed-out Vercel SSO](qa-evidence/round-1/vercel-sso.png) (Chromium 768). |
| Blocker | Sign-up → onboarding → upload → sign-in; all cells | Full account flow, onboarding/upload visual evidence, reduced-motion stamp slam and home-country round-trip were not run without a confirmed isolated backend. Prepare the disposable test account domain and storage, then rerun. | No screenshot for skipped account writes. |
| Major | Share Feed and Square; observed Chromium 320 Day and Night | Feed downloads as **1200×630** instead of **1600×900**; Square as **1080×1080** instead of **1600×1600**. Set the required dimensions in `CARD_DIMENSIONS` and resize the template/layout and metadata accordingly, then verify all three actual outputs. | [Decoded PNG examples](qa-evidence/round-1/share-dimensions-chromium-320-day.jpg). |
| Major | Compare; Night, observed Chromium 320 and 390 | The table header uses a fixed cream fill and inherits light Night text, making all three labels barely readable. Use a theme-aware surface/ink pair and verify AA. | [Night compare, Chromium 320](qa-evidence/round-1/compare-night-320.png). |
| Major | Share dialog, Chromium and WebKit (local 320 Day and 390 Night; also observed during hosted Chromium diagnostics) | Escape closes the dialog but does not restore focus to the Share button. Restore focus to the opener on dismissal. | [Chromium 320, Day after Escape](qa-evidence/round-1/share-focus-after-escape.png); Playwright assertion received `inactive`. |

### Follow-up identified in code, not exercised in the hosted write flow

- The leaderboard builds its rows from static demo entries, then merges score fields. It neither inserts a new signup's profile into the displayed list nor derives a row's flag/name from the saved home country. `/api/og` renders the percentile line only if its username is a bundled demo. A full user round-trip requires both surfaces to consume real saved country data and a valid percentile; do not infer a numeric country score from the demo tests.

## Round 1 release candidate — 0e78a3b

**Gate at the time: Blocked.** [Vercel marked the candidate deployment ready](https://vercel.com/nazeeh21s-projects/travel-memories/4WFEidiNRA5N17JW5FDrK3Db6uix), but the preview branch alias and advertised share link both redirected fresh requests to Vercel SSO. No hosted matrix or hosted Lighthouse run started for this candidate. The deployment owner subsequently reported signed-out HTTP 200 for landing and profile; the pinned candidate for the next round is still pending. The older diagnostics are not a release check for this candidate.

**Cleanup:** Not applicable; no QA auth users, app rows or storage objects were created. The live-backend policy above was approved after these diagnostics.

An optimized local build of this candidate reproduced the three earlier Major findings in the focused Chromium/WebKit smoke tests (320 Day and 390 Night). Results: **10 passed, 14 failed**; **2 serious/critical axe rule violations across 28 scans**, both the Night compare contrast rule. The keyboard globe rotation and reveal slide checks passed in the four exercised cells. This run neither substitutes for hosted QA nor provides a country pass count.

Local Chromium Lighthouse (390 mobile; diagnostic only):

| Page | Day Performance / Accessibility | Night Performance / Accessibility |
| --- | ---: | ---: |
| Landing | 91 / 100 | 93 / 100 |
| `/@demo` and embedded passport | **76** / 100 | **75** / 100 |

| Severity | Where | Finding and next action | Evidence |
| --- | --- | --- | --- |
| Major (local diagnostic; hosted verification pending) | `/@demo` including passport; Chromium 390, Day and Night | Local navigation misses 90 Performance in both themes. LCP was 5.1/5.3 s and total blocking time 260/250 ms. Profile the initial profile render and defer nonessential code, then measure again on the unprotected build before closing. | [Night Lighthouse page capture](qa-evidence/round-1/demo-passport-lighthouse-night-390.jpg); audit files in `qa-results/lighthouse/`. |

### Landing upload visual follow-up

| Classification | Where | Finding | Evidence |
| --- | --- | --- | --- |
| Minor (reported; hosted recheck needed) | Landing, “Every border, beautifully kept”, 390 Day and Night; browser not supplied | A faint hard tint seam runs across the card just above the phone, about one-third down. It breaks the paper treatment but does not obscure content. Visible in the supplied captures; not reproduced in local Chromium/WebKit at 320, 390, 768 or 1440. Recheck the same scroll position on the unprotected candidate before closing. | [Reported Day](qa-evidence/round-1/landing-upload-reported-390-day.png), [reported Night](qa-evidence/round-1/landing-upload-reported-390-night.png), [local mobile comparison](qa-evidence/round-1/landing-upload-local-mobile.jpg). |
| Not a defect (no clipping observed) | Landing upload illustration, all four widths and both themes, local Chromium/WebKit | The decorative KEF stamp crosses the phone edge by design (`right: -30px` in `journal.css`). At 320 and 390 it also reaches the outer card border, but the stamp outline still renders and stays inside the viewport (right edge 316/320 and 375/390 CSS px). At 768/1440 it has ample room inside the outer card. | [Local mobile comparison](qa-evidence/round-1/landing-upload-local-mobile.jpg) (Chromium above WebKit; 320 Day/Night then 390 Day/Night), [768 Day](qa-evidence/round-1/landing-upload-768-day.jpg), [1440 Day](qa-evidence/round-1/landing-upload-1440-day.jpg). |

Tracked issue counts so far: **2 Blockers, 3 reproduced Majors, 1 local-only performance Major, 1 reported Minor**. This is not a count from a complete round or a claim that no other defects exist.

## Round 2 — 6415aaa6dba8e42d21689fe4b2607439091de371

**Gate: Not passed.** The pinned public preview returned signed-out HTTP 200 for `/` and `/@demo`. The V4 deployment owner verified the candidate pin, live bindings, and consent migrations. No production merge or deployment was performed by QA.

- **Public Playwright slice:** 288 passed, 0 failed, 0 skipped, across Chromium and WebKit at 320, 390, 768 and 1440 in Day and Night. 0 serious/critical axe violations in 304 scans **in this slice only**. All 48 actual demo share PNGs decoded at the specified sizes (Feed 1600×900, Square 1600×1600, Story 1080×1920); each format produced exactly two distinct files, one per theme. Share focus restoration and Night compare contrast passed in every cell. These resolve the reproduced Round 1 share and compare findings.
- **Landing upload seam and KEF stamp:** The reported hard tint seam did not reproduce in the hosted 390 px close-ups in either theme or engine. The KEF stamp intentionally overlaps the phone edge; its outline remains visible. [390 px Day/Night comparison](qa-evidence/round-2/round2-upload-390-review.jpg).
- **Mobile profile globe / header:** At 320 and 390 px, in both themes and engines, the sticky header measured `top: 0px` with no visual viewport offset in all four measured states (poster scrolled into view, Explore focused by Tab, live globe focused, live globe scrolled into view after Tab away). The reported large gap above the header did not reproduce. The live globe does not have a persistent panel edge when unfocused.
  - WebKit retake with `isMobile: true`, `hasTouch: true` and DPR 3: all four states still measured header top and visual viewport offset at 0 px in all four cells. The coarse pointer media query matched, but `navigator.maxTouchPoints` remained 0. This verifies the mobile-emulated keyboard and scroll behavior, not real touch swipes. [Focused and unfocused retakes](qa-evidence/round-2/webkit-mobile-globe.jpg).

| Severity | Where | Finding and next action | Evidence |
| --- | --- | --- | --- |
| Major | Owner passport upload and safe-copy review; reproduced in all 16 cells | Axe reports critical `select-name` for the Country and Direction selects in both states. Associate the visible labels with their controls. Tabbing immediately after keyboard activation also leaves focus outside the upload dialog. Move focus inside on open, trap it while open, and restore it to the opener on dismissal. | [Upload state](qa-evidence/round-2/upload-chromium-390-day.jpg); full-size upload and safe-copy review in `qa-results/round2-accounts/` and `qa-results/round2-core/`. |
| Major | `/@demo` live globe with keyboard focus; 320 and 390, Day/Night, Chromium/WebKit | Focus is clearly visible and disappears after Tab away, but the hard, square 2 px outline spans the entire canvas, reading as a rectangular panel behind the sphere. Keep a visible indicator and fit it to the globe/control rather than outlining the whole canvas. | [Focused](qa-evidence/round-2/focused-review.jpg) and [unfocused](qa-evidence/round-2/unfocused-review.jpg), Chromium then WebKit; 320 Day/Night and 390 Day/Night in each row. |
| Minor | Hosted mobile Lighthouse, Chromium: `/@demo` + passport (390 Day, 768 Night) and landing (1440 Night) | The three-cold-run median passed in every cell. Individual Performance scores of 89, 84 and 83 respectively remain worth watching. The independent 390 Day profile score of 89 is a single-run diagnostic, not a gate result. Inspect the low-score traces if the variance recurs. | [Below-threshold page captures](qa-evidence/round-2/lighthouse-sub90.jpg); reports in `qa-results/round2-lighthouse/`. |

The core flow reached the upload and safe-copy review in all 16 cells; all 16 failed the two accessibility checks above. Reduced-motion stamp slam and the public leaderboard consent test (exclusion, opt-in, revocation) passed in all 16 cells. Across the public and account slices, axe recorded **32 serious/critical rule occurrences across 368 scans**, all the same critical `select-name` rule counted once in each initial and safe-copy upload state per cell. In 12 of the 16 core cells, the strict console/network assertion also recorded errors including request cancellations and WebKit RSC fallback messages. It is not yet established whether these occur during ordinary navigation or were triggered by the test's immediate hard navigation. Retest the same transitions without hard navigation; see `qa-results/round2-core.json` and `qa-results/round2-accounts.json` for per-cell errors.

**Country round-trip: incomplete (0/16 cells completed; no verified country X/Y).** The write run was stopped after the candidate failed the release checks. Chromium 320 Day/Night reached 92/91 country share image writes respectively; writing a PNG does not establish that the country passed OCR and both leaderboard assertions. Raw artifacts: `qa-results/round2-accounts/`. The test expects 196 country choices in each cell.

**Round 1 disposition:** Public preview access and live fixture provisioning are no longer blockers. Share dimensions, share focus restoration, and Night compare contrast passed. The owner-consent checks prove a live account can enter and leave the ranking, and a country percentile was observed on a live-account export. The static-data findings no longer describe those paths, but the all-country result remains unverified. The Lighthouse median gate passed; individual-run variance is a Minor to watch.

**Cleanup:** The exact-manifest dry-run matched 239 QA auth users, 239 profiles, 720 visited-country rows, 485 stamp rows, and 17 objects in `stamps-redacted`. Owner-authenticated Storage deletion and exact QA auth deletion succeeded; the repeat dry-run reported 239 recorded emails and 0 matching users. A separate read-only query by the 239 inventoried IDs returned **0 auth users, 0 app rows and 0 Storage objects**. The manifests remain; 0 private password files remain.

**Hosted Lighthouse:** Three runs in fresh contexts per page, width, and theme on the pinned preview, mobile emulation in Chromium (DPR 2). Entries show the three Performance scores (median in bold); Accessibility was 100/100/100 in every cell (median 100). The passport is embedded in `/@demo`, not a separate navigation.

| Width | Theme | Landing | `/@demo` + passport |
| --- | --- | --- | --- |
| 320 | Day | 96/94/96 (**96**) | 99/98/99 (**99**) |
| 320 | Night | 95/96/94 (**95**) | 100/100/100 (**100**) |
| 390 | Day | 97/94/95 (**95**) | 94/89/93 (**93**) |
| 390 | Night | 94/95/96 (**95**) | 94/94/91 (**94**) |
| 768 | Day | 94/94/96 (**94**) | 95/92/95 (**95**) |
| 768 | Night | 96/96/94 (**96**) | 91/94/84 (**91**) |
| 1440 | Day | 90/94/96 (**94**) | 92/94/92 (**92**) |
| 1440 | Night | 94/83/94 (**94**) | 94/91/92 (**92**) |

**Visual coverage:** reviewed the public and account state montages across all 16 cells, including the public booklet, all leaderboard tabs, share modals and exports, auth/onboarding, and upload/safe-copy review. The available V4 reference montage covers the landing page in both themes; no approved per-page reference set was verified. Exact route endpoint checks, manual contrast (including gradients and exported micro-labels), and real-device WebKit touch behavior remain unverified. The public slice is not a release result.

Confirmed issue count: **0 Blockers, 2 Majors, 1 Minor**. The Round 1 seam is not reproduced; console cancellations and incomplete country coverage are not classified as confirmed application defects.

### Round 2 supplementary retest — same pinned candidate

- **Core console/network: 16/16 passed** in Chromium and WebKit at every width and theme. The test followed **Reveal my Traveller Class → View my passport** using the app's own navigation, then signed out and signed back in in a fresh context. It checked the saved home country, but did not open the upload dialog or assert a stamp. The previous cancellations did not reproduce on this path; that does not establish what would happen during upload.
- **Country round-trip:** The retry was stopped on request before WebKit started. Playwright reported `6 failed`, `2 interrupted`, `8 did not run` (exit 130). The six completed Chromium cells verified **1,143/1,176** country/cell combinations end to end. The two interrupted cells did not emit final per-country results; a written PNG is not a pass.
- **Aborted attempt cleanup (`r2supp`):** The initial dry-run correctly refused a handle mismatch caused by the 24-character onboarding field. With approval, the 20 local manifests were corrected to the deterministic truncated handles without changing the exact emails or full display names. The strict dry-run matched 20 auth users and 20 exact profiles, 58 visited-country rows, 38 stamps, and 0 Storage objects. Strict apply removed the 20 users. The final dry-run matched 0 auth users; a separate read-only check by the 20 inventoried IDs found **0 auth users, 0 app rows and 0 Storage objects**. The manifests remain, and 0 private password files remain for this attempt.
- **Retry cleanup (`r2s`):** After the workers exited, dry-run matched 1,337 exact auth users from 1,338 manifest emails, with 1,336 profiles, 3,972 visited-country rows, 2,650 stamps, and 0 Storage objects. One account had not onboarded. Apply removed all 1,337; the next dry-run matched 0. A separate read-only query by the inventoried IDs returned `{"auth_users":0,"app_rows":0,"storage_objects":0}`. All 1,338 manifests were retained; 0 private password files remain.

| Browser | Width | Day | Night |
| --- | ---: | --- | --- |
| Chromium | 320 | 192/196; JP; share CI, ST, TR | 192/196; JP; share CI, ST, TR |
| Chromium | 390 | 190/196; JP; share CI, IQ, IR, ST, TR | 190/196; JP; share CI, IE, ST, TR; global leaderboard BH |
| Chromium | 768 | 191/196; JP; share CI, ST, TR; global leaderboard TD | 188/196; JP, SM; share CI, IE, IQ, IR, ST, TR |
| Chromium | 1440 | Interrupted; 74/196 PNGs written; share TR | Interrupted; 68/196 PNGs written; share IE, TR |
| WebKit | 320 | 0/196 attempted | 0/196 attempted |
| WebKit | 390 | 0/196 attempted | 0/196 attempted |
| WebKit | 768 | 0/196 attempted | 0/196 attempted |
| WebKit | 1440 | 0/196 attempted | 0/196 attempted |

Country codes: BH Bahrain, CI Côte d'Ivoire, IE Ireland, IQ Iraq, IR Iran, JP Japan, SM San Marino, ST São Tomé and Príncipe, TD Chad, TR Türkiye. For screenshots, use `qa-results/round2-supplement-country-retest/qa-home-country-round-trip-every-onboarding-option-<browser>-<width>-<theme>/` with:

- **Japan — test fixture failure, not a confirmed product defect.** The six completed cells failed before producing a share card. The fixture asks for a new stamp preview after picking Japan even when onboarding has already added Japan as the home country. See `test-failed-17.png` in the six completed cells; the Day screenshots show “We added your home country” and the Japan search. Do not infer a profile name/flag mismatch.
- **San Marino — unclassified assertion timeout.** Chromium 768 Night recorded a visibility timeout with no attached named check; see `test-failed-84.png`. The first error line does not distinguish the signup/onboarding steps, so this is not a confirmed country-display defect.
- **Share percentile — OCR assertions failed; no confirmed product defect from these assertions alone.** See `country-<code>-share.png` and `country-<code>-share-ocr.png` in each listed cell. Re-reading the completed-cell evidence found accents lost for CI/ST/TR, and capital `I` confused with lower-case `l` for IR/IQ/IE; the line was present. The 1440 entries are explicit failure attachments, not complete results.
- **Global leaderboard — potential Major, not yet reproduced.** The expected row/name/flag did not pass the visibility assertion for Bahrain (390 Night, `country-BH-leaderboard.png`) and Chad (768 Day, `country-TD-leaderboard.png`). The test had already observed both QA users in the consented leaderboard API. The separate home-country tab assertion did not report a failure for either. Retest whether the global lookup timed out or actually omitted/mislabeled the row before treating this as a confirmed product Major.

Raw Playwright report: `scripts/qa-results/round2-supplement-country-retest.json`. These results do not clear the gate or change the **0 confirmed Blockers, 2 confirmed Majors, 1 Minor** tally.

## Round 3 — 825f67f9dd157bc002f5fce8c5568d8496830f95

**Gate: incomplete — 0 confirmed Blockers, 0 confirmed Majors, 2 Minors.** The pinned deployment returned HTTP 200 at signed-out landing and `/@demo`; the candidate's five CI checks passed. The country run was stopped on request, and several attempted cases are unverified. PR #18 is unmerged; no production deployment changed.

- **Main Playwright matrix:** `336 passed (10.6m)` across Chromium and WebKit, 320/390/768/1440, Day/Night. All 384 axe scans had zero serious/critical rule violations; 104 scans had contrast targets requiring manual review. The full account flow, upload including labels/date Tab order/exact opener restoration on Escape, close and save, fresh sign-in persistence, consent and reduced motion passed in all 16 cells. Enabled Save measured 5.62:1 Day and 5.02:1 Night; disabled Save measured 2.04:1 Day and 3.08:1 Night (2.72:1 at 1440 Night), recorded separately because inactive controls are exempt from WCAG AA.
- **Minor — share percentile not exposed to assistive technology:** In the share modal at all widths and themes, the preview is an image with a generic alt naming its traveller class and country count, and no percentile text in the DOM. Screen readers cannot read the “Top X% in …” line. Extend the alt or add visually hidden text using the same source as the PNG. Example screenshot: `qa-results/round3-main/qa-share-Feed-keyboard-export-PNG-axe-and-visual-evidence-chromium-390-day/share-feed.png`. The image generator itself creates the exact country phrase and separates the worldwide phrase with a middle dot, which OCR sometimes misreads; the rendered pixels were checked before re-scoring OCR failures.
- **Country retry diagnostics:** The first pass did not retain the original response code for the two onboarding timeouts. In targeted repeats, Cabo Verde (Chromium 390 Day) and Palau (Chromium 768 Day) each passed end to end. In both, the profile, home-country, Japan and Portugal saves and generated stamp writes returned HTTP 201; Step 2 showed Portugal pressed and no alert. No reproducible product failure; original cause unverified. Step 2 evidence: `qa-results/round3-retry-CV/` and `qa-results/round3-retry-PW/`; traces: `/home/ubuntu/travel-memories-round3-retry-CV.log` and `/home/ubuntu/travel-memories-round3-retry-PW.log`.
- **Bahrain and Chad Global retest:** No post-hydration defect reproduced. Chromium 390 Night Bahrain loaded the authenticated header and home pill by 2,270 ms; score 95/rank 305 (API response 1,731 ms after request, 109 ms before Global). Chromium 768 Day Chad hydrated by 8,489 ms; score 120/rank 256 (API response 6,927 ms after request, 75 ms before Global). Both appeared at the end of 51 visible rows with the owner badge and correct flag/name, beyond the top 50; no retry needed in either case. Full row snapshots and timestamps: the corresponding `global-leaderboard.ndjson` files under `qa-results/round3-country-hydrated/`. This clears the concern from Round 2; its original API/DOM race was not independently captured.
- **Visual matrix:** Reviewed the saved surface screenshots across all 16 cells against `design/reviews/v4/assets/after-{day,night}.webp`, including Day globe land, Night texture, the stamp preview seam, and the share exports (feed 1600×900, square 1600×1600, story 1080×1920). The separate keyboard capture measured header top at `0px` throughout all 16 cells; focused globe drew a 50% radius outline, with none after Tab away. The previous rectangular outline and header gap did not reproduce. WebKit mobile emulation reported `maxTouchPoints: 0` despite mobile/touch flags, so this verifies keyboard focus and scrolling, not real touch. Evidence: `qa-results/round3-visual/` and `qa-results/round3-profile-globe/`.

### Lighthouse — three cold runs per page, width and theme

Performance median **(individual runs)**. Accessibility was **100 (100/100/100)** in every cell. All 16 medians met the ≥90 gate. **Minor — isolated performance variance:** landing returned 83 at 320 Day and 84 at 768 Day; `/@demo` returned 88 at 1440 Night. No median failed. Raw scores, reports and screenshots: `qa-results/round3-lighthouse/`.

| Width | Theme | Landing | `/@demo` + passport |
|---|---|---|---|
| 320 | Day | **94** (83/95/94) | **100** (100/100/100) |
| 320 | Night | **96** (96/94/96) | **100** (99/100/100) |
| 390 | Day | **97** (97/96/97) | **95** (95/91/96) |
| 390 | Night | **96** (96/96/96) | **94** (91/95/94) |
| 768 | Day | **96** (96/84/96) | **94** (94/94/94) |
| 768 | Night | **95** (92/96/95) | **92** (91/92/93) |
| 1440 | Day | **96** (96/96/92) | **94** (94/94/94) |
| 1440 | Night | **94** (94/94/95) | **94** (88/94/94) |

### Country round-trip — 196 onboarding options per cell

The eight Chromium cells and two WebKit 320 cells completed on the original preview. WebKit 390 switched to localhost mid-cell, using a production build of the exact same pin and the approved QA Supabase backend. Local landing/profile returned 200 and the WebKit 390 Day core flow passed (`1 passed (16.3s)`). On request, the local country run and server were stopped before WebKit 390 completed. WebKit 768/1440 did not run.

| Width | Chromium Day | Chromium Night | WebKit Day | WebKit Night |
|---|---:|---:|---:|---:|
| 320 | 196/196 | 196/196 | 195/196 | 196/196 |
| 390 | 196/196 | 196/196 | 148/196 (149 attempted) | 145/196 (147 attempted) |
| 768 | 196/196 | 196/196 | Not run (0/196) | Not run (0/196) |
| 1440 | 195/196 | 196/196 | Not run (0/196) | Not run (0/196) |
| **Engine total** | **1,567/1,568 (both themes)** | | **684/1,568 (both themes)** | |

Across both engines: **2,251/3,136 verified**, 5 attempted but unverified, and 880 not run. The verified total includes the two targeted onboarding retries and 133 OCR-only cases whose individual PNGs had the correct country phrase (132 hosted, 1 local). The hosted montages are in `qa-results/round3-country-hydrated/ocr-review/`; the local Côte d’Ivoire PNG is `country-CI-share.png` in the WebKit 390 Night directory under `qa-results/round3-country-local/`. The matcher tries dialog text first, folds diacritics, and permits substituted middle dots only in OCR mode.

| Cell | Country | Unverified step and evidence |
|---|---|---|
| Chromium 1440 Day (hosted) | SD — Sudan | Consent/rank API returned non-2xx before share/Global. `country-progress.json`; no PNG or HTTP status retained. |
| WebKit 320 Day (hosted) | TZ — Tanzania | Share export returned non-2xx. `country-progress.json`; no PNG or HTTP status retained. |
| WebKit 390 Night (hosted) | ID — Indonesia | Consent/rank API returned non-2xx before share/Global. `country-progress.json`; no PNG or HTTP status retained. |
| WebKit 390 Day (local) | VC — Saint Vincent and the Grenadines | Visibility assertion failed. `country-progress.json` retains the first line only, with no locator or per-country screenshot. |
| WebKit 390 Night (local) | KN — Saint Kitts and Nevis | Visibility assertion failed. `country-progress.json` retains the first line only, with no locator or per-country screenshot. |

No severity assigned to those unverified attempts; the original cause and product impact were not established. No additional retries were made. Full manual contrast review of the 104 axe-incomplete scans and real-device touch were not verified. No QA was run against the later budget-control pins.

### Cleanup

Dry run: `2366 recorded email(s), 2362 matching auth user(s)`. The exact manifests identified 2,360 profiles, 7,093 visited-country rows, 4,731 stamps and 17 Storage files; no other app rows were inventoried. Apply reported `Removed 2362 QA auth user(s) and their cascading rows; no recorded users remain.` The final dry run showed zero matching users; the independent exact-ID check returned `{"auth_users":0,"app_rows":0,"storage_objects":0}`. All 2,366 manifests were retained; zero private password files remain. The localhost server was stopped.
