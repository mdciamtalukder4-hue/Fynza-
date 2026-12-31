-- Rollback for v71. Order matters.
drop trigger if exists trg_notify_mention_post on public.posts;
drop trigger if exists trg_notify_mention_comment on public.comments;
drop function if exists public.notify_mention_post();
drop function if exists public.notify_mention_comment();
drop function if exists public.notify_mentions(text, uuid, uuid, text, uuid);
-- Old notification rule (before v71): like, comment, share, friend_request, friend_accept, visit, system.
-- If any 'mention' notifications exist, the old rule cannot be restored until they are removed (they are derived data):
--   delete from public.notifications where type = 'mention';
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type = any (array['like','comment','share','friend_request','friend_accept','visit','system']));
-- The setting column is harmless; remove it only if you really want to:
-- alter table public.user_settings drop column if exists who_can_mention;
