-- Rollback for v65: removes the Command Center objects (and its data!). Nothing else is touched.
drop function if exists public.command_take_quota(int);
drop function if exists public.command_release();
drop function if exists public.command_claim();
drop function if exists public.command_seed_default();
drop function if exists public.command_state();
drop table if exists public.command_usage, public.command_decisions, public.command_messages, public.command_tasks, public.command_experts cascade;
drop function if exists public.command_caps();
drop function if exists public.command_is_owner();
drop table if exists public.command_owner;
