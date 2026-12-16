-- Rollback for v58: restores the ORIGINAL guardian_eval (before word-boundary fix)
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
  if t ~ '(i will kill|i''ll kill you|kill you|মেরে ফেলব|খুন করব|কেটে ফেলব|জানে মেরে)' then
    m := m || jsonb_build_array(jsonb_build_object('rule','threat','why','Threatening language')); score := score + 4; end if;
  if t ~ '(kill all (muslims|hindus|christians|jews|buddhists)|সব (হিন্দু|মুসলিম|মুসলমান|খ্রিস্টান|বৌদ্ধ)(দের|কে) (মেরে|শেষ|খুন))' then
    m := m || jsonb_build_array(jsonb_build_object('rule','hate','why','Violent call against a religious group')); score := score + 4; end if;
  if t ~ '(fuck you|motherfucker|bitch|asshole|মাগি|খানকি|হারামজাদা|শুয়োরের বাচ্চা)' then
    m := m || jsonb_build_array(jsonb_build_object('rule','abuse','why','Abusive/harassing language')); score := score + 2; end if;
  if t ~ '(porn|xxx|nude pics|sex video|নগ্ন ছবি)' then
    m := m || jsonb_build_array(jsonb_build_object('rule','sexual','why','Hint of sexual content')); score := score + 2; end if;
  return jsonb_build_object('score', score, 'matches', m);
end $function$;
