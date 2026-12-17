-- v60 (2026-12-16): guardian_eval also recognises a few high-precision Banglish (Bengali in Latin letters) threats and abuse words.
-- guardian_eval is a plain word-list scorer. It only creates a recommendation for a human admin; it never bans anyone.
CREATE OR REPLACE FUNCTION public.guardian_eval(p text)
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
declare t text := lower(coalesce(p, '')); m jsonb := '[]'::jsonb; score int := 0; n int;
begin
  select count(*) into n from regexp_matches(t, 'https?://|www\.', 'g');
  if n >= 3 then m := m || jsonb_build_array(jsonb_build_object('rule','spam','why','Multiple links (' || n || ')')); score := score + 2; end if;
  if t ~ '(bit\.ly|tinyurl\.com|cutt\.ly|shorturl)' then m := m || jsonb_build_array(jsonb_build_object('rule','spam','why','Shortened/hidden link')); score := score + 1; end if;
  if t ~ '(double your money|guaranteed profit|investment guaranteed|you have won|lottery winner|send (me )?(your )?(otp|pin|password)|টাকা পাঠান|ওটিপি|পিন নম্বর|আপনি বিজয়ী|লটারি|নিশ্চিত লাভ|দ্বিগুণ টাকা)' then
    m := m || jsonb_build_array(jsonb_build_object('rule','scam','why','Scam phrases/bait')); score := score + 3; end if;
  if t ~ '(\mi will kill (you|him|her|them|your)\M|\mi''ll kill you\M|\mkill you\M|মেরে ফেলব|খুন করব|কেটে ফেলব|জানে মেরে|\m(mere felbo|kete felbo|khun korbo|jane mere dibo|jane marbo)\M)' then
    m := m || jsonb_build_array(jsonb_build_object('rule','threat','why','Threatening language')); score := score + 4; end if;
  if t ~ '(kill all (muslims|hindus|christians|jews|buddhists)|সব (হিন্দু|মুসলিম|মুসলমান|খ্রিস্টান|বৌদ্ধ)(দের|কে) (মেরে|শেষ|খুন))' then
    m := m || jsonb_build_array(jsonb_build_object('rule','hate','why','Violent call against a religious group')); score := score + 4; end if;
  if t ~ '(\mfuck you\M|\mmotherfucker\M|\mbitch\M|\masshole\M|মাগি|খানকি|হারামজাদা|শুয়োরের বাচ্চা|\m(magir pola|khankir pola|haramjada|haramzada|shuorer bachcha|shuyorer bachha)\M)' then
    m := m || jsonb_build_array(jsonb_build_object('rule','abuse','why','Abusive/harassing language')); score := score + 2; end if;
  if t ~ '(\mporn\M|\mxxx\M|nude pics|sex video|নগ্ন ছবি)' then
    m := m || jsonb_build_array(jsonb_build_object('rule','sexual','why','Hint of sexual content')); score := score + 2; end if;
  return jsonb_build_object('score', score, 'matches', m);
end $function$;
