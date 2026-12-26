-- v68 (2026-12-26): Courses, Book Club, Boards and Expert Directory on the existing community framework.
-- Everything is made by FYNZA members themselves. No content is pre-filled, nothing is "verified" by FYNZA.
-- Additive only: no table is dropped, no row is changed. Old kinds behave exactly as before.
-- Backup of the pre-v68 function bodies: BACKUP_v68_comm_functions_before.sql (re-run it + v68_ROLLBACK.sql to undo).

-- 1) allow the new kinds (constraints are widened, never narrowed)
alter table public.community_items drop constraint community_items_kind_check;
alter table public.community_items add constraint community_items_kind_check check (kind = any (array['help','decision','project','portfolio','collab','gtask','gnote','gmeeting','debate','skill','request','course','bookclub','board','expert']));
alter table public.community_entries drop constraint community_entries_kind_check;
alter table public.community_entries add constraint community_entries_kind_check check (kind = any (array['answer','vote','update','join','lesson','done','card']));
create unique index if not exists community_one_done on public.community_entries (item_id, author_id, choice) where kind = 'done';
create unique index if not exists community_one_lesson on public.community_entries (item_id, choice) where kind = 'lesson';
create unique index if not exists community_one_expert on public.community_items (author_id) where kind = 'expert';

-- 2) helpers (not callable from the app; only from the functions below)
create or replace function public.comm_clean_meta(p_kind text, p_meta jsonb)
 returns jsonb language plpgsql immutable set search_path to 'public' as $function$
declare m jsonb := coalesce(p_meta, '{}'::jsonb); o jsonb := '{}'::jsonb; arr text[] := '{}'; c jsonb; s text; t text;
begin
  if jsonb_typeof(m) <> 'object' then m := '{}'::jsonb; end if;
  if p_kind = 'course' then
    s := left(btrim(coalesce(m->>'topic','')), 60); if s <> '' then o := o || jsonb_build_object('topic', s); end if;
    s := coalesce(m->>'level',''); if s in ('beginner','intermediate','advanced') then o := o || jsonb_build_object('level', s); end if;
  elsif p_kind = 'bookclub' then
    s := left(btrim(coalesce(m->>'book','')), 120); if char_length(s) < 2 then raise exception 'Write the book title'; end if;
    o := jsonb_build_object('book', s);
    s := left(btrim(coalesce(m->>'writer','')), 80); if s <> '' then o := o || jsonb_build_object('writer', s); end if;
    s := left(btrim(coalesce(m->>'pace','')), 60); if s <> '' then o := o || jsonb_build_object('pace', s); end if;
    s := left(btrim(coalesce(m->>'next','')), 120); if s <> '' then o := o || jsonb_build_object('next', s); end if;
  elsif p_kind = 'board' then
    if jsonb_typeof(m->'columns') = 'array' then
      for c in select * from jsonb_array_elements(m->'columns') loop
        if jsonb_typeof(c) = 'string' then t := left(btrim(c #>> '{}'), 24); if t <> '' then arr := arr || t; end if; end if;
      end loop;
    end if;
    if cardinality(arr) = 0 then arr := array['To do','Doing','Done']; end if;
    if cardinality(arr) < 2 or cardinality(arr) > 5 then raise exception 'A board needs 2 to 5 columns'; end if;
    o := jsonb_build_object('columns', to_jsonb(arr));
  elsif p_kind = 'expert' then
    s := left(btrim(coalesce(m->>'field','')), 60); if char_length(s) < 2 then raise exception 'Write your field of knowledge'; end if;
    o := jsonb_build_object('field', s);
    s := left(btrim(coalesce(m->>'languages','')), 60); if s <> '' then o := o || jsonb_build_object('languages', s); end if;
    s := left(btrim(coalesce(m->>'availability','')), 60); if s <> '' then o := o || jsonb_build_object('availability', s); end if;
    s := btrim(coalesce(m->>'link',''));
    if s <> '' then
      if char_length(s) > 200 or s !~ '^https://[^[:space:]<>"'']+$' then raise exception 'Link must start with https:// (200 characters at most)'; end if;
      o := o || jsonb_build_object('link', s);
    end if;
  end if;
  return o;
end $function$;

create or replace function public.comm_board_member(it community_items)
 returns boolean language sql stable security definer set search_path to 'public' as $function$
  select auth.uid() is not null and (
    it.author_id = auth.uid()
    or (it.group_id is not null and public.is_group_member(it.group_id, auth.uid()))
    or exists(select 1 from community_entries e where e.item_id = it.id and e.kind = 'join' and e.author_id = auth.uid()));
$function$;

-- what the "entries" number on a list card means for each kind (blocked people never counted)
create or replace function public.comm_count(it community_items)
 returns bigint language sql stable security definer set search_path to 'public' as $function$
  select case when it.kind = 'course' then count(*) filter (where e.kind = 'lesson')
              when it.kind in ('bookclub','expert') then count(*) filter (where e.kind = 'join')
              when it.kind = 'board' then count(*) filter (where e.kind = 'card')
              else count(*) end
  from community_entries e where e.item_id = it.id
    and not (e.author_id <> auth.uid() and public.is_blocked(auth.uid(), e.author_id));
$function$;

-- 3) list / search / get
create or replace function public.comm_list(p_kind text, p_scope text, p_user uuid default null, p_group uuid default null)
 returns table(id uuid, kind text, title text, body text, meta jsonb, visibility text, status text, created_at timestamptz, author_id uuid, author_name text, author_username text, author_avatar text, entries bigint, mine boolean)
 language sql stable security definer set search_path to 'public' as $function$
  select i.id, i.kind, i.title, i.body, i.meta, i.visibility, i.status, i.created_at,
    i.author_id, p.name, p.username, p.avatar_url,
    public.comm_count(i), (i.author_id = auth.uid())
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
$function$;

create or replace function public.comm_search(p_kind text, p_q text)
 returns table(id uuid, kind text, title text, body text, meta jsonb, visibility text, status text, created_at timestamptz, author_id uuid, author_name text, author_username text, author_avatar text, entries bigint, mine boolean)
 language sql stable security definer set search_path to 'public' as $function$
  with q as (select '%' || replace(replace(replace(left(btrim(coalesce(p_q,'')), 60), '\', '\\'), '%', '\%'), '_', '\_') || '%' as pat, char_length(btrim(coalesce(p_q,''))) as n)
  select i.id, i.kind, i.title, i.body, i.meta, i.visibility, i.status, i.created_at,
    i.author_id, p.name, p.username, p.avatar_url,
    public.comm_count(i), (i.author_id = auth.uid())
  from community_items i join profiles p on p.id = i.author_id, q
  where auth.uid() is not null and q.n >= 2 and i.kind = p_kind
    and i.group_id is null and i.visibility = 'public'
    and coalesce(p.banned,false) = false
    and not (i.author_id <> auth.uid() and public.is_blocked(auth.uid(), i.author_id))
    and (i.title ilike q.pat escape '\' or i.body ilike q.pat escape '\' or p.name ilike q.pat escape '\'
         or coalesce(i.meta->>'field','') ilike q.pat escape '\' or coalesce(i.meta->>'topic','') ilike q.pat escape '\'
         or coalesce(i.meta->>'book','') ilike q.pat escape '\' or coalesce(i.meta->>'writer','') ilike q.pat escape '\')
  order by i.created_at desc limit 60;
$function$;

create or replace function public.comm_get(p_id uuid)
 returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
declare it community_items; res jsonb;
begin
  if auth.uid() is null then raise exception 'Not logged in'; end if;
  select * into it from community_items where id = p_id;
  if not found or not public.comm_can_see(it) then raise exception 'Not found'; end if;
  select jsonb_build_object(
    'item', to_jsonb(it) || jsonb_build_object('author_name', (select name from profiles where id = it.author_id), 'author_username', (select username from profiles where id = it.author_id), 'responsible_name', (select name from profiles where id = it.responsible_id), 'mine', it.author_id = auth.uid(), 'staff', it.group_id is not null and public.is_group_staff(it.group_id, auth.uid()), 'board_member', public.comm_board_member(it)),
    'entries', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'kind', e.kind, 'body', e.body, 'choice', e.choice, 'accepted', e.accepted, 'created_at', e.created_at, 'author_id', e.author_id, 'author_name', p.name, 'author_username', p.username, 'mine', e.author_id = auth.uid()) order by e.created_at) from community_entries e join profiles p on p.id = e.author_id where e.item_id = p_id and e.kind <> 'vote'
        and (e.kind <> 'done' or e.author_id = auth.uid())
        and (not (it.kind = 'course' and e.kind = 'join') or e.author_id = auth.uid())
        and (e.author_id = auth.uid() or not public.is_blocked(auth.uid(), e.author_id))), '[]'::jsonb),
    'votes', coalesce((select jsonb_object_agg(c::text, n) from (select choice c, count(*) n from community_entries where item_id = p_id and kind = 'vote' group by choice) v), '{}'::jsonb),
    'my_vote', (select choice from community_entries where item_id = p_id and kind = 'vote' and author_id = auth.uid()),
    'joined', exists(select 1 from community_entries where item_id = p_id and kind = 'join' and author_id = auth.uid()),
    'members', (select count(*) from community_entries where item_id = p_id and kind = 'join'),
    'my_done', coalesce((select jsonb_agg(choice order by choice) from community_entries where item_id = p_id and kind = 'done' and author_id = auth.uid()), '[]'::jsonb),
    'done_counts', case when it.author_id = auth.uid() then coalesce((select jsonb_object_agg(c::text, n) from (select choice c, count(*) n from community_entries where item_id = p_id and kind = 'done' group by choice) v), '{}'::jsonb) else '{}'::jsonb end
  ) into res;
  return res;
end $function$;

-- 4) create / edit
create or replace function public.comm_create(p_kind text, p_title text, p_body text, p_meta jsonb, p_visibility text, p_group uuid default null)
 returns uuid language plpgsql security definer set search_path to 'public' as $function$
declare rid uuid; n int; opts jsonb; vis text;
begin
  if auth.uid() is null then raise exception 'Not logged in'; end if;
  if p_kind not in ('help','decision','project','portfolio','collab','gtask','gnote','gmeeting','debate','skill','request','course','bookclub','board','expert') then raise exception 'Unknown type'; end if;
  if p_kind in ('gtask','gnote','gmeeting') and p_group is null then raise exception 'This belongs to a group'; end if;
  if p_kind in ('course','bookclub','expert') and p_group is not null then raise exception 'This cannot belong to a group'; end if;
  if p_group is not null and not public.is_group_member(p_group, auth.uid()) then raise exception 'Join the group first'; end if;
  if p_group is not null and public.group_is_muted(p_group, auth.uid()) then raise exception 'You are muted in this group'; end if;
  if char_length(btrim(coalesce(p_title,''))) < 2 then raise exception 'Title needs at least 2 characters'; end if;
  select count(*) into n from community_items where author_id = auth.uid() and created_at > now() - interval '1 day';
  if n >= 40 then raise exception 'Daily limit reached. Try tomorrow.'; end if;
  select count(*) into n from community_items where author_id = auth.uid();
  if n >= 300 then raise exception 'You have too many items. Delete some first.'; end if;
  if p_kind = 'expert' and exists(select 1 from community_items where author_id = auth.uid() and kind = 'expert') then raise exception 'You already have an expert listing. Edit it instead.'; end if;
  opts := coalesce(p_meta,'{}'::jsonb);
  if p_kind = 'decision' then
    if jsonb_typeof(opts->'options') <> 'array' or jsonb_array_length(opts->'options') < 2 or jsonb_array_length(opts->'options') > 6 then raise exception 'A decision needs 2 to 6 options'; end if;
  end if;
  if p_kind in ('course','bookclub','board','expert') then
    opts := public.comm_clean_meta(p_kind, opts);
  else
    opts := left(opts::text, 2000)::jsonb;
  end if;
  vis := case when p_kind = 'board' and p_visibility = 'private' and p_group is null then 'private'
              when p_kind in ('course','bookclub','board','expert') then 'public'
              when p_visibility = 'private' and p_group is null then 'private' else 'public' end;
  insert into community_items(kind, author_id, title, body, meta, visibility, group_id)
  values (p_kind, auth.uid(), left(btrim(p_title),120), left(coalesce(p_body,''),3000), opts, vis, p_group)
  returning id into rid;
  return rid;
end $function$;

create or replace function public.comm_update(p_id uuid, p_title text, p_body text, p_meta jsonb)
 returns void language plpgsql security definer set search_path to 'public' as $function$
declare it community_items; nm jsonb;
begin
  if auth.uid() is null then raise exception 'Not logged in'; end if;
  select * into it from community_items where id = p_id;
  if not found or it.author_id <> auth.uid() then raise exception 'Only the owner can edit this'; end if;
  if it.kind not in ('course','bookclub','board','expert') then raise exception 'This cannot be edited'; end if;
  if char_length(btrim(coalesce(p_title,''))) < 2 then raise exception 'Title needs at least 2 characters'; end if;
  nm := public.comm_clean_meta(it.kind, p_meta);
  if it.kind = 'board' and jsonb_array_length(nm->'columns') <> jsonb_array_length(it.meta->'columns') then raise exception 'The number of columns cannot change'; end if;
  update community_items set title = left(btrim(p_title),120), body = left(coalesce(p_body,''),3000), meta = nm where id = p_id;
end $function$;

-- 5) add (answer / vote / join / update as before, plus lesson / done / card)
create or replace function public.comm_add(p_id uuid, p_kind text, p_body text, p_choice integer default null)
 returns void language plpgsql security definer set search_path to 'public' as $function$
declare it community_items; n int;
begin
  if auth.uid() is null then raise exception 'Not logged in'; end if;
  select * into it from community_items where id = p_id;
  if not found or not public.comm_can_see(it) then raise exception 'Not found'; end if;
  if it.group_id is not null and public.group_is_muted(it.group_id, auth.uid()) then raise exception 'You are muted in this group'; end if;
  select count(*) into n from community_entries where author_id = auth.uid() and created_at > now() - interval '1 minute';
  if n >= 8 then raise exception 'Slow down a little'; end if;
  if p_kind = 'answer' then
    if it.kind not in ('help','debate','skill','course','bookclub') then raise exception 'This item does not take answers'; end if;
    if it.kind = 'bookclub' and it.author_id <> auth.uid() and not exists(select 1 from community_entries where item_id = p_id and author_id = auth.uid() and kind = 'join') then raise exception 'Join the club to take part in the talk'; end if;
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
    if it.kind not in ('project','collab','request','course','bookclub','board','expert') then raise exception 'This cannot be joined'; end if;
    if it.kind in ('course','bookclub','board','expert') and it.author_id = auth.uid() then raise exception 'This is your own'; end if;
    if it.kind = 'board' and it.group_id is not null then raise exception 'Group members already have access'; end if;
    if it.status <> 'open' then raise exception 'This is closed'; end if;
    insert into community_entries(item_id, author_id, kind) values (p_id, auth.uid(), 'join') on conflict (item_id, author_id) where kind in ('vote','join') do nothing;
  elsif p_kind = 'update' then
    if it.kind in ('gnote','gmeeting','gtask') then
      if it.status <> 'open' and it.kind <> 'gnote' then raise exception 'This is closed'; end if;
    elsif it.kind in ('project','collab','bookclub') then
      if it.author_id <> auth.uid() and not exists(select 1 from community_entries where item_id = p_id and author_id = auth.uid() and kind = 'join') then raise exception 'Join first'; end if;
    else raise exception 'Only projects have updates'; end if;
    if char_length(btrim(coalesce(p_body,''))) < 2 then raise exception 'Write something first'; end if;
    insert into community_entries(item_id, author_id, kind, body) values (p_id, auth.uid(), 'update', left(btrim(p_body),2000));
  elsif p_kind = 'lesson' then
    if it.kind <> 'course' or it.author_id <> auth.uid() then raise exception 'Only the course owner can add lessons'; end if;
    select count(*) into n from community_entries where item_id = p_id and kind = 'lesson';
    if n >= 30 then raise exception 'A course can have up to 30 lessons'; end if;
    if char_length(btrim(coalesce(p_body,''))) < 2 then raise exception 'Write the lesson first'; end if;
    insert into community_entries(item_id, author_id, kind, body, choice) values (p_id, auth.uid(), 'lesson', left(btrim(p_body),2000), n);
  elsif p_kind = 'done' then
    if it.kind <> 'course' then raise exception 'Only courses track progress'; end if;
    if not exists(select 1 from community_entries where item_id = p_id and author_id = auth.uid() and kind = 'join') then raise exception 'Enrol in the course first'; end if;
    if p_choice is null or not exists(select 1 from community_entries where item_id = p_id and kind = 'lesson' and choice = p_choice) then raise exception 'No such lesson'; end if;
    delete from community_entries where item_id = p_id and author_id = auth.uid() and kind = 'done' and choice = p_choice;
    if not found then insert into community_entries(item_id, author_id, kind, choice) values (p_id, auth.uid(), 'done', p_choice); end if;
  elsif p_kind = 'card' then
    if it.kind <> 'board' then raise exception 'Only boards have cards'; end if;
    if not public.comm_board_member(it) then raise exception 'Join the board first'; end if;
    if it.status <> 'open' then raise exception 'This board is closed'; end if;
    if p_choice is null or p_choice < 0 or p_choice >= jsonb_array_length(it.meta->'columns') then raise exception 'Pick a column'; end if;
    if char_length(btrim(coalesce(p_body,''))) < 1 then raise exception 'Write the card first'; end if;
    select count(*) into n from community_entries where item_id = p_id and kind = 'card';
    if n >= 200 then raise exception 'This board is full (200 cards)'; end if;
    insert into community_entries(item_id, author_id, kind, body, choice) values (p_id, auth.uid(), 'card', left(btrim(p_body),500), p_choice);
  else raise exception 'Unknown action'; end if;
end $function$;

-- 6) boards: move a card; courses/boards/clubs: remove an entry
create or replace function public.comm_card_move(p_entry uuid, p_col integer)
 returns void language plpgsql security definer set search_path to 'public' as $function$
declare e community_entries; it community_items;
begin
  if auth.uid() is null then raise exception 'Not logged in'; end if;
  select * into e from community_entries where id = p_entry and kind = 'card';
  if not found then raise exception 'Not found'; end if;
  select * into it from community_items where id = e.item_id;
  if not public.comm_can_see(it) or not public.comm_board_member(it) then raise exception 'Not allowed'; end if;
  if it.group_id is not null and public.group_is_muted(it.group_id, auth.uid()) then raise exception 'You are muted in this group'; end if;
  if it.status <> 'open' then raise exception 'This board is closed'; end if;
  if p_col is null or p_col < 0 or p_col >= jsonb_array_length(it.meta->'columns') then raise exception 'Pick a column'; end if;
  update community_entries set choice = p_col where id = p_entry;
end $function$;

create or replace function public.comm_entry_delete(p_entry uuid)
 returns void language plpgsql security definer set search_path to 'public' as $function$
declare e community_entries; it community_items;
begin
  if auth.uid() is null then raise exception 'Not logged in'; end if;
  select * into e from community_entries where id = p_entry;
  if not found then raise exception 'Not found'; end if;
  select * into it from community_items where id = e.item_id;
  if it.kind not in ('course','bookclub','board') or e.kind not in ('answer','update','card','lesson') then raise exception 'This cannot be removed here'; end if;
  if not (e.author_id = auth.uid() or it.author_id = auth.uid() or (it.group_id is not null and public.is_group_staff(it.group_id, auth.uid()))) then raise exception 'Not allowed'; end if;
  if e.kind = 'lesson' then
    if it.author_id <> auth.uid() then raise exception 'Not allowed'; end if;
    if exists(select 1 from community_entries where item_id = e.item_id and kind = 'lesson' and choice > e.choice) then raise exception 'Only the last lesson can be removed'; end if;
    delete from community_entries where item_id = e.item_id and kind = 'done' and choice = e.choice;
  end if;
  delete from community_entries where id = p_entry;
end $function$;

-- 7) permissions: app users may call the public functions, never anonymous visitors; helpers are internal only
revoke all on function public.comm_clean_meta(text, jsonb) from public, anon, authenticated;
revoke all on function public.comm_board_member(community_items) from public, anon, authenticated;
revoke all on function public.comm_count(community_items) from public, anon, authenticated;
revoke all on function public.comm_search(text, text) from public, anon;
revoke all on function public.comm_update(uuid, text, text, jsonb) from public, anon;
revoke all on function public.comm_card_move(uuid, integer) from public, anon;
revoke all on function public.comm_entry_delete(uuid) from public, anon;
grant execute on function public.comm_search(text, text) to authenticated;
grant execute on function public.comm_update(uuid, text, text, jsonb) to authenticated;
grant execute on function public.comm_card_move(uuid, integer) to authenticated;
grant execute on function public.comm_entry_delete(uuid) to authenticated;
