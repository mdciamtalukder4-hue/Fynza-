-- Rollback for v56/v57 (login lock per address). Restores the ORIGINAL functions saved in functions.json before remediation.
-- Safe to run; keeps the new login_attempts columns (they are nullable and harmless).

CREATE OR REPLACE FUNCTION public.login_failed(p_email text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare k text; r public.login_attempts; n int;
begin
  if coalesce(trim(p_email),'') = '' then return 0; end if;
  k := encode(sha256(convert_to(lower(trim(left(p_email,200))), 'UTF8')), 'hex');
  delete from public.login_attempts where first_fail < now() - interval '1 day' and coalesce(locked_until, 'epoch') < now();
  select * into r from public.login_attempts where key = k;
  if not found or (r.first_fail < now() - interval '15 minutes' and coalesce(r.locked_until, 'epoch') < now()) then
    insert into public.login_attempts (key, fails, first_fail, locked_until) values (k, 1, now(), null)
      on conflict (key) do update set fails = 1, first_fail = now(), locked_until = null;
  else
    n := r.fails + 1;
    update public.login_attempts set fails = n,
      locked_until = case when n >= 10 then now() + interval '60 minutes' when n >= 5 then now() + interval '15 minutes' else locked_until end
      where key = k;
  end if;
  return public.login_status(p_email);
end $function$;

CREATE OR REPLACE FUNCTION public.login_reset()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  delete from public.login_attempts where key = encode(sha256(convert_to(lower(trim((select email from auth.users where id = auth.uid()))), 'UTF8')), 'hex');
end $function$;

CREATE OR REPLACE FUNCTION public.login_status(p_email text)
 RETURNS integer
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce((select greatest(ceil(extract(epoch from (locked_until - now())))::int, 0) from public.login_attempts
    where key = encode(sha256(convert_to(lower(trim(left(coalesce(p_email,''),200))), 'UTF8')), 'hex')), 0);
$function$;

revoke execute on function public.login_status(text), public.login_failed(text), public.login_reset() from public;
grant execute on function public.login_status(text), public.login_failed(text) to anon, authenticated;
grant execute on function public.login_reset() to authenticated;
