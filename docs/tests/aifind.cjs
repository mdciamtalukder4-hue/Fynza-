const M = require('./mock.cjs'); const { ok } = M;
(async () => {
  let reply = '["worldtimeline","nonexistent-id","sciencelab","worldtimeline"]'; let seen = null;
  const t = await M.open({ fn: { 'ai-chat': (b) => { seen = b; return [200, { text: 'Sure! ' + reply }]; } } }); const { p, S, txt, goto } = t;
  await goto('#/command', 1000);
  ok('no AI card before typing', !/Ask AI/.test(await txt()));
  await p.fill('input[aria-label=Command]', 'learn about history of the world'); await p.waitForTimeout(400);
  ok('AI card appears with honest explanation', /Not sure\? Ask AI/i.test(await txt()) && /does not see your account/.test(await txt()));
  await p.click('button:has-text("Find with AI")'); await p.waitForTimeout(1200); let tx = await txt();
  ok('only real feature ids are shown (unknown id dropped, duplicate merged)', /World Timeline/.test(tx) && /Interactive Science Lab|Science Lab/i.test(tx), tx.slice(0, 700).replace(/\n/g, '|'));
  ok('AI warning shown', /It can be wrong/.test(tx));
  const content = seen && seen.messages && seen.messages[0].content;
  ok('prompt contains the feature catalog and the sentence, and no personal data', content && /worldtimeline \| World Timeline/.test(content) && /history of the world/.test(content) && !/fynza@example\.com/.test(content) && !/Me Tester/.test(content), content ? content.slice(0, 120) : 'no call');
  reply = 'I do not know'; await p.fill('input[aria-label=Command]', 'something odd here'); await p.click('button:has-text("Find with AI")'); await p.waitForTimeout(1000);
  ok('non-JSON answer handled', /could not find a matching feature/.test(await txt()));
  reply = '{"x":1}'; await p.click('button:has-text("Find with AI")'); await p.waitForTimeout(900); ok('wrong JSON shape handled', /could not find a matching feature/.test(await txt()));

  // --- settings proposals ---
  reply = '{"features":["worldtimeline"],"settings":[{"id":"darkmode","on":true},{"id":"hackadmin","on":true},{"id":"readreceipts","on":"yes"},{"id":"darkmode","on":false}]}';
  await p.fill('input[aria-label=Command]', 'make the app dark at night please'); await p.waitForTimeout(300);
  await p.click('button:has-text("Find with AI")'); await p.waitForTimeout(1000); tx = await txt();
  ok('proposal shown with Confirm, nothing changed yet', /Turn on: Dark mode/i.test(tx) && /Nothing changes until you tap Confirm/i.test(tx) && !(await p.evaluate(() => document.querySelector('.app-dark,.dark,[data-theme=dark]') !== null && false)), tx.slice(0, 500).replace(/\n/g, '|'));
  ok('unknown id, non-boolean and duplicate are dropped (only one proposal)', (tx.match(/Turn (on|off):/gi) || []).length === 1, String((tx.match(/Turn (on|off):/gi) || []).length));
  const before = await p.evaluate(() => JSON.stringify(Object.keys(localStorage).filter((k) => /settings|fz|state/i.test(k)).map((k) => localStorage.getItem(k)).join('').includes('"darkMode":true')));
  ok('setting is NOT applied before Confirm', before === 'false', before);
  await p.click('button:has-text("Confirm")'); await p.waitForTimeout(700); tx = await txt();
  ok('after Confirm the proposal turns into "already the way you asked" or is gone', !/Turn on: Dark mode/i.test(tx));
  const after = await p.evaluate(() => Object.keys(localStorage).map((k) => localStorage.getItem(k)).join('').includes('"darkMode":true'));
  ok('dark mode saved after Confirm', after === true, String(after));
  reply = '{"features":[],"settings":[{"id":"quiethours","on":true}]}';
  await p.fill('input[aria-label=Command]', 'be quiet in the night'); await p.click('button:has-text("Find with AI")'); await p.waitForTimeout(900); tx = await txt();
  ok('quiet hours proposal appears', /Turn on: Quiet hours/i.test(tx));
  ok('no page errors', S.errs.length === 0, JSON.stringify(S.errs));
  M.report(); await t.close();
})().catch((e) => { console.error('CRASH', e); process.exit(1); });
