-- Restores the ORIGINAL policies: any logged-in user may read any file in "posts" and "stories". (Indexes can stay.)
drop policy if exists fynza_posts_select on storage.objects;
create policy fynza_posts_select on storage.objects for select to authenticated using (bucket_id = 'posts'::text);
drop policy if exists fynza_stories_select on storage.objects;
create policy fynza_stories_select on storage.objects for select to authenticated using (bucket_id = 'stories'::text);
