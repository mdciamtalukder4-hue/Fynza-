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

## Open items
1. Email OTP: Supabase SMTP (Gmail) was failing with 535 "Username and Password not accepted" -> owner must paste a Google App Password in Supabase Authentication > SMTP. Check `auth_logs` after a test signup.
2. Story music (owner-supplied audio files only), more Facebook-like settings (notification settings, login alerts, data download, deactivate/delete account, language), Professional mode insights polish.
3. AI keys (`ANTHROPIC_API_KEY` / `XAI_API_KEY`) must be added by the owner in Supabase Edge Function secrets. SMS provider/gateway not set up yet.
4. Verify on a real phone: story ring, Close friends (two accounts), reactions, new signup form, About privacy.
5. Group changes into few pushes (each push builds an APK).

## Build / test quickly
`cd <repo> && npm i && node build.mjs` then serve `dist/` with any static server. Playwright is used for screenshots.
