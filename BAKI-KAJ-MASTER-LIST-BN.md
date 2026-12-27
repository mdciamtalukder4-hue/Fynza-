# FYNZA — যা এখনো বাকি (মাস্টার তালিকা) · ২০২৬-১২-১৬

> **২০২৬-১২-২৭: নতুন সহজ তালিকা `security/BAKI-KAJ-SIMPLE-BN.md`, পুরো হিসাব `security/FULL-AUDIT-BN.md`। এই ফাইল আরও পুরনো।**

> **২০২৬-১২-১৮: এই তালিকা অনেক পুরনো ও জটিল। নতুন সহজ তালিকা: `security/BAKI-KAJ-SIMPLE-BN.md`।**

**কীভাবে ব্যবহার করবেন:** প্রতিটি কাজের একটা নম্বর আছে। আমাকে লিখুন "#12 করো" (বা একসাথে "#3, #5, #8")। আমি একটার পর একটা করব।
**সততার নিয়ম:** যা বানানো হয়নি তা "বানানো হয়েছে" লেখা হয়নি। যা ফোনে পরীক্ষা হয়নি সেটা "ফোনে পরীক্ষা হয়নি" লেখা আছে। এই তালিকার কোনো কিছুই আসল ফোনে পরীক্ষিত নয় (আমার কাছে ফোন নেই)।

**বর্তমান অবস্থা:** আপনার ফোনে চলছে **FYNZA v1.98 (tag apk-102, ৬,৬২৩,১৩৮ bytes)**। লিংক: https://github.com/mdciamtalukder4-hue/Fynza-/releases/download/apk-102/FYNZA-v1.98.apk
গত রাউন্ডের নিরাপত্তা-পরিবর্তনগুলো শুধু **ডাটাবেসে** (সার্ভারে) — তাই নতুন APK লাগেনি, আর সেগুলো এখন v1.98-এও কার্যকর। কোড `upgrade` ব্রাঞ্চে, `main`-এ নয়; আপনি না বললে নতুন APK বানাব না।

---

## ক) আপনার করণীয় (আমি পারি না)

| # | কাজ | কেন |
|---|---|---|
| A1 | **ফোনে অ্যাপ খুলে সব স্ক্রিন দেখুন** (ফিড, স্টোরি, মেসেঞ্জার, গ্রুপ, Study Room, Community, World Tour, Settings, Admin)। "permission denied" বা ভাঙা কিছু দেখলে হুবহু লেখা/স্ক্রিনশট পাঠান | ডাটাবেসের অধিকার কড়া করেছি; আসল অ্যাপে চালিয়ে দেখা হয়নি। এটাই সবচেয়ে জরুরি |
| A2 | Supabase → Authentication-এ **Leaked password protection** চালু করুন | আমি Auth সেটিং বদলাতে পারি না |
| A3 | `siam` (admin) অ্যাকাউন্টের **recovery key** সেভ আছে কি না দেখুন | হারালে admin আটকে যাবে |
| A4 | সিদ্ধান্ত: পাসওয়ার্ড ন্যূনতম **৫ থেকে ৮** করব? | আপনার আগের সিদ্ধান্ত ৫ ছিল |
| A5 | সিদ্ধান্ত: "AI Guardian" নাম বদলে "Guardian (rules)" করব? | নামটা বিভ্রান্তিকর (এটা AI নয়) |
| A6 | সিদ্ধান্ত: admin কে হবে — `siam` (এখন admin) নাকি `fynza`? | আগের নোটে `fynza` ছিল, ডাটাবেসে এখন `siam` |
| A7 | Firebase প্রজেক্ট → `google-services.json` | Push notification-এর জন্য |
| A8 | Gmail App Password → Supabase → Edge Functions → Secrets (চ্যাটে দেবেন না) | Login-alert/email-notification |
| A9 | Supabase Auth: Phone provider ও Send-SMS hook বন্ধ (S5-এর পর) | SMS পরিষ্কার |
| A10 | ওয়েবসাইটে আসল ঠিকানা, ফোন, পরিসংখ্যান | এখন শুধু fynzaapp@gmail.com |
| A11 | Google Play developer account ($25) + release key | Play Store-এর জন্য |
| A12 | ভিডিও সার্ভিস অ্যাকাউন্ট (LiveKit/Daily ইত্যাদি) | লাইভ মিটিং/কল |
| A13 | Story নিয়ে ঠিক কোন অভিযোগ — জানান | আগে থেকেই বাকি |

---

## ✅ ২০২৬-১২-১৬ রাতে যা নতুন করে হয়ে গেছে (এই তালিকা থেকে কাটা)
| কাজ | অবস্থা |
|---|---|
| **স্টোরিতে ভিডিও আপলোড** (MP4/WebM/MOV, ≤৫০MB; দেখা, হোল্ডে থামা, মিউট, আর্কাইভ, হাইলাইট) | কোড হয়েছে, মক-সার্ভারে স্বয়ংক্রিয় টেস্ট পাস; **নতুন APK লাগবে**; আসল সার্ভার/ফোনে Not Verified। কারণ: আগে ছবি ছাড়া কোনো ভিডিও পিকারই ছিল না |
| **Explore FYNZA** — সব ফিচার এলাকা ধরে ধরে দেখানো গাইডেড ট্যুর (মেনু + Feature Hub + ওয়েলকাম ট্যুরের শেষ বোতাম) | কোড হয়েছে ও টেস্ট পাস; **নতুন APK লাগবে** |
| Storage ফাইল-সুরক্ষা (S1) | লাইভ, Verified |
| ai-chat Google-কল সীমা | লাইভ v11, Not Tested |
| Guardian বাংলিশ তালিকা (v60) | লাইভ, Verified |
| লগইনে "phone number" লেখা সরানো | কোড হয়েছে; নতুন APK লাগবে |

## খ) নিরাপত্তা — আমি করতে পারি (আপনার অনুমতি পেলে)

| # | কাজ | আকার | ঝুঁকি |
|---|---|---|---|
| S1 | ~~Storage `posts`/`stories` ফাইল-সুরক্ষা~~ — **হয়ে গেছে (v59, লাইভ ডাটাবেসে Verified)**। বাকি: আসল ফোনে ফিডের ছবি-ভিডিও ঠিক দেখায় কি না দেখা (A1) | — | — |
| S2 | **ai-chat**: ✅ Google-কল সীমা ৮ (v11) হয়ে গেছে (লাইভে Not Tested)। বাকি: CORS শুধু অ্যাপের ঠিকানা (ফোনে পরীক্ষা ছাড়া ঝুঁকি, তাই রাখিনি); প্রতি-মিনিট সীমা; ব্যর্থ উত্তরে কোটা ফেরত | ছোট | AI সাময়িক ভাঙতে পারে — ফোনে পরীক্ষা দরকার |
| S3 | **পাসওয়ার্ড ৮** (A4 হ্যাঁ হলে): নতুন/পরিবর্তিত পাসওয়ার্ডে ৮, পুরনোরা লগইন করতে পারবে | ছোট | কম |
| S4 | **predicate helper লুকানো** (`is_admin`, `is_friend`, `can_view_post` ইত্যাদি অন্যের তথ্য ফাঁস করে) — public/internal ফাংশন আলাদা করা | মাঝারি | RLS ভাঙতে পারে, ভালো টেস্ট দরকার |
| S5 | **SMS পরিষ্কার**: ধাপ ১ অচল ফোন-কোড সরানো (লগইনের "phone" লেখা আগেই ঠিক) → ধাপ ২ ২টি table + ৫টি ফাংশন drop (আগে backup, আপনার স্পষ্ট অনুমতি) | মাঝারি | কম |
| S6 | **group ফাংশনের `NULL role` ভঙ্গুর প্যাটার্ন** `coalesce` দিয়ে শক্ত করা | মাঝারি | কম |
| S7 | **বাকি ~১১০টি SECURITY DEFINER ফাংশন লাইন ধরে পড়া** (এখন শুধু শ্রেণি+fuzz) | বড় | নেই (শুধু পড়া) |
| S8 | **RLS policy প্রতিটি লাইন পড়া** (`post_polls` `pp_select` যাচাই করা হয়েছে — posts RLS মানে, ঠিক আছে ✅) | বড় | নেই |
| S9 | **Guardian উন্নতি**: (কিছু বাংলিশ শব্দ v60-এ যোগ ✅) বাকি বাংলিশ/ফাঁক-দেওয়া গালি, সতর্কীকরণ-পোস্টে false positive কমানো, scam তালিকা বড় করা, self-harm হলে শাস্তি নয়, সহায়তা-তথ্য দেখানো (আলাদা সিদ্ধান্ত) — সবকিছু মানুষের পর্যালোচনা সহ | মাঝারি | কম |
| S10 | **2FA শক্ত করা**: TOTP secret localStorage-এ সাধারণ লেখায় — সরানো/এনক্রিপ্ট করার উপায়; সার্ভারে ব্যাকআপ কোড | বড় | লগইন ভাঙার ঝুঁকি — সাবধানে |
| S11 | **Release build**: debuggable=false, release signing (Play Store প্রস্তুতির অংশ — আপনি এখন শুরু করতে বলেননি) | বড় | A11 লাগে |
| S12 | **ব্যাকআপ পরিকল্পনা**: row-ডেটা ব্যাকআপ (Supabase paid plan/export) | নির্ভর করে | — |

---

## গ) ছয়টি বড় prompt-এর বাকি অংশ

### Prompt 1 — Social & Community
বানানো আছে (কোড+ডাটাবেস, ফোনে পরীক্ষা নেই): সাহায্য/প্রশ্নোত্তর, সিদ্ধান্ত-ভোট, কমিউনিটি প্রজেক্ট, collab, পোর্টফোলিও, debate, skill exchange, feature requests, interest কমিউনিটি, স্মৃতি-টাইমলাইন, গ্রুপ Workspace (Tasks/Decisions/Notes/Meetings + AI মিটিং-সারাংশ)।
| # | বাকি | অবস্থা |
|---|---|---|
| P1-1 | গ্রুপ **thread** (আলোচনা-সুতো) | বানানো হয়নি |
| P1-2 | **সম্পর্ক-মানচিত্র** (relationship map) | বানানো হয়নি |
| P1-3 | **সদস্য-যাত্রা** (membership journey) | বানানো হয়নি |
| P1-4 | **Stage mode** (লাইভ অডিও) | Unavailable — অডিও সার্ভিস লাগে (A12) |
| P1-5 | **Block-aware কমিউনিটি কনটেন্ট** — ব্লক-করা ইউজারের কমিউনিটি আইটেম/উত্তর লুকানো | চেক/বানানো হয়নি — গোপনীয়তার দিক থেকে গুরুত্বপূর্ণ |

### Prompt 2 — World Tour
বানানো আছে: ২৩টি মডিউল (দেশ/শহর এক্সপ্লোরার, আবহাওয়া, মুদ্রা, ছুটি, রান্না, ভ্রমণ-পরিকল্পনা/বাজেট/ডকুমেন্ট ইত্যাদি) — সবই আসল পাবলিক API (Wikipedia, REST Countries, Open-Meteo, Nager.Date, Frankfurter, OpenStreetMap, TheMealDB), সূত্র দেখানো হয়।
| # | বাকি | অবস্থা |
|---|---|---|
| P2-1 | **আসল ইন্টারনেটে API পরীক্ষা** — আমার জায়গা থেকে এগুলো পৌঁছানো যায় না, শুধু নকল (mock) দিয়ে টেস্ট | Not Verified — ফোনে দেখুন |
| P2-2 | ৩৬০° স্ট্রিট-ট্যুর | Unavailable (লাইসেন্স-করা ছবির সার্ভিস) |
| P2-3 | লাইভ ফ্লাইট/ট্রেন/টিকিট/ভিসা নিয়ম | Unavailable — অনুমান করব না |
| P2-4 | প্রতিটি পেজের ভাষা-অনুবাদ | আংশিক (ইংরেজি) |
| P2-5 | রেফারেন্স-ছবির সাথে হুবহু মিল আপনার চোখে যাচাই | আপনার দেখা বাকি |

### Prompt 3 — Messenger & Group 3.0
আগে থেকে/এখন আছে: DM+গ্রুপ, ভয়েস/ছবি/ভিডিও/ফাইল, reaction, reply, edit, delete, read-receipt, forward, folders, disappearing messages, বার্তা-অনুবাদ (মেনুতে), pinned chats।
| # | বাকি | অবস্থা |
|---|---|---|
| P3-1 | ভিডিও/ভয়েস কল (১-১ ও গ্রুপ) | Unavailable (A12) |
| P3-2 | লাইভ মিটিং, স্ক্রিন-শেয়ার, ওয়েটিং রুম | Unavailable (A12); এখন শুধু শিডিউল + নোট |
| P3-3 | গ্রুপ ভয়েস রুম / লাইভ অডিও | Unavailable |
| P3-4 | **End-to-end encryption** | বানানো হয়নি; নকশা + স্বাধীন নিরাপত্তা-পরীক্ষা ছাড়া দাবি করব না |
| P3-5 | অ্যাপ বন্ধ থাকলে নোটিফিকেশন (Push) | Unavailable (A7) |
| P3-6 | Quiet hours শুধু ব্যাজ/ব্রাউজার-অ্যালার্ট থামায়, push নয় | সীমাবদ্ধতা |
| P3-7 | Disappearing messages শুধু নতুন বার্তায় | সীমাবদ্ধতা |
| P3-8 | এই prompt-এর প্রতিটি লাইন আলাদা করে মেলানো তালিকা আমার কাছে সংরক্ষিত নেই — prompt আবার পাঠালে লাইন-ধরে মিলিয়ে বাকিটা বের করব | — |

### Prompt 4 — Knowledge, Education & Research
বানানো আছে: Knowledge Hub, Research Center (OpenAlex — আসল গবেষণাপত্র, আমরা সারাংশ করি না), Learning Paths (AI + চেকলিস্ট), Study Rooms, Quizzes, Projects, Workspaces/Assignments/Attendance।
| # | বাকি | অবস্থা |
|---|---|---|
| P4-1 | Online Courses | Planned — আসল কনটেন্ট লাগে, ভুয়া কোর্স দেখাব না |
| P4-2 | Global Book Club | Planned |
| P4-3 | Interactive Science Lab | Planned |
| P4-4 | Interactive World Timeline | Planned |
| P4-5 | Global Expert Directory | Planned — বিশেষজ্ঞ যাচাইয়ের উপায় লাগে |
| P4-6 | Presentation Studio / Infographic Studio | Planned |
| P4-7 | লাইভ co-editing (একসাথে সম্পাদনা) | বানানো হয়নি |
| P4-8 | অডিও থেকে auto-caption/transcription | Unavailable — speech-to-text সার্ভিস লাগে |

### Prompt 5 — Business, Personal Life & Creator
বানানো আছে: Journal, Planner, Goals/Habits, Lists, Recipes, Decision matrix, Resume, Mind map, Art canvas, Family circle, AI টুল (idea/interview/career/plan), Creator Dashboard (শুধু আসল ডেটা), Marketplace, Pages।
| # | বাকি | অবস্থা |
|---|---|---|
| P5-1 | Creator **Growth ট্যাব** | বানানো হয়নি |
| P5-2 | Creator Insights-এ আরও গ্রাফ/Top Content (শুধু আসল ডেটা) | বাকি |
| P5-3 | পেমেন্ট, বিজ্ঞাপন, Verified কেনা | ইচ্ছাকৃতভাবে বন্ধ — "Coming soon in future" |
| P5-4 | হোমে "Hello, নাম" গ্রিটিং ব্যানার | বানানো হয়নি |
| P5-5 | Command Center আলাদা স্ক্রিন; প্রসঙ্গ-অনুযায়ী শর্টকাট | বাকি |
| P5-6 | Collaborative Boards, File Organizer | Planned |

### Prompt 6 — AI, Smart Tools & Feature Universe
বানানো আছে: Calculator, Converter, Password tool, World clock, QR scanner, Notes, Calendar, Feature Universe (এখন: ৪৭ Available, ১ In development, ১৩ Planned, ৬ Unavailable — সৎ তালিকা), Gemini সহকারী (১০ মোড, ভয়েস, মেমরি)।
| # | বাকি | অবস্থা |
|---|---|---|
| P6-1 | ভাষা-অনুবাদ সব স্ক্রিনে | In development — এখন শুধু মেনু/সেটিংস শিরোনাম/Hub; ১২ ভাষা মেশিন-অনুবাদ, ভাষাবিদ-যাচাই নেই |
| P6-2 | Natural-language AI search | Planned (শব্দ-খোঁজা আছে, AI-খোঁজা নেই) |
| P6-3 | AI যেন সেটিং বদলাতে পারে | বাকি (এখন শুধু কোথায় পাবেন দেখায়) |
| P6-4 | AI Model Comparison, AI Agents | Planned |
| P6-5 | Mini Apps Platform / Plugin Kit / Developer Sandbox | Planned |
| P6-6 | Digital Twin ও Simulation Lab | Planned |
| P6-7 | Gemini গতি/উত্তর আসল ফোনে | Not Verified (S2 দেখুন) |

---

## ঘ) পুরনো prompt/ব্রিফ থেকে বাকি

| # | বাকি | অবস্থা |
|---|---|---|
| O1 | **Story Send/Share** মেনু আইটেম | তৈরিই হয়নি |
| O2 | Settings: Restricted accounts, Mention/tag controls, Story privacy, Email notifications (কিছু আংশিক আছে) | যাচাই করে বাকিটা বানাব |
| O3 | **Trusted devices** তালিকা | বানানো হয়নি |
| O4 | **Passkeys** | বানানো হয়নি; ডোমেইন + WebAuthn লাগে |
| O5 | **Login-alert ইমেইল**, ইমেইল নোটিফিকেশন | বানানো হয়নি (A8) |
| O6 | Push notification | A7 লাগে |
| O7 | নোটিফিকেশন গ্রুপিং/র‍্যাংকিং | বাকি |
| O8 | ফিড ব্যক্তিগতকরণ (বর্তমান র‍্যাংকিংয়ের বাইরে) | বাকি |
| O9 | টিম ক্যালেন্ডার ভিউ, বিভাগ-ব্যবস্থাপনা, প্রতিষ্ঠান-অ্যাক্টিভিটি-ইতিহাস | বাকি |
| O10 | সম্পূর্ণ accessibility অডিট | বাকি |
| O11 | সার্ভার-সাইড ম্যালওয়্যার স্ক্যান (আপলোড) | বাইরের সার্ভিস/বড় কাজ |
| O12 | জরুরি-সেবা সংযোগ | দেশ-ভিত্তিক সরকারি চ্যানেল + আইনি পর্যালোচনা; শুধু মানব-escalation সম্ভব |
| O13 | মাল্টি-রিজিয়ন ডাটাবেস, CDN, ব্যাকআপ পরিকল্পনা | Supabase paid plan/অবকাঠামো সিদ্ধান্ত |
| O14 | Study timer ইতিহাস শুধু ফোনে সেভ | সীমাবদ্ধতা |
| O15 | ছবির নকল সংখ্যা (125K Reach, Level/XP ইত্যাদি) | ইচ্ছাকৃতভাবে বাদ — ভুয়া সংখ্যা দেখাব না |

---

## ঙ) আসল ফোন-টেস্ট (সবগুলো "না")
Back বাটন, "+" বাটন, Story reactions, দুই অ্যাকাউন্টে Study Room, ভাষা বদল, Gemini, Camera/Mic, অ্যাকাউন্ট ডিলিট, ডেটা এক্সপোর্ট, আপলোড/ডাউনলোড, 2FA-লগইন, লগইন-লক, নতুন ডাটাবেস-অধিকারে সব স্ক্রিন।
→ আপনি ফোনে দেখে **হুবহু এরর** পাঠালে আমি ঠিক করব।

## চ) প্রস্তাবিত ক্রম (আমার পরামর্শ, সিদ্ধান্ত আপনার)
1. **A1** (আপনি ফোনে সব দেখুন) — সবচেয়ে আগে
2. **A2, A3, A4** (দুই মিনিটের কাজ)
3. ~~S2 (কল-সীমা), S1 (ফাইল-সুরক্ষা)~~ হয়ে গেছে → **S5** (SMS পরিষ্কার)
4. **P1-5** (ব্লকের গোপনীয়তা) → **O1** (Story Send/Share) → **P5-1** (Growth ট্যাব)
5. পরে বড় কাজ: S7/S8 (পুরো অডিট), P6-1 (অনুবাদ), P1-1..3
6. বাইরের সার্ভিস লাগলে (A7, A8, A12): আপনি সেটআপ করলে তবেই push/ইমেইল/ভিডিও
