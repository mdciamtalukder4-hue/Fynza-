// Owner Command in Bangla. The owner reads Bangla, not English, so everything on the Owner Command screens is shown in simple Bangla by default,
// with a switch to English. The texts that come from the database (ministers, officers, problems, requests, notes) are English there;
// this file turns the known ones into Bangla. A text that is not known (for example one the owner typed himself) is shown exactly as it is.
import { useSyncExternalStore } from 'react';

const KEY = 'fz_oc_lang';
let lang = (() => { try { return localStorage.getItem(KEY) === 'en' ? 'en' : 'bn'; } catch (e) { return 'bn'; } })();
const subs = new Set();
export const getLang = () => lang;
export const setLang = (v) => {
  lang = v === 'en' ? 'en' : 'bn';
  try { localStorage.setItem(KEY, lang); } catch (e) { /* ignore */ }
  subs.forEach((f) => f());
};
export const useLang = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, getLang, getLang);
// L('English', 'বাংলা'): the text for the language that is on now.
export const L = (en, bn) => (lang === 'bn' && bn != null ? bn : en);
export const isBn = () => lang === 'bn';

const T = (x) => new Date(x).getTime();
export const ago = (x) => {
  const d = Math.max(0, Date.now() - T(x)); const m = Math.floor(d / 60000);
  if (m < 1) return L('just now', 'এইমাত্র');
  if (m < 60) return L(m + ' min ago', m + ' মিনিট আগে');
  const h = Math.floor(m / 60); if (h < 24) return L(h + ' h ago', h + ' ঘণ্টা আগে');
  const dd = Math.floor(h / 24); return dd < 30 ? L(dd + ' d ago', dd + ' দিন আগে') : new Date(x).toLocaleDateString();
};

export const statusText = (s) => ({
  open: L('Waiting', 'অপেক্ষায়'), ready: L('Answer ready', 'উত্তর তৈরি'), done: L('Done', 'শেষ'), cancelled: L('Cancelled', 'বাতিল'),
}[s] || s);
export const sevText = (s) => ({ high: L('Serious', 'জরুরি'), warn: L('Warning', 'সতর্কতা'), info: L('Note', 'জানানো') }[s] || s);

// ------------------------------------------------------------------ exact texts (ministers: their names, roles and duties as they are written by default)
const PAIRS = [
  // names
  ['Team Captain (Quality Checker)', 'টিম ক্যাপ্টেন (মান-পরীক্ষক)'], ['Chief of Staff', 'প্রধান সহকারী'], ['Personal Assistant', 'ব্যক্তিগত সহকারী'],
  ['Product & Roadmap Expert', 'প্রোডাক্ট ও পরিকল্পনা বিশেষজ্ঞ'], ['UI/UX Expert', 'ডিজাইন (UI/UX) বিশেষজ্ঞ'], ['App QA & Bug Triage Expert', 'অ্যাপ টেস্ট ও বাগ বিশেষজ্ঞ'],
  ['Security & Privacy Reviewer', 'নিরাপত্তা ও প্রাইভেসি পর্যালোচক'], ['Growth & Marketing Expert', 'প্রসার ও মার্কেটিং বিশেষজ্ঞ'], ['SEO Expert', 'সার্চ (SEO) বিশেষজ্ঞ'],
  ['Ads Expert', 'বিজ্ঞাপন বিশেষজ্ঞ'], ['Social Media Content Expert', 'সোশ্যাল মিডিয়া কনটেন্ট বিশেষজ্ঞ'], ['Customer Support Expert', 'গ্রাহক সহায়তা বিশেষজ্ঞ'],
  ['Community Moderation Lead', 'কমিউনিটি মডারেশন প্রধান'], ['Website & Hosting Expert', 'ওয়েবসাইট ও হোস্টিং বিশেষজ্ঞ'], ['Legal & Policy Drafts', 'আইন ও নীতিমালার খসড়াকারী'],
  ['Finance & Pricing Planner', 'অর্থ ও দাম পরিকল্পনাকারী'],
  // roles
  ['Checks that every expert is doing their work properly', 'প্রত্যেক বিশেষজ্ঞ ঠিকমতো কাজ করছে কিনা দেখে'],
  ['Keeps the whole team on track and writes status reports', 'পুরো টিমকে ঠিক পথে রাখে ও অবস্থার রিপোর্ট লেখে'],
  ['Daily plan, reminders, drafts of messages and emails', 'দিনের পরিকল্পনা, মনে করানো, মেসেজ ও ইমেইলের খসড়া'],
  ['Decides what to build next and in what order', 'পরে কী বানাতে হবে ও কোন ক্রমে, তা ঠিক করে'],
  ['Screens, flows and simple, clear design', 'স্ক্রিন, ধাপ ও সহজ পরিষ্কার ডিজাইন'],
  ['Test checklists and bug reports', 'টেস্ট চেকলিস্ট ও বাগ রিপোর্ট'],
  ['Reviews risks and privacy; gives a checklist (not a guarantee)', 'ঝুঁকি ও প্রাইভেসি দেখে; চেকলিস্ট দেয় (নিশ্চয়তা নয়)'],
  ['Launch plans, campaigns and community growth', 'লঞ্চের পরিকল্পনা, ক্যাম্পেইন ও কমিউনিটি বাড়ানো'],
  ['Search keywords, page titles and content ideas', 'সার্চ কিওয়ার্ড, পেজের নাম ও কনটেন্ট আইডিয়া'],
  ['Ad plans and budgets for later (ads are OFF in the app now)', 'পরের জন্য বিজ্ঞাপনের পরিকল্পনা ও বাজেট (অ্যাপে এখন বিজ্ঞাপন বন্ধ)'],
  ['Posts, captions and content calendars', 'পোস্ট, ক্যাপশন ও কনটেন্ট ক্যালেন্ডার'],
  ['Replies to users, FAQs and help articles', 'ব্যবহারকারীর উত্তর, FAQ ও সাহায্যের লেখা'],
  ['Community rules, report handling and safety guidelines', 'কমিউনিটির নিয়ম, রিপোর্ট সামলানো ও নিরাপত্তার নির্দেশনা'],
  ['Website, domain, hosting and speed', 'ওয়েবসাইট, ডোমেইন, হোস্টিং ও গতি'],
  ['Draft policies and terms (needs a real lawyer to check)', 'নীতিমালা ও শর্তের খসড়া (আসল আইনজীবীকে দেখাতে হবে)'],
  ['Costs, pricing ideas and simple budgets (planning only)', 'খরচ, দামের আইডিয়া ও সহজ বাজেট (শুধু পরিকল্পনা)'],
  // duties
  ["Check every expert's answer for mistakes, invented facts and unsafe claims", 'প্রতিটা বিশেষজ্ঞের উত্তরে ভুল, বানানো তথ্য ও বিপজ্জনক দাবি আছে কিনা দেখা'],
  ['Flag tasks that wait too long or have no answer', 'যে কাজ অনেক দিন অপেক্ষায় বা উত্তরহীন, তা চিহ্নিত করা'],
  ['Check that every expert has duties and real work on record', 'প্রত্যেকের দায়িত্ব ও আসল কাজের রেকর্ড আছে কিনা দেখা'],
  ['Write the team review for the owner', 'মালিকের জন্য টিমের রিভিউ লেখা'],
  ['Keep a list of what every expert is working on and what is stuck', 'কে কী কাজ করছে আর কোথায় আটকে আছে তার তালিকা রাখা'],
  ['Write a short status report on request (real numbers only)', 'চাইলে ছোট অবস্থার রিপোর্ট লেখা (শুধু আসল সংখ্যা)'],
  ['Suggest the next 3 actions for the owner', 'মালিকের জন্য পরের ৩টা করণীয় বলা'],
  ['Remind the owner of decisions that are still open', 'যে সিদ্ধান্ত এখনো বাকি, তা মনে করিয়ে দেওয়া'],
  ["Plan the owner's day in simple steps that work on a phone", 'ফোনে করা যায় এমন সহজ ধাপে মালিকের দিনের পরিকল্পনা'],
  ['Draft messages and e-mails for the owner', 'মালিকের জন্য মেসেজ ও ইমেইলের খসড়া লেখা'],
  ["Turn the owner's to-do items into short checklists", 'মালিকের করণীয়কে ছোট চেকলিস্ট বানানো'],
  ['Write step-by-step lists for Supabase, Vercel and Google tasks', 'Supabase, Vercel ও Google-এর কাজের ধাপে ধাপে তালিকা লেখা'],
  ['Rank the remaining FYNZA features by value, effort and risk', 'বাকি ফিচারগুলো লাভ, পরিশ্রম ও ঝুঁকি অনুযায়ী সাজানো'],
  ['Write a one-page spec for each feature before it is built', 'বানানোর আগে প্রতিটা ফিচারের এক পাতার বর্ণনা লেখা'],
  ['Check that new features do not break approved layouts', 'নতুন ফিচার অনুমোদিত লেআউট নষ্ট করছে কিনা দেখা'],
  ['Keep the roadmap list up to date', 'পরিকল্পনার তালিকা হালনাগাদ রাখা'],
  ['Review screens on a phone and list confusing parts', 'ফোনের স্ক্রিন দেখে যা গোলমেলে তার তালিকা করা'],
  ['Suggest simple flows and clear English wording', 'সহজ ধাপ ও পরিষ্কার ইংরেজি লেখা বলে দেওয়া'],
  ['Keep the logo, colours and approved layouts unchanged', 'লোগো, রঙ ও অনুমোদিত লেআউট অপরিবর্তিত রাখা'],
  ['Check that buttons are big enough and readable', 'বোতাম যথেষ্ট বড় ও পড়ার মতো কিনা দেখা'],
  ['Write a test checklist for every new APK', 'প্রতিটা নতুন APK-র জন্য টেস্ট চেকলিস্ট লেখা'],
  ['Turn bug reports into clear steps, expected and actual result', 'বাগের খবরকে পরিষ্কার ধাপ, কী হওয়ার কথা ও কী হলো—এভাবে লেখা'],
  ['Keep the list of phone tests that were never done', 'যে ফোন-টেস্ট এখনো হয়নি তার তালিকা রাখা'],
  ['Re-test fixed bugs', 'ঠিক করা বাগ আবার টেস্ট করা'],
  ['Review new features for privacy and security risks', 'নতুন ফিচারে প্রাইভেসি ও নিরাপত্তার ঝুঁকি দেখা'],
  ['Keep a checklist: permissions, secrets, accounts, data export and delete', 'চেকলিস্ট রাখা: অনুমতি, গোপন চাবি, অ্যাকাউন্ট, ডেটা এক্সপোর্ট ও মোছা'],
  ['Say clearly what is verified and what is not (never promise "secure")', 'কোনটা যাচাই হয়েছে আর কোনটা হয়নি তা পরিষ্কার বলা (কখনো "নিরাপদ" বলে প্রতিশ্রুতি নয়)'],
  ['Check the Play Store readiness items', 'Play Store-এর প্রস্তুতির বিষয়গুলো দেখা'],
  ['Plan how to get the first 100 users with no paid ads', 'টাকা-দেওয়া বিজ্ঞাপন ছাড়া প্রথম ১০০ জন ব্যবহারকারী পাওয়ার পরিকল্পনা'],
  ['Suggest community and creator growth ideas', 'কমিউনিটি ও ক্রিয়েটর বাড়ানোর আইডিয়া দেওয়া'],
  ['Write launch-week checklists', 'লঞ্চ-সপ্তাহের চেকলিস্ট লেখা'],
  ['Never copy other brands', 'অন্য ব্র্যান্ড কখনো নকল না করা'],
  ['Find keywords for the FYNZA website', 'FYNZA ওয়েবসাইটের জন্য কিওয়ার্ড খোঁজা'],
  ['Write page titles and descriptions', 'পেজের নাম (টাইটেল) ও বর্ণনা লেখা'],
  ['Suggest content ideas for the news page', 'নিউজ পেজের জন্য কনটেন্ট আইডিয়া দেওয়া'],
  ['Check the website for basic SEO problems', 'ওয়েবসাইটে সাধারণ SEO সমস্যা আছে কিনা দেখা'],
  ['Prepare an ads plan for later (ads are OFF in the app now)', 'পরের জন্য বিজ্ঞাপনের পরিকল্পনা বানানো (অ্যাপে এখন বিজ্ঞাপন বন্ধ)'],
  ['Write ad copy drafts and audience ideas', 'বিজ্ঞাপনের লেখার খসড়া ও কাদের দেখানো হবে তার আইডিয়া লেখা'],
  ['Suggest a small test budget and what to measure', 'ছোট পরীক্ষার বাজেট ও কী মাপতে হবে তা বলা'],
  ['Never promise results', 'ফলাফলের প্রতিশ্রুতি কখনো না দেওয়া'],
  ['Write a weekly content calendar for the official FYNZA account', 'অফিসিয়াল FYNZA অ্যাকাউন্টের জন্য সাপ্তাহিক পোস্টের ক্যালেন্ডার লেখা'],
  ['Write captions and hashtags', 'ক্যাপশন ও হ্যাশট্যাগ লেখা'],
  ['Suggest story and reel ideas', 'স্টোরি ও রিলের আইডিয়া দেওয়া'],
  ['Keep the brand voice friendly and simple', 'ব্র্যান্ডের ভাষা বন্ধুত্বপূর্ণ ও সহজ রাখা'],
  ['Write kind replies to user problems', 'ব্যবহারকারীর সমস্যায় ভদ্র উত্তর লেখা'],
  ['Maintain the FAQ (login, e-mail code, delete account, export data)', 'FAQ ঠিক রাখা (লগইন, ইমেইল কোড, অ্যাকাউন্ট মোছা, ডেটা এক্সপোর্ট)'],
  ['Write short help articles', 'ছোট সাহায্যের লেখা লেখা'],
  ['Never promise things the app cannot do', 'অ্যাপ যা পারে না তার প্রতিশ্রুতি কখনো না দেওয়া'],
  ['Draft community rules in plain language', 'সহজ ভাষায় কমিউনিটির নিয়ম লেখা'],
  ['Write warning and ban message templates', 'সতর্কতা ও ব্যানের মেসেজের নমুনা লেখা'],
  ['Define how reports are handled, step by step', 'রিপোর্ট কীভাবে সামলানো হবে তা ধাপে ধাপে ঠিক করা'],
  ['Say when a case must go to a real person', 'কোন ঘটনা আসল মানুষের কাছে যেতেই হবে তা বলা'],
  ['Check the website and the web app for speed and uptime problems', 'ওয়েবসাইট ও ওয়েব অ্যাপের গতি ও চালু-থাকার সমস্যা দেখা'],
  ['Plan the custom domain and e-mail address', 'নিজস্ব ডোমেইন ও ইমেইল ঠিকানার পরিকল্পনা'],
  ['List missing website information the owner must supply (address, phone)', 'ওয়েবসাইটের যে তথ্য মালিককে দিতে হবে (ঠিকানা, ফোন) তার তালিকা করা'],
  ['Keep a checklist for each website release', 'ওয়েবসাইটের প্রতিটা নতুন সংস্করণের চেকলিস্ট রাখা'],
  ['Draft the privacy policy and terms (a lawyer must check them)', 'প্রাইভেসি পলিসি ও শর্তাবলীর খসড়া লেখা (আইনজীবীকে দেখাতে হবে)'],
  ['List which laws may matter for each country', 'কোন দেশে কোন আইন লাগতে পারে তার তালিকা করা'],
  ['Draft notices for camera and microphone use', 'ক্যামেরা ও মাইক্রোফোন ব্যবহারের নোটিশের খসড়া লেখা'],
  ['Never give a final legal opinion', 'চূড়ান্ত আইনি মত কখনো না দেওয়া'],
  ['Keep a list of monthly and yearly costs (Supabase, Vercel, Google Play, domain, e-mail)', 'মাসিক ও বার্ষিক খরচের তালিকা রাখা (Supabase, Vercel, Google Play, ডোমেইন, ইমেইল)'],
  ['Make a simple budget template', 'সহজ বাজেটের নমুনা বানানো'],
  ['Suggest pricing ideas for later (payments are OFF now)', 'পরের জন্য দামের আইডিয়া দেওয়া (পেমেন্ট এখন বন্ধ)'],
  ['Show assumptions; this is planning, not tax advice', 'অনুমানগুলো দেখানো; এটা পরিকল্পনা, ট্যাক্সের পরামর্শ নয়'],

  // the planned tasks (written by the builder on 2026-12-27)
  ['Plan a small ads test for LATER (ads are OFF now): audience, budget range, what to measure', 'পরের জন্য ছোট বিজ্ঞাপন-পরীক্ষার পরিকল্পনা (এখন বিজ্ঞাপন বন্ধ): কাদের দেখানো হবে, বাজেট কত, কী মাপা হবে'],
  ['Write a phone-only, step-by-step list for the owner: Supabase e-mail templates, SMTP, Phone provider off, e-mail code switch ON', 'মালিকের জন্য শুধু ফোনে করার ধাপে ধাপে তালিকা: Supabase ইমেইল টেমপ্লেট, SMTP, Phone provider বন্ধ, ইমেইল-কোড সুইচ চালু'],
  ['Write a simple daily routine for the owner to test the APK and report problems', 'APK টেস্ট করে সমস্যা জানানোর জন্য মালিকের সহজ রোজকার নিয়ম লেখা'],
  ['Every week: review all answers marked "Answer ready" and flag any invented facts or unsafe claims', 'প্রতি সপ্তাহে: "উত্তর তৈরি" সব উত্তর দেখা এবং বানানো তথ্য বা বিপজ্জনক দাবি চিহ্নিত করা'],
  ['Run the first full team check and tell the owner which experts have no work or no answers yet', 'প্রথম পুরো টিম-চেক করা এবং কোন বিশেষজ্ঞের কাজ বা উত্তর নেই তা মালিককে জানানো'],
  ['List the decisions the owner still has to take (account for Owner Command, Gemini key, Firebase, Play account)', 'মালিককে যে সিদ্ধান্তগুলো এখনো নিতে হবে তার তালিকা (Owner Command-এর অ্যাকাউন্ট, Gemini key, Firebase, Play অ্যাকাউন্ট)'],
  ['Write the first status report for the owner: what is built, what is left, in what order', 'মালিকের জন্য প্রথম অবস্থার রিপোর্ট: কী বানানো হয়েছে, কী বাকি, কোন ক্রমে'],
  ['Draft FYNZA community rules, 3 warning message templates and a step-by-step report-handling guide', 'FYNZA কমিউনিটির নিয়ম, ৩টা সতর্কতার মেসেজের নমুনা ও রিপোর্ট সামলানোর ধাপে ধাপে নির্দেশনা লেখা'],
  ['List the monthly and yearly costs of running FYNZA (Supabase, Vercel, domain, e-mail, Google Play one-time fee) with assumptions', 'FYNZA চালানোর মাসিক ও বার্ষিক খরচের তালিকা (Supabase, Vercel, ডোমেইন, ইমেইল, Google Play-র একবারের ফি) অনুমান সহ'],
  ['Suggest 5 creator-friendly growth ideas that use only features FYNZA already has', 'FYNZA-তে এখন যা আছে শুধু তা দিয়ে ক্রিয়েটরদের জন্য ৫টা বাড়ার আইডিয়া'],
  ['Write a 7-day plan to get the first 100 users with no paid ads', 'টাকা-দেওয়া বিজ্ঞাপন ছাড়া প্রথম ১০০ জন ব্যবহারকারী পাওয়ার ৭ দিনের পরিকল্পনা'],
  ['Draft a privacy policy and terms of use for FYNZA in plain English (needs a lawyer to check)', 'FYNZA-র জন্য সহজ ইংরেজিতে প্রাইভেসি পলিসি ও ব্যবহারের শর্ত লেখা (আইনজীবীকে দেখাতে হবে)'],
  ['Rank the not-yet-built features: group threads, relationship map, membership journey, Story Send/Share, Trusted devices, Creator Growth tab', 'যে ফিচারগুলো পুরো বানানো বাকি তার ক্রম: গ্রুপ থ্রেড, সম্পর্ক-মানচিত্র, সদস্যের যাত্রা, Story Send/Share, Trusted devices, Creator Growth ট্যাব'],
  ['Write a one-page spec for the Creator Growth tab that uses real data only', 'শুধু আসল ডেটা ব্যবহার করে Creator Growth ট্যাবের এক পাতার বর্ণনা লেখা'],
  ['Write a phone test checklist for the newest APK: intro video and sound, Fynza Features Explore, Reels picture, Owner Command', 'নতুন APK-র ফোন-টেস্ট চেকলিস্ট: ইন্ট্রো ভিডিও ও সাউন্ড, Fynza Features Explore, রিলসের ছবি, Owner Command'],
  ['List the real-phone tests that were never done (back button, + button, Story reactions, 2 accounts in a Study Room, data export, account delete)', 'আসল ফোনে যে টেস্ট কখনো হয়নি তার তালিকা (ব্যাক বোতাম, + বোতাম, স্টোরি রিঅ্যাকশন, Study Room-এ ২টা অ্যাকাউন্ট, ডেটা এক্সপোর্ট, অ্যাকাউন্ট মোছা)'],
  ['List what must be done before a Play Store release: debuggable off, release signing, permissions list, privacy policy', 'Play Store-এ দেওয়ার আগে যা করতে হবে: debuggable বন্ধ, release সই, অনুমতির তালিকা, প্রাইভেসি পলিসি'],
  ["Review the plan to hide blocked users' community items and answers (privacy)", 'ব্লক-করা ব্যবহারকারীর কমিউনিটি আইটেম ও উত্তর লুকানোর পরিকল্পনা দেখা (প্রাইভেসি)'],
  ['Write keywords, a title and a description for the FYNZA website home page and the launch news page', 'FYNZA ওয়েবসাইটের হোম পেজ ও লঞ্চ নিউজ পেজের জন্য কিওয়ার্ড, টাইটেল ও বর্ণনা লেখা'],
  ['Write a 7-post content calendar for the official FYNZA account', 'অফিসিয়াল FYNZA অ্যাকাউন্টের জন্য ৭টা পোস্টের ক্যালেন্ডার লেখা'],
  ['Write FAQ answers for: login by e-mail code, forgot password, delete account, export my data', 'FAQ-র উত্তর লেখা: ইমেইল কোডে লগইন, পাসওয়ার্ড ভুলে গেলে, অ্যাকাউন্ট মোছা, আমার ডেটা এক্সপোর্ট'],
  ['Describe simple screens for Story Send/Share and Trusted devices without changing the logo or colours', 'লোগো বা রঙ না বদলে Story Send/Share ও Trusted devices-এর সহজ স্ক্রিনের বর্ণনা লেখা'],
  ['Review the Owner Command screens on a 390px phone and list the 5 most confusing things', 'ফোনের মাপে Owner Command-এর স্ক্রিন দেখে সবচেয়ে গোলমেলে ৫টা জিনিসের তালিকা করা'],
  ['Make a checklist to improve website speed and to add the real address and phone (the owner must supply them)', 'ওয়েবসাইটের গতি বাড়ানো এবং আসল ঠিকানা ও ফোন বসানোর চেকলিস্ট বানানো (ঠিকানা ও ফোন মালিককে দিতে হবে)'],

  // officer / system notes
  ['Captain: this was marked done, but the check still finds the problem.', 'ক্যাপ্টেন: কাজটা "শেষ" করা হয়েছিল, কিন্তু চেক এখনো সমস্যাটা পাচ্ছে।'],
  ['Captain: the system checked again and the problem is gone.', 'ক্যাপ্টেন: সিস্টেম আবার দেখেছে, সমস্যাটা আর নেই।'],
  ['The problem is gone, so nothing needs to be done.', 'সমস্যাটা আর নেই, তাই কিছু করার দরকার নেই।'],
  ['You said no. Nothing was changed.', 'আপনি "না" বলেছেন। কিছু বদলানো হয়নি।'],
  ['Done.', 'হয়ে গেছে।'],
  ['You can undo a ban later in Admin > Users.', 'ব্যান পরে Admin → Users থেকে ফেরানো যাবে।'],
  ['Search engines and browser tabs need a title.', 'সার্চ ইঞ্জিন ও ব্রাউজারের ট্যাবের জন্য পেজের একটা নাম (টাইটেল) দরকার।'],
  ['Add a short description so search results show a good text.', 'একটা ছোট বর্ণনা যোগ করুন, যাতে সার্চের ফলাফলে ভালো লেখা দেখায়।'],
  ['The page has no viewport tag, so phones may show it too small.', 'পেজে viewport ট্যাগ নেই, তাই ফোনে খুব ছোট দেখাতে পারে।'],
  ['Google Play and users expect a Privacy Policy. The Legal minister can write a draft; a lawyer must check it.', 'Google Play ও ব্যবহারকারীরা Privacy Policy আশা করে। আইন-মন্ত্রী খসড়া লিখতে পারেন; আইনজীবীকে দেখাতে হবে।'],
  ['People should be able to read the rules of using FYNZA. The Legal minister can write a draft; a lawyer must check it.', 'FYNZA ব্যবহারের নিয়ম মানুষ যেন পড়তে পারে। আইন-মন্ত্রী খসড়া লিখতে পারেন; আইনজীবীকে দেখাতে হবে।'],
  ['Add an e-mail address or a Contact link so people can reach you.', 'একটা ইমেইল ঠিকানা বা Contact লিংক যোগ করুন, যাতে মানুষ আপনাদের পায়।'],
  ['When someone shares the link, apps cannot show a title and a picture. Add Open Graph tags (og:title and og:image).', 'কেউ লিংক শেয়ার করলে অ্যাপগুলো টাইটেল ও ছবি দেখাতে পারে না। Open Graph ট্যাগ (og:title ও og:image) যোগ করুন।'],
  ['Add lang="en" to the html tag. It helps screen readers and translation.', 'html ট্যাগে lang="en" যোগ করুন। এটা স্ক্রিন-রিডার ও অনুবাদে কাজে লাগে।'],
  ['Add a small icon so the tab and bookmarks show the FYNZA logo.', 'একটা ছোট আইকন যোগ করুন, যাতে ট্যাব ও বুকমার্কে FYNZA-র লোগো দেখায়।'],
  ['Time to invite people: share the app link and the website.', 'এবার মানুষকে ডাকার সময়: অ্যাপের লিংক ও ওয়েবসাইট শেয়ার করুন।'],
  ['The official FYNZA account could post something to start the conversation.', 'অফিসিয়াল FYNZA অ্যাকাউন্ট থেকে একটা পোস্ট দিয়ে আলোচনা শুরু করা যায়।'],
  ['On the free Supabase plan the limit is 500 MB. Plan to clean up or upgrade.', 'Supabase-এর ফ্রি প্ল্যানে সীমা ৫০০ MB। পরিষ্কার করার বা প্ল্যান বাড়ানোর পরিকল্পনা করুন।'],
  ['On the free Supabase plan the limit is 1 GB.', 'Supabase-এর ফ্রি প্ল্যানে সীমা ১ GB।'],
  ['This can be someone guessing passwords. Look at Admin > Security.', 'কেউ পাসওয়ার্ড আন্দাজ করার চেষ্টা করতে পারে। Admin → Security দেখুন।'],
  ['Open Admin > Verification to decide.', 'সিদ্ধান্ত নিতে Admin → Verification খুলুন।'],
  ['Open Owner Command > Tasks to see which.', 'কোনগুলো দেখতে Owner Command → কাজ (Tasks) খুলুন।'],
  ['Mark them done, cancel them, or snooze the finding.', 'সেগুলো "শেষ" করুন, বাতিল করুন, বা সমস্যাটা কিছুদিন পিছিয়ে দিন।'],
  ['A payment switch is ON', 'একটা পেমেন্ট সুইচ চালু আছে'],
  ['Nobody has joined FYNZA in 7 days', '৭ দিনে কেউ FYNZA-তে যোগ দেয়নি'],
  ['Nobody has posted in 7 days', '৭ দিনে কেউ পোস্ট করেনি'],
  ['No answer was received for the check.', 'এই চেকের কোনো উত্তর আসেনি।'],
  ['The site did not answer in time.', 'সাইট সময়মতো সাড়া দেয়নি।'],
  ['GitHub limit reached, will check again.', 'GitHub-এর সীমা শেষ, পরে আবার দেখা হবে।'],
  ['The newest release has no FYNZA.apk file.', 'সবচেয়ে নতুন রিলিজে FYNZA.apk ফাইল নেই।'],
  ['The answer from GitHub could not be read.', 'GitHub-এর উত্তর পড়া যায়নি।'],
  ['This report is made by the system from real records. It does not use AI.', 'এই রিপোর্ট সিস্টেম আসল রেকর্ড থেকে বানিয়েছে। এতে AI ব্যবহার হয়নি।'],
  ['Cabinet report (automatic)', 'মন্ত্রিসভার রিপোর্ট (অটোমেটিক)'],

  // watch labels
  ['Android APK (latest release)', 'Android APK (সবচেয়ে নতুন রিলিজ)'], ['FYNZA website', 'FYNZA ওয়েবসাইট'], ['FYNZA web app', 'FYNZA ওয়েব অ্যাপ'],
  ['Website Privacy page', 'ওয়েবসাইটের Privacy পেজ'], ['Website robots.txt', 'ওয়েবসাইটের robots.txt ফাইল'], ['Website sitemap.xml', 'ওয়েবসাইটের sitemap.xml ফাইল'], ['Website Terms page', 'ওয়েবসাইটের Terms পেজ'],
];
const EXACT = new Map(PAIRS);

// ------------------------------------------------------------------ the officers (automatic checks) - they cannot be edited, so they are matched by key
const OFFICERS = {
  reports_stale: ['রিপোর্ট ডেস্ক কর্মকর্তা', '২৪ ঘণ্টা ধরে কেউ সামলায়নি এমন ব্যবহারকারীর রিপোর্ট খোঁজে।'],
  reports_many: ['কনটেন্ট নজরদারি কর্মকর্তা', 'যে পোস্ট, মন্তব্য, রিল বা বিক্রির বিজ্ঞাপনে ৩ বা তার বেশি আলাদা মানুষ রিপোর্ট করেছে তা খোঁজে, আর সরানোর আগে আপনার অনুমতি চায়।'],
  cases_pending: ['কেস কর্মকর্তা', 'সিদ্ধান্তের অপেক্ষায় থাকা মডারেশন কেস খোঁজে।'],
  account_suspicious: ['অ্যাকাউন্ট নজরদারি কর্মকর্তা', 'স্প্যামের মতো অ্যাকাউন্ট (অনেক বেশি পোস্ট বা ফ্রেন্ড রিকোয়েস্ট, বা অনেকে রিপোর্ট করেছে) খোঁজে, আর ব্যান করার আগে আপনার অনুমতি চায়।'],
  login_failures: ['লগইন পাহারাদার কর্মকর্তা', 'গত ১ ঘণ্টায় ভুল লগইন ও তালা-পড়া অ্যাকাউন্ট নজরে রাখে।'],
  web_down: ['চালু-আছে-কিনা কর্মকর্তা', 'প্রতি ১৫ মিনিটে FYNZA ওয়েব অ্যাপ ও ওয়েবসাইট খুলে দেখে সাড়া দিচ্ছে কিনা।'],
  apk_bad: ['APK রিলিজ কর্মকর্তা', 'GitHub-এর সবচেয়ে নতুন রিলিজে সত্যিই FYNZA.apk ফাইল আছে কিনা দেখে।'],
  web_seo: ['পেজের নাম কর্মকর্তা', 'ওয়েবসাইটে পেজের নাম (টাইটেল) ও সার্চের বর্ণনা আছে কিনা দেখে।'],
  web_mobile: ['মোবাইল স্ক্রিন কর্মকর্তা', 'ওয়েবসাইট ফোনের স্ক্রিনের জন্য ঠিকমতো সাজানো কিনা দেখে।'],
  web_policy: ['নীতিমালা-পেজ কর্মকর্তা', 'ওয়েবসাইটে Privacy Policy-র লিংক আছে কিনা দেখে।'],
  plan_limits: ['প্ল্যান-সীমা কর্মকর্তা', 'ডাটাবেস ও ফাইলের জায়গা ফ্রি-প্ল্যানের সীমার কাছে গেল কিনা দেখে।'],
  payments_on: ['পেমেন্ট সুইচ কর্মকর্তা', 'আপনার সিদ্ধান্ত অনুযায়ী পেমেন্ট বন্ধ আছে কিনা নিশ্চিত করে। কোনো পেমেন্ট সুইচ চালু হলে সতর্ক করে।'],
  no_signups_7d: ['নতুন সদস্য গণনা কর্মকর্তা', '৭ দিনে কেউ FYNZA-তে না এলে জানায়।'],
  no_posts_7d: ['পোস্টের নাড়ি কর্মকর্তা', '৭ দিনে কেউ পোস্ট না করলে জানায়।'],
  verif_pending: ['ভেরিফিকেশন ডেস্ক কর্মকর্তা', '৪৮ ঘণ্টার বেশি অপেক্ষায় থাকা ভেরিফিকেশন আবেদন খোঁজে।'],
  tasks_overdue: ['সময়সীমা কর্মকর্তা', 'শেষ-তারিখ পেরিয়ে যাওয়া কাজ খোঁজে।'],
  tasks_stale: ['আটকে-থাকা কর্মকর্তা', '৩ দিন ধরে নড়েনি এমন অটো-কাজ খোঁজে।'],
  recheck: ['পুনরায় যাচাই কর্মকর্তা', 'প্রতিটা ঠিক করার পর আবার দেখে। সমস্যা সত্যিই গেলে তবেই কাজ বন্ধ করে, না গেলে আবার খুলে দেয়।'],
  cabinet_report: ['মন্ত্রিসভা-রিপোর্ট কর্মকর্তা', 'আসল সংখ্যা থেকে আপনার জন্য রোজকার রিপোর্ট লেখে।'],
  web_terms: ['শর্তাবলী-পেজ কর্মকর্তা', 'ওয়েবসাইটে Terms of Use-এর লিংক আছে কিনা দেখে।'],
  web_contact: ['যোগাযোগ কর্মকর্তা', 'ওয়েবসাইটে FYNZA-র সাথে যোগাযোগের উপায় (ইমেইল বা Contact লিংক) আছে কিনা দেখে।'],
  web_share: ['শেয়ার-প্রিভিউ কর্মকর্তা', 'FYNZA-র লিংক শেয়ার করলে টাইটেল ও ছবি দেখায় কিনা দেখে (Open Graph ট্যাগ)।'],
  web_lang: ['ভাষা-ট্যাগ কর্মকর্তা', 'পেজ কোন ভাষায় লেখা তা বলা আছে কিনা দেখে (স্ক্রিন-রিডার ও অনুবাদে কাজে লাগে)।'],
  web_icon: ['আইকন কর্মকর্তা', 'ব্রাউজার ট্যাবের ছোট আইকন আছে কিনা দেখে।'],
  web_files: ['ওয়েবসাইট ফাইল কর্মকর্তা', 'robots.txt, sitemap.xml, Privacy পেজ ও Terms পেজ খোলা যায় কিনা দেখে।'],
};

const KIND = { post: 'পোস্ট', comment: 'মন্তব্য', reel: 'রিল', 'reel comment': 'রিলের মন্তব্য', reel_comment: 'রিলের মন্তব্য', listing: 'বিক্রির বিজ্ঞাপন' };
const kind = (k) => KIND[k] || k;
const SIGNS = { 'unusually many posts for a new account': 'নতুন অ্যাকাউন্টে অস্বাভাবিক বেশি পোস্ট', 'many friend requests in 24 hours': '২৪ ঘণ্টায় অনেক ফ্রেন্ড রিকোয়েস্ট', 'reported by several people': 'অনেকে রিপোর্ট করেছে' };
const signs = (s) => s.split('; ').map((x) => SIGNS[x] || x).join('; ');
const sub = (s) => tr(s); // a text inside another text
const STATE = { OK: 'ঠিক আছে', PROBLEM: 'সমস্যা', 'not checked yet': 'এখনো চেক হয়নি' };

// ------------------------------------------------------------------ templates with numbers or names in them (the texts the server writes)
const PAT = [
  [/^(\d+) reports? (?:is|are) waiting for more than 24 hours$/, (m) => m[1] + 'টি রিপোর্ট ২৪ ঘণ্টার বেশি ধরে অপেক্ষায় আছে'],
  [/^The oldest has waited (\d+) hours\. Open Admin > Reports to handle them\.$/, (m) => 'সবচেয়ে পুরনোটা ' + m[1] + ' ঘণ্টা ধরে অপেক্ষায়। Admin → Reports খুলে সামলান।'],
  [/^A (.+) was reported by (\d+) different people$/, (m) => 'একটি ' + kind(m[1]) + ' ' + m[2] + ' জন আলাদা মানুষ রিপোর্ট করেছে'],
  [/^Reasons given: (.*)$/, (m) => 'যে কারণ লেখা হয়েছে: ' + m[1]],
  [/^Remove this (.+) from FYNZA \(reported by (\d+) people\)$/, (m) => 'FYNZA থেকে এই ' + kind(m[1]) + ' সরান (' + m[2] + ' জন রিপোর্ট করেছে)'],
  [/^(\d+) moderation cases? (?:is|are) waiting for a decision$/, (m) => m[1] + 'টি মডারেশন কেস সিদ্ধান্তের অপেক্ষায় আছে'],
  [/^The oldest was created (\d+) hours ago\. Open Admin > Cases\.$/, (m) => 'সবচেয়ে পুরনোটা ' + m[1] + ' ঘণ্টা আগে তৈরি। Admin → Cases খুলুন।'],
  [/^@(\S+) looks suspicious$/, (m) => '@' + m[1] + '-কে সন্দেহজনক মনে হচ্ছে'],
  [/^Signs: (.*)\.$/, (m) => 'লক্ষণ: ' + signs(m[1]) + '।'],
  [/^Ban @(\S+) \((.*)\)$/, (m) => '@' + m[1] + '-কে ব্যান করুন (' + signs(m[2]) + ')'],
  [/^Many failed logins: (\d+) in the last hour, (\d+) locked now$/, (m) => 'অনেক ভুল লগইন: গত ১ ঘণ্টায় ' + m[1] + 'টা, এখন ' + m[2] + 'টা অ্যাকাউন্টে তালা'],
  [/^The database is ([\d.]+) MB$/, (m) => 'ডাটাবেস এখন ' + m[1] + ' MB'],
  [/^Uploaded files take (\d+) MB$/, (m) => 'আপলোড করা ফাইল ' + m[1] + ' MB জায়গা নিয়েছে'],
  [/^You decided payments stay OFF for now\. Check Admin > Payments\. Methods switched on: (\d+)\.$/, (m) => 'আপনি ঠিক করেছিলেন পেমেন্ট এখন বন্ধ থাকবে। Admin → Payments দেখুন। চালু থাকা পদ্ধতি: ' + m[1] + 'টি।'],
  [/^(\d+) verification applications? (?:has|have) waited more than 48 hours$/, (m) => m[1] + 'টি ভেরিফিকেশন আবেদন ৪৮ ঘণ্টার বেশি অপেক্ষায় আছে'],
  [/^(\d+) tasks? (?:is|are) past the due date$/, (m) => m[1] + 'টি কাজের শেষ-তারিখ পেরিয়ে গেছে'],
  [/^(\d+) automatic tasks? (?:has|have) not moved for 3 days$/, (m) => m[1] + 'টি অটো-কাজ ৩ দিন ধরে নড়েনি'],
  [/^(.+) has a problem$/, (m) => sub(m[1]) + '-এ সমস্যা আছে'],
  [/^(.+) is not working$/, (m) => sub(m[1]) + ' কাজ করছে না'],
  [/^(.+) has no page title$/, (m) => sub(m[1]) + '-এ পেজের নাম (টাইটেল) নেই'],
  [/^(.+) has no search description$/, (m) => sub(m[1]) + '-এ সার্চের বর্ণনা নেই'],
  [/^(.+) is not set up for phone screens$/, (m) => sub(m[1]) + ' ফোনের স্ক্রিনের জন্য সাজানো নেই'],
  [/^(.+) has no Privacy Policy link$/, (m) => sub(m[1]) + '-এ Privacy Policy-র লিংক নেই'],
  [/^(.+) has no Terms of Use link$/, (m) => sub(m[1]) + '-এ Terms of Use-এর লিংক নেই'],
  [/^(.+) shows no way to contact FYNZA$/, (m) => sub(m[1]) + '-এ যোগাযোগের কোনো উপায় দেখানো নেই'],
  [/^(.+) has no share preview$/, (m) => sub(m[1]) + '-এ শেয়ার-প্রিভিউ নেই'],
  [/^(.+) does not say its language$/, (m) => sub(m[1]) + '-এ ভাষা বলা নেই'],
  [/^(.+) has no browser-tab icon$/, (m) => sub(m[1]) + '-এ ব্রাউজার-ট্যাবের আইকন নেই'],
  [/^(.+) cannot be opened$/, (m) => sub(m[1]) + ' খোলা যাচ্ছে না'],
  // notes of the website / APK watch
  [/^Answered HTTP (\d+)\.$/, (m) => 'ঠিকমতো খুলেছে (HTTP ' + m[1] + ')।'],
  [/^The page opened, but "(.*)" was not found on it\.$/, (m) => 'পেজ খুলেছে, কিন্তু তাতে "' + m[1] + '" পাওয়া যায়নি।'],
  [/^The site answered HTTP (\d+)\.$/, (m) => 'সাইট HTTP ' + m[1] + ' উত্তর দিয়েছে' + (m[1] === '404' ? ' (ফাইল বা পেজ পাওয়া যায়নি)।' : '।')],
  [/^GitHub answered HTTP (\d+)\.$/, (m) => 'GitHub HTTP ' + m[1] + ' উত্তর দিয়েছে।'],
  [/^Connection problem: (.*)$/, (m) => 'সংযোগে সমস্যা: ' + m[1]],
  [/^Could not send the check: (.*)$/, (m) => 'চেক পাঠানো যায়নি: ' + m[1]],
  [/^FYNZA\.apk is too small \((\d+) bytes\)\.$/, (m) => 'FYNZA.apk খুব ছোট (' + m[1] + ' বাইট)।'],
  [/^(\S+): FYNZA\.apk ([\d.]+) MB$/, (m) => m[1] + ': FYNZA.apk ' + m[2] + ' MB'],
  [/^Reopened (\d+) task\(s\) in the last round\.$/, (m) => 'গত রাউন্ডে ' + m[1] + 'টি কাজ আবার খোলা হয়েছে।'],
  [/^Could not do it: (.*)$/, (m) => 'করা যায়নি: ' + m[1]],
  // the daily cabinet report
  [/^Open problems: (\d+) \(high (\d+), warning (\d+), info (\d+)\)$/, (m) => 'খোলা সমস্যা: ' + m[1] + ' (জরুরি ' + m[2] + ', সতর্কতা ' + m[3] + ', জানানো ' + m[4] + ')'],
  [/^Waiting for your OK: (\d+)$/, (m) => 'আপনার অনুমতির অপেক্ষায়: ' + m[1]],
  [/^Solved and re-checked in the last 24 hours: (\d+)$/, (m) => 'গত ২৪ ঘণ্টায় সমাধান ও আবার যাচাই হয়েছে: ' + m[1]],
  [/^Tasks reopened by the Captain just now: (\d+)$/, (m) => 'ক্যাপ্টেন এইমাত্র যে কাজ আবার খুলেছে: ' + m[1]],
  [/^Websites: (.*)$/, (m) => 'ওয়েবসাইট: ' + (m[1] === 'none' ? 'কিছু নেই' : m[1].split('; ').map((p) => { const i = p.lastIndexOf(': '); return i < 0 ? p : sub(p.slice(0, i)) + ': ' + (STATE[p.slice(i + 2)] || p.slice(i + 2)); }).join('; '))],
];

// Any text from the database -> Bangla when Bangla is on. Unknown text is returned as it is.
export function tr(text) {
  if (lang !== 'bn' || text == null || text === '') return text;
  const s = String(text);
  if (EXACT.has(s)) return EXACT.get(s);
  for (const [re, fn] of PAT) { const m = re.exec(s); if (m) return fn(m); }
  // several lines (reports) or "title. detail" (automatic tasks)
  if (s.includes('\n')) return s.split('\n').map(tr).join('\n');
  let at = s.indexOf('. ');
  while (at > 0) {
    const a = s.slice(0, at); const b = s.slice(at + 2); const ta = tr(a);
    if (ta !== a) return ta + '। ' + tr(b);
    at = s.indexOf('. ', at + 2);
  }
  return s;
}

export const trExpert = (e) => ({ name: tr(e.name), role: tr(e.role) || (e.role ? e.role : L('Custom expert', 'নিজের বানানো বিশেষজ্ঞ')), duties: e.duties ? String(e.duties).split('\n').filter(Boolean).map(tr) : [] });
export const trOfficer = (o) => (lang === 'bn' && OFFICERS[o.key] ? { name: OFFICERS[o.key][0], duty: OFFICERS[o.key][1] } : { name: o.name, duty: o.duty });
export const trFinding = (f) => ({ title: tr(f.title), detail: tr(f.detail) });
export const trAction = (a) => ({ summary: tr(a.summary), evidence: tr(a.evidence), result: tr(a.result) });
export const trWatch = (w) => ({ label: tr(w.label), note: tr(w.last_note) });
export const trTask = (t) => ({ title: tr(t.title), review: tr(t.review) });
export const trReport = (s) => tr(s);

// the owner-facing names of the website checks (the same keys as the "checks" column of the watch table)
export const CHECKS = {
  title: ['Page title', 'পেজের নাম (টাইটেল)', 'web_seo', (id) => id + ':title', 'seo'],
  description: ['Search description', 'সার্চের বর্ণনা', 'web_seo', (id) => id + ':description', 'seo'],
  viewport: ['Fits phone screens', 'ফোনের স্ক্রিনে ঠিকমতো বসে', 'web_mobile', (id) => id, 'uiux'],
  privacy: ['Privacy Policy link', 'Privacy Policy-র লিংক', 'web_policy', (id) => id, 'legal'],
  terms: ['Terms of Use link', 'Terms of Use-এর লিংক', 'web_terms', (id) => id, 'legal'],
  contact: ['Way to contact FYNZA', 'যোগাযোগের উপায়', 'web_contact', (id) => id, 'web'],
  share: ['Share preview (title and picture)', 'শেয়ার করলে টাইটেল ও ছবি দেখানো', 'web_share', (id) => id, 'seo'],
  lang: ['Page language tag', 'পেজের ভাষা বলা', 'web_lang', (id) => id, 'uiux'],
  icon: ['Browser-tab icon', 'ব্রাউজার ট্যাবের আইকন', 'web_icon', (id) => id, 'uiux'],
  file: ['File can be opened', 'ফাইল/পেজ খোলা যায়', 'web_files', (id) => id, 'seo'],
};
