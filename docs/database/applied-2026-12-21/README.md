# Owner Command (private AI expert team) — applied live on 2026-12-21 (Supabase project izyromjlcqxuefnfuwnf)
All NEW objects. No existing table, function, policy or user data was changed or deleted.

| Version | What | Rollback |
|---|---|---|
| v65 command_center | Tables `command_owner` (single owner row), `command_experts`, `command_tasks`, `command_messages`, `command_decisions`, `command_usage`; functions `command_is_owner()`, `command_state()`, `command_claim()`, `command_release()`, `command_seed_default()`, `command_take_quota(int)`, trigger fn `command_caps()`. RLS: every data table allows ONLY `command_is_owner()` = claimed owner AND `is_admin_session()`. `command_owner` / `command_usage` have RLS on and NO policy (no direct access). anon has no privileges. Row caps via trigger (40 experts, 2000 tasks, 5000 messages, 1000 decisions). | v65_command_center_ROLLBACK.sql (drops the new objects and their data) |
| v65b command_caps_revoke | execute on the trigger function revoked from public/anon/authenticated | — |
| command-ai v1 (edge function) | Owner-only AI (modes: status, task, chat, report). verify_jwt=true. All DB access is done as the caller (JWT + anon key), never with the service-role key. First call is `command_is_owner()`; anyone else gets 403. Daily quota 80 via `command_take_quota`. Key: Supabase secret `GEMINI_API_KEY` (same as ai-chat). Source: command-ai_index.ts | Supabase Dashboard → Edge Functions → delete `command-ai` |

## How it was tested (rolled-back SQL transaction with simulated JWTs)
- normal user: state `none`, claim denied, 0 rows visible, insert denied, `command_owner` table denied
- admin `siam` (unclaimed): state `can_claim` → claim OK → state `owner`, 15 default experts, task insert OK, quota OK, second claim denied
- other admin `fynza` after the claim: state `none`, 0 rows visible, quota denied, release denied, UPDATE touched 0 rows
- anon: tables and state function denied
- (the transaction was rolled back; afterwards `command_owner`, `command_experts`, `command_tasks` had 0 rows)

## Not verified
- the edge function against the real Gemini API (no network from the build sandbox, and the secret cannot be read from here)
- PostgREST over HTTPS with a real owner session (the app flow is tested against a mock server)
- Supabase advisors still list the `command_*` SECURITY DEFINER functions as "executable by authenticated" (intended: each one checks `command_is_owner()` / admin session inside) and two "RLS enabled, no policy" INFO notes for `command_owner` / `command_usage` (intended: no direct access)
