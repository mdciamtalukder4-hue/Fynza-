// Generic mock of Supabase (PostgREST + auth + storage + functions) for Playwright tests of the FYNZA app.
const { chromium } = require('playwright');
const BASE = 'http://localhost:8765/';
const jwt = (o) => 'x.' + Buffer.from(JSON.stringify(o)).toString('base64url') + '.y';
let counter = 1;
const uid = () => '00000000-0000-4000-8000-' + String(counter++).padStart(12, '0');
const iso = (msAgo = 0) => new Date(Date.now() - msAgo).toISOString();

function applyFilters(rows, params) {
  let out = rows.slice();
  for (const [k, v] of params) {
    if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(k)) continue;
    const m = /^(not\.)?(eq|neq|gt|gte|lt|lte|in|is|like|ilike)\.(.*)$/.exec(v); if (!m) continue;
    const neg = !!m[1]; const op = m[2]; let val = m[3];
    const test = (r) => {
      const x = r[k];
      if (op === 'in') { const set = val.replace(/^\(|\)$/g, '').split(',').map((s) => s.replace(/^"|"$/g, '')); return set.includes(String(x)); }
      if (op === 'is') return val === 'null' ? x == null : val === 'true' ? x === true : val === 'false' ? x === false : false;
      if (op === 'eq') return String(x) === val;
      if (op === 'neq') return String(x) !== val;
      if (op === 'gt') return x > val; if (op === 'gte') return x >= val; if (op === 'lt') return x < val; if (op === 'lte') return x <= val;
      if (op === 'like' || op === 'ilike') return new RegExp('^' + val.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*|%/g, '.*') + '$', op === 'ilike' ? 'i' : '').test(String(x ?? ''));
      return true;
    };
    out = out.filter((r) => (neg ? !test(r) : test(r)));
  }
  const ord = params.find(([k]) => k === 'order');
  if (ord) { const [col, dir] = ord[1].split('.'); out.sort((a, b) => (a[col] > b[col] ? 1 : a[col] < b[col] ? -1 : 0) * (dir === 'desc' ? -1 : 1)); }
  const lim = params.find(([k]) => k === 'limit'); if (lim) out = out.slice(0, +lim[1]);
  return out;
}

/** opts: { role, db (tables), rpc: {name: (body, ctx)=>value}, fn: {name: (body)=>[status, json]}, profile: {...overrides}, viewport } */
async function open(opts = {}) {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: opts.viewport || { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  const ME = opts.me || '11111111-1111-4111-8111-111111111111';
  const user = { id: ME, email: 'fynza@example.com', user_metadata: {} };
  const db = Object.assign({ profiles: [], stories: [], friendships: [], messages: [], blocks: [], user_settings: [], posts: [], follows: [] }, opts.db || {});
  if (!db.profiles.find((x) => x.id === ME)) db.profiles.unshift({ id: ME, name: 'Me Tester', username: 'metester', role: opts.role || 'user', is_public: true, banned: false, created_at: iso(86400000 * 30) });
  const S = { db, calls: [], ME, uid, iso, errs, rpcCalls: [] };
  await p.route(/config\.js/, (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }));
  await p.route('https://mock.supabase.co/**', async (r) => {
    const url = new URL(r.request().url()); const path = url.pathname; const m = r.request().method(); const body = r.request().postData() || '';
    const j = (o, s = 200) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) });
    S.calls.push({ m, path, q: url.search, body });
    if (path.endsWith('/auth/v1/token')) return j({ access_token: jwt({ sub: ME, aal: 'aal1', amr: [{ method: 'password' }], exp: Math.floor(Date.now() / 1000) + 3600 }), refresh_token: 'r', expires_in: 3600, user });
    if (path.endsWith('/auth/v1/user')) return j(user);
    if (path.includes('/storage/v1/object/sign/')) { const d = JSON.parse(body || '{}'); return j((d.paths || []).map((x) => ({ path: x, signedURL: '/object/sign/x/' + x + '?token=t' }))); }
    if (path.includes('/storage/v1/object/')) return r.fulfill({ status: 200, contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64') });
    const f = /\/functions\/v1\/([\w-]+)/.exec(path);
    if (f) { const h = (opts.fn || {})[f[1]]; if (h) { const [st, o] = await h(JSON.parse(body || '{}'), S); return j(o, st); } return j({ error: 'not mocked' }, 404); }
    const rp = /\/rest\/v1\/rpc\/(\w+)/.exec(path);
    if (rp) {
      const name = rp[1]; const d = body ? JSON.parse(body) : {}; S.rpcCalls.push({ name, d });
      const h = (opts.rpc || {})[name]; if (h) { try { const v = await h(d, S); if (v && v.__error) return j({ message: v.__error }, 400); return v === undefined ? r.fulfill({ status: 204, body: '' }) : j(v); } catch (e) { return j({ message: String(e.message || e) }, 400); } }
      if (name === 'login_status') return j(0);
      if (name === 'email_login_policy') return j('no');
      if (name === 'admin_email_code_state') return j({ on: false, this_session_proved: false });
      if (name === 'my_visitors') return j([]);
      return j([]);
    }
    const t = /\/rest\/v1\/(\w+)/.exec(path);
    if (t) {
      const tbl = t[1]; const rows = db[tbl] || (db[tbl] = []); const params = [...url.searchParams.entries()];
      if (m === 'GET') return j(applyFilters(rows, params));
      if (m === 'POST') { const d = JSON.parse(body || '{}'); const arr = Array.isArray(d) ? d : [d]; const made = arr.map((x) => ({ id: uid(), created_at: iso(), ...x })); made.forEach((x) => rows.push(x)); if (opts.onInsert) opts.onInsert(tbl, made, S); return /return=minimal/.test(r.request().headers()['prefer'] || '') ? r.fulfill({ status: 201, body: '' }) : j(made, 201); }
      if (m === 'PATCH') { const d = JSON.parse(body || '{}'); applyFilters(rows, params).forEach((x) => Object.assign(x, d)); return r.fulfill({ status: 204, body: '' }); }
      if (m === 'DELETE') { const del = new Set(applyFilters(rows, params)); db[tbl] = rows.filter((x) => !del.has(x)); return r.fulfill({ status: 204, body: '' }); }
    }
    return j([]);
  });
  await p.addInitScript(() => { try { if (!sessionStorage.getItem('s')) { localStorage.setItem('fz_tour', '1'); localStorage.setItem('fz_explore_auto', '2'); localStorage.setItem('fz_intro2', '1'); localStorage.setItem('fz_spot', '1'); localStorage.setItem('fynza_cfg', JSON.stringify({ url: 'https://mock.supabase.co', key: 'sb_publishable_mockmockmockmockmock' })); sessionStorage.setItem('s', '1'); } } catch (e) {} });
  await p.goto((opts.base || BASE) + '#/login'); await p.waitForTimeout(700);
  await p.fill('#lid', 'fynza@example.com'); await p.fill('#lpw', 'GoodPass123'); await p.click('button:has-text("Log in")'); await p.waitForTimeout(1200);
  const txt = () => p.locator('body').innerText();
  const goto = async (h, ms = 900) => { await p.evaluate((x) => { location.hash = x; }, h); await p.waitForTimeout(ms); };
  return { b, p, S, txt, goto, ME, close: () => b.close() };
}
const out = [];
const ok = (n, c, x = '') => out.push((c ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : ''));
module.exports = { open, ok, report: () => { console.log(out.join('\n')); console.log('TOTAL pass=' + out.filter((x) => x.startsWith('PASS')).length + ' fail=' + out.filter((x) => x.startsWith('FAIL')).length); }, uid, iso, BASE };
