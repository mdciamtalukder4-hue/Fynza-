# FYNZA — Security & Functional Remediation Report (বাংলা)

কাজের তারিখ: ২০২৬-১২-১৫ · রিপোর্ট: ২০২৬-১২-১৬ (হালনাগাদ: ২০২৬-১২-১৬ রাত)

## সহজ কথায় (প্রথমে এটুকু পড়লেই চলবে)

**এই কাজটা কী?** অ্যাপের "তালা-চাবি" (নিরাপত্তা) ঠিক আছে কি না আমি আবার পরীক্ষা করেছি। যা ভাঙা পেলাম, নিজেই ঠিক করেছি।

**ঠিক করা হয়ে গেছে (সার্ভারে এখনই চালু, নতুন APK ছাড়াই):**
1. **যেকোনো মানুষ অন্যের প্রতিষ্ঠান (organization) মুছে দিতে পারত** — সবচেয়ে বড় ভুল ছিল। বন্ধ করেছি (v54)।
2. **লগইন না করা অচেনা লোক ডাটাবেসের কিছু টেবিলে হাত দিতে পারত** — অতিরিক্ত অনুমতি তুলে নিয়েছি (v55)।
3. **কেউ বারবার ভুল পাসওয়ার্ড দিলে এখন শুধু সেই লোকটার ঠিকানা কিছুক্ষণ আটকায়, আসল মালিকের লগইন আটকায় না** (v56, v57)।
4. **শুধু বন্ধুদের জন্য দেওয়া পোস্ট/স্টোরির ছবি-ভিডিও ফাইল অন্য লোক সরাসরি পড়তে পারত** — এখন পারবে না; বন্ধু/ক্লোজ ফ্রেন্ড/লেখক ঠিকমতো দেখে (v59)। এটা আগের রিপোর্টে "প্রয়োগ করিনি" ছিল, এখন প্রয়োগ করেছি ও টেস্ট করেছি।
5. **মডারেশন-স্কোরার ভুল করে "skill you" কে হুমকি ধরত** — ঠিক করেছি (v58); এখন বাংলিশ হুমকি/গালির ছোট তালিকাও যোগ হয়েছে (v60) — এটা শুধু অ্যাডমিনকে "দেখো" বলে, নিজে কাউকে ব্যান করে না।
6. **AI চ্যাট (Gemini) এক প্রশ্নে গুগলকে ১৮+ বার ডাকতে পারত (ধীর + খরচ)** — এখন সর্বোচ্চ ৮ বার (ai-chat v11)। লাইভ AI উত্তর আমি এখান থেকে পরীক্ষা করতে পারিনি।
7. **লগইন পাতায় "ফোন নম্বর" লেখা ছিল, অথচ SMS সার্ভিস নেই** — এখন অনলাইন লগইনে শুধু "Email" লেখা থাকে (নতুন APK-তে আসবে)।

**নতুন APK লাগবে (অ্যাপের কোড বদলেছে, আপনার ফোনে এখনো নেই):** স্টোরিতে ভিডিও আপলোড, "Explore FYNZA" গাইডেড ট্যুর, লগইনের লেখা।

**আপনার সিদ্ধান্ত/কাজ লাগবে (আমি নিজে করিনি):** পাসওয়ার্ড ন্যূনতম ৮ করব কি না; পুরনো SMS অংশ মোছার অনুমতি; Supabase-এ "Leaked password protection" চালু; admin `siam`-এর recovery key সেভ আছে কি না।

**সৎ কথা:** আসল ফোনে কিছুই পরীক্ষা হয়নি। যা "Verified" লেখা আছে তা আমি ডাটাবেসে/স্বয়ংক্রিয় টেস্টে নিজে চালিয়ে দেখেছি। অ্যাপকে "সম্পূর্ণ নিরাপদ" বলছি না।

---
এই রিপোর্টে অ্যাপকে "সম্পূর্ণ নিরাপদ" বলা হয়নি। যা আমি নিজে চালিয়ে দেখেছি শুধু সেটাই **Verified**। আমার কাজের জায়গা (sandbox) থেকে Supabase-এর লাইভ অ্যাপ/ফোন/ইন্টারনেট API চালানো যায় না, তাই লাইভ ফোন-টেস্ট **একটাও হয়নি**।

Status শব্দ: **Verified Fixed** (ঠিক করে নিজে টেস্ট করেছি) · **Fixed but Not Tested** · **Not Fixed** · **Not Verified** · **Requires Owner Action**

---

## ০. এক নজরে (সারাংশ)

| # | বিষয় | Status |
|---|---|---|
| 1 | anon grants + RLS | **Verified Fixed** (grants); RLS প্রতিটি policy লাইন ধরে পড়া: Not Verified |
| 2 | SECURITY DEFINER অডিট | ১টি **গুরুতর ত্রুটি পেয়েছি ও Verified Fixed** (`org_delete`); বাকিগুলো নিচের তিন তালিকায় |
| 3 | Password নিরাপত্তা | **Not Fixed / Requires Owner Action** (আপনার আগের সিদ্ধান্ত: ন্যূনতম ৫ অক্ষর) |
| 4 | Login-lock পুনর্নকশা | **Fixed but Not Tested** (DB-তে simulated header দিয়ে Verified; লাইভ অ্যাপে নয়) |
| 5 | 2FA | **Not Verified** (আসল লগইনে কখনো পরীক্ষা হয়নি); admin 2FA-র অবস্থা আগের তথ্যের চেয়ে ভিন্ন, নিচে |
| 6 | Session management | Code-review Safe; **Not Verified** (দুই ডিভাইসে পরীক্ষা নেই) |
| 7 | SMS legacy রিপোর্ট | রিপোর্ট দেওয়া হয়েছে; **কিছুই মোছা হয়নি** — আপনার অনুমতি লাগবে |
| 8 | Guardian মডারেশন | false-positive **Verified Fixed** (v58); কিছু বাংলিশ হুমকি/গালি যোগ **Verified** (v60); বাকি দুর্বলতা **Not Fixed** (তালিকা নিচে) |
| 9 | Gemini `ai-chat` | Auth/secret/quota Safe by code review; Google-কল সীমা ৮ **Fixed but Not Tested** (v11; সীমা মক-টেস্টে Verified); CORS `*` ও `detail` রেখেছি (কারণ নিচে); আসল উত্তর/গতি **Not Verified** |
| 10 | Storage buckets | **সত্যিকারের গোপনীয়তা-ফাঁক (friends-only পোস্ট/স্টোরির ফাইল) প্রমাণিত ছিল → v59 প্রয়োগ, লাইভ ডাটাবেসে Verified Fixed**; আসল ফোন/অ্যাপ দিয়ে ফিডের মিডিয়া দেখা **Not Verified** |

লাইভ ডাটাবেসে যা বদলেছি (সবগুলোর rollback ফাইল আছে, ইউজারের কোনো ডেটা মোছা হয়নি):
`v54` org_delete ফিক্স · `v55` anon/excess grants প্রত্যাহার · `v56` + `v57` login-lock · `v58` guardian শব্দ-সীমা · **`v59` storage posts/stories পড়ার নিয়ম** · **`v60` guardian বাংলিশ তালিকা**; Edge function `ai-chat` v10 → **v11**।
ফাইলগুলো: `security/backup-2026-12-15/` (rollback) ও `security/applied-2026-12-15/` (যা প্রয়োগ হয়েছে)।
**ব্যাকআপের সীমা:** শুধু metadata ব্যাকআপ (grants, policies, ফাংশন)। সারির (row) ডেটার ব্যাকআপ নেই — কারণ কোনো ডেটা বদলানো/মোছা হয়নি।

---

## ১. anon grants + RLS

- **মূল সমস্যা:** ৩৭টি table-এ `anon` (লগইন ছাড়া) role-এর পূর্ণ অধিকার ছিল, TRUNCATE সহ। `authenticated`-এর ৪৯টি table-এ TRUNCATE/REFERENCES/TRIGGER অধিকার ছিল।
- **কারণ:** Supabase নতুন table-এ ডিফল্টভাবে anon/authenticated-কে সব অধিকার দেয়; আমাদের একমাত্র দেয়াল ছিল RLS।
- **প্রমাণ:** `security/backup-2026-12-15/grants.json`। RLS সব public table-এ চালু ছিল (আগেও যাচাই)। public role-এ প্রযোজ্য ২৮টি write policy-র প্রায় সবগুলোতে `auth.uid()`/`is_…()` শর্ত আছে — একমাত্র ব্যতিক্রম SELECT policy `pp_select` (post_polls)।
- **সমাধান:** v55 — anon থেকে সব table/sequence অধিকার প্রত্যাহার; anon-এর ফাংশন execute প্রত্যাহার, শুধু ৪টি রাখা (`get_profile_details`, `login_failed`, `login_status`, `username_available` — লগইনের আগে লাগে); authenticated থেকে TRUNCATE/REFERENCES/TRIGGER প্রত্যাহার; নতুন table-এর default অধিকারও কমানো (role `postgres`-এর জন্য)।
- **DB পরিবর্তন:** শুধু GRANT/REVOKE (কাঠামো বা ডেটা বদলায়নি)। Rollback: `rollback_grants_exact.sql` (৪০৬ লাইন)।
- **টেস্ট:** rolled-back SQL টেস্ট — anon দিয়ে ৮টি গুরুত্বপূর্ণ table-এ SELECT/INSERT/DELETE/TRUNCATE সবই বন্ধ; লগইনের আগের ৩টি RPC anon দিয়ে চলে; authenticated দিয়ে SELECT ও `comm_list` চলে; authenticated TRUNCATE বন্ধ। Supabase Advisor আজ: anon-executable SECURITY DEFINER = ঠিক ৪টি (ইচ্ছাকৃত)।
- **ফলাফল:** **Verified Fixed** (grants)।
- **বাকি ঝুঁকি:** (ক) আসল অ্যাপের প্রতিটি স্ক্রিন নতুন grants-এ ফোনে চালিয়ে দেখা হয়নি — কোথাও "permission denied" এলে `rollback_grants_exact.sql` আছে, আমাকে হুবহু এরর পাঠান। (খ) `pp_select` (post_polls) policy-তে ব্যবহারকারী-শর্ত নেই — poll কার কাছে দৃশ্যমান তা **Not Verified**। (গ) role `supabase_admin`-এর default অধিকার বদলাইনি; ড্যাশবোর্ড থেকে নতুন table বানালে আবার anon grant আসতে পারে — বানানোর পর আমাকে বলুন।
- **আপনার করণীয়:** নেই (শুধু ফোনে সব স্ক্রিন খুলে এরর পেলে পাঠানো)।

## ২. SECURITY DEFINER ফাংশন অডিট (প্রতিটি আলাদা করে)

মোট ২০৩টি public ফাংশন: ১৯১টি SECURITY DEFINER (সবগুলোতে `SET search_path` আছে), ২০টি trigger ফাংশন, ১২টি সাধারণ helper।

**ক) Vulnerable — পাওয়া গেছে ও ঠিক করা হয়েছে (Verified Fixed)**
- `org_delete`: **যেকোনো লগইন-করা ব্যবহারকারী অন্য যে কারও Organization মুছে ফেলতে পারত।** কারণ: সদস্য না হলে `org_role()` = NULL, আর `NULL <> 'owner'` কখনো error তোলে না। প্রমাণ: fuzz টেস্টে ধরা পড়ে, আলাদা করে পুনরায় ঘটিয়ে নিশ্চিত। ফিক্স v54। টেস্ট (rolled-back): বাইরের লোক আটকায় ("only the owner can delete"), Organization থেকে যায়, মালিক এখনো মুছতে পারে।

**খ) Safe by code review — নিজে পুরো কোড পড়েছি**
admin-এর ২৯টি ফাংশন (`_admin_check()` = admin + 2FA-সেশন (aal2) লাগে; `_staff_check`), group সদস্য যোগ/সরানো/mute/role/unban ফাংশন, `mark_attendance`, `org_remove_member`, `org_set_member`, `org_rotate_code`, `meeting_set_notes`, `profile_friends`, `record_visit`, `start_chat`, `send_gift` (বন্ধ), `login_reset` (শুধু নিজের), `study_room_*`, `set_typing`, `mark_chat_read`, `mark_delivered` (সব `auth.uid()`-এ সীমিত)।
service-role-only ১৩টি (`_gw_ok`, `gateway_*`, `hook_send_sms`, `ai_take_quota`, `grant_paid_verification` ইত্যাদি): authenticated/anon কেউ চালাতে পারে না (Verified)।

**গ) Not yet verified — লাইন ধরে পড়া হয়নি, শুধু শ্রেণিবিন্যাস + fuzz**
- uid-scoped ~৬৫টি, org-gated ১৮টি, group-gated ২৫টি: কোডের ধরন (heuristic) দেখে নিরাপদ মনে হয়, তবে প্রতিটি লাইন পড়িনি।
- Fuzz টেস্ট ১ (সাধারণ ইউজার, এলোমেলো আর্গুমেন্ট, ১৩১ ফাংশন): ৬৮ চলেছে, ৬৩ error দিয়েছে। Fuzz টেস্ট ২ (বহিরাগত ইউজার, অন্যের আসল id সহ, write ধরা হয়েছে): ২৭৪টি সফল কল, ৪৫টিতে write হয়েছে — সবগুলো কেবল ইউজারের নিজের সারি (`create_study_room, deactivate_my_account, mark_chat_read, mark_delivered, record_visit, request_join_group, set_profile_lock, set_typing, touch_presence`)। **সীমা:** যেগুলো ভুয়া আর্গুমেন্টে error দিয়েছে সেগুলো আসলে পরীক্ষিত হয়নি।
- **দুর্বল ধরন (ঝুঁকিপূর্ণ প্যাটার্ন):** group ফাংশনগুলোতে `mr not in (...)` ধরন, role NULL হলে। এখন `group_rank(NULL)=0` থাকায় দ্বিতীয় শর্তে আটকায় (ঘটনাক্রমে নিরাপদ), কিন্তু ভঙ্গুর — `coalesce` দিয়ে লিখে নেওয়া উচিত (প্রস্তাব, বদলাইনি)।
- **Low/Medium তথ্য-ফাঁস (Not Fixed):** predicate helper (`is_admin(u)`, `is_banned`, `is_friend`, `is_blocked`, `is_close_friend`, `group_role`, `can_view_post(pid, viewer)`, `msg_conv`) যেকোনো লগইন-করা ইউজার যেকোনো আর্গুমেন্টে চালাতে পারে — অন্যের admin/বন্ধুত্ব/ব্লক জানা যায়। এগুলো RLS policy-তে ব্যবহৃত, তাই সরাসরি revoke করলে অ্যাপ ভাঙবে। প্রস্তাব: নিচু-স্তরের internal ফাংশন আলাদা করে সর্বজনীনগুলোকে `auth.uid()`-এ বেঁধে ফেলা (আলাদা কাজ)।
- `purge_expired_messages()` যে কেউ চালাতে পারে — ক্ষতিহীন (শুধু মেয়াদোত্তীর্ণ বার্তা মোছে)।
- Advisor: authenticated-এর ১৬৩টি SECURITY DEFINER executable — এটাই আমাদের RPC API, নকশাগত; উপরের পদ্ধতিতেই যাচাই।

## ৩. Password নিরাপত্তা

- **অবস্থা:** ক্লায়েন্টে `MIN_PW = 5` (`src/supabase.js`)। Supabase ন্যূনতম ৬ চায়, তাই ৫ অক্ষরের পাসওয়ার্ডের সাথে একটা স্থির প্রত্যয় (`authPw`) জুড়ে পাঠানো হয়। কিছু সাধারণ পাসওয়ার্ড ক্লায়েন্টে আটকানো হয়। **সার্ভার-সাইড পলিসি Not Verified** (আমার টুল Auth সেটিং পড়তে পারে না)। **Leaked-password protection বন্ধ** (Advisor আজও WARN দেখাচ্ছে)।
- **মূল সমস্যা:** ৫ অক্ষর খুবই দুর্বল; আর ক্লায়েন্ট-সাইড নিয়ম যে কেউ সরাসরি API ডেকে এড়াতে পারে (যদিও সার্ভার ≥৬ চায়)।
- **কেন বদলাইনি:** ন্যূনতম ৫ অক্ষর আপনার নিজের সিদ্ধান্ত ছিল। আপনার সম্মতি ছাড়া বদলালে বিদ্যমান ব্যবহারকারীর লগইন ভাঙতে পারে।
- **প্রস্তাব:** নতুন পাসওয়ার্ডে ন্যূনতম ৮ (পুরনো ৫-অক্ষরের পাসওয়ার্ডে লগইন চালু থাকবে, পরিবর্তনের সময় ৮ লাগবে); Supabase → Authentication → Providers/Policies-এ ন্যূনতম দৈর্ঘ্য ৮ ও "Leaked password protection" চালু।
- **Status:** **Not Fixed — Requires Owner Action** (সিদ্ধান্ত + Supabase সেটিং)।
- **আপনার করণীয়:** (১) Supabase → Authentication → Attack Protection/Password-এ Leaked password protection চালু করুন (আমি করতে পারি না; Pro plan লাগতে পারে — এটা Not Verified)। (২) বলুন ন্যূনতম ৮ করব কি না।

## ৪. Login-lock পুনর্নকশা

- **মূল সমস্যা:** আগে লকের চাবি ছিল শুধু email-এর hash। তাই যেকোনো অচেনা লোক `login_failed` বারবার ডেকে **আপনার email লক করে দিতে পারত** (griefing)।
- **কারণ:** `login_failed`/`login_status` anon-এ চালানো যায় এবং caller-এর ঠিকানা (IP) ধরা হতো না।
- **সমাধান (v56, v57):** চাবি = sha256(email + কলকারীর ঠিকানা)। আক্রমণকারী শুধু **নিজের ঠিকানা**কে লক করে, আসল মালিক অন্য ঠিকানা থেকে লগইন করতে পারেন। একই ফাংশনের নাম/রিটার্ন টাইপ, তাই অ্যাপ বদলাতে হয়নি। এক ঠিকানা ঘণ্টায় ১০০টির বেশি বানানো email দিয়ে table ভরাতে পারে না। email আছে কি না জানা যায় না (কোডে `auth.users` দেখা হয় না — আসল ও ভুয়া email একই আচরণ)। সফল লগইনের পর `login_reset` শুধু ওই ঠিকানার গণনা মুছে (অন্যের গণনা নয়)। ৫ বার ভুলে ১৫ মিনিট, ১০ বারে ৬০ মিনিট — আগের মতোই। পাসওয়ার্ড-রিসেট ইমেইল লকে আটকায় না (লক শুধু লগইনে দেখা হয়) — তাই উদ্ধার-পথ খোলা।
- **DB পরিবর্তন:** `login_attempts`-এ দুটি nullable কলাম (`email_key`, `ip_key`) + দুটি ইনডেক্স; তিনটি ফাংশন বদল; দুটি অভ্যন্তরীণ helper (anon/authenticated চালাতে পারে না)। পুরনো সারি অক্ষত (নতুন চাবির সাথে মেলে না, ২৪ ঘণ্টায় মুছে যায়)। Rollback: `rollback_login_lock.sql`।
- **টেস্ট (rolled-back, simulated header):** ঠিকানা A ৪ বার ভুল → লক ০; ৫ বারে ৯০০ সেকেন্ড; **আসল মালিক ঠিকানা B-তে লক ০ (আটকায়নি)**; ভুয়া email ৫ বারে ঠিক আসল email-এর মতোই ৯০০ সেকেন্ড; `x-forwarded-for` fallback কাজ করেছে; ১০ বারে ৩৬০০ সেকেন্ড; ১৫০টি বানানো email থেকে মাত্র ১০০ সারি; header না থাকলে ক্র্যাশ করেনি; helper ফাংশন anon-এর কাছে বন্ধ।
- **ফলাফল:** **Fixed but Not Tested** — DB-তে ঠিক, কিন্তু আসল অ্যাপ → Supabase ট্র্যাফিকে ঠিকানা-header আসলে পৌঁছায় কি না **Not Verified** (না এলে `noip` ধরে আগের মতো আচরণ হবে, অর্থাৎ ক্ষতি আগের চেয়ে বাড়বে না)।
- **সৎ সীমা:** (১) এই লক **ক্লায়েন্ট-চালিত ও পরামর্শমূলক** — কেউ অ্যাপ বাদ দিয়ে সরাসরি Supabase Auth ডাকলে লক এড়ায়। আসল brute-force প্রতিরোধ Supabase Auth-এর নিজস্ব rate limit (সেটিং আমি দেখতে পারি না — Not Verified); চাইলে CAPTCHA চালু করা যায় (আপনার করণীয়)। (২) একই ওয়াইফাই/মোবাইল-ক্যারিয়ার ঠিকানার একাধিক মানুষ একই গণনা ভাগ করবে। (৩) বহু ঠিকানা থেকে বিতরিত আক্রমণ এই লক থামাবে না — ইচ্ছাকৃত, নইলে আবার griefing ফিরে আসত।

## ৫. 2FA

- **কোডে যা আছে:** Supabase TOTP; অ্যাপের ভেতরেই কোড তৈরি (`src/totp.js`, বাইরের authenticator অ্যাপ লাগে না); চালু করার সময় recovery key একবার দেখানো হয় (আসলে TOTP secret); "অন্য ফোনে Approve" পথ (`login_requests`)। লগইনে TOTP বা recovery key দিলে এই ফোন নিজে কোড বানায়।
- **DB-তে আজকের অবস্থা (Verified, query করে):** ৩ জন ইউজার, ৩টি verified TOTP factor, **০টি phone factor**, ০ জনের ফোন নম্বর। admin role আছে `siam`-এর (verified TOTP আছে, ২০২৬-১২-০৯)। `fynza` অ্যাকাউন্ট **admin নয়** (role = user) এবং তারও verified TOTP আছে (২০২৬-১২-১৩)। `require_admin_mfa = true` — admin ফাংশনে 2FA-সেশন (aal2) বাধ্যতামূলক।
- **তাই আগের তথ্য হালনাগাদ:** পুরনো তালিকায় "fynza admin-এ 2FA বন্ধ" লেখা ছিল। আজকের DB বলছে admin হলো `siam`, তার 2FA আছে। আপনি যদি `fynza`-কেই admin ভাবেন, তাহলে বলুন, role বদলের সিদ্ধান্ত আপনার।
- **ভাঙা SMS পথ (আজ আবার কোড পড়ে দেখলাম):** সাইন-আপের "ফোন নম্বর" অংশ ও ফোনে পাসওয়ার্ড-রিসেট কোডে আছে কিন্তু **স্ক্রিনে পৌঁছানোর কোনো বোতাম নেই** (অচল কোড; `by`/`mode` কখনো "phone" হয় না — টেস্টেও ফোন-অপশন দেখা যায়নি)। একমাত্র দৃশ্যমান ভুল ছিল অনলাইন লগইনের "Email or phone number" লেখা — এটা এখন "Email" (নতুন APK-তে আসবে; টেস্টে Verified)। ফোন-2FA চ্যালেঞ্জ শুধু যার phone factor আছে তার জন্য; কারও নেই (০টি)। 2FA চালু করার UI শুধু TOTP দেয়। SMS provider কনফিগ আমি দেখতে পারি না — Not Verified।
- **ঝুঁকি/দুর্বলতা:** (১) TOTP secret ফোনের localStorage-এ সাধারণ লেখায় থাকে — একই ফোন দখল হলে সেশন + secret দুটোই যায়; debug APK-তে WebView debugging চালু থাকায় ঝুঁকি বাড়ে। (২) অ্যাপ ডেটা মুছলে/ফোন হারালে একমাত্র উপায় recovery key; সার্ভারে ব্যাকআপ কোড নেই। (৩) আসল ফোনে 2FA-লগইন, aal2 টোকেন, admin ফাংশন — কিছুই কখনো আসল সেশনে পরীক্ষা হয়নি।
- **ফলাফল:** **Not Verified**। "2FA কাজ করে" দাবি করছি না।
- **আপনার করণীয়:** `siam` অ্যাকাউন্টের recovery key নিরাপদ জায়গায় সেভ আছে কি না নিশ্চিত করুন (হারালে admin আটকে যাবে)।

## ৬. Session management

- `my_sessions` শুধু নিজের `auth.uid()`-এর সেশন দেখায়; `revoke_session` শুধু নিজের সেশন সরাতে পারে, বর্তমান সেশন নয়; ঘটনা লগ হয় (সব Code-review Verified)।
- সেশনের মেয়াদ, refresh-token ঘূর্ণন, JWT মেয়াদ: Supabase Auth সেটিং — **Not Verified**। দুই ডিভাইসে remote sign-out ফোনে পরীক্ষা হয়নি।
- **Status:** পরিবর্তন করিনি; Code-review Safe, **Not Verified**।

## ৭. SMS legacy নির্ভরতা রিপোর্ট (কিছুই মোছা হয়নি)

| জিনিস | অবস্থা |
|---|---|
| Table `sms_outbox` | ০ সারি, কোনো foreign key নেই, কোনো trigger নেই |
| Table `sms_gateway_keys` | ১ সারি (revoked নয় — অর্থাৎ একটি সক্রিয় gateway key-hash আছে) |
| ফাংশন `hook_send_sms`, `_gw_ok`, `gateway_claim`, `gateway_report`, `gateway_stats` | এগুলো ছাড়া অন্য কোনো ফাংশন এই table/ফাংশন ব্যবহার করে না; authenticated/anon চালাতে পারে না |
| ব্যবহারকারী | ফোন নম্বরওয়ালা ইউজার ০, phone factor ০ |
| ক্লায়েন্ট কোড | `src/auth.jsx` (ফোন সাইন-আপ/রিসেট/OTP), `src/supabase.js` (`verifyPhoneOtp`, `requestPhoneReset`, ফোন-2FA শাখা), `src/store.js`, `src/admin.jsx` (ফোন কোড চ্যালেঞ্জ) |
| Auth "Send SMS hook"/Phone provider | সেটিং আমি দেখতে পারি না — **Not Verified** |

**প্রস্তাবিত পরিষ্কার-করা (আপনার অনুমতির পর, ধাপে ধাপে):** ধাপ ১ — অচল ফোন-কোড (auth.jsx/ফোন-OTP শাখা) কোড থেকে সরানো (অ্যাপে কিছু দেখা যায় না, নতুন APK লাগবে; লগইনের লেখা আমি আগেই ঠিক করেছি)। ধাপ ২ — `sms_gateway_keys`-এর সক্রিয় key revoke, তারপর ২টি table ও ৫টি ফাংশন drop (আগে backup)। ধাপ ৩ (আপনি) — Supabase Auth-এ Phone provider ও Send-SMS hook বন্ধ। **Status:** রিপোর্ট সম্পূর্ণ; পরিষ্কার-করা **Requires Owner Action (অনুমতি)**।

## ৮. Guardian মডারেশন অডিট

- **আসলে কী:** `guardian_eval` একটি **নিয়ম-ভিত্তিক regex স্কোরার** (Machine learning/AI নয়; Gemini এতে ব্যবহৃত হয় না)। trigger: `posts`, `comments`, `reel_comments`, `reports`। শুধু `moderation_cases` সারি বানায় — **কোনো স্বয়ংক্রিয় শাস্তি নেই**। `admin_decide_case` শুধু admin/moderator চালাতে পারে (reject/warn/remove/suspend)। auto-কেস শুধু স্কোর ≥৩ হলে; রিপোর্ট-কেসে স্কোর ০ হলে নোট থাকে "an admin should review"। অ্যাডমিন UI-তেও লেখা আছে "rule-based, recommendation only" (কোড দেখে নিশ্চিত)। নামটা "AI Guardian" — বিভ্রান্তিকর, "Guardian (rules)" করা ভালো (সিদ্ধান্ত আপনার)।
- **টেস্ট (SQL, আসল ফাংশনে):**

| বাক্য | আগে | এখন | মন্তব্য |
|---|---|---|---|
| "This is a skill you can learn" | ৪ (threat, high) | **০** | **false positive ঠিক হয়েছে** (`kill you` ⊂ `skill you`) |
| "I will kill it at the gym" | ৪ (পুরনো regex অনুযায়ী) | **০** | ঠিক হয়েছে |
| "xxxl size t-shirt" | ২ | **০** | ঠিক হয়েছে |
| "Pornography addiction research paper" | ২ | **০** | ঠিক (তবে শুধু শব্দ `porn` ধরে; "pornography" ধরে না) |
| "I will kill you" / "আমি তোমাকে মেরে ফেলব" / "kill all hindus" | ৪ | ৪ | ঠিকই ধরে |
| "Never send your OTP or PIN to anyone — scam alert" | ৩ (scam) | ৩ | **false positive বাকি** — সতর্কীকরণ পোস্টও scam দেখায় |
| বাংলায় "কাউকে ওটিপি দেবেন না", "টাকা পাঠান" (সাধারণ লেনদেন) | scam | scam | **false positive বাকি** |
| "tomake mere felbo", "magir pola" (Banglish) | ০ | ০ | **false negative** — ধরে না |
| "f u c k you" (ফাঁক দিয়ে) | ০ | ০ | **false negative** |
| "200 percent guaranteed returns dm now" | ০ | ০ | **false negative** (শব্দ তালিকায় নেই) |
| "I want to end my life" | ০ | ০ | মডারেশন নয়, **সহায়তা-পথ দরকার** (আলাদা সিদ্ধান্ত) |

- **যা বদলেছি (v58):** শুধু ইংরেজি বাক্যাংশ পুরো-শব্দ হতে হবে (`\m…\M`); বাংলা অপরিবর্তিত; নতুন নিয়ম/শাস্তি যোগ করিনি। Rollback: `rollback_guardian_eval.sql`। **ফলাফল:** false positive **Verified Fixed**।
- **v60 (২০২৬-১২-১৬):** উচ্চ-নির্ভুলতার ছোট বাংলিশ তালিকা যোগ: হুমকি — `mere felbo, kete felbo, khun korbo, jane mere dibo, jane marbo`; গালি — `magir pola, khankir pola, haramjada, haramzada, shuorer bachcha, shuyorer bachha`। **Verified:** "tore mere felbo" → ৪, "tui magir pola" → ২, "ami tomake bhalobashi" → ০, "I will kill it at the gym" → ০। Rollback: `applied-2026-12-15/v60_guardian_banglish_ROLLBACK.sql`। সীমা: "mere felbe na" (না-বাচক) ভুল ধরতে পারে — তাই সিদ্ধান্ত সবসময় অ্যাডমিন নেয়।
- **বাকি (Not Fixed):** বানান-বিকৃতি/ফাঁক-দেওয়া গালি এবং অন্য বাংলিশ শব্দ ধরা পড়ে না; ছবি/ভিডিও স্ক্যান হয় না; scam শব্দতালিকা ছোট; সতর্কীকরণ পোস্টে false positive; self-harm শব্দের জন্য কোনো পথ নেই; ব্যক্তিগত বার্তা পড়া হয় না (ইচ্ছাকৃত — গোপনীয়তা)। এসবের জন্য **মানব পর্যালোচনা সবসময় বজায় রাখা** জরুরি; অনিশ্চিত ক্ষেত্রে শাস্তি দেওয়া হচ্ছে না (Verified)।

## ৯. Gemini `ai-chat` (edge function v10 পড়েছি → **v11 deploy করেছি**)

| বিষয় | ফলাফল |
|---|---|
| লগইন/JWT | `verify_jwt: true`; ফাংশনও role/sub দেখে, লগইন ছাড়া ৪০১ — **Safe by code review** |
| Secret | `GEMINI_API_KEY` ও service-role key শুধু সার্ভারের env-এ; ক্লায়েন্টে/APK-তে নেই — Verified (কোড) |
| সীমা | দিনে ৩০ বার্তা (`ai_take_quota`, সার্ভারে); শেষ ১০ বার্তা × ৬০০০ অক্ষর; ছবি <২.৫MB; mode অনুমোদিত তালিকা থেকে; memory ১২০০ অক্ষর |
| CORS | `Access-Control-Allow-Origin: *` — কুকি নয়, Bearer টোকেন লাগে, তাই ঝুঁকি কম। **ইচ্ছে করে রেখেছি:** Android অ্যাপের WebView-র origin (`https://localhost`/`capacitor://localhost`) ঠিক না ধরলে AI অ্যাপে চিরতরে ভেঙে যাবে, আর ফোনে পরীক্ষা করার উপায় নেই। Status: **Not Fixed (জেনেশুনে)** |
| ত্রুটির বার্তা | ক্লায়েন্টে `detail` (মডেলের নাম + Google ত্রুটির ছোট অংশ, ৩০০ অক্ষর) যায়; তাতে কোনো key/secret নেই (কোডে দেখেছি) — ডিবাগের কাজে লাগে, তাই রাখলাম; ঝুঁকি কম |
| বিস্তার (amplification) | আগে: এক কোটা-ইউনিটে ব্যর্থ হলে সর্বোচ্চ ~১৮+ Google কল। **এখন: প্রতি রিকোয়েস্টে সর্বোচ্চ ৮ (`MAX_GOOGLE_CALLS`)**; মডেল-তালিকা আনার (discover) কলে ৮ সেকেন্ডের timeout। **মক-টেস্টে Verified:** সবসময়-ব্যর্থ Google → ঠিক ৮ কল, তারপর ৫০২; সফল → ১ কল; JWT ছাড়া → ৪০১। লাইভে **Not Tested** |
| ব্যর্থ উত্তরেও কোটা কাটে | হ্যাঁ (কোটা আগে কাটে) — ছোট সমস্যা |
| প্রতি-মিনিট rate limit | নেই; অনেক অ্যাকাউন্ট বানিয়ে খরচ বাড়ানো সম্ভব (দৈনিক ৩০ × অ্যাকাউন্ট) |
| ইনপুট মডারেশন | শুধু system prompt + Gemini-র নিজস্ব safety; আলাদা ফিল্টার নেই |
| আসল উত্তর ও গতি | **Not Verified** (sandbox থেকে Google/Supabase পৌঁছানো যায় না) |

**যা বদলেছি:** শুধু কল-সীমা (+ discover timeout); `verify_jwt` true-ই আছে; সিস্টেম প্রম্পট, কোটা, মডেল-তালিকা অপরিবর্তিত। সোর্স: `security/applied-2026-12-15/ai-chat_index.ts`। Rollback: Supabase → Edge Functions → ai-chat → Version history থেকে v10। **Status:** কল-সীমা **Fixed but Not Tested (লাইভ)**; প্রতি-মিনিট limit ও ব্যর্থ উত্তরে কোটা-ফেরত **Not Fixed**; core security Safe by code review।

## ১০. Storage buckets

| Bucket | Public | সীমা | MIME |
|---|---|---|---|
| avatars, covers | হ্যাঁ (প্রোফাইল ছবি, ইচ্ছাকৃত) | ৫MB | ছবি |
| chat | না | ২৫MB | ছবি/ভিডিও/অডিও/PDF/Office/txt |
| market | না | ৮MB | ছবি |
| posts, reels, stories | না | ৫০MB | ছবি/ভিডিও (stories-এ অডিও) |
| verify | না | ৫MB | ছবি/PDF |

- **Verified (rolled-back টেস্ট, storage.objects-এ):** অন্যের ফোল্ডারে ফাইল লেখা আটকায়; ডাটাবেসে সরাসরি DELETE আটকায় (নিজের ফাইল Storage API দিয়ে মোছা চলে কি না পরীক্ষা হয়নি); anon কিছুই পড়তে পারে না।
- **Policy পড়ে দেখা (টেস্ট করিনি):** UPDATE policy নেই (ওভাররাইট নয়); `verify` bucket শুধু মালিক বা 2FA-সেশনের admin; `chat` ফাইল শুধু নিজের বা কথোপকথনের সদস্য।
- **প্রমাণিত ফাঁক (গোপনীয়তা, Medium):** `posts` (এবং একই ধরনের `stories`) bucket-এর SELECT policy শুধু `bucket_id = 'posts'` — **যেকোনো লগইন-করা ইউজার** অন্যের **friends-only পোস্টের ছবি/ভিডিও ফাইল** list/sign করে পড়তে পারে, যদিও পোস্টের সারি RLS-এ লুকানো। শর্ত: ফাইলের পথ জানা/অনুমান করা (পথ = `ইউজার-id/র‍্যান্ডম`, তবে ফোল্ডার listing-এ ধরা যায় — টেস্টে A-এর ফোল্ডারের ফাইল গোনা গেছে)।
- **সমাধান (v59, প্রয়োগ করা হয়েছে ২০২৬-১২-১৬):** `posts` ও `stories` bucket-এ পড়ার নিয়ম: নিজের ফোল্ডার **অথবা** এমন ফাইল যার পোস্ট/স্টোরি/হাইলাইট সারিটি ওই ইউজারের RLS-এ দেখা যায় (নিয়মটি নিজেই posts/stories-এর RLS মানে — তাই friends-only, ক্লোজ-ফ্রেন্ড, ২৪ ঘণ্টা, ব্লক সব নিজে থেকে প্রযোজ্য)। ৫টি partial index যোগ হয়েছে যাতে ফিড ধীর না হয়।
- **Verified (লাইভ ডাটাবেসে, rolled-back টেস্ট):** বন্ধু নয় → friends-only পোস্টের ফাইল আটকায়; public পোস্ট → দেখে; স্টোরি (সবাই) + অডিও → দেখে; শুধু-ক্লোজ-ফ্রেন্ড স্টোরি → বন্ধু নয় আটকায়, ক্লোজ ফ্রেন্ড দেখে; মেয়াদ-শেষ স্টোরি → আটকায়; হাইলাইট → দেখে; বন্ধু → friends-only পোস্ট দেখে; ব্লক-করা ইউজার → কিছুই দেখে না; লেখক → সব দেখে; নিজের ফোল্ডারে আপলোড চলে; অন্যের ফোল্ডারে আপলোড আটকায়। ফাইল: `security/applied-2026-12-15/v59_storage_policies.sql` ও `…_ROLLBACK.sql`।
- **সীমা:** আসল অ্যাপ/ফোনে ফিডের ছবি-ভিডিও এই নিয়মে ঠিক দেখায় কি না — **Not Verified** (ফোন-টেস্ট নেই)। কিছু মিডিয়া না দেখালে হুবহু লিখে পাঠান; rollback ফাইল তৈরি আছে।
- **আসল upload/download (Storage API দিয়ে):** **Not Verified**। ক্লায়েন্ট ফাইলের আসল বিষয়বস্তু (magic bytes) যাচাই করে (কোডে Verified); সার্ভার শুধু ঘোষিত content-type মেলায়।
- **Status:** **Verified Fixed (ডাটাবেস-স্তরে)**; ফোনে ফিড-মিডিয়া **Not Verified**।

---

## ১১. P4 — যাচাই-না-হওয়া কার্যকারিতা (স্বয়ংক্রিয় টেস্ট বনাম আসল ফোন)

আসল Android ফোনে পরীক্ষা: **সবগুলোতে "না"** — আমার কাছে ফোন নেই। নিচের "স্বয়ংক্রিয়" মানে headless ব্রাউজার/SQL।

| এলাকা | স্বয়ংক্রিয় টেস্ট | আসল ফোন | Status |
|---|---|---|---|
| Back button | ওয়েবে নকল-plugin টেস্ট; APK-তে `@capacitor/app` আছে | না | Not Verified |
| "+" বাটন | ওয়েব smoke | না | Not Verified |
| Story reactions | RPC `react_story` আছে; ওয়েব টেস্ট | না | Not Verified |
| Story Send/Share | মেনু আইটেম **তৈরিই হয়নি** | — | **Not Fixed (নেই)** |
| Study Rooms (দুই অ্যাকাউন্ট) | ৯টি RPC rolled-back SQL: বহিরাগত আটকায়, cooldown ঠিক | না | DB Verified; অ্যাপ Not Verified |
| ভাষা বদল | ওয়েবে bn/ar টেস্ট; ১২ ভাষা, শুধু মেনু/সেটিংস শিরোনাম/Hub অনুবাদিত | না | আংশিক (In development) |
| Gemini গতি | কোড-রিভিউ (উপরে ১ম বিস্তার-ঝুঁকি) | না | Not Verified |
| Camera/Mic | Manifest-এ permission আছে | না | Not Verified |
| অ্যাকাউন্ট ডিলিট | `delete_my_account` (v18) আছে | না | Not Verified |
| ডেটা এক্সপোর্ট | ফাংশন আছে | না | Not Verified |
| Storage upload/download | ক্লায়েন্ট ফাইল-যাচাই কোড | না | Not Verified |

## ১২. P5 — তদন্ত মাত্র (নতুন ফিচার বানাইনি)

| বিষয় | তদন্তের ফল |
|---|---|
| Push notification | Firebase `google-services.json` ও FCM লাগে; APK-তে Firebase নেই → **কাজ করে না**। আপনার করণীয়: Firebase প্রজেক্ট |
| Email notification | edge function/SMTP লাগে; Gmail App Password Supabase secret-এ বসাতে হবে (চ্যাটে নয়)। এখন নেই |
| অসম্পূর্ণ অনুবাদ | `src/i18n.js` শুধু nav/মেনু/সেটিংস শিরোনাম; বাকি স্ক্রিনে `t()` মুড়তে হবে; অনুবাদ মেশিন-করা, ভাষাবিদ-যাচাই নেই |
| Creator Growth ট্যাব | নেই (শুধু আসল ডেটা দিয়ে বানানো সম্ভব) |
| Live video | ভিডিও সার্ভিস (LiveKit/Daily ইত্যাদি) অ্যাকাউন্ট লাগে; এখন "Unavailable" |
| Passkeys / Trusted devices | নেই; Passkeys-এর জন্য ডোমেইন + WebAuthn সেটআপ |
| E2E encryption | নেই; পুরো key-exchange নকশা ও স্বাধীন নিরাপত্তা-পরীক্ষা ছাড়া দাবি করা হবে না |

---

## ১৩. যা আপনাকে করতে হবে (আমি পারি না)

1. Supabase → Authentication-এ **Leaked password protection** চালু; ন্যূনতম পাসওয়ার্ড দৈর্ঘ্য সিদ্ধান্ত।
2. `siam` (admin) অ্যাকাউন্টের **recovery key** সেভ আছে কি না নিশ্চিত করুন।
3. **অনুমতি দিন** (হ্যাঁ/না): (ক) SMS legacy পরিষ্কার (ধাপ ১–২), (খ) পাসওয়ার্ড ন্যূনতম ৮। *(Storage v59 ও ai-chat কল-সীমা আমি করে ফেলেছি — নতুন APK ছাড়াই সার্ভারে চালু।)*
4. Supabase Auth-এ Phone provider/Send-SMS hook বন্ধ (SMS পরিষ্কারের ধাপ ৩)।
5. ফোনে অ্যাপ খুলে সব স্ক্রিন দেখুন; "permission denied" বা ভাঙা কিছু দেখলে হুবহু লেখা/স্ক্রিনশট পাঠান।
6. Firebase `google-services.json`; Gmail App Password (Supabase Secret); Google Play account + release key; ভিডিও সার্ভিস।

## ১৪. যা এখনো ঝুঁকি (সৎভাবে)

- APK এখনো **debug-signed ও debuggable** (Play Store-এর আগে release build লাগবে; আপনি Play Store প্রস্তুতি শুরু করতে বলেননি, তাই করিনি)।
- নতুন grants/login-lock আসল ফোনের ট্রাফিকে পরীক্ষিত নয়।
- RLS-এর প্রতিটি policy লাইন-ধরে পড়া হয়নি; SECURITY DEFINER-এর বড় অংশ শ্রেণিবিন্যাস + fuzz-ভিত্তিক।
- 2FA, session, Gemini, Storage — আসল ফোন/লাইভ টেস্ট নেই (Storage-এর DB-নিয়ম ডাটাবেসে Verified, কিন্তু ফোনে ফিড দেখা নয়)।
- স্টোরি-ভিডিও ও Explore FYNZA স্বয়ংক্রিয় টেস্টে (মক সার্ভার) পাস; আসল সার্ভার/ফোনে **Not Verified**; নতুন APK না বানালে ফোনে পৌঁছাবে না।
- অ্যাপ "সম্পূর্ণ নিরাপদ" — এমন দাবি করা হচ্ছে না।


---

## ১৫. আপডেট ২০২৬-১২-১৭/১৮ (এই অংশ উপরের পুরনো তালিকার চেয়ে নতুন)

আসল ফোনে পরীক্ষা: **কোনোটাই নয়** (আমার কাছে ফোন নেই)। "মক" মানে নকল সার্ভার দিয়ে headless ব্রাউজার টেস্ট; "DB" মানে ডাটাবেসে rolled-back SQL টেস্ট।

| কাজ | কী করা হয়েছে | যাচাই | Status |
|---|---|---|---|
| Explore FYNZA | লিস্ট-পেজ বাদ; ছবির মতো স্পটলাইট ট্যুর (আসল বাটন/ট্যাব হাইলাইট করে বুঝায়, ২২ ধাপ, Skip/Back/Next) | মক: ২২ ধাপ হাঁটা, শেষে `exploreDone.tour` সেভ | Fixed but Not Tested (ফোনে) |
| পাসওয়ার্ড | ন্যূনতম ৬, সর্বোচ্চ ৭২ (bcrypt-এর সীমা) | মক: ৬ অক্ষরে রেজিস্টার ঠিক | Fixed but Not Tested (ফোনে/লাইভ) |
| SMS মোছা (v62) | SMS টেবিল/ফাংশন ড্রপ, UI থেকে ফোন-ফিল্ড বাদ | DB: ০টি বাকি; মক UI: SMS শব্দ নেই | Verified Fixed (DB); Supabase ড্যাশবোর্ডে Phone provider বন্ধ = **Requires Owner Action** |
| ইমেইল কোড লগইন (v63) | লগইন/রেজিস্টারে ইমেইলে ৬-ডিজিট কোড; ডিফল্ট **OFF** | DB + মক টেস্ট পাস; আসল ইমেইল পাঠানো **Not Verified** | Fixed but Not Tested; Template/SMTP = **Requires Owner Action** |
| Authenticator বাদ | TOTP UI/কোড মোছা, ৩টি factor `unverified` | DB + মক | Verified Fixed (DB) |
| Admin "Reject" কাজ করছিল না | কারণ: একমাত্র pending আবেদন `siam`-এর নিজের, আর নিজেরটা রিভিউ নিষেধ। UI-তে কারণ দেখায়; কারণ-লেখার বক্স অ্যাপের ভিতরে; `fynza`-ও admin | DB: siam নিজেরটা → নিষেধ; fynza → reject ঠিক। মক UI: reject → reason সহ RPC | Verified Fixed (DB + মক) |
| Admin = fynza + siam | v63-এ `fynza` role=admin | DB | Verified Fixed |
| Recovery key | এখন লাগে না (authenticator নেই) | — | নিষ্প্রয়োজন |
| Pro mode | অন্যরা শুধু Follow; "Add Friend" লুকানো; সার্ভারও friend request আটকায় (v61) | DB + মক UI | Verified Fixed (DB + মক) |
| প্রোফাইল তথ্য এডিট + FB-এর মতো আরও তথ্য (v64) | "Edit profile" থেকে "Edit more details": কাজ/শিক্ষা, বসবাস, নিজের সম্পর্কে, যোগাযোগ ও লিংক, পরিবার, জীবনের ঘটনা; প্রতিটির আলাদা প্রাইভেসি | DB + মক (সেভ, ভুল বছর/javascript: লিংক বাতিল) | Verified Fixed (DB + মক); ফোনে Not Verified |
| Reels কালো ভিডিও | কঠোর করা হয়েছে (ভিডিও লোড/প্লে চেক, ত্রুটি কোড দেখায়, Retry) | মক ভিডিওতে চলে; আসল ফোনে কালো হওয়া আমি পুনরায় ঘটাতে পারিনি | **Not Verified** |
| All features → Back | ফিচার খুলে Back দিলে একই ক্যাটাগরিতে ফেরে (৩০ মিনিট মনে রাখে) | মক | Fixed but Not Tested (ফোনে) |
| World Tour সুন্দর দৃশ্য | হিরো ব্যানার, জনপ্রিয় গন্তব্য-রেল, ছবিওয়ালা ৪ গ্রুপের কার্ড, দেশ/শহর পেজে ছবি, ছবির ট্যুর (swipe, auto-play); ছবি Wikipedia থেকে, ছবি না এলে ব্র্যান্ড-রঙ gradient | মক ছবি দিয়ে টেস্ট (ছবি লোড, ছবি-ফেল, অফলাইন—তিনটাতেই পেজ ঠিক) | Fixed but Not Tested; **আসল Wikipedia ছবি লাইভে Not Verified** (এখান থেকে পৌঁছানো যায় না) |
| Storage পেজ (ছবি ২-এর মতো) | Settings → Storage: ব্যবহৃত জায়গা + বার, কী কী জমা, Clear cached files, "Load videos on Wi-Fi only" | মক: সংখ্যা/বার/ক্লিয়ার/টগল; Reels-এ Wi-Fi-only ও Data saver হোল্ড টেস্ট পাস | Fixed but Not Tested (ফোনে); Wi-Fi/মোবাইল-ডেটা চেনা ফোনের `navigator.connection.type`-এর ওপর নির্ভর — **Not Verified** |
| "FYNZA collects" অপশন | Privacy Center থেকে বাদ | মক | Fixed but Not Tested |

**ছবির "Download with screen off" / "Connections per file":** FYNZA-তে ডাউনলোড-ম্যানেজার নেই, তাই ভুয়া বাটন বানাইনি।

**AI Guardian:** শব্দ-তালিকা/নিয়মভিত্তিক স্কোরার (আসল AI নয়); শুধু অ্যাডমিনকে সুপারিশ করে। ভুল বানান, অন্য ভাষা ও ছবি ধরে না। সিদ্ধান্ত অ্যাডমিনের। Gemini-ভিত্তিক আপগ্রেড চাইলে আপনার secret লাগবে এবং এখান থেকে টেস্ট করা যাবে না।

**Supabase "Leaked password protection":** শুধু **Pro প্ল্যান বা উপরে** (Supabase docs)। Dashboard → Authentication → Sign In / Providers → Email-এর ভিতরে "Prevent use of leaked passwords"; Free প্ল্যানে অপশন নাও দেখা যেতে পারে। docs-এ ক্লিকের ধাপ লেখা নেই, তাই মেনুর নাম আমি নিশ্চিত নই।


## ১৬. ২০২৬-১২-১৯/২০ রাউন্ড: Reels কালো পর্দা, "Fynza Features Explore", intro ভিডিও, কোম্পানির ছবি

| কাজ | কী করা হয়েছে | যাচাই | Status |
|---|---|---|---|
| **Reels: শুধু গান, পর্দা কালো** | আসল কারণ: ডিসেম্বর ১২-র "Video speed / PiP / resume" কমিটে প্রতিটা `<video>` একটা `.vwrap` মোড়কে ঢুকেছিল। Reel-এর ভিডিও `position:absolute; inset:0; 100%` দিয়ে সাজানো, কিন্তু মোড়কটা ০×০ হয়ে যাওয়ায় ভিডিও ০×০ জায়গায় চলত (শব্দ আসত, ছবি নয়)। ফিক্স: `.rl .vwrap` ও `.pv2-reel .vwrap` এখন পুরো reel জুড়ে (CSS)। আগের "কঠোর করা" টেস্ট শুধু প্লে-অবস্থা দেখত, বক্সের মাপ নয়—তাই ধরা পড়েনি। | Playwright মাপ: আগে ভিডিও ০×০, এখন ৩৯০×৭৩৬; স্ক্রিনশটে ছবি দেখা যায় | Fixed but Not Tested (আসল ফোনে) |
| Explore-এর কালো স্টাইল | ভুল বোঝা: মালিক কালো চাননি। আগের নেভি/সাদা স্টাইলে ফেরানো হয়েছে | স্ক্রিনশট | Verified Fixed (মক) |
| নাম "Fynza Features Explore" | Menu কার্ড, All features, Help বাটন, ট্যুরের নাম সব বদল; পুরনো আলাদা "Welcome" শিট বাদ | মক টেস্ট | Fixed but Not Tested (ফোনে) |
| অ্যাপে ঢুকেই প্রথমে | লগইনের পর প্রথমবার ট্যুর নিজে থেকে শুরু (প্রতি ফোনে একবার; অ্যাকাউন্টে শেষ করা থাকলে নয়; intro ভিডিও চললে তার শেষে) | মক টেস্ট: প্রথমবার শুরু, Skip-এর পর আর জোর করে না | Fixed but Not Tested (ফোনে) |
| ট্যুর = সব ফিচার (৪২ ধাপ, অনলাইন অ্যাকাউন্টে আরও) | অংশ ১: বেসিক (২১ ধাপ)। অংশ ২: All features-এর প্রতিটা ফিচার—"কী করে / কীসের জন্য / **How:** কীভাবে" (`src/guide.js`, আসল পেজের লেবেল থেকে লেখা), আসল বাটন হাইলাইট। "Skip part ›" লিংক ও প্রগ্রেস বার | মক টেস্ট: ৪২ ধাপ শেষ পর্যন্ত | Fixed but Not Tested (ফোনে) |
| ডেমো ভিডিও (৭টি) | `public/guide/`: post, story, search, hub, group, privacy, timer — আসল অ্যাপ-স্ক্রিন Playwright দিয়ে রেকর্ড (নমুনা ডেটা, ট্যাপের হলুদ বৃত্তসহ)। কার্ডে ছোট ভিডিও, ট্যাপে বড়; লোড না হলে নিজে লুকায়। **World Tour/Messages/Reels-এর ভিডিও নেই** (অফলাইন স্যান্ডবক্সে আসল ডেটা নেই, নকল ছবি বানাইনি) | মক টেস্ট (webm বদলি) | Fixed but Not Tested (ফোনে/H.264) |
| Intro ভিডিও (GTA-র শুরুর মতো) | `public/intro.mp4`: ১৪.৫ সেকেন্ড, কোম্পানির ছবির ওপর ক্যামেরা → লোগো → FYNZA → "A Global Technology Company" → Connect. Share. Belong. → WELCOME TO FYNZA। প্রথমবার চলে, Skip আছে, নরম ফেড-আউট, Settings → App preferences-এ "Watch the opening video" ও "প্রতিবার চালাও" সুইচ। শব্দ নেই (অটোপ্লে নিয়ম) | মক টেস্ট (webm বদলি) | Fixed but Not Tested (ফোনে) |
| About FYNZA পেজ (`#/about`) | Settings → About FYNZA এখন কোম্পানির ছবি, নাম, ট্যাগলাইন, ভার্সন; দুটো শর্টকাট বাটন | মক টেস্ট | Fixed but Not Tested |

**না-যাচাই:** আসল ফোনে ভিডিও চলা (Capacitor asset থেকে H.264 mp4, রেঞ্জ রিকোয়েস্ট); Playwright-এর Chromium-এ H.264 নেই বলে টেস্টে একই ভিডিওর webm কপি চালানো হয়েছে।

**২০২৬-১২-২০ বিকেল — আরও দুই বদল (মালিকের কথায়):**

| কাজ | কী করা হয়েছে | যাচাই | Status |
|---|---|---|---|
| Explore intro-র ঠিক পরেই | আগে: যে অ্যাকাউন্টে পুরনো ছোট ট্যুর শেষ করা ছিল, সেখানে নিজে শুরু হতো না। এখন: প্রতিটা ফোনে, প্রতিটা ট্যুর-ভার্সনে (`TOUR_V=2`) একবার, intro শেষ হতেই শুরু (intro চলার সময় নয়)। Skip/Finish-এর পর আর জোর করে না; Menu-র কার্ড শুধু আবার দেখার জন্য | মক টেস্ট: পুরনো-শেষ-করা অ্যাকাউন্টেও intro-র পর শুরু, পরের বার নয় | Fixed but Not Tested (ফোনে) |
| Intro-তে নরম নস্টালজিক সাউন্ড | `make_sound.py` (কোডে বানানো): মিউজিক-বক্স + নরম ইলেকট্রিক-পিয়ানো + প্যাড + হালকা টেপ-হিস, ভিডিওর দৃশ্যের সময়ে মেলানো (লোগো ৫.৭৬ s, FYNZA সুর ৬.৮৫ s, "Connect. Share. Belong." ১০.২/১০.৫২/১০.৮৪ s, WELCOME ১১.৫৫ s)। AAC ৯৬k। ফোন সাউন্ড আটকালে ভিডিও নীরবে চলে ও "Tap for sound" বাটন আসে; Settings-এ "Sound in the opening video" সুইচ। intro-র ভার্সন-কী `fz_intro2` — সবাই নতুন intro একবার দেখবে | মক টেস্ট: সাউন্ড চলে / আটকালে নীরব + বাটন / সেটিংসে বন্ধ। **আমি নিজে সাউন্ড শুনতে পারি না**; লেভেল (peak −8 dBFS, গড় ≈ −18 dBFS) ও স্পেকট্রোগ্রাম মেপেছি, কেমন শোনায় তা মালিককে শুনে বলতে হবে | Not Verified (শোনা) |


## ১৭. ২০২৬-১২-২১: Owner Command (শুধু মালিকের ব্যক্তিগত AI এক্সপার্ট টিম)

মালিক Facebook-এ দেখা একটা "Command" ড্যাশবোর্ডের ছবি দিয়ে বলেছেন: ১৫ জন AI এক্সপার্টের টিম ওয়েবসাইট ও FYNZA-তে চাই, **শুধু আমি দেখতে পারব**।

| কাজ | কী করা হয়েছে | যাচাই | Status |
|---|---|---|---|
| ডাটাবেস v65 | ৬টা নতুন টেবিল (`command_owner/experts/tasks/messages/decisions/usage`) + ফাংশন। আগের কোনো টেবিল/ডেটা বদলায়নি। শুধু "ওনার হিসেবে ক্লেইম করা অ্যাকাউন্ট + admin session" পড়তে/লিখতে পারে। অন্য admin, সাধারণ ইউজার, anon — কেউ না | SQL (রোলব্যাক করা ট্রানজেকশন): ইউজার/অন্য admin/anon সব আটকানো, ক্লেইমকারী পারে, দ্বিতীয়বার ক্লেইম আটকানো | Verified Fixed (ডাটাবেস স্তর) |
| Edge function `command-ai` | ওনার-চেক সার্ভারে (প্রথম লাইন), তারপর Gemini; সব ডেটা ইউজারের নিজের JWT দিয়ে (service key নয়); দিনে ৮০ উত্তর সীমা; Key = `GEMINI_API_KEY` সিক্রেট | কোড সিনট্যাক্স ঠিক; ডিপ্লয়ড কোড = ফাইল (hash মিলেছে) | Fixed but Not Tested (আসল Gemini কল করা যায়নি) |
| অ্যাপের স্ক্রিন `#/owner` | Team (১৫ কার্ড: Give instruction / Tasks / Details / Chat), Tasks বোর্ড, Decisions, Reports (আসল সংখ্যা + "Chief of Staff"-কে দিয়ে লিখিত রিপোর্ট), Activity, Settings (এক্সপার্ট যোগ/এডিট/পজ/মুছা, ownership ছাড়া) | মক-সার্ভারে ৪০টা টেস্ট পাশ (অন্য ইউজার/admin-এ "Not available", ক্লেইম, টাস্ক, উত্তর, চ্যাট, ডিসিশন, রিপোর্ট, AI key না থাকলে সৎ বার্তা) | Fixed but Not Tested (আসল ফোনে ও আসল সার্ভারে নয়) |
| সততার নিয়ম | কার্ডে "Recorded tasks completed %" শুধু আসল টাস্ক থেকে; কাজ না থাকলে "No work on record" ও "No pending task on record" — কোনো নকল সংখ্যা/অগ্রগতি নেই। AI শুধু প্ল্যান/ড্রাফট লেখে; পোস্ট, টাকা খরচ, অ্যাপ বদল করতে পারে না — স্ক্রিনে লেখা আছে | — | — |

**না-যাচাই:** আসল Gemini উত্তরের মান; ফোনে স্ক্রিন; ওয়েবসাইট (fynza-os.vercel.app, একই অ্যাপ) — `main`-এ পুশ হলে Vercel নিজে তুলবে। প্রচারের স্ট্যাটিক `website/` ফোল্ডারে ওনার-ড্যাশবোর্ড দেওয়া হয়নি (ইচ্ছা করে — সেখানে লগইন নেই)।
**মালিকের করণীয়:** APK ইনস্টল → Menu → "Owner Command (AI team)" → "Make this account the owner" (কোন অ্যাকাউন্ট — siam না fynza — ভেবে চাপুন)। `GEMINI_API_KEY` Supabase Secrets-এ থাকতে হবে (চ্যাটে দেবেন না)।


## ১৮. ২০২৬-১২-২২ থেকে ২৭: Owner Command সম্পূর্ণ, কমিউনিটি v67/v68, নতুন হাব, Growth, AI সহায়ক

| কাজ | কী করা হয়েছে | যাচাই | Status |
|---|---|---|---|
| Owner Command: ওয়েব + কাজ + Captain | বিশেষজ্ঞদের duties, ২৪টি কাজ, Captain (নিয়ম-পরীক্ষা + AI রিভিউ), `website/owner` দরজা → `fynza-os.vercel.app/#/owner` (v66 লাইভ) | owner টেস্ট ৫৩/৫৩ (নকল AI) | Fixed but Not Tested (আসল Gemini/ফোন) |
| v67 ব্লক-সচেতন কমিউনিটি | ব্লক-করা ইউজারের আইটেম/উত্তর লুকানো | রোলব্যাক-টেস্ট | Verified Fixed (ডাটাবেস) |
| v68 নতুন ধরন (Courses, Book Club, Boards, Experts) | `security/applied-2026-12-25/` | ৭০ ডাটাবেস চেক দুইবার; hubs UI টেস্ট ৪৩/৪৩ | Verified (ডাটাবেস), UI Fixed but Not Tested (ফোন) |
| Labs | Science Lab, Presentation Studio, Infographic Studio, World Timeline | labs টেস্ট ৩১/৩১ | Fixed but Not Tested (ফোন) |
| গ্রুপ Threads, Journey, Who I know here | ডাটাবেস বদল নেই; আসল রেকর্ড থেকে | threads ৬/৬, journey ৯/৯ | Fixed but Not Tested (ফোন) |
| Creator Growth ট্যাব | সপ্তাহ-ভিত্তিক আসল ডেটা; ফলোয়ার-ইতিহাস নেই (লেখা আছে) | growth ৮/৮ | Fixed but Not Tested (ফোন) |
| নোটিফিকেশন গ্রুপিং | একই ধরনের একই পোস্টে একসাথে | notifs ৮/৮ | Fixed but Not Tested (ফোন) |
| Find with AI | ফিচার তালিকা থেকে বাছে; ৫টি সেটিং-প্রস্তাব, Confirm ছাড়া কিছু বদলায় না; AI-র উত্তর যাচাই (শুধু আসল id/boolean নেয়) | aifind ১৪/১৪ (নকল AI) | Fixed but Not Tested (আসল Gemini) |
| Accessibility | ৭৩ রুটে স্বয়ংক্রিয় স্ক্যান, ৪টি লেবেল, ছোট বোতামের এলাকা | smoke | আংশিক (সম্পূর্ণ অডিট নয়) |

## ১৯. ২০২৬-১২-২৭: Owner Command এখন সত্যিকারের "সরকার" (v69)

মালিকের কথা: বিশেষজ্ঞরা শুধু সাজানো থাকবে না; পুরো FYNZA (অ্যাপ + ওয়েবসাইট) দেখবে, নিজে কাজ খুঁজবে, ঠিক জনকে দেবে, Captain দেখবে, গুরুত্বপূর্ণ কাজে মালিকের অনুমতি লাগবে; দেশের মতো রাষ্ট্রপ্রধান → প্রধানমন্ত্রী → মন্ত্রী → কর্মকর্তা।

| কাজ | কী করা হয়েছে | যাচাই | Status |
|---|---|---|---|
| ডাটাবেস v69 | ৫টি নতুন টেবিল, ১৯ কর্মকর্তা, অটো-চক্র (প্রতি ১৫ মিনিটে, pg_cron), ওয়েব/APK চেক (pg_net), ৩টি মালিক-ফাংশন। ফাইল: `security/applied-2026-12-27/` (README, rollback, test) | রোলব্যাক-টেস্ট ৭২ চেক সব পাস; আসল চক্র ৩ বার (cron নিজে ১ বার), ওয়েব অ্যাপ/ওয়েবসাইট/APK আসল উত্তর | Verified Fixed (ডাটাবেস) |
| অনুমতি (Approve) | ৩ ধরন: ban, কনটেন্ট সরানো, রিপোর্ট বন্ধ; দুইবার ট্যাপ; সব Admin লগে | টেস্টে সফল/ব্যর্থ/reject/গার্ড (অ্যাডমিন ban হয় না, ভুল id বাতিল) | Verified Fixed (ডাটাবেস) |
| Captain আবার-চেক | সমস্যা গেলে done+pass; মিথ্যা "done" আবার খোলে (২৪ ঘণ্টায় একবার) | টেস্ট পাস | Verified Fixed (ডাটাবেস) |
| অ্যাপ/ওয়েব স্ক্রিন | Today, Government ট্যাব; Reports/Activity ট্যাব সরানো (শুধু সংখ্যা দোহরাত) | owner স্ক্রিন টেস্ট ৯৩/৯৩ (নকল সার্ভার) | Fixed but Not Tested (ফোন) |
| নিরাপত্তা | টেবিল শুধু পড়া যায়, অন্য অ্যাডমিন `fynza` ও anon কিছুই পায় না; ভেতরের ফাংশন কেউ ডাকতে পারে না | টেস্ট + Supabase advisor (নতুন টেবিল/ভেতরের ফাংশন কোনো সতর্কবার্তায় আসেনি; ৩টি মালিক-ফাংশন "authenticated চালাতে পারে" তালিকায় — ইচ্ছাকৃত, প্রতিটা আগে owner চেক করে) | Verified Fixed (ডাটাবেস) |

**সীমা:** কর্মকর্তারা AI না। মন্ত্রী (AI) আসল Gemini key ছাড়া উত্তর দেয় না — **Not Verified**। কোড/ওয়েবসাইট বদলানো আমি করি, কর্মকর্তা নয়।

**Not Verified:** আসল ফোন; আসল Gemini; ডিজাইন মিল; পুরনো রিগ্রেশন টেস্ট কন্টেইনার রিসেটে হারিয়েছে (শুধু smoke চলেছে)। পুরো তালিকা: `security/FULL-AUDIT-BN.md`।


## ১৬) ২০২৬-১২-২৮ থেকে ৩১ — নতুন কাজের হিসাব
| কাজ | কী করা হয়েছে | যাচাই | Status |
|---|---|---|---|
| Owner Command বাংলা | ডিফল্ট বাংলা + English বাটন, "আজ" পাতায় আলো, ওয়েবসাইট ট্যাব, "কেন অপেক্ষায়" ব্যাখ্যা | নকল সার্ভারে ৯৩+৫৪+৫১ চেক; ডাটাবেসের সব আসল লেখা অনুবাদ-তালিকায় আছে (SQL মিলিয়ে) | Fixed but Not Tested (আসল ফোনে নয়) |
| ওয়েবসাইটের পেজ | Privacy, Terms, robots, sitemap, শেয়ার-ট্যাগ | Vercel READY; অটো-চেক HTTP 200 দেখেছে ও ৯টা সমস্যা নিজে বন্ধ করেছে | Verified Fixed |
| @mention (v71) | নোটিফিকেশন + "Who can mention you" সেটিং | ডাটাবেস রোলব্যাক-টেস্ট ২৪/২৪, স্ক্রিন ১৪/১৪; লাইভ ডাটাবেসে প্রয়োগ, টেস্ট-সারি থাকেনি | Fixed but Not Tested (আসল ফোনে/ইউজারে নয়) |
| Study history (v72) | অ্যাকাউন্টে সেভ, শুধু নিজের সারি, ৫০০ সীমা | ডাটাবেস ১৭/১৭, স্ক্রিন ৯/৯ | Fixed but Not Tested |
| Workspace Calendar/Activity/Departments | শুধু-পড়া ভিউ, ডাটাবেস বদল নেই | স্ক্রিন ১৬/১৬ | Fixed but Not Tested |
| AI উত্তর বাংলায় | `command-ai` v3 (লাইভ ফাইল রিপোর ফাইলের সাথে হুবহু মিলেছে) | Gemini key নেই, তাই চালিয়ে দেখা যায়নি | Not Verified |
| Supabase সিকিউরিটি স্ক্যানার | ৫টা লগইনের-আগের ফাংশন (ইচ্ছাকৃত), ১০টা RLS-আছে-নীতি-নেই টেবিল (শুধু RPC দিয়ে ব্যবহার), leaked-password সুরক্ষা বন্ধ (Pro লাগে) | স্ক্যানার আউটপুট দেখে; নতুন ফাংশন কেউ ডাকতে পারে না | Requires Owner Action (Pro প্ল্যান) |
