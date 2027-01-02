// World Tour with the REAL Content-Security-Policy (served by srvh.cjs on 8766). External sites are mocked (no internet here), but the browser still enforces CSP,
// so a host missing from connect-src / img-src / frame-src makes these checks fail - that is exactly the bug "Could not reach the data source" on the web app.
const M = require('./mock.cjs'); const { ok } = M;
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const BD = { name: { common: 'Bangladesh', official: "People's Republic of Bangladesh" }, cca2: 'BD', flags: { png: 'https://flagcdn.com/w320/bd.png' }, capital: ['Dhaka'], region: 'Asia', population: 170000000 };
const BDFULL = { ...BD, subregion: 'Southern Asia', area: 147570, latlng: [24, 90], currencies: { BDT: { name: 'Bangladeshi taka', symbol: '৳' } } };
(async () => {
  const csp = []; let alpha = 'ok';
  const t = await M.open({ db: {}, base: 'http://localhost:8766/' }); const { p, txt, goto } = t;
  p.on('console', (m) => { if (/Content Security Policy|violates the following/i.test(m.text())) csp.push(m.text().slice(0, 160)); });
  const json = (r, o, s = 200) => r.fulfill({ status: s, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
  await p.route('https://restcountries.com/**', (r) => { const u = r.request().url(); if (/\/alpha\//.test(u)) return alpha === 'ok' ? json(r, BDFULL) : json(r, { message: 'down' }, 503); return json(r, [BD, { ...BD, name: { common: 'Japan' }, cca2: 'JP', capital: ['Tokyo'], region: 'Asia' }]); });
  await p.route('https://flagcdn.com/**', (r) => r.fulfill({ status: 200, contentType: 'image/png', body: PNG }));
  await p.route('https://upload.wikimedia.org/**', (r) => r.fulfill({ status: 200, contentType: 'image/png', body: PNG }));
  await p.route('https://en.wikipedia.org/**', (r) => { const u = r.request().url(); if (/rest_v1\/page\/summary/.test(u)) return json(r, { title: 'Bangladesh', extract: 'Bangladesh is a country in South Asia.', thumbnail: { source: 'https://upload.wikimedia.org/bd.png' }, content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/Bangladesh' } } }); return json(r, { query: { pages: { 1: { pageid: 1, index: 1, title: 'Sundarbans', extract: 'Mangrove forest.', thumbnail: { source: 'https://upload.wikimedia.org/s.png' } } } } }); });
  await p.route('https://api.open-meteo.com/**', (r) => json(r, { daily: { time: ['2027-01-02', '2027-01-03', '2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08'], weathercode: [0, 1, 2, 3, 61, 0, 0], temperature_2m_max: [28, 29, 27, 26, 25, 28, 29], temperature_2m_min: [15, 16, 15, 14, 15, 16, 17], precipitation_sum: [0, 0, 1, 2, 9, 0, 0] } }));
  await p.route('https://date.nager.at/**', (r) => json(r, [{ date: '2027-02-21', localName: 'Shaheed Day', name: 'Language Martyrs Day' }]));
  await p.route('https://www.openstreetmap.org/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>map</body></html>' }));

  await goto('#/world/explorer', 1500); let tx = await txt();
  ok('explorer: the country list loads through the real CSP (no "Could not reach")', /Bangladesh/.test(tx) && /Japan/.test(tx) && !/Could not reach/.test(tx), tx.replace(/\n/g, ' ').slice(0, 200));
  await p.click('button:has-text("Bangladesh")'); await p.waitForTimeout(2000); tx = await txt();
  ok('country page: facts, about text, forecast and holiday all arrive', /Dhaka/.test(tx) && /170,000,000/.test(tx) && /Bangladesh is a country in South Asia/.test(tx) && /7-day forecast/i.test(tx) && /Language Martyrs Day/.test(tx) && !/Could not reach|answered with an error/.test(tx), tx.replace(/\n/g, ' ').slice(0, 400));
  const imgs = await p.evaluate(() => [...document.images].map((i) => i.src + '|' + (i.complete && i.naturalWidth > 0)));
  ok('pictures are allowed: flag (flagcdn) and Wikipedia photo (upload.wikimedia.org) actually draw', imgs.some((x) => /flagcdn\.com.*\|true/.test(x)) && imgs.some((x) => /upload\.wikimedia\.org.*\|true/.test(x)), imgs.join(' ; ').slice(0, 300));
  ok('the OpenStreetMap map frame is allowed', p.frames().some((f) => /openstreetmap\.org/.test(f.url())), p.frames().map((f) => f.url()).join(' '));
  ok('no Content-Security-Policy violation was reported by the browser', csp.length === 0, csp.join(' | '));

  // a country detail failure is explained, basics still shown from the list, and "Try again" works
  alpha = 'down';
  await goto('#/world/explorer', 900); await p.click('button:has-text("Japan")'); await p.waitForTimeout(2600); tx = await txt();
  ok('detail source down (HTTP 503): says which site and the code, shows basics from the list, offers Try again', /restcountries\.com answered with an error \(HTTP 503\)/.test(tx) && /Tokyo/.test(tx) && (await p.locator('button:has-text("Try again")').count()) >= 1, tx.replace(/\n/g, ' ').slice(0, 300));
  await p.route('https://restcountries.com/**', (r) => { const u = r.request().url(); return /\/alpha\//.test(u) ? json(r, { ...BDFULL, name: { common: 'Japan', official: 'Japan' }, cca2: 'JP', capital: ['Tokyo'], population: 125000000 }) : json(r, [BD]); });
  await p.locator('button:has-text("Try again")').first().click(); await p.waitForTimeout(1800); tx = await txt();
  ok('Try again loads the full page (125,000,000)', /125,000,000/.test(tx) && !/answered with an error \(HTTP 503\)/.test(tx), tx.replace(/\n/g, ' ').slice(0, 200));
  await p.route('https://api.frankfurter.app/**', (r) => json(r, { rates: { BDT: 110 } }));
  ok('no page errors', t.S.errs.length === 0, t.S.errs.join('|'));
  M.report(); await t.close();
})();
