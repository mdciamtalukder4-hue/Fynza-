-- Current live definitions (after v54, v56, v57, v58). Generated from pg_get_functiondef on 2026-12-15.
CREATE OR REPLACE FUNCTION public.org_delete(p_org uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
begin
  if auth.uid() is null or coalesce(public.org_role(p_org), '') <> 'owner' then raise exception 'only the owner can delete'; end if;
  delete from public.organizations where id = p_org;
end $function$;

create or replace function public._login_ip() returns text language sql stable set search_path = public as $$
  select coalesce(
    nullif(nullif(current_setting('request.headers', true), '')::json ->> 'cf-connecting-ip', ''),
    nullif(split_part(coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'x-forwarded-for', ''), ',', 1), ''),
    'noip');
$$;
create or replace function public._login_h(p text) returns text language sql immutable set search_path = public as $$
  select encode(sha256(convert_to(p, 'UTF8')), 'hex');
$$;
revoke execute on function public._login_ip(), public._login_h(text) from public, anon, authenticated;

create or replace function public.login_status(p_email text)
returns integer language sql stable security definer set search_path = public as $$
  select coalesce((select greatest(ceil(extract(epoch from (locked_until - now())))::int, 0) from public.login_attempts
    where key = public._login_h(lower(trim(left(coalesce(p_email,''),200))) || '|' || public._login_ip())), 0);
$$;

create or replace function public.login_failed(p_email text)
returns integer language plpgsql security definer set search_path = public as $$
declare e text; k text; ek text; ik text; r public.login_attempts; n int; recent int;
begin
  e := lower(trim(left(coalesce(p_email,''),200)));
  if e = '' then return 0; end if;
  ek := public._login_h(e); ik := public._login_h(public._login_ip()); k := public._login_h(e || '|' || public._login_ip());
  delete from public.login_attempts where first_fail < now() - interval '1 day' and coalesce(locked_until, 'epoch') < now();
  select count(*) into recent from public.login_attempts where ip_key = ik and first_fail > now() - interval '1 hour';
  if recent >= 100 then return public.login_status(p_email); end if;
  select * into r from public.login_attempts where key = k;
  if not found or (r.first_fail < now() - interval '15 minutes' and coalesce(r.locked_until, 'epoch') < now()) then
    insert into public.login_attempts (key, fails, first_fail, locked_until, email_key, ip_key) values (k, 1, now(), null, ek, ik)
      on conflict (key) do update set fails = 1, first_fail = now(), locked_until = null, email_key = ek, ip_key = ik;
  else
    n := r.fails + 1;
    update public.login_attempts set fails = n,
      locked_until = case when n >= 10 then now() + interval '60 minutes' when n >= 5 then now() + interval '15 minutes' else locked_until end
      where key = k;
  end if;
  return public.login_status(p_email);
end $$;

create or replace function public.login_reset() returns void language plpgsql security definer set search_path = public as $$
declare em text;
begin
  select lower(trim(email)) into em from auth.users where id = auth.uid();
  if em is null then return; end if;
  delete from public.login_attempts where key in (public._login_h(em || '|' || public._login_ip()), public._login_h(em));
end $$;
-- guardian_eval: see v58 (whole-word English phrases); live text can be read with pg_get_functiondef('public.guardian_eval(text)'::regprocedure)
