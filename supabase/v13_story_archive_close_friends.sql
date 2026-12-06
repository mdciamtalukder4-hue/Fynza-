-- v13: story archive (author sees own old stories) + close friends audience. Already applied to the live project.
alter table public.stories add column if not exists audience text not null default 'all' check (audience in ('all','close'));
create table if not exists public.close_friends (
  owner_id uuid not null references auth.users(id) on delete cascade,
  friend_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, friend_id), check (owner_id <> friend_id));
alter table public.close_friends enable row level security;
drop policy if exists cf_select on public.close_friends;
create policy cf_select on public.close_friends for select to authenticated using (owner_id = auth.uid());
drop policy if exists cf_insert on public.close_friends;
create policy cf_insert on public.close_friends for insert to authenticated with check (owner_id = auth.uid() and public.is_friend(auth.uid(), friend_id));
drop policy if exists cf_delete on public.close_friends;
create policy cf_delete on public.close_friends for delete to authenticated using (owner_id = auth.uid());
create or replace function public.is_close_friend(owner uuid, viewer uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.close_friends c where c.owner_id = owner and c.friend_id = viewer) $$;
revoke all on function public.is_close_friend(uuid, uuid) from public, anon;
grant execute on function public.is_close_friend(uuid, uuid) to authenticated;
drop policy if exists stories_select on public.stories;
create policy stories_select on public.stories for select to authenticated using (
  author_id = auth.uid() or (created_at > now() - interval '24 hours' and not public.is_blocked(auth.uid(), author_id)
  and (audience = 'all' or public.is_close_friend(author_id, auth.uid()))));
create index if not exists stories_author_created_idx on public.stories (author_id, created_at desc);
