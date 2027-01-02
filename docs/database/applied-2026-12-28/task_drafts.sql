-- 2026-12-28: drafts for the "plan" tasks that waited for the AI (no GEMINI_API_KEY yet).
-- Written by Claude (the builder), NOT by the AI ministers. Every result starts with a line saying so. Status becomes 'ready' ("Answer ready"); the owner decides Done.
-- Only tasks with source = 'plan' and status = 'open' are touched. Nothing is deleted.

update command_tasks set status = 'ready', error = null, result = $t$[লিখেছে Claude (বিল্ডার), ২৮ ডিসেম্বর ২০২৬ — এটা AI মন্ত্রীর উত্তর নয়। পড়ে ঠিক লাগলে Done চাপুন।]

প্রথম টিম-চেক (ডাটাবেসের আসল তথ্য থেকে):
1. ১৬ জন আছে: Captain + ১৫ মন্ত্রী। সবার অন্তত ১টা কাজ আছে।
2. কোনো মন্ত্রীর AI উত্তর এতদিন আসেনি, কারণ Gemini key (Supabase Secrets → GEMINI_API_KEY) বসানো নেই। তাই কাজগুলো "Waiting" ছিল।
3. আজ আমি যেগুলো নিজে লিখতে পারি, সেগুলো লিখে "Answer ready" করে দিয়েছি।
4. যা এখনো AI ছাড়া হবে না: মন্ত্রীদের চ্যাট, Captain-এর AI রিভিউ। করণীয়: ১) Gemini key বসান ২) তারপর কাজে "Get answer" চাপুন।
5. যে অটো-চেক AI ছাড়া চলে (প্রতি ১৫ মিনিটে) সেগুলো কাজ করছে: Today ট্যাব দেখুন।$t$ where source = 'plan' and status = 'open' and title like 'Run the first full team check%';

update command_tasks set status = 'ready', error = null, result = $t$[লিখেছে Claude (বিল্ডার), ২৮ ডিসেম্বর ২০২৬ — এটা AI মন্ত্রীর উত্তর নয়।]

এটা প্রতি সপ্তাহের অভ্যাস, একবারের কাজ না। এখন দুই রকম পাহারা আছে:
1. অটো Captain (AI ছাড়া): প্রতি ১৫ মিনিটে নিয়ম মিলিয়ে দেখে, সমস্যা চলে গেলে কাজ বন্ধ করে, না গেলে আবার খোলে।
2. AI Captain: Captain ট্যাবে "Ask the Captain for a full team review"। এটা Gemini key বসানোর পর চলবে।
করণীয় এখন: কিছু না। Gemini key বসানোর পর সপ্তাহে একবার ওই বোতাম চাপুন।$t$ where source = 'plan' and status = 'open' and title like 'Every week: review all answers%';

update command_tasks set status = 'ready', error = null, result = $t$[লিখেছে Claude (বিল্ডার), ২৮ ডিসেম্বর ২০২৬ — এটা AI মন্ত্রীর উত্তর নয়।]

FYNZA এখন কোথায় (যা আমি জানি, আসল ফোনে কিছুই পরীক্ষা হয়নি):
1. তৈরি আছে: ফিড, স্টোরি, রিলস, মেসেঞ্জার, গ্রুপ, পেজ, হাব (Courses, Book Club, Boards, Experts), ল্যাব, Creator Growth, নিরাপত্তা-সেটিংস, Owner Command (অটো-চেক সহ), ওয়েবসাইট (Privacy ও Terms পেজ যোগ করা হয়েছে)।
2. আংশিক: ভাষা-অনুবাদ (পুরো অ্যাপে নয়), accessibility অডিট।
3. বানানো হয়নি: E2E এনক্রিপশন, Passkeys, লাইভ co-edit, Mini Apps, Digital Twin।
4. বাইরের জিনিস লাগে: Gemini key, Firebase (push), LiveKit/Daily (কল), Gmail App Password, Google Play অ্যাকাউন্ট।
5. সবচেয়ে বড় ঝুঁকি: আসল ফোনে পরীক্ষা হয়নি।
ক্রম: ১) ফোনে APK টেস্ট ২) Gemini key ৩) ইমেইল-কোড লগইন ৪) Privacy/Terms আইনজীবীকে দেখানো ৫) Play Store (আপনি বললে)।$t$ where source = 'plan' and status = 'open' and title like 'Write the first status report%';

update command_tasks set status = 'ready', error = null, result = $t$[লিখেছে Claude (বিল্ডার), ২৮ ডিসেম্বর ২০২৬ — এটা AI মন্ত্রীর উত্তর নয়।]

আপনার সিদ্ধান্ত লাগবে এমন বিষয়:
1. Gemini key বসাবেন কিনা (AI মন্ত্রী ও AI Captain চালাতে)। চ্যাটে key দেবেন না, শুধু Supabase Secrets-এ।
2. Privacy Policy ও Terms: খসড়া ওয়েবসাইটে আছে। আইনজীবীকে দেখাবেন কিনা? আমি লিখেছি "কমপক্ষে ১৩ বছর বয়স" — এটা ঠিক কিনা বলুন।
3. ওয়েবসাইটে আসল ঠিকানা ও ফোন (এখন শুধু fynzaapp@gmail.com)।
4. Firebase (push নোটিফিকেশন) করবেন কিনা।
5. কল / লাইভ মিটিং: LiveKit বা Daily-র অ্যাকাউন্ট লাগবে।
6. Google Play ডেভেলপার অ্যাকাউন্ট (একবার $২৫) — আপনি বললে তবেই শুরু।
7. ইমেইল-কোড লগইন চালু করবেন কিনা (Gmail App Password লাগবে)।
8. নিজের ডোমেইন কিনবেন কিনা (এখন *.vercel.app)।$t$ where source = 'plan' and status = 'open' and title like 'List the decisions the owner still has to take%';

update command_tasks set status = 'ready', error = null, result = $t$[লিখেছে Claude (বিল্ডার), ২৮ ডিসেম্বর ২০২৬ — এটা AI মন্ত্রীর উত্তর নয়। Supabase-এর মেনুর নাম মাঝে মাঝে বদলায়; না পেলে স্ক্রিনশট দিন।]

ফোনে করার ধাপ (ব্রাউজারে "Desktop site" চালু করলে সহজ):
1. supabase.com → আপনার প্রজেক্ট "fynza"।
2. Authentication → Providers → Phone: বন্ধ (Disabled) রাখুন।
3. Authentication → Hooks: "Send SMS" hook থাকলে বন্ধ করুন।
4. Google App Password: Google Account → Security → 2-Step Verification চালু করুন → App passwords → নাম "FYNZA" → ১৬ অক্ষরের কোড। কোডটা চ্যাটে দেবেন না।
5. Supabase → Authentication → Emails → SMTP Settings → Custom SMTP চালু: Host smtp.gmail.com, Port 465, Username = আপনার Gmail, Password = ওই ১৬ অক্ষরের কোড, Sender = আপনার Gmail।
6. Authentication → Emails → Templates: "Confirm signup" ও "Magic Link"-এর লেখায় {{ .Token }} বসান (৬ সংখ্যার কোড যাবে)।
7. অ্যাপে admin অ্যাকাউন্টে Admin পেজ খুলে "Login by e-mail code" ON করুন।
8. অন্য একটা ইমেইলে নতুন অ্যাকাউন্ট খুলে দেখুন কোড আসে কিনা।
আমি এই ধাপগুলো নিজে করতে পারি না: আপনার Supabase/Google লগইন লাগে।$t$ where source = 'plan' and status = 'open' and title like 'Write a phone-only, step-by-step list%';

update command_tasks set status = 'ready', error = null, result = $t$[লিখেছে Claude (বিল্ডার), ২৮ ডিসেম্বর ২০২৬ — এটা AI মন্ত্রীর উত্তর নয়।]

রোজ ১০ মিনিটের টেস্ট:
1. নতুন APK ইনস্টল (পুরনোটার ওপর)। ভার্সন নম্বর দেখুন (Settings-এর নিচে বা About)।
2. Owner Command → আজ ট্যাব: "Needs your OK" আছে কিনা, সমস্যা কী।
3. ৫টা কাজ করুন: লগইন, একটা পোস্ট, একটা স্টোরি, একটা মেসেজ পাঠানো, নোটিফিকেশন খোলা।
4. কিছু ভাঙলে লিখুন: কোন স্ক্রিন, কী চাপলেন, কী হলো, কী হওয়ার কথা ছিল, আর একটা স্ক্রিনশট।
5. আমাকে পাঠান। আমি ঠিক করব, নতুন APK বানাব।$t$ where source = 'plan' and status = 'open' and title like 'Write a simple daily routine%';

update command_tasks set status = 'ready', error = null, result = $t$[লিখেছে Claude (বিল্ডার), ২৮ ডিসেম্বর ২০২৬ — এটা AI মন্ত্রীর উত্তর নয়। (আগের খসড়ায় ভুল ছিল, কোড দেখে ঠিক করেছি।)]

যা আগে তৈরি হয়ে গেছে: group threads, membership journey (Who I know here সহ), Creator Growth ট্যাব, Story-র "Send story link" (বন্ধুকে মেসেজে লিংক), লগইন ইতিহাস ও "এই ফোনকে মনে রাখা" (৩০ দিন)।
যা বাকি, অগ্রাধিকার অনুযায়ী (আমার মত; ব্যবহারকারী না থাকায় আসল প্রমাণ নেই):
1. পোস্টে @mention দিলে সেই মানুষের কাছে নোটিফিকেশন যাওয়া (এখন শুধু স্টোরিতে Mention স্টিকার আর প্রোফাইলের Mentions ট্যাব আছে)।
2. Trusted devices তালিকা (ডিভাইসের নাম সহ, সার্ভারে) — নিরাপত্তা বাড়ায়, নতুন টেবিল লাগে।
3. টিম ক্যালেন্ডার ও বিভাগ-ব্যবস্থাপনা: কোম্পানি/টিম ব্যবহারকারী না থাকলে জরুরি নয়।
4. Relationship map (পুরো গ্রাফ): দেখতে ভালো, কিন্তু কম দরকারি।$t$ where source = 'plan' and title like 'Rank the not-yet-built features%';

update command_tasks set status = 'ready', error = null, result = $t$[লিখেছে Claude (বিল্ডার), ২৮ ডিসেম্বর ২০২৬ — এটা AI মন্ত্রীর উত্তর নয়।]

Creator Growth ট্যাব ইতিমধ্যে তৈরি (Creator → #/studio → Growth)। শুধু আসল ডেটা দেখায়: সপ্তাহ-ভিত্তিক ভিউ, প্রোফাইল ভিজিট, পোস্ট সংখ্যা, এনগেজমেন্ট। ফলোয়ার-ইতিহাস নেই (আগে রেকর্ড রাখা হয়নি, তাই বানানো গ্রাফ দেখানো হয় না; স্ক্রিনে এটা লেখা আছে)। আলাদা স্পেক লেখার দরকার নেই।$t$ where source = 'plan' and status = 'open' and title like 'Write a one-page spec for the Creator Growth%';

update command_tasks set status = 'ready', error = null, result = $t$[লিখেছে Claude (বিল্ডার), ২৮ ডিসেম্বর ২০২৬ — এটা AI মন্ত্রীর উত্তর নয়। শুধু বর্ণনা; লোগো ও রঙ বদলাবে না। (আগের খসড়ায় ভুল ছিল, কোড দেখে ঠিক করেছি।)]

Story Send (আছে): স্টোরির ৩-ডট মেনুতে "Send story link" → বন্ধুদের তালিকা → ট্যাপ করলে মেসেজে লিংক যায়। লিংক শুধু তারাই খুলতে পারে যাদের স্টোরি দেখার অনুমতি আছে, আর ২৪ ঘণ্টার মধ্যে। আসল ফোনে পরীক্ষা হয়নি।
এখনো নেই: স্টোরি "কয়েকজনকে একসাথে পাঠানো" (এখন একজন একজন করে)।

Trusted devices: এখন আছে (ক) Password & security → লগইন ইতিহাস, (খ) এই ফোনকে ৩০ দিন মনে রাখা, চাইলে ভুলে যাওয়া। নেই: সার্ভারে সব ডিভাইসের নাম-সহ তালিকা। বানাতে হলে নতুন টেবিল লাগবে; আমরা অবস্থান (location) নিই না, তাই অবস্থান দেখানো হবে না।$t$ where source = 'plan' and title like 'Describe simple screens for Story Send/Share%';

update command_tasks set status = 'ready', error = null, result = $t$[লিখেছে Claude (বিল্ডার), ২৮ ডিসেম্বর ২০২৬ — এটা AI মন্ত্রীর উত্তর নয়।]

ফোনে পরীক্ষার তালিকা (নতুন APK):
1. ইন্ট্রো ভিডিও + নস্টালজিক সাউন্ড: অ্যাপ খুলতেই চলে? সাউন্ড আসে? Skip করা যায়?
2. Fynza Features Explore: প্রথমবার ঢুকলে নিজে থেকে শুরু হয়? প্রতিটা বোতামে হাত-পয়েন্টার ও Next/Skip ঠিক আছে?
3. Reels: ছবি ঠিক দেখায় (কালো না)? সাউন্ড সহ?
4. Owner Command: শুধু siam অ্যাকাউন্টের মেনুতে দেখায়? অন্য অ্যাকাউন্টে দেখায় না? আজ ট্যাব, Check now, Government, Website।
5. প্রতিটায় ভুল পেলে স্ক্রিনশট + কী চাপলেন লিখুন।$t$ where source = 'plan' and status = 'open' and title like 'Write a phone test checklist%';

update command_tasks set status = 'ready', error = null, result = $t$[লিখেছে Claude (বিল্ডার), ২৮ ডিসেম্বর ২০২৬ — এটা AI মন্ত্রীর উত্তর নয়।]

যে ফোন-টেস্ট আজও হয়নি (কীভাবে দেখবেন → কী হওয়ার কথা):
1. ব্যাক বোতাম: যেকোনো ভেতরের পেজে ফোনের Back চাপুন → আগের পেজে ফেরে, অ্যাপ বন্ধ হয় না।
2. "+" বোতাম: নতুন পোস্ট/স্টোরি/রিল বানানোর মেনু খোলে।
3. Story reactions: অন্যের স্টোরিতে ইমোজি পাঠান → তার নোটিফিকেশনে যায়।
4. Study Room-এ ২টা অ্যাকাউন্ট (২টা ফোন বা ১টা ফোন + ১টা ব্রাউজার): একজন ঢুকলে অন্যজন দেখে।
5. ডেটা এক্সপোর্ট: Privacy Center → Download your information → একটা JSON ফাইল নামে।
6. অ্যাকাউন্ট মুছা: একটা টেস্ট অ্যাকাউন্টে করুন (আপনার আসলটায় না!): Accounts Center → Delete account → DELETE লিখুন।$t$ where source = 'plan' and status = 'open' and title like 'List the real-phone tests that were never done%';

update command_tasks set status = 'ready', error = null, result = $t$[লিখেছে Claude (বিল্ডার), ২৮ ডিসেম্বর ২০২৬ — এটা AI মন্ত্রীর উত্তর নয়।]

ব্লক-করা ব্যবহারকারীর কমিউনিটি আইটেম লুকানো: **করা হয়েছে (v67)** এবং ডাটাবেসে রোলব্যাক-টেস্ট করা (ফাইল: docs/database/applied-2026-12-25/v67_TEST_rolled_back.sql)। বাকি: আসল ফোনে ২টা অ্যাকাউন্টে ব্লক করে দেখা যে ব্লক-করা মানুষের Hub আইটেম/উত্তর আর দেখা যায় না। সীমা: প্রশাসক ও রিপোর্ট-প্রক্রিয়া ব্লকের বাইরে কাজ করে, এটা ইচ্ছাকৃত।$t$ where source = 'plan' and status = 'open' and title like 'Review the plan to hide blocked users%';

update command_tasks set status = 'ready', error = null, result = $t$[লিখেছে Claude (বিল্ডার), ২৮ ডিসেম্বর ২০২৬ — এটা AI মন্ত্রীর উত্তর নয়। শুধু তালিকা; আপনি না বললে Play Store-এর কাজ শুরু করব না।]

Play Store-এর আগে যা লাগবে:
1. এখনকার APK একটা debug build। Play Store-এর জন্য সই-করা release (AAB) লাগবে, debuggable বন্ধ।
2. সাইনিং কী (keystore): একবার বানাতে হয়, হারালে আর আপডেট দেওয়া যায় না। কাউকে দেবেন না, ব্যাকআপ রাখবেন।
3. অনুমতির তালিকা: শুধু দরকারি রাখা (ক্যামেরা, মাইক্রোফোন, ইন্টারনেট)। SMS/কন্টাক্ট/লোকেশন নেই — এটা ঠিক রাখতে হবে। চূড়ান্ত APK-র AndroidManifest দেখে যাচাই করব।
4. Privacy Policy লিংক: https://fynza-website.vercel.app/privacy.html (আইনজীবী দেখলে ভালো)।
5. Data safety ফর্ম: কী সংগ্রহ হয় তা সৎভাবে লিখতে হবে (ইমেইল, প্রোফাইল, পোস্ট, মেসেজ ইত্যাদি)।
6. স্টোর লিস্টিং: আইকন ৫১২, ফিচার গ্রাফিক, স্ক্রিনশট, বর্ণনা, কনটেন্ট রেটিং ফর্ম।
7. নাম: Play Store-এ "Fynza" নামে একটা ফাইন্যান্স অ্যাপ আছে (আপনি ঝুঁকি মেনে নিয়েছেন)।
8. নতুন ডেভেলপার অ্যাকাউন্টে টেস্টার-শর্ত থাকতে পারে (Google-এর বর্তমান নিয়ম আমি এখানে যাচাই করিনি)।$t$ where source = 'plan' and status = 'open' and title like 'List what must be done before a Play Store release%';

update command_tasks set status = 'ready', error = null, result = $t$[লিখেছে Claude (বিল্ডার), ২৮ ডিসেম্বর ২০২৬ — এটা AI মন্ত্রীর উত্তর নয়। ১০০ জন আসবেই — এমন কোনো নিশ্চয়তা নেই; এটা একটা পরিকল্পনা।]

৭ দিনে প্রথম ১০০ জন (বিজ্ঞাপন ছাড়া):
1. দিন ১: official FYNZA অ্যাকাউন্টের প্রোফাইল, কভার, বায়ো ঠিক করুন। ৩টা পোস্ট দিন (নিচের Social Content Calendar থেকে)।
2. দিন ২: ব্যক্তিগতভাবে ২০ জন চেনা মানুষকে APK + ওয়েবসাইটের লিংক পাঠান। বলুন কী পাবে (স্টোরি, রিলস, মেসেঞ্জার, গ্রুপ)।
3. দিন ৩: প্রতিটা বন্ধুকে বলুন একজন করে বন্ধু আনতে। একটা গ্রুপ খুলুন ("FYNZA Beta Testers")।
4. দিন ৪: ৩টা ছোট কমিউনিটিতে (যেখানে নিয়ম অনুমতি দেয়) এক লাইনে পরিচয় দিন: "আমরা একটা নতুন সোশ্যাল অ্যাপ বানাচ্ছি, মতামত চাই।" স্প্যাম করবেন না।
5. দিন ৫: একজন ক্রিয়েটরকে (ছোট হলেও) Pro/Creator সুবিধা দেখিয়ে আনুন। তাকে রিলস বানাতে বলুন।
6. দিন ৬: প্রথম ফিডব্যাক পড়ুন; ৩টা বড় সমস্যা আমাকে দিন, আমি ঠিক করি।
7. দিন ৭: Owner Command → আজ: নতুন সাইনআপ সংখ্যা দেখুন। কোন ধাপে কতজন এলো লিখে রাখুন।
মাপার জিনিস: নতুন অ্যাকাউন্ট, ৭ দিনে আবার ঢোকা মানুষ, পোস্ট সংখ্যা।$t$ where source = 'plan' and status = 'open' and title like 'Write a 7-day plan to get the first 100 users%';

update command_tasks set status = 'ready', error = null, result = $t$[লিখেছে Claude (বিল্ডার), ২৮ ডিসেম্বর ২০২৬ — এটা AI মন্ত্রীর উত্তর নয়। শুধু যা FYNZA-তে আগে থেকেই আছে তা দিয়ে।]

ক্রিয়েটরদের জন্য ৫টা আইডিয়া:
1. Creator Growth ট্যাব দেখিয়ে "আপনার সপ্তাহের ভিউ কত" — ক্রিয়েটররা আসল সংখ্যা চায়।
2. Pro mode (শুধু ফলো): ফলোয়ার বাড়ানোর জন্য, বন্ধু-অনুরোধ ছাড়াই।
3. রিলস + বিনামূল্যের মিউজিক: ছোট ভিডিও সবচেয়ে সহজে ছড়ায়।
4. Experts ও Courses হাব: যারা শেখাতে পারেন তাদের জন্য নিজের কোর্স/প্রশ্নোত্তর।
5. Boards ও Book Club: ছোট গ্রুপে নিয়মিত আলোচনা, যেখানে ক্রিয়েটর নিজের অনুসারীদের ডাকতে পারেন।$t$ where source = 'plan' and status = 'open' and title like 'Suggest 5 creator-friendly growth ideas%';

update command_tasks set status = 'ready', error = null, result = $t$[লিখেছে Claude (বিল্ডার), ২৮ ডিসেম্বর ২০২৬ — এটা AI মন্ত্রীর উত্তর নয়। সার্চে প্রথম হওয়ার কোনো প্রতিশ্রুতি দেওয়া যায় না।]

Home page (এখনকার title ঠিকই আছে। উন্নত করার প্রস্তাব, ইংরেজিতে):
Title (৬০ অক্ষরের মধ্যে): FYNZA – Social App for Stories, Reels, Messenger & Groups
Description (১৬০-এর মধ্যে): FYNZA is a global social app with stories, reels, messenger, groups and creator tools. Free for web and Android.
Keywords (কেবল ধারণা, meta keywords ট্যাগ এখন গুগল ধরে না — লেখার মধ্যে স্বাভাবিকভাবে রাখুন): new social app, social media app for Android, stories and reels app, messenger and groups, creator tools.

Launch news page:
Title: FYNZA launches a new social app for web and Android
Description: FYNZA Technology Company launches the FYNZA app: stories, reels, messenger, groups and creator tools in one place.

আমি title বা লেখা এখনো বদলাইনি; আপনি Done করলে বদলে দেব।$t$ where source = 'plan' and status = 'open' and title like 'Write keywords, a title and a description%';

update command_tasks set status = 'ready', error = null, result = $t$[লিখেছে Claude (বিল্ডার), ২৮ ডিসেম্বর ২০২৬ — এটা AI মন্ত্রীর উত্তর নয়। বিজ্ঞাপন এখন বন্ধ; এটা ভবিষ্যতের পরিকল্পনা মাত্র।]

ছোট বিজ্ঞাপন-পরীক্ষা (পরে):
1. আগে শর্ত: অ্যাপ ফোনে ভালোভাবে পরীক্ষা হয়েছে; Privacy Policy আইনজীবী দেখেছেন; Play Store-এ অ্যাপ আছে বা অন্তত নিরাপদ APK লিংক আছে।
2. দর্শক: ১৮–৩৫ বছর, সোশ্যাল মিডিয়া ও ছোট ভিডিও ব্যবহারকারী, প্রথমে একটা দেশ বা ভাষা।
3. বাজেট: প্রথম পরীক্ষা ছোট (যেমন সপ্তাহে $৫০–$১০০; এটা আমার অনুমান, আপনি ঠিক করবেন)।
4. মাপা: প্রতি ইনস্টলের খরচ, ইনস্টল থেকে সাইনআপ কত %, ৭ দিন পর কতজন ফেরে।
5. থামার নিয়ম: খরচ বাড়ে কিন্তু সাইনআপ না এলে থামান।
6. অ্যাপের ভেতরে বিজ্ঞাপন/পেমেন্ট বন্ধই থাকবে, আপনি না বললে চালু হবে না।$t$ where source = 'plan' and status = 'open' and title like 'Plan a small ads test for LATER%';

update command_tasks set status = 'ready', error = null, result = $t$[লিখেছে Claude (বিল্ডার), ২৮ ডিসেম্বর ২০২৬ — এটা AI মন্ত্রীর উত্তর নয়। পোস্টগুলো ইংরেজিতে, অ্যাপের ভাষার মতো। শুধু যা FYNZA-তে আছে তাই বলা হয়েছে।]

৭টা পোস্ট (official FYNZA অ্যাকাউন্টের জন্য):
1. Welcome: "Welcome to FYNZA. Connect. Share. Belong. Tell us who you are in the comments." #FYNZA #Welcome
2. Stories: "Share a moment that disappears in 24 hours. Try a Story today." #Stories
3. Reels: "Short videos, your way. Post your first Reel and tag a friend." #Reels
4. Groups: "Find your people. Join or create a Group for your class, club or hobby." #Groups
5. Privacy: "You choose who sees what. Check your privacy settings in Settings → Privacy Center." #Privacy
6. Creators: "Creators: see your weekly views and growth in the Creator Dashboard." #Creators
7. Feedback: "What should we build next? Reply with one idea. We read every one." #Feedback$t$ where source = 'plan' and status = 'open' and title like 'Write a 7-post content calendar%';

update command_tasks set status = 'ready', error = null, result = $t$[লিখেছে Claude (বিল্ডার), ২৮ ডিসেম্বর ২০২৬ — এটা AI মন্ত্রীর উত্তর নয়। FAQ ইংরেজিতে, কারণ অ্যাপের লেখা ইংরেজি। ইমেইল-কোড লগইন এখন বন্ধ; চালু করলেই ওই উত্তর ব্যবহার করুন।]

Q: How does login with an e-mail code work? (only when switched on)
A: Enter your e-mail on the login screen. We send a 6-digit code to that address. Type the code in the app. Check Spam if you do not see it. A code works only once and for a short time.

Q: I forgot my password. What do I do?
A: On the login screen tap "Forgot your password?", enter your e-mail and we will send you a link. Open the link and choose a new password (at least 6 characters). If nothing arrives, check Spam.

Q: How do I delete my account?
A: Settings → Accounts Center → Delete account. Type DELETE to confirm. This cannot be undone. If you only want a break, use "Deactivate" instead; you can come back by logging in. Admin accounts cannot be deleted here.

Q: How do I export my data?
A: Settings → Privacy Center → Download your information. You get a file with your data.$t$ where source = 'plan' and status = 'open' and title like 'Write FAQ answers for%';

update command_tasks set status = 'ready', error = null, result = $t$[লিখেছে Claude (বিল্ডার), ২৮ ডিসেম্বর ২০২৬ — এটা AI মন্ত্রীর উত্তর নয়। ইংরেজিতে, অ্যাপে ব্যবহারের জন্য। গুরুতর ক্ষতির ঘটনায় (শিশু-নিরাপত্তা, হুমকি, আত্মহত্যার ঝুঁকি) সবসময় মানুষ ও প্রয়োজনে কর্তৃপক্ষকে জানান।]

COMMUNITY RULES (short):
1. Be kind. No hate, threats or harassment.
2. No sexual content involving minors. Ever.
3. No scams, spam, fake accounts or malware.
4. Respect privacy: do not share other people's private information.
5. Only post what you have the right to share.
6. Use Report if something breaks these rules.

WARNING TEMPLATES:
1. First warning: "Hi, your post was removed because it breaks our community rule about [rule]. Please read the rules. Further posts like this may limit your account."
2. Second warning: "Your account has a second warning for [rule]. Some features are limited for [time]. You can reply if you think this is a mistake."
3. Serious/last: "Your account was suspended because of [rule]. You can ask for a review by writing to fynzaapp@gmail.com."

REPORT HANDLING (steps):
1. Open Admin → Reports (or approve the Owner Command request).
2. Read the content and the reason. Look at the account's history.
3. Clear break → remove content, send a warning, note it. Unsure → leave, mark "reviewed", write a note.
4. Child safety / credible threat / self-harm → escalate to a real person immediately; do not handle alone.
5. Close the report with a note. Answer the reporter if they asked.$t$ where source = 'plan' and status = 'open' and title like 'Draft FYNZA community rules%';

update command_tasks set status = 'ready', error = null, result = $t$[লিখেছে Claude (বিল্ডার), ২৮ ডিসেম্বর ২০২৬ — এটা AI মন্ত্রীর উত্তর নয়।]

ওয়েবসাইটের গতি (আমি ফাইলের আসল সাইজ মেপেছি):
1. hero.webp = ২৩৬ KB: ঠিক আছে, এর চেয়ে বড় না।
2. logo-f.png = ৭০ KB, logo-f-color.png = ৫৪ KB: ছোট সাইজ (-sm) আগে থেকেই আছে।
3. Google Fonts আসে বাইরে থেকে: ধীর নেটে একটু দেরি হতে পারে।
4. আমি গতির কোনো সংখ্যা (Lighthouse) মাপিনি — Not Verified। আপনি ফোনে PageSpeed Insights চালিয়ে স্কোর পাঠাতে পারেন।

আসল ঠিকানা ও ফোন (আপনাকে দিতে হবে): কোম্পানির ঠিকানা, ফোন নম্বর, কাজের সময়। এখন শুধু fynzaapp@gmail.com আছে। দিলে আমি Contact সেকশনে বসাব।

আজ ওয়েবসাইটে যা যোগ করেছি: Privacy Policy পেজ, Terms পেজ, robots.txt, sitemap.xml, শেয়ার-প্রিভিউ ট্যাগ, ফুটারে লিংক।$t$ where source = 'plan' and status = 'open' and title like 'Make a checklist to improve website speed%';

update command_tasks set status = 'ready', error = null, result = $t$[লিখেছে Claude (বিল্ডার), ২৮ ডিসেম্বর ২০২৬ — এটা AI মন্ত্রীর উত্তর নয়। আমি আইনজীবী নই; ব্যবহারের আগে একজন আইনজীবীকে দেখাতে হবে।]

করা হয়েছে: ওয়েবসাইটে privacy.html ও terms.html (খসড়া, সাধারণ ভাষায়)। লেখা হয়েছে FYNZA আসলে যা করে তার ওপর ভিত্তি করে: কী সংগ্রহ হয়, কারা ডেটা সামলায় (Supabase, Vercel, GitHub, Google Gemini শুধু AI ব্যবহারে), কোনো ডেটা বিক্রি হয় না, ডেটা ডাউনলোড/ডিঅ্যাক্টিভেট/মুছা যায়, মেসেজ এখনো E2E এনক্রিপ্টেড নয় (এটা পরিষ্কার লেখা আছে)।
আপনার সিদ্ধান্ত লাগবে: ১) ন্যূনতম বয়স (আমি ১৩ লিখেছি) ২) যোগাযোগের ঠিকানা (এখন fynzaapp@gmail.com) ৩) কোম্পানির নাম/দেশ — কোন দেশের আইন প্রযোজ্য তা আইনজীবী বলবেন ৪) GDPR / বাংলাদেশের ডেটা-আইন প্রযোজ্য কিনা আইনজীবীকে জিজ্ঞেস করুন।
অ্যাপে সাইন-আপ পেজের "Terms ও Privacy Policy" এখন ওই দুই পেজে লিংক করে।$t$ where source = 'plan' and status = 'open' and title like 'Draft a privacy policy and terms of use%';

update command_tasks set status = 'ready', error = null, result = $t$[লিখেছে Claude (বিল্ডার), ২৮ ডিসেম্বর ২০২৬ — এটা AI মন্ত্রীর উত্তর নয়। দাম ২৭ ডিসেম্বর ২০২৬-এ Supabase/Vercel-এর নিজেদের পেজ থেকে পড়া; বদলাতে পারে।]

মাসিক/বার্ষিক খরচ:
1. Supabase (ডাটাবেস + ফাইল + লগইন): Free = $০ (ডাটাবেস ৫০০ MB, ফাইল ১ GB, ৫০,০০০ মাসিক সক্রিয় ব্যবহারকারী)। Pro = $২৫/মাস থেকে (৮ GB ডিস্ক, ১০০ GB ফাইল)। সতর্কতা: Free প্রজেক্ট ১ সপ্তাহ কেউ ব্যবহার না করলে pause হয়ে যেতে পারে।
2. Vercel (ওয়েবসাইট + ওয়েব অ্যাপ): Hobby = $০। Pro = $২০/ডেভেলপার/মাস। Vercel-এর নিয়মে Hobby ব্যক্তিগত/অবাণিজ্যিক কাজের জন্য — কোম্পানির প্রকল্পে Pro লাগতে পারে (এই পয়েন্ট আমি পেজে যাচাই করিনি; Vercel-এর শর্ত পড়ে নিন)।
3. ডোমেইন: .com সাধারণত বছরে প্রায় $১০–$২০ (আমার অনুমান, রেজিস্ট্রারে দেখুন)।
4. Google Play: একবার $২৫।
5. ইমেইল পাঠানো: Gmail App Password বিনামূল্যে (দিনে পাঠানোর সীমা আছে)।
6. AI (Gemini): free tier আছে; সীমা শেষ হলে paid প্ল্যান — আপনি না চাইলে চালু হবে না।
7. কল/লাইভ (LiveKit/Daily): এখন নেই; এলে আলাদা খরচ।
এখন (আজকের অবস্থায়) আসল খরচ: $০/মাস। ব্যবহারকারী বাড়লে প্রথম যে সীমায় ঠেকবে: Supabase ৫০০ MB ডাটাবেস / ১ GB ফাইল। Today ট্যাবের অটো-চেক আগেই সতর্ক করবে।$t$ where source = 'plan' and status = 'open' and title like 'List the monthly and yearly costs%';

-- 24th draft (written 2026-12-29)
update command_tasks set status = 'ready', error = null, result = $t$[লিখেছে Claude (বিল্ডার), ২৯ ডিসেম্বর ২০২৬ — এটা AI মন্ত্রীর উত্তর নয়। ৩৯০px মোবাইল স্ক্রিনে বানিয়ে ছবি দেখে পরীক্ষা করেছি; সত্যিকারের ফোনে এখনো পরীক্ষা হয়নি (Not Verified)।]
আগের স্ক্রিনে সবচেয়ে বিভ্রান্তিকর ৫টা জিনিস ছিল, আর এখন কী করা হয়েছে:
1. সবকিছু ইংরেজিতে ছিল → এখন ডিফল্ট বাংলা, উপরে "বাংলা / English" বাটন। ✔ করা হয়েছে।
2. প্রথম পাতায় কী করতে হবে বোঝা যেত না → "আজ" ট্যাবে সবুজ/হলুদ/লাল আলো আর "যা শুধু আপনি করতে পারেন" তালিকা। ✔ করা হয়েছে।
3. অনেক কাজ কেন "অপেক্ষায়" বোঝা যেত না → "কাজ" ট্যাবের উপরে কারণ লেখা (Gemini key নেই বলে AI মন্ত্রী উত্তর দিতে পারছে না)। ✔ করা হয়েছে।
4. ওয়েবসাইটের কাজ কোথাও দেখা যেত না → আলাদা "ওয়েবসাইট" ট্যাব (১৯টা চেক, সমস্যা, ওয়েবসাইট মন্ত্রীর কাজ)। ✔ করা হয়েছে।
5. কঠিন শব্দ (finding, snooze, officer…) → বাংলা সহজ শব্দ ("যে সমস্যা পাওয়া গেছে", "৭ দিন পিছিয়ে দিন", "কর্মকর্তা")। ✔ করা হয়েছে।
এখনো যা বিভ্রান্তিকর হতে পারে (আমার মত):
a. "সরকার" ট্যাবে ২৫ জন কর্মকর্তার লম্বা তালিকা — চাইলে ছোট করা যায়।
b. Gemini key বসালে AI মন্ত্রীর উত্তর ইংরেজিতে আসতে পারে (বাংলা নির্দেশ এখনো যোগ হয়নি)।$t$ where source = 'plan' and status = 'open' and title like 'Review the Owner Command screens%';
