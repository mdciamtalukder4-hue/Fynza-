import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { IoPeople, IoList, IoStatsChart, IoTime, IoSettings, IoSparkles, IoSend, IoShieldCheckmark, IoEye } from 'react-icons/io5';
import { useStore, me } from './store.js';
import { Sheet, toast, Empty, go } from './ui.jsx';
import { Head } from './more.jsx';
import {
  useOwnerState, ownerClaim, ownerRelease, seedDefault, ownerAi, loadAll, createTask, patchTask, deleteTask, addDecision, deleteDecision,
  saveExpert, deleteExpert, loadMessages, clearMessages, rememberOwnerState, forgetOwnerState, reviewTask, teamReview,
} from './ownerApi.js';

// Owner Command: a private team of AI advisers for the FYNZA owner. The advisers only write plans and drafts.
// They cannot post, spend money or change anything. Who may open this is decided by the server, not by this screen.

const RANGES = [[7, 'Last 7 days'], [30, 'Last 30 days'], [90, 'Last 90 days'], [0, 'All time']];
const T = (x) => new Date(x).getTime();
const ago = (x) => { const d = Math.max(0, Date.now() - T(x)); const m = Math.floor(d / 60000); if (m < 1) return 'just now'; if (m < 60) return m + ' min ago'; const h = Math.floor(m / 60); if (h < 24) return h + ' h ago'; const dd = Math.floor(h / 24); return dd < 30 ? dd + ' d ago' : new Date(x).toLocaleDateString(); };
const inRange = (iso, days) => !days || Date.now() - T(iso) <= days * 864e5;
const initials = (n) => String(n).split(/\s+/).filter((w) => /^[A-Za-z0-9]/.test(w) && !/^(of|and|the)$/i.test(w)).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
const hue = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
const STATUS = { open: 'Waiting', ready: 'Answer ready', done: 'Done', cancelled: 'Cancelled' };
const copy = async (t) => { try { await navigator.clipboard.writeText(t); toast('Copied.'); } catch (e) { toast('Could not copy. Select the text and copy it.'); } };

function stat(tasks, eid, days) {
  const mine = tasks.filter((t) => t.expert_id === eid && inRange(t.created_at, days));
  const c = (s) => mine.filter((t) => t.status === s).length;
  const total = mine.length - c('cancelled');
  return { open: c('open'), ready: c('ready'), done: c('done'), cancelled: c('cancelled'), total, pct: total ? Math.round((c('done') * 100) / total) : null };
}
const currentTask = (tasks, eid) => tasks.find((t) => t.expert_id === eid && (t.status === 'open' || t.status === 'ready'));

// Plain-text view of the AI's answer: headings and **bold** shown properly, no raw symbols.
function Rich({ text }) {
  return (
    <div className="oc-ans">{String(text || '').split('\n').map((ln, i) => {
      const h = /^#{1,4}\s+(.*)/.exec(ln);
      const body = h ? h[1] : ln.replace(/^(\s*)[*-]\s+/, '$1• ');
      const parts = body.split(/(\*\*[^*]+\*\*)/g).map((p, j) => (/^\*\*[^*]+\*\*$/.test(p) ? <b key={j}>{p.slice(2, -2)}</b> : p.replace(/\*(?!\*)/g, '')));
      return <div key={i} className={h ? 'oc-h' : ''}>{h ? <b>{parts}</b> : parts}{!ln.trim() && '\u00a0'}</div>;
    })}
    </div>
  );
}

// Shown to everyone who is not the owner. It says nothing about what this page is.
const NotAvailable = () => <div className="stack"><Head title="Page not found" /><Empty title="Page not found" text="This page does not exist." /></div>;

export function OwnerCommand() {
  const s = useStore(); const user = me(s);
  const state = useOwnerState(user, true);
  if (!user || !user.cloud || user.role !== 'admin') return <NotAvailable />;
  if (state === null) return <div className="stack"><Head title="Owner Command" /><p className="muted pad">Checking…</p></div>;
  if (state === 'can_claim') return <Claim user={user} />;
  if (state !== 'owner') return <NotAvailable />;
  return <Board user={user} />;
}

function Claim({ user }) {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const go_ = async () => {
    setBusy(true); setErr('');
    try { await ownerClaim(); rememberOwnerState(user.id, 'owner'); location.reload(); } catch (e) { setErr(e.message || 'Could not set it up.'); setBusy(false); }
  };
  return (
    <div className="stack">
      <Head title="Owner Command" />
      <section className="card pad oc-claim">
        <IoShieldCheckmark size={34} color="#0F766E" />
        <h3>Set up your private AI team</h3>
        <p>Owner Command gives you a team of AI advisers (planning, design, testing, security, marketing, support and more) that only you can open.</p>
        <p><b>This will make @{user.username} the one and only owner.</b> Nobody else can open it, not even the other admin account. You can give it up later in Settings.</p>
        <p className="muted">The advisers only write plans, checklists and drafts. They cannot post, spend money or change anything in FYNZA. Their answers can be wrong, so always check them.</p>
        {err && <p className="form-err">{err}</p>}
        <button className="btn primary big" disabled={busy} onClick={go_}>{busy ? 'Setting up…' : 'Make this account the owner'}</button>
        <button className="btn ghost big" onClick={() => go('#/menu')}>Not now</button>
      </section>
    </div>
  );
}

function Board({ user }) {
  const [data, setData] = useState(null); const [err, setErr] = useState('');
  const [tab, setTab] = useState('team'); const [days, setDays] = useState(7);
  const [ai, setAi] = useState('checking');
  const [sheet, setSheet] = useState(null);
  const [filter, setFilter] = useState({ expert: '', status: '' });
  const load = useCallback(async () => { try { setData(await loadAll()); setErr(''); } catch (e) { setErr(e.message || 'Could not load.'); } }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { ownerAi({ mode: 'status' }).then((r) => setAi(r && r.ai ? 'ready' : 'nokey')).catch(() => setAi('down')); }, []);
  const AIPILL = { checking: ['Checking AI…', ''], ready: ['AI ready', 'ok'], nokey: ['AI key missing', 'warn'], down: ['AI not reachable', 'bad'] }[ai];
  const TABS = [['team', 'Team', IoPeople], ['captain', 'Captain', IoEye], ['tasks', 'Tasks', IoList], ['decisions', 'Decisions', IoShieldCheckmark], ['reports', 'Reports', IoStatsChart], ['activity', 'Activity', IoTime], ['settings', 'Settings', IoSettings]];
  const close = () => setSheet(null);
  if (!data) return <div className="stack"><Head title="Owner Command" />{err ? <><p className="form-err pad">{err}</p><button className="btn ghost" onClick={load}>Try again</button></> : <p className="muted pad">Loading your team…</p>}</div>;
  const { experts, tasks, decisions, reviews } = data;
  const common = { experts, tasks, decisions, reviews, days, reload: load, ai, setSheet };
  return (
    <div className="stack oc">
      <Head title="Owner Command" />
      <section className="card pad oc-top">
        <div className="row gap wrap"><div className="grow"><b>Your private AI team</b><small className="muted" style={{ display: 'block' }}>Only you can see this. They write plans and drafts; they never act on their own.</small></div><span className={'oc-pill ' + AIPILL[1]}>{AIPILL[0]}</span></div>
        {ai === 'nokey' && <p className="oc-warn">The AI key is not added yet, so experts cannot answer. Your instructions are still saved. See Settings → AI connection.</p>}
        {ai === 'down' && <p className="oc-warn">The AI service could not be reached. Your instructions are still saved.</p>}
      </section>
      <div className="oc-tabs" role="tablist">{TABS.map(([k, l, I]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}><I size={16} />{l}</button>)}</div>
      {err && <p className="form-err">{err}</p>}
      {tab === 'team' && <TeamTab {...common} setDays={setDays} goTasks={(eid) => { setFilter({ expert: eid, status: '' }); setTab('tasks'); }} />}
      {tab === 'captain' && <CaptainTab {...common} goTask={(f) => { setFilter(f); setTab('tasks'); }} />}
      {tab === 'tasks' && <TasksTab {...common} filter={filter} setFilter={setFilter} />}
      {tab === 'decisions' && <DecisionsTab {...common} />}
      {tab === 'reports' && <ReportsTab {...common} setDays={setDays} />}
      {tab === 'activity' && <ActivityTab {...common} />}
      {tab === 'settings' && <SettingsTab {...common} user={user} />}
      {sheet && sheet.kind === 'give' && <GiveSheet expert={sheet.expert} task={sheet.task} onClose={close} reload={load} />}
      {sheet && sheet.kind === 'chat' && <ChatSheet expert={sheet.expert} onClose={close} />}
      {sheet && sheet.kind === 'details' && <DetailsSheet expert={experts.find((e) => e.id === sheet.expert.id) || sheet.expert} tasks={tasks} days={days} onClose={close} reload={load} setSheet={setSheet} />}
      {sheet && sheet.kind === 'edit' && <EditSheet expert={sheet.expert} onClose={close} reload={load} />}
      {sheet && sheet.kind === 'release' && <ReleaseSheet user={user} onClose={close} />}
    </div>
  );
}

// ---------------- Team ----------------
function TeamTab({ experts, tasks, days, setDays, setSheet, goTasks }) {
  const active = experts.filter((e) => e.status === 'active').length;
  const open = tasks.filter((t) => t.status === 'open').length; const ready = tasks.filter((t) => t.status === 'ready').length;
  return (
    <>
      <section className="oc-sum card pad">
        <div><b>{experts.length}</b><small>Experts</small></div><div><b>{active}</b><small>Active</small></div><div><b>{open}</b><small>Waiting</small></div><div><b>{ready}</b><small>To review</small></div>
      </section>
      <label className="row gap oc-range"><small className="muted grow">Numbers below are for</small><select className="input sel" aria-label="Date range" value={days} onChange={(e) => setDays(Number(e.target.value))}>{RANGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      {!experts.length && <Empty title="No experts yet" text="Open Settings and tap “Add missing default experts” to get the starting team." />}
      {experts.map((e) => {
        const st = stat(tasks, e.id, days); const cur = currentTask(tasks, e.id);
        return (
          <section key={e.id} className={'card pad oc-card' + (e.status === 'paused' ? ' paused' : '')}>
            <div className="row gap">
              <span className="oc-av" style={{ background: `hsl(${hue(e.name)} 60% 46%)` }} aria-hidden="true">{initials(e.name)}</span>
              <div className="grow"><b className="oc-name">{e.name}</b><small className="muted oc-role">{e.role || 'Custom expert'}</small></div>
              <span className={'oc-dot ' + e.status}>{e.status === 'active' ? 'Active' : 'Paused'}</span>
            </div>
            {e.duties && <details className="oc-duty"><summary>Their work ({e.duties.split('\n').filter(Boolean).length} duties)</summary><ul>{e.duties.split('\n').filter(Boolean).map((d, i) => <li key={i}>{d}</li>)}</ul></details>}
            <p className="oc-cur"><small className="muted">Current task</small><span>{cur ? cur.title : 'No pending task on record'}</span></p>
            <div className="oc-prog"><div className="row"><small className="muted grow">Recorded tasks completed</small><small><b>{st.pct === null ? 'No work on record' : st.pct + '%'}</b></small></div>
              {st.pct !== null && <div className="oc-bar" role="progressbar" aria-valuenow={st.pct} aria-valuemin="0" aria-valuemax="100"><i style={{ width: st.pct + '%' }} /></div>}
              {st.pct !== null && <small className="muted">{st.done} done of {st.total} recorded</small>}
            </div>
            <div className="oc-btns">
              <button className="btn primary" disabled={e.status === 'paused'} onClick={() => setSheet({ kind: 'give', expert: e })}>Give instruction</button>
              <button className="btn ghost sm" onClick={() => goTasks(e.id)}>Tasks{st.open + st.ready > 0 && <em className="count">{st.open + st.ready}</em>}</button>
              <button className="btn ghost sm" onClick={() => setSheet({ kind: 'details', expert: e })}>Details</button>
              <button className="btn ghost sm" disabled={e.status === 'paused'} onClick={() => setSheet({ kind: 'chat', expert: e })}>Chat</button>
            </div>
          </section>
        );
      })}
    </>
  );
}

// ---------------- Give instruction (+ answer) ----------------
function GiveSheet({ expert, task, onClose, reload }) {
  const [text, setText] = useState(task ? task.title : '');
  const [busy, setBusy] = useState(false); const [saved, setSaved] = useState(task || null);
  const [answer, setAnswer] = useState(task && task.result ? task.result : ''); const [err, setErr] = useState('');
  const run = async (row) => {
    setBusy(true); setErr('');
    try { const r = await ownerAi({ mode: 'task', expert_id: expert.id, task_id: row.id }); setAnswer(r.text || ''); } catch (e) { setErr(e.message || 'The AI could not answer.'); }
    setBusy(false); reload();
  };
  const send = async () => {
    const t = text.trim(); if (!t || busy) return;
    setBusy(true); setErr('');
    let row; try { row = await createTask(expert.id, t); setSaved(row); } catch (e) { setErr(e.message || 'Could not save.'); setBusy(false); return; }
    reload(); await run(row);
  };
  useEffect(() => { if (task && !task.result) run(task); }, []); // eslint-disable-line
  const markDone = async () => { try { await patchTask(saved.id, { status: 'done', done_at: new Date().toISOString() }); toast('Marked as done.'); reload(); onClose(); } catch (e) { toast(e.message); } };
  return (
    <Sheet title={expert.name} onClose={onClose}>
      {!saved && <>
        <label htmlFor="oc-ins">What should {expert.name} do?</label>
        <textarea id="oc-ins" className="input" rows={5} maxLength={1500} autoFocus placeholder="Example: Write a 7-day plan to get my first 100 users." value={text} onChange={(e) => setText(e.target.value)} />
        <small className="muted">{text.length}/1500. The expert will write a plan or draft. Nothing is posted or changed for you.</small>
        {err && <p className="form-err">{err}</p>}
        <button className="btn primary big" disabled={!text.trim() || busy} onClick={send}><IoSend size={16} /> {busy ? 'Saving…' : 'Send instruction'}</button>
      </>}
      {saved && <>
        <div className="oc-you"><small className="muted">Your instruction</small><div>{saved.title}</div></div>
        {busy && <p className="muted">{expert.name} is writing…</p>}
        {answer && <><small className="muted">{expert.name} wrote this draft. It may contain mistakes, so check it before you use it.</small><Rich text={answer} /></>}
        {err && <><p className="form-err">{err}</p><p className="muted">Your instruction is saved on the Tasks board.</p></>}
        <div className="row gap wrap">
          {!busy && !answer && <button className="btn primary grow" onClick={() => run(saved)}>Try again</button>}
          {answer && <button className="btn ghost grow" onClick={() => copy(answer)}>Copy</button>}
          {answer && <button className="btn primary grow" onClick={markDone}>Mark done</button>}
          <button className="btn ghost grow" onClick={onClose}>Close</button>
        </div>
      </>}
    </Sheet>
  );
}

// ---------------- Chat ----------------
function ChatSheet({ expert, onClose }) {
  const [msgs, setMsgs] = useState(null); const [text, setText] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const [sure, setSure] = useState(false);
  const end = useRef(null);
  useEffect(() => { loadMessages(expert.id).then(setMsgs).catch((e) => { setErr(e.message); setMsgs([]); }); }, [expert.id]);
  useEffect(() => { if (end.current && end.current.scrollIntoView) end.current.scrollIntoView({ block: 'end' }); }, [msgs, busy]);
  const send = async () => {
    const t = text.trim(); if (!t || busy) return;
    setBusy(true); setErr(''); setText('');
    setMsgs((m) => [...(m || []), { id: 'tmp' + Date.now(), role: 'user', content: t, created_at: new Date().toISOString() }]);
    try { const r = await ownerAi({ mode: 'chat', expert_id: expert.id, text: t }); setMsgs((m) => [...m, { id: 'a' + Date.now(), role: 'assistant', content: r.text || '', created_at: new Date().toISOString() }]); } catch (e) { setErr(e.message || 'The AI could not answer.'); }
    setBusy(false);
  };
  const clear = async () => { if (!sure) { setSure(true); return; } try { await clearMessages(expert.id); setMsgs([]); setSure(false); toast('Chat cleared.'); } catch (e) { toast(e.message); } };
  return (
    <Sheet title={'Chat · ' + expert.name} onClose={onClose}>
      <div className="oc-chat">
        {msgs === null && <p className="muted">Loading…</p>}
        {msgs && !msgs.length && !busy && <p className="muted">Ask {expert.name} anything in your role area. Answers are drafts and advice, and can be wrong.</p>}
        {(msgs || []).map((m) => <div key={m.id} className={'oc-msg ' + m.role}>{m.role === 'assistant' ? <Rich text={m.content} /> : m.content}</div>)}
        {busy && <div className="oc-msg assistant muted">Writing…</div>}
        <div ref={end} />
      </div>
      {err && <p className="form-err">{err}</p>}
      <div className="row gap">
        <textarea className="input grow" rows={2} maxLength={4000} placeholder="Type your message" aria-label="Message" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn primary" aria-label="Send" disabled={!text.trim() || busy} onClick={send}><IoSend size={18} /></button>
      </div>
      {msgs && msgs.length > 0 && <button className={'btn sm ' + (sure ? 'danger' : 'ghost')} onClick={clear}>{sure ? 'Tap again to delete this chat' : 'Clear this chat'}</button>}
    </Sheet>
  );
}

// ---------------- Details ----------------
function DetailsSheet({ expert, tasks, days, onClose, reload, setSheet }) {
  const st = stat(tasks, expert.id, days); const all = stat(tasks, expert.id, 0);
  const mine = tasks.filter((t) => t.expert_id === expert.id).slice(0, 5);
  const toggle = async () => { try { await saveExpert(expert.id, { status: expert.status === 'active' ? 'paused' : 'active' }); reload(); toast(expert.status === 'active' ? 'Paused.' : 'Active again.'); } catch (e) { toast(e.message); } };
  return (
    <Sheet title={expert.name} onClose={onClose}>
      <p>{expert.role || 'Custom expert'}</p>
      {expert.duties && <><small className="muted">Their work</small><ul className="oc-ul">{expert.duties.split('\n').filter(Boolean).map((d, i) => <li key={i}>{d}</li>)}</ul></>}
      {expert.notes && <><small className="muted">Your standing notes for this expert</small><div className="oc-you">{expert.notes}</div></>}
      <div className="oc-sum"><div><b>{all.total}</b><small>All tasks</small></div><div><b>{all.done}</b><small>Done</small></div><div><b>{all.open + all.ready}</b><small>Pending</small></div><div><b>{st.pct === null ? '—' : st.pct + '%'}</b><small>{(RANGES.find((r) => r[0] === days) || RANGES[0])[1]}</small></div></div>
      {mine.length > 0 && <><small className="muted">Latest tasks</small>{mine.map((t) => <div key={t.id} className="oc-mini"><span className="grow">{t.title}</span><em className={'oc-st ' + t.status}>{STATUS[t.status]}</em></div>)}</>}
      {!mine.length && <p className="muted">No work on record for this expert yet.</p>}
      <div className="row gap wrap">
        <button className="btn ghost grow" onClick={toggle}>{expert.status === 'active' ? 'Pause expert' : 'Make active'}</button>
        <button className="btn ghost grow" onClick={() => setSheet({ kind: 'edit', expert })}>Edit</button>
      </div>
    </Sheet>
  );
}

// ---------------- Captain ----------------
// Real checks computed from your records (no AI), plus optional AI review of answers. The Captain can miss mistakes and cannot verify real-world facts.
export function captainChecks(experts, tasks, now = Date.now()) {
  const byId = Object.fromEntries(experts.map((e) => [e.id, e])); const out = [];
  const days = (x) => (now - T(x)) / 864e5;
  experts.forEach((e) => {
    const mine = tasks.filter((t) => t.expert_id === e.id); const pend = mine.filter((t) => t.status === 'open' || t.status === 'ready');
    if (!String(e.duties || '').trim()) out.push({ level: 'warn', text: e.name + ' has no duties written.', expert: e.id });
    if (e.status === 'active' && !mine.length) out.push({ level: 'warn', text: e.name + ' has no tasks on record.', expert: e.id });
    if (e.status === 'paused' && pend.length) out.push({ level: 'warn', text: e.name + ' is paused but has ' + pend.length + ' pending task(s).', expert: e.id });
  });
  tasks.forEach((t) => {
    const e = byId[t.expert_id]; const n = e ? e.name : 'Expert'; const d = days(t.created_at);
    if (t.status === 'open' && t.error) out.push({ level: 'bad', text: n + ': AI error on “' + t.title.slice(0, 60) + '” — ' + t.error, expert: t.expert_id, task: t.id });
    else if (t.status === 'open' && d > 2) out.push({ level: 'warn', text: n + ': waiting ' + Math.floor(d) + ' days with no answer — “' + t.title.slice(0, 60) + '”', expert: t.expert_id, task: t.id });
    if (t.status === 'ready' && d > 2) out.push({ level: 'warn', text: n + ': answer ready for ' + Math.floor(d) + ' days, not reviewed — “' + t.title.slice(0, 60) + '”', expert: t.expert_id, task: t.id });
    if (t.verdict === 'fix' && (t.status === 'open' || t.status === 'ready')) out.push({ level: 'bad', text: n + ': the Captain marked FIX — “' + t.title.slice(0, 60) + '”', expert: t.expert_id, task: t.id });
  });
  const rank = (x) => (x.level === 'bad' ? 0 : x.task ? 1 : 2); // errors first, then stuck tasks, then expert-level notes
  return out.map((x, i) => ({ x, i })).sort((a, b) => rank(a.x) - rank(b.x) || a.i - b.i).map((o) => o.x);
}

function CaptainTab({ experts, tasks, reviews, reload, setSheet, goTask }) {
  const issues = useMemo(() => captainChecks(experts, tasks), [experts, tasks]);
  const unchecked = tasks.filter((t) => t.result && t.result.trim() && !t.reviewed_at && t.status !== 'cancelled');
  const captain = experts.find((e) => e.key === 'captain');
  const [busy, setBusy] = useState(''); const [err, setErr] = useState(''); const [open, setOpen] = useState(0); const [more, setMore] = useState(false);
  const batch = async () => {
    setBusy('batch'); setErr(''); let n = 0;
    for (const t of unchecked.slice(0, 5)) { try { await reviewTask(t.id); n++; } catch (e) { setErr(e.message || 'The Captain could not check.'); break; } }
    setBusy(''); if (n) toast(n + ' answer(s) checked.'); reload();
  };
  const full = async () => { setBusy('full'); setErr(''); try { await teamReview(); toast('Team review saved.'); setOpen(0); } catch (e) { setErr(e.message || 'The Captain could not write the review.'); } setBusy(''); reload(); };
  const shown = more ? issues : issues.slice(0, 8);
  return (
    <>
      <section className={'card pad oc-cap ' + (issues.length ? 'warn' : 'ok')}>
        <b>{issues.length ? issues.length + ' thing(s) need attention' : 'No problems found by the rules'}</b>
        <small className="muted">The Captain checks your real records: duties, waiting tasks, AI errors and answers nobody reviewed. The AI check below can miss mistakes and cannot prove that facts are true or that something works. You decide.</small>
      </section>
      {shown.map((x, i) => <button key={i} className={'oc-issue ' + x.level} onClick={() => goTask({ expert: x.expert, status: '' })}><span className="oc-evd" /><span className="grow">{x.text}</span></button>)}
      {issues.length > 8 && <button className="btn ghost sm" onClick={() => setMore(!more)}>{more ? 'Show less' : 'Show all ' + issues.length}</button>}
      <section className="card pad stack">
        <b>AI checks</b>
        <button className="btn primary" disabled={!!busy || !unchecked.length} onClick={batch}>{busy === 'batch' ? 'Checking…' : unchecked.length ? 'Check ' + Math.min(5, unchecked.length) + ' unchecked answer(s)' : 'All answers are checked'}</button>
        <button className="btn ghost" disabled={!!busy} onClick={full}><IoSparkles size={16} /> {busy === 'full' ? 'Writing…' : 'Ask the Captain for a full team review'}</button>
        {err && <p className="form-err">{err}</p>}
        {captain && <div className="row gap"><button className="btn ghost sm grow" onClick={() => setSheet({ kind: 'give', expert: captain })}>Give the Captain an instruction</button><button className="btn ghost sm grow" onClick={() => setSheet({ kind: 'chat', expert: captain })}>Chat</button></div>}
      </section>
      {!reviews.length && <Empty title="No team review yet" text="Tap “Ask the Captain for a full team review” to get one." />}
      {reviews.slice(0, 3).map((r, i) => <section key={r.id} className="card pad stack"><button className="oc-trow" onClick={() => setOpen(open === i + 1 ? 0 : i + 1)} aria-expanded={open === i + 1}><span className="grow"><small className="muted">Team review · {ago(r.created_at)}</small><span className="oc-ttl">{r.flags} problem(s) found by the rules</span></span></button>{open === i + 1 && <><Rich text={r.summary} /><button className="btn ghost sm" onClick={() => copy(r.summary)}>Copy</button></>}</section>)}
    </>
  );
}

// ---------------- Tasks ----------------
function TasksTab({ experts, tasks, filter, setFilter, reload, setSheet }) {
  const [chk, setChk] = useState('');
  const byId = useMemo(() => Object.fromEntries(experts.map((e) => [e.id, e])), [experts]);
  const list = tasks.filter((t) => (!filter.expert || t.expert_id === filter.expert) && (!filter.status || t.status === filter.status));
  const [open, setOpen] = useState(null);
  const act = async (fn, msg) => { try { await fn(); if (msg) toast(msg); reload(); } catch (e) { toast(e.message || 'Failed.'); } };
  const check = async (t) => { setChk(t.id); try { const r = await reviewTask(t.id); toast(r.verdict === 'pass' ? 'Captain: looks OK.' : r.verdict === 'fix' ? 'Captain: needs a fix.' : 'Captain wrote notes.'); } catch (e) { toast(e.message || 'The Captain could not check it.'); } setChk(''); reload(); };
  return (
    <>
      <section className="card pad stack">
        <div className="row gap wrap">
          <select className="input sel grow" aria-label="Expert" value={filter.expert} onChange={(e) => setFilter({ ...filter, expert: e.target.value })}><option value="">All experts</option>{experts.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select>
          <select className="input sel" aria-label="Status" value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value })}><option value="">All</option>{Object.entries(STATUS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        </div>
        <small className="muted">“Answer ready” means the expert wrote a draft for you to review. Only you can mark a task Done.</small>
      </section>
      {!list.length && <Empty title="No tasks" text="Give an instruction to an expert on the Team tab. It will show up here." />}
      {list.map((t) => {
        const e = byId[t.expert_id]; const o = open === t.id;
        return (
          <section key={t.id} className="card pad oc-task">
            <button className="oc-trow" onClick={() => setOpen(o ? null : t.id)} aria-expanded={o}>
              <span className="grow"><small className="muted">{e ? e.name : 'Expert'} · {ago(t.created_at)}</small><span className="oc-ttl">{t.title}</span></span>
              <span className="oc-chips"><em className={'oc-st ' + t.status}>{STATUS[t.status]}</em>{t.source === 'plan' && <em className="oc-st plan">Planned</em>}{t.verdict === 'pass' && <em className="oc-st done">Captain OK</em>}{t.verdict === 'fix' && <em className="oc-st fix">Needs fix</em>}</span>
            </button>
            {o && <div className="stack">
              {t.error && t.status === 'open' && <p className="form-err">{t.error}</p>}
              {t.result ? <Rich text={t.result} /> : <p className="muted">No answer yet.</p>}
              {t.review && <div className={'oc-rev ' + (t.verdict || '')}><small className="muted">Captain's check{t.reviewed_at ? ' · ' + ago(t.reviewed_at) : ''}</small><Rich text={t.review} /></div>}
              <div className="row gap wrap">
                {e && t.status === 'open' && <button className="btn primary sm" onClick={() => setSheet({ kind: 'give', expert: e, task: t })}>Get answer</button>}
                {t.status === 'ready' && <button className="btn primary sm" onClick={() => act(() => patchTask(t.id, { status: 'done', done_at: new Date().toISOString() }), 'Marked as done.')}>Mark done</button>}
                {t.status === 'done' && <button className="btn ghost sm" onClick={() => act(() => patchTask(t.id, { status: t.result ? 'ready' : 'open', done_at: null }), 'Reopened.')}>Reopen</button>}
                {(t.status === 'open' || t.status === 'ready') && <button className="btn ghost sm" onClick={() => act(() => patchTask(t.id, { status: 'cancelled' }), 'Cancelled.')}>Cancel</button>}
                {t.status === 'cancelled' && <button className="btn ghost sm" onClick={() => act(() => patchTask(t.id, { status: t.result ? 'ready' : 'open' }), 'Reopened.')}>Reopen</button>}
                {t.result && <button className="btn ghost sm" disabled={chk === t.id} onClick={() => check(t)}>{chk === t.id ? 'Checking…' : t.reviewed_at ? 'Check again' : 'Captain check'}</button>}
                {t.result && <button className="btn ghost sm" onClick={() => copy(t.result)}>Copy</button>}
                {t.result && <button className="btn ghost sm" onClick={() => act(() => addDecision(t.title.slice(0, 200), t.result.slice(0, 2000)), 'Saved to Decisions.')}>Save as decision</button>}
                <button className="btn ghost sm danger-txt" onClick={() => act(() => deleteTask(t.id), 'Deleted.')}>Delete</button>
              </div>
            </div>}
          </section>
        );
      })}
    </>
  );
}

// ---------------- Decisions ----------------
function DecisionsTab({ decisions, reload }) {
  const [title, setTitle] = useState(''); const [note, setNote] = useState(''); const [busy, setBusy] = useState(false);
  const add = async (e) => { e.preventDefault(); if (!title.trim() || busy) return; setBusy(true); try { await addDecision(title.trim(), note.trim()); setTitle(''); setNote(''); reload(); toast('Decision saved.'); } catch (er) { toast(er.message); } setBusy(false); };
  return (
    <>
      <form className="card pad stack" onSubmit={add}>
        <b>Write down a decision</b>
        <input className="input" maxLength={200} placeholder="What did you decide?" aria-label="Decision" value={title} onChange={(e) => setTitle(e.target.value)} />
        <textarea className="input" rows={3} maxLength={2000} placeholder="Why, and what happens next (optional)" aria-label="Note" value={note} onChange={(e) => setNote(e.target.value)} />
        <button className="btn primary" disabled={!title.trim() || busy}>Save decision</button>
      </form>
      {!decisions.length && <Empty title="No decisions yet" text="Keep a simple log of what you decided and why." />}
      {decisions.map((d) => (
        <section key={d.id} className="card pad">
          <div className="row gap"><div className="grow"><b>{d.title}</b><small className="muted" style={{ display: 'block' }}>{new Date(d.decided_on + 'T00:00:00').toLocaleDateString()}</small></div><button className="btn ghost sm danger-txt" onClick={async () => { try { await deleteDecision(d.id); reload(); } catch (e) { toast(e.message); } }}>Delete</button></div>
          {d.note && <p className="oc-note">{d.note}</p>}
        </section>
      ))}
    </>
  );
}

// ---------------- Reports ----------------
function ReportsTab({ experts, tasks, decisions, days, setDays }) {
  const [txt, setTxt] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const range = days || 90;
  const rows = experts.map((e) => ({ e, s: stat(tasks, e.id, days) }));
  const sum = (k) => rows.reduce((n, r) => n + r.s[k], 0);
  const decN = decisions.filter((d) => inRange(d.created_at, days)).length;
  const ask = async () => { setBusy(true); setErr(''); setTxt(''); try { const r = await ownerAi({ mode: 'report', days: range }); setTxt(r.text || ''); } catch (e) { setErr(e.message || 'The AI could not write the report.'); } setBusy(false); };
  return (
    <>
      <label className="row gap oc-range"><small className="muted grow">Report for</small><select className="input sel" aria-label="Date range" value={days} onChange={(e) => setDays(Number(e.target.value))}>{RANGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      <section className="oc-sum card pad"><div><b>{sum('total')}</b><small>Tasks</small></div><div><b>{sum('done')}</b><small>Done</small></div><div><b>{sum('open') + sum('ready')}</b><small>Pending</small></div><div><b>{decN}</b><small>Decisions</small></div></section>
      <section className="card pad">
        <b>By expert</b><small className="muted" style={{ display: 'block', marginBottom: 6 }}>Real counts from your Tasks board (cancelled tasks are not counted).</small>
        <div className="oc-table">
          <div className="oc-tr head"><span className="grow">Expert</span><span>Total</span><span>Open</span><span>Done</span></div>
          {rows.map(({ e, s }) => <div key={e.id} className="oc-tr"><span className="grow">{e.name}</span><span>{s.total}</span><span>{s.open + s.ready}</span><span>{s.done}</span></div>)}
        </div>
      </section>
      <section className="card pad stack">
        <b>Written report</b>
        <small className="muted">The Chief of Staff (AI) writes a short summary from the numbers above. It can make mistakes, so compare it with the table.</small>
        <button className="btn primary" disabled={busy} onClick={ask}><IoSparkles size={16} /> {busy ? 'Writing…' : 'Ask Chief of Staff for a report'}</button>
        {err && <p className="form-err">{err}</p>}
        {txt && <><Rich text={txt} /><button className="btn ghost sm" onClick={() => copy(txt)}>Copy</button></>}
      </section>
    </>
  );
}

// ---------------- Activity ----------------
function ActivityTab({ experts, tasks, decisions }) {
  const byId = Object.fromEntries(experts.map((e) => [e.id, e]));
  const ev = [];
  tasks.forEach((t) => {
    const n = byId[t.expert_id] ? byId[t.expert_id].name : 'Expert';
    ev.push({ at: t.created_at, text: 'Instruction for ' + n + ': ' + t.title });
    if (t.done_at) ev.push({ at: t.done_at, text: n + ' task marked done: ' + t.title });
  });
  decisions.forEach((d) => ev.push({ at: d.created_at, text: 'Decision recorded: ' + d.title }));
  ev.sort((a, b) => T(b.at) - T(a.at));
  if (!ev.length) return <Empty title="Nothing yet" text="Your instructions and decisions will be listed here, newest first." />;
  return <section className="card pad">{ev.slice(0, 60).map((x, i) => <div key={i} className="oc-ev"><span className="oc-evd" /><span className="grow">{x.text}</span><small className="muted">{ago(x.at)}</small></div>)}</section>;
}

// ---------------- Settings ----------------
function SettingsTab({ experts, user, ai, setSheet, reload }) {
  const [busy, setBusy] = useState(false);
  const seed = async () => { setBusy(true); try { const n = await seedDefault(); toast(Number(n) ? n + ' expert(s) added.' : 'Your team already has all default experts.'); reload(); } catch (e) { toast(e.message); } setBusy(false); };
  return (
    <>
      <section className="card pad stack">
        <b>AI connection</b>
        <p className={'oc-pill ' + (ai === 'ready' ? 'ok' : ai === 'checking' ? '' : ai === 'nokey' ? 'warn' : 'bad')} style={{ alignSelf: 'flex-start' }}>{ai === 'ready' ? 'AI key found on the server' : ai === 'nokey' ? 'AI key missing' : ai === 'down' ? 'AI not reachable' : 'Checking…'}</p>
        <small className="muted">The AI uses the same Gemini key as the FYNZA Assistant. The key is kept in Supabase → Edge Functions → Secrets (name GEMINI_API_KEY). It is never put in the app and never typed in chat. “Found” only means the key exists; Google can still refuse it.</small>
      </section>
      <section className="card pad stack">
        <b>What the experts can do</b>
        <small className="muted">They write advice, plans, checklists and drafts. They cannot post, send messages, spend money, run code or change anything in FYNZA. Their answers can be wrong, so you decide. At most 80 AI answers per day.</small>
      </section>
      <section className="card pad stack">
        <div className="row gap"><b className="grow">Your team ({experts.length})</b><button className="btn primary sm" onClick={() => setSheet({ kind: 'edit', expert: null })}>Add expert</button></div>
        {experts.map((e) => <div key={e.id} className="oc-mini"><span className="grow"><b>{e.name}</b><small className="muted" style={{ display: 'block' }}>{e.status === 'paused' ? 'Paused' : 'Active'}</small></span><button className="btn ghost sm" onClick={() => setSheet({ kind: 'edit', expert: e })}>Edit</button></div>)}
        <button className="btn ghost" disabled={busy} onClick={seed}>Add missing default experts</button>
      </section>
      <section className="card pad stack">
        <b>Ownership</b>
        <small className="muted">@{user.username} is the owner. Nobody else can open Owner Command. If you give it up, your tasks, chats and decisions stay saved and come back if an admin sets it up again.</small>
        <button className="btn ghost danger-txt" onClick={() => setSheet({ kind: 'release' })}>Give up ownership</button>
      </section>
    </>
  );
}

function EditSheet({ expert, onClose, reload }) {
  const [f, setF] = useState({ name: expert ? expert.name : '', role: expert ? expert.role : '', duties: expert ? expert.duties || '' : '', notes: expert ? expert.notes : '' });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [sure, setSure] = useState(false);
  const save = async () => {
    if (!f.name.trim() || busy) return; setBusy(true); setErr('');
    try { await saveExpert(expert && expert.id, { name: f.name.trim(), role: f.role.trim(), duties: f.duties.trim(), notes: f.notes.trim() }); toast('Saved.'); reload(); onClose(); } catch (e) { setErr(e.message || 'Could not save.'); setBusy(false); }
  };
  const del = async () => { if (!sure) { setSure(true); return; } try { await deleteExpert(expert.id); toast('Expert deleted.'); reload(); onClose(); } catch (e) { setErr(e.message); } };
  return (
    <Sheet title={expert ? 'Edit expert' : 'Add expert'} onClose={onClose}>
      <label htmlFor="oc-n">Name</label><input id="oc-n" className="input" maxLength={60} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      <label htmlFor="oc-r">What this expert is for</label><input id="oc-r" className="input" maxLength={160} placeholder="Example: Helps me write replies to users" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} />
      <label htmlFor="oc-d">Their work (one duty per line)</label><textarea id="oc-d" className="input" rows={4} maxLength={2000} placeholder={'Example:\nWrite replies to user problems\nKeep the FAQ up to date'} value={f.duties} onChange={(e) => setF({ ...f, duties: e.target.value })} />
      <label htmlFor="oc-t">Standing notes (the expert always follows these)</label><textarea id="oc-t" className="input" rows={4} maxLength={1500} placeholder="Example: Keep answers under 100 words." value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
      {err && <p className="form-err">{err}</p>}
      <button className="btn primary big" disabled={!f.name.trim() || busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button>
      {expert && <button className={'btn big ' + (sure ? 'danger' : 'ghost danger-txt')} onClick={del}>{sure ? 'Tap again to delete this expert and its tasks' : 'Delete expert'}</button>}
    </Sheet>
  );
}

function ReleaseSheet({ user, onClose }) {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const go_ = async () => { setBusy(true); try { await ownerRelease(); forgetOwnerState(user.id); toast('Ownership given up.'); location.hash = '#/menu'; location.reload(); } catch (e) { setErr(e.message); setBusy(false); } };
  return (
    <Sheet title="Give up ownership?" onClose={onClose}>
      <p>After this, Owner Command is hidden for everyone until an admin sets it up again. Nothing is deleted.</p>
      {err && <p className="form-err">{err}</p>}
      <div className="row gap"><button className="btn ghost grow" onClick={onClose}>Cancel</button><button className="btn danger grow" disabled={busy} onClick={go_}>{busy ? 'Working…' : 'Give up'}</button></div>
    </Sheet>
  );
}
