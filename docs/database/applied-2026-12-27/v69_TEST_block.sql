-- Test for v69. Run in the SAME transaction right after v69_command_ops.sql. It ends with an exception, so EVERYTHING (v69 and all test rows) is rolled back.
-- A = siam (the owner), B = fynza (other admin), C = the third profile. pg_net requests queued inside this transaction are never sent (rolled back).
create table _r(n serial, t text); create table _ids(k text primary key, v uuid);
create function _log(t text) returns void language sql security definer as $$ insert into _r(t) values (t) $$;
create function _set(k text, v uuid) returns void language sql security definer as $$ insert into _ids values (k, v) on conflict (k) do update set v = excluded.v $$;
create function _i(k text) returns uuid language sql security definer stable as $$ select v from _ids where k = $1 $$;
create function _try(q text) returns text language plpgsql as $$ begin execute q; return 'OK'; exception when others then return 'ERR: ' || sqlerrm; end $$;
create function _as(w text) returns void language plpgsql as $$ declare u uuid; begin execute 'reset role'; if w = 'PG' then return; end if; u := case w when 'A' then '294734b5-e319-4bc4-bd25-43b9bfb2ad8e' else '00000000-0000-4000-8000-00000000f1a0' end::uuid; perform set_config('request.jwt.claim.sub', u::text, true); perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true); execute 'set local role authenticated'; end $$;

select _as('PG');
select _set('C', id) from profiles where id not in ('294734b5-e319-4bc4-bd25-43b9bfb2ad8e','00000000-0000-4000-8000-00000000f1a0') order by created_at limit 1;
select _set('post', id) from posts order by created_at limit 1;
insert into reports(reporter_id, kind, target_id, reason, status) values
  ('294734b5-e319-4bc4-bd25-43b9bfb2ad8e','post',_i('post')::text,'spam','open'),
  ('00000000-0000-4000-8000-00000000f1a0','post',_i('post')::text,'scam link','open'),
  (_i('C'),'post',_i('post')::text,'spam','open');

-- cycle 1 (as the scheduler: no user)
select _log('01 cycle1 result=' || _command_cycle('test')::text);
select _log('02 reports_many finding: open=' || count(*) || ' sev=' || coalesce(min(severity),'-') || ' | want 1, high') from command_findings where rule = 'reports_many' and status = 'open';
select _log('03 task for the Community minister: ' || count(*) || ' | want 1') from command_tasks t join command_findings f on f.task_id = t.id join command_experts e on e.id = t.expert_id where f.rule = 'reports_many' and e.key = 'community' and t.status = 'open' and t.source = 'captain' and t.priority = 1;
select _log('04 action proposed: ' || kind || '/' || status || ' summary=' || summary) from command_actions where fkey like 'remove:post:%';
select _log('05 all open findings on the REAL data: ' || coalesce(string_agg(rule || '=' || severity, ', ' order by rule), 'none')) from command_findings where status = 'open';
select _log('06 officers that ran: ' || count(*) || ' of ' || (select count(*) from command_officers) || ' | want 19 of 19') from command_officers where last_run is not null;
select _log('07 cabinet report rows=' || count(*) || ' | want 1') from command_reviews where summary like 'Cabinet report (automatic)%';
select _log('08 cycle2 result=' || _command_cycle('test')::text);
select _log('09 no duplicates after cycle2: findings reports_many=' || count(*) || ', proposed actions=' || (select count(*) from command_actions where status = 'proposed' and fkey like 'remove:post:%') || ', cabinet reports=' || (select count(*) from command_reviews where summary like 'Cabinet report (automatic)%') || ' | want 1,1,1') from command_findings where rule = 'reports_many';
select _set('act', id) from command_actions where fkey like 'remove:post:%' limit 1;

-- strangers
select _as('B');
select _log('10 fynza (other admin) reads: findings=' || (select count(*) from command_findings) || ' actions=' || (select count(*) from command_actions) || ' officers=' || (select count(*) from command_officers) || ' watch=' || (select count(*) from command_watch) || ' runs=' || (select count(*) from command_runs) || ' | want all 0');
select _log('11 fynza run_now: ' || _try($$select command_run_now()$$) || ' | want ERR Not allowed');
select _log('12 fynza decide: ' || _try(format('select command_action_decide(%L, true)', _i('act'))) || ' | want ERR Not allowed');
select _log('13 fynza snooze: ' || _try(format('select command_finding_snooze(%L, 3)', gen_random_uuid())) || ' | want ERR Not allowed');
select _log('14 fynza internal cycle: ' || _try($$select _command_cycle('x')$$) || ' | want ERR permission');
select _log('15 fynza insert finding: ' || _try($$insert into command_findings(fkey, rule, title, expert_key) values ('a','b','c','d')$$) || ' | want ERR');
select _log('16 fynza update action: ' || _try(format('update command_actions set status = %L', 'done')) || ' (0 rows is fine, privilege error also fine)');
select _as('PG');
select _log('17 action still proposed=' || count(*) || ' | want 1') from command_actions where id = _i('act') and status = 'proposed';
set local role anon;
select _log('18 anon: run_now=' || _try($$select command_run_now()$$) || ' | select findings=' || _try($$select count(*) from command_findings$$) || ' | want ERR, ERR');
reset role;

-- the owner
select _as('A');
select _log('20 owner reads: findings=' || (select count(*) from command_findings) || ' actions=' || (select count(*) from command_actions) || ' officers=' || (select count(*) from command_officers) || ' watch=' || (select count(*) from command_watch) || ' | want >0, 1, 19, 3');
select _log('21 owner approve remove: ' || command_action_decide(_i('act'), true) || ' | want done');
select _as('PG');
select _log('22 the reported post is gone: ' || count(*) || ' | want 0') from posts where id = _i('post');
select _log('23 reports resolved: ' || count(*) || ' | want 3') from reports where kind = 'post' and target_id = _i('post')::text and status = 'resolved';
select _log('24 admin log entry: ' || count(*) || ' | want 1') from admin_actions where action = 'remove_post' and target = _i('post')::text and admin_username = (select username from profiles where id = '294734b5-e319-4bc4-bd25-43b9bfb2ad8e');
select _log('25 approving again: ' || _try(format('select command_action_decide(%L, true)', _i('act'))) || ' | want ERR (as postgres: Not allowed because no owner session)');
select _log('26 cycle3 result=' || _command_cycle('test')::text);
select _log('27 finding closed + task verified: status=' || f.status || ' task=' || t.status || ' verdict=' || coalesce(t.verdict,'-') || ' | want resolved, done, pass') from command_findings f join command_tasks t on t.id = f.task_id where f.rule = 'reports_many';

-- reject flow: the same thing must not be asked again
insert into reports(reporter_id, kind, target_id, reason, status) select p, 'comment', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'abuse', 'open' from unnest(array['294734b5-e319-4bc4-bd25-43b9bfb2ad8e'::uuid,'00000000-0000-4000-8000-00000000f1a0'::uuid]) p;
insert into reports(reporter_id, kind, target_id, reason, status) values (_i('C'), 'comment', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'abuse', 'open');
select _log('30 cycle4 result=' || _command_cycle('test')::text);
select _set('act2', id) from command_actions where fkey like 'remove:comment:%' and status = 'proposed';
select _as('A');
select _log('31 owner rejects: ' || command_action_decide(_i('act2'), false) || ' | want rejected');
select _as('PG');
select _log('32 cycle5 result=' || _command_cycle('test')::text);
select _log('33 asked again after "no"? proposed=' || count(*) || ' rejected=' || (select count(*) from command_actions where fkey like 'remove:comment:%' and status = 'rejected') || ' | want 0, 1') from command_actions where fkey like 'remove:comment:%' and status = 'proposed';

-- Captain re-check: the owner says "done" but the problem is still there
select _set('tk', t.id) from command_findings f join command_tasks t on t.id = f.task_id where f.fkey like 'reports_many:comment:%';
select _as('A'); update command_tasks set status = 'done', done_at = now() where id = _i('tk'); select _as('PG');
select _log('40 cycle6 result=' || _command_cycle('test')::text);
select _log('41 task reopened by Captain: status=' || status || ' verdict=' || coalesce(verdict,'-') || ' | want open, fix') from command_tasks where id = _i('tk');
select _as('A'); update command_tasks set status = 'done', done_at = now() where id = _i('tk'); select _as('PG');
select _log('42 cycle7 result=' || _command_cycle('test')::text);
select _log('43 not nagged again within 24h: status=' || status || ' | want done') from command_tasks where id = _i('tk');
-- snooze
select _as('A'); select command_finding_snooze((select id from command_findings where fkey like 'reports_many:comment:%'), 7); select _as('PG');
update command_tasks set reviewed_at = now() - interval '2 days' where id = _i('tk');
select _log('44 cycle8 result=' || _command_cycle('test')::text);
select _log('45 snoozed finding does not reopen the task: status=' || status || ' | want done') from command_tasks where id = _i('tk');

-- action guards
insert into command_actions(fkey, expert_key, kind, params, summary) values
  ('t:ban-admin', 'security', 'ban_user', jsonb_build_object('user', '00000000-0000-4000-8000-00000000f1a0'), 'TEST ban admin'),
  ('t:ban-c', 'security', 'ban_user', jsonb_build_object('user', _i('C')), 'TEST ban normal user'),
  ('t:rm-msg', 'community', 'remove_content', jsonb_build_object('kind', 'message', 'target', gen_random_uuid()::text), 'TEST remove message'),
  ('t:rm-bad', 'community', 'remove_content', jsonb_build_object('kind', 'post', 'target', 'x; drop table posts'), 'TEST bad id');
select _as('A');
select _log('50 ban an admin: ' || command_action_decide((select id from command_actions where fkey = 't:ban-admin'), true) || ' | want failed');
select _log('51 ban a normal user: ' || command_action_decide((select id from command_actions where fkey = 't:ban-c'), true) || ' | want done (rolled back later)');
select _log('52 remove kind message: ' || command_action_decide((select id from command_actions where fkey = 't:rm-msg'), true) || ' | want failed');
select _log('53 remove with bad id: ' || command_action_decide((select id from command_actions where fkey = 't:rm-bad'), true) || ' | want failed');
select _as('PG');
select _log('54 results: ' || string_agg(fkey || '=' || status || coalesce(' (' || left(result, 60) || ')', ''), ' | ' order by fkey)) from command_actions where fkey like 't:%';
select _log('55 user C banned=' || banned || ' | want true') from profiles where id = _i('C');
select _log('56 posts table still exists: ' || to_regclass('public.posts')::text);

-- website officers, using a REAL answer that pg_net stored for https://fynza-website.vercel.app/
select _set('resp', null);
update command_watch set req_id = (select id from net._http_response where status_code = 200 order by id desc limit 1), fired_at = now() - interval '1 minute', last_checked = null where id in ('site','webapp');
update command_watch set req_id = 987654321, fired_at = now() - interval '20 minutes', last_checked = null where id = 'apk';
select _log('60 cycle9 result=' || _command_cycle('test')::text);
select _log('61 watch: ' || string_agg(id || ' ok=' || coalesce(last_ok::text,'null') || ' note=' || coalesce(left(last_note, 70),''), ' | ' order by id)) from command_watch;
select _log('62 web findings open: ' || coalesce(string_agg(fkey || '=' || severity, ', ' order by fkey), 'none') || ' | want web_down:webapp, apk_bad:apk, web_policy:site') from command_findings where source = 'web' and status = 'open';
select _log('63 finding tasks went to: ' || string_agg(e.key || '<-' || f.rule, ', ' order by e.key) || ' | want web, qa, legal') from command_findings f join command_tasks t on t.id = f.task_id join command_experts e on e.id = t.expert_id where f.source = 'web' and f.status = 'open';
-- the web app "gets fixed": it now answers with the expected text
update command_watch set expect = 'FYNZA', req_id = (select id from net._http_response where status_code = 200 order by id desc limit 1), fired_at = now() - interval '1 minute', last_checked = null where id = 'webapp';
select _log('64 cycle10 result=' || _command_cycle('test')::text);
select _log('65 web_down:webapp after fix: finding=' || f.status || ' task=' || t.status || '/' || coalesce(t.verdict,'-') || ' | want resolved, done/pass') from command_findings f join command_tasks t on t.id = f.task_id where f.fkey = 'web_down:webapp';
-- a good GitHub answer, if the test can store one
select _log('66 insert fake GitHub answer: ' || _try($$insert into net._http_response(id, status_code, content_type, headers, content, timed_out, error_msg) values (900001, 200, 'application/json', '{}'::jsonb, '{"tag_name":"apk-999","assets":[{"name":"FYNZA.apk","size":9131593}]}', false, null)$$));
update command_watch set req_id = 900001, fired_at = now() - interval '1 minute', last_checked = null where id = 'apk';
select _log('67 cycle11 result=' || _command_cycle('test')::text);
select _log('68 apk now: ok=' || last_ok || ' note=' || last_note || ' | want true (if 66 was OK) else the old failure') from command_watch where id = 'apk';

-- grants
select _log('70 privileges: authenticated run_now/decide/snooze=' || has_function_privilege('authenticated','public.command_run_now()','execute') || '/' || has_function_privilege('authenticated','public.command_action_decide(uuid,boolean)','execute') || '/' || has_function_privilege('authenticated','public.command_finding_snooze(uuid,int)','execute')
  || ' | anon run_now/decide=' || has_function_privilege('anon','public.command_run_now()','execute') || '/' || has_function_privilege('anon','public.command_action_decide(uuid,boolean)','execute')
  || ' | authenticated cycle/find/scan=' || has_function_privilege('authenticated','public._command_cycle(text)','execute') || '/' || has_function_privilege('authenticated','public._command_find(timestamptz,text,text,text,text,text,text,text,jsonb)','execute') || '/' || has_function_privilege('authenticated','public._command_scan_db(timestamptz)','execute')
  || ' | tables authenticated select/insert=' || has_table_privilege('authenticated','public.command_findings','select') || '/' || has_table_privilege('authenticated','public.command_findings','insert') || ' anon select=' || has_table_privilege('anon','public.command_findings','select')
  || ' | want t/t/t | f/f | f/f/f | t/f f');
select _log('71 rls on: ' || string_agg(relname || '=' || relrowsecurity::text, ', ' order by relname)) from pg_class where relname in ('command_officers','command_findings','command_actions','command_watch','command_runs') and relnamespace = 'public'::regnamespace;
select _log('72 runs recorded=' || count(*) || ' errors=' || count(error) || ' | want errors 0') from command_runs;

do $$ begin raise exception 'RESULT:%', E'\n' || (select string_agg(t, E'\n' order by n) from _r); end $$;
