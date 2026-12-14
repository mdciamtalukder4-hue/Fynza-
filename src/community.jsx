import { useCallback, useEffect, useState } from 'react';
import { useStore, me } from './store.js';
import { Empty, toast, go } from './ui.jsx';
import * as api from './cloud.js';
import { rest } from './supabase.js';

const Head = ({ title }) => <div className="page-head"><button className="icon-btn" aria-label="Back" onClick={() => window.history.back()}>←</button><h1>{title}</h1><div /></div>;

const TABS = {
  help: { name: 'Help', title: 'Community Help Network', about: 'Ask a question or a favour. Anyone can answer. You pick the best answer and mark it solved. Good for public knowledge sharing too.', titlePh: 'Your question, for example: How do I start learning Python?', bodyPh: 'More detail (optional)', btn: 'Ask for help', empty: 'No questions yet. Be the first to ask.' },
  decision: { name: 'Decisions', title: 'Community Decisions', about: 'Put a choice to a vote. People vote once (they can change it until you close it). When you close it, the result and the person responsible are recorded.', titlePh: 'The decision, for example: Which day for our meetup?', bodyPh: 'Why this decision matters (optional)', btn: 'Start a vote', empty: 'No decisions yet.' },
  project: { name: 'Projects', title: 'Community Projects', about: 'Start a project and let others join. Members and the owner post progress updates. The owner marks it done.', titlePh: 'Project name, for example: Clean-up our park', bodyPh: 'What is the goal? What help do you need?', btn: 'Start a project', empty: 'No projects yet.' },
  collab: { name: 'Collab', title: 'Creator Collaboration', about: 'Looking for someone to create with? Post what you want to make and what skills you need. Others join, and everyone posts their contributions. The owner is credited as the starter and every contributor is listed.', titlePh: 'Collab idea, for example: Short film about our city', bodyPh: 'Who do you need? (editor, singer, writer…) and how will credit be shared?', btn: 'Post collab', empty: 'No collabs yet.' },
  portfolio: { name: 'Portfolio', title: 'Digital Portfolio', about: 'Show your work. Add items with a link. Public items appear for everyone; private items only for you.', titlePh: 'Work title, for example: My first poster', bodyPh: 'Describe it (optional)', btn: 'Add to portfolio', empty: 'Nothing here yet.' },
};
const STATUS = { open: 'Open', solved: 'Solved', closed: 'Closed', passed: 'Decided', rejected: 'Rejected', done: 'Done' };
const when = (t) => { try { return new Date(t).toLocaleDateString(); } catch { return ''; } };
const safeLink = (u) => { try { const x = new URL(u); return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : null; } catch { return null; } };

export function Community({ tab: tabArg }) {
  const s = useStore(); const user = me(s);
  const [tab, setTab] = useState(TABS[tabArg] ? tabArg : 'help');
  const [scope, setScope] = useState('all');
  const [list, setList] = useState(null); const [err, setErr] = useState('');
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(''); const [body, setBody] = useState(''); const [opts, setOpts] = useState(['', '']); const [link, setLink] = useState(''); const [priv, setPriv] = useState(false); const [busy, setBusy] = useState(false);
  const T = TABS[tab];
  const load = useCallback(() => { setList(null); setErr(''); api.commList(tab, scope === 'mine' ? 'mine' : 'all').then(setList).catch((e) => { setList([]); setErr(e.message || 'Could not load'); }); }, [tab, scope]);
  useEffect(() => { if (user?.cloud) load(); }, [user?.cloud, load]);
  if (!user?.cloud) return <div className="stack"><Head title="Community" /><Empty title="Online account needed" text="The community tools are shared with other people, so they need an online FYNZA account." /></div>;
  const reset = () => { setTitle(''); setBody(''); setOpts(['', '']); setLink(''); setPriv(false); setOpen(false); };
  const create = async (e) => {
    e.preventDefault(); if (busy) return;
    const meta = {};
    if (tab === 'decision') meta.options = opts.map((o) => o.trim()).filter(Boolean);
    if (tab === 'portfolio') { if (link.trim() && !safeLink(link.trim())) return toast('Link must start with https://'); if (link.trim()) meta.link = safeLink(link.trim()); }
    setBusy(true);
    try { const id = await api.commCreate(tab, title, body, meta, priv ? 'private' : 'public'); reset(); toast('Saved'); if (tab !== 'portfolio') go('#/community/' + id); else load(); }
    catch (x) { toast(x.message); }
    setBusy(false);
  };
  return (
    <div className="stack">
      <Head title="Community" />
      <div className="row gap" style={{ overflowX: 'auto' }}>{Object.keys(TABS).map((k) => <button key={k} className={'chip' + (tab === k ? ' on' : '')} onClick={() => { setTab(k); setOpen(false); }}>{TABS[k].name}</button>)}</div>
      <section className="card pad"><h4 className="hub-h">{T.title}</h4><p className="muted">{T.about}</p>
        <div className="row gap"><button className={'chip' + (scope === 'all' ? ' on' : '')} onClick={() => setScope('all')}>Everyone</button><button className={'chip' + (scope === 'mine' ? ' on' : '')} onClick={() => setScope('mine')}>Mine</button><span className="grow" /><button className="btn primary sm" onClick={() => setOpen(!open)}>{open ? 'Cancel' : '+ New'}</button></div>
      </section>
      {open && <form className="card pad stack" onSubmit={create}>
        <input className="input" placeholder={T.titlePh} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Title" />
        <textarea className="input" rows={3} placeholder={T.bodyPh} maxLength={3000} value={body} onChange={(e) => setBody(e.target.value)} aria-label="Details" />
        {tab === 'decision' && <>{opts.map((o, i) => <input key={i} className="input" placeholder={'Option ' + (i + 1)} maxLength={60} value={o} onChange={(e) => setOpts(opts.map((x, j) => j === i ? e.target.value : x))} aria-label={'Option ' + (i + 1)} />)}
          {opts.length < 6 && <button type="button" className="btn ghost sm" onClick={() => setOpts([...opts, ''])}>+ Add option</button>}</>}
        {tab === 'portfolio' && <input className="input" placeholder="Link to the work (optional, https://…)" value={link} onChange={(e) => setLink(e.target.value)} aria-label="Link" />}
        {tab === 'portfolio' && <label className="row gap"><input type="checkbox" checked={priv} onChange={(e) => setPriv(e.target.checked)} /> <span>Private: only I can see it</span></label>}
        <button className="btn primary" disabled={busy || title.trim().length < 2 || (tab === 'decision' && opts.filter((o) => o.trim()).length < 2)}>{T.btn}</button>
      </form>}
      {err && <small className="muted pad">{err}</small>}
      {list === null ? <small className="muted pad">Loading…</small> : list.length === 0 ? <Empty title={T.empty} text="Tap + New to add one." /> : list.map((it) => (
        <button key={it.id} className="card pad set-row" onClick={() => go('#/community/' + it.id)} style={{ textAlign: 'left', width: '100%' }}>
          <span className="set-tx"><b>{it.title}</b><small>{STATUS[it.status]} · {it.author_name || it.author_username} · {when(it.created_at)} · {tab === 'decision' ? 'Votes/entries' : tab === 'help' ? 'Answers' : (tab === 'project' || tab === 'collab') ? 'Activity' : 'Entries'}: {String(it.entries)}{it.visibility === 'private' ? ' · Private' : ''}</small></span><span className="hub-cat-go">›</span>
        </button>))}
    </div>
  );
}

export function CommunityItem({ id }) {
  const s = useStore(); const user = me(s);
  const [d, setD] = useState(null); const [err, setErr] = useState(''); const [text, setText] = useState(''); const [busy, setBusy] = useState(false); const [resp, setResp] = useState('');
  const load = useCallback(() => api.commGet(id).then(setD).catch((e) => setErr(e.message || 'Not found')), [id]);
  useEffect(() => { if (user?.cloud) load(); }, [user?.cloud, load]);
  const run = async (fn, ok) => { if (busy) return; setBusy(true); try { await fn(); if (ok) toast(ok); await load(); } catch (x) { toast(x.message); } setBusy(false); };
  if (!user?.cloud) return <div className="stack"><Head title="Community" /><Empty title="Online account needed" text="Please log in to an online FYNZA account." /></div>;
  if (err) return <div className="stack"><Head title="Community" /><Empty title="Not available" text={err} /></div>;
  if (!d) return <div className="stack"><Head title="Community" /><small className="muted pad">Loading…</small></div>;
  const it = d.item; const kind = it.kind; const mine = it.mine; const open = it.status === 'open';
  const votes = d.votes || {}; const total = Object.values(votes).reduce((a, b) => a + Number(b), 0);
  const options = kind === 'decision' ? (it.meta?.options || []) : [];
  const link = it.meta?.link && safeLink(it.meta.link);
  const answers = d.entries.filter((e) => e.kind === 'answer'); const updates = d.entries.filter((e) => e.kind === 'update');
  const members = d.entries.filter((e) => e.kind === 'join');
  return (
    <div className="stack">
      <Head title={TABS[kind].name} />
      <section className="card pad stack">
        <h3>{it.title}</h3>
        <small className="muted">{STATUS[it.status]} · by {it.author_name || it.author_username} · {when(it.created_at)}{it.visibility === 'private' ? ' · Private' : ''}</small>
        {it.body && <p style={{ whiteSpace: 'pre-wrap' }}>{it.body}</p>}
        {link && <a className="btn ghost sm" href={link} target="_blank" rel="noopener noreferrer nofollow">Open link ↗</a>}
        {mine && <div className="row gap"><button className="btn ghost sm" disabled={busy} onClick={() => { if (window.confirm('Delete this for everyone?')) run(async () => { await api.commDelete(id); window.history.back(); }); }}>Delete</button></div>}
      </section>

      {kind === 'decision' && <section className="card pad stack"><h4 className="hub-h">{open ? 'Vote' : 'Result'}</h4>
        {options.map((o, i) => { const n = Number(votes[i] || 0); const pct = total ? Math.round(n * 100 / total) : 0; return (
          <button key={i} className={'set-row' + (d.my_vote === i ? ' on' : '')} disabled={busy || !open} onClick={() => run(() => api.commAdd(id, 'vote', '', i), 'Vote saved')} style={{ display: 'block', textAlign: 'left' }}>
            <span className="row gap"><b className="grow">{d.my_vote === i ? '✓ ' : ''}{o}</b><small>{n} · {pct}%</small></span>
            <span style={{ display: 'block', height: 6, borderRadius: 3, background: 'rgba(37,99,235,.15)', marginTop: 6 }}><span style={{ display: 'block', height: 6, borderRadius: 3, width: pct + '%', background: '#2563EB' }} /></span>
          </button>); })}
        <small className="muted">{total} {total === 1 ? 'vote' : 'votes'}{open ? '. You can change your vote until it is closed.' : ''}</small>
        {!open && <p><b>Outcome:</b> {it.meta?.outcome || '—'}{it.meta?.tie ? ' (tie)' : ''}{it.responsible_name ? <><br /><b>Responsible:</b> {it.responsible_name}</> : null}</p>}
        {mine && open && <div className="stack"><input className="input" placeholder="Who is responsible? (their @username, optional)" value={resp} onChange={(e) => setResp(e.target.value)} aria-label="Responsible username" />
          <button className="btn primary" disabled={busy || total === 0} onClick={() => run(async () => { let rid = null; const u = resp.trim().replace(/^@/, ''); if (u) { const p = await rest('profiles?select=id&username=eq.' + encodeURIComponent(u.toLowerCase())); if (!p?.[0]) throw new Error('No user @' + u); rid = p[0].id; } await api.commSetStatus(id, 'passed', rid); }, 'Decision recorded')}>Close vote and record result</button></div>}
      </section>}

      {kind === 'help' && <section className="card pad stack"><h4 className="hub-h">Answers ({answers.length})</h4>
        {answers.length === 0 && <small className="muted">No answers yet.</small>}
        {answers.map((a) => <div key={a.id} className="card pad"><p style={{ whiteSpace: 'pre-wrap' }}>{a.body}</p><small className="muted">{a.accepted ? '✓ Best answer · ' : ''}{a.author_name || a.author_username} · {when(a.created_at)}</small>
          {mine && open && <div><button className="btn ghost sm" disabled={busy} onClick={() => run(() => api.commAccept(id, a.id), 'Marked solved')}>Accept this answer</button></div>}</div>)}
        {open && <form className="stack" onSubmit={(e) => { e.preventDefault(); run(async () => { await api.commAdd(id, 'answer', text); setText(''); }, 'Answer posted'); }}>
          <textarea className="input" rows={3} maxLength={2000} placeholder="Write your answer" value={text} onChange={(e) => setText(e.target.value)} aria-label="Your answer" />
          <button className="btn primary" disabled={busy || text.trim().length < 2}>Post answer</button></form>}
        {mine && open && <button className="btn ghost sm" disabled={busy} onClick={() => run(() => api.commSetStatus(id, 'closed'), 'Closed')}>Close without an answer</button>}
        <small className="muted">Please do not trust health, legal or money answers from strangers as certain facts.</small>
      </section>}

      {(kind === 'project' || kind === 'collab') && <section className="card pad stack"><h4 className="hub-h">{kind === 'collab' ? 'Collaborators' : 'Team'} ({Number(d.members)} joined)</h4>
        {!mine && open && (d.joined ? <button className="btn ghost" disabled={busy} onClick={() => run(() => api.commLeave(id), 'You left')}>Leave project</button> : <button className="btn primary" disabled={busy} onClick={() => run(() => api.commAdd(id, 'join'), 'You joined')}>Join</button>)}
        {members.length > 0 && <small className="muted">{members.map((m) => m.author_name || m.author_username).join(', ')}</small>}
        <h4 className="hub-h">Progress updates</h4>
        {updates.length === 0 && <small className="muted">No updates yet.</small>}
        {updates.map((u) => <div key={u.id} className="card pad"><p style={{ whiteSpace: 'pre-wrap' }}>{u.body}</p><small className="muted">{u.author_name || u.author_username} · {when(u.created_at)}</small></div>)}
        {open && (mine || d.joined) && <form className="stack" onSubmit={(e) => { e.preventDefault(); run(async () => { await api.commAdd(id, 'update', text); setText(''); }, 'Update posted'); }}>
          <textarea className="input" rows={2} maxLength={2000} placeholder="Share progress with the team" value={text} onChange={(e) => setText(e.target.value)} aria-label="Progress update" />
          <button className="btn primary" disabled={busy || text.trim().length < 2}>Post update</button></form>}
        {mine && open && <button className="btn ghost sm" disabled={busy} onClick={() => run(() => api.commSetStatus(id, 'done'), 'Marked done')}>Mark done</button>}
      </section>}
    </div>
  );
}
