# বাকি কাজ (সহজ তালিকা) — ২০২৬-১২-২৭

পুরো হিসাব: `security/FULL-AUDIT-BN.md`। এই ফাইল শুধু ছোট তালিকা।
**সততার কথা:** আসল ফোনে কিছু চালিয়ে দেখা হয়নি। সব টেস্ট নকল সার্ভার/ডাটাবেস-রোলব্যাকে।

## আপনার করণীয় (আমি পারি না)
1. নতুন APK ফোনে ইনস্টল করে সব স্ক্রিন দেখুন। ভুল পেলে হুবহু লিখুন বা স্ক্রিনশট দিন।
2. Gemini key: Supabase → Edge Functions → Secrets → নাম `GEMINI_API_KEY` (চ্যাটে দেবেন না)। এটা ছাড়া Owner Command-এর AI, Captain রিভিউ আর "Find with AI" কাজ করবে না।
3. Owner Command: owner এখন `siam` অ্যাকাউন্ট (আগেই দাবি করা)। শুধু ওই অ্যাকাউন্টের Menu-তে "Owner Command" দেখায়। অন্য কারো মেনুতে দেখায় না, লিংক খুললে "Page not found"।
4. ইমেইল কোড লগইন, লগইন-অ্যালার্ট, ইমেইল নোটিফিকেশন: Gmail App Password শুধু Supabase ড্যাশবোর্ডে + Email Templates-এ `{{ .Token }}`। Phone provider ও SMS hook বন্ধ করুন।
5. Leaked password protection (Supabase Pro লাগে)।
6. `siam` অ্যাডমিনের recovery key সেভ আছে কিনা দেখুন।
7. Push: Firebase `google-services.json`।
8. কল/লাইভ মিটিং/ভয়েস রুম: LiveKit বা Daily অ্যাকাউন্ট।
9. Google Play অ্যাকাউন্ট ($২৫) — আপনি বললে তবেই শুরু।
10. পেমেন্ট/বিজ্ঞাপন/Verified কেনা — ইচ্ছা করে বন্ধ।
11. ওয়েবসাইটে আসল ঠিকানা, ফোন, পরিসংখ্যান।
12. ডিজাইন রেফারেন্স ছবির সাথে মেলানো আপনার চোখে দেখা।

## আমি করতে পারি কিন্তু এখনো করিনি (আপনি বললে)
13. File Organizer (কাজটা ঠিক কী করবে বললে বানাব)।
14. Mention-সিস্টেম (তারপর mention নিয়ন্ত্রণ)।
15. ফিড ব্যক্তিগতকরণ, টিম ক্যালেন্ডার, প্রতিষ্ঠান-অ্যাক্টিভিটি-ইতিহাস।
16. পুরো অ্যাপের অনুবাদ (এখন শুধু মেনু/সেটিংস/Hub)।
17. সম্পূর্ণ accessibility অডিট (স্ক্রিন-রিডার সহ)।
18. ডাটাবেসের সব ফাংশন ও RLS লাইন ধরে অডিট।
19. বানানো হয়নি: E2E এনক্রিপশন, Passkey, লাইভ কো-এডিট, Mini Apps, Digital Twin, AI Agents, ভেরিফায়েড বিশেষজ্ঞ/সার্টিফিকেট।

## এই রাউন্ডে নতুন হয়েছে (কোড + আমার টেস্টে পাস)
- Online Courses, Book Club, Collaboration Boards, Expert Directory (ডাটাবেস v68 লাইভ)।
- Science Lab, Presentation Studio, Infographic Studio, World Timeline।
- গ্রুপ Threads, গ্রুপে "My journey here" ও "Who I know here"।
- Creator Growth ট্যাব, নোটিফিকেশন গ্রুপিং, Story লিংক/Send, ব্লক-করা ইউজারের কমিউনিটি কনটেন্ট লুকানো (v67)।
- "Find with AI" (ফিচার খোঁজা + নিরাপদ সেটিং-প্রস্তাব, Confirm ছাড়া কিছু বদলায় না)।
- Owner Command: ১৬ জন (১৫ বিশেষজ্ঞ + Captain), ২৪টি কাজ, ওয়েব + অ্যাপ + ওয়েবসাইটের দরজা (`/owner`)।
