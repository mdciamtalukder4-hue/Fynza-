// Minimal Supabase client (Auth + REST) using plain fetch — no extra packages needed.
// Only the PUBLIC key (anon / publishable) is ever used here. NEVER put a service_role / secret key in this app.

const CFG_KEY = 'fynza_cfg';
const SES_KEY = 'fynza_session';

// ---------- configuration ----------
export function getConfig() {
  try {
    const c = JSON.parse(localStorage.getItem(CFG_KEY) || 'null');
    if (c?.url && c?.key) return c;
  } catch (e) { /* ignore */ }
  const w = typeof window !== 'undefined' && window.FYNZA_CONFIG;
  if (w?.supabaseUrl && w?.supabaseKey) return { url: w.supabaseUrl, key: w.supabaseKey, fromFile: true };
  return null;
}
export const isOnline = () => !!getConfig();

function jwtRole(key) {
  try { return JSON.parse(atob(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role; } catch (e) { return null; }
}
export function validateConfig(url, key) {
  url = (url || '').trim().replace(/\/+$/, ''); key = (key || '').trim();
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.(co|in)$/i.test(url) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(url)) return { error: 'Invalid URL. It must look like: https://xxxxxxxx.supabase.co' };
  if (/^sb_secret_/.test(key) || jwtRole(key) === 'service_role') return { error: 'This is a SECRET (service_role) key. Never enter it here! Use only the "anon public" or "publishable" key.' };
  if (key.length < 20) return { error: 'Invalid key. Copy the "anon public" or "publishable" key.' };
  return { url, key };
}
export function saveConfig(url, key) { localStorage.setItem(CFG_KEY, JSON.stringify({ url, key })); }
export function clearConfig() { localStorage.removeItem(CFG_KEY); localStorage.removeItem(SES_KEY); }

// ---------- low-level request ----------
async function call(path, { method = 'GET', body, token, headers = {}, cfg = getConfig() } = {}) {
  if (!cfg) throw new Error('Database is not connected.');
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 15000);
  try {
    const res = await fetch(cfg.url + path, {
      method, signal: ctl.signal,
      headers: { apikey: cfg.key, Authorization: 'Bearer ' + (token || cfg.key), 'Content-Type': 'application/json', ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
    if (!res.ok) { const err = new Error(friendly(data, res.status)); err.status = res.status; err.raw = data; throw err; }
    return data;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('Slow connection or the server is not responding. Please try again.');
    if (e instanceof TypeError) throw new Error('Cannot reach the server. Check your internet and the URL.');
    throw e;
  } finally { clearTimeout(timer); }
}

function friendly(d, status) {
  const code = d?.error_code || d?.code || '';
  const msg = String(d?.msg || d?.message || d?.error_description || d?.error || '');
  if (code === 'invalid_credentials' || /invalid login credentials/i.test(msg)) return 'Incorrect email or password.';
  if (code === 'user_already_exists' || code === 'email_exists' || /already registered|already been registered/i.test(msg)) return 'An account with this email already exists.';
  if (code === 'otp_expired' || /token has expired|otp.*expired/i.test(msg)) return 'That code is wrong or has expired. Request a new one.';
  if (code === 'email_not_confirmed' || /not confirmed/i.test(msg)) return 'Please verify your email first (check inbox/spam).';
  if (code === 'weak_password' || /password should be/i.test(msg)) return 'Password is too weak. Use at least 6 characters (longer is safer).';
  if (/account suspended/i.test(msg)) return 'Your account has been suspended.';
  if (/too many requests/i.test(msg)) return 'Too many requests. Please try again in a while.';
  if (/admin needs (2fa|email code)/i.test(msg)) return 'This admin action needs an e-mail-code login. Open Menu → Admin and unlock the admin tools first.';
  if (/admin only/i.test(msg)) return 'Only admins can do this.';
  if (/reauth|nonce/i.test(msg)) return 'For security, log out, log in again, then change your password.';
  if (code === 'same_password' || /different from the old/i.test(msg)) return 'The new password cannot be the same as the old one.';
  if (/document missing|selfie missing/i.test(msg)) return 'Document or selfie was not uploaded.';
  if (/already pending|already used/i.test(msg)) return 'This application or payment was already used or is pending.';
  if (/already verified/i.test(msg)) return 'Already verified.';
  if (/payment not found/i.test(msg)) return 'Payment not found or not completed.';
  if (/confirm the payment/i.test(msg)) return 'Please confirm the payment first.';
  if (/own application/i.test(msg)) return 'You cannot approve your own application. Use "Special grant" (with a reason).';
  if (/reason/i.test(msg) && /required|write/i.test(msg)) return 'Enter a reason (at least 10 characters; any reason for cancellations).';
  if (/case not pending/i.test(msg)) return 'A decision on this case was already made.';
  if (code === 'over_email_send_rate_limit' || status === 429) return 'Too many attempts. Please try again in a while.';
  if (code === 'email_address_invalid' || /invalid.*email/i.test(msg)) return 'Invalid email.';
  if (status === 401 || /invalid api key|jwt/i.test(msg)) return 'Invalid or expired key (API key).';
  if (status === 404 && /rpc/i.test(d?.hint || '') ) return 'Database schema has not been run yet (schema.sql).';
  return msg || 'Unknown error (' + status + ')';
}

// ---------- session ----------
export const getSession = () => { try { return JSON.parse(localStorage.getItem(SES_KEY) || 'null'); } catch (e) { return null; } };
const putSession = (s) => {
  if (!s) return localStorage.removeItem(SES_KEY);
  const ses = { access_token: s.access_token, refresh_token: s.refresh_token, expires_at: s.expires_at || Math.floor(Date.now() / 1000) + (s.expires_in || 3600), user: s.user };
  localStorage.setItem(SES_KEY, JSON.stringify(ses));
  try { const a = listAccounts(); const i = a.findIndex((x) => x.id === ses.user?.id); if (i >= 0) { a[i].session = ses; localStorage.setItem(ACC_KEY, JSON.stringify(a)); } } catch (e) { /* ignore */ }
  return ses;
};
// ---- more than one account on this phone (Add account / Switch account) ----
const ACC_KEY = 'fynza_accounts';
export const listAccounts = () => { try { return JSON.parse(localStorage.getItem(ACC_KEY) || '[]'); } catch (e) { return []; } };
export function rememberAccount(p) {
  const s = getSession(); if (!s || !p?.id) return;
  const a = listAccounts(); const i = a.findIndex((x) => x.id === p.id);
  const row = { id: p.id, name: p.name || '', username: p.username || '', avatar: p.avatar_url || p.avatar || '', session: s };
  if (i >= 0) a[i] = row; else a.push(row);
  try { localStorage.setItem(ACC_KEY, JSON.stringify(a.slice(0, 5))); } catch (e) { /* ignore */ }
}
export function forgetAccount(id) { try { localStorage.setItem(ACC_KEY, JSON.stringify(listAccounts().filter((x) => x.id !== id))); } catch (e) { /* ignore */ } }
export const detachSession = () => localStorage.removeItem(SES_KEY); // leave this phone's saved account in place, just stop using it
export function activateAccount(id) {
  const acc = listAccounts().find((x) => x.id === id); if (!acc) throw new Error('This account was removed from the phone.');
  localStorage.setItem(SES_KEY, JSON.stringify(acc.session));
}

let refreshing = null; // one refresh at a time, so parallel requests never burn the same refresh token
export async function validSession() {
  const s = getSession();
  if (!s) return null;
  if (s.expires_at - 60 > Date.now() / 1000) return s;
  if (refreshing) return refreshing;
  refreshing = (async () => {
    try {
      const r = await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: { refresh_token: s.refresh_token } });
      return putSession(r);
    } catch (e) {
      const now = getSession();
      if (now && now.refresh_token !== s.refresh_token) return now; // another tab/request already refreshed
      if (e.status === 400 || e.status === 401 || e.status === 403) {
        // only sign out when the server clearly says the token is dead; keep session on doubt
        if (/refresh_token_not_found|already_used|session_not_found|invalid_grant/i.test((e.raw?.error_code || '') + ' ' + (e.raw?.msg || e.raw?.message || ''))) { putSession(null); return null; }
        return s;
      }
      return s; // offline: keep old session for now
    } finally { setTimeout(() => { refreshing = null; }, 0); }
  })();
  return refreshing;
}

// ---------- auth ----------
export async function cloudSignUp({ email, password, name, username, birthday = '', gender = '' }) {
  const body = { email, password: authPw(password), data: { name, username, birthday, gender } };
  const r = await call('/auth/v1/signup', { method: 'POST', body });
  if (r?.access_token) return { session: putSession(r), needsConfirm: false };
  return { session: null, needsConfirm: true };
}
// E-mail code that confirms a NEW account (the Confirm-signup e-mail template must contain {{ .Token }}). On success the session is saved.
export async function verifySignupCode(email, code) {
  const r = await call('/auth/v1/verify', { method: 'POST', body: { type: 'signup', email, token: String(code).trim() } });
  const ses = putSession(r); afterLogin(); return ses;
}
export async function resendSignupCode(email) {
  await call('/auth/v1/resend', { method: 'POST', body: { type: 'signup', email } });
  return true;
}
// E-mail code for an EXISTING account (login step + admin unlock). Never creates an account.
// The "Magic Link" e-mail template in Supabase must contain {{ .Token }}, otherwise the e-mail only holds a link.
export async function sendLoginCode(email) {
  await call('/auth/v1/otp', { method: 'POST', body: { email, create_user: false } });
  return true;
}
export async function verifyLoginCode(email, code, { trust = false } = {}) {
  const r = await call('/auth/v1/verify', { method: 'POST', body: { type: 'email', email, token: String(code).trim() } });
  const ses = putSession(r);
  if (trust) trustThisDevice(r.user?.id);
  afterLogin(); return ses;
}
// "Do not ask again on this phone for 30 days" (ordinary accounts only; admins are always asked). Kept on this phone only.
const TRUST_KEY = 'fz_trusted_phones'; const TRUST_DAYS = 30;
const trustMap = () => { try { return JSON.parse(localStorage.getItem(TRUST_KEY) || '{}') || {}; } catch (e) { return {}; } };
export const isTrustedDevice = (uid) => !!uid && (trustMap()[uid] || 0) > Date.now();
export function trustThisDevice(uid) { if (!uid) return; try { const m = trustMap(); m[uid] = Date.now() + TRUST_DAYS * 864e5; localStorage.setItem(TRUST_KEY, JSON.stringify(m)); } catch (e) { /* ignore */ } }
export function forgetTrustedDevice(uid) { try { const m = trustMap(); delete m[uid]; localStorage.setItem(TRUST_KEY, JSON.stringify(m)); } catch (e) { /* ignore */ } }

export async function cloudSignIn(id, password) {
  const lockMsg = (sec) => 'Too many failed attempts. For security, try again in ' + Math.max(1, Math.ceil(sec / 60)) + ' minutes.';
  const anon = (fn, body) => call('/rest/v1/rpc/' + fn, { method: 'POST', body }).catch(() => 0);
  const key = id;
  const left = Number(await anon('login_status', { p_email: key })) || 0;
  if (left > 0) throw new Error(lockMsg(left));
  let r;
  try { r = await call('/auth/v1/token?grant_type=password', { method: 'POST', body: { email: key, password: authPw(password) } }); }
  catch (e) {
    if (e.raw && (e.raw.error_code === 'invalid_credentials' || /invalid login/i.test(String(e.raw.msg || e.raw.message || '')))) {
      const l = Number(await anon('login_failed', { p_email: key })) || 0;
      if (l > 0) throw new Error(lockMsg(l));
    }
    throw e;
  }
  // The password is right. Does this login also need the e-mail code? ('no' | 'yes' | 'always'; the owner switches it on in Admin → System.)
  let policy = 'no';
  try { policy = await call('/rest/v1/rpc/email_login_policy', { method: 'POST', token: r.access_token, body: {} }); } catch (e) { policy = 'no'; }
  const uid = r.user?.id;
  if (policy === 'always' || (policy === 'yes' && !isTrustedDevice(uid))) {
    const email = r.user?.email || key;
    const drop = () => call('/auth/v1/logout?scope=local', { method: 'POST', token: r.access_token }).catch(() => {});
    try { await sendLoginCode(email); } catch (e) { await drop(); throw new Error(e.status === 429 ? 'A code was just sent. Wait one minute, then try again.' : 'We could not send the login code to your email. ' + e.message); }
    await drop(); // the password-only session is not kept: the phone is logged in only after the code is right
    return { code: { email, policy } };
  }
  const ses = putSession(r); afterLogin(); return ses;
}
export async function cloudSignOut() {
  const s = getSession(); putSession(null);
  if (s?.user?.id) forgetAccount(s.user.id);
  if (s) { try { await call('/auth/v1/logout?scope=local', { method: 'POST', token: s.access_token }); } catch (e) { /* ignore */ } }
}

// ---------- data ----------
export async function usernameAvailable(u) {
  const r = await call('/rest/v1/rpc/username_available', { method: 'POST', body: { u } });
  return r === true;
}
export async function testConnection(cfg) {
  // Works only if schema.sql was run: the function exists and answers true/false.
  const r = await call('/rest/v1/rpc/username_available', { method: 'POST', body: { u: 'connection_test_' + Date.now() }, cfg });
  if (r !== true) throw new Error('Database responded but the schema is not correct.');
  return true;
}
export async function fetchMyProfile() {
  const s = await validSession(); if (!s) return null;
  const rows = await call('/rest/v1/profiles?select=*&id=eq.' + s.user.id, { token: s.access_token });
  return rows?.[0] || null;
}
export async function patchMyProfile(patch) {
  const s = await validSession(); if (!s) throw new Error('Not logged in.');
  const rows = await call('/rest/v1/profiles?id=eq.' + s.user.id, { method: 'PATCH', token: s.access_token, headers: { Prefer: 'return=representation' }, body: patch });
  if (!rows?.length) throw new Error('Profile was not saved.');
  return rows[0];
}

// ---------- generic REST + Storage helpers (used by cloud.js) ----------
export async function rest(path, opts = {}) {
  const s = await validSession();
  if (!s) throw new Error('Not logged in. Please log in again.');
  return call('/rest/v1/' + path, { ...opts, token: s.access_token });
}
export const isVideoPath = (p) => /\.(mp4|webm|mov|m4v)$/i.test(String(p || ''));
export const publicUrl = (bucket, path) => `${getConfig().url}/storage/v1/object/public/${bucket}/${path}`;

async function sniff(blob) {
  const b = new Uint8Array(await blob.slice(0, 16).arrayBuffer());
  const at = (i, str) => [...str].every((c, k) => b[i + k] === c.charCodeAt(0));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && at(1, 'PNG')) return 'image/png';
  if (at(0, 'GIF8')) return 'image/gif';
  if (at(0, 'RIFF') && at(8, 'WEBP')) return 'image/webp';
  if (at(0, '%PDF')) return 'application/pdf';
  if (at(4, 'ftyp')) return /^(qt)/.test(String.fromCharCode(b[8], b[9])) ? 'video/quicktime' : 'video/mp4';
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'video/webm';
  return null;
}
export async function uploadFile(bucket, path, blob) {
  const s = await validSession(); const cfg = getConfig();
  if (!s) throw new Error('Not logged in. Please log in again.');
  // check the REAL file content (not just the name/type the phone reports)
  let ctype = (blob.type || 'application/octet-stream').split(';')[0];
  if (/^(image|video)\//.test(ctype) || ctype === 'application/pdf') {
    const real = await sniff(blob);
    if (!real) throw new Error('File is not a valid image/video/PDF or is corrupted. Not uploaded.');
    if (/^image\//.test(ctype) && !/^image\//.test(real)) throw new Error('File content type does not match its extension. Upload stopped.');
    if (ctype === 'application/pdf' && real !== ctype) throw new Error('File content type does not match its extension. Upload stopped.');
    if (/^video\//.test(ctype) && !/^video\//.test(real)) throw new Error('File content type does not match its extension. Upload stopped.');
    ctype = real === 'video/quicktime' && ctype === 'video/mp4' ? 'video/mp4' : real;
  }
  const send = () => new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open('POST', `${cfg.url}/storage/v1/object/${bucket}/${path}`);
    x.setRequestHeader('apikey', cfg.key); x.setRequestHeader('Authorization', 'Bearer ' + s.access_token);
    x.setRequestHeader('Content-Type', ctype); x.setRequestHeader('x-upsert', 'false');
    x.upload.onprogress = (e) => { if (e.lengthComputable) window.dispatchEvent(new CustomEvent('fz-upload', { detail: Math.round((e.loaded / e.total) * 100) })); };
    x.onload = () => { let d = null; try { d = JSON.parse(x.responseText); } catch (e) { /* ignore */ } resolve({ ok: x.status >= 200 && x.status < 300, status: x.status, d }); };
    x.onerror = () => reject(new Error('net')); x.ontimeout = () => reject(new Error('net')); x.timeout = 180000;
    x.send(blob);
  });
  let res;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try { res = await send(); break; } catch (e) { if (attempt === 2) throw new Error('Upload failed. Check your internet and try again.'); await new Promise((r) => setTimeout(r, 1500 * (attempt + 1))); }
  }
  window.dispatchEvent(new CustomEvent('fz-upload', { detail: -1 }));
  if (!res.ok) {
    if (res.status === 413) throw new Error('File too large (maximum 50MB on the free plan).');
    throw new Error(friendly(res.d, res.status) || 'Upload failed.');
  }
  return path;
}
export async function removeFiles(bucket, paths) {
  try { await call('/storage/v1/object/' + bucket, { method: 'DELETE', body: { prefixes: paths }, token: (await validSession())?.access_token }); } catch (e) { /* best effort */ }
}
const signCache = new Map(); // "bucket/path" -> {url, exp}
export async function signUrls(bucket, paths) {
  const cfg = getConfig(); const now = Date.now(); const out = {};
  const need = [];
  for (const p of new Set(paths)) { const c = signCache.get(bucket + '/' + p); if (c && c.exp > now + 60000) out[p] = c.url; else need.push(p); }
  if (need.length) {
    const r = await call('/storage/v1/object/sign/' + bucket, { method: 'POST', token: (await validSession())?.access_token, body: { expiresIn: 3600, paths: need } });
    for (const it of r || []) {
      if (it.signedURL && !it.error) {
        const url = cfg.url + '/storage/v1' + (it.signedURL.startsWith('/') ? '' : '/') + it.signedURL;
        signCache.set(bucket + '/' + it.path, { url, exp: now + 3500000 }); out[it.path] = url;
      }
    }
  }
  return out;
}


// ---------- Phase 10: account security ----------
export const MIN_PW = 6;
export const MAX_PW = 72; // the sign-in service stores passwords with bcrypt, which uses at most 72 bytes - so this is the highest the server accepts
export function passwordProblems(pw) {
  const p = [];
  if (pw.length < MIN_PW) p.push('at least ' + MIN_PW + ' characters');
  if (new TextEncoder().encode(pw).length > MAX_PW) p.push('at most ' + MAX_PW + ' characters');
  if (/^(password|12345|123456|qwerty|fynza|letmein|iloveyou|admin|00000|11111)$/i.test(pw)) p.push('must not be a very common password');
  return p;
}
// FYNZA now needs 6+ characters. Older accounts may still have a 5-character password: the sign-in service refuses
// passwords shorter than 6, so those were extended with a fixed suffix when they were created. Keep doing that
// when such a person logs in (the user always types what they chose). Passwords of 6+ characters are sent unchanged.
export const authPw = (pw) => (pw.length < 6 ? pw + '~fz' : pw);
const deviceId = () => { try { let d = localStorage.getItem('fynza_device'); if (!d) { d = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()); localStorage.setItem('fynza_device', d); } return d; } catch (e) { return 'unknown'; } };
export function deviceLabel() {
  const ua = navigator.userAgent || '';
  const b = /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Edg\//.test(ua) ? 'Edge' : /Firefox/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'Browser';
  const o = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'Device';
  return b + ' · ' + o;
}
function afterLogin() {
  rest('rpc/login_reset', { method: 'POST', body: {} }).catch(() => {});
  logEvent('login');
}
export const logEvent = (kind) => rest('rpc/log_security_event', { method: 'POST', body: { p_kind: kind, p_device: deviceLabel(), p_device_id: deviceId() } }).catch(() => null);

export async function changePassword(newPassword) {
  const bad = passwordProblems(newPassword); if (bad.length) throw new Error('Password needs: ' + bad.join(', '));
  const s = await validSession(); if (!s) throw new Error('Not logged in.');
  await call('/auth/v1/user', { method: 'PUT', token: s.access_token, body: { password: authPw(newPassword) } });
  logEvent('password_changed');
  forgetTrustedDevice(s.user?.id); // after a password change every phone must show the e-mail code again
}
export async function requestPasswordReset(email) {
  const redirect = encodeURIComponent(location.origin + location.pathname);
  try { await call('/auth/v1/recover?redirect_to=' + redirect, { method: 'POST', body: { email: String(email).trim() } }); } catch (e) { if (e.status === 429) throw e; }
  return true; // always the same answer: never reveal whether an e-mail has an account
}
// Handles links from e-mails (password reset / e-mail confirm). Returns 'recovery' | 'confirmed' | null
export async function consumeAuthHash() {
  const h = location.hash;
  if (!/access_token=|error_description=/.test(h)) return null;
  const p = new URLSearchParams(h.replace(/^#\/?/, ''));
  history.replaceState(null, '', location.pathname + location.search + '#/');
  const at = p.get('access_token'); if (!at) return null;
  const type = p.get('type');
  try {
    const user = await call('/auth/v1/user', { token: at });
    putSession({ access_token: at, refresh_token: p.get('refresh_token'), expires_in: Number(p.get('expires_in')) || 3600, user });
  } catch (e) { return null; }
  return type === 'recovery' ? 'recovery' : 'confirmed';
}
export async function finishRecovery(newPassword) {
  await changePassword(newPassword);
  await cloudSignOut();
}
export async function logoutAllDevices() {
  const s = await validSession(); if (!s) return;
  await logEvent('logout_all');
  forgetTrustedDevice(s.user?.id);
  await call('/auth/v1/logout?scope=global', { method: 'POST', token: s.access_token });
  putSession(null);
}
export const loginPolicy = () => rest('rpc/email_login_policy', { method: 'POST', body: {} });
export const adminCodeState = () => rest('rpc/admin_email_code_state', { method: 'POST', body: {} });
export const adminSetCode = (on) => rest('rpc/admin_set_email_login_code', { method: 'POST', body: { p_on: on } });
export async function callFunction(name, body) {
  const s = await validSession(); const cfg = getConfig(); if (!s) throw new Error('Not logged in.');
  const res = await fetch(cfg.url + '/functions/v1/' + name, { method: 'POST', headers: { apikey: cfg.key, Authorization: 'Bearer ' + s.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
  let d = null; try { d = await res.json(); } catch (e) { /* ignore */ }
  if (!res.ok) throw new Error((d?.error ? d.error + (d.detail ? ' [' + d.detail + ']' : '') : '') || (res.status === 404 ? 'Payment service is not enabled yet.' : 'Request failed (' + res.status + ')'));
  return d;
}

