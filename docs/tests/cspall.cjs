// Visits every screen with the REAL Content-Security-Policy (srvh.cjs on 8766) and reports each "Refused to ..." message from the browser.
// Hosts that are not reachable from the test machine fail normally - only CSP refusals (a host missing in vercel.json) are reported.
const M = require('./mock.cjs'); const { ok } = M;
const ROUTES = ['feed','friends','reels','groups','menu','profile','messenger','notifications','visitors','saved','library','challenges','study','rooms','interests','timeline','world','learn','learn/paths','learn/research','lab/science','lab/science/projectile','lab/science/pendulum','lab/science/circuit','lab/science/waves','lab/science/gas','lab/science/ph','lab/slides','lab/infographic','lab/timeline','life','tools','universe','community','community/help','community/decision','community/project','community/portfolio','community/collab','community/debate','community/skill','community/request','hub/courses','hub/bookclubs','hub/boards','hub/experts','work','admin','market','events','memories','studio','close-friends','archive','activity','assistant','pages','settings','dashboard','command','features','explore','about','owner','privacy','pro','help','security','verify','ads','creator','earn','search','privacy-checkup'];
(async () => {
  const t = await M.open({ role: 'admin', base: 'http://localhost:8766/' }); const { p, S, goto } = t;
  const refused = {}; let cur = 'login';
  p.on('console', (m) => { const x = m.text(); if (/Refused to|Content Security Policy/i.test(x)) (refused[cur] = refused[cur] || []).push(x.replace(/\s+/g, ' ').slice(0, 170)); });
  for (const r of ROUTES) { cur = r; await goto('#/' + r, 500); }
  for (const [r, a] of Object.entries(refused)) console.log('CSP refused on ' + r + ': ' + [...new Set(a)].join(' || '));
  ok('no screen is blocked by the Content-Security-Policy', Object.keys(refused).length === 0, JSON.stringify(refused).slice(0, 300));
  ok('no page errors', S.errs.length === 0, S.errs.join('|').slice(0, 300));
  M.report(); await t.close();
})().catch((e) => { console.error('CRASH', e); process.exit(1); });
