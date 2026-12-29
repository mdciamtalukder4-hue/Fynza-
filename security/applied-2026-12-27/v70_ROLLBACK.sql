-- Rollback for v70: remove the new website officers and file targets; the old collect function is in v69_command_ops.sql
-- (re-run the "create or replace function public._command_watch_collect" block from that file afterwards).
update public.command_findings set status = 'resolved', resolved_at = now()
  where status = 'open' and rule in ('web_terms','web_contact','web_share','web_lang','web_icon','web_files');
delete from public.command_watch where id in ('site_robots','site_sitemap','site_privacy','site_terms');
delete from public.command_officers where key in ('web_terms','web_contact','web_share','web_lang','web_icon','web_files');
update public.command_watch set checks = '{title,description,viewport,privacy}' where id = 'site';
update public.command_watch set checks = '{}' where id = 'webapp';
