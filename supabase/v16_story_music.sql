alter table public.stories add column if not exists audio_url text not null default '';
alter table public.stories add column if not exists music_title text not null default '';
-- stories bucket also allows audio mime types (applied live)
