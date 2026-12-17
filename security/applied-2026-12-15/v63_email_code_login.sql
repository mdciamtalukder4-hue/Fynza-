-- v63 (2026-12-17): the owner asked for: no authenticator app, login/sign-up protected by an e-mail code, admins = siam + fynza.
-- 1. Authenticator (TOTP) is no longer used: its factors are set to 'unverified' (NOT deleted -> reversible, see ROLLBACK).
-- 2. The "admin needs aal2 (authenticator)" rule is switched off (require_admin_mfa = false) because the authenticator screens are removed.
-- 3. New admin-controlled switch app_settings.email_login_code ('off' by default).
--    When 'on': an admin session only counts as admin if the session itself came from an e-mail code (JWT amr = otp/magiclink).
--    It can only be switched on from a session that already proved an e-mail code, so an admin cannot lock himself out by accident.
-- 4. fynza becomes the second admin (siam cannot review his own verification application, fynza can).

update auth.mfa_factors set status = 'unverified'
 where factor_type = 'totp' and status = 'verified'
   and id in ('cb5a4131-2bcb-431c-8d1e-99bd5dfd6b9e','4ccf5e8d-59b3-4595-a29f-3b4e46ef9783','b5062016-3f57-40b4-bf13-2eb6b5bf2f32');

insert into public.app_settings (key, value) values ('email_login_code', 'off') on conflict (key) do nothing;
insert into public.app_settings (key, value, updated_at) values ('require_admin_mfa', 'false', now())
  on conflict (key) do update set value = 'false', updated_at = now();

create or replace function public._session_has_email_code() returns boolean
language sql stable security definer set search_path to 'public' as $$
  select coalesce((
    select bool_or(coalesce(a->>'method', a #>> '{}') in ('otp','magiclink'))
    from jsonb_array_elements(case when jsonb_typeof(auth.jwt()->'amr') = 'array' then auth.jwt()->'amr' else '[]'::jsonb end) a
  ), false);
$$;

create or replace function public.is_admin_session() returns boolean
language sql stable security definer set search_path to 'public' as $$
  select public.is_admin(auth.uid())
    and (coalesce((select value from public.app_settings where key = 'require_admin_mfa'), 'true') <> 'true'
         or coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2')
    and (coalesce((select value from public.app_settings where key = 'email_login_code'), 'off') <> 'on'
         or public._session_has_email_code());
$$;

-- what the login screen needs after the password was accepted: 'no' | 'yes' | 'always'
create or replace function public.email_login_policy() returns text
language sql stable security definer set search_path to 'public' as $$
  select case
    when auth.uid() is null then 'no'
    when coalesce((select value from public.app_settings where key = 'email_login_code'), 'off') <> 'on' then 'no'
    when public.is_admin(auth.uid()) then 'always'
    else 'yes' end;
$$;

create or replace function public.admin_email_code_state() returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.is_admin(auth.uid()) then raise exception 'admins only'; end if;
  return jsonb_build_object(
    'on', coalesce((select value from public.app_settings where key = 'email_login_code'), 'off') = 'on',
    'this_session_proved', public._session_has_email_code());
end $$;

create or replace function public.admin_set_email_login_code(p_on boolean) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_admin(auth.uid()) then raise exception 'admins only'; end if;
  if p_on then
    if not public._session_has_email_code() then
      raise exception 'First check an e-mail code in this session (press "Send test code"), then switch it on.';
    end if;
  else
    perform public._admin_check();
  end if;
  insert into public.app_settings (key, value, updated_at) values ('email_login_code', case when p_on then 'on' else 'off' end, now())
    on conflict (key) do update set value = excluded.value, updated_at = now();
  perform public._admin_log('setting_email_login_code', 'email_login_code', case when p_on then 'on' else 'off' end);
end $$;

-- 'require_admin_mfa' can no longer be changed from the admin screen (switching it on would lock every admin out: there is no authenticator any more)
create or replace function public.admin_set_setting(p_key text, p_value text) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  perform public._admin_check();
  if p_key not in ('creator_min_followers','creator_min_account_days','creator_min_posts','creator_revenue_share_percent','marketplace_enabled') then
    raise exception 'unknown setting'; end if;
  if char_length(coalesce(p_value,'')) > 100 then raise exception 'too long'; end if;
  if p_key like 'creator_%' and coalesce(p_value,'') <> '' and p_value !~ '^[0-9]{1,6}$' then raise exception 'numbers only'; end if;
  if p_key = 'marketplace_enabled' and p_value not in ('true','false') then raise exception 'true or false only'; end if;
  insert into public.app_settings (key, value, updated_at) values (p_key, coalesce(p_value,''), now())
    on conflict (key) do update set value = excluded.value, updated_at = now();
  perform public._admin_log('setting_' || p_key, p_key, left(coalesce(p_value,''), 100));
end $$;

revoke all on function public.email_login_policy() from public, anon;
revoke all on function public.admin_email_code_state() from public, anon;
revoke all on function public.admin_set_email_login_code(boolean) from public, anon;
grant execute on function public.email_login_policy() to authenticated;
grant execute on function public.admin_email_code_state() to authenticated;
grant execute on function public.admin_set_email_login_code(boolean) to authenticated;

create or replace function public._admin_check() returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_admin(auth.uid()) then raise exception 'admin only'; end if;
  if not public.is_admin_session() then raise exception 'admin needs email code'; end if;
end $$;

-- second admin
update public.profiles set role = 'admin' where username = 'fynza';
