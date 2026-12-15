import { useEffect, useRef, useState } from 'react';
import { useStore, me, mySettings, updateSettings, createGroupOnline } from './store.js';
import { Empty, go, toast } from './ui.jsx';
import { callFunction } from './supabase.js';

// =====================================================================
// Personal, family, business and creator tools. Everything here is private to you
// and saved with your account settings (it is not shared unless a screen says so).
// =====================================================================
const Head = ({ title, back = '#/life' }) => <div className="page-head"><button className="icon-btn" aria-label="Back" onClick={() => go(back)}>←</button><h1>{title}</h1><div /></div>;
const uid = () => Math.random().toString(36).slice(2, 10);
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const useLife = () => { const s = useStore(); const L = mySettings(s).life || {}; return { L, set: (patch) => updateSettings({ life: { ...L, ...patch } }) }; };
const Bar = ({ pct }) => <span style={{ display: 'block', height: 6, borderRadius: 3, background: 'rgba(37,99,235,.15)' }}><span style={{ display: 'block', height: 6, borderRadius: 3, width: Math.min(100, pct) + '%', background: '#2563EB' }} /></span>;
const Note = ({ children }) => <small className="muted pad" style={{ display: 'block' }}>{children}</small>;

// ---------- Journal ----------
function Journal() {
  const { L, set } = useLife(); const list = L.journal || [];
  const [text, setText] = useState(''); const [mood, setMood] = useState('🙂'); const [date, setDate] = useState(today());
  return (
    <div className="stack"><Head title="Personal Journal" /><Note>Private. Only you can read it.</Note>
      <form className="card pad stack" onSubmit={(e) => { e.preventDefault(); set({ journal: [{ id: uid(), date, mood, text: text.trim() }, ...list].slice(0, 400) }); setText(''); toast('Saved'); }}>
        <div className="row gap"><input className="input grow" type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Date" /><div className="row gap">{['😀', '🙂', '😐', '😔', '😡'].map((m) => <button type="button" key={m} className={'chip' + (mood === m ? ' on' : '')} onClick={() => setMood(m)} aria-label={'Mood ' + m}>{m}</button>)}</div></div>
        <textarea className="input" rows={4} maxLength={3000} placeholder="How was your day?" value={text} onChange={(e) => setText(e.target.value)} aria-label="Journal entry" /><button className="btn primary" disabled={text.trim().length < 2}>Save entry</button></form>
      {list.length === 0 ? <Empty title="No entries" text="Write your first entry." /> : list.map((j) => <section key={j.id} className="card pad stack"><b>{j.mood} {j.date}</b><p style={{ whiteSpace: 'pre-wrap' }}>{j.text}</p><button className="btn ghost sm" onClick={() => { if (window.confirm('Delete this entry?')) set({ journal: list.filter((x) => x.id !== j.id) }); }}>Delete</button></section>)}
    </div>
  );
}

// ---------- Daily planner ----------
function Planner() {
  const { L, set } = useLife(); const items = L.plan || [];
  const [d, setD] = useState(today()); const [t, setT] = useState(''); const [time, setTime] = useState('');
  const day = items.filter((x) => x.date === d).sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
  return (
    <div className="stack"><Head title="Daily Planner" />
      <input className="input" type="date" value={d} onChange={(e) => setD(e.target.value)} aria-label="Day" />
      <form className="card pad stack" onSubmit={(e) => { e.preventDefault(); set({ plan: [...items, { id: uid(), date: d, time, text: t.trim(), done: false }] }); setT(''); }}><div className="row gap"><input className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-label="Time" /><input className="input grow" placeholder="What to do?" maxLength={120} value={t} onChange={(e) => setT(e.target.value)} aria-label="Task" /></div><button className="btn primary" disabled={t.trim().length < 1}>Add</button></form>
      {day.length === 0 ? <Empty title="Nothing planned" text="Add your first task for this day." /> : <section className="card pad stack">{day.map((x) => <div key={x.id} className="row gap"><input type="checkbox" checked={x.done} onChange={() => set({ plan: items.map((y) => y.id === x.id ? { ...y, done: !y.done } : y) })} aria-label="Done" /><span className="grow" style={{ textDecoration: x.done ? 'line-through' : 'none' }}>{x.time ? x.time + ' · ' : ''}{x.text}</span><button className="icon-btn" aria-label="Remove" onClick={() => set({ plan: items.filter((y) => y.id !== x.id) })}>×</button></div>)}<small className="muted">{day.filter((x) => x.done).length} of {day.length} done</small></section>}
    </div>
  );
}

// ---------- Goals and habits ----------
function Goals() {
  const { L, set } = useLife(); const goals = L.goals || []; const habits = L.habits || [];
  const [g, setG] = useState(''); const [h, setH] = useState(''); const td = today();
  const streak = (days) => { let n = 0; const d = new Date(); if (!days.includes(td)) d.setDate(d.getDate() - 1); for (;;) { const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); if (days.includes(k)) { n++; d.setDate(d.getDate() - 1); } else break; } return n; };
  return (
    <div className="stack"><Head title="Goals & Habits" />
      <section className="card pad stack"><h4 className="hub-h">Habits</h4>
        {habits.length === 0 && <small className="muted">No habits yet. Add one, for example “Drink water”.</small>}
        {habits.map((x) => { const done = x.days.includes(td); return <div key={x.id} className="row gap"><button className={'btn sm ' + (done ? 'primary' : 'ghost')} onClick={() => set({ habits: habits.map((y) => y.id === x.id ? { ...y, days: done ? y.days.filter((d) => d !== td) : [...y.days, td].slice(-400) } : y) })}>{done ? '✓ Today' : 'Check in'}</button><span className="grow">{x.name}<small className="muted" style={{ display: 'block' }}>Streak: {streak(x.days)} day{streak(x.days) === 1 ? '' : 's'} · {x.days.length} total</small></span><button className="icon-btn" aria-label="Remove" onClick={() => set({ habits: habits.filter((y) => y.id !== x.id) })}>×</button></div>; })}
        <form className="row gap" onSubmit={(e) => { e.preventDefault(); set({ habits: [...habits, { id: uid(), name: h.trim(), days: [] }] }); setH(''); }}><input className="input grow" placeholder="New habit" maxLength={60} value={h} onChange={(e) => setH(e.target.value)} aria-label="New habit" /><button className="btn primary sm" disabled={!h.trim()}>Add</button></form></section>
      <section className="card pad stack"><h4 className="hub-h">Goals</h4>
        {goals.length === 0 && <small className="muted">No goals yet.</small>}
        {goals.map((x) => <div key={x.id} className="stack"><div className="row gap"><b className="grow">{x.name}</b><small>{x.pct}%</small><button className="icon-btn" aria-label="Remove" onClick={() => set({ goals: goals.filter((y) => y.id !== x.id) })}>×</button></div><Bar pct={x.pct} /><input type="range" min="0" max="100" step="5" value={x.pct} onChange={(e) => set({ goals: goals.map((y) => y.id === x.id ? { ...y, pct: Number(e.target.value) } : y) })} aria-label={'Progress of ' + x.name} /></div>)}
        <form className="row gap" onSubmit={(e) => { e.preventDefault(); set({ goals: [...goals, { id: uid(), name: g.trim(), pct: 0 }] }); setG(''); }}><input className="input grow" placeholder="New goal" maxLength={80} value={g} onChange={(e) => setG(e.target.value)} aria-label="New goal" /><button className="btn primary sm" disabled={!g.trim()}>Add</button></form></section>
    </div>
  );
}

// ---------- Home organisation: checklists ----------
function Lists({ title = 'Home Organization', keyName = 'home', hint = 'Make a list for each room or chore, for example Kitchen or Weekly cleaning.' }) {
  const { L, set } = useLife(); const lists = L[keyName] || []; const [n, setN] = useState(''); const [txt, setTxt] = useState({});
  const upd = (id, f) => set({ [keyName]: lists.map((l) => l.id === id ? f(l) : l) });
  return (
    <div className="stack"><Head title={title} /><Note>{hint}</Note>
      <form className="row gap" onSubmit={(e) => { e.preventDefault(); set({ [keyName]: [...lists, { id: uid(), name: n.trim(), items: [] }] }); setN(''); }}><input className="input grow" placeholder="New list name" maxLength={50} value={n} onChange={(e) => setN(e.target.value)} aria-label="List name" /><button className="btn primary" disabled={!n.trim()}>Create</button></form>
      {lists.map((l) => <section key={l.id} className="card pad stack"><div className="row gap"><b className="grow">{l.name}</b><small>{l.items.filter((i) => i.done).length}/{l.items.length}</small><button className="btn ghost sm" onClick={() => { if (window.confirm('Delete this list?')) set({ [keyName]: lists.filter((x) => x.id !== l.id) }); }}>Delete</button></div>
        {l.items.map((i) => <div key={i.id} className="row gap"><input type="checkbox" checked={i.done} onChange={() => upd(l.id, (x) => ({ ...x, items: x.items.map((y) => y.id === i.id ? { ...y, done: !y.done } : y) }))} aria-label={i.t} /><span className="grow" style={{ textDecoration: i.done ? 'line-through' : 'none' }}>{i.t}</span><button className="icon-btn" aria-label="Remove" onClick={() => upd(l.id, (x) => ({ ...x, items: x.items.filter((y) => y.id !== i.id) }))}>×</button></div>)}
        <form className="row gap" onSubmit={(e) => { e.preventDefault(); const v = (txt[l.id] || '').trim(); if (!v) return; upd(l.id, (x) => ({ ...x, items: [...x.items, { id: uid(), t: v, done: false }] })); setTxt({ ...txt, [l.id]: '' }); }}><input className="input grow" placeholder="Add item" maxLength={80} value={txt[l.id] || ''} onChange={(e) => setTxt({ ...txt, [l.id]: e.target.value })} aria-label="Add item" /><button className="btn primary sm">Add</button></form></section>)}
    </div>
  );
}

// ---------- Recipes (TheMealDB, real data) ----------
function Recipes() {
  const { L, set } = useLife(); const fav = L.recipes || [];
  const [q, setQ] = useState(''); const [st, setSt] = useState({ l: false, e: '', d: null }); const [open, setOpen] = useState(null);
  const search = (e) => { e.preventDefault(); setSt({ l: true, e: '', d: null }); fetch('https://www.themealdb.com/api/json/v1/1/search.php?s=' + encodeURIComponent(q.trim())).then((r) => r.json()).then((j) => setSt({ l: false, e: '', d: j.meals || [] })).catch(() => setSt({ l: false, e: 'Could not reach the recipe source. Check your internet.', d: null })); };
  const ing = (m) => Array.from({ length: 20 }, (_, i) => [m['strIngredient' + (i + 1)], m['strMeasure' + (i + 1)]]).filter(([a]) => a && a.trim()).map(([a, b]) => ((b || '').trim() + ' ' + a.trim()).trim());
  return (
    <div className="stack"><Head title="Recipe Explorer" />
      <form className="row gap" onSubmit={search}><input className="input grow" placeholder="Dish or ingredient name, for example chicken" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search recipes" /><button className="btn primary" disabled={q.trim().length < 2}>Search</button></form>
      {st.l && <small className="muted pad">Searching…</small>}{st.e && <small className="muted pad" role="alert">{st.e}</small>}{st.d && st.d.length === 0 && <Empty title="No recipes found" text="Try an English dish name." />}
      {(st.d || []).map((m) => <article key={m.idMeal} className="card pad stack">{m.strMealThumb && <img src={m.strMealThumb + '/preview'} alt="" loading="lazy" style={{ width: '100%', borderRadius: 12, maxHeight: 200, objectFit: 'cover' }} />}<div className="row gap"><b className="grow">{m.strMeal}</b><button className="btn sm ghost" onClick={() => set({ recipes: fav.some((f) => f.id === m.idMeal) ? fav.filter((f) => f.id !== m.idMeal) : [...fav, { id: m.idMeal, name: m.strMeal, ing: ing(m), how: (m.strInstructions || '').slice(0, 2500) }] })}>{fav.some((f) => f.id === m.idMeal) ? '★ Saved' : '☆ Save'}</button></div><small className="muted">{m.strArea} · {m.strCategory}</small>
        <button className="btn ghost sm" onClick={() => setOpen(open === m.idMeal ? null : m.idMeal)}>{open === m.idMeal ? 'Hide recipe' : 'Show recipe'}</button>{open === m.idMeal && <><b>Ingredients</b><ul>{ing(m).map((x, i) => <li key={i}>{x}</li>)}</ul><p style={{ whiteSpace: 'pre-wrap' }}>{m.strInstructions}</p></>}</article>)}
      {fav.length > 0 && <section className="card pad stack"><h4 className="hub-h">Saved recipes</h4>{fav.map((f) => <details key={f.id}><summary>{f.name}</summary><ul>{f.ing.map((x, i) => <li key={i}>{x}</li>)}</ul><p style={{ whiteSpace: 'pre-wrap' }}>{f.how}</p></details>)}</section>}
      <small className="muted pad">Source: TheMealDB (themealdb.com)</small>
    </div>
  );
}

// ---------- Decision guide: weighted matrix, calculated here ----------
function Decide() {
  const [opts, setOpts] = useState(['', '']); const [crit, setCrit] = useState([{ n: 'Cost', w: 3 }, { n: 'Quality', w: 3 }]); const [sc, setSc] = useState({});
  const names = opts.map((o) => o.trim()).filter(Boolean);
  const total = (i) => crit.reduce((n, c, j) => n + c.w * Number(sc[i + '_' + j] || 0), 0);
  const best = names.length ? Math.max(...opts.map((o, i) => o.trim() ? total(i) : -1)) : 0;
  return (
    <div className="stack"><Head title="Decision Guide" /><Note>List your options and what matters. Give each criterion a weight (1–5) and score each option (0–10). FYNZA adds it up. It is a thinking aid; the choice is yours.</Note>
      <section className="card pad stack"><h4 className="hub-h">Options</h4>{opts.map((o, i) => <input key={i} className="input" placeholder={'Option ' + (i + 1)} maxLength={40} value={o} onChange={(e) => setOpts(opts.map((x, j) => j === i ? e.target.value : x))} aria-label={'Option ' + (i + 1)} />)}{opts.length < 5 && <button className="btn ghost sm" onClick={() => setOpts([...opts, ''])}>+ Option</button>}</section>
      <section className="card pad stack"><h4 className="hub-h">What matters</h4>{crit.map((c, j) => <div key={j} className="row gap"><input className="input grow" value={c.n} maxLength={30} onChange={(e) => setCrit(crit.map((x, k) => k === j ? { ...x, n: e.target.value } : x))} aria-label="Criterion" /><select className="input" value={c.w} onChange={(e) => setCrit(crit.map((x, k) => k === j ? { ...x, w: Number(e.target.value) } : x))} aria-label="Weight">{[1, 2, 3, 4, 5].map((v) => <option key={v}>{v}</option>)}</select></div>)}{crit.length < 6 && <button className="btn ghost sm" onClick={() => setCrit([...crit, { n: '', w: 3 }])}>+ Criterion</button>}</section>
      {names.length > 0 && <section className="card pad stack"><h4 className="hub-h">Scores (0–10)</h4>{opts.map((o, i) => o.trim() && <div key={i} className="stack"><b>{o}{total(i) === best && best > 0 ? ' ⭐' : ''} — {total(i)}</b><div className="row gap" style={{ flexWrap: 'wrap' }}>{crit.map((c, j) => <label key={j} className="row gap"><small>{c.n || '…'}</small><input className="input" style={{ width: 64 }} type="number" min="0" max="10" value={sc[i + '_' + j] ?? ''} onChange={(e) => setSc({ ...sc, [i + '_' + j]: Math.max(0, Math.min(10, Number(e.target.value))) })} aria-label={`${o} ${c.n}`} /></label>)}</div></div>)}</section>}
    </div>
  );
}

// ---------- AI helpers: business, career, interview, idea validation, resume writing ----------
const AI_TOOLS = {
  idea: { title: 'Idea Validation', ph: 'Describe your idea in 2–3 sentences', mode: 'business', pre: 'Act as a critical but fair startup advisor. Validate this idea: list who the customer is, the main problem, 3 risks, 3 cheap ways to test it this week, and what to check in real market data. Do not invent statistics.\n\nIdea: ' },
  interview: { title: 'Interview Preparation', ph: 'Job you are applying for, for example junior accountant', mode: 'general', pre: 'Prepare me for a job interview. Give 6 likely questions for this role, what a good answer should include for each, and 3 questions I can ask the interviewer. Role: ' },
  career: { title: 'Career Explorer', ph: 'Your interests and skills, for example I like drawing and maths', mode: 'general', pre: 'Suggest 5 career directions that fit this person. For each: what the work is, skills to build, and a first step. Be honest that this is general guidance and salaries/job demand differ by country. Person: ' },
  plan: { title: 'Business Planning', ph: 'Your business idea or small business', mode: 'business', pre: 'Draft a simple one-page business plan outline: problem, customers, offer, how it earns money, costs to estimate, first 30 days. State assumptions clearly and do not invent numbers. Business: ' },
};
function AiTool({ k }) {
  const T = AI_TOOLS[k]; const [q, setQ] = useState(''); const [out, setOut] = useState(''); const [busy, setBusy] = useState(false);
  const run = async (e) => { e.preventDefault(); if (busy) return; setBusy(true); setOut(''); try { const r = await callFunction('ai-chat', { provider: 'gemini', mode: T.mode === 'general' ? undefined : T.mode, messages: [{ role: 'user', content: T.pre + q.trim() }] }); setOut(String(r.text || '')); } catch (x) { toast(x.message || 'The AI is not available right now.'); } setBusy(false); };
  return (
    <div className="stack"><Head title={T.title} /><Note>AI gives general guidance and can be wrong. Check important facts yourself. Needs an online account and internet; limited by the daily AI message limit.</Note>
      <form className="card pad stack" onSubmit={run}><textarea className="input" rows={4} maxLength={1500} placeholder={T.ph} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Your input" /><button className="btn primary" disabled={busy || q.trim().length < 5}>{busy ? 'Thinking…' : 'Ask AI'}</button></form>
      {out && <section className="card pad stack"><p style={{ whiteSpace: 'pre-wrap' }}>{out}</p><button className="btn ghost sm" onClick={() => { navigator.clipboard?.writeText(out); toast('Copied'); }}>Copy</button></section>}
    </div>
  );
}

// ---------- Resume studio ----------
function Resume() {
  const { L, set } = useLife(); const R = L.resume || { name: '', title: '', email: '', summary: '', skills: '', jobs: [], edu: '' };
  const up = (p) => set({ resume: { ...R, ...p } });
  const text = [R.name, R.title, R.email, '', R.summary && 'SUMMARY\n' + R.summary, R.skills && 'SKILLS\n' + R.skills, R.jobs.length && 'EXPERIENCE\n' + R.jobs.map((j) => `${j.role} — ${j.where} (${j.when})\n${j.what}`).join('\n\n'), R.edu && 'EDUCATION\n' + R.edu].filter((x) => x !== false && x !== 0 && x !== undefined).join('\n');
  const [j, setJ] = useState({ role: '', where: '', when: '', what: '' });
  return (
    <div className="stack"><Head title="Resume Studio" /><Note>Fill in your details, then copy the text. Only you can see this unless you copy it somewhere.</Note>
      <section className="card pad stack"><input className="input" placeholder="Full name" value={R.name} onChange={(e) => up({ name: e.target.value })} aria-label="Full name" /><input className="input" placeholder="Job title you want" value={R.title} onChange={(e) => up({ title: e.target.value })} aria-label="Job title" /><input className="input" placeholder="Email or phone" value={R.email} onChange={(e) => up({ email: e.target.value })} aria-label="Contact" /><textarea className="input" rows={3} placeholder="Short summary about you" value={R.summary} onChange={(e) => up({ summary: e.target.value })} aria-label="Summary" /><textarea className="input" rows={2} placeholder="Skills, separated by commas" value={R.skills} onChange={(e) => up({ skills: e.target.value })} aria-label="Skills" /><textarea className="input" rows={2} placeholder="Education" value={R.edu} onChange={(e) => up({ edu: e.target.value })} aria-label="Education" /></section>
      <section className="card pad stack"><h4 className="hub-h">Experience</h4>{R.jobs.map((x, i) => <div key={i} className="row gap"><span className="grow"><b>{x.role}</b> — {x.where} ({x.when})</span><button className="icon-btn" aria-label="Remove" onClick={() => up({ jobs: R.jobs.filter((_, k) => k !== i) })}>×</button></div>)}
        <input className="input" placeholder="Role" value={j.role} onChange={(e) => setJ({ ...j, role: e.target.value })} aria-label="Role" /><input className="input" placeholder="Where" value={j.where} onChange={(e) => setJ({ ...j, where: e.target.value })} aria-label="Where" /><input className="input" placeholder="When, for example 2022–2024" value={j.when} onChange={(e) => setJ({ ...j, when: e.target.value })} aria-label="When" /><textarea className="input" rows={2} placeholder="What you did" value={j.what} onChange={(e) => setJ({ ...j, what: e.target.value })} aria-label="What you did" /><button className="btn ghost sm" disabled={!j.role.trim()} onClick={() => { up({ jobs: [...R.jobs, j] }); setJ({ role: '', where: '', when: '', what: '' }); }}>+ Add experience</button></section>
      <section className="card pad stack"><h4 className="hub-h">Preview</h4><pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit' }}>{text.trim() || 'Your resume appears here.'}</pre><button className="btn primary" onClick={() => { navigator.clipboard?.writeText(text); toast('Copied. Paste it into a document.'); }}>Copy resume text</button></section>
    </div>
  );
}

// ---------- Mind map: an outline you can indent ----------
function MindMap() {
  const { L, set } = useLife(); const nodes = L.mind || []; const [t, setT] = useState(''); const [lv, setLv] = useState(0);
  return (
    <div className="stack"><Head title="Mind Map" /><Note>Build an idea outline. Add a main idea, then add branches under it by choosing a deeper level.</Note>
      <form className="card pad stack" onSubmit={(e) => { e.preventDefault(); set({ mind: [...nodes, { id: uid(), t: t.trim(), lv }] }); setT(''); }}><input className="input" placeholder="Idea" maxLength={80} value={t} onChange={(e) => setT(e.target.value)} aria-label="Idea" /><div className="circle-chips">{[0, 1, 2, 3].map((v) => <button type="button" key={v} className={'chip' + (lv === v ? ' on' : '')} onClick={() => setLv(v)}>{v === 0 ? 'Main idea' : 'Branch ' + v}</button>)}</div><button className="btn primary" disabled={!t.trim()}>Add</button></form>
      {nodes.length === 0 ? <Empty title="Empty map" text="Add your first idea." /> : <section className="card pad stack">{nodes.map((n) => <div key={n.id} className="row gap" style={{ paddingLeft: n.lv * 18, borderLeft: n.lv ? '2px solid rgba(37,99,235,.3)' : 'none' }}><span className="grow" style={{ fontWeight: n.lv === 0 ? 700 : 400 }}>{n.lv === 0 ? '● ' : '○ '}{n.t}</span><button className="icon-btn" aria-label="Remove" onClick={() => set({ mind: nodes.filter((x) => x.id !== n.id) })}>×</button></div>)}<button className="btn ghost sm" onClick={() => { if (window.confirm('Clear the whole map?')) set({ mind: [] }); }}>Clear all</button></section>}
    </div>
  );
}

// ---------- Digital art: a drawing canvas ----------
function Art() {
  const ref = useRef(null); const drawing = useRef(false); const [color, setColor] = useState('#0757F5'); const [size, setSize] = useState(6);
  useEffect(() => { const c = ref.current; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); }, []);
  const pos = (e) => { const c = ref.current; const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
  const down = (e) => { drawing.current = true; const x = ref.current.getContext('2d'); const [px, py] = pos(e); x.beginPath(); x.moveTo(px, py); x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = color; x.lineWidth = size; x.lineTo(px + 0.01, py + 0.01); x.stroke(); ref.current.setPointerCapture?.(e.pointerId); };
  const move = (e) => { if (!drawing.current) return; const x = ref.current.getContext('2d'); const [px, py] = pos(e); x.strokeStyle = color; x.lineWidth = size; x.lineTo(px, py); x.stroke(); };
  const up = () => { drawing.current = false; };
  const clear = () => { const c = ref.current; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); };
  const save = () => { const a = document.createElement('a'); a.href = ref.current.toDataURL('image/png'); a.download = 'fynza-art.png'; a.click(); };
  return (
    <div className="stack"><Head title="Digital Art Workspace" /><canvas ref={ref} width={640} height={640} style={{ width: '100%', touchAction: 'none', border: '1px solid rgba(0,0,0,.15)', borderRadius: 12, background: '#fff' }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-label="Drawing canvas" />
      <div className="row gap" style={{ flexWrap: 'wrap' }}>{['#0757F5', '#E11D48', '#16A34A', '#F59E0B', '#111827', '#8B5CF6', '#ffffff'].map((c) => <button key={c} aria-label={'Colour ' + c} onClick={() => setColor(c)} style={{ width: 32, height: 32, borderRadius: 16, background: c, border: color === c ? '3px solid #111' : '1px solid #999' }} />)}</div>
      <label className="row gap"><small>Brush</small><input type="range" min="2" max="40" value={size} onChange={(e) => setSize(Number(e.target.value))} aria-label="Brush size" /></label>
      <div className="row gap"><button className="btn ghost grow" onClick={clear}>Clear</button><button className="btn primary grow" onClick={save}>Save as image</button></div></div>
  );
}

// ---------- Family circle: a private group with approval, using FYNZA Groups ----------
function Family() {
  const s = useStore(); const user = me(s); const [name, setName] = useState('My Family'); const [busy, setBusy] = useState(false);
  const mine = (s.groups || []).filter((g) => g.members?.includes?.(user?.id) && g.privacy === 'private');
  if (!user?.cloud) return <div className="stack"><Head title="Family Circle" /><Empty title="Online account needed" text="A family circle is shared with your relatives, so it needs an online FYNZA account." /></div>;
  const make = async () => { setBusy(true); const err = await createGroupOnline(name.trim(), 'Private family space', 'private'); setBusy(false); if (err) toast(err); else { toast('Family circle created'); go('#/groups'); } };
  return (
    <div className="stack"><Head title="Family Circle" /><Note>A family circle is a private FYNZA group. Only people you add can see it. Inside it, the Workspace tab holds shared tasks, notes and decisions, and the Events tab is your shared family calendar.</Note>
      <section className="card pad stack"><input className="input" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} aria-label="Family circle name" /><button className="btn primary" disabled={busy || name.trim().length < 2} onClick={make}>Create private family circle</button><small className="muted">After creating it, open it from Groups and add your family from the Members tab.</small></section>
      {mine.length > 0 && <section className="card pad stack"><h4 className="hub-h">Your private groups</h4>{mine.map((g) => <button key={g.id} className="set-row" style={{ textAlign: 'left' }} onClick={() => go('#/group/' + g.id)}><span className="set-tx"><b>{g.name}</b></span><span className="hub-cat-go">›</span></button>)}</section>}
    </div>
  );
}

const MODS = [
  ['journal', 'Personal Journal', 'Private daily notes', '📓'], ['planner', 'Daily Planner', 'Tasks by day', '🗓️'], ['goals', 'Goals & Habits', 'Progress and streaks', '🎯'], ['home', 'Home Organization', 'Room and chore lists', '🏠'],
  ['recipes', 'Recipe Explorer', 'Real recipes (TheMealDB)', '🍲'], ['family', 'Family Circle', 'Private group, shared workspace', '👪'], ['resume', 'Resume Studio', 'Build and copy your resume', '📄'], ['interview', 'Interview Prep', 'AI practice questions', '🎤'],
  ['career', 'Career Explorer', 'AI career ideas', '🧭'], ['idea', 'Idea Validation', 'AI checks your idea', '💡'], ['plan', 'Business Planning', 'AI plan outline', '📈'], ['decide', 'Decision Guide', 'Weighted comparison', '⚖️'],
  ['mind', 'Mind Map', 'Idea outline', '🧠'], ['art', 'Digital Art', 'Drawing canvas', '🎨'], ['timeline', 'Memory Timeline', 'Your posts by month', '🕰️'], ['focus', 'Focus Mode', 'Study timer', '⏱️'],
];
export function Life({ arg }) {
  if (arg === 'journal') return <Journal />; if (arg === 'planner') return <Planner />; if (arg === 'goals') return <Goals />; if (arg === 'home') return <Lists />;
  if (arg === 'recipes') return <Recipes />; if (arg === 'family') return <Family />; if (arg === 'resume') return <Resume />; if (arg === 'decide') return <Decide />;
  if (arg === 'mind') return <MindMap />; if (arg === 'art') return <Art />; if (AI_TOOLS[arg]) return <AiTool k={arg} key={arg} />;
  return (
    <div className="stack"><div className="page-head"><button className="icon-btn" aria-label="Back" onClick={() => window.history.back()}>←</button><h1>My Life Tools</h1><div /></div>
      <Note>Personal, family, business and creator tools. Your data is saved with your account settings. Not built yet: shared company documents beyond Work, Presentation Studio, Infographic Studio, collaborative boards.</Note>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>{MODS.map(([to, n, a, em]) => <button key={to} className="card pad" style={{ textAlign: 'left' }} onClick={() => go(to === 'timeline' ? '#/timeline' : to === 'focus' ? '#/study' : '#/life/' + to)}><div style={{ fontSize: 26 }}>{em}</div><b>{n}</b><small className="muted" style={{ display: 'block' }}>{a}</small></button>)}</div>
    </div>
  );
}
