-- Backup of the community functions as they were BEFORE v68 (2026-12-26) = state after v67. Re-run this file (then run v68_ROLLBACK.sql for the rest) to roll v68 back.

CREATE OR REPLACE FUNCTION public.comm_accept(p_id uuid, p_entry uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not exists(select 1 from community_items where id = p_id and author_id = auth.uid() and kind = 'help') then raise exception 'Only the asker can accept an answer'; end if;
  update community_entries set accepted = (id = p_entry) where item_id = p_id and kind = 'answer';
  update community_items set status = 'solved' where id = p_id;
end $function$
;

-- ----
CREATE OR REPLACE FUNCTION public.comm_add(p_id uuid, p_kind text, p_body text, p_choice integer DEFAULT NULL::integer)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare it community_items; n int;
begin
  if auth.uid() is null then raise exception 'Not logged in'; end if;
  select * into it from community_items where id = p_id;
  if not found or not public.comm_can_see(it) then raise exception 'Not found'; end if;
  if it.group_id is not null and public.group_is_muted(it.group_id, auth.uid()) then raise exception 'You are muted in this group'; end if;
  select count(*) into n from community_entries where author_id = auth.uid() and created_at > now() - interval '1 minute';
  if n >= 8 then raise exception 'Slow down a little'; end if;
  if p_kind = 'answer' then
    if it.kind not in ('help','debate','skill') then raise exception 'This item does not take answers'; end if;
    if it.kind = 'debate' and (p_choice is null or p_choice not in (0,1)) then raise exception 'Pick For or Against'; end if;
    if it.status <> 'open' then raise exception 'This question is closed'; end if;
    if char_length(btrim(coalesce(p_body,''))) < 2 then raise exception 'Write an answer first'; end if;
    insert into community_entries(item_id, author_id, kind, body, choice) values (p_id, auth.uid(), 'answer', left(btrim(p_body),2000), case when it.kind = 'debate' then p_choice else null end);
  elsif p_kind = 'vote' then
    if it.kind <> 'decision' then raise exception 'This item has no vote'; end if;
    if it.status <> 'open' then raise exception 'Voting is closed'; end if;
    if p_choice is null or p_choice < 0 or p_choice >= jsonb_array_length(it.meta->'options') then raise exception 'Pick one of the options'; end if;
    insert into community_entries(item_id, author_id, kind, choice) values (p_id, auth.uid(), 'vote', p_choice)
      on conflict (item_id, author_id) where kind in ('vote','join') do update set choice = excluded.choice;
  elsif p_kind = 'join' then
    if it.kind not in ('project','collab','request') then raise exception 'Only projects can be joined'; end if;
    if it.status <> 'open' then raise exception 'This is closed'; end if;
    insert into community_entries(item_id, author_id, kind) values (p_id, auth.uid(), 'join') on conflict (item_id, author_id) where kind in ('vote','join') do nothing;
  elsif p_kind = 'update' then
    if it.kind in ('gnote','gmeeting','gtask') then
      if it.status <> 'open' and it.kind <> 'gnote' then raise exception 'This is closed'; end if;
    elsif it.kind in ('project','collab') then
      if it.author_id <> auth.uid() and not exists(select 1 from community_entries where item_id = p_id and author_id = auth.uid() and kind = 'join') then raise exception 'Join first'; end if;
    else raise exception 'Only projects have updates'; end if;
    if char_length(btrim(coalesce(p_body,''))) < 2 then raise exception 'Write something first'; end if;
    insert into community_entries(item_id, author_id, kind, body) values (p_id, auth.uid(), 'update', left(btrim(p_body),2000));
  else raise exception 'Unknown action'; end if;
end $function$
;

-- ----
CREATE OR REPLACE FUNCTION public.comm_can_see(it community_items)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case when auth.uid() is not null and it.author_id <> auth.uid() and public.is_blocked(auth.uid(), it.author_id) then false
              when it.group_id is not null then public.is_group_member(it.group_id, auth.uid())
              else (it.visibility = 'public' or it.author_id = auth.uid()) end;
$function$
;

-- ----
CREATE OR REPLACE FUNCTION public.comm_create(p_kind text, p_title text, p_body text, p_meta jsonb, p_visibility text, p_group uuid DEFAULT NULL::uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare rid uuid; n int; opts jsonb;
begin
  if auth.uid() is null then raise exception 'Not logged in'; end if;
  if p_kind not in ('help','decision','project','portfolio','collab','gtask','gnote','gmeeting','debate','skill','request') then raise exception 'Unknown type'; end if;
  if p_kind in ('gtask','gnote','gmeeting') and p_group is null then raise exception 'This belongs to a group'; end if;
  if p_group is not null and not public.is_group_member(p_group, auth.uid()) then raise exception 'Join the group first'; end if;
  if p_group is not null and public.group_is_muted(p_group, auth.uid()) then raise exception 'You are muted in this group'; end if;
  if char_length(btrim(coalesce(p_title,''))) < 2 then raise exception 'Title needs at least 2 characters'; end if;
  select count(*) into n from community_items where author_id = auth.uid() and created_at > now() - interval '1 day';
  if n >= 40 then raise exception 'Daily limit reached. Try tomorrow.'; end if;
  select count(*) into n from community_items where author_id = auth.uid();
  if n >= 300 then raise exception 'You have too many items. Delete some first.'; end if;
  opts := coalesce(p_meta,'{}'::jsonb);
  if p_kind = 'decision' then
    if jsonb_typeof(opts->'options') <> 'array' or jsonb_array_length(opts->'options') < 2 or jsonb_array_length(opts->'options') > 6 then raise exception 'A decision needs 2 to 6 options'; end if;
  end if;
  insert into community_items(kind, author_id, title, body, meta, visibility, group_id)
  values (p_kind, auth.uid(), left(btrim(p_title),120), left(coalesce(p_body,''),3000), left(opts::text, 2000)::jsonb, case when p_visibility='private' and p_group is null then 'private' else 'public' end, p_group)
  returning id into rid;
  return rid;
end $function$
;

-- ----
CREATE OR REPLACE FUNCTION public.comm_delete(p_id uuid)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  delete from community_items i where i.id = p_id and (i.author_id = auth.uid() or (i.group_id is not null and public.is_group_staff(i.group_id, auth.uid())));
$function$
;

-- ----
CREATE OR REPLACE FUNCTION public.comm_get(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare it community_items; res jsonb;
begin
  if auth.uid() is null then raise exception 'Not logged in'; end if;
  select * into it from community_items where id = p_id;
  if not found or not public.comm_can_see(it) then raise exception 'Not found'; end if;
  select jsonb_build_object(
    'item', to_jsonb(it) || jsonb_build_object('author_name', (select name from profiles where id = it.author_id), 'author_username', (select username from profiles where id = it.author_id), 'responsible_name', (select name from profiles where id = it.responsible_id), 'mine', it.author_id = auth.uid(), 'staff', it.group_id is not null and public.is_group_staff(it.group_id, auth.uid())),
    'entries', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'kind', e.kind, 'body', e.body, 'choice', e.choice, 'accepted', e.accepted, 'created_at', e.created_at, 'author_id', e.author_id, 'author_name', p.name, 'author_username', p.username, 'mine', e.author_id = auth.uid()) order by e.created_at) from community_entries e join profiles p on p.id = e.author_id where e.item_id = p_id and e.kind <> 'vote' and (e.author_id = auth.uid() or not public.is_blocked(auth.uid(), e.author_id))), '[]'::jsonb),
    'votes', coalesce((select jsonb_object_agg(c::text, n) from (select choice c, count(*) n from community_entries where item_id = p_id and kind = 'vote' group by choice) v), '{}'::jsonb),
    'my_vote', (select choice from community_entries where item_id = p_id and kind = 'vote' and author_id = auth.uid()),
    'joined', exists(select 1 from community_entries where item_id = p_id and kind = 'join' and author_id = auth.uid()),
    'members', (select count(*) from community_entries where item_id = p_id and kind = 'join')
  ) into res;
  return res;
end $function$
;

-- ----
CREATE OR REPLACE FUNCTION public.comm_leave(p_id uuid)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  delete from community_entries where item_id = p_id and author_id = auth.uid() and kind = 'join';
$function$
;

-- ----
CREATE OR REPLACE FUNCTION public.comm_list(p_kind text, p_scope text, p_user uuid DEFAULT NULL::uuid, p_group uuid DEFAULT NULL::uuid)
 RETURNS TABLE(id uuid, kind text, title text, body text, meta jsonb, visibility text, status text, created_at timestamp with time zone, author_id uuid, author_name text, author_username text, author_avatar text, entries bigint, mine boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select i.id, i.kind, i.title, i.body, i.meta, i.visibility, i.status, i.created_at,
    i.author_id, p.name, p.username, p.avatar_url,
    (select count(*) from community_entries e where e.item_id = i.id
       and not (e.author_id <> auth.uid() and public.is_blocked(auth.uid(), e.author_id))), (i.author_id = auth.uid())
  from community_items i join profiles p on p.id = i.author_id
  where auth.uid() is not null and i.kind = p_kind
    and coalesce(p.banned,false) = false
    and not (i.author_id <> auth.uid() and public.is_blocked(auth.uid(), i.author_id))
    and case
      when p_group is not null then i.group_id = p_group and public.is_group_member(p_group, auth.uid())
      when i.group_id is not null then false
      when p_scope = 'mine' then i.author_id = auth.uid()
      when p_scope = 'user' then i.author_id = p_user and (i.visibility = 'public' or i.author_id = auth.uid())
      else i.visibility = 'public' end
  order by i.created_at desc limit 60;
$function$
;

-- ----
CREATE OR REPLACE FUNCTION public.comm_set_status(p_id uuid, p_status text, p_responsible uuid DEFAULT NULL::uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare it community_items; best int; mx int; tie boolean; ok boolean;
begin
  select * into it from community_items where id = p_id;
  if not found then raise exception 'Not found'; end if;
  ok := it.author_id = auth.uid() or (it.group_id is not null and (public.is_group_staff(it.group_id, auth.uid()) or (it.kind = 'gtask' and it.responsible_id = auth.uid())));
  if not ok then raise exception 'Only the owner can change this'; end if;
  if p_responsible is not null and it.group_id is not null and not public.is_group_member(it.group_id, p_responsible) then raise exception 'That person is not in this group'; end if;
  if p_status not in ('open','solved','closed','passed','rejected','done') then raise exception 'Bad status'; end if;
  if it.kind = 'decision' and p_status in ('passed','closed') then
    select max(c) into mx from (select count(*) c from community_entries where item_id = p_id and kind='vote' group by choice) x;
    if mx is null then raise exception 'No votes yet'; end if;
    select choice into best from community_entries where item_id = p_id and kind='vote' group by choice order by count(*) desc, choice limit 1;
    select count(*) > 1 into tie from (select choice from community_entries where item_id = p_id and kind='vote' group by choice having count(*) = mx) t;
    update community_items set status = 'passed', meta = meta || jsonb_build_object('outcome', case when tie then 'Tie' else it.meta->'options'->>best end, 'tie', tie), responsible_id = coalesce(p_responsible, responsible_id) where id = p_id;
  else
    update community_items set status = p_status, responsible_id = coalesce(p_responsible, responsible_id) where id = p_id;
  end if;
end $function$
;
