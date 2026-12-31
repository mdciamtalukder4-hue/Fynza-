const M = require('./mock.cjs'); const { ok, uid, iso } = M;
(async () => {
  const ME = '11111111-1111-4111-8111-111111111111', SARA = '22222222-2222-4222-8222-222222222222', RAFI = '33333333-3333-4333-8333-333333333333';
  const P1 = '44444444-4444-4444-8444-444444444441';
  const db = {
    profiles: [{ id: SARA, name: 'Sara Stranger', username: 'sara', created_at: iso(1e9), is_public: true }, { id: RAFI, name: 'Rafi Friend', username: 'rafi', created_at: iso(1e9), is_public: true }],
    posts: [{ id: P1, author_id: SARA, body: 'Hi @metester and @sara. mail a@rafi.com or @ghost_user, also @Rafi!', audience: 'public', created_at: iso(3600e3) }],
    comments: [{ id: uid(), post_id: P1, author_id: RAFI, parent_id: null, body: 'thanks @sara and @metester', created_at: iso(1800e3) }],
    notifications: [
      { id: uid(), user_id: '11111111-1111-4111-8111-111111111111', type: 'mention', actor_id: SARA, post_id: P1, text: 'post', created_at: iso(5 * 60e3), read: false },
      { id: uid(), user_id: '11111111-1111-4111-8111-111111111111', type: 'mention', actor_id: RAFI, post_id: P1, text: 'comment', created_at: iso(9 * 60e3), read: false },
    ],
    user_settings: [{ user_id: '11111111-1111-4111-8111-111111111111', who_can_mention: 'friends', who_can_comment: 'everyone', who_can_request: 'everyone', who_can_message: 'everyone', post_audience: 'public' }],
  };
  const t = await M.open({ db }); const { p, S, txt, goto } = t;
  // 1) post page: mentions are links only for known people; e-mail and unknown names stay plain
  await goto('#/post/' + P1, 1800);
  const links = await p.$$eval('.post-text a.mention', (as) => as.map((a) => [a.textContent, a.getAttribute('href')]));
  ok('post text: 3 known mentions become links (@metester, @sara, @Rafi)', links.length === 3, JSON.stringify(links));
  ok('link goes to that person\'s profile', links.some(([n, h]) => n === '@sara' && h === '#/profile/' + SARA) && links.some(([n, h]) => n === '@metester' && h === '#/profile/' + S.ME), '');
  ok('case is kept as typed (@Rafi)', links.some(([n]) => n === '@Rafi'), '');
  ok('trailing dot after @sara is NOT inside the link', links.some(([n]) => n === '@sara'), '');
  const ptxt = await p.locator('.post-text').first().innerText();
  ok('e-mail a@rafi.com stays plain text and unknown @ghost_user stays plain', ptxt.includes('a@rafi.com') && ptxt.includes('@ghost_user') && links.length === 3, ptxt);
  await p.locator('button', { hasText: /^\d+ comments?$/ }).first().click(); await p.waitForTimeout(700);
  const clinks = await p.$$eval('.comment .bubble a.mention', (as) => as.map((a) => a.textContent));
  ok('comment text: mentions are links too', clinks.length === 2, JSON.stringify(clinks));
  // 2) notifications
  await goto('#/notifications', 1500); const tx = (await txt()).replace(/\n/g, ' ');
  ok('mention in a post is shown with the person\'s name', /Sara Stranger\s*mentioned you in a post\./.test(tx), tx.slice(0, 300));
  ok('mention in a comment is shown', /Rafi Friend\s*mentioned you in a comment\./.test(tx), tx.slice(0, 300));
  await p.locator('.notif', { hasText: 'mentioned you in a post' }).first().locator('.grow').click(); await p.waitForTimeout(700);
  ok('tapping a mention opens that post', (await p.evaluate(() => location.hash)).includes('#/post/' + P1), await p.evaluate(() => location.hash));
  // 3) setting is visible with the saved value and saves to the right column
  await goto('#/settings', 1200);
  await p.locator('.set-row', { hasText: 'Who can see and contact you' }).first().click(); await p.waitForTimeout(700);
  await p.locator('.set-row', { hasText: 'Public profile, post audience' }).first().click(); await p.waitForTimeout(800);
  const sel = p.locator('label:has-text("Who can mention you") select');
  ok('setting "Who can mention you" exists in Audience & privacy', (await sel.count()) === 1, (await txt()).slice(0, 200).replace(/\n/g, '|'));
  if (await sel.count()) {
    ok('shows the saved value (friends)', (await sel.inputValue()) === 'friends', await sel.inputValue());
    const opts = await sel.locator('option').allInnerTexts();
    ok('options: Everyone / Friends only / Nobody', JSON.stringify(opts) === JSON.stringify(['Everyone', 'Friends only', 'Nobody']), JSON.stringify(opts));
    await sel.selectOption('nobody'); await p.waitForTimeout(900);
    const patch = S.calls.filter((c) => c.m === 'PATCH' && /user_settings/.test(c.path)).map((c) => c.body).join(' ');
    ok('changing it saves who_can_mention=nobody to user_settings', /"who_can_mention":"nobody"/.test(patch), patch.slice(0, 200));
  }
  ok('no page errors', S.errs.length === 0, JSON.stringify(S.errs));
  await p.screenshot({ path: '/tmp/vt/mentions_settings.png' });
  await goto('#/post/' + P1, 1200); await p.screenshot({ path: '/tmp/vt/mentions_post.png' });
  await goto('#/notifications', 1000); await p.screenshot({ path: '/tmp/vt/mentions_notifs.png' });
  M.report(); await t.close();
})().catch((e) => { console.error('CRASH', e); process.exit(1); });
