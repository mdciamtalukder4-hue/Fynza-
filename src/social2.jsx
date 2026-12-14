import { useEffect, useMemo, useState } from 'react';
import { useStore, me } from './store.js';
import { Empty, go, toast } from './ui.jsx';
import { rest } from './supabase.js';

const Head = ({ title }) => <div className="page-head"><button className="icon-btn" aria-label="Back" onClick={() => window.history.back()}>←</button><h1>{title}</h1><div /></div>;
const INTERESTS = ['Technology', 'Education', 'Business', 'Art', 'Music', 'Sports', 'Gaming', 'Health', 'Travel', 'Food', 'Science', 'Books', 'Photography', 'Faith', 'Family', 'Careers'];

// ---------- Interest-based communities: finds PUBLIC groups whose name or description mentions the interest ----------
export function Interests() {
  const s = useStore(); const user = me(s);
  const [sel, setSel] = useState(() => { try { return JSON.parse(localStorage.getItem('fz_interests') || '[]'); } catch { return []; } });
  const [q, setQ] = useState(''); const [res, setRes] = useState(null); const [err, setErr] = useState('');
  const save = (v) => { setSel(v); try { localStorage.setItem('fz_interests', JSON.stringify(v)); } catch { /* storage blocked */ } };
  const terms = useMemo(() => (q.trim() ? [q.trim()] : sel), [q, sel]);
  useEffect(() => {
    if (!user?.cloud) return; if (!terms.length) { setRes([]); return; }
    setRes(null); setErr('');
    const clean = terms.map((t) => t.replace(/[^\p{L}\p{N} ]/gu, '').trim()).filter(Boolean).slice(0, 8);
    const or = clean.flatMap((t) => [`name.ilike.*${t}*`, `description.ilike.*${t}*`]).join(',');
    rest('groups?select=id,name,description,privacy,avatar_url&privacy=eq.public&or=(' + encodeURIComponent(or) + ')&limit=40').then(setRes).catch((e) => { setErr(e.message || 'Could not search'); setRes([]); });
  }, [terms, user?.cloud]);
  if (!user?.cloud) return <div className="stack"><Head title="Interest communities" /><Empty title="Online account needed" text="Communities are shared with other people, so they need an online FYNZA account." /></div>;
  return (
    <div className="stack">
      <Head title="Interest communities" />
      <p className="muted pad">Pick what you like. FYNZA shows public groups that mention it. Your picks stay on this phone.</p>
      <div className="circle-chips">{INTERESTS.map((i) => <button key={i} className={'chip' + (sel.includes(i) ? ' on' : '')} onClick={() => save(sel.includes(i) ? sel.filter((x) => x !== i) : [...sel, i])}>{i}</button>)}</div>
      <input className="input" placeholder="Or search any interest" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search interest" />
      {err && <small className="muted pad">{err}</small>}
      {res === null ? <small className="muted pad">Searching…</small> : res.length === 0 ? <Empty title={terms.length ? 'No public groups found' : 'Pick an interest'} text={terms.length ? 'Try another word, or create the group yourself from Groups.' : 'Tap one or more interests above.'} /> : res.map((g) => (
        <button key={g.id} className="card pad set-row" style={{ textAlign: 'left', width: '100%' }} onClick={() => go('#/group/' + g.id)}><span className="set-tx"><b>{g.name}</b><small>{(g.description || 'No description').slice(0, 90)}</small></span><span className="hub-cat-go">›</span></button>))}
      <button className="btn ghost" onClick={() => go('#/groups')}>Open Groups</button>
    </div>
  );
}

// ---------- Digital memory timeline: my own posts by year and month ----------
export function Timeline() {
  const s = useStore();
  const [y, setY] = useState('all');
  const mine = useMemo(() => s.posts.filter((p) => p.author === s.me && !p.groupId).sort((a, b) => b.time - a.time), [s.posts, s.me]);
  const years = [...new Set(mine.map((p) => new Date(p.time).getFullYear()))];
  const list = mine.filter((p) => y === 'all' || new Date(p.time).getFullYear() === Number(y));
  const groups = []; list.forEach((p) => { const d = new Date(p.time); const k = d.toLocaleString(undefined, { month: 'long', year: 'numeric' }); const g = groups.find((x) => x.k === k); if (g) g.items.push(p); else groups.push({ k, items: [p] }); });
  return (
    <div className="stack">
      <Head title="Memory timeline" />
      <p className="muted pad">Everything you posted, in order. Only you see this page. For “on this day” memories, open Memories.</p>
      <div className="circle-chips"><button className={'chip' + (y === 'all' ? ' on' : '')} onClick={() => setY('all')}>All</button>{years.map((v) => <button key={v} className={'chip' + (String(y) === String(v) ? ' on' : '')} onClick={() => setY(v)}>{v}</button>)}</div>
      {groups.length === 0 ? <Empty title="No posts yet" text="Share something and it will appear here." /> : groups.map((g) => (
        <section key={g.k} className="card pad stack"><h4 className="hub-h">{g.k} · {g.items.length}</h4>
          {g.items.map((p) => <button key={p.id} className="set-row" style={{ textAlign: 'left' }} onClick={() => go('#/post/' + p.id)}><span className="set-tx"><b>{(p.text || (p.img ? 'Photo' : p.videoUrl ? 'Video' : 'Post')).slice(0, 80)}</b><small>{new Date(p.time).toLocaleDateString()}{p.img ? ' · Photo' : ''}{p.videoUrl ? ' · Video' : ''}</small></span><span className="hub-cat-go">›</span></button>)}
        </section>))}
      <button className="btn ghost" onClick={() => go('#/memories')}>Open “On this day” memories</button>
    </div>
  );
}
