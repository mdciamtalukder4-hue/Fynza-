const M = require('./mock.cjs'); const { ok } = M; const fs = require('fs');
(async () => {
  const t = await M.open({ db: {} }); const { p, S, txt, goto } = t;
  const setRange = async (label, v) => { await p.evaluate(([l, val]) => { const el = document.querySelector('input[type=range][aria-label="' + l + '"]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, String(val)); el.dispatchEvent(new Event('input', { bubbles: true })); }, [label, v]); await p.waitForTimeout(150); };
  // hub
  await goto('#/learn', 900); let tx = await txt();
  ok('Knowledge hub lists the 4 new tools', /Interactive Science Lab/.test(tx) && /Presentation Studio/.test(tx) && /Infographic Studio/.test(tx) && /Interactive World Timeline/.test(tx));
  await p.click('text=Interactive Science Lab'); await p.waitForTimeout(600); ok('hub tile opens Science Lab', /Interactive Science Lab/.test(await txt()) && /Projectile motion/.test(await txt()), p.url());
  // projectile
  await goto('#/lab/science/projectile', 700); tx = await txt();
  ok('projectile: time 3.17 s, range 49.34 m, height 12.33 m (22 m/s, 45°, Earth)', /3\.17 s/.test(tx) && /49\.34 m/.test(tx) && /12\.33 m/.test(tx), tx.replace(/\n/g, ' ').slice(0, 300));
  const px = () => p.evaluate(() => document.querySelector('canvas').toDataURL().length + ':' + document.querySelector('canvas').toDataURL().slice(-60));
  const before = await px(); await p.click('button:has-text("Launch")'); await p.waitForTimeout(1200); const after = await px(); ok('projectile: Launch animates the ball', before !== after);
  await p.click('button.lab-chip:has-text("Moon")'); await p.waitForTimeout(200); tx = await txt(); ok('projectile: Moon gravity changes the result (g 1.62 → time 19.2 s)', /19\.2\d? s/.test(tx), tx.replace(/\n/g, ' ').slice(0, 260));
  // pendulum
  await goto('#/lab/science/pendulum', 600); await setRange('Starting angle', 5); await setRange('String length', 1); await p.click('button:has-text("Restart swing")'); await p.waitForTimeout(5200); tx = await txt();
  let m = /Measured in this swing\s*\n?([\d.]+) s/.exec(tx); const small = /Small-swing formula\s*\n?([\d.]+) s/.exec(tx);
  ok('pendulum: formula 2.01 s for 1 m on Earth', small && Math.abs(+small[1] - 2.01) < 0.02, small && small[1]);
  ok('pendulum: measured period at 5° matches the formula (±0.06 s)', m && Math.abs(+m[1] - 2.006) < 0.06, m && m[1]);
  await setRange('Starting angle', 80); await p.click('button:has-text("Restart swing")'); await p.waitForTimeout(6200); tx = await txt(); m = /Measured in this swing\s*\n?([\d.]+) s/.exec(tx);
  ok('pendulum: measured period at 80° is clearly longer than the formula (real motion)', m && +m[1] > 2.25 && +m[1] < 2.55, m && m[1]);
  // circuit
  await goto('#/lab/science/circuit', 600); tx = await txt(); ok('circuit series: 320 Ω, 28.1 mA, 253.1 mW', /320 Ω/.test(tx) && /28\.1 mA/.test(tx) && /253\.1 mW/.test(tx), tx.replace(/\n/g, ' ').slice(0, 300));
  await p.click('button.lab-chip:has-text("In parallel")'); await p.waitForTimeout(200); tx = await txt(); ok('circuit parallel: 68.8 Ω, 130.9 mA', /68\.8 Ω/.test(tx) && /130\.9 mA/.test(tx), tx.replace(/\n/g, ' ').slice(0, 300));
  // waves
  await goto('#/lab/science/waves', 600); tx = await txt(); ok('waves 440 Hz in air: 2.27 ms, 0.78 m', /2\.27 ms/.test(tx) && /0\.78 m/.test(tx), tx.replace(/\n/g, ' ').slice(0, 260));
  await p.click('button:has-text("Play this tone")'); await p.waitForTimeout(300); ok('waves: Play does not crash', S.errs.length === 0, S.errs.join('|'));
  // gas
  await goto('#/lab/science/gas', 800); tx = await txt(); ok('gas 1 mol, 25 °C, 24 L: 103.3 kPa, 1.02 atm', /103\.3 kPa/.test(tx) && /1\.02 atm/.test(tx), tx.replace(/\n/g, ' ').slice(0, 260));
  await setRange('Temperature', 100); tx = await txt(); ok('gas: hotter → higher pressure (129 kPa at 100 °C)', /129\.\d kPa/.test(tx), tx.replace(/\n/g, ' ').slice(0, 260));
  // pH
  await goto('#/lab/science/ph', 600); tx = await txt(); ok('pH 7 is neutral, 1.0e-7', /neutral/.test(tx) && /1\.0e-7/.test(tx), tx.replace(/\n/g, ' ').slice(0, 260));
  await setRange('pH', 2); tx = await txt(); ok('pH 2 acidic, near lemon juice', /acidic/.test(tx) && /Lemon juice/.test(tx));
  // timeline
  await goto('#/lab/timeline', 700); let n = await p.locator('.lab-tl li').count(); ok('timeline lists events', n >= 50, String(n));
  await p.fill('input[type=search]', 'apollo'); await p.waitForTimeout(300); n = await p.locator('.lab-tl li').count(); ok('timeline search "apollo" → Moon landing', n === 1 && /Humans land on the Moon/.test(await txt()), String(n));
  const href = await p.getAttribute('.lab-tl li a', 'href'); ok('Read more is a Wikipedia search link', /^https:\/\/en\.wikipedia\.org\/wiki\/Special:Search\?search=Humans%20land%20on%20the%20Moon$/.test(href), href);
  await p.fill('input[type=search]', ''); await p.click('button.lab-chip:has-text("Science")'); await p.waitForTimeout(300); n = await p.locator('.lab-tl li').count(); ok('timeline: Science filter', n >= 8 && n < 30, String(n));
  tx = await txt(); const yrs = [...tx.matchAll(/^(?:c\. )?(\d+)( BCE)?$/gm)].map((x) => (x[2] ? -1 : 1) * +x[1]); ok('timeline is oldest first', yrs.every((v, i) => !i || v >= yrs[i - 1]), yrs.slice(0, 8).join(','));
  // slides
  await goto('#/lab/slides', 700); p.once('dialog', (d) => d.accept('Demo deck')); await p.click('button:has-text("New presentation")'); await p.waitForTimeout(500);
  ok('slides: new deck has 2 slides and a title slide', /Demo deck/.test(await txt()) && (await p.locator('.lab-thumbs [role=tab]').count()) === 2);
  await p.click('.lab-thumbs [role=tab]:nth-child(2)'); await p.fill('input[aria-label="Slide title"]', 'Why plants are green'); await p.fill('textarea[aria-label="Slide text"]', 'Chlorophyll absorbs red and blue light\nGreen light is reflected\nSunlight becomes sugar'); await p.waitForTimeout(300);
  await p.click('.lab-thumbs button:has-text("+ Slide")'); await p.waitForTimeout(300); await p.click('button.lab-chip:has-text("Big statement")'); await p.fill('input[aria-label="Slide title"]', 'Thank you!'); await p.waitForTimeout(300);
  ok('slides: 3 slides now', (await p.locator('.lab-thumbs [role=tab]').count()) === 3);
  const stored = JSON.parse(await p.evaluate(() => localStorage.getItem('fz_decks'))); ok('slides: saved on this phone only (localStorage)', stored.length === 1 && stored[0].slides.length === 3 && stored[0].slides[1].body.includes('Chlorophyll'));
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('button:has-text("Save as PDF")')]); const path = await dl.path(); const buf = fs.readFileSync(path);
  ok('slides: PDF downloaded, valid header, 3 pages', buf.slice(0, 5).toString() === '%PDF-' && /\/Count 3/.test(buf.toString('latin1')) && buf.length > 20000, dl.suggestedFilename() + ' ' + buf.length + ' bytes'); fs.copyFileSync(path, '/tmp/vt/demo.pdf');
  await p.click('.lab-thumbs [role=tab]:nth-child(1)'); await p.waitForTimeout(200); await p.click('button:has-text("▶ Present")'); await p.waitForTimeout(400); ok('slides: present mode', /1 \/ 3/.test(await txt())); await p.click('button:has-text("Next")'); await p.waitForTimeout(200); ok('slides: Next → 2 / 3', /2 \/ 3/.test(await txt())); await p.click('button:has-text("Exit")'); await p.waitForTimeout(300);
  await p.screenshot({ path: '/tmp/vt/slides.png' });
  // infographic
  await goto('#/lab/infographic', 800); const [png] = await Promise.all([p.waitForEvent('download'), p.click('button:has-text("Save picture")')]); const pb = fs.readFileSync(await png.path()); ok('infographic: PNG saved', pb.slice(1, 4).toString() === 'PNG' && pb.length > 10000, pb.length + ' bytes'); fs.copyFileSync(await png.path(), '/tmp/vt/info_bars.png');
  await p.fill('input[aria-label="Value 1"]', 'abc'); await p.waitForTimeout(200); ok('infographic: non-number value is refused with a message', /must be numbers/.test(await txt())); await p.fill('input[aria-label="Value 1"]', '40');
  await p.fill('input[aria-label="Source"]', 'My survey, 2026'); await p.click('button.lab-chip:has-text("Pie chart")'); await p.waitForTimeout(300); await p.screenshot({ path: '/tmp/vt/info.png' });
  await p.click('button:has-text("Post to my feed")'); await p.waitForTimeout(1500);
  const up = S.calls.find((c) => c.m === 'POST' && /\/storage\/v1\/object\/posts\//.test(c.path)); const post = S.calls.find((c) => c.m === 'POST' && /\/rest\/v1\/posts/.test(c.path));
  ok('infographic: picture uploaded and post created with source in text', !!up && !!post && /Source: My survey, 2026/.test(post.body), post && post.body.slice(0, 160));
  ok('no page errors anywhere', S.errs.length === 0, S.errs.join('|'));
  await t.close(); M.report();
})().catch((e) => { M.report(); console.log('CRASH', String(e).slice(0, 400)); process.exit(1); });
