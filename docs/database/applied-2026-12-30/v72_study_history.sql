-- v72 (2026-12-30): Study timer history can be kept in your FYNZA account (it used to live on one phone only).
-- Additive: one new table (own rows only), RLS, a 500-row cap per person. Nothing existing is changed.
-- The app still works without it: if the table or the internet is missing, history stays on the phone as before.
-- Rollback: v72_ROLLBACK.sql
create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  finished_at timestamptz not null,
  mins int not null check (mins between 1 and 240),
  label text not null check (label in ('Focus','Break')),
  created_at timestamptz not null default now(),
  unique (user_id, finished_at)
);
create index if not exists study_sessions_user_idx on public.study_sessions (user_id, finished_at desc);
alter table public.study_sessions enable row level security;
drop policy if exists study_sessions_select on public.study_sessions;
drop policy if exists study_sessions_insert on public.study_sessions;
drop policy if exists study_sessions_delete on public.study_sessions;
create policy study_sessions_select on public.study_sessions for select to authenticated using (user_id = auth.uid());
create policy study_sessions_insert on public.study_sessions for insert to authenticated
  with check (user_id = auth.uid() and finished_at <= now() + interval '5 minutes' and finished_at > now() - interval '400 days');
create policy study_sessions_delete on public.study_sessions for delete to authenticated using (user_id = auth.uid());
revoke all on public.study_sessions from public, anon, authenticated;
grant select, insert, delete on public.study_sessions to authenticated;

create or replace function public.study_sessions_cap() returns trigger language plpgsql set search_path to 'public' as $function$
begin
  if (select count(*) from public.study_sessions where user_id = new.user_id) >= 500 then
    raise exception 'Study history is full (500 sessions). Clear it first.' using errcode = 'P0001';
  end if;
  return new;
end $function$;
drop trigger if exists study_sessions_cap on public.study_sessions;
create trigger study_sessions_cap before insert on public.study_sessions for each row execute function public.study_sessions_cap();
