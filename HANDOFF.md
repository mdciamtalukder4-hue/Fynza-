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

## Open items (updated 2026-12-13; full list in FYNZA-Full-Audit-BN.md)
1. Owner actions: re-enable 2FA on admin `fynza`; enable Supabase "Leaked password protection"; Firebase google-services.json (push); Gmail App Password as Supabase secret (SMTP); website real contact info; Google Play account; video service for live meetings; test everything on a real phone and send exact errors.
2. App version is computed in CI as 1.<number of published releases + 1> (not the build number). Release tag stays `apk-<run number>` and is used by the in-app update banner.
3. i18n: `src/i18n.js` translates only navigation/menus/settings titles (12 languages, machine-made). Extend by wrapping more strings with `t()`.
4. Not built: E2E encryption, live video meetings, push, passkeys, trusted devices, email notifications, courses, live co-editing, natural-language AI search. Legacy tables `sms_outbox`, `sms_gateway_keys` are unused (drop after owner OK).

## Build / test quickly
`cd <repo> && npm i && node build.mjs` then serve `dist/` with any static server. Playwright is used for screenshots.
