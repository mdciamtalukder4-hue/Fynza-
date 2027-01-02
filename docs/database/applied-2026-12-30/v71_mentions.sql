-- v71 (2026-12-30): @mention notifications for posts and comments + "Who can mention you" setting.
-- Before: writing @name in a post/comment did nothing (no notification, no privacy control).
-- After: the mentioned person gets a "mention" notification, ONLY if
--   * they exist, are not banned/deactivated, and are not the author,
--   * nobody blocked anybody (either direction),
--   * their setting allows it: everyone (default) | friends | nobody,
--   * they are really allowed to SEE the post (friends-only/group/scheduled posts never leak to outsiders),
--   * at most 5 people per post/comment, one notification per (person, author, post).
-- Additive only: 1 new column, 'mention' added to the allowed notification types, 3 new functions, 2 triggers.
-- Nothing existing is changed or deleted. Rollback: v71_ROLLBACK.sql.
-- Known limits (honest): only NEW posts/comments are scanned (editing a post to add @name does not notify);
-- scheduled posts are not notified when they go live; push notifications are not configured yet (in-app list only).

alter table public.user_settings add column if not exists who_can_mention text not null default 'everyone';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'user_settings_who_can_mention_check') then
    alter table public.user_settings add constraint user_settings_who_can_mention_check check (who_can_mention in ('everyone','friends','nobody'));
  end if;
end $$;
grant select, insert, update (who_can_mention) on public.user_settings to authenticated;

alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type = any (array['like','comment','share','friend_request','friend_accept','visit','system','mention']));

create or replace function public.notify_mentions(p_body text, p_author uuid, p_post uuid, p_kind text, p_skip uuid default null)
 returns void language plpgsql security definer set search_path to 'public' as $function$
declare r record; lim text;
begin
  if p_body is null or p_author is null or p_post is null or position('@' in p_body) = 0 then return; end if;
  for r in
    select distinct pr.id as uid
    from (
      select regexp_replace((regexp_matches(lower(left(p_body, 4000)), '(?:^|[^a-z0-9_.@])@([a-z0-9_.]{3,20})', 'g'))[1], '\.+$', '') as uname
    ) x
    join public.profiles pr on pr.username = x.uname
    where length(x.uname) >= 3 and pr.id <> p_author and pr.id is distinct from p_skip
      and pr.banned is not true and pr.deactivated_at is null
    limit 5
  loop
    if public.is_blocked(p_author, r.uid) then continue; end if;
    select coalesce(s.who_can_mention, 'everyone') into lim from public.user_settings s where s.user_id = r.uid;
    lim := coalesce(lim, 'everyone');
    if lim = 'nobody' then continue; end if;
    if lim = 'friends' and not public.is_friend(p_author, r.uid) then continue; end if;
    if not public.can_view_post(p_post, r.uid) then continue; end if;
    if exists (select 1 from public.notifications n where n.user_id = r.uid and n.actor_id = p_author and n.type = 'mention' and n.post_id = p_post) then continue; end if;
    insert into public.notifications (user_id, actor_id, type, post_id, text) values (r.uid, p_author, 'mention', p_post, p_kind);
  end loop;
end $function$;

create or replace function public.notify_mention_post()
 returns trigger language plpgsql security definer set search_path to 'public' as $function$
begin
  begin perform public.notify_mentions(new.body, new.author_id, new.id, 'post'); exception when others then raise warning 'notify_mention_post: %', sqlerrm; end;
  return new;
end $function$;

create or replace function public.notify_mention_comment()
 returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare owner uuid;
begin
  select author_id into owner from public.posts where id = new.post_id;
  -- the post owner already gets the normal "commented on your post" notification
  begin perform public.notify_mentions(new.body, new.author_id, new.post_id, 'comment', owner); exception when others then raise warning 'notify_mention_comment: %', sqlerrm; end;
  return new;
end $function$;

drop trigger if exists trg_notify_mention_post on public.posts;
create trigger trg_notify_mention_post after insert on public.posts for each row execute function public.notify_mention_post();
drop trigger if exists trg_notify_mention_comment on public.comments;
create trigger trg_notify_mention_comment after insert on public.comments for each row execute function public.notify_mention_comment();

-- Nobody can call these from the app: they could forge notifications otherwise.
revoke all on function public.notify_mentions(text, uuid, uuid, text, uuid) from public, anon, authenticated;
revoke all on function public.notify_mention_post() from public, anon, authenticated;
revoke all on function public.notify_mention_comment() from public, anon, authenticated;
