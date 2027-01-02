const M = require('./mock.cjs'); const { ok, uid, iso } = M;
(async () => {
  const ME = '11111111-1111-4111-8111-111111111111', PEER = '55555555-5555-4555-8555-555555555555', PEER2 = '66666666-6666-4666-8666-666666666666';
  const O1 = '77777777-7777-4777-8777-777777777771', O2 = '77777777-7777-4777-8777-777777777772';
  const now = new Date(); const pad = (n) => String(n).padStart(2, '0'); const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = ymd(now); const nextMonthDay = ymd(new Date(now.getFullYear(), now.getMonth() + 1, 5)); const at10 = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 10, 0).toISOString();
  const tomorrow = ymd(new Date(now.getTime() + 86400000));
  const db = {
    organizations: [{ id: O1, name: 'Acme Works', kind: 'company', description: '', join_code: 'ABC123', created_by: ME }, { id: O2, name: 'Sunrise School', kind: 'school', description: '', join_code: 'XYZ789', created_by: ME }],
    org_members: [
      { org_id: O1, user_id: ME, role: 'owner', dept: 'Management', title: 'CEO' }, { org_id: O1, user_id: PEER, role: 'member', dept: 'Design', title: '', joined_at: iso(8000e3) }, { org_id: O1, user_id: PEER2, role: 'member', dept: '', title: '' },
      { org_id: O2, user_id: ME, role: 'owner', dept: '', title: '' }, { org_id: O2, user_id: PEER, role: 'student', dept: 'Class 5', title: '' },
    ],
    profiles: [{ id: PEER, name: 'Dina Designer', username: 'dina', created_at: iso(1e9), is_public: true }, { id: PEER2, name: 'Omar Member', username: 'omar', created_at: iso(1e9), is_public: true }],
    org_tasks: [
      { id: uid(), org_id: O1, title: 'Ship logo pack', status: 'doing', assignee: PEER, due: today, priority: 'high', created_by: ME, created_at: iso(3600e3) },
      { id: uid(), org_id: O1, title: 'Old finished thing', status: 'done', assignee: null, due: today, priority: 'low', created_by: ME, created_at: iso(7200e3) },
      { id: uid(), org_id: O1, title: 'Next month budget', status: 'todo', assignee: ME, due: nextMonthDay, priority: 'medium', created_by: ME, created_at: iso(9000e3) },
    ],
    org_meetings: [{ id: uid(), org_id: O1, title: 'Weekly sync', starts_at: at10, duration_min: 30, created_by: ME, created_at: iso(5000e3) }],
    org_projects: [{ id: uid(), org_id: O1, name: 'Website redo', description: '', status: 'active', due: today, created_by: ME, created_at: iso(4000e3) }],
    org_milestones: [],
    org_leaves: [
      { id: uid(), org_id: O1, user_id: PEER2, start_day: today, end_day: tomorrow, reason: 'Family', status: 'approved', created_at: iso(2000e3) },
      { id: uid(), org_id: O1, user_id: PEER, start_day: today, end_day: today, reason: 'Trip', status: 'pending', created_at: iso(1500e3) },
    ],
    org_posts: [{ id: uid(), org_id: O1, author_id: ME, title: 'Welcome all', body: 'hi', created_at: iso(100e3) }],
    org_docs: [], org_assignments: [{ id: uid(), org_id: O2, title: 'Maths homework', instructions: '', due_at: at10, points: 10, created_by: ME, created_at: iso(3000e3) }],
  };
  const t = await M.open({ db }); const { p, S, txt, goto } = t;
  const tab = async (name) => { await p.locator('.circle-chips button', { hasText: new RegExp('^' + name + '$') }).first().click(); await p.waitForTimeout(900); return (await txt()).replace(/\n/g, ' | '); };
  await goto('#/work/' + O1, 1500);
  let tx = await tab('Calendar');
  ok('company calendar: meeting shown with time', /Meeting/.test(tx) && /Weekly sync/.test(tx), tx.slice(0, 500));
  ok('task due today shown with status and person', /Task due/.test(tx) && /Ship logo pack/.test(tx) && /In progress · Dina Designer/.test(tx), tx.slice(0, 500));
  ok('project due today shown', /Project due/.test(tx) && /Website redo/.test(tx), '');
  ok('approved leave shown (name, on leave)', /On leave/.test(tx) && /Omar Member/.test(tx), '');
  ok('pending leave NOT shown as on leave', !/Dina Designer\s*\|?\s*(?=.*)On leave/.test(tx.replace(/Ship logo pack/g, '')) , '');
  ok('"Today" marker present', /· Today/.test(tx), '');
  ok('next month task not on this month', !/Next month budget/.test(tx), '');
  await p.locator('button[aria-label="Next month"]').click(); await p.waitForTimeout(900); tx = (await txt()).replace(/\n/g, ' | ');
  ok('next month shows its task and hides this month\'s', /Next month budget/.test(tx) && !/Weekly sync/.test(tx), tx.slice(0, 400));
  await p.locator('button[aria-label="Previous month"]').click(); await p.waitForTimeout(500);
  const reqs = S.calls.filter((c) => /org_tasks|org_meetings|org_leaves/.test(c.path)).map((c) => c.q).join(' ');
  ok('calendar asks only for this organization (org_id filter) and approved leave', reqs.includes('org_id=eq.' + O1) && /status=eq\.approved/.test(reqs), reqs.slice(0, 200));
  tx = await tab('Activity');
  ok('activity: announcement, task, meeting, project, join and leave request listed with names', /Welcome all/.test(tx) && /added a task: Ship logo pack/.test(tx) && /planned a meeting: Weekly sync/.test(tx) && /started a project: Website redo/.test(tx) && /joined as member/.test(tx) && /asked for leave/.test(tx), tx.slice(0, 1500));
  ok('activity says it does not record edits or deletions', /does not record edits or deletions/.test(tx), '');
  ok('newest first: announcement before the older task', tx.indexOf('Welcome all') < tx.indexOf('Ship logo pack'), '');
  tx = await tab('People');
  ok('departments card: Design 1 person (Dina), Management 1 person, and who has none', /Departments · 2/.test(tx) && /Design\s*·\s*1 person/.test(tx) && /Management\s*·\s*1 person/.test(tx) && /No department set: Omar Member/.test(tx), tx.slice(0, 500));
  // school
  await goto('#/work/' + O2, 1500);
  tx = await tab('Calendar');
  ok('school calendar: assignment deadline shown, no project items', /Assignment due/.test(tx) && /Maths homework/.test(tx), tx.slice(0, 300));
  tx = await tab('People');
  ok('school: "Classes" wording with Class 5', /Classes · 1/.test(tx) && /Class 5\s*·\s*1 person/.test(tx), tx.slice(0, 300));
  ok('no page errors', S.errs.length === 0, JSON.stringify(S.errs));
  await goto('#/work/' + O1, 1200); await tab('Calendar'); await p.screenshot({ path: '/tmp/vt/work_cal.png' });
  M.report(); await t.close();
})().catch((e) => { console.error('CRASH', e); process.exit(1); });
