const M = require('./mock.cjs'); const { ok, uid, iso } = M;
(async () => {
  const ME = '11111111-1111-4111-8111-111111111111'; const G = uid(); const IT = uid();
  const items = [{ id: IT, kind: 'help', title: 'Where do we meet?', body: 'Pick a place', meta: {}, visibility: 'public', status: 'open', created_at: iso(), author_id: ME, group_id: G }];
  const entries = [];
  const rpc = {
    comm_list: (d) => d.p_group === G && d.p_kind === 'help' ? items.map((i) => ({ ...i, author_name: 'Me Tester', author_username: 'metester', author_avatar: null, entries: entries.length, mine: true })) : [],
    comm_get: (d) => ({ item: { ...items[0], author_name: 'Me Tester', author_username: 'metester', mine: true, staff: true }, entries: entries.map((e, i) => ({ id: 'e' + i, kind: 'answer', body: e, choice: null, accepted: false, created_at: iso(), author_id: ME, author_name: 'Me Tester', author_username: 'metester', mine: true })), votes: {}, my_vote: null, joined: false, members: 0, my_done: [], done_counts: {} }),
    comm_add: (d) => { entries.push(d.p_body); },
    group_detail: () => ({ id: G, name: 'Test Group', description: '', privacy: 'public', can_see: true, my_role: 'owner', member_count: 1, cover_url: null, avatar_url: null, rules: '', muted_until: null }),
  };
  const t = await M.open({ db: { groups: [{ id: G, name: 'Test Group', description: '', privacy: 'public', owner_id: ME, created_at: iso(), cover_url: '', avatar_url: '', rules: '', approval_required: false }], group_members: [{ group_id: G, user_id: ME, role: 'owner', joined_at: iso() }] }, rpc });
  const { p, S, txt, goto } = t;
  await goto('#/group/' + G, 1500); let tx = await txt();
  const hasTab = /Workspace/i.test(tx); ok('group page has a Workspace tab', hasTab, tx.slice(0, 200).replace(/\n/g, '|'));
  if (hasTab) { await p.click('button:has-text("Workspace")'); await p.waitForTimeout(800); tx = await txt(); ok('workspace has a Threads chip', /Threads/.test(tx), tx.slice(0, 300).replace(/\n/g, '|'));
    await p.click('button:has-text("Threads")'); await p.waitForTimeout(800); tx = await txt(); ok('thread is listed', /Where do we meet\?/.test(tx), tx.slice(0, 300).replace(/\n/g, '|')); }
  await goto('#/community/' + IT, 1200); tx = await txt();
  ok('thread page says Replies (not Answers) and has Post reply', /Replies \(0\)/i.test(tx) && /Post reply/.test(tx) && !/Answers/i.test(tx) && !/Close without an answer/.test(tx) && /Close thread/.test(tx), tx.slice(0, 500).replace(/\n/g, '|'));
  await p.fill('textarea[aria-label="Your reply"]', 'Let us meet at the library'); await p.click('button:has-text("Post reply")'); await p.waitForTimeout(900); tx = await txt();
  ok('reply posted and shown, no Accept button', /Let us meet at the library/.test(tx) && !/Accept this answer/.test(tx), '');
  ok('no page errors', S.errs.length === 0, JSON.stringify(S.errs));
  M.report(); await t.close();
})().catch((e) => { console.error('CRASH', e); process.exit(1); });
