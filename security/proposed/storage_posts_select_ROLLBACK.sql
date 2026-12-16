-- Restores the ORIGINAL policy (any logged-in user can read any file in bucket "posts").
drop policy if exists fynza_posts_select on storage.objects;
create policy fynza_posts_select on storage.objects for select to authenticated using (bucket_id = 'posts'::text);
