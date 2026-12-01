# V4 preview QA

Release gate: **do not share the preview or ship** until the same public, unprotected, dummy-data deployment has passed every automated and visual check with zero Blockers and zero Majors. Treat skip, tooling error, unreviewed surface and lack of evidence as **not passed**. Escalate any issue still failing in its third consecutive round or requiring a design decision.

**Approved live QA policy:** Run hosted rounds against Supabase project `lwqqrwnwycnxuulkhqwu`. Create only clearly labeled synthetic QA accounts, passport rows and redacted sample files. Do not use or modify real user data. After each round (including an aborted round), delete the QA auth users, their app rows and their physical storage objects; record the dry-run, deletion and verification under **Cleanup** in that round.

## Run a round

Use Node 22.19+ or 24+, install the locked dependencies with `npm ci`, install the Playwright engines with `npx playwright install --with-deps chromium webkit`, and provide Tesseract OCR with English data on PATH (used to check text in the actual downloaded PNG).

1. Deploy the pinned app commit to the public Vercel preview configured for the approved live project. Verify `/` and `/@demo` return HTTP 200 with no Vercel login, cookies or query bypass. Verify the demo profiles are seeded. Record the immutable deployment and app commit below.
2. Set `BASE_URL` and `QA_LIVE_WRITE_ORIGIN` to the exact verified deployment origin, `QA_SUPABASE_PROJECT_REF=lwqqrwnwycnxuulkhqwu`, `QA_ROUND` to a fresh round ID (1–10 lowercase letters/digits), and `QA_EMAIL_DOMAIN` to an approved QA-controlled mail domain. Confirm the signup flow works for those addresses without contacting real users, and that cleanup access is ready before creating accounts. The core, reduced-motion and per-country write tests skip without these variables; that is not a pass. The suite records each account label before signup under `qa-results/accounts/<round>/` (no passwords); preserve that manifest across interruptions and until cleanup is verified. `QA_VERCEL_SHARE_URL` is only for preliminary diagnostics on a protected deployment: supply it privately, never record the URL or its token here.
3. Run `npm run qa`, then `npm run qa:lighthouse` alone (do not compete with other browsers for CPU), then `npm run qa:summary`. Playwright covers 320/390/768/1440 × day/night × Chromium/WebKit. Lighthouse runs mobile emulation at the same four widths and both themes in Chromium, its only supported engine. The default passport booklet is embedded on `/@demo`; its Lighthouse navigation score is the score for that same page, not a separate route. Keep the raw `qa-results/` directory per round; Playwright replaces its test results on the next run.
4. Review and log the visual results **after** automated testing. Read `qa-results/tests/` full-page screenshots and the actual downloaded share PNGs. The approved in-repo V4 reference is `design/reviews/v4/`, with Day/Night examples at `assets/after-day.webp` and `assets/after-night.webp` inside it. Its reference scope is landing hero, passport feature and atlas; check the rest against the brief and the approved component typography/palette, not against nonexistent reference frames. Inspect the exact display widths, scroll-sticky behavior, live globe and route endpoints, open passport pages, both auth modes and both upload states. OCR verifies expected words, not absence of clipping. For WCAG AA, review axe's incomplete targets and sample the actual rendered foreground/background in gradients, overlays, artwork and PNG micro-labels; include pills, highlighted leaderboard rows and disabled states in the visual review (purely inactive controls are exempt under WCAG). Check paper texture/continuity, all visible text and edges, no visible helper copy, consistent components/fonts, no blotchy night relief, and Day land distinguishable from the ocean.
5. For every failure log the page, width, theme, engine, screenshot path and severity. Group identical failures across cells and retain the detailed per-cell report. Once the gate passes, report the preview link, rounds and fixes, Lighthouse scores, serious/critical axe count, country pass total, browsers, retained Minors and any decision needed; do not send unsolicited screenshots or recordings.
6. Stop all tests and close any remaining QA sessions. With the same round ID, mail domain and project ref, run `npm run qa:cleanup -- --dry-run` first and review the exact recorded emails, app-row counts and object names. The command needs `psql` (Ubuntu package `postgresql-client`) and `SUPABASE_DB_PASSWORD` supplied privately for the live session pooler. Only exact manifest labels qualify: `qa+<round>-<nonce>@<domain>`, with handle `qa_<round>_<nonce>` and display name `QA TEST <handle>` if a profile exists. Do not manually add accounts to the manifest or use a broad QA-prefix delete. Run `npm run qa:cleanup -- --apply` after reviewing the inventory. If files exist, provide a project-issued `SUPABASE_SERVICE_ROLE_KEY` or `SUPABASE_SECRET_KEY` so the Storage API removes physical files before auth deletion cascades through app rows. Never delete from `storage.objects` directly. Repeat dry-run and log zero matching users (and no remaining QA objects) under **Cleanup** before closing the round.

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
