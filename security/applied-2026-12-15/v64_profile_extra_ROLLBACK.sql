-- Rollback for v64. WARNING: dropping profile_extra deletes the extra About details people typed (export first if any exist).
create or replace function public.export_my_data() returns jsonb
language plpgsql stable security definer set search_path to 'public' as $function$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'login required'; end if;
  return jsonb_build_object(
    'exported_at', now(),
    'profile', (select to_jsonb(p) from public.profiles p where p.id = me),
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
drop function if exists public.get_profile_extra(uuid);
drop table if exists public.profile_extra;
