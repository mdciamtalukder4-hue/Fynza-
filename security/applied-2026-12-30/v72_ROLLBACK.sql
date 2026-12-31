-- Rollback for v72. This DELETES saved study history in accounts (derived timer data only). The phones keep their own copy.
drop trigger if exists study_sessions_cap on public.study_sessions;
drop function if exists public.study_sessions_cap();
drop table if exists public.study_sessions;
