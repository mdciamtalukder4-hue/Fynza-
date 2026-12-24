-- v66 (2026-12-22): Owner Command - expert duties, assigned tasks, Captain reviewer. Additive (new columns/table on the v65 tables only).

alter table public.command_experts add column if not exists duties text not null default '' check (char_length(duties) <= 2000);

alter table public.command_tasks add column if not exists source text not null default 'owner' check (source in ('owner','plan','captain'));
alter table public.command_tasks add column if not exists priority int not null default 2 check (priority between 1 and 3);
alter table public.command_tasks add column if not exists due_on date;
alter table public.command_tasks add column if not exists review text not null default '' check (char_length(review) <= 4000);
alter table public.command_tasks add column if not exists verdict text check (verdict is null or verdict in ('pass','fix'));
alter table public.command_tasks add column if not exists reviewed_at timestamptz;

create table if not exists public.command_reviews (
  id         uuid primary key default gen_random_uuid(),
  summary    text not null check (char_length(summary) between 1 and 20000),
  flags      int  not null default 0,
  created_at timestamptz not null default now()
);
alter table public.command_reviews enable row level security;
drop policy if exists command_reviews_owner on public.command_reviews;
create policy command_reviews_owner on public.command_reviews for all to authenticated using (public.command_is_owner()) with check (public.command_is_owner());
revoke all on public.command_reviews from anon, public;
grant select, insert, update, delete on public.command_reviews to authenticated;

create or replace function public.command_caps() returns trigger
language plpgsql security definer set search_path = public as $$
declare lim int; c int;
begin
  lim := case tg_table_name when 'command_experts' then 40 when 'command_tasks' then 2000 when 'command_messages' then 5000 when 'command_decisions' then 1000 when 'command_reviews' then 300 else 1000 end;
  execute format('select count(*) from public.%I', tg_table_name) into c;
  if c >= lim then raise exception 'Limit reached (% rows).', lim; end if;
  return new;
end $$;
drop trigger if exists command_reviews_cap on public.command_reviews;
create trigger command_reviews_cap before insert on public.command_reviews for each row execute function public.command_caps();
revoke all on function public.command_caps() from public, anon, authenticated;

-- internal seeding (not callable by anyone: no grants)
create or replace function public._command_seed() returns int
language plpgsql security definer set search_path = public as $$
declare n int := 0;
begin
  with d(k, nm, rl, s, du) as (values
    ('captain',   'Team Captain (Quality Checker)', 'Checks that every expert is doing their work properly', 0, $x$Check every expert's answer for mistakes, invented facts and unsafe claims
Flag tasks that wait too long or have no answer
Check that every expert has duties and real work on record
Write the team review for the owner$x$),
    ('chief',     'Chief of Staff',               'Keeps the whole team on track and writes status reports', 1, $x$Keep a list of what every expert is working on and what is stuck
Write a short status report on request (real numbers only)
Suggest the next 3 actions for the owner
Remind the owner of decisions that are still open$x$),
    ('assistant', 'Personal Assistant',           'Daily plan, reminders, drafts of messages and emails', 2, $x$Plan the owner's day in simple steps that work on a phone
Draft messages and e-mails for the owner
Turn the owner's to-do items into short checklists
Write step-by-step lists for Supabase, Vercel and Google tasks$x$),
    ('product',   'Product & Roadmap Expert',     'Decides what to build next and in what order', 3, $x$Rank the remaining FYNZA features by value, effort and risk
Write a one-page spec for each feature before it is built
Check that new features do not break approved layouts
Keep the roadmap list up to date$x$),
    ('uiux',      'UI/UX Expert',                 'Screens, flows and simple, clear design', 4, $x$Review screens on a phone and list confusing parts
Suggest simple flows and clear English wording
Keep the logo, colours and approved layouts unchanged
Check that buttons are big enough and readable$x$),
    ('qa',        'App QA & Bug Triage Expert',   'Test checklists and bug reports', 5, $x$Write a test checklist for every new APK
Turn bug reports into clear steps, expected and actual result
Keep the list of phone tests that were never done
Re-test fixed bugs$x$),
    ('security',  'Security & Privacy Reviewer',  'Reviews risks and privacy; gives a checklist (not a guarantee)', 6, $x$Review new features for privacy and security risks
Keep a checklist: permissions, secrets, accounts, data export and delete
Say clearly what is verified and what is not (never promise "secure")
Check the Play Store readiness items$x$),
    ('growth',    'Growth & Marketing Expert',    'Launch plans, campaigns and community growth', 7, $x$Plan how to get the first 100 users with no paid ads
Suggest community and creator growth ideas
Write launch-week checklists
Never copy other brands$x$),
    ('seo',       'SEO Expert',                   'Search keywords, page titles and content ideas', 8, $x$Find keywords for the FYNZA website
Write page titles and descriptions
Suggest content ideas for the news page
Check the website for basic SEO problems$x$),
    ('ads',       'Ads Expert',                   'Ad plans and budgets for later (ads are OFF in the app now)', 9, $x$Prepare an ads plan for later (ads are OFF in the app now)
Write ad copy drafts and audience ideas
Suggest a small test budget and what to measure
Never promise results$x$),
    ('social',    'Social Media Content Expert',  'Posts, captions and content calendars', 10, $x$Write a weekly content calendar for the official FYNZA account
Write captions and hashtags
Suggest story and reel ideas
Keep the brand voice friendly and simple$x$),
    ('support',   'Customer Support Expert',      'Replies to users, FAQs and help articles', 11, $x$Write kind replies to user problems
Maintain the FAQ (login, e-mail code, delete account, export data)
Write short help articles
Never promise things the app cannot do$x$),
    ('community', 'Community Moderation Lead',    'Community rules, report handling and safety guidelines', 12, $x$Draft community rules in plain language
Write warning and ban message templates
Define how reports are handled, step by step
Say when a case must go to a real person$x$),
    ('web',       'Website & Hosting Expert',     'Website, domain, hosting and speed', 13, $x$Check the website and the web app for speed and uptime problems
Plan the custom domain and e-mail address
List missing website information the owner must supply (address, phone)
Keep a checklist for each website release$x$),
    ('legal',     'Legal & Policy Drafts',        'Draft policies and terms (needs a real lawyer to check)', 14, $x$Draft the privacy policy and terms (a lawyer must check them)
List which laws may matter for each country
Draft notices for camera and microphone use
Never give a final legal opinion$x$),
    ('finance',   'Finance & Pricing Planner',    'Costs, pricing ideas and simple budgets (planning only)', 15, $x$Keep a list of monthly and yearly costs (Supabase, Vercel, Google Play, domain, e-mail)
Make a simple budget template
Suggest pricing ideas for later (payments are OFF now)
Show assumptions; this is planning, not tax advice$x$)
  ), ins as (
    insert into public.command_experts(key, name, role, sort, duties)
    select k, nm, rl, s, du from d on conflict (key) do nothing returning 1
  ) select count(*) into n from ins;
  -- fill duties that are still empty (never overwrites the owner's own text)
  update public.command_experts e set duties = x.du
  from (values
    ('captain', $x$Check every expert's answer for mistakes, invented facts and unsafe claims
Flag tasks that wait too long or have no answer
Check that every expert has duties and real work on record
Write the team review for the owner$x$),
    ('chief', $x$Keep a list of what every expert is working on and what is stuck
Write a short status report on request (real numbers only)
Suggest the next 3 actions for the owner
Remind the owner of decisions that are still open$x$),
    ('assistant', $x$Plan the owner's day in simple steps that work on a phone
Draft messages and e-mails for the owner
Turn the owner's to-do items into short checklists
Write step-by-step lists for Supabase, Vercel and Google tasks$x$),
    ('product', $x$Rank the remaining FYNZA features by value, effort and risk
Write a one-page spec for each feature before it is built
Check that new features do not break approved layouts
Keep the roadmap list up to date$x$),
    ('uiux', $x$Review screens on a phone and list confusing parts
Suggest simple flows and clear English wording
Keep the logo, colours and approved layouts unchanged
Check that buttons are big enough and readable$x$),
    ('qa', $x$Write a test checklist for every new APK
Turn bug reports into clear steps, expected and actual result
Keep the list of phone tests that were never done
Re-test fixed bugs$x$),
    ('security', $x$Review new features for privacy and security risks
Keep a checklist: permissions, secrets, accounts, data export and delete
Say clearly what is verified and what is not (never promise "secure")
Check the Play Store readiness items$x$),
    ('growth', $x$Plan how to get the first 100 users with no paid ads
Suggest community and creator growth ideas
Write launch-week checklists
Never copy other brands$x$),
    ('seo', $x$Find keywords for the FYNZA website
Write page titles and descriptions
Suggest content ideas for the news page
Check the website for basic SEO problems$x$),
    ('ads', $x$Prepare an ads plan for later (ads are OFF in the app now)
Write ad copy drafts and audience ideas
Suggest a small test budget and what to measure
Never promise results$x$),
    ('social', $x$Write a weekly content calendar for the official FYNZA account
Write captions and hashtags
Suggest story and reel ideas
Keep the brand voice friendly and simple$x$),
    ('support', $x$Write kind replies to user problems
Maintain the FAQ (login, e-mail code, delete account, export data)
Write short help articles
Never promise things the app cannot do$x$),
    ('community', $x$Draft community rules in plain language
Write warning and ban message templates
Define how reports are handled, step by step
Say when a case must go to a real person$x$),
    ('web', $x$Check the website and the web app for speed and uptime problems
Plan the custom domain and e-mail address
List missing website information the owner must supply (address, phone)
Keep a checklist for each website release$x$),
    ('legal', $x$Draft the privacy policy and terms (a lawyer must check them)
List which laws may matter for each country
Draft notices for camera and microphone use
Never give a final legal opinion$x$),
    ('finance', $x$Keep a list of monthly and yearly costs (Supabase, Vercel, Google Play, domain, e-mail)
Make a simple budget template
Suggest pricing ideas for later (payments are OFF now)
Show assumptions; this is planning, not tax advice$x$)
  ) as x(k, du)
  where e.key = x.k and e.duties = '';
  return n;
end $$;
revoke all on function public._command_seed() from public, anon, authenticated;

-- real assigned work (from the project's remaining-work list). Inserted once; never overwrites; skipped when the same title already exists.
create or replace function public._command_seed_plan() returns int
language plpgsql security definer set search_path = public as $$
declare n int := 0;
begin
  with t(k, title, pr) as (values
    ('captain',   'Run the first full team check and tell the owner which experts have no work or no answers yet', 1),
    ('captain',   'Every week: review all answers marked "Answer ready" and flag any invented facts or unsafe claims', 2),
    ('chief',     'Write the first status report for the owner: what is built, what is left, in what order', 1),
    ('chief',     'List the decisions the owner still has to take (account for Owner Command, Gemini key, Firebase, Play account)', 2),
    ('assistant', 'Write a phone-only, step-by-step list for the owner: Supabase e-mail templates, SMTP, Phone provider off, e-mail code switch ON', 1),
    ('assistant', 'Write a simple daily routine for the owner to test the APK and report problems', 3),
    ('product',   'Rank the not-yet-built features: group threads, relationship map, membership journey, Story Send/Share, Trusted devices, Creator Growth tab', 1),
    ('product',   'Write a one-page spec for the Creator Growth tab that uses real data only', 2),
    ('uiux',      'Review the Owner Command screens on a 390px phone and list the 5 most confusing things', 2),
    ('uiux',      'Describe simple screens for Story Send/Share and Trusted devices without changing the logo or colours', 2),
    ('qa',        'Write a phone test checklist for the newest APK: intro video and sound, Fynza Features Explore, Reels picture, Owner Command', 1),
    ('qa',        'List the real-phone tests that were never done (back button, + button, Story reactions, 2 accounts in a Study Room, data export, account delete)', 2),
    ('security',  'Review the plan to hide blocked users'' community items and answers (privacy)', 1),
    ('security',  'List what must be done before a Play Store release: debuggable off, release signing, permissions list, privacy policy', 2),
    ('growth',    'Write a 7-day plan to get the first 100 users with no paid ads', 2),
    ('growth',    'Suggest 5 creator-friendly growth ideas that use only features FYNZA already has', 3),
    ('seo',       'Write keywords, a title and a description for the FYNZA website home page and the launch news page', 2),
    ('ads',       'Plan a small ads test for LATER (ads are OFF now): audience, budget range, what to measure', 3),
    ('social',    'Write a 7-post content calendar for the official FYNZA account', 2),
    ('support',   'Write FAQ answers for: login by e-mail code, forgot password, delete account, export my data', 2),
    ('community', 'Draft FYNZA community rules, 3 warning message templates and a step-by-step report-handling guide', 2),
    ('web',       'Make a checklist to improve website speed and to add the real address and phone (the owner must supply them)', 3),
    ('legal',     'Draft a privacy policy and terms of use for FYNZA in plain English (needs a lawyer to check)', 2),
    ('finance',   'List the monthly and yearly costs of running FYNZA (Supabase, Vercel, domain, e-mail, Google Play one-time fee) with assumptions', 2)
  ), ins as (
    insert into public.command_tasks(expert_id, title, source, priority)
    select e.id, t.title, 'plan', t.pr from t join public.command_experts e on e.key = t.k
    where not exists (select 1 from public.command_tasks x where x.expert_id = e.id and x.title = t.title)
    returning 1
  ) select count(*) into n from ins;
  return n;
end $$;
revoke all on function public._command_seed_plan() from public, anon, authenticated;

create or replace function public.command_seed_default() returns int
language plpgsql security definer set search_path = public as $$
begin
  if not public.command_is_owner() then raise exception 'Not allowed.'; end if;
  return public._command_seed();
end $$;

create or replace function public.command_claim() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.is_admin_session() then raise exception 'Admin sign-in required.'; end if;
  if exists (select 1 from public.command_owner) then raise exception 'Already claimed.'; end if;
  insert into public.command_owner(user_id) values (auth.uid());
  perform public._command_seed();
  perform public._command_seed_plan();
end $$;

-- one-time run for the existing owner (migration runs as the database owner)
select public._command_seed();
select public._command_seed_plan();
