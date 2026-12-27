-- v69a (APPLIED LIVE 2026-12-27, migration name v69a_enable_pg_net_pg_cron) + the schedule (run as a normal statement after v69_command_ops.sql)
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

-- the schedule: the whole government cycle runs by itself every 15 minutes (job id 1 on the live project)
select cron.schedule('fynza-command-cycle', '*/15 * * * *', $$select public._command_cycle('cron')$$);

-- to stop it:   select cron.unschedule('fynza-command-cycle');
