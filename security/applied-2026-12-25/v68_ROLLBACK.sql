-- v68 rollback (2026-12-26). Run BACKUP_v68_comm_functions_before.sql FIRST (it restores comm_add/comm_create/comm_get/comm_list), then this file.
-- Courses, boards, book clubs and expert listings made in the meantime are removed by the first two deletes (they cannot exist under the old rules).
drop function if exists public.comm_search(text, text);
drop function if exists public.comm_update(uuid, text, text, jsonb);
drop function if exists public.comm_card_move(uuid, integer);
drop function if exists public.comm_entry_delete(uuid);
drop function if exists public.comm_count(community_items);
drop function if exists public.comm_board_member(community_items);
drop function if exists public.comm_clean_meta(text, jsonb);
drop index if exists public.community_one_done;
drop index if exists public.community_one_lesson;
drop index if exists public.community_one_expert;
delete from public.community_items where kind in ('course','bookclub','board','expert');
delete from public.community_entries where kind in ('lesson','done','card');
alter table public.community_items drop constraint community_items_kind_check;
alter table public.community_items add constraint community_items_kind_check check (kind = any (array['help','decision','project','portfolio','collab','gtask','gnote','gmeeting','debate','skill','request']));
alter table public.community_entries drop constraint community_entries_kind_check;
alter table public.community_entries add constraint community_entries_kind_check check (kind = any (array['answer','vote','update','join']));
