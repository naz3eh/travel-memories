# Travel Memories: local Desktop handoff

## Done
- V4 warm day/night styling, painted globe, three `?palette=a|b|c` options, clearer share cards, Global leaderboard and class explanation are integrated.
- Google button routes new users to country setup and returning users to their passport. Email-alias signup handles and old-handle redirects are implemented.
- Manual country/profile edits, Flighty CSV and stamps use optimistic state plus one atomic passport-save RPC; deferred card work follows.
- X card-page metadata, mobile image sharing and desktop Copy image are integrated. Shared-live-preview real-account cards are text/link-only; demos keep images.
- Code is pushed on `devin/v4-feedback` and [PR #18](https://github.com/naz3eh/travel-memories/pull/18) at `2933c2a`. Typecheck and one build passed **before** the cloud pause; no new QA or deploy.

## Partly done / blocked
- The preview now rejects the live Supabase project. A separate free test project is needed; existing free slots are full. No live schema or account changes were made for this pass.
- Apply only `supabase/migrations/0010_atomic_passport_save.sql` and `0011_passport_handle_aliases.sql` to the new test project after reviewing its prerequisites. Leave `0009_delete_own_account.sql` and `0012_guard_share_card_upload_privacy.sql` unapplied.
- Existing live handles remain unchanged. The strict upload guard breaks older clients; a legacy exception can re-expose withdrawn data, so it stays staged.
- Account deletion and email-import status are not implemented; all-or-nothing import across invalid CSV rows remains open. Flight lookup stays hidden; manual entry/CSV remain.

## Settings still needed (no values in this file)
- In a Supabase account/organization with a free slot, create a separate test project; do not pay, pause or delete any project to make room. Configure its Google provider and Auth redirect allowlist for the eventual exact preview origin and `/auth/callback`.
- Replace the Vercel `devin/v4-feedback`-scoped live Supabase settings with the test project's public settings **before any preview**. Leave production variables and deployment unchanged. Do not deploy until Nazeeh asks; he will preview locally via `npm run dev`.
- Required app environment names: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_PREVIEW_SUPABASE_PROJECT_REF`, `NEXT_PUBLIC_VERCEL_ENV`, `NEXT_PUBLIC_VERCEL_GIT_COMMIT_REF`, `NEXT_PUBLIC_GOOGLE_CLIENT_ID`.
- Google OAuth provider settings need a web client ID/secret; use secure secret entry if the test project requires the secret. Owner confirmed the Google origin, but hosted sign-in was not tested.

## Release plan
1. On "wipe now": `SUPABASE_DB_URL=… SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… scripts/wipe-live-data.sh` (backs up to `backups/prewipe-*` first).
2. Merge PR #18 into `main`.
3. `supabase link --project-ref lwqqrwnwycnxuulkhqwu` then `supabase db push` (applies `0009`, `0010`, `0011`; `0012` was dropped as redundant once profiles are public-only).
4. Deploy `main` to production (Vercel promote); smoke test: Google sign-in, add a country, share-card image on `/@handle/card`, delete a test account, CSV import with an invalid row.
5. Rollback: restore `backups/prewipe-*/full.dump` via `pg_restore`, or redeploy the previous Vercel build. Storage files cannot be undeleted — only the path list is backed up.

## Relevant files / next local step
- Auth: `src/components/GoogleSignInButton.tsx`, `src/lib/post-sign-in.ts`, `src/lib/auth-routing.ts`.
- Save/guards: `src/lib/supabase/passports.ts`, `src/lib/supabase/environment.ts`, `src/lib/shared-preview.ts`, `supabase/migrations/0010_atomic_passport_save.sql`, `supabase/migrations/0011_passport_handle_aliases.sql`.
- Sharing: `src/lib/stored-share-cards.ts`, `src/components/ShareCardModal.tsx`, `src/app/card/[username]/page.tsx`.
- Open this repository at `handoff/cloud-pause` in Devin Desktop (Cascade), read this file, and work locally one session at a time. No cloud sessions, builds, checks or deployments until requested; do not start a cloud VM without explicit approval.

## Post-launch notes
- **PR #32 (memory photos):** `0013_public_passport_profiles.sql`, `0015_leaderboard_every_public_profile.sql` and `0016_google_profile_photo.sql` come first on production. When #32 resumes, renumber its `0012_public_memory_photos.sql` to `0017_…` before `supabase db push`, rather than pushing out of order with `--include-all`.
- **Tighten `get_passport_by_username`:** it still grants execute to `anon` and returns the full profile row, including the user id. Public pages now use `get_public_passport` (0013). Restrict or remove the anon grant once nothing anonymous calls it; `get_public_share_passport` still wraps it, so move that to the narrow shape first (`list_leaderboard_passports` already uses `get_public_passport` since 0015).
- **Share-card images after the domain change:** stored cards render at `CARD_ART_VERSION` v6. Older (v5) cards are treated as stale, so a profile shows no `og:image` (summary preview only) until its owner opens their passport and the card re-renders.
- **Leaderboard past 250 profiles:** `list_leaderboard_passports` returns 250 rows a page, ordered by username, not score. `loadPublicLeaderboardEntries` keeps fetching pages until one is short, then ranks everything in the app (covered by the pagination test). Once there are more than 250 public profiles with countries, confirm on production that `/api/leaderboard` returns all of them and that a top scorer whose handle sorts after the first 250 still ranks.
- **Owner id in public URLs:** stored share-card and stamp-photo paths start with the owner's user id (`share-cards/{owner}/…`, `stamps-redacted/{owner}/…`), so it's visible in `og:image` and stamp image URLs. Moving to opaque folder names would need a storage migration.
