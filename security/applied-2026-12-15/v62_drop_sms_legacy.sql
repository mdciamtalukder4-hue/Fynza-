-- v62 (2026-12-17): the owner approved removing SMS completely ("sms muse fel").
-- Removed: the SMS outbox + gateway key tables and the 5 functions that only served the SMS gateway / Send-SMS hook.
-- sms_outbox had 0 rows. sms_gateway_keys held one (revoked-able) hash row of the old Android SMS gateway; only a hash, no secret.
drop function if exists public.gateway_claim(text);
drop function if exists public.gateway_report(text, uuid, boolean, text);
drop function if exists public.gateway_stats(text);
drop function if exists public.hook_send_sms(jsonb);
drop function if exists public._gw_ok(text);
drop table if exists public.sms_outbox;
drop table if exists public.sms_gateway_keys;
