import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { colorFor, getVideoUrl, setErrorHandler } from './store.js';

// ---------- routing (hash based, works on any static host) ----------
const subscribe = (cb) => { window.addEventListener('hashchange', cb); return () => window.removeEventListener('hashchange', cb); };
export const useHash = () => useSyncExternalStore(subscribe, () => location.hash || '#/');
export const go = (path) => { location.hash = path; };
export const back = (fallback = '#/feed') => { if (history.length > 1) history.back(); else go(fallback); };

// ---------- logo ----------
export function LogoMark({ size = 40, color = false }) {
  const n = color ? 'logo-f-color' : 'logo-f';
  return <img className="logo-img" src={`/${n}${size > 64 ? '' : '-sm'}.png`} width={size} height={size} alt="FYNZA logo" draggable="false" />;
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
const RESUME = 'fz_resume';
const readResume = () => { try { return JSON.parse(localStorage.getItem(RESUME) || '{}'); } catch (e) { return {}; } };
const writeResume = (k, t) => { try { const m = readResume(); if (t) m[k] = Math.floor(t); else delete m[k]; const keys = Object.keys(m); if (keys.length > 60) delete m[keys[0]]; localStorage.setItem(RESUME, JSON.stringify(m)); } catch (e) { /* ignore */ } };
function PlayerVideo({ src, className, controls, resumeKey, ...rest }) {
  const ref = useRef(null);
  const [rate, setRate] = useState(1);
  const pip = typeof document !== 'undefined' && document.pictureInPictureEnabled;
  const last = useRef(0);
  const onMeta = (e) => { const v = e.currentTarget; const t = readResume()[resumeKey]; if (t && t > 3 && v.duration && t < v.duration - 5) v.currentTime = t; };
  const onTime = (e) => { const v = e.currentTarget; if (Date.now() - last.current > 4000) { last.current = Date.now(); writeResume(resumeKey, v.currentTime); } };
  const onEnd = () => writeResume(resumeKey, 0);
  const cycle = () => { const r = [1, 1.25, 1.5, 2, 0.5]; const n = r[(r.indexOf(rate) + 1) % r.length]; setRate(n); if (ref.current) ref.current.playbackRate = n; };
  const doPip = () => { const v = ref.current; if (!v) return; (document.pictureInPictureElement ? document.exitPictureInPicture() : v.requestPictureInPicture()).catch(() => toast('Picture-in-picture is not available for this video.')); };
  return (
    <div className="vwrap">
      <video ref={ref} src={src} className={className} controls={controls} playsInline onLoadedMetadata={onMeta} onTimeUpdate={onTime} onEnded={onEnd} {...rest} />
      {controls && <div className="vbar"><button className="chip" aria-label={'Playback speed ' + rate + 'x, tap to change'} onClick={cycle}>{rate}x</button>{pip && <button className="chip" aria-label="Picture in picture" onClick={doPip}>PiP</button>}</div>}
    </div>
  );
}
export function Video({ vkey, url: direct, className, controls = true, ...rest }) {
  const [url, setUrl] = useState(direct || '');
  useEffect(() => { if (direct || !vkey) return undefined; let alive = true, u = ''; getVideoUrl(vkey).then((x) => { u = x; if (alive) setUrl(x); }); return () => { alive = false; if (u) URL.revokeObjectURL(u); }; }, [vkey]); // eslint-disable-line
  let saver = false; try { saver = localStorage.getItem('fz_datasaver') === '1'; } catch (e) { /* ignore */ }
  const key = vkey || (direct || '').split('?')[0];
  if (direct) return <PlayerVideo src={direct} className={className} controls={controls} resumeKey={key} preload={saver ? 'none' : 'metadata'} {...rest} />;
  if (!url) return <div className={'video-loading ' + (className || '')}>Loading video…</div>;
  return <PlayerVideo src={url} className={className} controls={controls} resumeKey={key} {...rest} />;
}

// ---------- small things ----------

/** Phone Back button closes the open sheet/viewer instead of leaving the app. */
const overlayStack = [];
export const closeTopOverlay = () => { if (!overlayStack.length) return false; try { history.back(); } catch (e) { return false; } return true; };
export function useBackClose(onClose, enabled = true) {
  const cb = useRef(onClose); cb.current = onClose;
  useEffect(() => {
    if (!enabled) return undefined;
    const id = Math.random().toString(36).slice(2); const h0 = location.hash;
    try { history.pushState({ fzOverlay: id }, '', location.href); } catch (e) { return undefined; }
    let popped = false; overlayStack.push(id);
    const onPop = () => { if (popped || overlayStack[overlayStack.length - 1] !== id) return; popped = true; overlayStack.pop(); cb.current && cb.current(); };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      const ix = overlayStack.lastIndexOf(id); if (ix >= 0) overlayStack.splice(ix, 1);
      // closed with the X button: remove the extra history entry, but only if nothing else was opened meanwhile
      if (!popped && history.state && history.state.fzOverlay === id && location.hash === h0) { try { history.back(); } catch (e) { /* ignore */ } }
    };
  }, [enabled]);
}

export function Sheet({ title, onClose, children }) {
  useBackClose(onClose);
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
    <svg className="vbadge" width={size} height={size} viewBox="0 0 24 24" role="img" aria-label="FYNZA Verified" style={{ verticalAlign: '-3px', marginLeft: 4, filter: 'drop-shadow(0 1px 2px rgba(7,87,245,.45))' }}>
      <title>FYNZA Verified</title>
      <defs>
        <linearGradient id="vbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#38C0FF" /><stop offset=".55" stopColor="#0A66FF" /><stop offset="1" stopColor="#0645D1" /></linearGradient>
        <linearGradient id="vbs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".55" /><stop offset=".5" stopColor="#fff" stopOpacity="0" /></linearGradient>
      </defs>
      <path fill="url(#vbg)" d="M12.00 3.00 Q15.21 0.02 16.50 4.21 Q20.77 3.23 19.79 7.50 Q23.98 8.79 21.00 12.00 Q23.98 15.21 19.79 16.50 Q20.77 20.77 16.50 19.79 Q15.21 23.98 12.00 21.00 Q8.79 23.98 7.50 19.79 Q3.23 20.77 4.21 16.50 Q0.02 15.21 3.00 12.00 Q0.02 8.79 4.21 7.50 Q3.23 3.23 7.50 4.21 Q8.79 0.02 12.00 3.00 Z" />
      <path fill="url(#vbs)" d="M12.00 3.00 Q15.21 0.02 16.50 4.21 Q20.77 3.23 19.79 7.50 Q23.98 8.79 21.00 12.00 Q23.98 15.21 19.79 16.50 Q20.77 20.77 16.50 19.79 Q15.21 23.98 12.00 21.00 Q8.79 23.98 7.50 19.79 Q3.23 20.77 4.21 16.50 Q0.02 15.21 3.00 12.00 Q0.02 8.79 4.21 7.50 Q3.23 3.23 7.50 4.21 Q8.79 0.02 12.00 3.00 Z" />
      <path d="M7.2 12.4l3.2 3.2 6.4-6.9" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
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
