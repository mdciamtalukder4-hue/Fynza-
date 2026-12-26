import { useCallback, useEffect, useState } from 'react';
import { useStore, me, report, openChatOnline } from './store.js';
import { Empty, toast, go } from './ui.jsx';
import * as api from './cloud.js';

// =====================================================================
// Courses, Book Club, Boards, Expert Directory.
// Everything here is written by FYNZA members themselves. Nothing is pre-filled and FYNZA does not check or certify it.
// Data lives in the community tables (database v68); all rules are enforced on the server.
// =====================================================================
const Head = ({ title }) => <div className="page-head"><button className="icon-btn" aria-label="Back" onClick={() => window.history.back()}>←</button><h1>{title}</h1><div /></div>;
const when = (t) => { try { return new Date(t).toLocaleDateString(); } catch { return ''; } };
const safeHttps = (u) => { try { const x = new URL(u); return x.protocol === 'https:' ? x.href : null; } catch { return null; } };
const who = (x) => x.author_name || x.author_username || 'Someone';

export const HUB_KINDS = ['course', 'bookclub', 'board', 'expert'];
const TAB = { course: 'courses', bookclub: 'bookclubs', board: 'boards', expert: 'experts' };
const LEVEL = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' };
const CFG = {
  course: { name: 'Courses', title: 'Community Courses', btn: 'Create a course', empty: 'No courses yet.',
    about: 'Members teach what they know. A course is a list of lessons. Enrol to tick lessons off and see your progress. FYNZA does not check courses and gives no certificates.',
    titlePh: 'Course name, for example: Excel for beginners', bodyPh: 'What will people learn? Who is it for?', searchPh: 'Search courses' },
  bookclub: { name: 'Book Club', title: 'Book Clubs', btn: 'Start a club', empty: 'No book clubs yet.',
    about: 'Read one book together. Join a club to join the talk and see the reading plan. The host sets the pace and the next meeting.',
    titlePh: 'Club name, for example: Sunday readers', bodyPh: 'How does your club work? Who is welcome?', searchPh: 'Search by club, book or writer' },
  board: { name: 'Boards', title: 'Collaboration Boards', btn: 'Create a board', empty: 'No boards yet.',
    about: 'A simple board with 2 to 5 columns and cards. Everyone on the board can add cards and move them between columns. Public boards can be joined; private boards are only for you. Boards in a group are for the group members.',
    titlePh: 'Board name, for example: Event plan', bodyPh: 'What is this board for? (optional)', searchPh: 'Search boards' },
  expert: { name: 'Experts', title: 'Expert Directory', btn: 'List myself', empty: 'Nobody has listed themselves yet.',
    about: 'Members say what they are good at. This is self-declared: FYNZA has not checked anyone\'s qualifications. Other members can endorse a person they know. For health, legal or money matters, see a real professional.',
    titlePh: 'Headline, for example: Spreadsheet and data helper', bodyPh: 'What can you help with? Your experience, in your own words', searchPh: 'Search by name or field' },
};
const DETAIL_NOTE = {
  course: 'Made by a FYNZA member. FYNZA has not checked this course and gives no certificates.',
  bookclub: 'A club run by a FYNZA member. Be kind in the talk. Report abuse with the Report button.',
  board: 'Everyone on the board can add and move cards.',
  expert: 'Self-declared. FYNZA has not checked this person\'s qualifications. Endorsements come from other FYNZA members and are not a guarantee.',
};

// ---------- form fields (shared by create and edit) ----------
function buildMeta(kind, f) {
  const t = (v) => String(v || '').trim();
  if (kind === 'course') { const m = {}; if (t(f.topic)) m.topic = t(f.topic).slice(0, 60); if (f.level) m.level = f.level; return m; }
  if (kind === 'bookclub') {
    if (t(f.book).length < 2) return 'Write the book title.';
    const m = { book: t(f.book).slice(0, 120) }; if (t(f.writer)) m.writer = t(f.writer).slice(0, 80); if (t(f.pace)) m.pace = t(f.pace).slice(0, 60); if (t(f.next)) m.next = t(f.next).slice(0, 120); return m;
  }
  if (kind === 'board') {
    const cols = t(f.columns).split(',').map((c) => c.trim().slice(0, 24)).filter(Boolean);
    if (cols.length < 2 || cols.length > 5) return 'A board needs 2 to 5 columns, separated by commas.';
    return { columns: cols };
  }
  if (kind === 'expert') {
    if (t(f.field).length < 2) return 'Write your field, for example: Excel, Guitar, Law.';
    const m = { field: t(f.field).slice(0, 60) }; if (t(f.languages)) m.languages = t(f.languages).slice(0, 60); if (t(f.availability)) m.availability = t(f.availability).slice(0, 60);
    if (t(f.link)) { const l = safeHttps(t(f.link)); if (!l || l.length > 200) return 'The link must start with https://'; m.link = l; }
    return m;
  }
  return {};
}

function HubForm({ kind, init, busy, onSubmit, onCancel, label }) {
  const m = init?.meta || {};
  const [title, setTitle] = useState(init?.title || ''); const [body, setBody] = useState(init?.body || '');
  const [f, setF] = useState({ topic: m.topic || '', level: m.level || '', book: m.book || '', writer: m.writer || '', pace: m.pace || '', next: m.next || '', field: m.field || '', languages: m.languages || '', availability: m.availability || '', link: m.link || '', columns: (m.columns || ['To do', 'Doing', 'Done']).join(', ') });
  const [priv, setPriv] = useState(false);
  const C = CFG[kind]; const on = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = (e) => { e.preventDefault(); const meta = buildMeta(kind, f); if (typeof meta === 'string') return toast(meta); onSubmit({ title: title.trim(), body, meta, priv }); };
  return (
    <form className="card pad stack" onSubmit={submit}>
      <input className="input" placeholder={C.titlePh} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Title" />
      {kind === 'course' && <>
        <input className="input" placeholder="Topic (optional), for example: Maths" maxLength={60} value={f.topic} onChange={on('topic')} aria-label="Topic" />
        <select className="input" value={f.level} onChange={on('level')} aria-label="Level"><option value="">Level (optional)</option>{Object.keys(LEVEL).map((k) => <option key={k} value={k}>{LEVEL[k]}</option>)}</select></>}
      {kind === 'bookclub' && <>
        <input className="input" placeholder="Book title" maxLength={120} value={f.book} onChange={on('book')} aria-label="Book title" />
        <input className="input" placeholder="Writer (optional)" maxLength={80} value={f.writer} onChange={on('writer')} aria-label="Writer" />
        <input className="input" placeholder="Pace, for example: 2 chapters a week" maxLength={60} value={f.pace} onChange={on('pace')} aria-label="Reading pace" />
        <input className="input" placeholder="Next meeting, for example: Saturday 8 pm" maxLength={120} value={f.next} onChange={on('next')} aria-label="Next meeting" /></>}
      {kind === 'board' && <input className="input" placeholder="Columns, separated by commas" maxLength={140} value={f.columns} onChange={on('columns')} aria-label="Columns" disabled={!!init} />}
      {kind === 'board' && init && <small className="muted">Columns cannot be changed after the board is made.</small>}
      {kind === 'expert' && <>
        <input className="input" placeholder="Your field, for example: Excel and data" maxLength={60} value={f.field} onChange={on('field')} aria-label="Field" />
        <input className="input" placeholder="Languages (optional)" maxLength={60} value={f.languages} onChange={on('languages')} aria-label="Languages" />
        <input className="input" placeholder="When are you free? (optional)" maxLength={60} value={f.availability} onChange={on('availability')} aria-label="Availability" />
        <input className="input" placeholder="Link to your work (optional, https://…)" maxLength={200} value={f.link} onChange={on('link')} aria-label="Link" /></>}
      <textarea className="input" rows={3} placeholder={C.bodyPh} maxLength={3000} value={body} onChange={(e) => setBody(e.target.value)} aria-label="Details" />
      {kind === 'board' && !init && <label className="row gap"><input type="checkbox" checked={priv} onChange={(e) => setPriv(e.target.checked)} /> <span>Private: only I can see it</span></label>}
      <div className="row gap"><button className="btn primary grow" disabled={busy || title.trim().length < 2}>{label}</button>{onCancel && <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>}</div>
    </form>
  );
}

// ---------- list page: #/hub/courses | bookclubs | boards | experts ----------
export function Hub({ arg }) {
  const kind = Object.keys(TAB).find((k) => TAB[k] === arg) || 'course';
  const s = useStore(); const user = me(s); const C = CFG[kind];
  const [scope, setScope] = useState('all'); const [list, setList] = useState(null); const [err, setErr] = useState(''); const [open, setOpen] = useState(false);
  const [q, setQ] = useState(''); const [applied, setApplied] = useState(''); const [busy, setBusy] = useState(false); const [mineExpert, setMineExpert] = useState(null);
  const load = useCallback(() => {
    setList(null); setErr('');
    const p = applied ? api.commSearch(kind, applied) : api.commList(kind, scope === 'mine' ? 'mine' : 'all');
    p.then(setList).catch((e) => { setList([]); setErr(e.message || 'Could not load'); });
  }, [kind, scope, applied]);
  useEffect(() => { if (user?.cloud) load(); }, [user?.cloud, load]);
  useEffect(() => { if (user?.cloud && kind === 'expert') api.commList('expert', 'mine').then((r) => setMineExpert(r[0] || false)).catch(() => setMineExpert(false)); }, [user?.cloud, kind]);
  if (!user?.cloud) return <div className="stack"><Head title={C.name} /><Empty title="Online account needed" text="These pages are shared with other people, so they need an online FYNZA account." /></div>;
  const create = async ({ title, body, meta, priv }) => {
    if (busy) return; setBusy(true);
    try { const id = await api.commCreate(kind, title, body, meta, priv ? 'private' : 'public'); setOpen(false); toast('Saved'); go('#/community/' + id); }
    catch (x) { toast(x.message); }
    setBusy(false);
  };
  const search = (e) => { e.preventDefault(); const t = q.trim(); if (t.length === 0) { setApplied(''); return; } if (t.length < 2) return toast('Type at least 2 letters.'); setApplied(t); };
  const line = (it) => {
    const m = it.meta || {}; const n = Number(it.entries);
    if (kind === 'course') return [LEVEL[m.level], m.topic, n + (n === 1 ? ' lesson' : ' lessons')].filter(Boolean).join(' · ');
    if (kind === 'bookclub') return [m.book ? m.book + (m.writer ? ' by ' + m.writer : '') : '', n + (n === 1 ? ' member' : ' members')].filter(Boolean).join(' · ');
    if (kind === 'board') return [(m.columns || []).join(' / '), n + (n === 1 ? ' card' : ' cards'), it.visibility === 'private' ? 'Private' : ''].filter(Boolean).join(' · ');
    return [m.field, n + (n === 1 ? ' endorsement' : ' endorsements')].join(' · ');
  };
  return (
    <div className="stack">
      <Head title={C.name} />
      <div className="circle-chips">{Object.keys(TAB).map((k) => <button key={k} className={'chip' + (kind === k ? ' on' : '')} onClick={() => go('#/hub/' + TAB[k])}>{CFG[k].name}</button>)}</div>
      <section className="card pad stack"><h4 className="hub-h">{C.title}</h4><p className="muted">{C.about}</p>
        <div className="row gap"><button className={'chip' + (scope === 'all' && !applied ? ' on' : '')} onClick={() => { setScope('all'); setApplied(''); setQ(''); }}>Everyone</button><button className={'chip' + (scope === 'mine' && !applied ? ' on' : '')} onClick={() => { setScope('mine'); setApplied(''); setQ(''); }}>Mine</button><span className="grow" />
          {kind === 'expert' && mineExpert ? <button className="btn primary sm" onClick={() => go('#/community/' + mineExpert.id)}>My listing</button> : <button className="btn primary sm" onClick={() => setOpen(!open)}>{open ? 'Cancel' : '+ New'}</button>}</div>
        <form className="row gap" onSubmit={search}><input className="input grow" placeholder={C.searchPh} maxLength={60} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" /><button className="btn ghost sm">Search</button>{applied && <button type="button" className="btn ghost sm" onClick={() => { setApplied(''); setQ(''); }}>Clear</button>}</form>
      </section>
      {open && <HubForm kind={kind} busy={busy} onSubmit={create} onCancel={() => setOpen(false)} label={C.btn} />}
      {err && <small className="muted pad">{err}</small>}
      {applied && <small className="muted pad">Results for “{applied}”</small>}
      {list === null ? <small className="muted pad">Loading…</small> : list.length === 0 ? <Empty title={applied ? 'Nothing found' : C.empty} text={applied ? 'Try another word.' : 'Tap + New to add one.'} /> : list.map((it) => (
        <button key={it.id} className="card pad set-row" onClick={() => go('#/community/' + it.id)} style={{ textAlign: 'left', width: '100%' }}>
          <span className="set-tx"><b>{it.title}</b><small>{line(it)}</small><small>{who(it)} · {when(it.created_at)}{it.status !== 'open' ? ' · Closed' : ''}</small></span><span className="hub-cat-go">›</span>
        </button>))}
    </div>
  );
}

// ---------- detail page (CommunityItem hands over here for these four kinds) ----------
const REASONS = ['Spam or advertising', 'Fake or misleading', 'Abuse or hate', 'Something else'];

export function HubDetail({ d, id, load }) {
  const s = useStore(); const user = me(s);
  const [busy, setBusy] = useState(false); const [editing, setEditing] = useState(false); const [rep, setRep] = useState(false);
  const [text, setText] = useState(''); const [title, setTitle] = useState(''); const [talk, setTalk] = useState(''); const [lt, setLt] = useState(''); const [drafts, setDrafts] = useState({});
  const it = d.item; const kind = it.kind; const mine = it.mine; const open = it.status === 'open'; const m = it.meta || {};
  const entries = d.entries || []; const joined = !!d.joined;
  const run = async (fn, ok) => { if (busy) return; setBusy(true); try { await fn(); if (ok) toast(ok); await load(); } catch (x) { toast(x.message || 'Something went wrong'); } setBusy(false); };
  const sendReport = async (reason) => { setRep(false); const ok = await report('user', it.author_id, 'Community ' + kind + ' ' + id + ': ' + reason); if (ok) toast('Report submitted. An admin will review it. Thank you.'); };
  const lessons = entries.filter((e) => e.kind === 'lesson').sort((a, b) => a.choice - b.choice);
  const talks = entries.filter((e) => e.kind === 'answer'); const plans = entries.filter((e) => e.kind === 'update');
  const joins = entries.filter((e) => e.kind === 'join'); const cards = entries.filter((e) => e.kind === 'card');
  const done = new Set(d.my_done || []); const counts = d.done_counts || {};
  const canTalk = kind === 'course' ? open : (mine || joined) && open;
  const delEntry = (e) => (e.mine || mine || it.staff) && <button className="btn ghost sm" disabled={busy} aria-label="Remove" onClick={() => { if (window.confirm('Remove this?')) run(() => api.commEntryDelete(e.id), 'Removed'); }}>Remove</button>;
  const Thread = ({ list, empty }) => (<>{list.length === 0 && <small className="muted">{empty}</small>}
    {list.map((e) => <div key={e.id} className="card pad"><p style={{ whiteSpace: 'pre-wrap' }}>{e.body}</p><small className="muted">{who(e)} · {when(e.created_at)}</small>{delEntry(e)}</div>)}</>);
  const post = (k, ok) => (e) => { e.preventDefault(); run(async () => { await api.commAdd(id, k, text); setText(''); }, ok); };

  const pills = [];
  if (kind === 'course') { if (m.level) pills.push(LEVEL[m.level]); if (m.topic) pills.push(m.topic); }
  if (kind === 'bookclub') { if (m.book) pills.push('📖 ' + m.book + (m.writer ? ' by ' + m.writer : '')); if (m.pace) pills.push('Pace: ' + m.pace); if (m.next) pills.push('Next meeting: ' + m.next); }
  if (kind === 'expert') { if (m.field) pills.push(m.field); if (m.languages) pills.push('Languages: ' + m.languages); if (m.availability) pills.push('Free: ' + m.availability); }
  if (kind === 'board') { pills.push((m.columns || []).join(' / ')); if (it.visibility === 'private') pills.push('Private'); if (it.group_id) pills.push('Group board'); }
  const link = kind === 'expert' && m.link ? safeHttps(m.link) : null;

  const Header = (
    <section className="card pad stack">
      <h3>{it.title}</h3>
      <small className="muted">{CFG[kind].name} · by <a href={'#/profile/' + it.author_id}>{who(it)}</a> · {when(it.created_at)}{!open ? ' · Closed' : ''}</small>
      {pills.length > 0 && <div className="row gap" style={{ flexWrap: 'wrap' }}>{pills.map((p, i) => <span key={i} className="hub2-pill">{p}</span>)}</div>}
      {it.body && <p style={{ whiteSpace: 'pre-wrap' }}>{it.body}</p>}
      {link && <a className="btn ghost sm" href={link} target="_blank" rel="noopener noreferrer nofollow">Open link ↗</a>}
      <small className="muted">{DETAIL_NOTE[kind]}</small>
      <div className="row gap" style={{ flexWrap: 'wrap' }}>
        {mine && <button className="btn ghost sm" disabled={busy} onClick={() => setEditing(!editing)}>{editing ? 'Cancel edit' : 'Edit'}</button>}
        {mine && kind !== 'expert' && <button className="btn ghost sm" disabled={busy} onClick={() => run(() => api.commSetStatus(id, open ? 'closed' : 'open'), open ? 'Closed' : 'Reopened')}>{open ? (kind === 'board' ? 'Close board' : kind === 'course' ? 'Close enrolment' : 'Close club') : 'Reopen'}</button>}
        {(mine || it.staff) && <button className="btn ghost sm" disabled={busy} onClick={() => { if (window.confirm('Delete this for everyone? This cannot be undone.')) run(async () => { await api.commDelete(id); window.history.back(); }); }}>Delete</button>}
        {!mine && <button className="btn ghost sm" onClick={() => setRep(!rep)}>Report</button>}
      </div>
      {rep && <div className="stack">{REASONS.map((r) => <button key={r} className="btn ghost" onClick={() => sendReport(r)}>{r}</button>)}</div>}
    </section>);
  const Edit = editing && <HubForm kind={kind} init={it} busy={busy} label="Save changes" onCancel={() => setEditing(false)} onSubmit={({ title: t, body, meta }) => run(async () => { await api.commUpdate(id, t, body, meta); setEditing(false); }, 'Saved')} />;

  // ----- course -----
  if (kind === 'course') {
    const total = lessons.length; const nd = lessons.filter((l) => done.has(l.choice)).length;
    return (
      <div className="stack"><Head title="Course" />{Header}{Edit}
        <section className="card pad stack">
          <h4 className="hub-h">Lessons ({total})</h4>
          {!mine && open && (joined ? <button className="btn ghost" disabled={busy} onClick={() => run(() => api.commLeave(id), 'You left the course. Your ticks are kept.')}>Leave course</button> : <button className="btn primary" disabled={busy} onClick={() => run(() => api.commAdd(id, 'join'), 'You are enrolled')}>Enrol</button>)}
          {mine && <small className="muted">{Number(d.members)} enrolled. Only counts are shown to you, not who they are.</small>}
          {joined && total > 0 && <div><b>{nd} of {total} lessons done</b><div className="hub2-bar"><i style={{ width: Math.round(nd * 100 / total) + '%' }} /></div>{nd === total && <small className="muted">You finished every lesson. FYNZA gives no certificate.</small>}</div>}
          {total === 0 && <small className="muted">{mine ? 'No lessons yet. Add the first one below.' : 'The owner has not added lessons yet.'}</small>}
          {lessons.map((l, i) => { const [t1, ...rest] = String(l.body || '').split('\n'); return (
            <details key={l.id} className="card pad"><summary><span style={{ fontWeight: 700 }}>{i + 1}. {t1}</span>{done.has(l.choice) ? ' ✓' : ''}{mine ? <span className="muted" style={{ fontSize: 12 }}> · {Number(counts[l.choice] || 0)} finished</span> : null}</summary>
              <p style={{ whiteSpace: 'pre-wrap' }}>{rest.join('\n') || 'No more text.'}</p>
              {joined && <label className="row gap"><input type="checkbox" checked={done.has(l.choice)} disabled={busy} onChange={() => run(() => api.commAdd(id, 'done', '', l.choice))} /> <span>Mark as done</span></label>}
            </details>); })}
          {!joined && !mine && total > 0 && <small className="muted">Enrol to tick lessons off and keep your progress.</small>}
          {mine && total > 0 && <button className="btn ghost sm" disabled={busy} onClick={() => { if (window.confirm('Remove the last lesson? Learners\' ticks for it are removed too.')) run(() => api.commEntryDelete(lessons[lessons.length - 1].id), 'Last lesson removed'); }}>Remove last lesson</button>}
          {mine && total < 30 && <form className="stack" onSubmit={(e) => { e.preventDefault(); run(async () => { await api.commAdd(id, 'lesson', title.trim() + '\n' + lt); setTitle(''); setLt(''); }, 'Lesson added'); }}>
            <h4 className="hub-h">Add lesson {total + 1} of up to 30</h4>
            <input className="input" placeholder="Lesson title" maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Lesson title" />
            <textarea className="input" rows={4} placeholder="Lesson text" maxLength={1800} value={lt} onChange={(e) => setLt(e.target.value)} aria-label="Lesson text" />
            <button className="btn primary" disabled={busy || title.trim().length < 2}>Add lesson</button></form>}
        </section>
        <section className="card pad stack"><h4 className="hub-h">Discussion ({talks.length})</h4><Thread list={talks} empty="No questions yet." />
          {canTalk && <form className="stack" onSubmit={post('answer', 'Posted')}><textarea className="input" rows={2} maxLength={2000} placeholder="Ask a question or share a thought" value={text} onChange={(e) => setText(e.target.value)} aria-label="Discussion message" /><button className="btn primary" disabled={busy || text.trim().length < 2}>Post</button></form>}</section>
      </div>);
  }

  // ----- book club -----
  if (kind === 'bookclub') {
    return (
      <div className="stack"><Head title="Book Club" />{Header}{Edit}
        <section className="card pad stack">
          <h4 className="hub-h">Members ({Number(d.members)} + host)</h4>
          {!mine && open && (joined ? <button className="btn ghost" disabled={busy} onClick={() => run(() => api.commLeave(id), 'You left the club')}>Leave club</button> : <button className="btn primary" disabled={busy} onClick={() => run(() => api.commAdd(id, 'join'), 'You joined the club')}>Join the club</button>)}
          <small className="muted">Host: {who(it)}{joins.length ? ' · ' + joins.map(who).join(', ') : ''}</small>
        </section>
        <section className="card pad stack"><h4 className="hub-h">Reading plan and notes ({plans.length})</h4><Thread list={plans} empty="No plan posted yet." />
          {(mine || joined) && open && <form className="stack" onSubmit={post('update', 'Posted')}><textarea className="input" rows={2} maxLength={2000} placeholder="Share a plan, chapter list or meeting note" value={text} onChange={(e) => setText(e.target.value)} aria-label="Plan or note" /><button className="btn primary" disabled={busy || text.trim().length < 2}>Post note</button></form>}</section>
        <section className="card pad stack"><h4 className="hub-h">Talk ({talks.length})</h4><Thread list={talks} empty="Nobody has spoken yet." />
          {canTalk ? <form className="stack" onSubmit={(e) => { e.preventDefault(); run(async () => { await api.commAdd(id, 'answer', talk); setTalk(''); }, 'Posted'); }}><textarea className="input" rows={2} maxLength={2000} placeholder="What did you think? (avoid spoilers or warn first)" value={talk} onChange={(e) => setTalk(e.target.value)} aria-label="Talk message" /><button className="btn primary" disabled={busy || talk.trim().length < 2}>Post</button></form> : <small className="muted">{open ? 'Join the club to take part in the talk. You can read it now.' : 'This club is closed.'}</small>}</section>
      </div>);
  }

  // ----- board -----
  if (kind === 'board') {
    const cols = m.columns || []; const can = !!it.board_member && open;
    const group = !!it.group_id; const privateB = it.visibility === 'private';
    const addCard = (c) => (e) => { e.preventDefault(); const t = String(drafts[c] || '').trim(); if (!t) return; run(async () => { await api.commAdd(id, 'card', t, c); setDrafts({ ...drafts, [c]: '' }); }); };
    return (
      <div className="stack"><Head title="Board" />{Header}{Edit}
        {!mine && !group && !privateB && open && !joined && <button className="btn primary" disabled={busy} onClick={() => run(() => api.commAdd(id, 'join'), 'You joined the board')}>Join this board to add cards</button>}
        {!mine && !group && joined && <button className="btn ghost" disabled={busy} onClick={() => run(() => api.commLeave(id), 'You left the board')}>Leave board</button>}
        <small className="muted pad">{group ? 'Group board: every group member can edit.' : privateB ? 'Private board: only you.' : (Number(d.members) === 0 ? 'Only you can edit until someone joins.' : (Number(d.members) + 1) + ' people can edit.')} {cards.length} of 200 cards. Use ‹ › to move a card.</small>
        <div className="hub2-cols">
          {cols.map((name, c) => { const here = cards.filter((x) => x.choice === c); return (
            <section key={c} className="hub2-col" aria-label={'Column ' + name}><b>{name} <small className="muted">({here.length})</small></b>
              {here.map((x) => (
                <div key={x.id} className="hub2-card"><span style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{x.body}</span><small className="muted">{who(x)}</small>
                  <div className="row gap">
                    {can && c > 0 && <button className="btn ghost sm" aria-label="Move left" disabled={busy} onClick={() => run(() => api.commCardMove(x.id, c - 1))}>‹</button>}
                    {can && c < cols.length - 1 && <button className="btn ghost sm" aria-label="Move right" disabled={busy} onClick={() => run(() => api.commCardMove(x.id, c + 1))}>›</button>}
                    <span className="grow" />{(x.mine || mine || it.staff) && <button className="btn ghost sm" aria-label="Remove card" disabled={busy} onClick={() => run(() => api.commEntryDelete(x.id))}>✕</button>}
                  </div></div>))}
              {can && <form className="row gap" onSubmit={addCard(c)}><input className="input grow" placeholder="Add a card" maxLength={500} value={drafts[c] || ''} onChange={(e) => setDrafts({ ...drafts, [c]: e.target.value })} aria-label={'New card in ' + name} /><button className="btn primary sm" disabled={busy || !String(drafts[c] || '').trim()}>Add</button></form>}
            </section>); })}
        </div>
        {!can && open && <small className="muted pad">You can look, but only board members can add or move cards.</small>}
      </div>);
  }

  // ----- expert -----
  return (
    <div className="stack"><Head title="Expert" />{Header}{Edit}
      <section className="card pad stack">
        <h4 className="hub-h">{Number(d.members)} {Number(d.members) === 1 ? 'endorsement' : 'endorsements'}</h4>
        {!mine && (joined ? <button className="btn ghost" disabled={busy} onClick={() => run(() => api.commLeave(id), 'Endorsement removed')}>✓ Endorsed (tap to undo)</button> : <button className="btn primary" disabled={busy} onClick={() => run(() => api.commAdd(id, 'join'), 'Endorsed')}>Endorse this person</button>)}
        {joins.length > 0 && <small className="muted">Endorsed by {joins.map(who).join(', ')}</small>}
        {!mine && <button className="btn ghost" disabled={busy} onClick={() => run(async () => { const r = await openChatOnline(it.author_id); if (r.error) throw new Error(r.error); go('#/chat/' + r.id); })}>Send a message</button>}
        <small className="muted">Only endorse someone whose help you have really seen.</small>
      </section>
    </div>);
}
