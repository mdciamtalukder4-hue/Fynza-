-- Rollback for v66: removes the Captain additions (columns, table). The experts/tasks seeded by v66 stay unless you delete them in the app.
drop table if exists public.command_reviews;
alter table public.command_tasks drop column if exists reviewed_at, drop column if exists verdict, drop column if exists review, drop column if exists due_on, drop column if exists priority, drop column if exists source;
alter table public.command_experts drop column if exists duties;
-- then re-apply the v65 versions of command_claim() / command_seed_default() / command_caps() from v65_command_center.sql
