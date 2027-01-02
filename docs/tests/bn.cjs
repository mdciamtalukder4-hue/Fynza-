const { chromium } = require('playwright');
const BASE = 'http://localhost:8765/';
const jwt = (o) => 'x.' + Buffer.from(JSON.stringify(o)).toString('base64url') + '.y';
const DEF = ['Team Captain (Quality Checker)','Chief of Staff','Personal Assistant','Product & Roadmap Expert','UI/UX Expert','App QA & Bug Triage Expert','Security & Privacy Reviewer','Growth & Marketing Expert','SEO Expert','Ads Expert','Social Media Content Expert','Customer Support Expert','Community Moderation Lead','Website & Hosting Expert','Legal & Policy Drafts','Finance & Pricing Planner'];
const fsx = require('fs'); const bsrc = fsx.readFileSync('/home/claude/fynza-/src/ownerBn.js', 'utf8');
const PAIRS = new Function('return [' + bsrc.slice(bsrc.indexOf('const PAIRS = [') + 'const PAIRS = ['.length, bsrc.indexOf('];\nconst EXACT')) + ']')();
const REAL = DEF.map((nm, i) => ({ name: PAIRS[i][0], role: PAIRS[16 + i][0], duties: [0, 1, 2, 3].map((k) => PAIRS[32 + 4 * i + k][0]).join('\n') }));
const KEYS = ['captain','chief','assistant','product','uiux','qa','security','growth','seo','ads','social','support','community','web','legal','finance'];
let out = []; const ok = (n, c, x = '') => out.push((c ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : ''));

async function scenario(name, { role = 'admin', ownerIs = 'me', key = true, seedTasks = null, seedOps = null, opsDown = false, lang = 'en' }, fn) {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  const ME = '11111111-1111-4111-8111-111111111111', OTHER = '44444444-4444-4444-8444-444444444444';
  const user = { id: ME, email: 'fynza@example.com', user_metadata: {} };
  const S = { owner: ownerIs === 'me' ? ME : ownerIs === 'other' ? OTHER : null, experts: [], tasks: [], decisions: [], messages: [], reviews: [], officers: [], findings: [], actions: [], watch: [], runs: [], decided: [], snoozed: [], runNow: 0, opsDown, calls: [], n: 1 };
  const uid = () => '00000000-0000-4000-8000-' + String(S.n++).padStart(12, '0');
  const seed = () => { DEF.forEach((nm, i) => S.experts.push({ id: uid(), key: KEYS[i], name: REAL[i].name, role: REAL[i].role, notes: '', duties: REAL[i].duties, status: 'active', sort: i + 1, created_at: new Date().toISOString() })); };
  if (S.owner) seed();
  if (S.owner && seedTasks) seedTasks(S, uid);
  if (S.owner && seedOps) seedOps(S, uid);
  await p.route(/config\.js/, (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }));
  await p.route('https://mock.supabase.co/**', async (r) => {
    const url = new URL(r.request().url()); const path = url.pathname; const q = url.search; const m = r.request().method(); const body = r.request().postData() || '';
    const j = (o, s = 200) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) });
    S.calls.push(m + ' ' + path + q.slice(0, 60));
    if (path.endsWith('/rpc/login_status')) return j(0);
    if (path.endsWith('/auth/v1/token')) return j({ access_token: jwt({ sub: ME, aal: 'aal1', amr: [{ method: 'password' }], exp: Math.floor(Date.now() / 1000) + 3600 }), refresh_token: 'r', expires_in: 3600, user });
    if (path.endsWith('/rpc/email_login_policy')) return j('no');
    if (path.endsWith('/rpc/admin_email_code_state')) return j({ on: false, this_session_proved: false });
    if (path.endsWith('/rpc/command_state')) return j(S.owner === ME ? 'owner' : (!S.owner && role === 'admin' ? 'can_claim' : 'none'));
    if (path.endsWith('/rpc/command_claim')) { if (S.owner) return j({ message: 'Already claimed.' }, 400); S.owner = ME; seed(); return j(null, 204); }
    if (path.endsWith('/rpc/command_release')) { S.owner = null; return j(null, 204); }
    if (path.endsWith('/rpc/command_seed_default')) return j(0);
    if (path.endsWith('/rpc/command_run_now')) { S.runNow++; return j({ at: new Date().toISOString(), new: 0, open: S.findings.filter((f) => f.status === 'open').length, error: null }); }
    if (path.endsWith('/rpc/command_finding_snooze')) { const d = JSON.parse(body); S.snoozed.push(d); const f = S.findings.find((x) => x.id === d.p_id); f.snoozed_until = d.p_days ? new Date(Date.now() + d.p_days * 864e5).toISOString() : null; return j(null, 204); }
    if (path.endsWith('/rpc/command_action_decide')) {
      const d = JSON.parse(body); S.decided.push(d); const a = S.actions.find((x) => x.id === d.p_id); a.decided_at = new Date().toISOString();
      if (!d.p_approve) { a.status = 'rejected'; return j('rejected'); }
      if (a.failWith) { a.status = 'failed'; a.result = 'Could not do it: ' + a.failWith; return j('failed'); }
      a.status = 'done'; return j('done');
    }
    const ops = /\/rest\/v1\/command_(officers|findings|actions|watch|runs)/.exec(path);
    if (ops) { if (S.owner !== ME) return j({ message: 'permission denied' }, 403); if (S.opsDown) return j({ message: 'relation does not exist' }, 404); return j(S[ops[1]]); }
    if (path.includes('/functions/v1/command-ai')) {
      const d = JSON.parse(body || '{}'); S.fn = (S.fn || []).concat([d]);
      if (d.mode === 'status') return j({ ok: true, ai: key });
      if (!key) return j({ error: 'The AI key is not added yet. Add GEMINI_API_KEY in Supabase → Edge Functions → Secrets.', code: 'not_configured' }, 503);
      if (d.mode === 'task') { const t = S.tasks.find((x) => x.id === d.task_id); t.status = 'ready'; t.result = '## Plan\n**Step 1** do this\n* item'; return j({ text: t.result }); }
      if (d.mode === 'chat') { S.messages.push({ id: uid(), expert_id: d.expert_id, role: 'user', content: d.text, created_at: new Date().toISOString() }); const a = 'Reply to: ' + d.text; S.messages.push({ id: uid(), expert_id: d.expert_id, role: 'assistant', content: a, created_at: new Date().toISOString() }); return j({ text: a }); }
      if (d.mode === 'report') return j({ text: '**Report** all good' });
      if (d.mode === 'review') { const t = S.tasks.find((x) => x.id === d.task_id); t.verdict = 'fix'; t.review = '- The plan invents a number\n- Fix it'; t.reviewed_at = new Date().toISOString(); return j({ verdict: 'fix', notes: t.review }); }
      if (d.mode === 'team_review') { S.reviews.push({ id: uid(), summary: '**Verdict** needs attention', flags: 3, created_at: new Date().toISOString() }); return j({ text: 'ok', flags: 3 }); }
    }
    const tbl = /\/rest\/v1\/command_(experts|tasks|decisions|messages|reviews)/.exec(path);
    if (tbl) {
      const k = tbl[1]; const arr = S[k]; const id = (/id=eq\.([\w-]+)/.exec(q) || [])[1]; const eid = (/expert_id=eq\.([\w-]+)/.exec(q) || [])[1];
      if (S.owner !== ME) return j({ message: 'permission denied' }, 403);
      if (m === 'GET') { let rows = arr.slice(); if (k === 'tasks') rows.sort((a, b) => b.created_at.localeCompare(a.created_at)); if (k === 'decisions') rows.reverse(); if (eid) rows = rows.filter((x) => x.expert_id === eid); return j(k === 'messages' ? rows.slice().reverse() : rows); }
      if (m === 'POST') { const d = JSON.parse(body); const row = { id: uid(), created_at: new Date().toISOString(), status: k === 'tasks' ? 'open' : 'active', result: '', error: null, decided_on: '2026-12-21', notes: '', role: '', duties: '', source: 'owner', priority: 2, review: '', verdict: null, reviewed_at: null, ...d }; arr.push(row); return j([row], 201); }
      if (m === 'PATCH') { const d = JSON.parse(body); const row = arr.find((x) => x.id === id); Object.assign(row, d); return j(null, 204); }
      if (m === 'DELETE') { if (id) S[k] = arr.filter((x) => x.id !== id); else if (eid) S[k] = arr.filter((x) => x.expert_id !== eid); return j(null, 204); }
    }
    if (path.includes('/rest/v1/profiles')) return j([{ id: ME, name: 'Fynza', username: 'fynza', role, email: user.email, created_at: new Date().toISOString() }]);
    return j([]);
  });
  await p.addInitScript((l) => { try { if (localStorage.getItem('fz_oc_lang') === null) localStorage.setItem('fz_oc_lang', l); } catch (e) {} }, lang);
  await p.addInitScript(() => { try { if (!sessionStorage.getItem('s')) { localStorage.setItem('fz_tour','1'); localStorage.setItem('fz_explore_auto','2'); localStorage.setItem('fz_intro2','1'); localStorage.setItem('fz_spot', '1'); localStorage.setItem('fynza_cfg', JSON.stringify({ url: 'https://mock.supabase.co', key: 'sb_publishable_mockmockmockmockmock' })); sessionStorage.setItem('s', '1'); } } catch (e) {} });
  await p.goto(BASE + '#/login'); await p.waitForTimeout(700);
  await p.fill('#lid', 'fynza@example.com'); await p.fill('#lpw', 'GoodPass123'); await p.click('button:has-text("Log in")'); await p.waitForTimeout(900);
  const txt = () => p.locator('body').innerText();
  const tab = async (n) => { await p.click('.oc-tabs button:has-text("' + n + '")'); await p.waitForTimeout(350); };
  try { await fn({ p, S, ok: (n, c, x) => ok(name + ': ' + n, c, x), txt, tab, ME }); } catch (e) { ok(name + ': script crashed', false, String(e).slice(0, 300)); }
  ok(name + ': no page errors', errs.length === 0, errs.join('|'));
  await p.screenshot({ path: '/tmp/vt/owner_' + name + '.png' }).catch(() => {});
  await b.close();
}


(async () => {
  const MIN = 60000; const iso = (ms) => new Date(Date.now() - ms).toISOString();
  const seedBn = (S, uid) => {
    const e = (k) => S.experts.find((x) => x.key === k);
    S.runs.push({ id: 3, at: iso(4 * MIN), run_by: 'cron', new_findings: 0, resolved_findings: 0, reopened_tasks: 0, open_findings: 6, pending_actions: 1, error: null });
    S.officers.push({ key: 'web_policy', expert_key: 'legal', name: 'Policy Page Officer', duty: 'Checks that the website links to a Privacy Policy.', kind: 'web', sort: 9, last_run: iso(4 * MIN), last_found: 1 }, { key: 'no_posts_7d', expert_key: 'social', name: 'Posting Pulse Officer', duty: 'Tells you when nobody has posted for 7 days.', kind: 'db', sort: 13, last_run: iso(4 * MIN), last_found: 1 });
    const mk = (ex, title, src, pr) => { const t = { id: uid(), expert_id: e(ex).id, title, status: 'open', result: '', error: null, created_at: iso(300 * MIN), source: src, priority: pr, review: '', verdict: null, reviewed_at: null }; S.tasks.push(t); return t; };
    const tPriv = mk('legal', 'FYNZA website has no Privacy Policy link. Google Play and users expect a Privacy Policy. The Legal minister can write a draft; a lawyer must check it.', 'captain', 2);
    const tRob = mk('seo', 'Website robots.txt cannot be opened. The site answered HTTP 404.', 'captain', 2);
    mk('growth', 'Write a 7-day plan to get the first 100 users with no paid ads', 'plan', 2);
    const rd = mk('finance', 'List the monthly and yearly costs of running FYNZA (Supabase, Vercel, domain, e-mail, Google Play one-time fee) with assumptions', 'plan', 2); rd.status = 'ready'; rd.result = 'খরচের তালিকা: ...';
    const F = (o) => ({ id: uid(), detail: '', evidence: {}, task_id: null, resolved_at: null, seen_count: 2, snoozed_until: null, first_seen: iso(300 * MIN), last_seen: iso(4 * MIN), status: 'open', source: 'web', ...o });
    S.findings.push(
      F({ fkey: 'web_policy:site', rule: 'web_policy', title: 'FYNZA website has no Privacy Policy link', detail: 'Google Play and users expect a Privacy Policy. The Legal minister can write a draft; a lawyer must check it.', severity: 'warn', expert_key: 'legal', task_id: tPriv.id }),
      F({ fkey: 'web_files:site_robots', rule: 'web_files', title: 'Website robots.txt cannot be opened', detail: 'The site answered HTTP 404.', severity: 'warn', expert_key: 'seo', task_id: tRob.id }),
      F({ fkey: 'web_share:webapp', rule: 'web_share', title: 'FYNZA web app has no share preview', detail: 'When someone shares the link, apps cannot show a title and a picture. Add Open Graph tags (og:title and og:image).', severity: 'info', expert_key: 'seo' }),
      F({ fkey: 'no_posts_7d', rule: 'no_posts_7d', source: 'db', title: 'Nobody has posted in 7 days', detail: 'The official FYNZA account could post something to start the conversation.', severity: 'info', expert_key: 'social' }),
      F({ fkey: 'web_seo:webapp:description', rule: 'web_seo', title: 'FYNZA web app has no search description', detail: 'Add a short description so search results show a good text.', severity: 'warn', expert_key: 'seo' }));
    S.actions.push({ id: uid(), fkey: 'remove:post:1', finding_id: null, params: {}, result: null, decided_at: null, status: 'proposed', created_at: iso(50 * MIN), expert_key: 'community', kind: 'remove_content', summary: 'Remove this post from FYNZA (reported by 3 people)', evidence: 'Reasons given: spam; scam' });
    const W = (o) => ({ kind: 'page', expect: null, checks: [], expert_key: 'web', enabled: true, last_status: 200, last_ok: true, last_checked: iso(4 * MIN), last_note: 'Answered HTTP 200.', url: 'https://example.com/', ...o });
    S.watch.push(W({ id: 'apk', label: 'Android APK (latest release)', kind: 'github_release', expert_key: 'qa', last_note: 'apk-111: FYNZA.apk 8.7 MB' }),
      W({ id: 'site', label: 'FYNZA website', checks: ['title', 'description', 'viewport', 'privacy', 'terms', 'contact', 'share', 'lang', 'icon'] }),
      W({ id: 'site_privacy', label: 'Website Privacy page', checks: ['file'], expert_key: 'legal' }),
      W({ id: 'site_robots', label: 'Website robots.txt', checks: ['file'], expert_key: 'seo', last_ok: false, last_status: 404, last_note: 'The site answered HTTP 404.' }),
      W({ id: 'site_sitemap', label: 'Website sitemap.xml', checks: ['file'], expert_key: 'seo' }),
      W({ id: 'site_terms', label: 'Website Terms page', checks: ['file'], expert_key: 'legal' }),
      W({ id: 'webapp', label: 'FYNZA web app', checks: ['title', 'description', 'viewport', 'lang', 'icon', 'share'] }));
    S.reviews.push({ id: uid(), flags: 0, created_at: iso(30 * MIN), summary: 'Cabinet report (automatic)\nOpen problems: 5 (high 0, warning 3, info 2)\nWaiting for your OK: 1\nSolved and re-checked in the last 24 hours: 0\nTasks reopened by the Captain just now: 0\nWebsites: FYNZA website: OK; Website robots.txt: PROBLEM\nThis report is made by the system from real records. It does not use AI.' });
  };
  const ENG = /\b(the|and|has|is|are|for|with|not|cannot|will|was|were|that|this|when|from|should|could|can|please|your|you|nothing|waiting|answer|ready|none|found|problem|problems|check|checks|tasks?|open|today|website|government|settings|decisions|captain)\b/i;
  const bnText = async (p) => (await p.locator('.oc').innerText());
  await scenario('bnops', { role: 'admin', ownerIs: 'me', key: false, seedOps: seedBn, lang: 'bn' }, async ({ p, S, ok, txt, tab }) => {
    await p.evaluate(() => { location.hash = '#/menu'; }); await p.waitForTimeout(900);
    ok('menu entry is in Bangla', /মালিকের কমান্ড \(AI টিম\)/.test(await txt()));
    await p.evaluate(() => { location.hash = '#/owner'; }); await p.waitForTimeout(1500);
    const tabs = (await p.locator('.oc-tabs button').allInnerTexts()).map((x) => x.trim()).join(',');
    ok('tabs are in Bangla', tabs.replace(/\s*\d+(?=,|$)/g, '') === 'আজ,গাইড,ওয়েবসাইট,কাজ,সরকার,ক্যাপ্টেন,সিদ্ধান্ত,সেটিং', tabs);
    let t = await bnText(p);
    ok('title and promise in Bangla', /মালিকের কমান্ড/.test(t) && /আপনার অনুমতি ছাড়া কিছু বদলায় না/.test(t));
    ok('traffic light says "need a look" (warnings exist, nothing red)', (await p.locator('.oc-tl').first().getAttribute('class')).includes('warn') && /কিছু বিষয় দেখা দরকার/.test(t));
    ok('"What only you can do" lists the missing Gemini key and the ready answer', /যা শুধু আপনি করতে পারেন/.test(t) && /GEMINI_API_KEY/.test(t) && /১টি উত্তর তৈরি আছে|1টি উত্তর তৈরি আছে/.test(t));
    ok('request to remove content is in Bangla with the reason', /FYNZA থেকে এই পোস্ট সরান \(3 জন রিপোর্ট করেছে\)/.test(t) && /যে কারণ লেখা হয়েছে: spam; scam/.test(t) && /অনুমতি দিলে FYNZA FYNZA থেকে এই কনটেন্ট সরিয়ে দেবে/.test(t));
    ok('problems are in Bangla with the minister (Bangla name) and a "website check" label', /ওয়েবসাইট চেক/.test(t) && /আইন ও নীতিমালার খসড়াকারী/.test(t) && /FYNZA ওয়েবসাইট-এ Privacy Policy-র লিংক নেই/.test(t));
    ok('severity words in Bangla', /সতর্কতা/.test(t) && /জানানো/.test(t));
    ok('website watch rows in Bangla (label and note)', /Android APK \(সবচেয়ে নতুন রিলিজ\)/.test(t) && /ওয়েবসাইটের robots\.txt ফাইল/.test(t) && /সাইট HTTP 404 উত্তর দিয়েছে \(ফাইল বা পেজ পাওয়া যায়নি\)/.test(t));
    const left = t.split('\n').filter((l) => ENG.test(l.replace(/Owner Command|Open Graph/g, ''))).slice(0, 8);
    ok('no English sentences left on the Today tab', left.length === 0, left.join(' | '));
    await p.screenshot({ path: '/tmp/vt/bn_today.png', fullPage: true });
    // approve flow still works in Bangla
    await p.locator('.oc-ask button:has-text("হ্যাঁ, সরিয়ে দিন")').click(); await p.waitForTimeout(300);
    ok('first tap asks to confirm in Bangla', /নিশ্চিত করতে আবার চাপুন/.test(await txt()) && S.decided.length === 0);
    await p.locator('.oc-ask button:has-text("নিশ্চিত করতে আবার চাপুন")').click(); await p.waitForTimeout(900);
    ok('approval sent', S.decided.length === 1 && S.decided[0].p_approve === true);
    ok('"what happened" in Bangla', /আপনি অনুমতি দিয়েছেন: FYNZA থেকে এই পোস্ট সরান/.test(await bnText(p)));
    // website tab
    await tab('ওয়েবসাইট'); t = await bnText(p);
    const rows = await p.locator('.oc-chk').count();
    ok('website tab has 19 check rows (9 website + 6 web app + 4 files)', rows === 19, String(rows));
    ok('summary counts: 4 problems (privacy, robots, share on web app, description on web app)', /ওয়েবসাইটে 4টি সমস্যা পাওয়া গেছে/.test(t), t.slice(0, 200).replace(/\n/g, '|'));
    const state = async (label) => { const r = p.locator('.oc-chk').filter({ hasText: label }).first(); return (await r.locator('em.oc-st').innerText()).trim(); };
    ok('Privacy link row is a problem; Terms link row is fine', (await state('Privacy Policy-র লিংক')) === 'সমস্যা' && (await state('Terms of Use-এর লিংক')) === 'ঠিক');
    ok('robots.txt row is a problem, sitemap row is fine', (await state('ওয়েবসাইটের robots.txt')) === 'সমস্যা' && (await state('ওয়েবসাইটের sitemap.xml')) === 'ঠিক');
    ok('web app share and description rows are problems', (await p.locator('.oc-chk').filter({ hasText: 'শেয়ার করলে টাইটেল ও ছবি দেখানো' }).locator('em.oc-st').nth(1).innerText()).trim() === 'সমস্যা' && (await p.locator('.oc-chk').filter({ hasText: 'সার্চের বর্ণনা' }).locator('em.oc-st').nth(1).innerText()).trim() === 'সমস্যা');
    ok('website work lists the Privacy task with the Bangla minister', /ওয়েবসাইটের কাজ/.test(t) && /FYNZA ওয়েবসাইট-এ Privacy Policy-র লিংক নেই/.test(t));
    ok('"what a website needs" explains speed is NOT checked and address/phone is for the owner', /গতি: এখনো অটো-চেক হয় না/.test(t) && /আসল ঠিকানা ও ফোন নম্বর: শুধু আপনি দিতে পারেন/.test(t));
    ok('says where Owner Command is (and is not)', /পাবলিক ওয়েবসাইটে নেই/.test(t));
    const left2 = t.split('\n').filter((l) => ENG.test(l.replace(/Owner Command|Open Graph/g, ''))).slice(0, 8);
    ok('no English sentences left on the Website tab', left2.length === 0, left2.join(' | '));
    await p.screenshot({ path: '/tmp/vt/bn_web.png', fullPage: true });
    // tasks tab
    await tab('কাজ'); t = await bnText(p);
    ok('why-waiting box explains the missing AI key and the auto tasks', /কেন অনেক কাজ "অপেক্ষায়"\?/.test(t) && /Gemini key বসানো নেই/.test(t) && /অটো" কাজ সিস্টেম নিজে খুলেছে/.test(t));
    ok('task titles are in Bangla', /টাকা-দেওয়া বিজ্ঞাপন ছাড়া প্রথম ১০০ জন ব্যবহারকারী পাওয়ার ৭ দিনের পরিকল্পনা/.test(t) && /FYNZA ওয়েবসাইট-এ Privacy Policy-র লিংক নেই। Google Play/.test(t));
    ok('status chips are plain Bangla (অপেক্ষায়, উত্তর তৈরি, অটো, পরিকল্পিত)', /অপেক্ষায়/.test(t) && /উত্তর তৈরি/.test(t) && /অটো/.test(t) && /পরিকল্পিত/.test(t));
    await p.locator('.oc-task').filter({ hasText: 'Privacy Policy-র লিংক নেই' }).locator('.oc-trow').click(); await p.waitForTimeout(300);
    ok('an Auto task says no answer is needed and has NO "Get answer" button', /উত্তর লাগবে না/.test(await txt()) && (await p.locator('.oc-task').filter({ hasText: 'Privacy Policy-র লিংক নেই' }).locator('button:has-text("উত্তর নিন")').count()) === 0);
    await p.locator('.oc-task').filter({ hasText: 'টাকা-দেওয়া' }).locator('.oc-trow').click(); await p.waitForTimeout(300);
    ok('a plan task has the "Get answer" button', (await p.locator('.oc-task').filter({ hasText: 'টাকা-দেওয়া' }).locator('button:has-text("উত্তর নিন")').count()) === 1);
    const left3 = t.split('\n').filter((l) => ENG.test(l.replace(/Owner Command|Open Graph/g, ''))).slice(0, 8);
    ok('no English sentences left on the Tasks tab', left3.length === 0, left3.join(' | '));
    await p.screenshot({ path: '/tmp/vt/bn_tasks.png', fullPage: true });
    // government
    await tab('সরকার'); t = await bnText(p);
    ok('chain of command in Bangla', /রাষ্ট্রপ্রধান: আপনি \(@fynza\)/.test(t) && /প্রধানমন্ত্রী: ক্যাপ্টেন/.test(t) && /মন্ত্রী \(15 জন\)/.test(t) && /কর্মকর্তা \(2 জন\)/.test(t));
    ok('16 cards with Bangla names and roles', (await p.locator('.oc-card').count()) === 16 && /টিম ক্যাপ্টেন \(মান-পরীক্ষক\)/.test(t) && /প্রত্যেক বিশেষজ্ঞ ঠিকমতো কাজ করছে কিনা দেখে/.test(t) && /ওয়েবসাইট ও হোস্টিং বিশেষজ্ঞ/.test(t));
    await p.locator('.oc-card').first().locator('summary').first().click(); await p.waitForTimeout(250);
    ok('duties in Bangla', /যে কাজ অনেক দিন অপেক্ষায় বা উত্তরহীন, তা চিহ্নিত করা/.test(await p.locator('.oc-card').first().innerText()));
    const leg = p.locator('.oc-card').filter({ hasText: 'আইন ও নীতিমালার খসড়াকারী' }).first();
    await leg.locator('summary:has-text("কর্মকর্তা")').click(); await p.waitForTimeout(250);
    ok('officer name and duty in Bangla', /নীতিমালা-পেজ কর্মকর্তা/.test(await leg.innerText()) && /ওয়েবসাইটে Privacy Policy-র লিংক আছে কিনা দেখে/.test(await leg.innerText()));
    ok('buttons in Bangla', (await p.locator('.oc-card').first().locator('button:has-text("নির্দেশ দিন")').count()) === 1 && (await p.locator('.oc-card').first().locator('button:has-text("চ্যাট")').count()) === 1);
    const left4 = (await bnText(p)).split('\n').filter((l) => ENG.test(l.replace(/Owner Command|Open Graph/g, ''))).slice(0, 8);
    ok('no English sentences left on the Government tab', left4.length === 0, left4.join(' | '));
    await p.screenshot({ path: '/tmp/vt/bn_gov.png' });
    // captain
    await tab('ক্যাপ্টেন'); t = await bnText(p);
    ok('captain tab and the daily cabinet report are in Bangla', /টি বিষয় দেখা দরকার/.test(t) && /মন্ত্রিসভার রিপোর্ট · অটোমেটিক/.test(t));
    await p.locator('.oc-trow').first().click(); await p.waitForTimeout(250);
    ok('cabinet report text opens in Bangla', /খোলা সমস্যা: 5 \(জরুরি 0, সতর্কতা 3, জানানো 2\)/.test(await txt()) && /ওয়েবসাইট: FYNZA ওয়েবসাইট: ঠিক আছে; ওয়েবসাইটের robots\.txt ফাইল: সমস্যা/.test(await txt()));
    // decisions + settings
    await tab('সিদ্ধান্ত'); ok('decisions in Bangla', /একটা সিদ্ধান্ত লিখে রাখুন/.test(await txt()));
    await tab('সেটিং'); t = await bnText(p);
    ok('settings in Bangla and says honestly what can happen', /AI সংযোগ/.test(t) && /কী হতে পারে আর কী পারে না/.test(t) && /আপনার অনুমতি দিলে তবেই|আপনি অনুমতি দিলে তবেই/.test(t));
    // Guide in Bangla
    await tab('গাইড'); t = await bnText(p);
    const gh = (await p.locator('.oc-gd-hero').innerText()).replace(/\s+/g, ' ');
    ok('guide: Bangla heading, ring 0/8 (no AI key here) and the next task named', /0\/6/.test(gh) && /আপনার 6টি কাজ বাকি/.test(gh) && /পরের কাজ: AI মন্ত্রীদের চালু করুন/.test(gh), gh);
    ok('guide: section names are Bangla', /এখনই করুন/.test(t) && /নিজে দেখা ও আইনি যাচাই/.test(t) && /নিরাপত্তা \(Supabase\)/.test(t) && /জেনে রাখুন/.test(t));
    ok('guide: Gemini steps are exact (secret name, Save, restart the page)', /GEMINI_API_KEY/.test(t) && /Create API key/.test(t) && /Save চাপুন/.test(t));
    await p.click('#gd-emailcode .oc-gd-h'); await p.waitForTimeout(250); t = await bnText(p);
    ok('guide: e-mail code steps are exact (Admin dashboard → System → test code → Switch ON) and do not ask to set up Gmail again', /Admin dashboard → System ট্যাব/.test(t) && /Send test code/.test(t) && /Switch ON/.test(t) && !/smtp\.gmail\.com/.test(await p.locator('#gd-emailcode .oc-gd-steps').innerText()));
    await p.click('#gd-push .oc-gd-h'); await p.waitForTimeout(250); t = await bnText(p);
    ok('guide: push is honestly "এখনো বানানো হয়নি"', /এখনো বানানো হয়নি/.test(await p.locator('#gd-push').innerText()) && /Supabase Secrets/.test(t));
    await p.click('#gd-gemini .oc-gd-h'); await p.waitForTimeout(250);
    await p.click('#gd-gemini button:has-text("আমি এটা করে ফেলেছি")'); await p.waitForTimeout(250);
    ok('guide: own tick works in Bangla (1/6, "আপনার টিক")', /1\/6/.test((await p.locator('.oc-gd-hero').innerText())) && /আপনার টিক/.test(await p.locator('#gd-gemini').innerText()));
    await p.click('#gd-gemini button:has-text("টিক তুলে নিন")'); await p.waitForTimeout(200);
    await p.screenshot({ path: '/tmp/vt/bn_guide.png' });
    await tab('সেটিং');
    // language switch to English and back; the choice is remembered after a reload
    await p.click('.oc-lang button:has-text("English")'); await p.waitForTimeout(400);
    ok('switch to English: tabs and texts are English at once', (await p.locator('.oc-tabs button').allInnerTexts()).map((x) => x.trim().replace(/\s*\d+$/, '')).join(',') === 'Today,Guide,Website,Tasks,Government,Captain,Decisions,Settings' && /What can and cannot happen/.test(await txt()));
    await tab('Government'); ok('English: minister names are the original English ones', /Team Captain \(Quality Checker\)/.test(await txt()) && /Prime Minister · /.test(await txt()));
    await tab('Tasks'); ok('English: Auto task title is the original English text', /FYNZA website has no Privacy Policy link\. Google Play/.test(await txt()) && /Why are many tasks “Waiting”\?/.test(await txt()));
    await tab('Website'); ok('English: website tab', /Privacy Policy link/.test(await txt()) && /Speed: NOT checked automatically yet/.test(await txt()));
    await p.reload(); await p.waitForTimeout(1500);
    ok('English choice is remembered after reload', /Owner Command/.test(await txt()) && (await p.locator('.oc-lang button.on').innerText()).includes('English'));
    await p.click('.oc-lang button:has-text("বাংলা")'); await p.waitForTimeout(400);
    ok('back to Bangla', /মালিকের কমান্ড/.test(await txt()));
  });
  // green case: nothing wrong, AI key present
  await scenario('bngreen', { role: 'admin', ownerIs: 'me', key: true, lang: 'bn', seedOps: (S, uid) => { S.runs.push({ id: 3, at: iso(3 * MIN), run_by: 'cron', new_findings: 0, resolved_findings: 0, reopened_tasks: 0, open_findings: 0, pending_actions: 0, error: null }); S.watch.push({ id: 'site', label: 'FYNZA website', kind: 'page', expect: null, checks: ['title'], expert_key: 'web', enabled: true, last_status: 200, last_ok: true, last_checked: iso(3 * MIN), last_note: 'Answered HTTP 200.', url: 'https://example.com/' }); } }, async ({ p, ok, txt }) => {
    await p.evaluate(() => { location.hash = '#/owner'; }); await p.waitForTimeout(1500);
    const t = await bnText(p);
    ok('green card: everything is fine', (await p.locator('.oc-tl').first().getAttribute('class')).includes('ok') && /সব ঠিক আছে/.test(t));
    ok('nothing to do for the owner', /এখন কিছু নেই। বাকি সব টিম সামলাচ্ছে।/.test(t));
    await p.screenshot({ path: '/tmp/vt/bn_green.png' });
  });
  // red case: the website is down and something needs approval for banning
  await scenario('bnred', { role: 'admin', ownerIs: 'me', key: true, lang: 'bn', seedOps: (S, uid) => { S.runs.push({ id: 3, at: iso(3 * MIN), run_by: 'cron', new_findings: 1, resolved_findings: 0, reopened_tasks: 0, open_findings: 1, pending_actions: 0, error: null }); S.watch.push({ id: 'webapp', label: 'FYNZA web app', kind: 'page', expect: null, checks: ['title'], expert_key: 'web', enabled: true, last_status: null, last_ok: false, last_checked: iso(3 * MIN), last_note: 'The site did not answer in time.', url: 'https://example.com/' }); } }, async ({ p, ok }) => {
    await p.evaluate(() => { location.hash = '#/owner'; }); await p.waitForTimeout(1500);
    const t = await bnText(p);
    ok('red card when a main site is down', (await p.locator('.oc-tl').first().getAttribute('class')).includes('bad') && /জরুরি একটা বিষয়ে আপনাকে দরকার/.test(t) && /সাইট সময়মতো সাড়া দেয়নি/.test(t));
    await p.screenshot({ path: '/tmp/vt/bn_red.png' });
  });
  // normal user / other admin still see nothing (Bangla did not change that)
  await scenario('bnuser', { role: 'user', ownerIs: 'me', lang: 'bn' }, async ({ p, S, ok, txt }) => {
    await p.evaluate(() => { location.hash = '#/menu'; }); await p.waitForTimeout(800);
    ok('no Owner Command entry for a normal user (Bangla or English)', !/Owner Command|মালিকের কমান্ড/.test(await txt()));
    await p.evaluate(() => { location.hash = '#/owner'; }); await p.waitForTimeout(600);
    ok('page says Page not found (English, reveals nothing)', /Page not found/.test(await txt()) && !/মালিক|Owner|Command/.test((await txt()).replace(/Page not found/g, '')));
    ok('no command request was made', !S.calls.some((c) => /command_/.test(c)));
  });
  console.log(out.join('\n'));
})();
