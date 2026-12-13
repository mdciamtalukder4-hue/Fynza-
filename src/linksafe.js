// Link safety. This is a set of simple warning signs, not a guarantee: a link that passes can still be harmful.
const SHORT = new Set(['bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'is.gd', 'buff.ly', 'cutt.ly', 'rebrand.ly', 'shorturl.at', 'tiny.cc', 'rb.gy']);
const RISKY_TLD = /\.(zip|mov|top|xyz|click|country|gq|tk|ml|cf|ga|work|support|rest|cam|icu|buzz|monster)$/i;
const BRANDS = ['paypal', 'bkash', 'nagad', 'rocket', 'facebook', 'instagram', 'google', 'apple', 'microsoft', 'amazon', 'netflix', 'binance', 'whatsapp', 'telegram', 'fynza'];
const OFFICIAL = /(^|\.)(paypal\.com|bkash\.com|nagad\.com\.bd|facebook\.com|instagram\.com|google\.com|apple\.com|microsoft\.com|amazon\.com|netflix\.com|binance\.com|whatsapp\.com|telegram\.org|fynza-os\.vercel\.app|fynza-website\.vercel\.app)$/i;
export const URL_RE = /\bhttps?:\/\/[^\s<>"']+|\bwww\.[^\s<>"']+/gi;

/** Returns { ok, reasons[] } for one link. */
export function assessUrl(raw) {
  const reasons = [];
  let u;
  try { u = new URL(/^https?:\/\//i.test(raw) ? raw : 'https://' + raw); } catch (e) { return { ok: false, reasons: ['This is not a valid web address.'], url: raw }; }
  const h = u.hostname.toLowerCase();
  if (!/^https?:$/.test(u.protocol)) reasons.push('It does not use a normal web address.');
  if (u.protocol === 'http:') reasons.push('It is not encrypted (http, not https).');
  if (u.username || u.password) reasons.push('It hides the real site behind a name and @ sign.');
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(h) || /^\[/.test(u.host)) reasons.push('It uses a number address instead of a site name.');
  if (h.split('.').some((p) => p.startsWith('xn--'))) reasons.push('The name uses look-alike characters.');
  if (SHORT.has(h)) reasons.push('It is a shortened link, so the real site is hidden.');
  if (RISKY_TLD.test(h)) reasons.push('The ending of the site name (' + h.split('.').pop() + ') is often used for scams.');
  if (h.split('.').length > 4) reasons.push('The site name has many parts, a common trick to look official.');
  const brand = BRANDS.find((b) => h.includes(b));
  if (brand && !OFFICIAL.test(h)) reasons.push('The name contains "' + brand + '" but it is not the official site.');
  if (/(login|verify|secure|account|update|wallet|password|otp)/i.test(h) && h.split('-').length > 2) reasons.push('The name looks like a fake sign-in page.');
  return { ok: reasons.length === 0, reasons, url: u.href, host: h };
}

/** Links found in a piece of text, with the ones that show warning signs. */
export function riskyLinks(text) {
  const found = String(text || '').match(URL_RE) || [];
  return found.map((x) => assessUrl(x.replace(/[).,!?]+$/, ''))).filter((a) => !a.ok);
}

/** Ask before sending text that contains a suspicious link. Returns true when it is fine to continue. */
export function confirmSendLinks(text) {
  const r = riskyLinks(text);
  if (!r.length) return true;
  return window.confirm('This link looks risky:\n' + r[0].host + '\n\n• ' + r[0].reasons.slice(0, 3).join('\n• ') + '\n\nOther people could be harmed. Send anyway?');
}

/** Open an outside link after telling the person they are leaving FYNZA (and warning if it looks risky). */
export function openExternal(url) {
  const a = assessUrl(url);
  const msg = a.ok ? 'You are leaving FYNZA and opening:\n' + a.host + '\n\nOnly continue if you trust this site.' : 'Warning: this link looks risky.\n' + (a.host || url) + '\n\n• ' + a.reasons.slice(0, 3).join('\n• ') + '\n\nOpen it anyway?';
  if (a.url && window.confirm(msg)) window.open(a.url, '_blank', 'noopener,noreferrer');
}
