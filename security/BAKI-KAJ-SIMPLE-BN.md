# বাকি কাজ (সহজ তালিকা) — ২০২৬-১২-২১

## নতুন: Owner Command (শুধু আপনার ব্যক্তিগত AI এক্সপার্ট টিম) — বানানো হয়েছে
- অ্যাপে: Menu → "Owner Command (AI team)" (শুধু অ্যাডমিন অ্যাকাউন্টে দেখা যায়; প্রথমবার "Make this account the owner" চাপলে শুধু ওই অ্যাকাউন্ট খুলতে পারবে, সার্ভারে আটকানো)।
- ওয়েবসাইটেও একই অ্যাপ (fynza-os.vercel.app) — একই জায়গায় একই স্ক্রিন।
- ১৫ জন এক্সপার্ট: Chief of Staff, Personal Assistant, Product & Roadmap, UI/UX, App QA & Bug Triage, Security & Privacy Reviewer, Growth & Marketing, SEO, Ads, Social Media Content, Customer Support, Community Moderation Lead, Website & Hosting, Legal & Policy Drafts, Finance & Pricing Planner।
- এক্সপার্টরা শুধু প্ল্যান/ড্রাফট/পরামর্শ লেখে। পোস্ট, টাকা খরচ বা অ্যাপে কিছু বদলাতে পারে না। উত্তর ভুলও হতে পারে — আপনি যাচাই করবেন।

## আপনার করণীয় (এগুলো আমি করতে পারি না)
1. নতুন APK ফোনে ইনস্টল করে সব দেখুন: শুরুর intro ভিডিও + সাউন্ড, Fynza Features Explore, Reels-এর ছবি, Owner Command। কিছু ভুল লাগলে কোথায়, কী দেখলেন লিখে জানান।
2. Owner Command প্রথমবার খুলুন: Menu → "Owner Command (AI team)" → "Make this account the owner"। **কোন অ্যাকাউন্টে (siam না fynza) চাপছেন ভেবে নিন** — একবার ওনার হলে অন্যটি খুলতে পারবে না। পরে Settings → "Give up ownership" দিয়ে ছাড়া যায়।
3. AI চালু করতে Gemini key: Supabase → Edge Functions → Secrets → নাম `GEMINI_API_KEY`। (FYNZA Assistant-এর জন্য আগেই বসানো থাকলে আবার লাগবে না।) Key চ্যাটে দেবেন না। Owner Command → Settings → AI connection-এ দেখবেন "AI key found" কিনা।
4. ইমেইল কোড লগইন চালু: Supabase → Authentication → Email Templates → "Magic Link" ও "Confirm signup"-এ `{{ .Token }}` বসান; নিজের ইমেইল সার্ভার (SMTP) সেট করুন (Gmail App Password শুধু ড্যাশবোর্ডে); Phone provider / SMS hook বন্ধ করুন; তারপর অ্যাপে Admin → System → "Login by e-mail code" → "Send test code" → কোড এলে "Switch ON"।
5. Push notification: Firebase প্রজেক্ট খুলে `google-services.json` ফাইলটা আমাকে দিন (এটা সিক্রেট নয়, key নয়)।
6. ভিডিও/ভয়েস কল: LiveKit বা Daily অ্যাকাউন্ট দরকার (তাদের key শুধু Supabase Secrets-এ)।
7. ইমেইল নোটিফিকেশন: Gmail App Password Supabase Secrets-এ।
8. Google Play-তে দিতে: Play Developer অ্যাকাউন্ট (একবার ২৫ ডলার)। আপনি বললে আমি Play-র জন্য প্রস্তুতি শুরু করব (এখন APK debug)।
9. Payments / Ads / Verified purchase: ইচ্ছা করে বন্ধ ("Coming soon")। চালু করতে চাইলে পেমেন্ট প্রোভাইডার ও আইনি বিষয় ঠিক করতে হবে।
10. (ঐচ্ছিক) "Leaked password protection" — শুধু Supabase Pro প্ল্যানে।

## আমার করণীয় (আপনি "Start" বললে একটা একটা করে)
11. Owner Command-এর পরের ধাপ: টাস্কে ডেডলাইন, এক্সপার্টদের একে অপরকে কাজ দেওয়া, ফোনে নোটিফিকেশন (Firebase পেলে)।
12. Story-তে Send/Share মেনু।
13. Trusted devices (বিশ্বস্ত ডিভাইসের তালিকা)।
14. Hello banner, Creator Growth ট্যাব।
15. Group threads, relationship map, membership journey।
16. পুরো অ্যাপের অনুবাদ (এখন শুধু মেনু/সেটিংসের শিরোনাম)।
17. বানানো হয়নি: E2E এনক্রিপশন, Passkey, লাইভ কো-এডিট, কোর্স, book club, science lab, timeline, expert directory, presentation studio, AI agents / mini apps / digital twin, সাধারণ ভাষায় AI সার্চ।
18. AI Guardian এখন শব্দ-তালিকা নিয়মে চলে; আসল AI চাইলে Gemini key (শুধু Supabase Secrets-এ) লাগবে।

## সততার কথা
- আসল ফোনে চালিয়ে দেখা হয়নি (সবই মক সার্ভার/ব্রাউজারে টেস্ট)। Gemini-র আসল উত্তরও এখান থেকে টেস্ট করা যায়নি।
- "সম্পূর্ণ নিরাপদ" বলা হয়নি, বলা হবে না।
