// Built-in login-code generator: the same standard 6-digit codes an authenticator app makes,
// but generated inside FYNZA, so nobody needs another app.
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function b32bytes(s) {
  let bits = ''; for (const c of s.toUpperCase().replace(/=+$/, '').replace(/\s/g, '')) { const v = B32.indexOf(c); if (v >= 0) bits += v.toString(2).padStart(5, '0'); }
  const out = new Uint8Array(Math.floor(bits.length / 8)); for (let i = 0; i < out.length; i++) out[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2); return out;
}
export async function totpCode(secret, at = Date.now()) {
  const key = await crypto.subtle.importKey('raw', b32bytes(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const c = Math.floor(at / 30000); const buf = new ArrayBuffer(8); const dv = new DataView(buf); dv.setUint32(0, Math.floor(c / 4294967296)); dv.setUint32(4, c >>> 0);
  const h = new Uint8Array(await crypto.subtle.sign('HMAC', key, buf)); const o = h[19] & 15;
  const n = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 1000000).padStart(6, '0');
}
export const secondsLeft = () => 30 - (Math.floor(Date.now() / 1000) % 30);
const K = 'fynza_2fa_keys';
const all = () => { try { return JSON.parse(localStorage.getItem(K) || '{}'); } catch (e) { return {}; } };
export const getKey = (uid) => all()[uid] || '';
export const saveKey = (uid, secret) => { try { localStorage.setItem(K, JSON.stringify({ ...all(), [uid]: secret })); } catch (e) { /* ignore */ } };
export const dropKey = (uid) => { const a = all(); delete a[uid]; try { localStorage.setItem(K, JSON.stringify(a)); } catch (e) { /* ignore */ } };
export const uidFromToken = (t) => { try { return JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub || ''; } catch (e) { return ''; } };
