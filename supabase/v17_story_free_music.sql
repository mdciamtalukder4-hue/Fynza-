alter table public.stories add column if not exists music_url text not null default '';
alter table public.stories add column if not exists music_credit text not null default '';
-- check constraint stories_music_url_chk (https only, length limits) applied live
