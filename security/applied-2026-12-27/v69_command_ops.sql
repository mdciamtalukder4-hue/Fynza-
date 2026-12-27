-- v69 Owner Command "government": automatic officers (real checks), findings, owner-approved actions, Captain re-check.
-- ALL NEW objects. No existing table, function, policy or user row is changed or deleted.
-- Needs: extensions pg_net + pg_cron (enabled earlier by migration v69a_enable_pg_net_pg_cron).
-- Rollback: v69_ROLLBACK.sql.

-- ---------------------------------------------------------------- tables
create table if not exists public.command_officers (
  key text primary key,
  expert_key text not null,
  name text not null,
  duty text not null,
  kind text not null check (kind in ('db','web','captain')),
  sort int not null default 0,
  last_run timestamptz,
  last_found int,
  last_note text
);

create table if not exists public.command_findings (
  id uuid primary key default gen_random_uuid(),
  fkey text not null,
  rule text not null,
  title text not null check (char_length(title) between 1 and 300),
  detail text not null default '' check (char_length(detail) <= 1500),
  severity text not null default 'info' check (severity in ('info','warn','high')),
  expert_key text not null,
  source text not null default 'db' check (source in ('db','web')),
  status text not null default 'open' check (status in ('open','resolved')),
  task_id uuid references public.command_tasks(id) on delete set null,
  evidence jsonb not null default '{}'::jsonb,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  resolved_at timestamptz,
  seen_count int not null default 1,
  snoozed_until timestamptz
);
create unique index if not exists command_findings_one_open on public.command_findings (fkey) where status = 'open';
create index if not exists command_findings_status_idx on public.command_findings (status, last_seen desc);

create table if not exists public.command_actions (
  id uuid primary key default gen_random_uuid(),
  fkey text not null,
  finding_id uuid references public.command_findings(id) on delete set null,
  expert_key text not null,
  kind text not null check (kind in ('ban_user','remove_content','resolve_report')),
  params jsonb not null default '{}'::jsonb,
  summary text not null check (char_length(summary) between 1 and 400),
  evidence text not null default '' check (char_length(evidence) <= 1500),
  status text not null default 'proposed' check (status in ('proposed','done','rejected','failed','expired')),
  result text,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create unique index if not exists command_actions_one_proposed on public.command_actions (fkey) where status = 'proposed';
create index if not exists command_actions_status_idx on public.command_actions (status, created_at desc);

create table if not exists public.command_watch (
  id text primary key,
  label text not null,
  url text not null check (url ~ '^https://'),
  kind text not null check (kind in ('page','github_release')),
  expect text,
  checks text[] not null default '{}',
  expert_key text not null default 'web',
  enabled boolean not null default true,
  req_id bigint,
  fired_at timestamptz,
  last_status int,
  last_ok boolean,
  last_note text,
  last_checked timestamptz,
  last_ok_at timestamptz
);

create table if not exists public.command_runs (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  run_by text not null,
  new_findings int not null default 0,
  resolved_findings int not null default 0,
  reopened_tasks int not null default 0,
  open_findings int not null default 0,
  pending_actions int not null default 0,
  error text
);

-- ---------------------------------------------------------------- access: owner can only READ these; every change goes through the functions below
alter table public.command_officers enable row level security;
alter table public.command_findings enable row level security;
alter table public.command_actions enable row level security;
alter table public.command_watch enable row level security;
alter table public.command_runs enable row level security;
revoke all on public.command_officers, public.command_findings, public.command_actions, public.command_watch, public.command_runs from anon, authenticated, public;
grant select on public.command_officers, public.command_findings, public.command_actions, public.command_watch, public.command_runs to authenticated;
drop policy if exists command_officers_owner on public.command_officers;
drop policy if exists command_findings_owner on public.command_findings;
drop policy if exists command_actions_owner on public.command_actions;
drop policy if exists command_watch_owner on public.command_watch;
drop policy if exists command_runs_owner on public.command_runs;
create policy command_officers_owner on public.command_officers for select to authenticated using (public.command_is_owner());
create policy command_findings_owner on public.command_findings for select to authenticated using (public.command_is_owner());
create policy command_actions_owner on public.command_actions for select to authenticated using (public.command_is_owner());
create policy command_watch_owner on public.command_watch for select to authenticated using (public.command_is_owner());
create policy command_runs_owner on public.command_runs for select to authenticated using (public.command_is_owner());

-- ---------------------------------------------------------------- seed: the officers (each one is a real check below) and the things to watch
insert into public.command_officers (key, expert_key, name, duty, kind, sort) values
  ('reports_stale',   'community', 'Report Desk Officer',        'Looks for user reports that nobody has handled for 24 hours.', 'db', 1),
  ('reports_many',    'community', 'Content Watch Officer',      'Finds a post, comment, reel or listing that 3 or more different people reported, and asks your OK to remove it.', 'db', 2),
  ('cases_pending',   'community', 'Case Officer',               'Finds moderation cases that are waiting for a decision.', 'db', 3),
  ('account_suspicious','security','Account Watch Officer',      'Finds accounts that look like spam (very many posts or friend requests, or reported by several people) and asks your OK to ban them.', 'db', 4),
  ('login_failures',  'security',  'Login Guard Officer',        'Watches failed logins and locked accounts in the last hour.', 'db', 5),
  ('web_down',        'web',       'Uptime Officer',             'Opens the FYNZA web app and the website every 15 minutes and checks that they answer.', 'web', 6),
  ('apk_bad',         'qa',        'APK Release Officer',        'Checks that the newest GitHub release really has the FYNZA.apk file.', 'web', 7),
  ('web_seo',         'seo',       'Page Title Officer',         'Checks that the website has a page title and a search description.', 'web', 8),
  ('web_mobile',      'uiux',      'Mobile Screen Officer',      'Checks that the website is set up for phone screens.', 'web', 9),
  ('web_policy',      'legal',     'Policy Page Officer',        'Checks that the website links to a Privacy Policy.', 'web', 10),
  ('plan_limits',     'finance',   'Plan Limit Officer',         'Watches database and file storage size against the free-plan limits.', 'db', 11),
  ('payments_on',     'ads',       'Payment Switch Officer',     'Makes sure payments stay OFF as you decided. Warns if any payment switch is ON.', 'db', 12),
  ('no_signups_7d',   'growth',    'Sign-up Counter Officer',    'Tells you when nobody has joined FYNZA for 7 days.', 'db', 13),
  ('no_posts_7d',     'social',    'Posting Pulse Officer',      'Tells you when nobody has posted for 7 days.', 'db', 14),
  ('verif_pending',   'support',   'Verification Desk Officer',  'Finds verification applications that have waited more than 48 hours.', 'db', 15),
  ('tasks_overdue',   'chief',     'Deadline Officer',           'Finds tasks that passed their due date.', 'db', 16),
  ('tasks_stale',     'chief',     'Stall Officer',              'Finds automatic tasks that have not moved for 3 days.', 'db', 17),
  ('recheck',         'captain',   'Re-check Officer',           'Checks again after every fix. Closes a task only if the problem is really gone, and reopens it if it is not.', 'captain', 18),
  ('cabinet_report',  'captain',   'Cabinet Report Officer',     'Writes the daily report for you from real numbers.', 'captain', 19)
on conflict (key) do nothing;

insert into public.command_watch (id, label, url, kind, expect, checks, expert_key) values
  ('webapp', 'FYNZA web app',               'https://fynza-os.vercel.app/',      'page', 'id="root"', '{}', 'web'),
  ('site',   'FYNZA website',               'https://fynza-website.vercel.app/', 'page', 'FYNZA', '{title,description,viewport,privacy}', 'web'),
  ('apk',    'Android APK (latest release)','https://api.github.com/repos/mdciamtalukder4-hue/Fynza-/releases/latest', 'github_release', null, '{}', 'qa')
on conflict (id) do nothing;

-- ---------------------------------------------------------------- internal helpers (not callable from the app)
create or replace function public._command_find(p_now timestamptz, p_rule text, p_subject text, p_title text, p_detail text, p_sev text, p_expert text, p_source text, p_evidence jsonb default '{}'::jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare k text := p_rule || ':' || coalesce(p_subject, ''); f uuid; t uuid;
begin
  select id into f from public.command_findings where fkey = k and status = 'open';
  if f is not null then
    update public.command_findings set last_seen = p_now, seen_count = seen_count + 1, title = left(p_title, 300), detail = left(p_detail, 1500), severity = p_sev, evidence = coalesce(p_evidence, '{}'::jsonb) where id = f;
  else
    insert into public.command_findings (fkey, rule, title, detail, severity, expert_key, source, evidence, first_seen, last_seen)
      values (k, p_rule, left(p_title, 300), left(p_detail, 1500), p_sev, p_expert, p_source, coalesce(p_evidence, '{}'::jsonb), p_now, p_now) returning id into f;
    begin
      insert into public.command_tasks (expert_id, title, status, source, priority)
        select e.id, left(p_title || '. ' || p_detail, 1500), 'open', 'captain', case p_sev when 'high' then 1 when 'warn' then 2 else 3 end
        from public.command_experts e where e.key = p_expert limit 1 returning id into t;
      if t is not null then update public.command_findings set task_id = t where id = f; end if;
    exception when others then null; -- for example the task limit was reached: the finding still exists
    end;
  end if;
  return f;
end $$;

create or replace function public._command_propose(p_now timestamptz, p_finding uuid, p_fkey text, p_expert text, p_kind text, p_params jsonb, p_summary text, p_evidence text)
returns void language plpgsql security definer set search_path = public as $$
begin
  -- never ask twice about the same thing within 7 days (even if the owner said no)
  if exists (select 1 from public.command_actions where fkey = p_fkey and created_at > p_now - interval '7 days') then return; end if;
  insert into public.command_actions (fkey, finding_id, expert_key, kind, params, summary, evidence, created_at)
    values (p_fkey, p_finding, p_expert, p_kind, p_params, left(p_summary, 400), left(coalesce(p_evidence, ''), 1500), p_now);
end $$;

-- close findings by id: the linked task is verified by the system ("pass") and waiting requests that are no longer needed expire
create or replace function public._command_close_ids(p_now timestamptz, p_ids uuid[])
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if p_ids is null or array_length(p_ids, 1) is null then return 0; end if;
  with c as (
    update public.command_findings set status = 'resolved', resolved_at = p_now where id = any(p_ids) and status = 'open' returning id, task_id
  ), t as (
    update public.command_tasks k set
      status = case when k.status in ('open','ready') then 'done' else k.status end,
      done_at = case when k.status in ('open','ready') then p_now else k.done_at end,
      verdict = 'pass', review = 'Captain: the system checked again and the problem is gone.', reviewed_at = p_now
    from c where k.id = c.task_id returning 1
  ), a as (
    update public.command_actions x set status = 'expired', result = 'The problem is gone, so nothing needs to be done.', decided_at = p_now
    where x.status = 'proposed' and x.finding_id in (select id from c) returning 1
  )
  select count(*) into n from c;
  return n;
end $$;

create or replace function public._command_close_unseen(p_now timestamptz, p_source text)
returns int language sql security definer set search_path = public as $$
  select public._command_close_ids(p_now, coalesce((select array_agg(id) from public.command_findings where status = 'open' and source = p_source and last_seen < p_now), '{}'::uuid[]));
$$;

create or replace function public._command_close_key(p_now timestamptz, p_fkey text)
returns int language sql security definer set search_path = public as $$
  select public._command_close_ids(p_now, coalesce((select array_agg(id) from public.command_findings where status = 'open' and fkey = p_fkey), '{}'::uuid[]));
$$;

-- ---------------------------------------------------------------- the database officers
create or replace function public._command_scan_db(p_now timestamptz)
returns void language plpgsql security definer set search_path = public as $$
declare n int; n2 int; mn timestamptz; r record; f uuid; mb numeric; sb numeric;
begin
  -- Report Desk Officer
  select count(*), min(created_at) into n, mn from public.reports where coalesce(status, 'open') = 'open' and created_at < p_now - interval '24 hours';
  if n > 0 then
    perform public._command_find(p_now, 'reports_stale', '', n || (case when n = 1 then ' report is' else ' reports are' end) || ' waiting for more than 24 hours',
      'The oldest has waited ' || round(extract(epoch from (p_now - mn)) / 3600) || ' hours. Open Admin > Reports to handle them.',
      case when p_now - mn > interval '72 hours' then 'high' else 'warn' end, 'community', 'db', jsonb_build_object('count', n));
  end if;

  -- Content Watch Officer (asks for your OK before removing anything)
  for r in
    select kind, target_id, count(distinct reporter_id) c, array_agg(distinct left(coalesce(reason, ''), 80)) rs
    from public.reports
    where coalesce(status, 'open') = 'open' and kind in ('post','comment','reel','reel_comment','listing')
    group by kind, target_id having count(distinct reporter_id) >= 3 limit 20
  loop
    f := public._command_find(p_now, 'reports_many', r.kind || ':' || r.target_id, 'A ' || replace(r.kind, '_', ' ') || ' was reported by ' || r.c || ' different people',
      'Reasons given: ' || array_to_string(r.rs[1:5], '; '), 'high', 'community', 'db', jsonb_build_object('kind', r.kind, 'target', r.target_id, 'reporters', r.c));
    perform public._command_propose(p_now, f, 'remove:' || r.kind || ':' || r.target_id, 'community', 'remove_content',
      jsonb_build_object('kind', r.kind, 'target', r.target_id),
      'Remove this ' || replace(r.kind, '_', ' ') || ' from FYNZA (reported by ' || r.c || ' people)', 'Reasons given: ' || array_to_string(r.rs[1:5], '; '));
  end loop;

  -- Case Officer
  select count(*), min(created_at) into n, mn from public.moderation_cases where status = 'pending';
  if n > 0 then
    perform public._command_find(p_now, 'cases_pending', '', n || (case when n = 1 then ' moderation case is' else ' moderation cases are' end) || ' waiting for a decision',
      'The oldest was created ' || round(extract(epoch from (p_now - mn)) / 3600) || ' hours ago. Open Admin > Cases.',
      case when p_now - mn > interval '24 hours' then 'warn' else 'info' end, 'community', 'db', jsonb_build_object('count', n));
  end if;

  -- Account Watch Officer (asks for your OK before banning anyone)
  for r in
    select p.id, coalesce(p.username, '?') u, array_remove(array[
      case when p.created_at > p_now - interval '2 days' and (select count(*) from public.posts x where x.author_id = p.id) >= 15 then 'unusually many posts for a new account' end,
      case when (select count(*) from public.friendships fr where fr.requester_id = p.id and fr.created_at > p_now - interval '1 day') >= 30 then 'many friend requests in 24 hours' end,
      case when (select count(distinct x.reporter_id) from public.reports x where x.kind = 'user' and x.target_id = p.id::text and coalesce(x.status, 'open') = 'open') >= 3 then 'reported by several people' end
    ], null) sig
    from public.profiles p
    where not coalesce(p.banned, false) and coalesce(p.role, 'user') not in ('admin','moderator') and p.id <> '00000000-0000-4000-8000-00000000f1a0'
  loop
    if r.sig is null or array_length(r.sig, 1) is null then continue; end if;
    f := public._command_find(p_now, 'account_suspicious', r.id::text, '@' || r.u || ' looks suspicious', 'Signs: ' || array_to_string(r.sig, '; ') || '.', 'warn', 'security', 'db', jsonb_build_object('user', r.id));
    perform public._command_propose(p_now, f, 'ban:' || r.id::text, 'security', 'ban_user', jsonb_build_object('user', r.id),
      'Ban @' || r.u || ' (' || array_to_string(r.sig, '; ') || ')', 'You can undo a ban later in Admin > Users.');
  end loop;

  -- Login Guard Officer
  select coalesce(sum(fails), 0) into n from public.login_attempts where first_fail > p_now - interval '1 hour';
  select count(*) into n2 from public.login_attempts where locked_until > p_now;
  if n >= 20 or n2 >= 3 then
    perform public._command_find(p_now, 'login_failures', '', 'Many failed logins: ' || n || ' in the last hour, ' || n2 || ' locked now',
      'This can be someone guessing passwords. Look at Admin > Security.', 'warn', 'security', 'db', jsonb_build_object('fails_1h', n, 'locked', n2));
  end if;

  -- Plan Limit Officer (assumes the free Supabase plan: 500 MB database, 1 GB files)
  mb := round(pg_database_size(current_database()) / 1048576.0, 1);
  begin select coalesce(sum((metadata->>'size')::numeric), 0) / 1048576.0 into sb from storage.objects; exception when others then sb := null; end;
  if mb >= 400 then
    perform public._command_find(p_now, 'plan_limits', 'db', 'The database is ' || mb || ' MB', 'On the free Supabase plan the limit is 500 MB. Plan to clean up or upgrade.', case when mb >= 475 then 'high' else 'warn' end, 'finance', 'db', jsonb_build_object('db_mb', mb));
  end if;
  if sb is not null and sb >= 800 then
    perform public._command_find(p_now, 'plan_limits', 'files', 'Uploaded files take ' || round(sb) || ' MB', 'On the free Supabase plan the limit is 1 GB.', case when sb >= 950 then 'high' else 'warn' end, 'finance', 'db', jsonb_build_object('files_mb', round(sb)));
  end if;

  -- Payment Switch Officer
  select count(*) into n from public.payment_methods where enabled;
  if n > 0 or coalesce((select value from public.app_settings where key = 'payments_enabled'), 'false') = 'true' then
    perform public._command_find(p_now, 'payments_on', '', 'A payment switch is ON', 'You decided payments stay OFF for now. Check Admin > Payments. Methods switched on: ' || n || '.', 'high', 'ads', 'db', jsonb_build_object('methods_on', n));
  end if;

  -- Sign-up Counter Officer, Posting Pulse Officer
  if (select count(*) from public.profiles where created_at > p_now - interval '7 days') = 0 then
    perform public._command_find(p_now, 'no_signups_7d', '', 'Nobody has joined FYNZA in 7 days', 'Time to invite people: share the app link and the website.', 'info', 'growth', 'db', '{}'::jsonb);
  end if;
  if (select count(*) from public.posts where created_at > p_now - interval '7 days') = 0 then
    perform public._command_find(p_now, 'no_posts_7d', '', 'Nobody has posted in 7 days', 'The official FYNZA account could post something to start the conversation.', 'info', 'social', 'db', '{}'::jsonb);
  end if;

  -- Verification Desk Officer
  select count(*), min(created_at) into n, mn from public.verification_applications where status = 'pending' and created_at < p_now - interval '48 hours';
  if n > 0 then
    perform public._command_find(p_now, 'verif_pending', '', n || ' verification application' || (case when n = 1 then ' has' else 's have' end) || ' waited more than 48 hours',
      'Open Admin > Verification to decide.', 'warn', 'support', 'db', jsonb_build_object('count', n));
  end if;

  -- Deadline Officer, Stall Officer
  select count(*) into n from public.command_tasks where due_on < current_date and status in ('open','ready');
  if n > 0 then
    perform public._command_find(p_now, 'tasks_overdue', '', n || (case when n = 1 then ' task is' else ' tasks are' end) || ' past the due date', 'Open Owner Command > Tasks to see which.', 'warn', 'chief', 'db', jsonb_build_object('count', n));
  end if;
  select count(*) into n from public.command_tasks where source = 'captain' and status = 'open' and created_at < p_now - interval '72 hours';
  if n > 0 then
    perform public._command_find(p_now, 'tasks_stale', '', n || ' automatic ' || (case when n = 1 then 'task has' else 'tasks have' end) || ' not moved for 3 days', 'Mark them done, cancel them, or snooze the finding.', 'info', 'chief', 'db', jsonb_build_object('count', n));
  end if;
end $$;

-- ---------------------------------------------------------------- the website officers (answers of the requests sent in the previous round)
create or replace function public._command_watch_fire()
returns void language plpgsql security definer set search_path = public as $$
declare w record; rid bigint;
begin
  for w in select * from public.command_watch where enabled loop
    begin
      select net.http_get(url := w.url,
        headers := jsonb_build_object('User-Agent', 'FYNZA-Watch/1.0', 'Accept', case w.kind when 'github_release' then 'application/vnd.github+json' else 'text/html' end),
        timeout_milliseconds := 8000) into rid;
      update public.command_watch set req_id = rid, fired_at = clock_timestamp() where id = w.id;
    exception when others then
      update public.command_watch set last_note = 'Could not send the check: ' || left(sqlerrm, 120) where id = w.id;
    end;
  end loop;
end $$;

create or replace function public._command_watch_collect(p_now timestamptz)
returns void language plpgsql security definer set search_path = public as $$
declare w record; resp record; ok boolean; note text; j jsonb; a jsonb; sz numeric; c text; unknown boolean; got boolean; v_status int;
begin
  for w in select * from public.command_watch where enabled and req_id is not null and fired_at is not null and (last_checked is null or last_checked < fired_at) loop
    select * into resp from net._http_response where id = w.req_id;
    got := found;
    if not got and w.fired_at >= p_now - interval '10 minutes' then continue; end if;
    ok := false; unknown := false; note := '';
    if not got then note := 'No answer was received for the check.';
    elsif resp.timed_out then note := 'The site did not answer in time.';
    elsif resp.error_msg is not null then note := 'Connection problem: ' || left(resp.error_msg, 100);
    elsif w.kind = 'page' then
      c := coalesce(resp.content, '');
      if resp.status_code between 200 and 399 then
        if w.expect is not null and position(w.expect in c) = 0 then note := 'The page opened, but "' || w.expect || '" was not found on it.';
        else ok := true; note := 'Answered HTTP ' || resp.status_code || '.'; end if;
      else note := 'The site answered HTTP ' || resp.status_code || '.'; end if;
    elsif w.kind = 'github_release' then
      if resp.status_code in (403, 429) then unknown := true; note := 'GitHub limit reached, will check again.';
      elsif resp.status_code = 200 then
        begin
          j := coalesce(resp.content, '{}')::jsonb;
          a := jsonb_path_query_first(j, '$.assets[*] ? (@.name == "FYNZA.apk")');
          if a is null then note := 'The newest release has no FYNZA.apk file.';
          else
            sz := coalesce((a->>'size')::numeric, 0);
            if sz < 1000000 then note := 'FYNZA.apk is too small (' || sz || ' bytes).';
            else ok := true; note := coalesce(j->>'tag_name', 'release') || ': FYNZA.apk ' || round(sz / 1048576.0, 1) || ' MB'; end if;
          end if;
        exception when others then note := 'The answer from GitHub could not be read.'; end;
      else note := 'GitHub answered HTTP ' || resp.status_code || '.'; end if;
    end if;

    if got then v_status := resp.status_code; else v_status := null; end if;
    update public.command_watch set last_status = v_status, last_note = note, last_checked = p_now,
      last_ok = case when unknown then last_ok else ok end, last_ok_at = case when ok then p_now else last_ok_at end where id = w.id;
    if unknown then continue; end if;

    if w.kind = 'github_release' then
      if ok then perform public._command_close_key(p_now, 'apk_bad:' || w.id);
      else perform public._command_find(p_now, 'apk_bad', w.id, w.label || ' has a problem', note, 'high', w.expert_key, 'web', jsonb_build_object('url', w.url)); end if;
    else
      if ok then perform public._command_close_key(p_now, 'web_down:' || w.id);
      else perform public._command_find(p_now, 'web_down', w.id, w.label || ' is not working', note, 'high', w.expert_key, 'web', jsonb_build_object('url', w.url)); end if;
    end if;

    if w.kind = 'page' and ok then
      if 'title' in (select unnest(w.checks)) then
        if c ~* '<title>[^<]{3,}</title>' then perform public._command_close_key(p_now, 'web_seo:' || w.id || ':title');
        else perform public._command_find(p_now, 'web_seo', w.id || ':title', w.label || ' has no page title', 'Search engines and browser tabs need a title.', 'warn', 'seo', 'web', '{}'::jsonb); end if;
      end if;
      if 'description' in (select unnest(w.checks)) then
        if c ~* '<meta[^>]+name=.description' then perform public._command_close_key(p_now, 'web_seo:' || w.id || ':description');
        else perform public._command_find(p_now, 'web_seo', w.id || ':description', w.label || ' has no search description', 'Add a short description so search results show a good text.', 'warn', 'seo', 'web', '{}'::jsonb); end if;
      end if;
      if 'viewport' in (select unnest(w.checks)) then
        if c ~* '<meta[^>]+name=.viewport' then perform public._command_close_key(p_now, 'web_mobile:' || w.id);
        else perform public._command_find(p_now, 'web_mobile', w.id, w.label || ' is not set up for phone screens', 'The page has no viewport tag, so phones may show it too small.', 'warn', 'uiux', 'web', '{}'::jsonb); end if;
      end if;
      if 'privacy' in (select unnest(w.checks)) then
        if c ~* 'privacy' then perform public._command_close_key(p_now, 'web_policy:' || w.id);
        else perform public._command_find(p_now, 'web_policy', w.id, w.label || ' has no Privacy Policy link', 'Google Play and users expect a Privacy Policy. The Legal minister can write a draft; a lawyer must check it.', 'warn', 'legal', 'web', '{}'::jsonb); end if;
      end if;
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------- Captain (prime minister): re-check and daily report
create or replace function public._command_captain(p_now timestamptz)
returns int language plpgsql security definer set search_path = public as $$
declare reopened int; o int; h int; w int; i int; done_since int; pend int; web_txt text; rep_n int;
begin
  -- a task marked done while the check still finds the problem is reopened (at most once per 24 hours per task)
  with u as (
    update public.command_tasks t set status = 'open', done_at = null, verdict = 'fix',
      review = 'Captain: this was marked done, but the check still finds the problem.', reviewed_at = p_now
    from public.command_findings f
    where f.task_id = t.id and f.status = 'open' and t.status = 'done' and t.source = 'captain'
      and (f.snoozed_until is null or f.snoozed_until < p_now)
      and (t.reviewed_at is null or t.reviewed_at < p_now - interval '24 hours')
    returning 1)
  select count(*) into reopened from u;

  -- one report per day
  if not exists (select 1 from public.command_reviews where created_at > p_now - interval '24 hours' and summary like 'Cabinet report (automatic)%') then
    select count(*) filter (where severity = 'high'), count(*) filter (where severity = 'warn'), count(*) filter (where severity = 'info') into h, w, i
      from public.command_findings where status = 'open' and (snoozed_until is null or snoozed_until < p_now);
    o := h + w + i;
    select count(*) into pend from public.command_actions where status = 'proposed';
    select count(*) into done_since from public.command_findings where status = 'resolved' and resolved_at > p_now - interval '24 hours';
    select string_agg(label || ': ' || case when last_ok is null then 'not checked yet' when last_ok then 'OK' else 'PROBLEM' end, '; ' order by id) into web_txt from public.command_watch where enabled;
    delete from public.command_reviews where id not in (select id from public.command_reviews order by created_at desc limit 250);
    insert into public.command_reviews (summary, flags) values (
      'Cabinet report (automatic)' || E'\n' ||
      'Open problems: ' || o || ' (high ' || h || ', warning ' || w || ', info ' || i || ')' || E'\n' ||
      'Waiting for your OK: ' || pend || E'\n' ||
      'Solved and re-checked in the last 24 hours: ' || done_since || E'\n' ||
      'Tasks reopened by the Captain just now: ' || reopened || E'\n' ||
      'Websites: ' || coalesce(web_txt, 'none') || E'\n' ||
      'This report is made by the system from real records. It does not use AI.', h + w);
  end if;
  return reopened;
end $$;

-- ---------------------------------------------------------------- the cycle (runs every 15 minutes by itself, and when the owner taps "Check now")
create or replace function public._command_cycle(p_by text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_now timestamptz := clock_timestamp(); n_new int; n_res int := 0; n_reopen int := 0; n_open int; n_pend int; err text;
begin
  perform pg_advisory_xact_lock(hashtext('fynza_command_cycle'));
  begin perform public._command_watch_collect(v_now); exception when others then err := 'web: ' || left(sqlerrm, 200); end;
  begin
    perform public._command_scan_db(v_now);
    n_res := public._command_close_unseen(v_now, 'db');   -- only after a COMPLETE scan, so a failed scan never closes problems by mistake
  exception when others then err := coalesce(err || ' | ', '') || 'scan: ' || left(sqlerrm, 200); end;
  begin n_reopen := public._command_captain(v_now); exception when others then n_reopen := 0; err := coalesce(err || ' | ', '') || 'captain: ' || left(sqlerrm, 200); end;
  select count(*) into n_new from public.command_findings where first_seen >= v_now;
  select count(*) into n_open from public.command_findings where status = 'open';
  select count(*) into n_pend from public.command_actions where status = 'proposed';

  update public.command_officers o set
    last_run = case o.kind when 'web' then (select max(last_checked) from public.command_watch where enabled) else v_now end,
    last_found = case o.key when 'recheck' then n_reopen when 'cabinet_report' then null else (select count(*) from public.command_findings f where f.rule = o.key and f.status = 'open') end,
    last_note = case o.key when 'recheck' then 'Reopened ' || n_reopen || ' task(s) in the last round.' else o.last_note end
  where true;

  perform public._command_watch_fire();
  insert into public.command_runs (run_by, new_findings, resolved_findings, reopened_tasks, open_findings, pending_actions, error) values (left(p_by, 20), n_new, n_res, n_reopen, n_open, n_pend, err);
  delete from public.command_runs where id not in (select id from public.command_runs order by id desc limit 200);
  delete from public.command_findings where status = 'resolved' and resolved_at < v_now - interval '90 days';
  return jsonb_build_object('new', n_new, 'resolved', n_res, 'reopened', n_reopen, 'open', n_open, 'pending', n_pend, 'at', v_now, 'error', err);
end $$;

revoke all on function public._command_find(timestamptz, text, text, text, text, text, text, text, jsonb) from public, anon, authenticated;
revoke all on function public._command_propose(timestamptz, uuid, text, text, text, jsonb, text, text) from public, anon, authenticated;
revoke all on function public._command_close_ids(timestamptz, uuid[]) from public, anon, authenticated;
revoke all on function public._command_close_unseen(timestamptz, text) from public, anon, authenticated;
revoke all on function public._command_close_key(timestamptz, text) from public, anon, authenticated;
revoke all on function public._command_scan_db(timestamptz) from public, anon, authenticated;
revoke all on function public._command_watch_fire() from public, anon, authenticated;
revoke all on function public._command_watch_collect(timestamptz) from public, anon, authenticated;
revoke all on function public._command_captain(timestamptz) from public, anon, authenticated;
revoke all on function public._command_cycle(text) from public, anon, authenticated;

-- ---------------------------------------------------------------- owner-only functions the app calls
create or replace function public.command_run_now()
returns jsonb language plpgsql security definer set search_path = public as $$
declare last_at timestamptz;
begin
  if not public.command_is_owner() then raise exception 'Not allowed.'; end if;
  select max(at) into last_at from public.command_runs;
  if last_at is not null and last_at > clock_timestamp() - interval '10 seconds' then
    return jsonb_build_object('throttled', true, 'at', last_at);
  end if;
  return public._command_cycle('owner');
end $$;

create or replace function public.command_finding_snooze(p_id uuid, p_days int)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.command_is_owner() then raise exception 'Not allowed.'; end if;
  if p_days is null or p_days < 0 or p_days > 90 then raise exception 'Choose 0 to 90 days.'; end if;
  update public.command_findings set snoozed_until = case when p_days = 0 then null else now() + make_interval(days => p_days) end where id = p_id;
end $$;

-- Approve or reject a waiting request. Nothing is done before this call. Only 3 kinds of action exist, each one uses the normal Admin function (so it is also written to the admin log).
create or replace function public.command_action_decide(p_id uuid, p_approve boolean)
returns text language plpgsql security definer set search_path = public as $$
declare a public.command_actions%rowtype; u uuid; role_ text; k text; tg text;
begin
  if not public.command_is_owner() then raise exception 'Not allowed.'; end if;
  select * into a from public.command_actions where id = p_id for update;
  if not found or a.status <> 'proposed' then raise exception 'This request is no longer waiting.'; end if;
  if not coalesce(p_approve, false) then
    update public.command_actions set status = 'rejected', result = 'You said no. Nothing was changed.', decided_at = now() where id = p_id;
    return 'rejected';
  end if;
  begin
    if a.kind = 'ban_user' then
      u := (a.params->>'user')::uuid;
      select role into role_ from public.profiles where id = u;
      if not found then raise exception 'That account no longer exists.'; end if;
      if coalesce(role_, 'user') in ('admin','moderator') or u = auth.uid() or u = '00000000-0000-4000-8000-00000000f1a0' then raise exception 'Admin and official accounts cannot be banned here.'; end if;
      perform public.admin_set_ban(u, true, 'Owner Command: approved by the owner');
    elsif a.kind = 'remove_content' then
      k := a.params->>'kind'; tg := a.params->>'target';
      if k not in ('post','comment','reel','reel_comment','listing') or tg !~* '^[0-9a-f-]{36}$' then raise exception 'This kind of content cannot be removed here.'; end if;
      perform public.admin_remove_content(k, tg, 'Owner Command: approved by the owner');
    elsif a.kind = 'resolve_report' then
      perform public.admin_resolve_report((a.params->>'report')::uuid, case when a.params->>'status' = 'dismissed' then 'dismissed' else 'resolved' end, 'Owner Command: approved by the owner');
    else raise exception 'Unknown action.'; end if;
    update public.command_actions set status = 'done', result = 'Done.', decided_at = now() where id = p_id;
    return 'done';
  exception when others then
    update public.command_actions set status = 'failed', result = left('Could not do it: ' || sqlerrm, 300), decided_at = now() where id = p_id;
    return 'failed';
  end;
end $$;

revoke all on function public.command_run_now() from public, anon;
revoke all on function public.command_finding_snooze(uuid, int) from public, anon;
revoke all on function public.command_action_decide(uuid, boolean) from public, anon;
grant execute on function public.command_run_now() to authenticated;
grant execute on function public.command_finding_snooze(uuid, int) to authenticated;
grant execute on function public.command_action_decide(uuid, boolean) to authenticated;
