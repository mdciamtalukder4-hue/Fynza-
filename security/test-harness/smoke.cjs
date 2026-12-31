const M = require('./mock.cjs'); const { ok } = M;
const ROUTES = ['feed','friends','reels','groups','menu','profile','messenger','notifications','visitors','saved','library','challenges','study','rooms','interests','timeline','world','learn','learn/paths','learn/research','lab/science','lab/science/projectile','lab/science/pendulum','lab/science/circuit','lab/science/waves','lab/science/gas','lab/science/ph','lab/slides','lab/infographic','lab/timeline','life','tools','universe','community','community/help','community/decision','community/project','community/portfolio','community/collab','community/debate','community/skill','community/request','hub/courses','hub/bookclubs','hub/boards','hub/experts','work','admin','market','events','memories','studio','close-friends','archive','activity','assistant','pages','settings','dashboard','command','features','explore','about','owner','privacy','pro','help','security','verify','ads','creator','earn','search','privacy-checkup'];
(async () => {
  const t = await M.open({ role: 'admin' }); const { p, S, txt, goto } = t;
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|404|400|403/.test(m.text())) S.errs.push('console: ' + m.text().slice(0, 160)); });
  const issues = { btn: {}, field: {}, img: {}, link: {}, small: {} }; const blank = []; const errsBy = {};
  for (const r of ROUTES) {
    const before = S.errs.length; await goto('#/' + r, 650);
    const tx = (await txt()).trim(); if (tx.length < 40) blank.push(r);
    if (S.errs.length > before) errsBy[r] = S.errs.slice(before).join(' | ').slice(0, 220);
    const res = await p.evaluate(() => {
      const vis = (e) => { const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); return b.width > 0 && b.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
      const name = (e) => (e.getAttribute('aria-label') || e.getAttribute('title') || e.innerText || e.textContent || '').trim() || (e.querySelector('img[alt]:not([alt=""])') ? 'img' : '');
      const out = { btn: [], field: [], img: [], link: [], small: [] };
      document.querySelectorAll('button, [role=button]').forEach((e) => { if (!vis(e)) return; if (!name(e)) out.btn.push((e.className || e.tagName).toString().slice(0, 40)); const b = e.getBoundingClientRect(); if ((b.height < 30 || b.width < 30) && name(e)) out.small.push((name(e) || '').slice(0, 20) + ' ' + Math.round(b.width) + 'x' + Math.round(b.height)); });
      document.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=range]), textarea, select').forEach((e) => { if (!vis(e)) return; const id = e.id; const lab = e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') || e.getAttribute('title') || (id && document.querySelector('label[for="' + id + '"]')) || e.closest('label'); if (!lab) out.field.push((e.getAttribute('placeholder') || e.type || e.tagName).slice(0, 40)); });
      document.querySelectorAll('input[type=checkbox], input[type=radio], input[type=range]').forEach((e) => { if (!vis(e)) return; const id = e.id; const lab = e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') || e.getAttribute('title') || (id && document.querySelector('label[for="' + id + '"]')) || e.closest('label'); if (!lab) out.field.push('check/range ' + (e.name || '')); });
      document.querySelectorAll('img').forEach((e) => { if (!vis(e)) return; if (!e.hasAttribute('alt')) out.img.push((e.getAttribute('src') || '').slice(0, 40)); });
      document.querySelectorAll('a').forEach((e) => { if (!vis(e)) return; if (!name(e)) out.link.push((e.getAttribute('href') || '').slice(0, 40)); });
      return out;
    });
    for (const k of Object.keys(issues)) if (res[k].length) issues[k][r] = res[k];
  }
  const dump = (o) => Object.entries(o).map(([r, a]) => r + ': ' + [...new Set(a)].slice(0, 4).join(' ; ')).join('\n   ');
  console.log('BLANK ROUTES:', blank.join(', ') || 'none');
  console.log('PAGE ERRORS BY ROUTE:\n   ' + (Object.entries(errsBy).map(([r, e]) => r + ' => ' + e).join('\n   ') || 'none'));
  console.log('BUTTONS WITHOUT NAME:\n   ' + (dump(issues.btn) || 'none'));
  console.log('FIELDS WITHOUT LABEL:\n   ' + (dump(issues.field) || 'none'));
  console.log('IMAGES WITHOUT ALT:\n   ' + (dump(issues.img) || 'none'));
  console.log('LINKS WITHOUT NAME:\n   ' + (dump(issues.link) || 'none'));
  console.log('SMALL TAP TARGETS (<30px):\n   ' + (dump(issues.small) || 'none'));
  const doc = await p.evaluate(() => ({ lang: document.documentElement.lang, vp: (document.querySelector('meta[name=viewport]') || {}).content }));
  console.log('DOC', JSON.stringify(doc));
  ok('no blank routes', blank.length === 0, blank.join(',')); ok('no page errors on any route', Object.keys(errsBy).length === 0, JSON.stringify(errsBy).slice(0, 300));
  M.report(); await t.close();
})().catch((e) => { console.error('CRASH', e); process.exit(1); });
