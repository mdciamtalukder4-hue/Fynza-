// World Tour with the REAL Content-Security-Policy (served by srvh.cjs on 8766). External sites are mocked (no internet here), but the browser still enforces CSP,
// so a host missing from connect-src / img-src / frame-src makes these checks fail.
// Since 2027-01 the old REST Countries address is gone: country names/regions/currencies are built in, capital/population/area come from the World Bank.
// These tests check: the list never depends on a live source; every live source has a clear error + Try again; second addresses are used when the first is down.
const M = require('./mock.cjs'); const { ok } = M;
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const WBLIST = [{ page: 1, pages: 1, per_page: '400', total: 3 }, [
  { id: 'BGD', iso2Code: 'BD', name: 'Bangladesh', region: { id: 'SAS', iso2code: '8S', value: 'South Asia' }, capitalCity: 'Dhaka', longitude: '90.4113', latitude: '23.7055' },
  { id: 'JPN', iso2Code: 'JP', name: 'Japan', region: { id: 'EAS', iso2code: '4E', value: 'East Asia & Pacific' }, capitalCity: 'Tokyo', longitude: '139.692', latitude: '35.6895' },
  { id: 'WLD', iso2Code: '1W', name: 'World', region: { id: 'NA', iso2code: 'NA', value: 'Aggregates' }, capitalCity: '', longitude: '', latitude: '' }]];
const IND = (id, date, value) => [{ page: 1, pages: 1, per_page: '5', total: 1 }, [{ indicator: { id }, country: { id: 'BD', value: 'Bangladesh' }, countryiso3code: 'BGD', date, value }]];
(async () => {
  const csp = []; const mode = { wb: 'ok', pop: 'ok', nager: 'ok', wiki: 'ok', frank: 'ok' };
  const t = await M.open({ db: {}, base: 'http://localhost:8766/' }); const { p, txt, goto } = t;
  p.on('console', (m) => { if (/Content Security Policy|violates the following/i.test(m.text())) csp.push(m.text().slice(0, 160)); });
  const json = (r, o, s = 200) => r.fulfill({ status: s, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
  const hits = []; // which hosts were really asked
  await p.route('https://api.worldbank.org/**', (r) => { const u = r.request().url(); hits.push('wb'); if (mode.wb === 'down') return json(r, { message: 'down' }, 503);
    if (/SP\.POP\.TOTL/.test(u)) return mode.pop === 'down' ? json(r, {}, 503) : json(r, IND('SP.POP.TOTL', '2024', 173562364));
    if (/AG\.SRF\.TOTL\.K2/.test(u)) return mode.pop === 'down' ? json(r, {}, 503) : json(r, IND('AG.SRF.TOTL.K2', '2021', 148460));
    return json(r, WBLIST); });
  await p.route('https://flagcdn.com/**', (r) => r.fulfill({ status: 200, contentType: 'image/png', body: PNG }));
  await p.route('https://upload.wikimedia.org/**', (r) => r.fulfill({ status: 200, contentType: 'image/png', body: PNG }));
  await p.route('https://en.wikipedia.org/**', (r) => { const u = r.request().url();
    if (/rest_v1\/page\/summary/.test(u)) return mode.wiki === 'down' ? json(r, {}, 503) : json(r, { title: 'Bangladesh', extract: 'Bangladesh is a country in South Asia.', thumbnail: { source: 'https://upload.wikimedia.org/bd.png' }, content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/Bangladesh' } } });
    if (/inprop=url/.test(u)) { hits.push('wiki-action-summary'); return json(r, { query: { pages: [{ pageid: 1, title: 'Bangladesh', extract: 'Bangladesh is a country in South Asia (second address).', fullurl: 'https://en.wikipedia.org/wiki/Bangladesh', thumbnail: { source: 'https://upload.wikimedia.org/bd.png', width: 640, height: 400 } }] } }); }
    return json(r, { query: { pages: { 1: { pageid: 1, index: 1, title: 'Sundarbans', extract: 'Mangrove forest.', thumbnail: { source: 'https://upload.wikimedia.org/s.png' } } } } }); });
  await p.route('https://api.open-meteo.com/**', (r) => json(r, { daily: { time: ['2027-01-02', '2027-01-03', '2027-01-04', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08'], weathercode: [0, 1, 2, 3, 61, 0, 0], temperature_2m_max: [28, 29, 27, 26, 25, 28, 29], temperature_2m_min: [15, 16, 15, 14, 15, 16, 17], precipitation_sum: [0, 0, 1, 2, 9, 0, 0] } }));
  await p.route('https://geocoding-api.open-meteo.com/**', (r) => json(r, { results: [{ name: 'Bangladesh', country_code: 'BD', feature_code: 'PCLI', latitude: 23.7, longitude: 90.3 }] }));
  await p.route('https://nagerholidays.com/**', (r) => { hits.push('nager-new'); return mode.nager === 'down' ? json(r, {}, 503) : json(r, [{ date: '2027-02-21', localName: 'Shaheed Day', name: 'Language Martyrs Day' }]); });
  await p.route('https://date.nager.at/**', (r) => { hits.push('nager-old'); return json(r, [{ date: '2027-03-26', localName: 'Shwadhinota Dibosh', name: 'Independence Day' }]); });
  await p.route('https://api.frankfurter.dev/**', (r) => { hits.push('frank-dev'); return mode.frank === 'down' ? json(r, {}, 503) : json(r, { amount: 1, base: 'USD', date: '2027-01-02', rates: { EUR: 0.9 } }); });
  await p.route('https://api.frankfurter.app/**', (r) => { hits.push('frank-app'); return json(r, { amount: 1, base: 'USD', date: '2027-01-01', rates: { EUR: 0.91 } }); });
  await p.route('https://www.openstreetmap.org/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>map</body></html>' }));
  const fresh = async (hash, ms = 1500) => { await p.reload(); await goto(hash, ms); return txt(); };

  // ---- A/B: the list
  let tx = await fresh('#/world/explorer');
  const n = +((/(\d+) countries/.exec(tx) || [0, 0])[1]);
  ok('explorer: 240+ countries from the built-in table, capitals from the World Bank', n >= 240 && /Bangladesh/.test(tx) && /Dhaka · Asia/.test(tx) && /Tokyo · Asia/.test(tx) && !/Could not reach|not available/.test(tx), tx.replace(/\n/g, ' ').slice(0, 220));
  await p.fill('input[aria-label="Search country"]', 'dhaka'); await p.waitForTimeout(300); tx = await txt();
  ok('explorer: searching a capital (Dhaka) finds the country', /Bangladesh/.test(tx) && !/Japan/.test(tx) && /1 countries/.test(tx), tx.replace(/\n/g, ' ').slice(0, 160));
  await p.fill('input[aria-label="Search country"]', ''); await p.click('button.chip:has-text("Europe")'); await p.waitForTimeout(300); tx = await txt();
  ok('explorer: Europe chip shows Germany and France, not Bangladesh', /Germany/.test(tx) && /France/.test(tx) && !/Bangladesh/.test(tx), tx.replace(/\n/g, ' ').slice(0, 160));
  await p.click('button.chip:has-text("All")');

  // ---- C: the country page, all sources working
  await p.click('button:has-text("Bangladesh")'); await p.waitForTimeout(2200); tx = await txt();
  ok('country page: capital, region, population (2024), area, currency, about, forecast, holiday', /Dhaka/.test(tx) && /Asia · Southern Asia/.test(tx) && /173,562,364/.test(tx) && /\(2024\)/.test(tx) && /148,460 km²/.test(tx) && /Bangladeshi Taka \(BDT\)/.test(tx) && /Bangladesh is a country in South Asia\./.test(tx) && /7-day forecast/i.test(tx) && /Language Martyrs Day/.test(tx) && !/Could not reach|answered with an error|not available right now/.test(tx), tx.replace(/\n/g, ' ').slice(0, 500));
  const imgs = await p.evaluate(() => [...document.images].map((i) => i.src + '|' + (i.complete && i.naturalWidth > 0)));
  ok('pictures are allowed: flag (flagcdn) and Wikipedia photo (upload.wikimedia.org) actually draw', imgs.some((x) => /flagcdn\.com.*\|true/.test(x)) && imgs.some((x) => /upload\.wikimedia\.org.*\|true/.test(x)), imgs.join(' ; ').slice(0, 300));
  ok('the OpenStreetMap map frame is allowed', p.frames().some((f) => /openstreetmap\.org/.test(f.url())), p.frames().map((f) => f.url()).join(' '));
  ok('no Content-Security-Policy violation was reported by the browser', csp.length === 0, csp.join(' | '));
  ok('a country code that does not exist says so', (await fresh('#/world/country~ZZ', 600)).includes('Country not found'));

  // ---- D: the World Bank is down: list and page still work, reason is clear, Try again recovers
  mode.wb = 'down'; tx = await fresh('#/world/explorer', 2600);
  ok('World Bank down: the list still shows 240+ countries, says api.worldbank.org answered HTTP 503, offers Try again', +((/(\d+) countries/.exec(tx) || [0, 0])[1]) >= 240 && /Bangladesh/.test(tx) && /api\.worldbank\.org answered with an error \(HTTP 503\)/.test(tx) && (await p.locator('button:has-text("Try again")').count()) >= 1, tx.replace(/\n/g, ' ').slice(0, 260));
  tx = await fresh('#/world/country~BD', 3200);
  ok('World Bank down: country page keeps name, region, currency; capital/population show a dash; weather still found by the place search', /Bangladesh/.test(tx) && /Asia · Southern Asia/.test(tx) && /Bangladeshi Taka \(BDT\)/.test(tx) && /not available right now/.test(tx) && /7-day forecast/i.test(tx), tx.replace(/\n/g, ' ').slice(0, 420));
  mode.wb = 'ok'; await p.locator('button:has-text("Try again")').first().click(); await p.waitForTimeout(2000); tx = await txt();
  ok('Try again: capital and population arrive', /Dhaka/.test(tx) && /173,562,364/.test(tx) && !/not available right now/.test(tx), tx.replace(/\n/g, ' ').slice(0, 300));
  mode.pop = 'down'; tx = await fresh('#/world/country~BD', 2800);
  ok('only population/area down: capital shows, population is a dash, reason given', /Dhaka/.test(tx) && /not available right now/.test(tx) && !/173,562,364/.test(tx), tx.replace(/\n/g, ' ').slice(0, 300));
  mode.pop = 'ok';

  // ---- E/F: second addresses
  mode.nager = 'down'; hits.length = 0; tx = await fresh('#/world/country~BD', 3000);
  ok('holidays: nagerholidays.com down -> the older date.nager.at address is used', /Independence Day/.test(tx) && hits.includes('nager-old'), tx.replace(/\n/g, ' ').slice(-240) + ' hits=' + hits.join(','));
  mode.nager = 'ok';
  mode.wiki = 'down'; hits.length = 0; tx = await fresh('#/world/country~BD', 3000);
  ok('About text: Wikipedia summary service down -> the main Wikipedia API answers instead', /second address/.test(tx) && hits.includes('wiki-action-summary'), tx.replace(/\n/g, ' ').slice(0, 400));
  mode.wiki = 'ok';

  // ---- calendar
  tx = await fresh('#/world/calendar', 1800);
  ok('festival calendar opens with a country list even if the holiday service gave no country list', /World Festival Calendar/.test(tx) && (await p.locator('select[aria-label="Country"] option').count()) > 100, tx.replace(/\n/g, ' ').slice(0, 200));

  // ---- G: currency rate in the travel planner (Frankfurter)
  await goto('#/world/trips', 800); await p.fill('input[aria-label="Trip name"]', 'Test trip'); await p.click('button:has-text("Create trip")'); await p.waitForTimeout(900);
  await p.click('button.chip:has-text("Budget")'); await p.waitForTimeout(300); hits.length = 0;
  await p.fill('input[aria-label="Convert to"]', 'EUR'); await p.waitForTimeout(1500); tx = await txt();
  ok('rate: api.frankfurter.dev answers (0.9 EUR per USD) and the page names the source', /€0\.00/.test(tx) && /Frankfurter/.test(tx) && hits.includes('frank-dev') && !hits.includes('frank-app'), tx.replace(/\n/g, ' ').slice(-260) + ' hits=' + hits.join(','));
  mode.frank = 'down'; await p.fill('input[aria-label="Convert to"]', ''); await p.waitForTimeout(200); await p.reload(); await goto('#/world/trips', 900); await p.locator('button.set-row').first().click(); await p.waitForTimeout(700);
  await p.click('button.chip:has-text("Budget")'); hits.length = 0; await p.fill('input[aria-label="Convert to"]', 'EUR'); await p.waitForTimeout(2600);
  ok('rate: dev address down -> the older api.frankfurter.app address is used', hits.includes('frank-dev') && hits.includes('frank-app'), 'hits=' + hits.join(','));
  ok('no page errors', t.S.errs.length === 0, t.S.errs.join('|'));
  M.report(); await t.close();
})();
