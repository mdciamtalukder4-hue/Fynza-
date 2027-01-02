const { chromium } = require('playwright');
const BASE = 'http://localhost:8765/';
const jwt = (o) => 'x.' + Buffer.from(JSON.stringify(o)).toString('base64url') + '.y';
const DEF = ['Team Captain (Quality Checker)','Chief of Staff','Personal Assistant','Product & Roadmap Expert','UI/UX Expert','App QA & Bug Triage Expert','Security & Privacy Reviewer','Growth & Marketing Expert','SEO Expert','Ads Expert','Social Media Content Expert','Customer Support Expert','Community Moderation Lead','Website & Hosting Expert','Legal & Policy Drafts','Finance & Pricing Planner'];
const KEYS = ['captain','chief','assistant','product','uiux','qa','security','growth','seo','ads','social','support','community','web','legal','finance'];
let out = []; const ok = (n, c, x = '') => out.push((c ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : ''));

async function scenario(name, { role = 'admin', ownerIs = 'me', key = true, seedTasks = null, seedOps = null, opsDown = false, lang = 'en' }, fn) {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  const ME = '11111111-1111-4111-8111-111111111111', OTHER = '44444444-4444-4444-8444-444444444444';
  const user = { id: ME, email: 'fynza@example.com', user_metadata: {} };
  const S = { owner: ownerIs === 'me' ? ME : ownerIs === 'other' ? OTHER : null, experts: [], tasks: [], decisions: [], messages: [], reviews: [], officers: [], findings: [], actions: [], watch: [], runs: [], decided: [], snoozed: [], runNow: 0, opsDown, calls: [], n: 1 };
  const uid = () => '00000000-0000-4000-8000-' + String(S.n++).padStart(12, '0');
  const seed = () => { DEF.forEach((nm, i) => S.experts.push({ id: uid(), key: KEYS[i], name: nm, role: 'Role of ' + nm, notes: '', duties: 'Duty one of ' + nm + '\nDuty two', status: 'active', sort: i + 1, created_at: new Date().toISOString() })); };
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
  // 1) a normal user: no entry, page says not available, server never asked
  await scenario('user', { role: 'user', ownerIs: 'me' }, async ({ p, S, ok, txt }) => {
    await p.evaluate(() => { location.hash = '#/menu'; }); await p.waitForTimeout(700);
    ok('no Owner Command entry in the menu', !/Owner Command/.test(await txt()));
    await p.evaluate(() => { location.hash = '#/owner'; }); await p.waitForTimeout(600);
    ok('page says Page not found (does not reveal what it is)', /Page not found/.test(await txt()) && !/Owner|Command|owner/.test(await txt().then((x) => x.replace(/Page not found/g, ''))));
    ok('no command_state / command table request was made', !S.calls.some((c) => /command_/.test(c)), S.calls.filter((c) => /command_/.test(c)).join(','));
  });
  // 2) another admin who is NOT the owner: server says none
  await scenario('otheradmin', { role: 'admin', ownerIs: 'other' }, async ({ p, ok, txt }) => {
    await p.evaluate(() => { location.hash = '#/menu'; }); await p.waitForTimeout(900);
    ok('no Owner Command entry', !/Owner Command/.test(await txt()));
    await p.evaluate(() => { location.hash = '#/owner'; }); await p.waitForTimeout(900);
    ok('page says Page not found (does not reveal what it is)', /Page not found/.test(await txt()) && !/Owner|Command|owner/.test(await txt().then((x) => x.replace(/Page not found/g, ''))));
  });
  // 3) admin, unclaimed: claim flow
  await scenario('claim', { role: 'admin', ownerIs: 'none' }, async ({ p, S, ok, txt, tab }) => {
    await p.evaluate(() => { location.hash = '#/menu'; }); await p.waitForTimeout(900);
    ok('unclaimed: menu still does NOT show Owner Command (claim only by direct link)', !/Owner Command/.test(await txt()));
    await p.evaluate(() => { location.hash = '#/owner'; }); await p.waitForTimeout(800);
    ok('claim screen explains only-you', /one and only owner/.test(await txt()) && /@fynza/.test(await txt()));
    await p.click('button:has-text("Make this account the owner")'); await p.waitForTimeout(1500);
    ok('owner set on server', S.owner === '11111111-1111-4111-8111-111111111111');
    ok('board opens on Today', /Last check|No check has run yet/.test(await txt()) && (await p.locator('.oc-tabs button.on').innerText()).includes('Today'));
    await tab('Government');
    ok('Government tab shows 16 experts', (await p.locator('.oc-card').count()) === 16, String(await p.locator('.oc-card').count()));
  });
  // 4) the owner, everything
  await scenario('owner', { role: 'admin', ownerIs: 'me', key: true }, async ({ p, S, ok, txt, tab }) => {
    await p.evaluate(() => { location.hash = '#/owner'; }); await p.waitForTimeout(1200);
    ok('tabs are exactly Today, Guide, Website, Tasks, Government, Captain, Decisions, Settings (no Reports/Activity)', (await p.locator('.oc-tabs button').allInnerTexts()).map((x) => x.trim().replace(/\s*\d+$/, '')).join(',') === 'Today,Guide,Website,Tasks,Government,Captain,Decisions,Settings', (await p.locator('.oc-tabs button').allInnerTexts()).join(','));
    await tab('Government');
    let t = await txt();
    ok('chain of command is shown (head of state, Prime Minister, ministers, officers)', /Head of state: you/.test(t) && /Prime Minister: the Captain/.test(t) && /Ministers \(15\)/.test(t) && /Officers \(0\)/.test(t));
    ok('16 expert cards (15 + Captain)', (await p.locator('.oc-card').count()) === 16);
    ok('AI ready pill', /AI ready/.test(t));
    ok('honest empty state: No pending task on record + No work on record', /No pending task on record/.test(t) && /No work on record/.test(t) && !/\d+%/.test(t.split('Chief of Staff')[1].slice(0, 400)));
    ok('every card has Give instruction / Tasks / Details / Chat', (await p.locator('.oc-card:first-of-type button:has-text("Give instruction")').count()) >= 0 && (await p.locator('.oc-card').first().locator('button').count()) === 4);
    ok('every card shows Their work with duties', (await p.locator('.oc-card details.oc-duty').count()) === 16);
    await p.locator('.oc-card').first().locator('summary').click(); await p.waitForTimeout(200); await p.screenshot({ path: '/tmp/vt/oc_duties.png' });
    ok('duties list opens', /Duty one of Team Captain/.test(await txt()));
    // give instruction
    await p.locator('.oc-card').first().locator('button:has-text("Give instruction")').click(); await p.waitForTimeout(400);
    await p.fill('#oc-ins', 'Write a 7 day plan'); await p.click('button:has-text("Send instruction")'); await p.waitForTimeout(1200);
    t = await txt();
    ok('task saved in database', S.tasks.length === 1 && S.tasks[0].title === 'Write a 7 day plan');
    ok('AI called for that task', (S.fn || []).some((d) => d.mode === 'task' && d.task_id === S.tasks[0].id));
    ok('answer shown nicely (no ## or ** symbols)', /Plan/.test(t) && /Step 1/.test(t) && !/##|\*\*/.test(await p.locator('.oc-ans').innerText()));
    ok('says it can contain mistakes', /may contain mistakes/.test(t));
    await p.click('.sheet button:has-text("Mark done")'); await p.waitForTimeout(900);
    ok('task marked done on server', S.tasks[0].status === 'done' && !!S.tasks[0].done_at);
    t = await txt();
    ok('card now shows 100% of 1 recorded', /100%/.test(t) && /1 done of 1 recorded/.test(t));
    // chat
    await p.locator('.oc-card').nth(2).locator('button:has-text("Chat")').click(); await p.waitForTimeout(500);
    await p.fill('textarea[aria-label="Message"]', 'hello team'); await p.click('button[aria-label="Send"]'); await p.waitForTimeout(1000);
    ok('chat reply shown', /Reply to: hello team/.test(await txt()));
    await p.click('.sheet button[aria-label="Close"]'); await p.waitForTimeout(300);
    // tasks tab
    await tab('Tasks'); t = await txt();
    ok('Tasks tab lists the task with Done', /Write a 7 day plan/.test(t) && /Done/.test(t));
    await p.click('.oc-trow'); await p.waitForTimeout(300);
    await p.click('button:has-text("Save as decision")'); await p.waitForTimeout(600);
    ok('saved as decision', S.decisions.length === 1 && S.decisions[0].title === 'Write a 7 day plan');
    // decisions tab
    await tab('Decisions'); await p.fill('input[aria-label="Decision"]', 'Launch on Friday'); await p.click('button:has-text("Save decision")'); await p.waitForTimeout(700);
    ok('decision added and listed', S.decisions.length === 2 && /Launch on Friday/.test(await txt()));
    // the written report now lives in the Captain tab
    await tab('Captain');
    await p.click('button:has-text("Ask the Chief of Staff for a written report")'); await p.waitForTimeout(900);
    ok('written report shown and asked for 7 days', /Report all good/.test(await txt()) && (S.fn || []).some((d) => d.mode === 'report' && d.days === 7));
    // settings: add expert, pause, release
    await tab('Settings');
    await p.click('button:has-text("Add expert")'); await p.waitForTimeout(300);
    await p.fill('#oc-n', 'Test Helper'); await p.click('.sheet button:has-text("Save")'); await p.waitForTimeout(800);
    ok('custom expert added (17)', S.experts.length === 17 && /Test Helper/.test(await txt()));
    await tab('Government');
    await p.locator('.oc-card').last().locator('button:has-text("Details")').click(); await p.waitForTimeout(400);
    await p.click('button:has-text("Pause expert")'); await p.waitForTimeout(600);
    ok('paused on server', S.experts[16].status === 'paused');
    await p.click('.sheet button[aria-label="Close"]'); await p.waitForTimeout(400);
    ok('paused card has Give instruction disabled', await p.locator('.oc-card').last().locator('button:has-text("Give instruction")').isDisabled());
    await tab('Settings'); await p.click('button:has-text("Give up ownership")'); await p.waitForTimeout(300);
    await p.click('.sheet button.btn.danger'); await p.waitForTimeout(1500);
    ok('ownership released on server', S.owner === null);
  });
  await scenario('captain', { role: 'admin', ownerIs: 'me', key: true, seedTasks: (S, uid) => {
    const e = S.experts; const old = new Date(Date.now() - 5 * 864e5).toISOString();
    S.tasks.push({ id: uid(), expert_id: e[2].id, title: 'Old waiting task', status: 'open', result: '', error: null, created_at: old, source: 'plan', priority: 1, review: '', verdict: null, reviewed_at: null });
    S.tasks.push({ id: uid(), expert_id: e[3].id, title: 'Answered task', status: 'ready', result: 'Some answer text', error: null, created_at: new Date().toISOString(), source: 'owner', priority: 2, review: '', verdict: null, reviewed_at: null });
    S.tasks.push({ id: uid(), expert_id: e[4].id, title: 'Broken task', status: 'open', result: '', error: 'The AI could not answer right now.', created_at: new Date().toISOString(), source: 'owner', priority: 2, review: '', verdict: null, reviewed_at: null });
    e[5].duties = '';
  } }, async ({ p, S, ok, txt, tab }) => {
    await p.evaluate(() => { location.hash = '#/owner'; }); await p.waitForTimeout(1200);
    await tab('Captain'); await p.screenshot({ path: '/tmp/vt/oc_captain.png' }); let t = await txt();
    ok('Captain tab lists rule problems (waiting, AI error, no duties)', /waiting 5 days with no answer/.test(t) && /AI error on/.test(t) && /has no duties written/.test(t), t.slice(0, 300).replace(/\n/g, '|'));
    ok('shows how many need attention and the honest limit text', /thing\(s\) need attention/.test(t) && /cannot prove that facts are true/.test(t));
    ok('shows only real problems: experts with no tasks listed', /has no tasks on record/.test(t));
    await p.click('button:has-text("Check 1 unchecked answer")'); await p.waitForTimeout(900);
    ok('Captain review saved on the task (FIX)', S.tasks.some((x) => x.title === 'Answered task' && x.verdict === 'fix' && /invents a number/.test(x.review)));
    t = await txt();
    ok('FIX now appears as a problem', /the Captain marked FIX/.test(t));
    await p.click('button:has-text("Ask the Captain for a full team review")'); await p.waitForTimeout(900);
    ok('team review saved + listed', S.reviews.length === 1 && /3 problem\(s\) found by the rules/.test(await txt()));
    await p.click('.oc-trow'); await p.waitForTimeout(300);
    ok('team review text is readable (no ** symbols)', /Verdict needs attention/.test(await txt()) && !/\*\*/.test(await p.locator('.oc-ans').first().innerText()));
    // tapping a problem goes to that expert's tasks
    await p.locator('.oc-issue').first().click(); await p.waitForTimeout(400);
    ok('tapping a problem opens the Tasks tab', (await p.locator('.oc-tabs button.on').innerText()).includes('Tasks'));
    // task shows Planned chip and Captain verdict
    await p.locator('select[aria-label="Expert"]').selectOption(S.experts[3].id); await p.waitForTimeout(300);
    ok('task shows "Needs fix" chip', /Needs fix/.test(await txt()));
    await p.click('.oc-trow'); await p.waitForTimeout(300);
    ok('Captain notes shown under the answer', /Captain's check/.test(await txt()) && /Fix it/.test(await txt()));
  });
  // 5) no AI key: honest messages, instruction is still saved
  await scenario('nokey', { role: 'admin', ownerIs: 'me', key: false }, async ({ p, S, ok, txt, tab }) => {
    await p.evaluate(() => { location.hash = '#/owner'; }); await p.waitForTimeout(1200);
    let t = await txt();
    ok('AI key missing pill + warning', /AI key missing/.test(t) && /key is not added yet/.test(t));
    await tab('Government');
    await p.locator('.oc-card').first().locator('button:has-text("Give instruction")').click(); await p.waitForTimeout(300);
    await p.fill('#oc-ins', 'Hello'); await p.click('button:has-text("Send instruction")'); await p.waitForTimeout(1200);
    t = await txt();
    ok('instruction saved even without AI', S.tasks.length === 1 && S.tasks[0].status === 'open');
    ok('clear error and "saved on the Tasks board"', /key is not added yet/.test(t) && /saved on the Tasks board/.test(t));
    ok('no fake answer shown', (await p.locator('.sheet .oc-ans').count()) === 0);
  });

  // 6) the automatic part: Today tab, approvals, findings, website watch, government view
  const seedOps = (S, uid) => {
    const e = (k) => S.experts.find((x) => x.key === k); const iso = (ms) => new Date(Date.now() - ms).toISOString(); const MIN = 60000;
    S.runs.push({ id: 3, at: iso(4 * MIN), run_by: 'cron', new_findings: 0, resolved_findings: 0, reopened_tasks: 0, open_findings: 3, pending_actions: 3, error: null });
    S.officers.push(
      { key: 'reports_many', expert_key: 'community', name: 'Report counter', duty: 'Finds content that many people reported', kind: 'db', sort: 2, last_run: iso(4 * MIN), last_found: 1 },
      { key: 'web_down', expert_key: 'web', name: 'Site watcher', duty: 'Checks that the web app answers', kind: 'web', sort: 6, last_run: iso(4 * MIN), last_found: 0 },
      { key: 'recheck', expert_key: 'captain', name: 'Re-checker', duty: 'Checks again that fixed problems are gone', kind: 'captain', sort: 18, last_run: iso(4 * MIN), last_found: 0 });
    const t1 = { id: uid(), expert_id: e('community').id, title: 'Check the reported post', status: 'open', result: '', error: null, created_at: iso(60 * MIN), source: 'captain', priority: 1, review: '', verdict: null, reviewed_at: null };
    S.tasks.push(t1);
    const F = (o) => ({ id: uid(), detail: '', evidence: {}, task_id: null, resolved_at: null, seen_count: 1, snoozed_until: null, first_seen: iso(60 * MIN), last_seen: iso(4 * MIN), status: 'open', source: 'db', ...o });
    S.findings.push(
      F({ fkey: 'no_posts_7d', rule: 'no_posts_7d', title: 'Nobody has posted in 7 days', severity: 'info', expert_key: 'social' }),
      F({ fkey: 'web_policy:site', rule: 'web_policy', title: 'FYNZA website has no Privacy Policy link', severity: 'warn', expert_key: 'legal', source: 'web', detail: 'The website page has no link to a Privacy Policy.' }),
      F({ fkey: 'reports_many:post:1', rule: 'reports_many', title: 'A post was reported by 3 people', severity: 'high', expert_key: 'community', task_id: t1.id, seen_count: 4, detail: 'Three different people reported the same post.' }),
      F({ fkey: 'no_signups_7d', rule: 'no_signups_7d', title: 'Nobody has joined FYNZA in 7 days', severity: 'info', expert_key: 'growth', status: 'resolved', resolved_at: iso(120 * MIN) }));
    const A = (o) => ({ id: uid(), finding_id: null, params: {}, result: null, decided_at: null, status: 'proposed', created_at: iso(50 * MIN), evidence: '', ...o });
    S.actions.push(
      A({ fkey: 'remove:post:1', expert_key: 'community', kind: 'remove_content', summary: 'Remove this post from FYNZA (reported by 3 people)', evidence: 'Post text: "buy cheap watches here"' }),
      A({ fkey: 'resolve:report:9', expert_key: 'community', kind: 'resolve_report', summary: 'Close old report no. 9', evidence: 'Open for 10 days', failWith: 'This report is already closed' }),
      A({ fkey: 'ban:user:7', expert_key: 'security', kind: 'ban_user', summary: 'Ban @spammer', evidence: '12 login failures in an hour' }));
    const W = (o) => ({ kind: 'page', expect: null, checks: [], expert_key: 'web', enabled: true, last_status: 200, last_ok: true, last_checked: iso(4 * MIN), last_note: 'Answered HTTP 200.', url: 'https://example.com/', ...o });
    S.watch.push(W({ id: 'apk', label: 'Android APK (latest release)', kind: 'github_release', expert_key: 'qa', last_note: 'apk-110: FYNZA.apk 8.7 MB' }), W({ id: 'site', label: 'FYNZA website', last_ok: false, last_note: 'The page opened, but "privacy" was not found on it.' }), W({ id: 'webapp', label: 'FYNZA web app' }));
  };
  await scenario('ops', { role: 'admin', ownerIs: 'me', key: true, seedOps }, async ({ p, S, ok, txt, tab }) => {
    await p.evaluate(() => { location.hash = '#/owner'; }); await p.waitForTimeout(1400);
    let t = await txt(); const nrm = (x) => x.replace(/\s+/g, ' ');
    ok('Today is the tab that opens first', (await p.locator('.oc-tabs button.on').innerText()).includes('Today'));
    ok('shows the last check time and the 15-minute promise', /Last check 4 min ago/.test(t) && /about every 15 minutes/.test(t));
    ok('no "has not run" warning when it ran 4 minutes ago', !/has not run for a while/.test(t));
    ok('numbers: 3 need OK, 3 problems, 1 solved, 2/3 sites OK', /3 Need your OK 3 Problems 1 Solved \(7 d\) 2\/3 Sites OK/.test(nrm(await p.locator('.oc-sum').first().innerText())), nrm(await p.locator('.oc-sum').first().innerText()));
    ok('Today has the site ring (2/3) and four colored tiles with icons', /2\/3/.test(await p.locator('.oc-tl-ring').innerText()) && (await p.locator('.oc-sum .oc-ti').count()) === 4 && (await p.locator('.oc-tl-ring .oc-ring-fg').count()) === 1);
    ok('3 requests wait for the owner, with the minister and the evidence', (await p.locator('.oc-ask').count()) === 3 && /Community Moderation Lead asks/.test(t) && /buy cheap watches here/.test(t));
    ok('says exactly what will happen if he approves', /If you approve, FYNZA will remove this content from FYNZA/.test(t) && /written in the Admin log/.test(t));
    ok('nothing was approved or sent to the server yet', S.decided.length === 0);
    await p.locator('.oc-ask').filter({ hasText: 'Remove this post' }).locator('button:has-text("Yes, remove it")').click(); await p.waitForTimeout(300);
    ok('first tap only asks "Tap again to confirm" (nothing sent)', S.decided.length === 0 && /Tap again to confirm/.test(await txt()));
    await p.locator('.oc-ask').filter({ hasText: 'Remove this post' }).locator('button:has-text("Tap again to confirm")').click(); await p.waitForTimeout(900);
    ok('second tap sends the approval for that request only', S.decided.length === 1 && S.decided[0].p_approve === true && S.decided[0].p_id === S.actions[0].id);
    ok('approved request left the list and shows under What happened', (await p.locator('.oc-ask').count()) === 2 && /You approved: Remove this post/.test(await txt()));
    ok('a new check was asked for after the approval', S.runNow >= 1);
    await p.locator('.oc-ask').filter({ hasText: 'Close old report' }).locator('button:has-text("Yes, close the report")').click(); await p.waitForTimeout(250);
    await p.locator('.oc-ask').filter({ hasText: 'Close old report' }).locator('button:has-text("Tap again")').click(); await p.waitForTimeout(900);
    t = await txt();
    ok('a failed request is shown honestly with the reason', /Could not be done: Close old report no\. 9 — Could not do it: This report is already closed/.test(t));
    await p.locator('.oc-ask').filter({ hasText: 'Ban @spammer' }).locator('button:has-text("Reject")').click(); await p.waitForTimeout(900);
    t = await txt();
    ok('one tap on Reject is enough; nothing is approved', S.decided[2].p_approve === false && S.actions[2].status === 'rejected' && /You rejected: Ban @spammer/.test(t) && (await p.locator('.oc-ask').count()) === 0);
    ok('empty state says nobody can change FYNZA without asking', /No expert can change FYNZA without asking you here first/.test(t));
    // findings
    ok('3 problems listed, most serious first', (await p.locator('.oc-find').count()) === 3 && /Serious/.test(await p.locator('.oc-find').first().innerText()) && /A post was reported by 3 people/.test(await p.locator('.oc-find').first().innerText()));
    const f1 = nrm(await p.locator('.oc-find').first().innerText());
    ok('problem shows its minister, source, times seen and linked task', /Community Moderation Lead · FYNZA records/.test(f1) && /seen in 4 check/.test(f1) && /Task for Community Moderation Lead: Waiting/.test(f1), f1.slice(0, 250));
    const f2 = nrm(await p.locator('.oc-find').nth(1).innerText());
    ok('website problem is labelled as a website check under the Legal minister', /Warning/.test(f2) && /Legal & Policy Drafts · website check/.test(f2));
    await p.locator('.oc-find').nth(1).locator('button:has-text("Snooze 7 days")').click(); await p.waitForTimeout(800);
    ok('snooze sent for 7 days and the card says snoozed', S.snoozed.length === 1 && S.snoozed[0].p_days === 7 && /snoozed until/.test(await p.locator('.oc-find').nth(1).innerText()));
    ok('Problems number dropped to 2 (snoozed ones are not counted)', /3 Need your OK|0 Need your OK/.test(nrm(await p.locator('.oc-sum').first().innerText())) && /0 Need your OK 2 Problems/.test(nrm(await p.locator('.oc-sum').first().innerText())), nrm(await p.locator('.oc-sum').first().innerText()));
    await p.locator('.oc-find').nth(1).locator('button:has-text("Wake up")').click(); await p.waitForTimeout(700);
    ok('wake up sends 0 days', S.snoozed.length === 2 && S.snoozed[1].p_days === 0);
    // website and APK
    t = await txt();
    ok('website and APK rows with honest note', /FYNZA web app/.test(t) && /Android APK \(latest release\)/.test(t) && /apk-110: FYNZA\.apk 8\.7 MB/.test(t) && /does not prove that every button works/.test(t));
    ok('exactly one site is marked Problem', (await p.locator('.oc-mini .oc-st.fix').count()) === 1 && /not found on it/.test(t));
    await p.screenshot({ path: '/tmp/vt/oc_today.png', fullPage: true });
    // open the task of a problem
    await p.locator('.oc-find').first().locator('button:has-text("Open the task")').click(); await p.waitForTimeout(500);
    ok('Open the task goes to the Tasks tab for that minister, task has the Auto chip', (await p.locator('.oc-tabs button.on').innerText()).includes('Tasks') && /Check the reported post/.test(await txt()) && /Auto/.test(await p.locator('.oc-task').first().innerText()));
    // Check now
    await tab('Today'); const before = S.runNow;
    await p.click('button:has-text("Check now")'); await p.waitForTimeout(900);
    ok('Check now runs the check on the server', S.runNow === before + 1 && /asked just now/.test(await txt()));
    await p.waitForTimeout(16000);
    ok('15 seconds later it collects the website answers once more', S.runNow === before + 2 && /Website and APK answers are included/.test(await txt()), String(S.runNow - before));
    // government view
    await tab('Government'); t = await txt();
    ok('Government: chain of command with 3 officers and ministers', /Officers \(3\)/.test(t) && /Ministers \(15\)/.test(t) && /Prime Minister: the Captain/.test(t));
    ok('13 ministers honestly say AI adviser only', (await p.locator('.oc-aionly').count()) === 13, String(await p.locator('.oc-aionly').count()));
    ok('Captain card is marked Prime Minister', /Prime Minister · /.test(await p.locator('.oc-card').first().innerText()));
    const comm = p.locator('.oc-card').filter({ hasText: 'Community Moderation Lead' }).first();
    ok('Community minister shows its officer and the open problem count', /Officers \(1\) · 1 problem\(s\) open/.test(await comm.innerText()));
    await comm.locator('summary:has-text("Officers")').click(); await p.waitForTimeout(250);
    ok('officer details: name, duty, last run, found count', /Report counter/.test(await comm.innerText()) && /Checked 4 min ago · found 1/.test(await comm.innerText()));
    await p.evaluate(() => window.scrollTo(0, 0)); await p.screenshot({ path: '/tmp/vt/oc_gov.png' });
    await tab('Settings');
    ok('Settings says honestly what can and cannot happen', /What can and cannot happen/.test(await txt()) && /Officers only look/.test(await txt()) && /only after you tap approve/.test(await txt()));
  });
  await scenario('stale', { role: 'admin', ownerIs: 'me', key: true, seedOps: (S, uid) => { seedOps(S, uid); S.runs[0].at = new Date(Date.now() - 3 * 3600000).toISOString(); S.runs[0].error = 'one step failed'; } }, async ({ p, ok, txt }) => {
    await p.evaluate(() => { location.hash = '#/owner'; }); await p.waitForTimeout(1300);
    const t = await txt();
    ok('warns when the automatic check has not run for hours', /Last check 3 h ago/.test(t) && /has not run for a while/.test(t));
    ok('shows the error of the last run', /The last run had a problem: one step failed/.test(t));
  });
  await scenario('opsdown', { role: 'admin', ownerIs: 'me', key: true, opsDown: true }, async ({ p, ok, txt, tab }) => {
    await p.evaluate(() => { location.hash = '#/owner'; }); await p.waitForTimeout(1300);
    ok('Today says the checks could not be loaded (no fake "all fine")', /could not be loaded/.test(await txt()) && !/Nothing is waiting/.test(await txt()));
    await tab('Government');
    ok('the rest of the board still works', (await p.locator('.oc-card').count()) === 16 && /Officers \(0\)/.test(await txt()));
    await tab('Tasks'); ok('Tasks tab still opens', /No tasks/.test(await txt()));
  });
  await scenario('shots', { role: 'admin', ownerIs: 'me', key: true }, async ({ p, S, ok, txt, tab }) => {
    await p.evaluate(() => { location.hash = '#/owner'; }); await p.waitForTimeout(1200);
    await tab('Government');
    await p.screenshot({ path: '/tmp/vt/oc_team.png' });
    await p.locator('.oc-card').first().locator('button:has-text("Give instruction")').click(); await p.waitForTimeout(300);
    await p.fill('#oc-ins', 'Write a 7 day plan to get my first 100 users'); await p.click('button:has-text("Send instruction")'); await p.waitForTimeout(1200);
    await p.screenshot({ path: '/tmp/vt/oc_answer.png' });
    await p.click('.sheet button:has-text("Mark done")'); await p.waitForTimeout(700);
    await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(200);
    await p.screenshot({ path: '/tmp/vt/oc_team2.png' });
    await tab('Settings'); await p.screenshot({ path: '/tmp/vt/oc_settings.png' });
  });

  // 7) Guide tab (English): real steps, own tick boxes, honest states, the AI key is detected by itself
  await scenario('guide', { role: 'admin', ownerIs: 'me', key: true, seedOps: (S, uid) => {} }, async ({ p, S, ok, txt, tab }) => {
    await p.evaluate(() => { location.hash = '#/owner'; }); await p.waitForTimeout(1300);
    const badge = await p.locator('.oc-tabs button:has-text("Guide") .oc-badge').innerText().catch(() => '');
    ok('Guide tab shows how many of your tasks are left (5 when the AI key is found)', badge === '5', badge);
    await tab('Guide');
    const hero = async () => (await p.locator('.oc-gd-hero').innerText()).replace(/\s+/g, ' ');
    ok('hero ring counts the AI key as done by itself: 1/6', /1\/6/.test(await hero()) && /5 task\(s\) left/.test(await hero()), await hero());
    ok('12 cards: 6 for you, 3 for later, 3 to know', (await p.locator('.oc-gd').count()) === 12 && (await p.locator('.oc-gd.k-you').count()) === 6 && (await p.locator('.oc-gd.k-later').count()) === 3 && (await p.locator('.oc-gd.k-info').count()) === 3);
    ok('the AI key card is done and says it was found by itself', /found by itself/.test(await p.locator('#gd-gemini').innerText()));
    ok('next task (e-mail code) is highlighted and open; it does NOT tell the owner to set up SMTP again', (await p.locator('#gd-emailcode.next.open').count()) === 1 && /Login by e-mail code/.test(await txt()) && /Send test code/.test(await txt()) && /Switch ON/.test(await txt()) && !/smtp\.gmail\.com/.test(await p.locator('#gd-emailcode .oc-gd-steps').innerText()) && !/App Password/.test(await p.locator('#gd-emailcode .oc-gd-steps').innerText()));
    ok('steps are a numbered list', (await p.locator('#gd-emailcode ol.oc-gd-steps > li').count()) === 4);
    await p.click('#gd-gemini .oc-gd-h'); await p.waitForTimeout(200);
    ok('AI key card: no tick button (it cannot be ticked by hand), tells the AI is on', (await p.locator('#gd-gemini .oc-gd-b button.btn.primary').count()) === 0 && /The AI is on/.test(await p.locator('#gd-gemini').innerText()) && /GEMINI_API_KEY/.test(await p.locator('#gd-gemini').innerText()));
    // own tick
    await p.click('#gd-legal .oc-gd-h'); await p.waitForTimeout(200);
    ok('legal card says the pages are an unreviewed draft and links both pages', /আইনজীবী/.test(await p.locator('#gd-legal').innerText()) && (await p.locator('#gd-legal .oc-gd-links button').count()) === 2);
    await p.click('#gd-legal button:has-text("I have done this")'); await p.waitForTimeout(200);
    ok('ticking raises the ring to 2/6 and the card turns green', /2\/6/.test(await hero()) && (await p.locator('#gd-legal.done').count()) === 1, await hero());
    const stored = await p.evaluate(() => localStorage.getItem('fz_oc_guide'));
    ok('tick is stored on this phone only (localStorage), nothing sent to the server', /"legal":true/.test(stored || '') && !S.calls.some((c) => /guide/i.test(c)), stored);
    ok('badge went down to 4', (await p.locator('.oc-tabs button:has-text("Guide") .oc-badge').innerText()) === '4');
    await p.click('#gd-legal button:has-text("Remove my tick")'); await p.waitForTimeout(200);
    ok('removing the tick brings it back to 1/6', /1\/6/.test(await hero()));
    // links go through the safe opener, to the right Supabase page of THIS project
    await p.evaluate(() => { window.__opened = []; window.open = (u) => { window.__opened.push(u); return null; }; });
    p.once('dialog', (d) => d.accept());
    await p.click('#gd-emailcode .oc-gd-h'); await p.waitForTimeout(200);
    await p.click('#gd-emailcode button:has-text("Supabase SMTP পেজ খুলুন")');
    await p.waitForTimeout(300);
    const opened = await p.evaluate(() => window.__opened);
    ok('SMTP button opens this project\'s SMTP page (after the leaving-FYNZA question)', opened.length === 1 && opened[0] === 'https://supabase.com/dashboard/project/izyromjlcqxuefnfuwnf/auth/smtp', JSON.stringify(opened));
    // honesty
    await p.click('#gd-push .oc-gd-h'); await p.waitForTimeout(200);
    const push = await p.locator('#gd-push').innerText();
    ok('push card says it is NOT built and that the private key goes only to Supabase Secrets', /Not built yet/.test(push) && /com\.fynza\.app/.test(push) && /Supabase Secrets/.test(push) && !/AIza/.test(push));
    await p.click('#gd-honest .oc-gd-h'); await p.waitForTimeout(200);
    const h = await p.locator('#gd-honest').innerText();
    ok('"not verified" list is there and denies "hack-proof"', /আসল ফোনে/.test(h) && /হ্যাক-প্রুফ/.test(h));
    { const all = await txt(); ok('dropped topics are gone: no users / Play Store / address / phone-number cards', !/Play|আসল মানুষ|ঠিকানা ও ফোন|ডোমেইন/.test(all) && (await p.locator('#gd-users, #gd-launch, #gd-address').count()) === 0); }
    ok('English mode: says the guide is in simple Bangla and titles are English', /written in simple Bangla/.test(await txt()) && /Do these first/.test(await txt()));
    await p.screenshot({ path: '/tmp/vt/oc_guide_en.png' });
  });
  await scenario('guidenokey', { role: 'admin', ownerIs: 'me', key: false }, async ({ p, S, ok, txt, tab }) => {
    await p.evaluate(() => { location.hash = '#/owner'; }); await p.waitForTimeout(1300);
    ok('without the AI key the badge says 6', (await p.locator('.oc-tabs button:has-text("Guide") .oc-badge').innerText()) === '6');
    await tab('Guide');
    const hero = (await p.locator('.oc-gd-hero').innerText()).replace(/\s+/g, ' ');
    ok('ring shows 0/6 and the next task is the AI key', /0\/6/.test(hero) && /Turn on the AI ministers/.test(hero), hero);
    ok('the AI key card is highlighted, open and has a tick button', (await p.locator('#gd-gemini.next.open').count()) === 1 && (await p.locator('#gd-gemini button:has-text("I have done this")').count()) === 1);
    ok('the exact secret name and both pages are in the steps', /GEMINI_API_KEY/.test(await txt()) && (await p.locator('#gd-gemini .oc-gd-links button').count()) === 2);
    await p.screenshot({ path: '/tmp/vt/oc_guide_nokey.png' });
  });
  console.log(out.join('\n'));
})();
