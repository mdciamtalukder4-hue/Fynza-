# বাকি কাজ (সহজ তালিকা) — ২০২৬-১২-২০

## আপনার করণীয়
1. নতুন APK ফোনে ইনস্টল করে সব দেখুন (বিশেষ করে Reels-এর ছবি, শুরুর intro ভিডিও, প্রথমবার "Fynza Features Explore" নিজে থেকে চালু হওয়া, ডেমো ভিডিও, Settings → About FYNZA; আগের লেখা: Reels-এর ভিডিও পরিষ্কার কি না, World Tour-এর ছবি, Storage পেজ)। কিছু ভাঙা দেখলে স্ক্রিনশট পাঠান।
2. Supabase ড্যাশবোর্ডে ইমেইল কোডের জন্য: Authentication → Email Templates → "Magic Link" ও "Confirm signup"-এ `{{ .Token }}` বসান।
3. Supabase-এ নিজের ইমেইল সার্ভার (SMTP) সেট করুন (Gmail App Password শুধু ড্যাশবোর্ডে বসাবেন, চ্যাটে নয়)।
4. Supabase Authentication-এ Phone provider / SMS hook বন্ধ করুন।
5. অ্যাপে Admin → System → "Login by e-mail code" → "Send test code" → কোড মিললে "Switch ON"।
6. (ঐচ্ছিক) "Leaked password protection" — শুধু Supabase Pro প্ল্যানে পাওয়া যায়।

## আমার করণীয় (আপনি বললে)
7. Firebase `google-services.json` পেলে Push notification।
8. Google Play-র প্রস্তুতি (আপনি বললে শুরু করব; এখন APK debug)।
9. যা এখনো বানানো হয়নি: E2E এনক্রিপশন, লাইভ ভিডিও মিটিং, Passkey, ইমেইল নোটিফিকেশন, কোর্স, লাইভ কো-এডিট, Story Send/Share মেনু, সব ভাষায় পুরো অনুবাদ।
10. AI Guardian আসল AI করতে চাইলে Gemini key (শুধু Supabase Secrets-এ) লাগবে।
