-- Rollback for v62: re-creates the (empty) tables and the five functions. The old gateway key row is not restorable (it was a hash only).
create table if not exists public.sms_gateway_keys (
  id uuid not null default gen_random_uuid() primary key,
  key_hash text not null unique,
  label text,
  revoked boolean not null default false,
  created_at timestamptz not null default now(),
  last_seen timestamptz
);
alter table public.sms_gateway_keys enable row level security;
create table if not exists public.sms_outbox (
  id uuid not null default gen_random_uuid() primary key,
  phone text not null,
  body text not null,
  status text not null default 'pending' check (status = any (array['pending','sending','sent','failed'])),
  attempts integer not null default 0,
  error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
alter table public.sms_outbox enable row level security;

CREATE OR REPLACE FUNCTION public._gw_ok(p_key text)
 RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'extensions'
AS $function$
declare kid uuid;
begin
  select id into kid from sms_gateway_keys where key_hash = encode(digest(coalesce(p_key,''),'sha256'),'hex') and not revoked;
  if kid is null then raise exception 'Invalid gateway key.'; end if;
  update sms_gateway_keys set last_seen=now() where id=kid;
  return kid;
end $function$;

CREATE OR REPLACE FUNCTION public.gateway_claim(p_key text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare r jsonb;
begin
  perform _gw_ok(p_key);
  delete from sms_outbox where created_at < now()-interval '1 day';
  update sms_outbox set status='pending' where status='sending' and created_at < now()-interval '2 minutes' and attempts < 3;
  update sms_outbox set status='failed', error='expired' where status='pending' and created_at < now()-interval '10 minutes';
  with c as (select id from sms_outbox where status='pending' order by created_at limit 5 for update skip locked),
       u as (update sms_outbox o set status='sending', attempts=attempts+1 from c where o.id=c.id returning o.id, o.phone, o.body)
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'phone',phone,'body',body)),'[]'::jsonb) into r from u;
  return r;
end $function$;

CREATE OR REPLACE FUNCTION public.gateway_report(p_key text, p_id uuid, p_ok boolean, p_err text DEFAULT NULL::text)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
begin
  perform _gw_ok(p_key);
  update sms_outbox set status = case when p_ok then 'sent' else 'failed' end, sent_at = case when p_ok then now() end, error = left(p_err,200) where id=p_id;
end $function$;

CREATE OR REPLACE FUNCTION public.gateway_stats(p_key text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
begin
  perform _gw_ok(p_key);
  return (select jsonb_build_object('sent',count(*) filter (where status='sent'),'failed',count(*) filter (where status='failed'),'pending',count(*) filter (where status in ('pending','sending'))) from sms_outbox);
end $function$;

CREATE OR REPLACE FUNCTION public.hook_send_sms(event jsonb)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare ph text := event->'user'->>'phone'; otp text := event->'sms'->>'otp'; n int;
begin
  if ph is null or otp is null then return jsonb_build_object('error', jsonb_build_object('http_code',400,'message','Missing phone or code.')); end if;
  select count(*) into n from sms_outbox where phone=ph and created_at > now()-interval '10 minutes';
  if n >= 5 then return jsonb_build_object('error', jsonb_build_object('http_code',429,'message','Too many codes requested. Please wait 10 minutes.')); end if;
  insert into sms_outbox(phone, body) values (ph, 'FYNZA: ' || otp || ' is your verification code. Never share it with anyone.');
  return '{}'::jsonb;
end $function$;
