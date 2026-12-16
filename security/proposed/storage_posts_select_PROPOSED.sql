-- PROPOSED (NOT APPLIED). Needs owner approval + a real-phone test of the feed (friends / public / group posts) before applying.
-- Problem (verified by a rolled-back SQL test on 2026-12-15): ANY logged-in user can read/list the media FILE of a
-- friends-only post in bucket "posts", even when the post row itself is hidden by RLS (policy fynza_posts_select = bucket_id only).
-- Fix: a file is readable only by its author, or by someone who may see the post that uses it (can_view_post).
-- Rolled-back test of exactly this policy: non-friend blocked, friend allowed, author allowed, public post of public profile allowed.
drop policy if exists fynza_posts_select on storage.objects;
create policy fynza_posts_select on storage.objects for select to authenticated using (
  bucket_id = 'posts' and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or exists (select 1 from public.posts p where p.media_url = objects.name and public.can_view_post(p.id, (select auth.uid())))
  ));
-- NOT covered yet: bucket "stories" (audience-limited stories, audio/music files) and "reels"/"market" (public-by-design today).
-- Stories need an equivalent can_view_story check before the same change is safe.
