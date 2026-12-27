# 2026-12-27 — v69: FYNZA "government" (automatic officers, Captain re-check, approvals)

Owner request: the experts must really watch and control the whole FYNZA (app + website), find work themselves, give it to the right
expert, the Captain must supervise, important actions need the owner's permission, and everything must look like a country:
owner (head of state) → Captain (Prime Minister) → 15 ministers (the experts) → officers (automatic checks). Only the owner can see it.

## What is live (database project `izyromjlcqxuefnfuwnf`)
| Migration / file | What it does |
|---|---|
| `v69a_extensions_and_cron.sql` | enables `pg_net` (server can ask web pages) and `pg_cron` (runs by itself); schedules job `fynza-command-cycle` every 15 minutes |
| `v69_command_ops.sql` | 5 tables (`command_officers`, `command_findings`, `command_actions`, `command_watch`, `command_runs`), the internal `_command_*` functions, and 3 owner-only functions |
| `v69_ROLLBACK.sql` | removes the cron job, the functions and the 5 tables (extensions stay enabled) |
| `v69_TEST_block.sql` / `v69_TEST_RESULT.txt` | the rolled-back test (72 checks) and its result: all passed |

## How it works (plain)
1. **Officers** (19, automatic, NOT AI) run every 15 minutes: reports waiting/many reports on one item, pending cases, suspicious accounts, login failures,
   no signups / no posts in 7 days, pending verification, overdue/stale tasks, plan limits (free Supabase 500 MB DB / 1 GB files), payments switched on,
   plus website checks (web app answers and has `id="root"`; website answers, has title, description, viewport, a Privacy Policy link; latest APK release has `FYNZA.apk` ≥ 1,000,000 bytes).
2. A problem becomes a **finding** (one open finding per problem, no duplicates) and a **task** for the right minister (source `captain`).
3. If a fix needs a change, a **request** is created (only 3 kinds: ban an account, remove a post/comment/reel/reel-comment/listing, close a report).
   **Nothing happens until the owner taps approve** (two taps). Approving uses the normal Admin functions, so it is also written to the Admin log. Rejected = not asked again for 7 days.
4. The **Captain** checks again every cycle: a problem that is gone → finding resolved, task done + "pass"; a task marked done while the problem is still there → reopened (verdict "fix", at most once per 24 h; snoozed findings are skipped). One automatic "Cabinet report" per day (no AI).
5. Website/APK checks use `pg_net`: the cycle asks in one round and collects the answers in the next (the "Check now" button runs it twice, 15 seconds apart).

## Who can do what (checked in the test)
- Tables: owner can only read (RLS `command_is_owner()`); nobody can insert/update/delete directly; anon has nothing.
- `command_run_now`, `command_action_decide`, `command_finding_snooze`: callable by logged-in users but each raises "Not allowed." unless the caller is the owner (the other admin `fynza` is refused).
- `_command_*` internal functions: nobody can call them (only the cron job, which runs as the database owner).
- Supabase advisor (security) lists the 3 owner functions as "SECURITY DEFINER executable by authenticated" — this is by design (same as the older `command_*` functions); no new table or internal function is flagged.

## Honest limits
- Officers are automatic checks, **not AI**. Ministers are AI advisers and answer only when `GEMINI_API_KEY` exists in Supabase Secrets (not verified with the real key).
- They cannot change app/website code or HTML. A code change needs a person (the owner tells Claude).
- Website check "OK" means: the page answered and contains the listed things. It does not prove every button works.
- GitHub API can refuse (403/429) when asked too often; then the APK check says "unknown", not "OK".
- The platform is tiny (3 profiles, 1 post at the time), so real findings right now are: no Privacy Policy link on the website (needs an owner/legal decision), nobody joined/posted in 7 days.
- Not tested on a real phone. UI tested with a mock server (owner 93 checks).

## UI (v1.107)
Owner Command (Menu → "Owner Command (AI team)", only for the owner, app and web): tabs **Today** (last check, Check now, Needs your OK, Problems, Website and APK, What happened),
**Government** (chain of command, ministers with their officers), Tasks, Captain, Decisions, Settings. The Reports and Activity tabs were removed (they only repeated numbers); the AI written report moved into the Captain tab.
