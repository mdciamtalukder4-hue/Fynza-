# FYNZA – handoff notes for another Claude session

Owner: phone-only Android user, writes Bengali/Banglish. **Reply to the owner in Bengali. All app UI text is English only.**
Never put secrets (API keys, passwords) in chat or in the repo. Never claim a feature is done unless it really works; no fake buttons.

## Where things are
- GitHub: mdciamtalukder4-hue/Fynza- (branch main). Every push to main builds a debug APK (GitHub Actions, release `apk-N`, files `FYNZA-v1.N.apk` and `FYNZA.apk`).
- App source: `src/` (React 19 + esbuild, `node build.mjs` -> `dist/`). Hash routing in `src/App.jsx`. Plain CSS in `src/styles.css` (override layers appended at the end).
- Company website: `website/` (static, Vercel project `fynza-website`, deploys on push; also served at fynzahq.vercel.app via project `fynza` rewrite). Web app: Vercel project `fynza-os` (fynza-os.vercel.app).
- Supabase project ref `izyromjlcqxuefnfuwnf` (ap-southeast-1). SQL migrations are copied in `docs/database/` (v13, v14 and v15 were applied live through the Supabase MCP; v15 file note may be missing - see below).
- Local mode (no database, localStorage) and online mode (Supabase) both exist; `FYNZA_CONFIG=null` means local.

## Decisions already made
- Logo = neon pink/purple glass app icon with a white swoosh "F" (owner's picture #3). Files: `public/logo.png` (tile), `logo-f.png` / `logo-f-color.png` (F only, for in-app use), icons in `res/`.
- Payments/ads are OFF ("Coming soon"). FYNZA is global (multi-currency). Marketplace wanted.
- Names may repeat; only @username is unique.
- Birthday + gender at signup are stored privately in `profile_private` (owner-only RLS). About details use `get_profile_details(uuid)` RPC with per-field visibility (`profile_details.field_vis`, birth year default "me"); direct table select is owner-only.
- Official account `fynza` (id 00000000-0000-4000-8000-00000000f1a0) now has a real login (owner has the temporary password; they must change it).

## Facts worth knowing (older notes; the owner's to-do list is NOT kept in files — it lives in Owner Command → Guide and in chat)
1. LIVE database migrations v54-v64 (rollbacks in `docs/database/backup-2026-12-15/` and `docs/database/applied-2026-12-15/`), edge function `ai-chat` v11. v61 pro-mode follow-only, v62 SMS legacy dropped, v63 e-mail-code login (setting `email_login_code`, default **off**).
2. App version is computed in CI as 1.<number of published releases + 1>. Release tag `apk-<run number>`.
3. i18n: `src/i18n.js` translates only navigation/menus/settings titles (12 languages, machine-made).
4. Not built: E2E encryption, live video meetings, push, passkeys, e-mail notifications, live co-editing. AI Guardian is a rule/word-list scorer, not real AI.
5. World Tour data comes live from public web services (needs internet + the CSP hosts in `vercel.json`). Wi-Fi-only videos depend on `navigator.connection.type` of the phone's WebView.

## Round 2026-12-19/20 (Fynza Features Explore, intro, Reels fix)
- Reels black screen root cause: `.vwrap` wrapper (added 2026-12-12) made the absolute reel video 0x0; fixed in styles.css (`.rl .vwrap`, `.pv2-reel .vwrap`). Check by BOX SIZE, not just playback state.
- "Fynza Features Explore" (`spotlight.jsx`): auto-starts once per phone after login (`fz_explore_auto`), basics + every feature (`guide.js` HOW table: use / how / btn), `CLIPS` map -> `public/guide/*.mp4`, Skip part, enlarge clip. Old welcome `Tour` removed (`openTour` kept as an alias).
- Intro (`intro.jsx`, `public/intro.mp4`, ~14.5 s, rendered frame by frame from `/tmp/wt/intro2/intro2.html` with Playwright + ffmpeg, silent), keys `fz_intro` / `fz_intro_always`. About page `company.jsx` + `public/company.webp` (owner's company picture).
- Intro now has a soft synthesized sound (docs/design-sources/intro/make_sound.py, AAC in the mp4). Player tries sound first, falls back to silent + "Tap for sound"; Settings toggle `fz_intro_mute`. Intro seen-key is `fz_intro2` (bump when the video changes); the Explore tour auto-starts once per phone per `TOUR_V` (spotlight.jsx) right after the intro, even for accounts that finished an older tour.
- Playwright Chromium has no H.264: tests route /intro.mp4 and /guide/*.mp4 to webm copies.

## Round 2026-12-21 (Owner Command: private AI expert team)
- DB v65 (+v65b) and edge function `command-ai` v1 are LIVE (files + rollback in `docs/database/applied-2026-12-21/`). Access = claimed owner (`command_owner`, single row) AND `is_admin_session()`, enforced by RLS (`command_is_owner()`); the app only hides the menu entry. First admin session to tap "Make this account the owner" claims it; `command_release()` gives it up (data stays).
- Frontend: `src/owner.jsx` (route `#/owner`, NOT `#/command` - that is the existing feature-search page), `src/ownerApi.js` (`useOwnerState` caches 'owner'/'can_claim'/'none' per session; only admin cloud accounts ever ask the server), Menu entry in `more.jsx`, CSS `.oc-*` at the end of styles.css. Not in FEATURES/Explore on purpose.
- AI key: Supabase secret `GEMINI_API_KEY` (shared with ai-chat). Without it the UI shows "AI key missing" and still saves instructions.
- Tests: `/tmp/vt/owner.cjs` (mock server, 40 checks). Not verified: real Gemini, real phone.
- Experts only write drafts; the UI says so. Cards show only REAL recorded task counts.

## Build / test quickly
`cd <repo> && npm i && node build.mjs` then serve `dist/` with any static server. Playwright is used for screenshots.

## Round 2026-12-22..27 (Owner Command complete, community v67/v68, hubs, labs, Growth, AI finder)
- DB v66 (Team Captain), v67 (block-aware community), v68 (course/bookclub/board/expert kinds) are LIVE; files, backups, rollbacks and test results in `docs/database/applied-2026-12-21/` and `docs/database/applied-2026-12-25/` (README there).
- New UI: `src/hubs2.jsx` (`#/hub/courses|bookclubs|boards|experts`, detail via `#/community/<id>` -> `HubDetail`), labs in `src/labs.jsx`, group Threads (kind `help` with `group_id`), `GroupJourney` in `src/groups.jsx` (Members tab), Growth tab in `src/extras.jsx` (`#/studio`), notification grouping in `src/more.jsx`, AI finder + safe-setting proposals (`AI_SETTINGS`, Confirm button) in `src/hub.jsx` CommandCenter.
- Website door `website/owner/index.html` -> neutral "Opening FYNZA…" page (no word "Owner"), then `https://fynza-os.vercel.app/#/owner`.
- **2026-12-27 v69 "government"** (LIVE): `docs/database/applied-2026-12-27/` (README, SQL, rollback, test result). Tables `command_officers/findings/actions/watch/runs`, cron job `fynza-command-cycle` every 15 min runs `_command_cycle('cron')`; owner RPCs `command_run_now`, `command_action_decide(p_id,p_approve)`, `command_finding_snooze(p_id,p_days)`. UI: `src/ownerOps.jsx` (Today tab, Chain, OfficerList) + `src/owner.jsx` (tabs Today/Government/Tasks/Captain/Decisions/Settings) + `src/ownerApi.js` (`loadOps`, `runNow`, `decideAction`, `snoozeFinding`). Owner test script has 93 checks (mock implements the new tables/RPCs). Officers are plain SQL checks, not AI. Open findings seen live: website has no Privacy Policy link; nobody joined/posted in 7 days.
- Honest status of everything ever requested: `docs/reports/FULL-AUDIT-BN.md`.
- Tests used (mock Supabase via Playwright; scripts lived in /tmp/vt and can be lost): owner 53, storylink 16, labs 31, hubs 43, notifs 8, aifind 14, growth 8, journey 9, threads 6, smoke (73 routes). Nothing was tested on a real phone or with the real Gemini.
- Still not built: E2E encryption, passkeys, live co-edit, mini apps/digital twin, AI agents, File Organizer (needs the owner's one-line description), feed personalization, full translation, full accessibility audit.

## Round 2026-12-28..31 (Bangla Owner Command, website work, mentions, study history, workspace calendar)
- Owner Command is Bangla by default with an English switch (`src/ownerBn.js` dictionary + `L(en,bn)`); new Today (traffic light) and Website tabs. Unknown / owner-typed text is shown as typed. Tests: `docs/tests/bn.cjs`, `bn_unit.cjs`, `owner.cjs`.
- Website: `website/privacy.html`, `terms.html`, `robots.txt`, `sitemap.xml` + share tags are live; Owner Command's auto-check closed 9 findings on its own. Two info findings remain by nature (no sign-ups / no posts in 7 days).
- 24 plan tasks have "Answer ready" texts written by Claude (not by AI ministers); see `docs/database/applied-2026-12-28/task_drafts.sql`. `command-ai` edge function v3 asks for Bengali answers (no key set, Not Verified).
- DB v71 (mentions + `who_can_mention`) and v72 (`study_sessions`): see `docs/database/applied-2026-12-30/README.md`, each with rollback and rolled-back test.
- App: workspace Calendar/Activity/Departments (`src/work2.jsx`, read-only, no DB change), `MentionText` links in posts/comments, toast timer fix.
- Test harness now lives in `docs/tests/` (copy to /tmp/vt; see its README). Old harness was lost once in a container reset.
- Owner-only items are tracked in Owner Command → Guide (not in files).

## Round 2027-01-01 (Owner Command Guide tab + visual refresh)
- New tab "Guide" / "গাইড" (`src/ownerGuide.jsx`, data in `src/ownerGuideData.js`): every owner-only step in simple Bangla (Gemini key, e-mail code via Gmail SMTP, website address, legal review, real users, phone check, Supabase Phone/Hooks, leaked-password protection, later: push, calls, launch, File Organizer, and honest "not verified" list). Own tick boxes are stored in localStorage (`fz_oc_guide`) — the owner's word only; the AI key is the one item detected from the server. Tab badge shows how many are left.
- Today page refresh: navy banner, site ring (`src/ownerUi.jsx` `Ring`, real ratio sitesOk/sites - no invented score), colored tiles. No texts or test hooks changed (`.oc-tl`, `.oc-sum`).
- The old "siam recovery key" to-do is obsolete: that feature no longer exists.
- Tests: owner.cjs 117, bn.cjs 60 (guide scenarios added); other suites unchanged and green; smoke has only the known CORS fail to api.github.com.

## Round 2027-01-02 (World Tour fix, website made truthful, repo tidied, private repo)
- World Tour "No data source" - REAL root cause: REST Countries switched off its old `/v3.1` addresses (their page says the old endpoints were taken down; every call now returns `countries.version_deprecated`), so the list and every country page failed for everyone. (The web app's CSP also lacked some hosts; fixed too.) Now: country names, regions, currencies are built into the app (`src/worldCountries.js`, made by `docs/design-sources/make-world-countries.py` from Unicode CLDR + UN M49, 250 entries), so the list never depends on the internet; capital, population, area come live from the World Bank (`api.worldbank.org/v2`, no key). Second addresses: Wikipedia summary -> main Wikipedia API; holidays `nagerholidays.com/api/v3` -> `date.nager.at/api/v3`; currency rates `api.frankfurter.dev/v1` -> `api.frankfurter.app`. Every live failure says which site and why, with a Try again button. Tests: `docs/tests/world.cjs` (18) and `cspall.cjs` under the REAL headers (`srvh.cjs`). NOT verified against the real services (the build sandbox cannot reach them): World Bank CORS/response shape (taken from World Bank documentation), nagerholidays.com path, frankfurter.dev v1 shape. Known risk: Nager.Date's v3 API has an announced end-of-life date of 2027-01-31 (their README); its v4 address was not readable from here.
- Other live sources checked by reading their docs on 2027-01-02: OpenAlex works without a key for basic first-page searches (keyless budget is small); Open-Meteo, TheMealDB, Openverse, iTunes, MyMemory: no change found, Not Verified live.
- Website: invented address/phone/social icons/statistics/product claims removed; address "Dhaka, Bangladesh"; contact only by e-mail; the Android download button and the GitHub release fetch were removed (the repo is private, a public link cannot work).
- Guide: e-mail-code item no longer tells the owner to set up Gmail SMTP again (the owner already had it); dropped items: real address/phone, real users, Play Store.
- Owner Command data: the two "no sign-ups / no posts in 7 days" findings snoozed for 90 days and 7 related tasks cancelled (owner said these topics come much later). Nothing was deleted.
- Repo layout: everything that is not needed to build lives in `docs/`; the to-do files were deleted; stale committed `dist/` was untracked. `.github/workflows/android.yml` now ignores docs/website-only pushes and prints the build-tool `npm audit` details.
- Private repo: the owner wants it private but GitHub settings writes are blocked for Claude (HTTP 403 "Repository settings writes are not permitted through this proxy"), so the owner does it by hand (repo Settings -> Danger Zone -> Change visibility). Consequences: the in-app update banner stays silent (`src/update.jsx` handles a 404); the Owner Command `apk` watch was switched OFF in `command_watch`; APK links need a GitHub login; the website has no download button. Vercel Hobby plan may BLOCK git-triggered deploys of a private repo when the commit author is not the account owner ("commit author did not have contributing access"). If that happens, deploy without the git hook: Vercel MCP `create_deployment` with `gitSource {type:'github', org:'mdciamtalukder4-hue', repo:'Fynza-', ref:'main', sha}` for project `fynza-os` (prj_vInGBlyGFclhba7pXspKnSjOTsMT) and `fynza-website` (prj_TlzapWEFeCA9KhEVkOddgnidEBLC, root directory `website`), team `team_JgPL3paM0QWkbnOYoHD9orJz`. Not tested yet (repo was still public when this was written).
- `website/vercel.json` now sets X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy (no CSP there: the pages use inline styles/scripts).
- Build-tool audit (CI only, not inside the app): 1 high finding, `tar` <= 8.2.0 inside the Capacitor CLI. Production dependencies of the web app: 0 vulnerabilities (CI log 2027-01-02).
