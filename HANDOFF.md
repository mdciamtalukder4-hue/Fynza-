# FYNZA – handoff notes for another Claude session

Owner: phone-only Android user, writes Bengali/Banglish. **Reply to the owner in Bengali. All app UI text is English only.**
Never put secrets (API keys, passwords) in chat or in the repo. Never claim a feature is done unless it really works; no fake buttons.

## Where things are
- GitHub: mdciamtalukder4-hue/Fynza- (branch main). Every push to main builds a debug APK (GitHub Actions, release `apk-N`, files `FYNZA-v1.N.apk` and `FYNZA.apk`).
- App source: `src/` (React 19 + esbuild, `node build.mjs` -> `dist/`). Hash routing in `src/App.jsx`. Plain CSS in `src/styles.css` (override layers appended at the end).
- Company website: `website/` (static, Vercel project `fynza-website`, deploys on push; also served at fynzahq.vercel.app via project `fynza` rewrite). Web app: Vercel project `fynza-os` (fynza-os.vercel.app).
- Supabase project ref `izyromjlcqxuefnfuwnf` (ap-southeast-1). SQL migrations are copied in `supabase/` (v13, v14 and v15 were applied live through the Supabase MCP; v15 file note may be missing - see below).
- Local mode (no database, localStorage) and online mode (Supabase) both exist; `FYNZA_CONFIG=null` means local.

## Decisions already made
- Logo = neon pink/purple glass app icon with a white swoosh "F" (owner's picture #3). Files: `public/logo.png` (tile), `logo-f.png` / `logo-f-color.png` (F only, for in-app use), icons in `res/`.
- Payments/ads are OFF ("Coming soon"). FYNZA is global (multi-currency). Marketplace wanted.
- Names may repeat; only @username is unique.
- Birthday + gender at signup are stored privately in `profile_private` (owner-only RLS). About details use `get_profile_details(uuid)` RPC with per-field visibility (`profile_details.field_vis`, birth year default "me"); direct table select is owner-only.
- Official account `fynza` (id 00000000-0000-4000-8000-00000000f1a0) now has a real login (owner has the temporary password; they must change it).

## Open items (updated 2026-12-16; full lists: BAKI-KAJ-MASTER-LIST-BN.md and security/REMEDIATION-REPORT-BN.md)
1. Security remediation (2026-12-15/16) on the LIVE database: migrations v54-v60 (rollbacks in `security/backup-2026-12-15/` and `security/applied-2026-12-15/`), edge function `ai-chat` v11 (max 8 Google calls/request). v59 (storage read policies for posts/stories now follow post/story visibility) and v60 (Banglish guardian words) are live and verified by rolled-back SQL tests. Nothing was tested on a real phone.
2. App code on branch `upgrade` NOT yet in an APK: story video upload (commit a6d3739), "Explore FYNZA" guided tour (`#/explore`, hub.jsx), login label now "Email" online. Not pushed to `main` on purpose (main builds an APK). Still open: SMS legacy cleanup (needs owner OK; the phone sign-up/reset UI is unreachable dead code), password minimum 8 (owner decided 5 earlier - ask), ai-chat CORS/per-minute limit, predicate-helper hiding (S4), full RLS/definer line review. `security/proposed/` no longer exists (storage fix was applied).
3. Owner actions: enable Supabase "Leaked password protection"; keep the recovery key of admin `siam` (DB on 2026-12-15: admin = `siam` with verified TOTP; `fynza` is role user); Firebase google-services.json (push); Gmail App Password as Supabase secret (email); website real contact info; Google Play account; video service for live meetings; test everything on a real phone.
4. App version is computed in CI as 1.<number of published releases + 1> (not the build number). Release tag stays `apk-<run number>` and is used by the in-app update banner. Latest APK: v1.98 (apk-102). Do NOT merge/push to `main` (it builds an APK) unless the owner asks for an update.
5. i18n: `src/i18n.js` translates only navigation/menus/settings titles (12 languages, machine-made).
6. Not built: E2E encryption, live video meetings, push, passkeys, trusted devices, email notifications, courses, live co-editing, natural-language AI search. Legacy `sms_outbox`, `sms_gateway_keys`, `hook_send_sms`, `gateway_*` are unused (drop only after owner OK).

## Build / test quickly
`cd <repo> && npm i && node build.mjs` then serve `dist/` with any static server. Playwright is used for screenshots.
