// Owner Command → গাইড (Guide). Every thing that only the owner can do (or decide), written as simple Bangla steps.
// Honest by design: nothing here is marked "done" by itself, except the AI key, which the page can really detect.
// kind: 'you' = the owner must do it · 'later' = only if/when the owner says go · 'info' = good to know (no tick box)
// state: 'needs' (needs the owner now) · 'optional' · 'notbuilt' (the feature does not exist yet) · 'info'

const REF = 'izyromjlcqxuefnfuwnf'; // the FYNZA Supabase project (a public id, not a secret)
const SB = 'https://supabase.com/dashboard/project/' + REF;

export const LINKS = {
  gemini: 'https://aistudio.google.com/apikey',
  secrets: SB + '/functions/secrets',
  smtp: SB + '/auth/smtp',
  templates: SB + '/auth/templates',
  providers: SB + '/auth/providers',
  emailProvider: SB + '/auth/providers?provider=Email',
  hooks: SB + '/auth/hooks',
  privacy: 'https://fynza-website.vercel.app/privacy.html',
  terms: 'https://fynza-website.vercel.app/terms.html',
  apk: 'https://github.com/mdciamtalukder4-hue/Fynza-/releases/latest',
  firebase: 'https://console.firebase.google.com',
};

export const SECTIONS = [
  { key: 'now', t: 'এখনই করুন', te: 'Do these first', sub: 'এই দুটো করলে AI টিম আর ই-মেইল কোড লগইন চালু হবে।' },
  { key: 'web', t: 'নিজে দেখা ও আইনি যাচাই', te: 'Check it yourself and legal review', sub: 'এগুলো আমি একা পারি না।' },
  { key: 'sec', t: 'নিরাপত্তা (Supabase)', te: 'Safety (Supabase)', sub: 'এগুলো আপনার Supabase ড্যাশবোর্ডে — আমি সেখানে ঢুকতে পারি না।' },
  { key: 'later', t: 'পরে — আপনি "শুরু করো" বললে', te: 'Later — only when you say go', sub: 'আপনার কথা ছাড়া আমি এগুলো শুরু করব না।' },
  { key: 'know', t: 'জেনে রাখুন', te: 'Good to know', sub: 'করার কিছু নেই — শুধু জানার জন্য।' },
];

export const ITEMS = [
  // ------------------------------------------------------------------ now
  {
    id: 'gemini', sec: 'now', kind: 'you', state: 'needs', auto: 'ai',
    t: 'AI মন্ত্রীদের চালু করুন (Gemini key)', te: 'Turn on the AI ministers (Gemini key)',
    short: 'এখন AI মন্ত্রীরা উত্তর দিতে পারছে না।',
    why: 'AI মন্ত্রীদের উত্তর লেখার জন্য Google-এর Gemini key লাগে। সেটা এখনো বসানো হয়নি, তাই তারা চুপ। key বসালে তারা সহজ বাংলায় উত্তর লিখবে।',
    steps: [
      'নিচের "Gemini key পেজ খুলুন" বাটন চাপুন। Google অ্যাকাউন্টে সাইন-ইন করুন।',
      '"Create API key" চাপুন। প্রজেক্ট বেছে নিতে বললে যেটা দেখায় সেটাই নিন (না থাকলে নতুন বানান)।',
      'যে লম্বা key টা দেখাবে (সাধারণত AIza দিয়ে শুরু), তার পাশের কপি আইকন চাপুন। এটা কাউকে দেখাবেন না, চ্যাটেও লিখবেন না।',
      'এবার "Supabase Secrets পেজ খুলুন" চাপুন। দরকার হলে Supabase-এ সাইন-ইন করুন।',
      'Key ঘরে ঠিক এই নামটা লিখুন: GEMINI_API_KEY (সব বড় হাতের অক্ষর)। Value ঘরে কপি করা key পেস্ট করুন।',
      'Save চাপুন।',
      'অ্যাপে ফিরে Owner Command বন্ধ করে আবার খুলুন। উপরে "AI চালু" লেখা এলে হয়ে গেছে — এই কার্ডও নিজে নিজে সবুজ হবে।',
    ],
    links: [['Gemini key পেজ খুলুন', 'gemini'], ['Supabase Secrets পেজ খুলুন', 'secrets']],
    note: 'Gemini-র বিনামূল্যের ব্যবহারে একটা সীমা থাকতে পারে। key বসানোর পর AI-র উত্তর সত্যিই সহজ বাংলায় আসছে কিনা আমি দেখব — এখনো যাচাই হয়নি।',
  },
  {
    id: 'emailcode', sec: 'now', kind: 'you', state: 'needs',
    t: 'ই-মেইলে কোড দিয়ে লগইন চালু করুন', te: 'Turn on login by e-mail code',
    short: 'Gmail আপনি আগেই বসিয়েছেন — এখন শুধু সুইচ চালু করা বাকি।',
    why: 'আপনি বলেছেন Gmail (SMTP) আগে থেকেই বসানো আছে। ওটা আপনার Supabase ড্যাশবোর্ডে, আমি দেখতে পারি না। তবে ডেটাবেস বলছে নভেম্বরে দুজনের কনফার্ম-মেইল কয়েক সেকেন্ডে গিয়ে পৌঁছেছিল, আর "কোডে লগইন" সুইচটা এখনো বন্ধ (off)। তাই শুধু একবার টেস্ট কোড পাঠিয়ে সুইচটা চালু করলেই হবে।',
    steps: [
      'অ্যাপে: Menu (৩ ডট) → Admin dashboard → System ট্যাব → "Login by e-mail code"।',
      '"Send test code" চাপুন। আপনার ই-মেইলে কোড আসবে (না এলে Spam ফোল্ডার দেখুন)।',
      'কোডটা ঘরে লিখুন। ঠিক হলে "Switch ON" বাটন আসবে — সেটা চাপুন। ব্যস।',
      'কোড না এলে: আমাকে চ্যাটে লিখুন "কোড আসেনি"। তখন দেখব টেমপ্লেটে {{ .Token }} আছে কিনা (নিচের বাটনে পেজটা খোলা যায়) আর SMTP-র লেখাগুলো ঠিক কিনা।',
    ],
    links: [['ই-মেইল টেমপ্লেট পেজ খুলুন', 'templates'], ['Supabase SMTP পেজ খুলুন', 'smtp']],
    note: 'এটা এখনো পরীক্ষা হয়নি — আপনি টেস্ট কোড পাঠালে তবেই জানা যাবে। Gmail দিয়ে দিনে অল্প কিছু (প্রায় ৫০০টি) ই-মেইল যায়।',
  },

  // ------------------------------------------------------------------ web
  {
    id: 'legal', sec: 'web', kind: 'you', state: 'needs',
    t: 'Privacy ও Terms পেজ একজন আইনজীবীকে দেখান', te: 'Have a lawyer read the Privacy and Terms pages',
    short: 'এই পেজগুলো আমি লিখেছি — আইনজীবী যাচাই করেননি।',
    why: 'ওয়েবসাইটের Privacy ও Terms পেজ আমার লেখা খসড়া। কোনো আইনজীবী এগুলো যাচাই করেননি, তাই "আইনের দিক থেকে ঠিক" বলা যায় না। সত্যিকারের ব্যবহারকারী আসার আগে একজনকে দিয়ে দেখিয়ে নেওয়া ভালো।',
    steps: [
      '"Privacy পেজ খুলুন" ও "Terms পেজ খুলুন" চেপে দুটো নিজে পড়ুন।',
      'একজন আইনজীবী বা অভিজ্ঞ কাউকে দেখান। বিশেষ করে এই তিনটা: ব্যবহারকারীর ন্যূনতম বয়স ১৩ বছর, অ্যাকাউন্ট মোছা ও ডেটা এক্সপোর্টের নিয়ম, আর কোন দেশের আইন মানা হবে।',
      'তিনি কিছু বদলাতে বললে সেটা চ্যাটে লিখে পাঠান — আমি পেজে বদলে দেব।',
    ],
    links: [['Privacy পেজ খুলুন', 'privacy'], ['Terms পেজ খুলুন', 'terms']],
  },
  {
    id: 'eyes', sec: 'web', kind: 'you', state: 'needs',
    t: 'নিজের ফোনে ইন্টারনেট চালিয়ে দেখুন', te: 'Try it on your own phone, online',
    short: 'আমি আসল ফোনে চালাইনি — আপনার চোখই শেষ কথা।',
    why: 'আমি ব্রাউজারে স্বয়ংক্রিয় টেস্ট চালিয়েছি, কিন্তু আসল ফোনে চালিয়ে দেখিনি। আপনার দেওয়া ডিজাইনের ছবির সাথে মিলছে কিনা আর World Tour ঠিক লাগছে কিনা — সেটা আপনার চোখই ঠিক বলতে পারবে।',
    steps: [
      'সর্বশেষ APK ডাউনলোড করে ইনস্টল করুন ("APK ডাউনলোড পেজ" বাটন)।',
      '"App not installed" দেখালে আগে পুরোনো FYNZA মুছে (Uninstall) আবার ইনস্টল করুন। আপনার ডেটা অ্যাকাউন্টে সেভ থাকে — লগইন করলেই ফিরে আসবে।',
      'ইন্টারনেট চালু রেখে ঘুরে দেখুন: হোম, Explore, World Tour, মেসেঞ্জার, প্রোফাইল, Menu।',
      'যেটা ছবির সাথে মেলে না বা খারাপ লাগে, তার স্ক্রিনশট নিয়ে চ্যাটে পাঠান। সাথে এক লাইনে লিখুন কোন পেজ আর কী ঠিক করতে হবে।',
    ],
    links: [['APK ডাউনলোড পেজ', 'apk']],
  },

  // ------------------------------------------------------------------ sec
  {
    id: 'providers', sec: 'sec', kind: 'you', state: 'needs',
    t: 'SMS / ফোন লগইন বন্ধ আছে কিনা দেখুন', te: 'Check that SMS / phone login is off',
    short: '২ মিনিটের কাজ।',
    why: 'FYNZA-য় SMS ও ফোন-নম্বর লগইন রাখা হয়নি (এটা আপনার সিদ্ধান্ত)। Supabase-এ "Phone" চালু থাকলে অকারণ ঝুঁকি ও খরচ হতে পারে। সেটা বন্ধ আছে কিনা আমি দেখতে পারি না — আপনার ড্যাশবোর্ডে আপনাকেই দেখতে হবে।',
    steps: [
      '"Supabase Providers পেজ খুলুন" চাপুন।',
      'তালিকায় "Phone" খুঁজুন। বন্ধ (Disabled) থাকলে ঠিক আছে। চালু থাকলে সেটা চাপুন, সুইচ বন্ধ করে Save দিন।',
      '"Supabase Hooks পেজ খুলুন" চাপুন। সেখানে "Send SMS" নামে কোনো hook যেন না থাকে। থাকলে সেটা মুছুন।',
    ],
    links: [['Supabase Providers পেজ খুলুন', 'providers'], ['Supabase Hooks পেজ খুলুন', 'hooks']],
  },
  {
    id: 'leaked', sec: 'sec', kind: 'you', state: 'optional',
    t: 'ফাঁস হওয়া পাসওয়ার্ড আটকানো (পরে, ঐচ্ছিক)', te: 'Block leaked passwords (later, optional)',
    short: 'Supabase-র পেইড প্ল্যান লাগে — এখন জরুরি না।',
    why: 'এটা চালু করলে যে পাসওয়ার্ড আগে কোনো ডেটা-ফাঁসে ধরা পড়েছে, সেটা দিয়ে কেউ অ্যাকাউন্ট খুলতে পারবে না। কিন্তু এই সুবিধা Supabase-র Pro প্ল্যান বা তার উপরে পাওয়া যায় — মানে মাসিক টাকা লাগে।',
    steps: [
      'টাকা খরচ করতে না চাইলে এখন কিছুই করবেন না। ব্যবহারকারী বাড়ার পর করলেও চলবে।',
      'পরে করতে চাইলে Supabase-এ Pro প্ল্যান নিন (দাম Supabase-র সাইটে দেখে নিন — আমি এখানে দাম লিখছি না, কারণ বদলাতে পারে)।',
      '"Supabase Email পেজ খুলুন" চাপুন → Password security অংশে ফাঁস হওয়া পাসওয়ার্ড আটকানোর (Leaked password protection) সুইচ চালু করুন।',
    ],
    links: [['Supabase Email পেজ খুলুন', 'emailProvider']],
  },

  // ------------------------------------------------------------------ later
  {
    id: 'push', sec: 'later', kind: 'later', state: 'notbuilt',
    t: 'পুশ নোটিফিকেশন (অ্যাপ বন্ধ থাকলেও জানানো)', te: 'Push notifications (alerts when the app is closed)',
    short: 'এখনো বানানো হয়নি।',
    why: 'এখন নোটিফিকেশন শুধু অ্যাপ খুললে দেখা যায়। অ্যাপ বন্ধ থাকলেও ফোনে ঘণ্টা বাজানোর জন্য Firebase লাগে। অ্যাপে এর কোড এখন নেই। কোড আমি লিখব, কিন্তু আগে আপনাকে Firebase-এ একটা বিনামূল্যের প্রজেক্ট বানাতে হবে।',
    steps: [
      '"Firebase Console খুলুন" চাপুন। Google দিয়ে সাইন-ইন করুন।',
      '"Add project" চাপুন। নাম দিন FYNZA → Continue। Google Analytics বন্ধ রাখলেও চলবে → Create project।',
      'প্রজেক্টের ভেতরে Android আইকন চাপুন। Package name-এ লিখুন: com.fynza.app → Register app।',
      'এর পরের ধাপে (google-services.json ফাইল ও গোপন key) এখন কিছু করবেন না, ফাইলও পাঠাবেন না। আগে চ্যাটে লিখুন "Firebase বানানো হয়েছে" — তখন কোনটা কোথায় নিরাপদে দিতে হবে আমি ধাপে ধাপে বলব।',
    ],
    links: [['Firebase Console খুলুন', 'firebase']],
    say: 'Firebase প্রজেক্ট বানানো হয়ে গেছে, পুশ নোটিফিকেশন শুরু করো',
    note: 'Firebase-এর গোপন private key শুধু Supabase Secrets-এ যাবে — চ্যাটে বা কোডে না।',
  },
  {
    id: 'calls', sec: 'later', kind: 'later', state: 'notbuilt',
    t: 'ভয়েস ও ভিডিও কল', te: 'Voice and video calls',
    short: 'এখনো বানানো হয়নি।',
    why: 'অ্যাপে এখন কল নেই। কলের জন্য আলাদা কল-সার্ভিস (যেমন LiveKit বা Daily) লাগে। কোড আমি লিখব, কিন্তু সার্ভিসের একটা অ্যাকাউন্ট আপনাকে বানাতে হবে, আর ব্যবহার বাড়লে খরচ লাগতে পারে। কোন সার্ভিসের বিনামূল্যের সীমা কত — আমি এখনো যাচাই করিনি।',
    steps: [
      'এখন কিছু করতে হবে না।',
      'চাইলে চ্যাটে লিখুন "কল বানাও"। তখন আমি দুটো সার্ভিসের সুবিধা-অসুবিধা ও খরচ যাচাই করে সহজ করে বলব, আপনি একটা বেছে নেবেন।',
      'অ্যাকাউন্ট বানানোর পর যে গোপন key পাবেন, সেটা শুধু Supabase Secrets-এ বসাবেন — চ্যাটে না। কীভাবে, তখন আমি দেখিয়ে দেব।',
    ],
    say: 'কল বানাও',
  },
  {
    id: 'organizer', sec: 'later', kind: 'later', state: 'optional',
    t: 'File Organizer — এক লাইনে বলুন কী চান', te: 'File Organizer — tell me in one line what you want',
    short: 'আমি নিশ্চিত না এটা ঠিক কী — ভুল জিনিস বানাতে চাই না।',
    why: 'আগের তালিকায় "File Organizer" নামে একটা ফিচার ছিল। সেটা ঠিক কী করবে আমি নিশ্চিত নই। আন্দাজে বানালে ভুল জিনিস বানানোর ভয় আছে।',
    steps: [
      'ভাবুন: ফাইল গোছানো বলতে আপনি কী চান? (যেমন: অ্যাপের ভেতরে ছবি, ভিডিও, ডকুমেন্ট নিজের ফোল্ডারে সাজিয়ে রাখা।)',
      'এক লাইনে চ্যাটে লিখুন। আমি বানিয়ে দেখাব।',
    ],
    say: 'File Organizer এমন হবে: ________',
    note: 'ফোনের গ্যালারি বা স্টোরেজের পারমিশন আমি চাইব না (আমাদের নিরাপত্তার নিয়ম) — শুধু অ্যাপের ভেতরের ফাইল নিয়ে কাজ হবে।',
  },

  // ------------------------------------------------------------------ know
  {
    id: 'recover', sec: 'know', kind: 'info', state: 'info',
    t: 'পাসওয়ার্ড ভুলে গেলে কী হবে', te: 'If you forget your password',
    short: 'আলাদা "রিকভারি কী" নেই।',
    why: 'FYNZA-য় আলাদা কোনো "রিকভারি কী" নেই। পাসওয়ার্ড ভুলে গেলে লগইন পেজের "Forgot your password?" চাপলে ই-মেইলে রিসেট লিংক আসে। তাই যে ই-মেইলে অ্যাকাউন্ট খুলেছেন সেটার পাসওয়ার্ড মনে রাখুন ও নিরাপদ রাখুন।',
    steps: [],
  },
  {
    id: 'secrets', sec: 'know', kind: 'info', state: 'info',
    t: 'গোপন key কোথায় যায়', te: 'Where secret keys go',
    short: 'শুধু Supabase Secrets-এ। অন্য কোথাও না।',
    why: 'Gemini key, Gmail App Password, Firebase private key — এগুলো শুধু Supabase Secrets পেজে বসবে। চ্যাটে, স্ক্রিনশটে, GitHub-এ বা অ্যাপের কোডে কোথাও না। কেউ চাইলেও দেবেন না। ভুলে কোথাও দিয়ে ফেললে সাথে সাথে সেই key বাতিল করে নতুন বানান।',
    steps: [],
  },
  {
    id: 'honest', sec: 'know', kind: 'info', state: 'info',
    t: 'যা আমি এখনো যাচাই করিনি', te: 'What I have not verified yet',
    short: 'সৎ তালিকা — যাতে আপনি ভুল ধারণা না পান।',
    why: 'এগুলো এখনো যাচাই হয়নি, তাই "হয়ে গেছে" বলা যাবে না:',
    list: 'ul',
    steps: [
      'আসল ফোনে অ্যাপ চালানো (ব্রাউজারের টেস্টে ঠিক আছে)।',
      'AI মন্ত্রীদের বাংলা উত্তর (key বসানো হয়নি)।',
      'ই-মেইলে কোড আসা (সুইচ এখনো বন্ধ, টেস্ট কোড আমি দেখিনি)।',
      'পুশ নোটিফিকেশন ও কল (বানানোই হয়নি)।',
      'Privacy/Terms-এর আইনি যাচাই।',
      'স্বাধীন নিরাপত্তা পর্যালোচনা — তাই অ্যাপকে "হ্যাক-প্রুফ" বা "১০০% নিরাপদ" বলা যাবে না।',
    ],
  },
];

export const STATE_LABEL = {
  needs: ['আপনার কাজ', 'You', 'warn'],
  optional: ['ঐচ্ছিক', 'Optional', 'info'],
  notbuilt: ['এখনো বানানো হয়নি', 'Not built yet', 'bad'],
  info: ['জানার জন্য', 'Info', 'info'],
};

export const GUIDE_KEY = 'fz_oc_guide';
const readTicks = () => { try { const v = JSON.parse(localStorage.getItem(GUIDE_KEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (e) { return {}; } };

// The owner's own tick boxes. They live only on this phone/browser; they are the owner's word, not something FYNZA can verify.
let ticks = readTicks();
const subs = new Set();
export const getTicks = () => ticks;
export const subscribeTicks = (f) => { subs.add(f); return () => subs.delete(f); };
export const setTick = (id, on) => {
  ticks = { ...ticks };
  if (on) ticks[id] = true; else delete ticks[id];
  try { localStorage.setItem(GUIDE_KEY, JSON.stringify(ticks)); } catch (e) { /* ignore */ }
  subs.forEach((f) => f());
};

// What the owner has to do himself (kind 'you'): done = ticked, or - for the AI key only - really detected by the page.
export const MUST = ITEMS.filter((x) => x.kind === 'you');
export const isDone = (it, ai, t) => (it.auto === 'ai' && ai === 'ready') || !!t[it.id];
export const guideLeft = (ai, t) => MUST.filter((x) => !isDone(x, ai, t)).length;
