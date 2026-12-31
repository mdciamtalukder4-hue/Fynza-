const M = require('./mock.cjs'); const { ok, uid, iso } = M;
(async () => {
  const ME = '11111111-1111-4111-8111-111111111111';
  const t1 = iso(2 * 3600e3), t2 = iso(26 * 3600e3);
  const db = { study_sessions: [{ id: uid(), user_id: ME, finished_at: t1, mins: 25, label: 'Focus' }, { id: uid(), user_id: ME, finished_at: t2, mins: 45, label: 'Focus' }] };
  const t = await M.open({ db }); const { p, S, txt, goto } = t;
  // this phone already has one session that is NOT in the account yet
  const localAt = Date.now() - 5 * 3600e3;
  await goto('#/feed', 800);
  await p.evaluate(([ME, at]) => localStorage.setItem('fz_study_' + ME, JSON.stringify([{ at, mins: 15, label: 'Focus' }])), [ME, localAt]);
  await goto('#/study', 1800); let tx = (await txt()).replace(/\n/g, ' ');
  ok('account history is loaded and merged: 3 sessions listed (25, 45 from account + 15 from phone)', /Focus · 25 min/.test(tx) && /Focus · 45 min/.test(tx) && /Focus · 15 min/.test(tx), tx.slice(0, 400));
  const posted = S.calls.filter((c) => c.m === 'POST' && /study_sessions/.test(c.path));
  ok('the phone-only session was sent to the account (one POST with on_conflict ignore)', posted.length === 1 && /on_conflict=user_id%2Cfinished_at|on_conflict=user_id,finished_at/.test(posted[0].q) && /"mins":15/.test(posted[0].body), JSON.stringify(posted.map((c) => [c.q, c.body])));
  ok('footer says saved on phone and in account', /Saved on this phone and in your account/.test(tx), tx.slice(-160));
  ok('Today/7-day totals include everything: 7 days = 25+45+15 = 85 min (the 26 h old one counts)', /Last 7 days: 85 min/.test(tx), tx.slice(0, 250));
  // finish a session: start a 5-min break would take 5 min; use clock trick by writing a running session that already ended
  await p.evaluate(([ME]) => localStorage.setItem('fz_study_' + ME + '_run', JSON.stringify({ end: Date.now() - 1000, mins: 25, label: 'Focus' })), [ME]);
  await goto('#/study', 600); await p.reload(); await p.waitForTimeout(1800);
  const posted2 = S.calls.filter((c) => c.m === 'POST' && /study_sessions/.test(c.path));
  ok('a finished session is sent to the account right away', posted2.length >= 2 && /"mins":25/.test(posted2[posted2.length - 1].body), JSON.stringify(posted2.map((c) => c.body)).slice(0, 300));
  // clear
  p.once('dialog', (d) => { ok('clear asks about phone AND account', /phone and in your account/.test(d.message()), d.message()); d.accept(); });
  await p.locator('button:has-text("Clear")').first().click(); await p.waitForTimeout(900);
  const del = S.calls.filter((c) => c.m === 'DELETE' && /study_sessions/.test(c.path));
  ok('clear also deletes the account copy (only own rows: user_id filter)', del.length === 1 && del[0].q.includes('user_id=eq.' + ME), JSON.stringify(del.map((c) => c.q)));
  ok('list is empty after clear', !/History/.test(await txt()), '');
  ok('no page errors', S.errs.length === 0, JSON.stringify(S.errs));
  await p.screenshot({ path: '/tmp/vt/study.png' });
  M.report(); await t.close();
})().catch((e) => { console.error('CRASH', e); process.exit(1); });
