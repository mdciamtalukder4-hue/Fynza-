-- v64 (2026-12-17): FB-style profile "About" sections (more details) — ADDITIVE ONLY (a new table + 1 new function).
-- Nothing existing is changed except export_my_data(), which now also includes the person's profile details (so "Download my data" is complete).
-- Privacy: only the owner can read/write the table directly; everybody else reads through get_profile_extra(), which applies the per-section
-- visibility (public / friends / only me) and the overall "who can open my About section" setting of profile_details, and returns only whitelisted sections.
create table if not exists public.profile_extra (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  vis jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint profile_extra_data_ok check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 20000),
  constraint profile_extra_vis_ok check (jsonb_typeof(vis) = 'object' and pg_column_size(vis) < 2000)
);
alter table public.profile_extra enable row level security;
revoke all on public.profile_extra from anon, public;
grant select, insert, update, delete on public.profile_extra to authenticated;
drop policy if exists pe_select on public.profile_extra;
drop policy if exists pe_insert on public.profile_extra;
drop policy if exists pe_update on public.profile_extra;
drop policy if exists pe_delete on public.profile_extra;
create policy pe_select on public.profile_extra for select to authenticated using (user_id = auth.uid());
create policy pe_insert on public.profile_extra for insert to authenticated with check (user_id = auth.uid());
create policy pe_update on public.profile_extra for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy pe_delete on public.profile_extra for delete to authenticated using (user_id = auth.uid());

create or replace function public.get_profile_extra(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare
  r public.profile_extra%rowtype; d public.profile_details%rowtype; out jsonb := '{}'::jsonb; k text; lvl text;
begin
  select * into r from public.profile_extra where user_id = p_id;
  if not found then return null; end if;
  if auth.uid() = p_id then return jsonb_build_object('data', r.data, 'vis', r.vis); end if;
  if auth.uid() is null then return null; end if;
  select * into d from public.profile_details where user_id = p_id;
  if found and not public.can_see_level(p_id, d.details_visibility) then return null; end if;
  foreach k in array array['more','workedu','places','contact','family','life'] loop
    lvl := coalesce(r.vis ->> k, case k when 'contact' then 'me' when 'family' then 'friends' else 'public' end);
    if lvl in ('public','friends','me') and public.can_see_level(p_id, lvl) and r.data ? k then
      out := out || jsonb_build_object(k, r.data -> k);
    end if;
  end loop;
  return jsonb_build_object('data', out);
end $$;
revoke all on function public.get_profile_extra(uuid) from public, anon;
grant execute on function public.get_profile_extra(uuid) to authenticated;

create or replace function public.export_my_data() returns jsonb
language plpgsql stable security definer set search_path to 'public' as $function$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'login required'; end if;
  return jsonb_build_object(
    'exported_at', now(),
    'profile', (select to_jsonb(p) from public.profiles p where p.id = me),
    'profile_details', (select to_jsonb(x) from public.profile_details x where x.user_id = me),
    'profile_about', (select to_jsonb(x) from public.profile_extra x where x.user_id = me),
    'settings', (select to_jsonb(s) from public.user_settings s where s.user_id = me),
    'posts', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select id, body, media_url, audience, created_at from public.posts where author_id = me order by created_at desc limit 5000) x),
    'comments', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select id, post_id, body, created_at from public.comments where author_id = me order by created_at desc limit 5000) x),
    'messages_sent', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select id, conversation_id, body, kind, created_at from public.messages where sender_id = me and deleted_at is null order by created_at desc limit 5000) x),
    'friendships', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select * from public.friendships where requester_id = me or addressee_id = me limit 5000) x),
    'follows', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select * from public.follows where follower_id = me limit 5000) x),
    'blocks', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select * from public.blocks where blocker_id = me limit 5000) x),
    'saved_posts', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select * from public.saved_posts where user_id = me limit 5000) x),
    'notifications', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select id, type, text, read, created_at from public.notifications where user_id = me order by created_at desc limit 2000) x),
    'security_events', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select kind, device, created_at from public.security_events where user_id = me order by created_at desc limit 500) x),
    'verification_applications', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from (select id, full_name, doc_type, pay_method, pay_ref, amount, status, created_at from public.verification_applications where user_id = me) x));
end $function$;
