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

## Open items (updated 2026-12-18; full detail: security/REMEDIATION-REPORT-BN.md section 15, security/BAKI-KAJ-SIMPLE-BN.md)
1. LIVE database migrations v54-v64 (rollbacks in `security/backup-2026-12-15/` and `security/applied-2026-12-15/`), edge function `ai-chat` v11. v61 pro-mode follow-only, v62 SMS legacy dropped, v63 e-mail-code login (setting `email_login_code` default **off**; authenticator removed, 3 TOTP factors set `unverified`; admins = `siam` + `fynza`), v64 `profile_extra` (About sections). Verified by rolled-back SQL tests. Nothing was tested on a real phone.
2. App code on branch `upgrade` (spotlight Explore tour `spotlight.jsx`, e-mail-code login, FB-style profile details `aboutx.jsx`, All-features back memory, World Tour photo design in `world.jsx`, Settings > Storage `storage.jsx` + `netpref.js`, password 6..72, reels hardening, Collect option removed). Merged to `main` only when the owner says the work is finished (main builds an APK).
3. Owner actions: Supabase dashboard > Auth > Email Templates: put `{{ .Token }}` in "Magic Link" and "Confirm signup"; custom SMTP (Gmail App Password stored only in the dashboard); turn the Phone provider / Send-SMS hook off; "Leaked password protection" needs the Supabase **Pro** plan; then Admin > System > "Login by e-mail code" > Send test code > Switch ON. If e-mail stops working while ON, switch OFF via SQL (`app_settings.email_login_code='off'`). Also: Firebase google-services.json (push), Google Play account, video service for live meetings, test everything on a real phone.
4. App version is computed in CI as 1.<number of published releases + 1>. Release tag `apk-<run number>` is used by the in-app update banner. Last delivered APK before this round: v1.98 (apk-102).
5. i18n: `src/i18n.js` translates only navigation/menus/settings titles (12 languages, machine-made).
6. Not built: E2E encryption, live video meetings, push, passkeys, email notifications, courses, live co-editing, natural-language AI search, Story Send/Share menu. AI Guardian is a rule/word-list scorer, not real AI.
7. World Tour photos come live from Wikipedia (needs internet); not verifiable from the build sandbox. Wi-Fi-only videos depend on `navigator.connection.type` of the phone's WebView.

## Round 2026-12-19/20 (Fynza Features Explore, intro, Reels fix)
- Reels black screen root cause: `.vwrap` wrapper (added 2026-12-12) made the absolute reel video 0x0; fixed in styles.css (`.rl .vwrap`, `.pv2-reel .vwrap`). Check by BOX SIZE, not just playback state.
- "Fynza Features Explore" (`spotlight.jsx`): auto-starts once per phone after login (`fz_explore_auto`), basics + every feature (`guide.js` HOW table: use / how / btn), `CLIPS` map -> `public/guide/*.mp4`, Skip part, enlarge clip. Old welcome `Tour` removed (`openTour` kept as an alias).
- Intro (`intro.jsx`, `public/intro.mp4`, ~14.5 s, rendered frame by frame from `/tmp/wt/intro2/intro2.html` with Playwright + ffmpeg, silent), keys `fz_intro` / `fz_intro_always`. About page `company.jsx` + `public/company.webp` (owner's company picture).
- Intro now has a soft synthesized sound (assets-src/intro/make_sound.py, AAC in the mp4). Player tries sound first, falls back to silent + "Tap for sound"; Settings toggle `fz_intro_mute`. Intro seen-key is `fz_intro2` (bump when the video changes); the Explore tour auto-starts once per phone per `TOUR_V` (spotlight.jsx) right after the intro, even for accounts that finished an older tour.
- Playwright Chromium has no H.264: tests route /intro.mp4 and /guide/*.mp4 to webm copies.

## Round 2026-12-21 (Owner Command: private AI expert team)
- DB v65 (+v65b) and edge function `command-ai` v1 are LIVE (files + rollback in `security/applied-2026-12-21/`). Access = claimed owner (`command_owner`, single row) AND `is_admin_session()`, enforced by RLS (`command_is_owner()`); the app only hides the menu entry. First admin session to tap "Make this account the owner" claims it; `command_release()` gives it up (data stays).
- Frontend: `src/owner.jsx` (route `#/owner`, NOT `#/command` - that is the existing feature-search page), `src/ownerApi.js` (`useOwnerState` caches 'owner'/'can_claim'/'none' per session; only admin cloud accounts ever ask the server), Menu entry in `more.jsx`, CSS `.oc-*` at the end of styles.css. Not in FEATURES/Explore on purpose.
- AI key: Supabase secret `GEMINI_API_KEY` (shared with ai-chat). Without it the UI shows "AI key missing" and still saves instructions.
- Tests: `/tmp/vt/owner.cjs` (mock server, 40 checks). Not verified: real Gemini, real phone.
- Experts only write drafts; the UI says so. Cards show only REAL recorded task counts.

## Build / test quickly
`cd <repo> && npm i && node build.mjs` then serve `dist/` with any static server. Playwright is used for screenshots.

## Round 2026-12-22..27 (Owner Command complete, community v67/v68, hubs, labs, Growth, AI finder)
- DB v66 (Team Captain), v67 (block-aware community), v68 (course/bookclub/board/expert kinds) are LIVE; files, backups, rollbacks and test results in `security/applied-2026-12-21/` and `security/applied-2026-12-25/` (README there).
- New UI: `src/hubs2.jsx` (`#/hub/courses|bookclubs|boards|experts`, detail via `#/community/<id>` -> `HubDetail`), labs in `src/labs.jsx`, group Threads (kind `help` with `group_id`), `GroupJourney` in `src/groups.jsx` (Members tab), Growth tab in `src/extras.jsx` (`#/studio`), notification grouping in `src/more.jsx`, AI finder + safe-setting proposals (`AI_SETTINGS`, Confirm button) in `src/hub.jsx` CommandCenter.
- Website door `website/owner/index.html` -> neutral "Opening FYNZA…" page (no word "Owner"), then `https://fynza-os.vercel.app/#/owner`.
- **2026-12-27 v69 "government"** (LIVE): `security/applied-2026-12-27/` (README, SQL, rollback, test result). Tables `command_officers/findings/actions/watch/runs`, cron job `fynza-command-cycle` every 15 min runs `_command_cycle('cron')`; owner RPCs `command_run_now`, `command_action_decide(p_id,p_approve)`, `command_finding_snooze(p_id,p_days)`. UI: `src/ownerOps.jsx` (Today tab, Chain, OfficerList) + `src/owner.jsx` (tabs Today/Government/Tasks/Captain/Decisions/Settings) + `src/ownerApi.js` (`loadOps`, `runNow`, `decideAction`, `snoozeFinding`). Owner test script has 93 checks (mock implements the new tables/RPCs). Officers are plain SQL checks, not AI. Open findings seen live: website has no Privacy Policy link; nobody joined/posted in 7 days.
- Honest status of everything ever requested: `security/FULL-AUDIT-BN.md`. Short list: `security/BAKI-KAJ-SIMPLE-BN.md`. The old `BAKI-KAJ-MASTER-LIST-BN.md` is outdated.
- Tests used (mock Supabase via Playwright; scripts lived in /tmp/vt and can be lost): owner 53, storylink 16, labs 31, hubs 43, notifs 8, aifind 14, growth 8, journey 9, threads 6, smoke (73 routes). Nothing was tested on a real phone or with the real Gemini.
- Still not built: E2E encryption, passkeys, live co-edit, mini apps/digital twin, AI agents, File Organizer (needs the owner's one-line description), feed personalization, full translation, full accessibility audit.

## Round 2026-12-28..31 (Bangla Owner Command, website work, mentions, study history, workspace calendar)
- Owner Command is Bangla by default with an English switch (`src/ownerBn.js` dictionary + `L(en,bn)`); new Today (traffic light) and Website tabs. Unknown / owner-typed text is shown as typed. Tests: `security/test-harness/bn.cjs`, `bn_unit.cjs`, `owner.cjs`.
- Website: `website/privacy.html`, `terms.html`, `robots.txt`, `sitemap.xml` + share tags are live; Owner Command's auto-check closed 9 findings on its own. Two info findings remain by nature (no sign-ups / no posts in 7 days).
- 24 plan tasks have "Answer ready" texts written by Claude (not by AI ministers); see `security/applied-2026-12-28/task_drafts.sql`. `command-ai` edge function v3 asks for Bengali answers (no key set, Not Verified).
- DB v71 (mentions + `who_can_mention`) and v72 (`study_sessions`): see `security/applied-2026-12-30/README.md`, each with rollback and rolled-back test.
- App: workspace Calendar/Activity/Departments (`src/work2.jsx`, read-only, no DB change), `MentionText` links in posts/comments, toast timer fix.
- Test harness now lives in `security/test-harness/` (copy to /tmp/vt; see its README). Old harness was lost once in a container reset.
- Still owner-only: see `security/BAKI-KAJ-SIMPLE-BN.md` (Gemini key, e-mail SMTP, Firebase, LiveKit, real address/phone, real users, Play account on request).

## Round 2027-01-01 (Owner Command Guide tab + visual refresh)
- New tab "Guide" / "গাইড" (`src/ownerGuide.jsx`, data in `src/ownerGuideData.js`): every owner-only step in simple Bangla (Gemini key, e-mail code via Gmail SMTP, website address, legal review, real users, phone check, Supabase Phone/Hooks, leaked-password protection, later: push, calls, launch, File Organizer, and honest "not verified" list). Own tick boxes are stored in localStorage (`fz_oc_guide`) — the owner's word only; the AI key is the one item detected from the server. Tab badge shows how many are left.
- Today page refresh: navy banner, site ring (`src/ownerUi.jsx` `Ring`, real ratio sitesOk/sites - no invented score), colored tiles. No texts or test hooks changed (`.oc-tl`, `.oc-sum`).
- The old "siam recovery key" to-do is obsolete: that feature no longer exists.
- Tests: owner.cjs 117, bn.cjs 60 (guide scenarios added); other suites unchanged and green; smoke has only the known CORS fail to api.github.com.
