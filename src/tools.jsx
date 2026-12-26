import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore, me, mySettings, updateSettings } from './store.js';
import { Empty, go, toast } from './ui.jsx';
import { FEATURES } from './hub.jsx';

const Head = ({ title, back = '#/tools' }) => <div className="page-head"><button className="icon-btn" aria-label="Back" onClick={() => go(back)}>←</button><h1>{title}</h1><div /></div>;
const Note = ({ children }) => <small className="muted pad" style={{ display: 'block' }}>{children}</small>;

// ---------- Calculator (own parser, no eval) ----------
function calc(src) {
  const t = src.replace(/×/g, '*').replace(/÷/g, '/').replace(/\s+/g, '');
  let i = 0;
  const peek = () => t[i];
  const num = () => { const m = /^\d*\.?\d+(e[+-]?\d+)?/i.exec(t.slice(i)); if (!m) throw new Error('bad'); i += m[0].length; return parseFloat(m[0]); };
  const atom = () => { if (peek() === '(') { i++; const v = expr(); if (peek() !== ')') throw new Error('bad'); i++; return v; } if (peek() === '-') { i++; return -pow(); } if (peek() === '+') { i++; return pow(); } return num(); };
  const pct = () => { let v = atom(); while (peek() === '%') { i++; v /= 100; } return v; };
  const pow = () => { const v = pct(); if (peek() === '^') { i++; return Math.pow(v, pow()); } return v; };
  const term = () => { let v = pow(); while (peek() === '*' || peek() === '/') { const o = t[i++]; const r = pow(); v = o === '*' ? v * r : v / r; } return v; };
  const expr = () => { let v = term(); while (peek() === '+' || peek() === '-') { const o = t[i++]; const r = term(); v = o === '+' ? v + r : v - r; } return v; };
  const v = expr(); if (i < t.length) throw new Error('bad'); if (!Number.isFinite(v)) throw new Error('bad'); return v;
}
function Calculator() {
  const [x, setX] = useState(''); const [hist, setHist] = useState([]);
  const keys = ['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '-', '0', '.', '%', '+', '(', ')', '^', 'C'];
  const eq = () => { try { const r = calc(x); const out = String(Math.round(r * 1e10) / 1e10); setHist([x + ' = ' + out, ...hist].slice(0, 8)); setX(out); } catch { toast('Check the calculation'); } };
  return (
    <div className="stack"><Head title="Calculator" />
      <input className="input" style={{ fontSize: 24, textAlign: 'right' }} inputMode="decimal" value={x} onChange={(e) => setX(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && eq()} aria-label="Expression" />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>{keys.map((k) => <button key={k} className={'btn ' + (/[0-9.]/.test(k) ? 'ghost' : 'primary')} style={{ padding: '14px 0', fontSize: 20 }} onClick={() => k === 'C' ? setX('') : setX(x + k)}>{k}</button>)}</div>
      <div className="row gap"><button className="btn ghost grow" onClick={() => setX(x.slice(0, -1))}>⌫ Delete</button><button className="btn primary grow" onClick={eq}>=</button></div>
      {hist.length > 0 && <section className="card pad">{hist.map((h, i) => <div key={i}>{h}</div>)}</section>}
    </div>
  );
}

// ---------- Unit converter ----------
const UNITS = {
  Length: { m: 1, km: 1000, cm: 0.01, mm: 0.001, mile: 1609.344, yard: 0.9144, foot: 0.3048, inch: 0.0254 },
  Weight: { kg: 1, g: 0.001, mg: 1e-6, tonne: 1000, lb: 0.45359237, oz: 0.028349523125 },
  Volume: { L: 1, mL: 0.001, 'm³': 1000, gallon_US: 3.785411784, cup_US: 0.2365882365, tbsp_US: 0.01478676478 },
  Speed: { 'm/s': 1, 'km/h': 1 / 3.6, mph: 0.44704, knot: 0.514444444 },
  Area: { 'm²': 1, 'km²': 1e6, hectare: 1e4, acre: 4046.8564224, 'ft²': 0.09290304 },
  Data: { B: 1, KB: 1024, MB: 1048576, GB: 1073741824, TB: 1099511627776 },
  Temperature: { '°C': 1, '°F': 1, K: 1 },
};
const toC = (v, u) => u === '°F' ? (v - 32) * 5 / 9 : u === 'K' ? v - 273.15 : v;
const fromC = (c, u) => u === '°F' ? c * 9 / 5 + 32 : u === 'K' ? c + 273.15 : c;
function Converter() {
  const [cat, setCat] = useState('Length'); const names = Object.keys(UNITS[cat]); const [a, setA] = useState('m'); const [b, setB] = useState('km'); const [v, setV] = useState('1');
  const pick = (c) => { setCat(c); const n = Object.keys(UNITS[c]); setA(n[0]); setB(n[1]); };
  const n = parseFloat(v); let out = '';
  if (Number.isFinite(n)) { const r = cat === 'Temperature' ? fromC(toC(n, a), b) : n * UNITS[cat][a] / UNITS[cat][b]; out = String(Math.round(r * 1e8) / 1e8); }
  return (
    <div className="stack"><Head title="Unit Converter" />
      <div className="circle-chips">{Object.keys(UNITS).map((c) => <button key={c} className={'chip' + (cat === c ? ' on' : '')} onClick={() => pick(c)}>{c}</button>)}</div>
      <section className="card pad stack"><div className="row gap"><input className="input grow" inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} aria-label="Value" /><select className="input" value={a} onChange={(e) => setA(e.target.value)} aria-label="From unit">{names.map((u) => <option key={u}>{u}</option>)}</select></div>
        <div className="row gap"><button className="btn ghost sm" onClick={() => { setA(b); setB(a); }}>⇅ Swap</button></div>
        <div className="row gap"><div className="input grow" aria-live="polite"><b>{out || '—'}</b></div><select className="input" value={b} onChange={(e) => setB(e.target.value)} aria-label="To unit">{names.map((u) => <option key={u}>{u}</option>)}</select></div></section>
    </div>
  );
}

// ---------- Password tool: generated on this phone, never sent anywhere ----------
const SETS = { lower: 'abcdefghijkmnopqrstuvwxyz', upper: 'ABCDEFGHJKLMNPQRSTUVWXYZ', digits: '23456789', symbols: '!@#$%^&*-_+=?' };
function randInt(max) { const a = new Uint32Array(1); const lim = Math.floor(0x100000000 / max) * max; let x; do { crypto.getRandomValues(a); x = a[0]; } while (x >= lim); return x % max; }
function strength(p) { let pool = 0; if (/[a-z]/.test(p)) pool += 26; if (/[A-Z]/.test(p)) pool += 26; if (/\d/.test(p)) pool += 10; if (/[^A-Za-z0-9]/.test(p)) pool += 20; const bits = p.length * Math.log2(Math.max(pool, 1)); return { bits: Math.round(bits), label: bits < 40 ? 'Weak' : bits < 60 ? 'Fair' : bits < 80 ? 'Good' : 'Strong' }; }
function PasswordTool() {
  const [len, setLen] = useState(16); const [opt, setOpt] = useState({ lower: true, upper: true, digits: true, symbols: true }); const [pw, setPw] = useState(''); const [chk, setChk] = useState('');
  const gen = () => { const keys = Object.keys(opt).filter((k) => opt[k]); if (!keys.length) return toast('Choose at least one type'); const all = keys.map((k) => SETS[k]).join(''); const out = keys.map((k) => SETS[k][randInt(SETS[k].length)]); while (out.length < len) out.push(all[randInt(all.length)]); for (let i = out.length - 1; i > 0; i--) { const j = randInt(i + 1); [out[i], out[j]] = [out[j], out[i]]; } setPw(out.join('')); };
  const st = strength(pw); const c = strength(chk);
  return (
    <div className="stack"><Head title="Password Tool" /><Note>Passwords are made on your phone and are never sent or saved by FYNZA. The checker is only a rough guide: length and variety help, but never reuse a password.</Note>
      <section className="card pad stack"><div className="input" style={{ fontFamily: 'monospace', wordBreak: 'break-all', minHeight: 44 }}>{pw || 'Tap Generate'}</div>{pw && <small>{st.label} · about {st.bits} bits</small>}
        <label className="row gap"><small>Length {len}</small><input type="range" min="8" max="40" value={len} onChange={(e) => setLen(Number(e.target.value))} aria-label="Length" /></label>
        <div className="circle-chips">{Object.keys(opt).map((k) => <button key={k} className={'chip' + (opt[k] ? ' on' : '')} onClick={() => setOpt({ ...opt, [k]: !opt[k] })}>{k}</button>)}</div>
        <div className="row gap"><button className="btn primary grow" onClick={gen}>Generate</button><button className="btn ghost grow" disabled={!pw} onClick={() => { navigator.clipboard?.writeText(pw); toast('Copied'); }}>Copy</button></div></section>
      <section className="card pad stack"><h4 className="hub-h">Check a password</h4><input className="input" type="text" autoComplete="off" placeholder="Type a password to check" value={chk} onChange={(e) => setChk(e.target.value)} aria-label="Password to check" />{chk && <b>{c.label} · about {c.bits} bits</b>}</section>
    </div>
  );
}

// ---------- World clock ----------
const ZONES = ['Asia/Dhaka', 'Asia/Kolkata', 'Asia/Karachi', 'Asia/Dubai', 'Asia/Riyadh', 'Asia/Singapore', 'Asia/Tokyo', 'Asia/Shanghai', 'Australia/Sydney', 'Pacific/Auckland', 'Europe/London', 'Europe/Paris', 'Europe/Istanbul', 'Europe/Moscow', 'Africa/Cairo', 'Africa/Lagos', 'Africa/Johannesburg', 'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'America/Sao_Paulo', 'America/Mexico_City', 'Pacific/Honolulu'];
function WorldClock() {
  const [now, setNow] = useState(Date.now()); const [mine, setMine] = useState(() => { try { return JSON.parse(localStorage.getItem('fz_clocks') || 'null') || ['Asia/Dhaka', 'Europe/London', 'America/New_York']; } catch { return ['Asia/Dhaka', 'Europe/London', 'America/New_York']; } });
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const save = (v) => { setMine(v); try { localStorage.setItem('fz_clocks', JSON.stringify(v)); } catch { /* blocked */ } };
  const fmt = (z, o) => { try { return new Intl.DateTimeFormat(undefined, { timeZone: z, ...o }).format(now); } catch { return '—'; } };
  return (
    <div className="stack"><Head title="World Clock" /><Note>Times come from your phone’s clock and the time-zone rules built into it.</Note>
      {mine.map((z) => <div key={z} className="card pad row gap"><div className="grow"><b>{z.split('/').pop().replace(/_/g, ' ')}</b><small className="muted" style={{ display: 'block' }}>{fmt(z, { weekday: 'short', day: 'numeric', month: 'short' })} · {fmt(z, { timeZoneName: 'short' }).split(' ').pop()}</small></div><b style={{ fontSize: 22 }}>{fmt(z, { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</b><button className="icon-btn" aria-label="Remove" onClick={() => save(mine.filter((x) => x !== z))}>×</button></div>)}
      <select className="input" value="" onChange={(e) => e.target.value && !mine.includes(e.target.value) && save([...mine, e.target.value])} aria-label="Add a city"><option value="">+ Add a city…</option>{ZONES.filter((z) => !mine.includes(z)).map((z) => <option key={z} value={z}>{z.split('/').pop().replace(/_/g, ' ')}</option>)}</select>
    </div>
  );
}

// ---------- QR scanner (uses the camera and the phone's built-in detector, if it has one) ----------
function QrScanner() {
  const vid = useRef(null); const stream = useRef(null); const [res, setRes] = useState(''); const [msg, setMsg] = useState(''); const [on, setOn] = useState(false);
  const supported = typeof window !== 'undefined' && 'BarcodeDetector' in window;
  const stop = () => { stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null; setOn(false); };
  useEffect(() => stop, []);
  const start = async () => {
    setMsg(''); setRes('');
    try {
      const det = new window.BarcodeDetector({ formats: ['qr_code'] });
      stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); vid.current.srcObject = stream.current; await vid.current.play(); setOn(true);
      const loop = async () => { if (!stream.current) return; try { const r = await det.detect(vid.current); if (r[0]) { setRes(r[0].rawValue); stop(); return; } } catch { /* try next frame */ } setTimeout(loop, 250); };
      loop();
    } catch (e) { stop(); setMsg('Could not open the camera. Allow the camera for FYNZA and try again.'); }
  };
  const isUrl = /^https?:\/\//i.test(res);
  return (
    <div className="stack"><Head title="QR Scanner" />
      {!supported ? <Empty title="Not supported on this phone" text="This phone’s browser engine has no QR reader, so FYNZA cannot scan here. Use your phone’s camera app." /> : <>
        <Note>The camera is used only while scanning. Nothing is uploaded; the picture never leaves your phone.</Note>
        <video ref={vid} playsInline muted style={{ width: '100%', borderRadius: 12, background: '#000', display: on ? 'block' : 'none' }} />
        {!on && <button className="btn primary" onClick={start}>Start scanning</button>}{on && <button className="btn ghost" onClick={stop}>Stop</button>}
        {msg && <small className="muted pad" role="alert">{msg}</small>}
        {res && <section className="card pad stack"><b>Scanned text</b><p style={{ wordBreak: 'break-all' }}>{res}</p>{isUrl && <small className="muted">This is a link. Only open links you trust.</small>}<div className="row gap"><button className="btn ghost sm" onClick={() => { navigator.clipboard?.writeText(res); toast('Copied'); }}>Copy</button>{isUrl && <a className="btn primary sm" href={res} target="_blank" rel="noopener noreferrer nofollow">Open link ↗</a>}</div></section>}</>}
    </div>
  );
}

// ---------- Digital notes (saved with account settings, private) ----------
function Notes() {
  const s = useStore(); const L = mySettings(s).life || {}; const notes = L.notes || []; const [id, setId] = useState(''); const [q, setQ] = useState('');
  const set = (n) => updateSettings({ life: { ...L, notes: n } });
  const cur = notes.find((n) => n.id === id);
  if (cur) return <div className="stack"><Head title="Note" back="#/tools/notes" /><input className="input" value={cur.t} maxLength={80} onChange={(e) => set(notes.map((n) => n.id === id ? { ...n, t: e.target.value, at: Date.now() } : n))} aria-label="Title" /><textarea className="input" rows={14} maxLength={8000} value={cur.b} onChange={(e) => set(notes.map((n) => n.id === id ? { ...n, b: e.target.value, at: Date.now() } : n))} aria-label="Note text" /><div className="row gap"><button className="btn ghost grow" onClick={() => setId('')}>Done</button><button className="btn ghost grow" onClick={() => { if (window.confirm('Delete this note?')) { set(notes.filter((n) => n.id !== id)); setId(''); } }}>Delete</button></div></div>;
  const list = notes.filter((n) => !q.trim() || (n.t + ' ' + n.b).toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => b.at - a.at);
  return (
    <div className="stack"><Head title="Digital Notes" /><Note>Private notes saved with your account.</Note>
      <div className="row gap"><input className="input grow" placeholder="Search notes" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search notes" /><button className="btn primary" onClick={() => { const n = { id: Math.random().toString(36).slice(2, 10), t: 'New note', b: '', at: Date.now() }; set([n, ...notes].slice(0, 200)); setId(n.id); }}>+ New</button></div>
      {list.length === 0 ? <Empty title="No notes" text="Tap + New to write one." /> : list.map((n) => <button key={n.id} className="card pad set-row" style={{ textAlign: 'left', width: '100%' }} onClick={() => setId(n.id)}><span className="set-tx"><b>{n.t || 'Untitled'}</b><small>{(n.b || '').slice(0, 70)} · {new Date(n.at).toLocaleDateString()}</small></span><span className="hub-cat-go">›</span></button>)}
    </div>
  );
}

// ---------- Calendar: a month view that shows what you planned ----------
function Calendar() {
  const s = useStore(); const plan = (mySettings(s).life || {}).plan || [];
  const [m, setM] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const first = m.getDay(); const days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
  const key = (d) => m.getFullYear() + '-' + String(m.getMonth() + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
  const todayK = (() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); })();
  const cells = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  return (
    <div className="stack"><Head title="Calendar" />
      <div className="row gap"><button className="btn ghost sm" onClick={() => setM(new Date(m.getFullYear(), m.getMonth() - 1, 1))}>‹</button><b className="grow" style={{ textAlign: 'center' }}>{m.toLocaleString(undefined, { month: 'long', year: 'numeric' })}</b><button className="btn ghost sm" onClick={() => setM(new Date(m.getFullYear(), m.getMonth() + 1, 1))}>›</button></div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, textAlign: 'center' }}>{['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <small key={i} className="muted">{d}</small>)}{cells.map((d, i) => d === null ? <span key={i} /> : <button key={i} className="card" style={{ padding: '10px 0', border: key(d) === todayK ? '2px solid #0757F5' : undefined }} onClick={() => go('#/life/planner')} aria-label={key(d)}>{d}{plan.some((p) => p.date === key(d)) && <span style={{ display: 'block', fontSize: 9, color: '#0757F5' }}>●</span>}</button>)}</div>
      <Note>Dots show days with planner tasks. Tap a day to open the Daily Planner. Events from Groups are in Events.</Note>
      <div className="row gap"><button className="btn ghost grow" onClick={() => go('#/life/planner')}>Daily Planner</button><button className="btn ghost grow" onClick={() => go('#/events')}>Events</button></div>
    </div>
  );
}

const TOOLS = [
  ['calc', 'Calculator', '🧮'], ['convert', 'Unit Converter', '📏'], ['password', 'Password Tool', '🔑'], ['clock', 'World Clock', '🕒'], ['qr', 'QR Scanner', '📷'], ['notes', 'Digital Notes', '📝'], ['calendar', 'Calendar', '📅'],
  ['#/life/art', 'Whiteboard (drawing)', '🖌️'], ['#/study', 'Focus Timer', '⏱️'], ['#/world/weather', 'Weather', '⛅'],
];
export function Tools({ arg }) {
  if (arg === 'calc') return <Calculator />; if (arg === 'convert') return <Converter />; if (arg === 'password') return <PasswordTool />; if (arg === 'clock') return <WorldClock />;
  if (arg === 'qr') return <QrScanner />; if (arg === 'notes') return <Notes />; if (arg === 'calendar') return <Calendar />;
  return (
    <div className="stack"><div className="page-head"><button className="icon-btn" aria-label="Back" onClick={() => window.history.back()}>←</button><h1>Smart Tools</h1><div /></div>
      <Note>Small tools that work on your phone. Not built yet: File Organizer.</Note>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>{TOOLS.map(([to, n, em]) => <button key={to} className="card pad" style={{ textAlign: 'left' }} onClick={() => go(to.startsWith('#') ? to : '#/tools/' + to)}><div style={{ fontSize: 26 }}>{em}</div><b>{n}</b></button>)}</div>
    </div>
  );
}

// ---------- Feature Universe: the honest registry ----------
// Status words: Available = you can open it and use it now. In development = partly built. Planned = not built. Unavailable = cannot work without a service FYNZA does not have.
const GUIDES = {
  helpnet: { why: 'Get help from other people and share what you know.', steps: ['Open Community help.', 'Tap + New, write your question and tap Ask for help.', 'Open your question to read answers.', 'Tap Accept this answer on the best one. The question becomes Solved.'], err: 'If the page says Online account needed, log in with an online account.' },
  decisions: { why: 'Let a group choose fairly and keep a record.', steps: ['Open Community decisions and tap + New.', 'Write the decision and add 2 to 6 options.', 'People tap an option to vote.', 'When ready, tap Close vote and record result. Optionally type who is responsible.'], err: 'You cannot close a vote that has zero votes.' },
  cprojects: { why: 'Work on something together and show progress.', steps: ['Open Community projects and tap + New.', 'Others open it and tap Join.', 'Members tap Post update to share progress.', 'The owner taps Mark done.'], err: 'Only joined members can post updates.' },
  portfolio: { why: 'Keep your best work in one place.', steps: ['Open Digital portfolio, tap + New.', 'Add a title, a short note and a link.', 'Tick Private if only you should see it.'], err: 'Links must start with https://.' },
  world: { why: 'Explore countries and plan trips with real sources.', steps: ['Open World Tour.', 'Tap World Explorer and pick a country, or City Explorer and search a city.', 'Use Save to keep places.', 'Open Travel Planner to make a trip with plans, budget and a documents checklist.'], err: 'If data does not load, check your internet; the source name is shown on every page.' },
  knowledge: { why: 'One home for learning tools.', steps: ['Open Knowledge hub.', 'Pick a tool, for example Learning paths or Research center.'], err: 'Items marked Planned are not built yet.' },
  paths: { why: 'Turn “I want to learn X” into steps.', steps: ['Open Learning paths.', 'Type a topic and choose a level.', 'Tap Create my path.', 'Tick each step as you finish it.'], err: 'If it says AI is not available, wait a minute or try tomorrow (daily limit).' },
  research: { why: 'Find real scientific papers.', steps: ['Open Research center.', 'Type a topic and tap Search.', 'Tap Open DOI to read the paper.'], err: 'FYNZA does not summarise papers. Check the source yourself.' },
  life: { why: 'Everyday planning tools in one place.', steps: ['Open My life tools.', 'Choose Journal, Planner, Goals & habits, Recipes and more.'], err: 'Your data saves with your account settings.' },
  courses: { why: 'Teach what you know or learn from other members.', steps: ['Open Community courses.', 'Tap a course and tap Enrol.', 'Open a lesson, read it and tick Mark as done.', 'To teach: tap + New, then add lessons.'], err: 'Courses are made by members and are not checked by FYNZA.' },
  bookclub: { why: 'Read one book together and talk about it.', steps: ['Open Book club.', 'Tap a club and tap Join the club.', 'Post in the plan and talk sections.', 'To host: tap + New and write the book title.'], err: 'Only members can write in the talk.' },
  boards: { why: 'Plan work with cards in columns.', steps: ['Open Collaboration boards and tap + New.', 'Choose 2 to 5 columns.', 'Add cards and move them with the arrow buttons.', 'Others tap Join this board to help.'], err: 'Private boards are only for you.' },
  experts: { why: 'Find people who say they are good at something.', steps: ['Open Expert directory.', 'Search by name or field.', 'Open a listing to endorse or message the person.', 'To list yourself tap + New.'], err: 'Self-declared: FYNZA has not checked qualifications.' },
  rooms: { why: 'Study with others and keep each other focused.', steps: ['Open Study rooms.', 'Create a room or join with a 6-letter code.', 'Tap Focus 25, 45 or 60 to start a timer others can see.'], err: 'Private rooms need the code.' },
};
const ROADMAP = [
  ['In development', 'Language translation of every screen', 'Menu, Settings titles and Feature Hub are translated; most other screens are English only.'],
  ['Planned', 'Verified experts and course certificates', 'Not built. The Expert Directory and Courses are made by members and are NOT checked by FYNZA.'],
  ['Planned', 'File Organizer', 'Not built.'], ['Planned', 'Mini Apps Platform / Plugin Kit / Developer Sandbox', 'Not built.'], ['Planned', 'AI Model Comparison and AI Agents', 'Not built.'],
  ['Planned', 'Digital Twin and Simulation Lab', 'Not built.'], ['Planned', 'Natural-language feature search with AI', 'Feature search by words exists; AI search does not.'],
  ['Unavailable', 'Video meetings and video calls for groups', 'Needs a real video service that FYNZA has not connected.'], ['Unavailable', 'Group voice rooms and live audio', 'Needs a real audio service that FYNZA has not connected.'],
  ['Unavailable', 'End-to-end encryption', 'Not implemented, so FYNZA does not claim it. Data is protected in transit and by access rules.'], ['Unavailable', 'Push notifications when the app is closed', 'Needs Firebase setup by the owner.'],
  ['Unavailable', '360° virtual street tours', 'Needs a licensed imagery service. World Tour uses photos instead.'], ['Unavailable', 'Live flight, train and ticket data, visa rules', 'FYNZA will not guess these. Check official sources.'],
];
export function Universe() {
  const s = useStore(); const user = me(s);
  const [f, setF] = useState('All'); const [q, setQ] = useState(''); const [open, setOpen] = useState('');
  const items = useMemo(() => [
    ...FEATURES.filter((x) => !x.staff).map((x) => ({ id: x.id, name: x.name, status: 'Available', about: x.about, to: x.to, cloud: x.cloud })),
    { id: 'tools', name: 'Smart tools', status: 'Available', about: 'Calculator, unit converter, password tool, world clock, QR scanner, notes, calendar.', to: '#/tools' },
    { id: 'frequests', name: 'Feature requests', status: 'Available', about: 'Suggest features and tap “I want this too”.', to: '#/community/request', cloud: true },
    ...ROADMAP.map(([status, name, about], i) => ({ id: 'r' + i, name, status, about })),
  ], []);
  const shown = items.filter((x) => (f === 'All' || x.status === f) && (!q.trim() || (x.name + ' ' + x.about).toLowerCase().includes(q.trim().toLowerCase())));
  const counts = ['Available', 'In development', 'Planned', 'Unavailable'].map((k) => [k, items.filter((x) => x.status === k).length]);
  return (
    <div className="stack"><div className="page-head"><button className="icon-btn" aria-label="Back" onClick={() => window.history.back()}>←</button><h1>Feature Universe</h1><div /></div>
      <Note>Every feature and its real status. Available = you can use it now. Planned and Unavailable items are listed so nothing is hidden.</Note>
      <input className="input" placeholder="Search features" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search features" />
      <div className="circle-chips">{[['All', items.length], ...counts].map(([k, n]) => <button key={k} className={'chip' + (f === k ? ' on' : '')} onClick={() => setF(k)}>{k} {n}</button>)}</div>
      {shown.length === 0 ? <Empty title="Nothing matches" text="Try another word." /> : shown.map((x) => { const g = GUIDES[x.id]; const ok = x.status === 'Available'; return (
        <section key={x.id} className="card pad stack"><button className="set-row" style={{ textAlign: 'left' }} onClick={() => setOpen(open === x.id ? '' : x.id)}><span className="set-tx"><b>{x.name}</b><small>{x.about}</small></span><small className="muted">{x.status}</small></button>
          {open === x.id && <div className="stack">
            {g ? <><div><b>Why it exists:</b> {g.why}</div><div><b>How to use it:</b><ol>{g.steps.map((t, i) => <li key={i}>{t}</li>)}</ol></div><div><b>Common problem:</b> {g.err}</div></> : ok ? <small className="muted">A step-by-step guide for this feature has not been written yet. Open it and use the + or New buttons on the page.</small> : null}
            {x.cloud && !user?.cloud && <small className="muted">Needs an online account.</small>}
            {ok && x.to && <button className="btn primary sm" onClick={() => go(x.to)}>Open</button>}</div>}
        </section>); })}
      <button className="btn ghost" onClick={() => go('#/community/request')}>Suggest a feature</button>
    </div>
  );
}
