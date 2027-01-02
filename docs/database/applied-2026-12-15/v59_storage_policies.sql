-- APPLIED on 2026-12-16 as migration v59 (see ../applied-2026-12-15/README.md). Kept here for the record.
-- Files in buckets "posts" and "stories" are readable only by their owner or by someone who may see the post / story / highlight using them
-- (the sub-selects run as the logged-in user, so the row-level rules of posts, stories and highlights decide).
drop policy if exists fynza_posts_select on storage.objects;
create policy fynza_posts_select on storage.objects for select to authenticated using (
  bucket_id = 'posts' and ((storage.foldername(name))[1] = (select auth.uid())::text
    or exists (select 1 from public.posts p where p.media_url = objects.name)));
drop policy if exists fynza_stories_select on storage.objects;
create policy fynza_stories_select on storage.objects for select to authenticated using (
  bucket_id = 'stories' and ((storage.foldername(name))[1] = (select auth.uid())::text
    or exists (select 1 from public.stories s where s.media_url = objects.name or s.audio_url = objects.name)
    or exists (select 1 from public.highlight_items h where h.media_url = objects.name)
    or exists (select 1 from public.story_highlights g where g.cover_url = objects.name)));
