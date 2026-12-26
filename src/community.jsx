import { useCallback, useEffect, useState } from 'react';
import { useStore, me } from './store.js';
import { Empty, toast, go } from './ui.jsx';
import * as api from './cloud.js';
import { rest, callFunction } from './supabase.js';
import { HubDetail, HUB_KINDS } from './hubs2.jsx';

const Head = ({ title }) => <div className="page-head"><button className="icon-btn" aria-label="Back" onClick={() => window.history.back()}>←</button><h1>{title}</h1><div /></div>;

const TABS = {
  help: { name: 'Help', title: 'Community Help Network', about: 'Ask a question or a favour. Anyone can answer. You pick the best answer and mark it solved. Good for public knowledge sharing too.', titlePh: 'Your question, for example: How do I start learning Python?', bodyPh: 'More detail (optional)', btn: 'Ask for help', empty: 'No questions yet. Be the first to ask.' },
  decision: { name: 'Decisions', title: 'Community Decisions', about: 'Put a choice to a vote. People vote once (they can change it until you close it). When you close it, the result and the person responsible are recorded.', titlePh: 'The decision, for example: Which day for our meetup?', bodyPh: 'Why this decision matters (optional)', btn: 'Start a vote', empty: 'No decisions yet.' },
  project: { name: 'Projects', title: 'Community Projects', about: 'Start a project and let others join. Members and the owner post progress updates. The owner marks it done.', titlePh: 'Project name, for example: Clean-up our park', bodyPh: 'What is the goal? What help do you need?', btn: 'Start a project', empty: 'No projects yet.' },
  collab: { name: 'Collab', title: 'Creator Collaboration', about: 'Looking for someone to create with? Post what you want to make and what skills you need. Others join, and everyone posts their contributions. The owner is credited as the starter and every contributor is listed.', titlePh: 'Collab idea, for example: Short film about our city', bodyPh: 'Who do you need? (editor, singer, writer…) and how will credit be shared?', btn: 'Post collab', empty: 'No collabs yet.' },
  debate: { name: 'Debate', title: 'Debate Arena', about: 'Pick a topic. People post arguments For or Against. Be respectful: argue about ideas, not people. Report abuse from the menu.', titlePh: 'A question to debate, for example: Should schools start later?', bodyPh: 'Background or rules for the debate (optional)', btn: 'Start a debate', empty: 'No debates yet.' },
  skill: { name: 'Skills', title: 'Skill Exchange', about: 'Offer a skill you can teach, or ask for one you want to learn. People reply in the thread. Never share passwords or pay a stranger in advance.', titlePh: 'For example: I can teach Excel basics', bodyPh: 'Level, how you can help, when you are free', btn: 'Post to exchange', empty: 'Nothing posted yet.' },
  request: { name: 'Requests', title: 'Feature Requests', about: 'Suggest something FYNZA should get. Others tap “I want this too” so the most wanted ideas are easy to see. Requests are ideas, not promises.', titlePh: 'For example: Dark mode schedule', bodyPh: 'What problem would it solve?', btn: 'Send request', empty: 'No requests yet.' },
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
  const [summary, setSummary] = useState(''); const [d, setD] = useState(null); const [err, setErr] = useState(''); const [text, setText] = useState(''); const [busy, setBusy] = useState(false); const [resp, setResp] = useState('');
  const load = useCallback(() => api.commGet(id).then(setD).catch((e) => setErr(e.message || 'Not found')), [id]);
  useEffect(() => { if (user?.cloud) load(); }, [user?.cloud, load]);
  const run = async (fn, ok) => { if (busy) return; setBusy(true); try { await fn(); if (ok) toast(ok); await load(); } catch (x) { toast(x.message); } setBusy(false); };
  if (!user?.cloud) return <div className="stack"><Head title="Community" /><Empty title="Online account needed" text="Please log in to an online FYNZA account." /></div>;
  if (err) return <div className="stack"><Head title="Community" /><Empty title="Not available" text={err} /></div>;
  if (!d) return <div className="stack"><Head title="Community" /><small className="muted pad">Loading…</small></div>;
  const it = d.item; const kind = it.kind; const mine = it.mine; const open = it.status === 'open';
  if (HUB_KINDS.includes(kind)) return <HubDetail d={d} id={id} load={load} />;
  const thread = kind === 'help' && !!it.group_id;
  const votes = d.votes || {}; const total = Object.values(votes).reduce((a, b) => a + Number(b), 0);
  const options = kind === 'decision' ? (it.meta?.options || []) : [];
  const link = it.meta?.link && safeLink(it.meta.link);
  const answers = d.entries.filter((e) => e.kind === 'answer'); const updates = d.entries.filter((e) => e.kind === 'update');
  const members = d.entries.filter((e) => e.kind === 'join');
  return (
    <div className="stack">
      <Head title={thread ? 'Thread' : TABS[kind]?.name || { gtask: 'Task', gnote: 'Shared note', gmeeting: 'Meeting' }[kind] || 'Item'} />
      <section className="card pad stack">
        <h3>{it.title}</h3>
        <small className="muted">{STATUS[it.status]} · by {it.author_name || it.author_username} · {when(it.created_at)}{it.visibility === 'private' ? ' · Private' : ''}</small>
        {it.body && <p style={{ whiteSpace: 'pre-wrap' }}>{it.body}</p>}
        {link && <a className="btn ghost sm" href={link} target="_blank" rel="noopener noreferrer nofollow">Open link ↗</a>}
        {(mine || it.staff) && <div className="row gap"><button className="btn ghost sm" disabled={busy} onClick={() => { if (window.confirm('Delete this for everyone?')) run(async () => { await api.commDelete(id); window.history.back(); }); }}>Delete</button></div>}
      </section>

      {(kind === 'gtask' || kind === 'gnote' || kind === 'gmeeting') && <section className="card pad stack">
        {kind === 'gtask' && <><div><b>Status:</b> {STATUS[it.status]}{it.responsible_name ? <> · <b>Responsible:</b> {it.responsible_name}</> : ' · No one responsible yet'}</div>
          <input className="input" placeholder="Make someone responsible (their @username, must be in the group)" value={resp} onChange={(e) => setResp(e.target.value)} aria-label="Responsible username" />
          <div className="row gap"><button className="btn ghost sm" disabled={busy || !resp.trim()} onClick={() => run(async () => { const u = resp.trim().replace(/^@/, '').toLowerCase(); const p = await rest('profiles?select=id&username=eq.' + encodeURIComponent(u)); if (!p?.[0]) throw new Error('No user @' + u); await api.commSetStatus(id, it.status, p[0].id); setResp(''); }, 'Assigned')}>Assign</button>
            <button className="btn primary sm" disabled={busy} onClick={() => run(() => api.commSetStatus(id, open ? 'done' : 'open'), open ? 'Marked done' : 'Reopened')}>{open ? 'Mark done' : 'Reopen'}</button></div></>}
        <h4 className="hub-h">{kind === 'gtask' ? 'Comments' : kind === 'gmeeting' ? 'Meeting notes & action items' : 'Edits and additions'}</h4>
        {updates.length === 0 && <small className="muted">Nothing yet.</small>}
        {updates.map((u) => <div key={u.id} className="card pad"><p style={{ whiteSpace: 'pre-wrap' }}>{u.body}</p><small className="muted">{u.author_name || u.author_username} · {when(u.created_at)}</small></div>)}
        {(open || kind === 'gnote') && <form className="stack" onSubmit={(e) => { e.preventDefault(); run(async () => { await api.commAdd(id, 'update', text); setText(''); }, 'Added'); }}>
          <textarea className="input" rows={3} maxLength={2000} placeholder={kind === 'gmeeting' ? 'Add a note, decision or action item' : 'Write here'} value={text} onChange={(e) => setText(e.target.value)} aria-label="Add text" /><button className="btn primary" disabled={busy || text.trim().length < 2}>Add</button></form>}
        {kind === 'gmeeting' && <><button className="btn ghost" disabled={busy || (!it.body && updates.length === 0)} onClick={() => run(async () => { const all = [it.title, it.body, ...updates.map((u) => u.body)].filter(Boolean).join('\n'); const r = await callFunction('ai-chat', { provider: 'gemini', mode: 'meeting', messages: [{ role: 'user', content: all.slice(0, 5500) }] }); setSummary(String(r.text || '')); })}>Summarise with AI</button>
          {summary && <div className="card pad"><b>AI summary</b><p style={{ whiteSpace: 'pre-wrap' }}>{summary}</p><small className="muted">Made by AI from the notes above. Check it before you rely on it. It is not saved.</small></div>}
          {open && mine && <button className="btn ghost sm" disabled={busy} onClick={() => run(() => api.commSetStatus(id, 'done'), 'Meeting closed')}>Close meeting</button>}</>}
      </section>}

      {kind === 'debate' && <section className="card pad stack"><h4 className="hub-h">Arguments ({answers.length})</h4>
        <div className="row gap"><b className="grow">For: {answers.filter((a) => a.choice === 0).length}</b><b>Against: {answers.filter((a) => a.choice === 1).length}</b></div>
        {answers.map((a) => <div key={a.id} className="card pad"><small><b>{a.choice === 0 ? '👍 For' : '👎 Against'}</b> · {a.author_name || a.author_username} · {when(a.created_at)}</small><p style={{ whiteSpace: 'pre-wrap' }}>{a.body}</p></div>)}
        {open && <form className="stack" onSubmit={(e) => e.preventDefault()}><textarea className="input" rows={3} maxLength={2000} placeholder="Your argument. Give a reason." value={text} onChange={(e) => setText(e.target.value)} aria-label="Argument" />
          <div className="row gap"><button type="button" className="btn primary grow" disabled={busy || text.trim().length < 2} onClick={() => run(async () => { await api.commAdd(id, 'answer', text, 0); setText(''); }, 'Posted')}>Post For</button><button type="button" className="btn ghost grow" disabled={busy || text.trim().length < 2} onClick={() => run(async () => { await api.commAdd(id, 'answer', text, 1); setText(''); }, 'Posted')}>Post Against</button></div></form>}
        {mine && open && <button className="btn ghost sm" disabled={busy} onClick={() => run(() => api.commSetStatus(id, 'closed'), 'Debate closed')}>Close debate</button>}
      </section>}

      {kind === 'request' && <section className="card pad stack"><h4 className="hub-h">{Number(d.members)} {Number(d.members) === 1 ? 'person wants' : 'people want'} this</h4>
        {d.joined ? <button className="btn ghost" disabled={busy} onClick={() => run(() => api.commLeave(id), 'Removed')}>✓ I want this too (tap to undo)</button> : <button className="btn primary" disabled={busy} onClick={() => run(() => api.commAdd(id, 'join'), 'Thanks')}>I want this too</button>}
        <small className="muted">Status: {STATUS[it.status]}. The FYNZA team reads requests but cannot promise a date.</small></section>}

      {kind === 'decision' && <section className="card pad stack"><h4 className="hub-h">{open ? 'Vote' : 'Result'}</h4>
        {options.map((o, i) => { const n = Number(votes[i] || 0); const pct = total ? Math.round(n * 100 / total) : 0; return (
          <button key={i} className={'set-row' + (d.my_vote === i ? ' on' : '')} disabled={busy || !open} onClick={() => run(() => api.commAdd(id, 'vote', '', i), 'Vote saved')} style={{ display: 'block', textAlign: 'left' }}>
            <span className="row gap"><b className="grow">{d.my_vote === i ? '✓ ' : ''}{o}</b><small>{n} · {pct}%</small></span>
            <span style={{ display: 'block', height: 6, borderRadius: 3, background: 'rgba(37,99,235,.15)', marginTop: 6 }}><span style={{ display: 'block', height: 6, borderRadius: 3, width: pct + '%', background: '#2563EB' }} /></span>
          </button>); })}
        <small className="muted">{total} {total === 1 ? 'vote' : 'votes'}{open ? '. You can change your vote until it is closed.' : ''}</small>
        {!open && <p><b>Outcome:</b> {it.meta?.outcome || '—'}{it.meta?.tie ? ' (tie)' : ''}{it.responsible_name ? <><br /><b>Responsible:</b> {it.responsible_name}</> : null}</p>}
        {(mine || it.staff) && open && <div className="stack"><input className="input" placeholder="Who is responsible? (their @username, optional)" value={resp} onChange={(e) => setResp(e.target.value)} aria-label="Responsible username" />
          <button className="btn primary" disabled={busy || total === 0} onClick={() => run(async () => { let rid = null; const u = resp.trim().replace(/^@/, ''); if (u) { const p = await rest('profiles?select=id&username=eq.' + encodeURIComponent(u.toLowerCase())); if (!p?.[0]) throw new Error('No user @' + u); rid = p[0].id; } await api.commSetStatus(id, 'passed', rid); }, 'Decision recorded')}>Close vote and record result</button></div>}
      </section>}

      {(kind === 'help' || kind === 'skill') && <section className="card pad stack"><h4 className="hub-h">{kind === 'skill' || thread ? 'Replies' : 'Answers'} ({answers.length})</h4>
        {answers.length === 0 && <small className="muted">{thread ? 'No replies yet.' : 'No answers yet.'}</small>}
        {answers.map((a) => <div key={a.id} className="card pad"><p style={{ whiteSpace: 'pre-wrap' }}>{a.body}</p><small className="muted">{a.accepted ? '✓ Best answer · ' : ''}{a.author_name || a.author_username} · {when(a.created_at)}</small>
          {mine && open && kind === 'help' && !thread && <div><button className="btn ghost sm" disabled={busy} onClick={() => run(() => api.commAccept(id, a.id), 'Marked solved')}>Accept this answer</button></div>}</div>)}
        {open && <form className="stack" onSubmit={(e) => { e.preventDefault(); run(async () => { await api.commAdd(id, 'answer', text); setText(''); }, thread ? 'Reply posted' : 'Answer posted'); }}>
          <textarea className="input" rows={3} maxLength={2000} placeholder={thread ? 'Write a reply' : 'Write your answer'} value={text} onChange={(e) => setText(e.target.value)} aria-label={thread ? 'Your reply' : 'Your answer'} />
          <button className="btn primary" disabled={busy || text.trim().length < 2}>{thread ? 'Post reply' : 'Post answer'}</button></form>}
        {mine && open && <button className="btn ghost sm" disabled={busy} onClick={() => run(() => api.commSetStatus(id, 'closed'), 'Closed')}>{thread ? 'Close thread' : 'Close without an answer'}</button>}
        {!thread && <small className="muted">Please do not trust health, legal or money answers from strangers as certain facts.</small>}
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


// ---------- Group workspace: tasks, decisions, shared notes, meetings (members only) ----------
const WS = { gtask: ['Tasks', 'Task title', 'Details (optional)'], decision: ['Decisions', 'The decision to make', 'Why it matters (optional)'], gnote: ['Notes', 'Note title', 'Start writing'], gmeeting: ['Meetings', 'Meeting title and date', 'Agenda: what will you talk about?'], board: ['Boards', 'Board name', 'What is this board for? (optional)'], help: ['Threads', 'Topic to discuss', 'Start the discussion'] };
export function GroupWorkspace({ groupId }) {
  const [kind, setKind] = useState('gtask'); const [list, setList] = useState(null); const [err, setErr] = useState(''); const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(''); const [body, setBody] = useState(''); const [opts, setOpts] = useState(['', '']); const [busy, setBusy] = useState(false);
  const load = useCallback(() => { setList(null); setErr(''); api.commList(kind, 'all', null, groupId).then(setList).catch((e) => { setList([]); setErr(e.message || 'Could not load'); }); }, [kind, groupId]);
  useEffect(() => { load(); }, [load]);
  const create = async (e) => {
    e.preventDefault(); if (busy) return; setBusy(true);
    try { const id = await api.commCreate(kind, title, body, kind === 'decision' ? { options: opts.map((o) => o.trim()).filter(Boolean) } : {}, 'public', groupId); setTitle(''); setBody(''); setOpts(['', '']); setOpen(false); go('#/community/' + id); }
    catch (x) { toast(x.message); }
    setBusy(false);
  };
  return (
    <div className="stack">
      <p className="muted pad">A shared space for this group. Only group members can see or change anything here.</p>
      <div className="circle-chips">{Object.keys(WS).map((k) => <button key={k} className={'chip' + (kind === k ? ' on' : '')} onClick={() => { setKind(k); setOpen(false); }}>{WS[k][0]}</button>)}</div>
      <div className="row gap"><span className="grow" /><button className="btn primary sm" onClick={() => setOpen(!open)}>{open ? 'Cancel' : '+ New'}</button></div>
      {open && <form className="card pad stack" onSubmit={create}><input className="input" placeholder={WS[kind][1]} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Title" /><textarea className="input" rows={3} maxLength={3000} placeholder={WS[kind][2]} value={body} onChange={(e) => setBody(e.target.value)} aria-label="Details" />
        {kind === 'decision' && <>{opts.map((o, i) => <input key={i} className="input" placeholder={'Option ' + (i + 1)} maxLength={60} value={o} onChange={(e) => setOpts(opts.map((x, j) => j === i ? e.target.value : x))} aria-label={'Option ' + (i + 1)} />)}{opts.length < 6 && <button type="button" className="btn ghost sm" onClick={() => setOpts([...opts, ''])}>+ Add option</button>}</>}
        <button className="btn primary" disabled={busy || title.trim().length < 2 || (kind === 'decision' && opts.filter((o) => o.trim()).length < 2)}>Create</button></form>}
      {err && <small className="muted pad">{err}</small>}
      {list === null ? <small className="muted pad">Loading…</small> : list.length === 0 ? <Empty title={'No ' + WS[kind][0].toLowerCase() + ' yet'} text="Tap + New to add one." /> : list.map((it) => (
        <button key={it.id} className="card pad set-row" onClick={() => go('#/community/' + it.id)} style={{ textAlign: 'left', width: '100%' }}><span className="set-tx"><b>{it.title}</b><small>{STATUS[it.status]} · {it.author_name || it.author_username} · {when(it.created_at)} · {String(it.entries)} {kind === 'decision' ? 'responses' : 'entries'}</small></span><span className="hub-cat-go">›</span></button>))}
    </div>
  );
}
