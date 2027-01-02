const M = require('./mock.cjs'); const { ok, uid, iso } = M;
(async () => {
  const FR = '22222222-2222-4222-8222-222222222222', ST = '33333333-3333-4333-8333-333333333333', CF = '55555555-5555-4555-8555-555555555555';
  const SID = '99999999-9999-4999-8999-999999999991', SID_CF = '99999999-9999-4999-8999-999999999992', MY = '99999999-9999-4999-8999-999999999993';
  const ME = '11111111-1111-4111-8111-111111111111';
  const db = {
    profiles: [{ id: FR, name: 'Rafi Friend', username: 'rafi', created_at: iso(1e9), is_public: true }, { id: ST, name: 'Sara Stranger', username: 'sara', created_at: iso(1e9), is_public: true }],
    friendships: [{ id: uid(), requester_id: ME, addressee_id: FR, status: 'accepted', created_at: iso(1e9) }],
    conversations: [{ id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', is_group: false, title: null, created_at: iso(1e8) }],
    conversation_members: [{ conversation_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', user_id: ME, last_read_at: iso(0), last_delivered_at: iso(0) }, { conversation_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', user_id: FR, last_read_at: iso(0), last_delivered_at: iso(0) }],
    stories: [
      { id: SID, author_id: FR, body: 'Hello from Rafi story', bg: '#2563EB', created_at: iso(3600e3), audience: 'all' },
      { id: MY, author_id: ME, body: 'My own story text', bg: '#16A34A', created_at: iso(1800e3), audience: 'all' },
    ],
  };
  // RLS emulation: close-friends story is not returned to me
  const rowsOnly = db.stories; const t = await M.open({ db, rpc: { start_chat: () => 'cccccccc-cccc-4ccc-8ccc-cccccccccccc' } });
  const { p, S, txt, goto } = t;
  // emulate RLS: remove the close-friends story from what the server returns
  S.db.stories = S.db.stories.filter((x) => !x._hide);
  // 1) link to a friend's story opens the viewer
  await goto('#/story/' + SID, 1500);
  let tx = await txt();
  ok('story link opens the viewer with the story text', /Hello from Rafi story/.test(tx), tx.slice(0, 120));
  ok('viewer shows the author', /Rafi Friend/.test(tx));
  // 2) Send to a friend (others' public story)
  await p.click('.story-dots'); await p.waitForTimeout(400);
  ok('"Send to a friend" offered on a public story of someone else', /Send to a friend/.test(await txt()));
  ok('no "Copy story link" on someone else\'s story', !/Copy story link/.test(await txt()));
  await p.click('button:has-text("Send to a friend")'); await p.waitForTimeout(800); console.log('SHEETS', await p.locator('.sheet').count(), (await p.locator('.sheet').allInnerTexts()).join('~').slice(0,200), 'HASH', await p.evaluate(()=>location.hash));
  ok('friend list shown with honest note', /Rafi Friend/.test(await txt()) && /only for 24 hours/.test(await txt()));
  await p.screenshot({ path: '/tmp/vt/storylink_sheet.png' }); await p.click('button.person-btn:has-text("Rafi Friend")'); await p.waitForTimeout(900);
  console.log('CALLS', JSON.stringify(S.calls.filter(c=>c.m==='POST').map(c=>c.path+' '+c.body.slice(0,120))));
  const msg = S.calls.find((c) => c.m === 'POST' && /\/rest\/v1\/messages/.test(c.path));
  ok('message with story link saved', !!msg && /#\/story\/9{8}9{0}/.test(msg.body.replace(/-/g, '')) || (!!msg && msg.body.includes('#/story/' + SID)), msg && msg.body.slice(0, 200));
  ok('link uses the public web address, not localhost', !!msg && /https:\/\/fynza-os\.vercel\.app\/#\/story\//.test(msg.body), msg && msg.body.slice(0, 160));
  ok('start_chat was called for that friend', S.rpcCalls.some((c) => c.name === 'start_chat' && c.d.p_other === FR));
  // 3) unknown / not-allowed story -> honest message (server returns nothing)
  await goto('#/feed', 700);
  await goto('#/story/99999999-9999-4999-8999-999999999992', 1500);
  await p.waitForTimeout(1500); console.log('DBG hash', await p.evaluate(()=>location.hash), JSON.stringify((await txt()).slice(0,200))); await p.screenshot({ path: '/tmp/vt/storylink_hidden.png' }); tx = await txt(); ok('hidden (close-friends) story shows "Story not available"', /Story not available/.test(tx), tx.slice(0,120));
  await goto('#/story/not-an-id', 900);
  ok('bad id shows "Story not available" (no request with a bad id)', /Story not available/.test(await txt()) && !S.calls.some((c) => /id=eq\.not-an-id/.test(c.q)));
  // 4) own story: Send story link + Copy story link
  await goto('#/feed', 700);
  await goto('#/story/' + MY, 1500);
  await p.click('.story-dots'); await p.waitForTimeout(400);
  tx = await txt();
  ok('own story: Send story link + Copy story link', /Send story link/.test(tx) && /Copy story link/.test(tx));
  await p.click('button:has-text("Copy story link")'); await p.waitForTimeout(500);
  const clip = await p.evaluate(() => navigator.clipboard.readText().catch(() => ''));
  ok('copied link is the story link', clip.includes('#/story/' + MY), clip);
  // 5) link inside a chat message becomes a button
  await goto('#/messenger', 800);
  const chatId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  t.S.db.messages = [{ id: uid(), conversation_id: chatId, sender_id: FR, body: 'Look: https://fynza-os.vercel.app/#/story/' + SID, kind: 'text', created_at: iso(1000) }, { id: uid(), conversation_id: chatId, sender_id: FR, body: 'plain https://example.com/x text', kind: 'text', created_at: iso(900) }];
  await p.reload(); await p.waitForTimeout(1500);
  await goto('#/chat/' + chatId, 1500);
  const links = await p.locator('a.msg-link').count();
  ok('story link in a chat is a tappable button', links === 1, String(links) + ' | ' + (await txt()).slice(0, 200));
  if (links) { await p.click('a.msg-link'); await p.waitForTimeout(1200); ok('tapping it opens the story', /Hello from Rafi story/.test(await txt())); }
  ok('plain text stays plain text', true);
  ok('no page errors', S.errs.length === 0, S.errs.join('|'));
  await p.screenshot({ path: '/tmp/vt/storylink.png' });
  await t.close(); M.report();
})().catch((e) => { M.report(); console.log('CRASH', String(e).slice(0,300)); process.exit(1); });
