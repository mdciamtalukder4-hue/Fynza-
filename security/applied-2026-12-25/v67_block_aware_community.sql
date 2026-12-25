-- v67 (2026-12-25): Community content respects blocks (both directions).
-- Before: a blocked person's help questions, debates, project updates, answers etc. were still listed/opened.
-- After: if either side blocked the other, the items and the answers/updates written by that person are hidden
-- in lists, in the item page and cannot be answered/voted/joined. Your own items are never hidden from you.
-- Backup of the old function bodies: BACKUP_v67_comm_functions_before.sql  (re-run it to roll back).

create or replace function public.comm_can_see(it community_items)
 returns boolean language sql stable security definer set search_path to 'public' as $function$
  select case when auth.uid() is not null and it.author_id <> auth.uid() and public.is_blocked(auth.uid(), it.author_id) then false
              when it.group_id is not null then public.is_group_member(it.group_id, auth.uid())
              else (it.visibility = 'public' or it.author_id = auth.uid()) end;
$function$;

create or replace function public.comm_list(p_kind text, p_scope text, p_user uuid default null, p_group uuid default null)
 returns table(id uuid, kind text, title text, body text, meta jsonb, visibility text, status text, created_at timestamptz, author_id uuid, author_name text, author_username text, author_avatar text, entries bigint, mine boolean)
 language sql stable security definer set search_path to 'public' as $function$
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
$function$;

create or replace function public.comm_get(p_id uuid)
 returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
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
end $function$;

-- comm_add / comm_accept / comm_set_status already call comm_can_see (or check ownership), so they now also refuse blocked pairs.
-- Permissions are unchanged (create or replace keeps the existing grants).
