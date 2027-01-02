-- Test for v71. Run AFTER v71 is applied (or in the same transaction right after v71_mentions.sql). Ends with an exception: EVERYTHING is rolled back.
-- A = siam (author, real), B = fynza (real). Temp users t_one..t_nine are created and rolled back.
create table _r(n serial, t text); create table _ids(k text primary key, v uuid);
create function _log(t text) returns void language sql security definer as $$ insert into _r(t) values (t) $$;
create function _set(k text, v uuid) returns void language sql security definer as $$ insert into _ids values (k, v) on conflict (k) do update set v = excluded.v $$;
create function _i(k text) returns uuid language sql security definer stable as $$ select v from _ids where k = $1 $$;
create function _try(q text) returns text language plpgsql as $$ begin execute q; return 'OK'; exception when others then return 'ERR: ' || sqlerrm; end $$;
create function _asu(u uuid) returns void language plpgsql as $$ begin execute 'reset role'; if u is null then return; end if; perform set_config('request.jwt.claim.sub', u::text, true); perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true); execute 'set local role authenticated'; end $$;
create function _a() returns uuid language sql immutable as $$ select '294734b5-e319-4bc4-bd25-43b9bfb2ad8e'::uuid $$;
create function _b() returns uuid language sql immutable as $$ select '00000000-0000-4000-8000-00000000f1a0'::uuid $$;
create function _mk(nm text) returns void language plpgsql security definer as $$ declare u uuid := gen_random_uuid(); begin insert into auth.users (id, aud, role, email, raw_user_meta_data) values (u, 'authenticated', 'authenticated', nm || '@test.invalid', json_build_object('username', nm)::jsonb); perform _set(nm, u); end $$;
create function _cnt(who text, typ text, pid uuid) returns bigint language sql security definer as $$ select count(*) from public.notifications where user_id = _i(who) and type = typ and post_id = pid $$;
select _mk(x) from unnest(array['t_one','t_two','t_three','t_four','t_five','t_six','t_seven','t_eight','t_nine']) x;
select _asu(null);
update user_settings set who_can_mention = 'friends' where user_id = _i('t_two');
update user_settings set who_can_mention = 'nobody' where user_id = _i('t_three');
insert into blocks (blocker_id, blocked_id) values (_a(), _i('t_four'));
select _log('00 setup users=' || (select count(*) from profiles where username like 't\_%') || ' default setting=' || (select who_can_mention from user_settings where user_id = _i('t_one')) || ' | want 9, everyone');
-- 1 public post by A mentioning many
select _asu(_a());
select _set('p1', gen_random_uuid());
insert into posts (id, author_id, body, audience) values (_i('p1'), _a(), 'Hello @t_one. and @t_two and @T_THREE, @t_four @fynzas @siam @nobody_such a@t_five.com', 'public');
select _asu(null);
select _log('01 public post: t_one(everyone)=' || _cnt('t_one','mention',_i('p1')) || ' | want 1 (trailing dot ok)');
select _log('02 t_two(friends, not friend)=' || _cnt('t_two','mention',_i('p1')) || ' | want 0');
select _log('03 t_three(nobody, upper-case in text)=' || _cnt('t_three','mention',_i('p1')) || ' | want 0');
select _log('04 t_four(blocked by author)=' || _cnt('t_four','mention',_i('p1')) || ' | want 0');
select _log('05 banned fynzas=' || (select count(*) from notifications where user_id = 'c0e1bc99-3593-48e0-855b-416398b9d545' and type='mention') || ' | want 0');
select _log('06 self mention=' || (select count(*) from notifications where user_id = _a() and type='mention') || ' | want 0');
select _log('07 e-mail style a@t_five.com notifies t_five=' || _cnt('t_five','mention',_i('p1')) || ' | want 0');
select _log('08 notification text kind=' || (select text from notifications where user_id=_i('t_one') and type='mention' limit 1) || ' | want post');
-- 2 friends become, case friends
insert into friendships (requester_id, addressee_id, status) values (_a(), _i('t_two'), 'accepted');
select _asu(_a());
select _set('p2', gen_random_uuid());
insert into posts (id, author_id, body, audience) values (_i('p2'), _a(), 'friends only: @t_two and @t_five', 'friends');
select _asu(null);
select _log('09 friends-only post: t_two(setting friends + is friend)=' || _cnt('t_two','mention',_i('p2')) || ' | want 1');
select _log('10 t_five (cannot see friends-only post)=' || _cnt('t_five','mention',_i('p2')) || ' | want 0');
-- 3 cap of 5
select _asu(_a());
select _set('p3', gen_random_uuid());
insert into posts (id, author_id, body, audience) values (_i('p3'), _a(), '@t_one @t_five @t_six @t_seven @t_eight @t_nine', 'public');
select _asu(null);
select _log('11 six valid mentions -> notified=' || (select count(*) from notifications where post_id=_i('p3') and type='mention') || ' | want 5 (cap)');
-- 4 scheduled post
select _asu(_a());
select _set('p4', gen_random_uuid());
select _log('12 scheduled post insert: ' || _try($$insert into posts (id, author_id, body, audience, publish_at) values (_i('p4'), _a(), 'later @t_six', 'public', now() + interval '1 day')$$));
select _asu(null);
select _log('13 scheduled post mention=' || _cnt('t_six','mention',_i('p4')) || ' | want 0');
-- 5 comments
select _asu(_b());
select _set('p5', gen_random_uuid());
insert into posts (id, author_id, body, audience) values (_i('p5'), _b(), 'B post', 'public');
select _asu(_a());
insert into comments (post_id, author_id, body) values (_i('p5'), _a(), 'hi @fynza and @t_one');
insert into comments (post_id, author_id, body) values (_i('p5'), _a(), 'again @t_one');
select _asu(null);
select _log('14 comment notification for owner B=' || (select count(*) from notifications where user_id=_b() and type='comment' and post_id=_i('p5')) || ' mention for owner=' || (select count(*) from notifications where user_id=_b() and type='mention' and post_id=_i('p5')) || ' | want comment>=1, mention 0');
select _log('15 t_one mention via comment=' || _cnt('t_one','mention',_i('p5')) || ' text=' || coalesce((select text from notifications where user_id=_i('t_one') and post_id=_i('p5') and type='mention'),'-') || ' | want 1 (deduped across 2 comments), comment');
-- 6 setting rules
select _asu(_i('t_one'));
select _log('16 t_one sets friends: ' || _try($$update user_settings set who_can_mention = 'friends' where user_id = _i('t_one')$$) || ' | want OK');
select _log('17 bogus value: ' || _try($$update user_settings set who_can_mention = 'bogus' where user_id = _i('t_one')$$) || ' | want ERR');
do $$ declare n int; begin update user_settings set who_can_mention = 'nobody' where user_id = _i('t_five'); get diagnostics n = row_count; perform _log('18 change SOMEONE ELSE: rows=' || n || ' | want 0'); end $$;
select _log('19 read own=' || (select who_can_mention from user_settings where user_id = _i('t_one')) || ' | want friends');
select _log('20 forge via helper (authenticated): ' || _try($$select public.notify_mentions('@t_five', _i('t_one'), _i('p1'), 'post')$$) || ' | want ERR permission');
select _log('21 forge via trigger fn (authenticated): ' || _try($$select public.notify_mention_post()$$) || ' | want ERR');
select _asu(null); set local role anon;
select _log('22 anon helper: ' || _try($$select public.notify_mentions('@t_five', gen_random_uuid(), gen_random_uuid(), 'post')$$) || ' | want ERR');
reset role;
select _log('23 forge a mention notification directly (authenticated insert) is impossible: ' || (select count(*) from pg_policy where polrelid='public.notifications'::regclass and polcmd='a') || ' insert policies | want 0');
do $$ begin raise exception 'RESULT:%', E'\n' || (select string_agg(t, E'\n' order by n) from _r); end $$;
