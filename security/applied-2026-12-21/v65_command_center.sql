-- v65 (2026-12-21): Owner-only "Command Center" (AI expert team). ALL NEW objects, nothing existing is changed.
-- Access = a single claimed owner account that ALSO passes the existing is_admin_session() check (server side).
-- Nobody else (including other admins, anon, normal users) can read or write any of these tables.

create table if not exists public.command_owner (
  singleton  boolean primary key default true check (singleton),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  claimed_at timestamptz not null default now()
);

create or replace function public.command_is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null
     and exists (select 1 from public.command_owner o where o.user_id = auth.uid())
     and public.is_admin_session();
$$;

create table if not exists public.command_experts (
  id         uuid primary key default gen_random_uuid(),
  key        text unique check (key is null or key ~ '^[a-z0-9_]{2,40}$'),
  name       text not null check (char_length(name) between 1 and 60),
  role       text not null default '' check (char_length(role) <= 160),
  notes      text not null default '' check (char_length(notes) <= 1500),
  status     text not null default 'active' check (status in ('active','paused')),
  sort       int  not null default 100,
  created_at timestamptz not null default now()
);

create table if not exists public.command_tasks (
  id         uuid primary key default gen_random_uuid(),
  expert_id  uuid not null references public.command_experts(id) on delete cascade,
  title      text not null check (char_length(title) between 1 and 1500),
  status     text not null default 'open' check (status in ('open','ready','done','cancelled')),
  result     text not null default '' check (char_length(result) <= 20000),
  error      text check (error is null or char_length(error) <= 400),
  created_at timestamptz not null default now(),
  done_at    timestamptz
);
create index if not exists command_tasks_expert_idx on public.command_tasks (expert_id, created_at desc);

create table if not exists public.command_messages (
  id         uuid primary key default gen_random_uuid(),
  expert_id  uuid not null references public.command_experts(id) on delete cascade,
  role       text not null check (role in ('user','assistant')),
  content    text not null check (char_length(content) between 1 and 20000),
  created_at timestamptz not null default now()
);
create index if not exists command_messages_expert_idx on public.command_messages (expert_id, created_at desc);

create table if not exists public.command_decisions (
  id         uuid primary key default gen_random_uuid(),
  title      text not null check (char_length(title) between 1 and 200),
  note       text not null default '' check (char_length(note) <= 2000),
  decided_on date not null default current_date,
  created_at timestamptz not null default now()
);

create table if not exists public.command_usage (
  day date primary key,
  n   int not null default 0
);

-- size caps (so nothing can grow without limit)
create or replace function public.command_caps() returns trigger
language plpgsql security definer set search_path = public as $$
declare lim int; c int;
begin
  lim := case tg_table_name when 'command_experts' then 40 when 'command_tasks' then 2000 when 'command_messages' then 5000 when 'command_decisions' then 1000 else 1000 end;
  execute format('select count(*) from public.%I', tg_table_name) into c;
  if c >= lim then raise exception 'Limit reached (% rows).', lim; end if;
  return new;
end $$;
drop trigger if exists command_experts_cap on public.command_experts;
create trigger command_experts_cap before insert on public.command_experts for each row execute function public.command_caps();
drop trigger if exists command_tasks_cap on public.command_tasks;
create trigger command_tasks_cap before insert on public.command_tasks for each row execute function public.command_caps();
drop trigger if exists command_messages_cap on public.command_messages;
create trigger command_messages_cap before insert on public.command_messages for each row execute function public.command_caps();
drop trigger if exists command_decisions_cap on public.command_decisions;
create trigger command_decisions_cap before insert on public.command_decisions for each row execute function public.command_caps();

-- RLS: owner only, everything else denied
alter table public.command_owner     enable row level security;
alter table public.command_experts   enable row level security;
alter table public.command_tasks     enable row level security;
alter table public.command_messages  enable row level security;
alter table public.command_decisions enable row level security;
alter table public.command_usage     enable row level security;

drop policy if exists command_experts_owner on public.command_experts;
create policy command_experts_owner on public.command_experts for all to authenticated using (public.command_is_owner()) with check (public.command_is_owner());
drop policy if exists command_tasks_owner on public.command_tasks;
create policy command_tasks_owner on public.command_tasks for all to authenticated using (public.command_is_owner()) with check (public.command_is_owner());
drop policy if exists command_messages_owner on public.command_messages;
create policy command_messages_owner on public.command_messages for all to authenticated using (public.command_is_owner()) with check (public.command_is_owner());
drop policy if exists command_decisions_owner on public.command_decisions;
create policy command_decisions_owner on public.command_decisions for all to authenticated using (public.command_is_owner()) with check (public.command_is_owner());
-- command_owner and command_usage: no policy at all = no direct access; only the functions below touch them.

revoke all on public.command_owner, public.command_experts, public.command_tasks, public.command_messages, public.command_decisions, public.command_usage from anon, public;
revoke all on public.command_owner, public.command_usage from authenticated;
grant select, insert, update, delete on public.command_experts, public.command_tasks, public.command_messages, public.command_decisions to authenticated;

-- what the app may ask: 'owner' | 'can_claim' | 'none' (never reveals more)
create or replace function public.command_state() returns text
language sql stable security definer set search_path = public as $$
  select case
    when auth.uid() is null then 'none'
    when public.command_is_owner() then 'owner'
    when not exists (select 1 from public.command_owner) and public.is_admin_session() then 'can_claim'
    else 'none' end;
$$;

create or replace function public.command_seed_default() returns int
language plpgsql security definer set search_path = public as $$
declare n int := 0;
begin
  if not public.command_is_owner() then raise exception 'Not allowed.'; end if;
  with d(k, nm, rl, s) as (values
    ('chief',     'Chief of Staff',               'Keeps the whole team on track and writes status reports', 1),
    ('assistant', 'Personal Assistant',           'Daily plan, reminders, drafts of messages and emails', 2),
    ('product',   'Product & Roadmap Expert',     'Decides what to build next and in what order', 3),
    ('uiux',      'UI/UX Expert',                 'Screens, flows and simple, clear design', 4),
    ('qa',        'App QA & Bug Triage Expert',   'Test checklists and bug reports', 5),
    ('security',  'Security & Privacy Reviewer',  'Reviews risks and privacy; gives a checklist (not a guarantee)', 6),
    ('growth',    'Growth & Marketing Expert',    'Launch plans, campaigns and community growth', 7),
    ('seo',       'SEO Expert',                   'Search keywords, page titles and content ideas', 8),
    ('ads',       'Ads Expert',                   'Ad plans and budgets for later (ads are OFF in the app now)', 9),
    ('social',    'Social Media Content Expert',  'Posts, captions and content calendars', 10),
    ('support',   'Customer Support Expert',      'Replies to users, FAQs and help articles', 11),
    ('community', 'Community Moderation Lead',    'Community rules, report handling and safety guidelines', 12),
    ('web',       'Website & Hosting Expert',     'Website, domain, hosting and speed', 13),
    ('legal',     'Legal & Policy Drafts',        'Draft policies and terms (needs a real lawyer to check)', 14),
    ('finance',   'Finance & Pricing Planner',    'Costs, pricing ideas and simple budgets (planning only)', 15)
  ), ins as (
    insert into public.command_experts(key, name, role, sort)
    select k, nm, rl, s from d on conflict (key) do nothing returning 1
  ) select count(*) into n from ins;
  return n;
end $$;

create or replace function public.command_claim() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.is_admin_session() then raise exception 'Admin sign-in required.'; end if;
  if exists (select 1 from public.command_owner) then raise exception 'Already claimed.'; end if;
  insert into public.command_owner(user_id) values (auth.uid());
  perform public.command_seed_default();
end $$;

create or replace function public.command_release() returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.command_is_owner() then raise exception 'Not allowed.'; end if;
  delete from public.command_owner;
end $$;

-- AI calls per day (owner only). Returns false when the daily limit is used up.
create or replace function public.command_take_quota(p_limit int default 80) returns boolean
language plpgsql security definer set search_path = public as $$
declare c int;
begin
  if not public.command_is_owner() then raise exception 'Not allowed.'; end if;
  insert into public.command_usage(day, n) values ((now() at time zone 'utc')::date, 1)
    on conflict (day) do update set n = public.command_usage.n + 1 returning n into c;
  delete from public.command_usage where day < (now() at time zone 'utc')::date - 14;
  return c <= greatest(1, least(p_limit, 500));
end $$;

revoke all on function public.command_is_owner(), public.command_state(), public.command_seed_default(), public.command_claim(), public.command_release(), public.command_take_quota(int) from public, anon;
grant execute on function public.command_is_owner(), public.command_state(), public.command_seed_default(), public.command_claim(), public.command_release(), public.command_take_quota(int) to authenticated;

revoke all on function public.command_caps() from public, anon, authenticated;  -- (applied as v65b) trigger function is not callable by users
