import { useEffect, useState } from 'react';
import { useStore, mySettings, updateSettings } from './store.js';
import { Empty, go, toast } from './ui.jsx';
import { callFunction } from './supabase.js';

const Head = ({ title, back }) => <div className="page-head"><button className="icon-btn" aria-label="Back" onClick={() => (back ? go(back) : window.history.back())}>←</button><h1>{title}</h1><div /></div>;
const uid = () => Math.random().toString(36).slice(2, 10);
const enc = encodeURIComponent;

// ---------- Research center: real papers from OpenAlex ----------
function Research() {
  const [q, setQ] = useState(''); const [ap, setAp] = useState(''); const [st, setSt] = useState({ loading: false, err: '', list: null });
  useEffect(() => {
    if (!ap) return undefined; let live = true; setSt({ loading: true, err: '', list: null });
    fetch('https://api.openalex.org/works?per-page=15&select=id,title,publication_year,doi,cited_by_count,authorships,primary_location&search=' + enc(ap))
      .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then((j) => live && setSt({ loading: false, err: '', list: j.results || [] })).catch(() => live && setSt({ loading: false, err: 'Could not reach OpenAlex. Check your internet and try again.', list: null }));
    return () => { live = false; };
  }, [ap]);
  return (
    <div className="stack"><Head title="Research Center" back="#/learn" />
      <p className="muted pad">Search real, published research papers. FYNZA only shows what OpenAlex returns: title, authors, year, journal and DOI link. It does not summarise or judge a paper — open the DOI to read it, and check the source yourself.</p>
      <form className="row gap" onSubmit={(e) => { e.preventDefault(); setAp(q.trim()); }}><input className="input grow" placeholder="Topic, for example solar energy storage" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search papers" /><button className="btn primary" disabled={q.trim().length < 3}>Search</button></form>
      {st.loading && <small className="muted pad">Searching…</small>}{st.err && <small className="muted pad" role="alert">{st.err}</small>}
      {st.list && st.list.length === 0 && <Empty title="No papers found" text="Try different words." />}
      {(st.list || []).map((w) => <article key={w.id} className="card pad stack"><b>{w.title || 'Untitled'}</b>
        <small className="muted">{(w.authorships || []).slice(0, 3).map((a) => a.author?.display_name).filter(Boolean).join(', ')}{(w.authorships || []).length > 3 ? ' et al.' : ''} · {w.publication_year || 'year n/a'}{w.primary_location?.source?.display_name ? ' · ' + w.primary_location.source.display_name : ''} · cited {w.cited_by_count ?? 0}×</small>
        {w.doi ? <a className="btn ghost sm" href={w.doi} target="_blank" rel="noopener noreferrer">Open DOI ↗</a> : <small className="muted">No DOI listed</small>}</article>)}
      <small className="muted pad">Source: OpenAlex (openalex.org)</small>
    </div>
  );
}

// ---------- Learning paths: AI makes the outline, you tick the steps ----------
const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
function Paths() {
  const s = useStore(); const paths = mySettings(s).learning?.paths || [];
  const save = (p) => updateSettings({ learning: { paths: p } });
  const [topic, setTopic] = useState(''); const [level, setLevel] = useState('Beginner'); const [busy, setBusy] = useState(false);
  const make = async (e) => {
    e.preventDefault(); if (busy) return; setBusy(true);
    try {
      const prompt = `Create a ${level.toLowerCase()} level learning path for: ${topic.trim()}. Give 6 to 8 steps in learning order, one per line, no numbering and no extra text. Each line: a short title, a dash, then one short sentence on what to learn or practise.`;
      const r = await callFunction('ai-chat', { provider: 'gemini', mode: 'tutor', messages: [{ role: 'user', content: prompt }] });
      const steps = String(r.text || '').split('\n').map((x) => x.replace(/^[-*•\d.)\s]+/, '').replace(/\*\*/g, '').trim()).filter((x) => x.length > 3).slice(0, 10).map((t) => ({ id: uid(), t, done: false }));
      if (steps.length < 3) throw new Error('The AI did not return a usable plan. Try again.');
      save([{ id: uid(), topic: topic.trim(), level, steps, at: Date.now() }, ...paths]); setTopic(''); toast('Path created');
    } catch (x) { toast(x.message || 'The AI is not available right now.'); }
    setBusy(false);
  };
  const tick = (pid, sid) => save(paths.map((p) => p.id === pid ? { ...p, steps: p.steps.map((x) => x.id === sid ? { ...x, done: !x.done } : x) } : p));
  return (
    <div className="stack"><Head title="Learning Paths" back="#/learn" />
      <p className="muted pad">Tell FYNZA what you want to learn. The AI drafts a step-by-step plan. It is a starting outline, not a course — use trusted books, teachers and the Research Center to check facts.</p>
      <form className="card pad stack" onSubmit={make}><input className="input" placeholder="What do you want to learn? For example Python basics" maxLength={80} value={topic} onChange={(e) => setTopic(e.target.value)} aria-label="Topic" />
        <div className="circle-chips">{LEVELS.map((l) => <button type="button" key={l} className={'chip' + (level === l ? ' on' : '')} onClick={() => setLevel(l)}>{l}</button>)}</div>
        <button className="btn primary" disabled={busy || topic.trim().length < 3}>{busy ? 'Creating…' : 'Create my path'}</button><small className="muted">Needs an online account and internet. Limited by the daily AI message limit.</small></form>
      {paths.length === 0 ? <Empty title="No paths yet" text="Create your first learning path above." /> : paths.map((p) => { const n = p.steps.filter((x) => x.done).length; return (
        <section key={p.id} className="card pad stack"><div className="row gap"><div className="grow"><b>{p.topic}</b><small className="muted" style={{ display: 'block' }}>{p.level} · {n}/{p.steps.length} done · {Math.round(n * 100 / p.steps.length)}%</small></div><button className="btn ghost sm" onClick={() => { if (window.confirm('Delete this path?')) save(paths.filter((x) => x.id !== p.id)); }}>Delete</button></div>
          <span style={{ display: 'block', height: 6, borderRadius: 3, background: 'rgba(37,99,235,.15)' }}><span style={{ display: 'block', height: 6, borderRadius: 3, width: Math.round(n * 100 / p.steps.length) + '%', background: '#2563EB' }} /></span>
          {p.steps.map((x) => <label key={x.id} className="row gap"><input type="checkbox" checked={x.done} onChange={() => tick(p.id, x.id)} /><span style={{ textDecoration: x.done ? 'line-through' : 'none' }}>{x.t}</span></label>)}</section>); })}
    </div>
  );
}

// ---------- Knowledge hub ----------
const ITEMS = [
  ['AI Study Tutor', 'Step-by-step explanations', '#/assistant', true], ['Learning Paths', 'Beginner to advanced plans', '#/learn/paths', true], ['Research Center', 'Real papers via OpenAlex', '#/learn/research', true],
  ['Public Q&A', 'Ask and answer questions', '#/community/help', true], ['Skill Exchange', 'Teach and learn skills', '#/community/skill', true], ['Debate Arena', 'Respectful For/Against debates', '#/community/debate', true],
  ['Study Rooms', 'Focus together, chat', '#/rooms', true], ['Study Timer', 'Focus and break timer', '#/study', true], ['School Workspace', 'Classes, assignments, quizzes, attendance', '#/work', true],
  ['Online Courses', 'Made by members. Not checked by FYNZA', '#/hub/courses', true], ['Interactive World Timeline', 'Well-known events, search and check', '#/lab/timeline', true], ['Book Club', 'Read one book together', '#/hub/bookclubs', true], ['Interactive Science Lab', 'Six real experiments', '#/lab/science', true], ['Presentation Studio', 'Slides, present, save as PDF', '#/lab/slides', true], ['Infographic Studio', 'Your numbers as a picture', '#/lab/infographic', true], ['Expert Directory', 'Self-declared, not verified', '#/hub/experts', true], ['Collaboration Boards', 'Cards in columns, with others', '#/hub/boards', true],
];
export function Learn({ arg }) {
  if (arg === 'research') return <Research />;
  if (arg === 'paths') return <Paths />;
  return (
    <div className="stack"><Head title="Knowledge Hub" />
      <p className="muted pad">Learn, study and research. Items marked Planned are not built yet.</p>
      {ITEMS.map(([n, a, to, ok]) => <button key={n} className="card pad set-row" style={{ textAlign: 'left', width: '100%', opacity: ok ? 1 : 0.6 }} disabled={!ok} onClick={() => go(to)}><span className="set-tx"><b>{n}</b><small>{ok ? a : a}</small></span>{ok ? <span className="hub-cat-go">›</span> : <small className="muted">Planned</small>}</button>)}
    </div>
  );
}
