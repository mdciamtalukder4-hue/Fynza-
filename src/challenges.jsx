import { useEffect, useState, useCallback } from 'react';
import { Empty, toast } from './ui.jsx';
import { useStore, me, getState } from './store.js';
import { rest } from './supabase.js';

const Head = ({ title }) => <div className="page-head"><button className="icon-btn" aria-label="Back" onClick={() => window.history.back()}>←</button><h1>{title}</h1><div /></div>;
const left = (t) => { const d = Math.ceil((new Date(t) - Date.now()) / 86400000); return d <= 0 ? 'ended' : d + (d === 1 ? ' day left' : ' days left'); };

/** Community challenges: a hashtag, an end date, and everyone who joined. Posts with the tag are listed. */
export function Challenges() {
  const s = useStore(); const user = me(s);
  const [l, setL] = useState(null); const [joins, setJoins] = useState([]); const [mk, setMk] = useState(null);
  const load = useCallback(async () => {
    try { const [c, j] = await Promise.all([rest('challenges?select=*&order=ends_at.asc&limit=50'), rest('challenge_joins?select=challenge_id,user_id&limit=2000')]); setL(c); setJoins(j); } catch (e) { setL([]); }
  }, []);
  useEffect(() => { load(); }, [load]);
  if (!user?.cloud) return <div className="stack"><Head title="Challenges" /><Empty title="Online account needed" text="Challenges use your online FYNZA account." /></div>;
  const create = async () => {
    const tag = '#' + mk.tag.replace(/[^A-Za-z0-9_]/g, '');
    if (mk.title.trim().length < 3 || tag.length < 4) { toast('Add a title and a hashtag of at least 3 letters.'); return; }
    try { await rest('challenges', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: { title: mk.title.trim(), description: mk.description.trim(), tag, ends_at: new Date(Date.now() + mk.days * 86400000).toISOString(), created_by: getState().me } }); setMk(null); load(); toast('Challenge created.'); }
    catch (e) { toast('Could not create it. You can have up to 3 running challenges.'); }
  };
  const toggle = async (c, on) => { try { if (on) await rest('challenge_joins?challenge_id=eq.' + c.id + '&user_id=eq.' + user.id, { method: 'DELETE' }); else await rest('challenge_joins', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: { challenge_id: c.id, user_id: user.id } }); load(); } catch (e) { toast(e.message); } };
  const count = (c) => joins.filter((j) => j.challenge_id === c.id).length;
  const entries = (c) => s.posts.filter((p) => (p.text || '').toLowerCase().includes(c.tag.toLowerCase())).length;
  return (
    <div className="stack"><Head title="Challenges" />
      {!mk && <button className="btn primary" onClick={() => setMk({ title: '', description: '', tag: '', days: 7 })}>+ Start a challenge</button>}
      {mk && <section className="card pad stack"><input className="input" placeholder="Challenge title" maxLength={80} value={mk.title} onChange={(e) => setMk({ ...mk, title: e.target.value })} />
        <input className="input" placeholder="Hashtag, e.g. SunsetShots" maxLength={30} value={mk.tag} onChange={(e) => setMk({ ...mk, tag: e.target.value })} />
        <textarea className="input" rows={2} placeholder="What should people do?" maxLength={500} value={mk.description} onChange={(e) => setMk({ ...mk, description: e.target.value })} />
        <select className="input" aria-label="Duration" value={mk.days} onChange={(e) => setMk({ ...mk, days: +e.target.value })}>{[3, 7, 14, 30].map((d) => <option key={d} value={d}>{d} days</option>)}</select>
        <div className="row gap"><button className="btn primary" onClick={create}>Create</button><button className="btn ghost" onClick={() => setMk(null)}>Cancel</button></div></section>}
      {l && !l.length && !mk && <Empty title="No challenges yet" text="Start one and invite people to post with your hashtag." />}
      {(l || []).map((c) => { const on = joins.some((j) => j.challenge_id === c.id && j.user_id === user.id); const over = new Date(c.ends_at) < new Date(); return (
        <section className="card pad stack" key={c.id}><b>{c.title}</b><small className="muted">{c.tag} · {left(c.ends_at)} · {count(c)} joined · {entries(c)} posts you can see</small>
          {c.description && <p>{c.description}</p>}
          <div className="row gap">{!over && <button className={'btn sm' + (on ? '' : ' primary')} onClick={() => toggle(c, on)}>{on ? 'Leave' : 'Join'}</button>}
            {!over && on && <button className="btn sm" onClick={() => { window.__fzCreate = 'tag:' + c.tag; location.hash = '#/feed'; }}>Post with {c.tag}</button>}
            <a className="btn ghost sm" href={'#/search'} onClick={() => { try { sessionStorage.setItem('fz_q', c.tag); } catch (e) {} }}>Search</a>
            {c.created_by === user.id && <button className="btn ghost sm danger" onClick={async () => { if (confirm('Delete this challenge?')) { await rest('challenges?id=eq.' + c.id, { method: 'DELETE' }); load(); } }}>Delete</button>}</div></section>); })}
    </div>);
}
