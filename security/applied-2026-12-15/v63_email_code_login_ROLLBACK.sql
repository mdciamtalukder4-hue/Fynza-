-- Rollback for v63
update auth.mfa_factors set status = 'verified'
 where factor_type = 'totp'
   and id in ('cb5a4131-2bcb-431c-8d1e-99bd5dfd6b9e','4ccf5e8d-59b3-4595-a29f-3b4e46ef9783','b5062016-3f57-40b4-bf13-2eb6b5bf2f32');
update public.app_settings set value = 'true', updated_at = now() where key = 'require_admin_mfa';
delete from public.app_settings where key = 'email_login_code';
create or replace function public.is_admin_session() returns boolean
language sql stable security definer set search_path to 'public' as $$
  select public.is_admin(auth.uid()) and (
    coalesce((select value from public.app_settings where key = 'require_admin_mfa'), 'true') <> 'true'
    or coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2');
$$;
drop function if exists public.email_login_policy();
drop function if exists public.admin_email_code_state();
drop function if exists public.admin_set_email_login_code(boolean);
drop function if exists public._session_has_email_code();
create or replace function public.admin_set_setting(p_key text, p_value text) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  perform public._admin_check();
  if p_key not in ('require_admin_mfa','creator_min_followers','creator_min_account_days','creator_min_posts','creator_revenue_share_percent','marketplace_enabled') then
    raise exception 'unknown setting'; end if;
  if char_length(coalesce(p_value,'')) > 100 then raise exception 'too long'; end if;
  if p_key like 'creator_%' and coalesce(p_value,'') <> '' and p_value !~ '^[0-9]{1,6}$' then raise exception 'numbers only'; end if;
  if p_key = 'marketplace_enabled' and p_value not in ('true','false') then raise exception 'true or false only'; end if;
  insert into public.app_settings (key, value, updated_at) values (p_key, coalesce(p_value,''), now())
    on conflict (key) do update set value = excluded.value, updated_at = now();
  perform public._admin_log('setting_' || p_key, p_key, left(coalesce(p_value,''), 100));
end $$;
create or replace function public._admin_check() returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_admin(auth.uid()) then raise exception 'admin only'; end if;
  if not public.is_admin_session() then raise exception 'admin needs 2fa'; end if;
end $$;
-- fynza back to a normal user (only if the owner wants this):
-- update public.profiles set role = 'user' where username = 'fynza';
