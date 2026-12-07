import { useEffect, useState, useSyncExternalStore } from 'react';
import { colorFor, getVideoUrl, setErrorHandler } from './store.js';

// ---------- routing (hash based, works on any static host) ----------
const subscribe = (cb) => { window.addEventListener('hashchange', cb); return () => window.removeEventListener('hashchange', cb); };
export const useHash = () => useSyncExternalStore(subscribe, () => location.hash || '#/');
export const go = (path) => { location.hash = path; };
export const back = (fallback = '#/feed') => { if (history.length > 1) history.back(); else go(fallback); };

// ---------- logo ----------
export const LOGO_PATHS = ["M 38 96 C 42 66 62 44 98 40 L 174 30 C 182 29 187 32 185 39 C 181 53 171 61 155 63 L 106 69 C 82 72 60 80 38 96 Z", "M 118 82 C 126 79.5 136 78.4 146 77 L 170 75 C 177 74.4 179 77 177 81 C 173 93 165 99 151 100 L 128 103 C 116 104.6 111 109 107 119 L 90 152 C 88 154 86 154 82 154.6 L 62 158 C 58 158.6 56 157 57.5 154 L 82 100 C 88 94 102 87 118 82 Z", "M 54 164 L 84 159.4 C 88 158.8 90 160.6 88.5 164 L 80 180 C 78.6 182.4 76.6 183.4 73 184 L 46 188.6 C 41.6 189.2 40 187 41.6 183.8 L 51 166.6 C 51.6 165.4 52.6 164.4 54 164 Z"];
export function LogoMark({ size = 40, flat = false, blue = false }) {
  const id = 'lg' + size + (flat ? 'f' : '') + (blue ? 'b' : '');
  const fill = blue ? `url(#${id}b)` : '#fff';
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="FYNZA logo">
      <defs>
        <linearGradient id={id} x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="#0441CC" /><stop offset=".6" stopColor="#0757F5" /><stop offset="1" stopColor="#2DB2FF" /></linearGradient>
        <linearGradient id={id + 'b'} gradientUnits="userSpaceOnUse" x1="50" y1="30" x2="180" y2="190"><stop offset="0" stopColor="#1AA8FF" /><stop offset=".55" stopColor="#0757F5" /><stop offset="1" stopColor="#0447D6" /></linearGradient>
      </defs>
      {!flat && !blue && <rect width="100" height="100" rx="24" fill={`url(#${id})`} />}
      <g transform={flat || blue ? 'translate(-14 -15.4) scale(.6)' : 'translate(6 4.2) scale(.42)'} fill={fill}>{LOGO_PATHS.map((d) => <path key={d} d={d} />)}</g>
    </svg>
  );
}
export const Wordmark = ({ color = '#0B1F6B', size = 28 }) => (
  <span className="wordmark" style={{ color, fontSize: size }}>Fynza</span>
);

// ---------- avatar ----------
export function Avatar({ user, size = 44, ring, seen, onClick }) {
  const style = { width: size, height: size, fontSize: size * 0.4 };
  const inner = user?.avatar
    ? <img src={user.avatar} alt="" style={style} className="avatar-img" />
    : <span className="avatar-ph" style={{ ...style, background: `linear-gradient(135deg, ${colorFor(user?.id || 'x')}, #0B1F6B)` }}>{(user?.name || '?').trim()[0]?.toUpperCase()}</span>;
  return (
    <span className={'avatar' + (ring ? ' ring' : '') + (ring && seen ? ' seen' : '') + (onClick ? ' clickable' : '')} onClick={onClick} style={{ width: size + (ring ? 8 : 0), height: size + (ring ? 8 : 0) }}>{inner}</span>
  );
}

// ---------- generated picture for demo posts ----------
export function Scene({ kind = 'sunset', height = 220 }) {
  const grads = {
    sunset: 'linear-gradient(180deg,#FFD59A 0%,#FF8F5A 38%,#C2477B 62%,#27307A 100%)',
    mountain: 'linear-gradient(180deg,#8EC5FF 0%,#CFE6FF 55%,#3E7A5A 56%,#1F4B3A 100%)',
  };
  return <div className="scene" style={{ height, background: grads[kind] }} />;
}

// ---------- video from IndexedDB ----------
export function Video({ vkey, url: direct, className, controls = true, ...rest }) {
  const [url, setUrl] = useState(direct || '');
  useEffect(() => { if (direct || !vkey) return undefined; let alive = true, u = ''; getVideoUrl(vkey).then((x) => { u = x; if (alive) setUrl(x); }); return () => { alive = false; if (u) URL.revokeObjectURL(u); }; }, [vkey, direct]);
  if (direct) return <video src={direct} className={className} controls={controls} playsInline preload="metadata" {...rest} />;
  if (!url) return <div className={'video-loading ' + (className || '')}>Loading video…</div>;
  return <video src={url} className={className} controls={controls} playsInline {...rest} />;
}

// ---------- small things ----------
export function Sheet({ title, onClose, children }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head"><b>{title}</b><button className="icon-btn" aria-label="Close" onClick={onClose}>✕</button></div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}

let toastSet = null;
export const toast = (m) => toastSet && toastSet(m);
export function LocalNote({ what, phase }) {
  return <div className="local-note">ℹ️ {what} currently works on this phone only (it will go online in Phase {phase}). It will not be visible on other devices.</div>;
}
export function Toaster() {
  const [m, setM] = useState('');
  useEffect(() => { setErrorHandler((x) => toastSet && toastSet(x)); toastSet = (x) => { setM(x); setTimeout(() => setM(''), 2600); }; return () => { toastSet = null; }; }, []);
  return m ? <div className="toast" role="status">{m}</div> : null;
}

export function Empty({ title, text, children }) {
  return <div className="empty"><b>{title}</b>{text && <p>{text}</p>}{children}</div>;
}
export function Toggle({ on, onChange, label, hint }) {
  return (
    <label className="toggle-row">
      <span><b>{label}</b>{hint && <small>{hint}</small>}</span>
      <input type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} />
      <i className="switch" aria-hidden="true" />
    </label>
  );
}

// FYNZA Verified blue badge (shown only when the database says verified)
export function Badge({ on, size = 16 }) {
  if (!on) return null;
  return (
    <svg className="vbadge" width={size} height={size} viewBox="0 0 24 24" role="img" aria-label="FYNZA Verified" style={{ verticalAlign: '-3px', marginLeft: 4 }}>
      <title>FYNZA Verified</title>
      <path fill="#1F6BFF" d="M12 1.8l2.6 1.9 3.2-.1 1 3 2.6 1.9-1 3 1 3-2.6 1.9-1 3-3.2-.1L12 22.2l-2.6-1.9-3.2.1-1-3-2.6-1.9 1-3-1-3 2.6-1.9 1-3 3.2.1z" />
      <path d="M7.6 12.3l3 3 5.8-6.2" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// ---------- Phone number field: country picked automatically from the phone's language/time zone ----------
const DIAL = 'BD:Bangladesh:880,IN:India:91,PK:Pakistan:92,NP:Nepal:977,LK:Sri Lanka:94,US:United States:1,CA:Canada:1,GB:United Kingdom:44,IE:Ireland:353,AU:Australia:61,NZ:New Zealand:64,DE:Germany:49,FR:France:33,IT:Italy:39,ES:Spain:34,PT:Portugal:351,NL:Netherlands:31,BE:Belgium:32,CH:Switzerland:41,AT:Austria:43,SE:Sweden:46,NO:Norway:47,DK:Denmark:45,FI:Finland:358,PL:Poland:48,RU:Russia:7,UA:Ukraine:380,TR:Turkey:90,SA:Saudi Arabia:966,AE:United Arab Emirates:971,QA:Qatar:974,KW:Kuwait:965,OM:Oman:968,BH:Bahrain:973,JO:Jordan:962,LB:Lebanon:961,IQ:Iraq:964,IR:Iran:98,EG:Egypt:20,MA:Morocco:212,DZ:Algeria:213,TN:Tunisia:216,NG:Nigeria:234,GH:Ghana:233,KE:Kenya:254,TZ:Tanzania:255,UG:Uganda:256,ET:Ethiopia:251,ZA:South Africa:27,CN:China:86,HK:Hong Kong:852,JP:Japan:81,KR:South Korea:82,SG:Singapore:65,MY:Malaysia:60,ID:Indonesia:62,PH:Philippines:63,TH:Thailand:66,VN:Vietnam:84,MM:Myanmar:95,AF:Afghanistan:93,MV:Maldives:960,BR:Brazil:55,MX:Mexico:52,AR:Argentina:54,CO:Colombia:57,CL:Chile:56,PE:Peru:51';
export const DIALS = DIAL.split(',').map((x) => { const [c, n, d] = x.split(':'); return { c, n, d }; });
const TZ = { 'Asia/Dhaka': 'BD', 'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN', 'Asia/Karachi': 'PK', 'Asia/Kathmandu': 'NP', 'Asia/Colombo': 'LK', 'Europe/London': 'GB', 'Asia/Dubai': 'AE', 'Asia/Riyadh': 'SA', 'Asia/Qatar': 'QA', 'Asia/Kuwait': 'KW', 'Asia/Singapore': 'SG', 'Asia/Kuala_Lumpur': 'MY', 'Asia/Jakarta': 'ID', 'Asia/Manila': 'PH', 'Asia/Bangkok': 'TH', 'Asia/Tokyo': 'JP', 'Asia/Seoul': 'KR', 'Asia/Shanghai': 'CN', 'Asia/Istanbul': 'TR', 'Europe/Istanbul': 'TR', 'Africa/Cairo': 'EG', 'Africa/Lagos': 'NG', 'Africa/Nairobi': 'KE', 'Africa/Johannesburg': 'ZA', 'America/New_York': 'US', 'America/Chicago': 'US', 'America/Denver': 'US', 'America/Los_Angeles': 'US', 'America/Toronto': 'CA', 'Australia/Sydney': 'AU', 'Europe/Berlin': 'DE', 'Europe/Paris': 'FR', 'Europe/Rome': 'IT', 'Europe/Madrid': 'ES', 'America/Sao_Paulo': 'BR', 'America/Mexico_City': 'MX' };
export function guessCountry() {
  try {
    const z = TZ[Intl.DateTimeFormat().resolvedOptions().timeZone]; if (z) return z;
    const m = (navigator.language || '').match(/[-_]([A-Za-z]{2})\b/); if (m && DIALS.some((x) => x.c === m[1].toUpperCase())) return m[1].toUpperCase();
  } catch (e) { /* ignore */ }
  return 'BD';
}
// value: full number like +8801712345678 ('' when empty). onChange(newFullNumber)
export function PhoneInput({ id, value, onChange, required }) {
  const [cc, setCc] = useState(() => { const v = (value || '').replace(/\s/g, ''); const hit = v.startsWith('+') && [...DIALS].sort((a, b) => b.d.length - a.d.length).find((x) => v.startsWith('+' + x.d)); return hit ? hit.c : guessCountry(); });
  const dial = (DIALS.find((x) => x.c === cc) || DIALS[0]).d;
  const national = (() => { const v = (value || '').replace(/[^\d+]/g, ''); return v.startsWith('+' + dial) ? v.slice(dial.length + 1) : v.replace(/^\+/, ''); })();
  const emit = (code, nat) => { const d = (DIALS.find((x) => x.c === code) || DIALS[0]).d; const digits = nat.replace(/\D/g, '').replace(/^0+/, ''); onChange(digits ? '+' + d + digits : ''); };
  return (
    <div className="phone-in">
      <select aria-label="Country" className="input" value={cc} onChange={(e) => { setCc(e.target.value); emit(e.target.value, national); }}>
        {DIALS.map((x) => <option key={x.c} value={x.c}>{x.c} +{x.d} · {x.n}</option>)}
      </select>
      <div className="phone-row"><span className="phone-dial">+{dial}</span><input id={id} className="input" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="Phone number" value={national} onChange={(e) => emit(cc, e.target.value)} required={required} /></div>
    </div>
  );
}

// FYNZA's own action icons (original artwork, outline style like the rest of the app)
const ico = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round' };
// Share: a wing-shaped arrow flying out of a small tray
export const ShareWing = ({ size = 26 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...ico}><path d="M3.500 19.500c0-6.500 4-10.500 10.500-10.500V4.500l7 6.600-7 6.600v-4.300c-4.300 0-7.200 1.200-10.500 6.100z" /></svg>
);
// Repost: two curved arrows chasing each other around a dot
export const RepostLoop = ({ size = 26, done = false }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...ico}><path d="M4.500 11.500A7.500 7.500 0 0 1 18 7.200" /><path d="M18.400 3.600v4h-4" /><path d="M19.500 12.500A7.500 7.500 0 0 1 6 16.800" /><path d="M5.600 20.400v-4h4" />{done ? <path d="M9.200 12.200l2.100 2.200 3.600-4.200" strokeWidth="2.200" /> : <circle cx="12" cy="12" r="1.300" fill="currentColor" stroke="none" />}</svg>
);
