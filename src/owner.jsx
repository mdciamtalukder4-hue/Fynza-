import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { IoFlash, IoBusiness, IoList, IoSettings, IoSparkles, IoSend, IoShieldCheckmark, IoEye, IoGlobe, IoCompass } from 'react-icons/io5';
import { useStore, me } from './store.js';
import { Sheet, toast, Empty, go } from './ui.jsx';
import { Head } from './more.jsx';
import {
  useOwnerState, ownerClaim, ownerRelease, seedDefault, ownerAi, loadAll, createTask, patchTask, deleteTask, addDecision, deleteDecision,
  saveExpert, deleteExpert, loadMessages, clearMessages, rememberOwnerState, forgetOwnerState, reviewTask, teamReview,
} from './ownerApi.js';
import { TodayTab, WebTab, Chain, OfficerList, T, ago, STATUS_KEYS } from './ownerOps.jsx';
import { L, useLang, setLang, tr, trExpert, trTask, statusText } from './ownerBn.js';
import { GuideTab, useTicks, guideLeft } from './ownerGuide.jsx';

// Owner Command: the FYNZA "government". Owner = head of state, Captain = Prime Minister, experts = ministers, officers = automatic checks.
// Experts only write plans and drafts. The officers only look. The only things that can change FYNZA are the requests under "Needs your OK",
// and only after the owner taps approve. Who may open this is decided by the server, not by this screen.
// Everything on these screens is in simple Bangla by default (the owner reads Bangla), with a switch to English (src/ownerBn.js).

const RANGES = () => [[7, L('Last 7 days', 'গত ৭ দিন')], [30, L('Last 30 days', 'গত ৩০ দিন')], [90, L('Last 90 days', 'গত ৯০ দিন')], [0, L('All time', 'সব সময়')]];
const inRange = (iso, days) => !days || Date.now() - T(iso) <= days * 864e5;
const initials = (n) => String(n).split(/\s+/).filter((w) => /^[A-Za-z0-9]/.test(w) && !/^(of|and|the)$/i.test(w)).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
const hue = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
const copy = async (t) => { try { await navigator.clipboard.writeText(t); toast(L('Copied.', 'কপি হয়েছে।')); } catch (e) { toast(L('Could not copy. Select the text and copy it.', 'কপি করা যায়নি। লেখাটা সিলেক্ট করে কপি করুন।')); } };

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
  useLang();
  if (!user || !user.cloud || user.role !== 'admin') return <NotAvailable />;
  if (state === null) return <div className="stack"><Head title={L('Owner Command', 'মালিকের কমান্ড')} /><p className="muted pad">{L('Checking…', 'দেখা হচ্ছে…')}</p></div>;
  if (state === 'can_claim') return <Claim user={user} />;
  if (state !== 'owner') return <NotAvailable />;
  return <Board user={user} />;
}

function LangSwitch() {
  const lang = useLang();
  return (
    <div className="oc-lang" role="group" aria-label={L('Language', 'ভাষা')}>
      <button className={lang === 'bn' ? 'on' : ''} aria-pressed={lang === 'bn'} onClick={() => setLang('bn')}>বাংলা</button>
      <button className={lang === 'en' ? 'on' : ''} aria-pressed={lang === 'en'} onClick={() => setLang('en')}>English</button>
    </div>
  );
}

function Claim({ user }) {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const go_ = async () => {
    setBusy(true); setErr('');
    try { await ownerClaim(); rememberOwnerState(user.id, 'owner'); location.reload(); } catch (e) { setErr(e.message || L('Could not set it up.', 'চালু করা যায়নি।')); setBusy(false); }
  };
  return (
    <div className="stack">
      <Head title={L('Owner Command', 'মালিকের কমান্ড')} />
      <LangSwitch />
      <section className="card pad oc-claim">
        <IoShieldCheckmark size={34} color="#0F766E" />
        <h3>{L('Set up your private team', 'আপনার নিজের টিম চালু করুন')}</h3>
        <p>{L('Owner Command is your control room for FYNZA: a Captain, AI ministers (planning, design, testing, security, marketing, support and more) and automatic officers that keep checking the app and the website. Only you can open it.', 'Owner Command হলো FYNZA-র জন্য আপনার কন্ট্রোল রুম: একজন ক্যাপ্টেন, AI মন্ত্রীরা (পরিকল্পনা, ডিজাইন, টেস্ট, নিরাপত্তা, মার্কেটিং, সহায়তা ইত্যাদি) আর অটো-কর্মকর্তারা যারা অ্যাপ ও ওয়েবসাইট দেখতে থাকে। শুধু আপনি এটা খুলতে পারবেন।')}</p>
        <p><b>{L('This will make @' + user.username + ' the one and only owner.', 'এতে @' + user.username + ' একমাত্র owner হবে।')}</b> {L('Nobody else can open it, not even the other admin account. You can give it up later in Settings.', 'আর কেউ এটা খুলতে পারবে না, অন্য অ্যাডমিনও না। পরে সেটিং থেকে ছেড়ে দিতে পারবেন।')}</p>
        <p className="muted">{L('The ministers only write plans, checklists and drafts. The officers only look. Anything that would change FYNZA waits for your OK first. AI answers can be wrong, so always check them.', 'মন্ত্রীরা শুধু পরিকল্পনা, চেকলিস্ট ও খসড়া লেখে। কর্মকর্তারা শুধু দেখে। FYNZA বদলাতে পারে এমন কিছু আগে আপনার অনুমতির অপেক্ষায় থাকে। AI-র উত্তর ভুল হতে পারে, তাই সবসময় যাচাই করুন।')}</p>
        {err && <p className="form-err">{err}</p>}
        <button className="btn primary big" disabled={busy} onClick={go_}>{busy ? L('Setting up…', 'চালু হচ্ছে…') : L('Make this account the owner', 'এই অ্যাকাউন্টকে owner করুন')}</button>
        <button className="btn ghost big" onClick={() => go('#/menu')}>{L('Not now', 'এখন না')}</button>
      </section>
    </div>
  );
}

function Board({ user }) {
  useLang();
  const [data, setData] = useState(null); const [err, setErr] = useState('');
  const [tab, setTab] = useState('today'); const [days, setDays] = useState(7);
  const [ai, setAi] = useState('checking');
  const [sheet, setSheet] = useState(null);
  const ticks = useTicks();
  const [filter, setFilter] = useState({ expert: '', status: '' });
  const load = useCallback(async () => { try { setData(await loadAll()); setErr(''); } catch (e) { setErr(e.message || L('Could not load.', 'লোড করা যায়নি।')); } }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { ownerAi({ mode: 'status' }).then((r) => setAi(r && r.ai ? 'ready' : 'nokey')).catch(() => setAi('down')); }, []);
  const AIPILL = { checking: [L('Checking AI…', 'AI দেখা হচ্ছে…'), ''], ready: [L('AI ready', 'AI চালু'), 'ok'], nokey: [L('AI key missing', 'AI key নেই'), 'warn'], down: [L('AI not reachable', 'AI-তে পৌঁছানো যাচ্ছে না'), 'bad'] }[ai];
  const TABS = [['today', L('Today', 'আজ'), IoFlash], ['guide', L('Guide', 'গাইড'), IoCompass], ['web', L('Website', 'ওয়েবসাইট'), IoGlobe], ['tasks', L('Tasks', 'কাজ'), IoList], ['gov', L('Government', 'সরকার'), IoBusiness], ['captain', L('Captain', 'ক্যাপ্টেন'), IoEye], ['decisions', L('Decisions', 'সিদ্ধান্ত'), IoShieldCheckmark], ['settings', L('Settings', 'সেটিং'), IoSettings]];
  const close = () => setSheet(null);
  if (!data) return <div className="stack"><Head title={L('Owner Command', 'মালিকের কমান্ড')} />{err ? <><p className="form-err pad">{err}</p><button className="btn ghost" onClick={load}>{L('Try again', 'আবার চেষ্টা করুন')}</button></> : <p className="muted pad">{L('Loading your team…', 'আপনার টিম লোড হচ্ছে…')}</p>}</div>;
  const { experts, tasks, decisions, reviews, ops } = data;
  const common = { experts, tasks, decisions, reviews, ops, days, reload: load, ai, setSheet };
  const toTasks = (f) => { setFilter(f); setTab('tasks'); };
  return (
    <div className="stack oc">
      <Head title={L('Owner Command', 'মালিকের কমান্ড')} />
      <section className="card pad oc-top">
        <div className="row gap wrap"><div className="grow"><b>{L('Owner Command', 'মালিকের কমান্ড')}</b><small className="muted" style={{ display: 'block' }}>{L('Only you can see this. FYNZA is checked automatically. Nothing is changed without your OK.', 'এটা শুধু আপনি দেখতে পান। FYNZA নিজে নিজে চেক হয়। আপনার অনুমতি ছাড়া কিছু বদলায় না।')}</small></div><span className={'oc-pill ' + AIPILL[1]}>{AIPILL[0]}</span></div>
        <LangSwitch />
        {ai === 'nokey' && <p className="oc-warn">{L('The AI key is not added yet, so experts cannot answer. Your instructions are still saved. See Settings → AI connection.', 'AI key এখনো বসানো হয়নি, তাই বিশেষজ্ঞরা উত্তর দিতে পারছে না। আপনার নির্দেশ সেভ থাকছে। সেটিং → AI সংযোগ দেখুন।')}</p>}
        {ai === 'down' && <p className="oc-warn">{L('The AI service could not be reached. Your instructions are still saved.', 'AI সার্ভিসে পৌঁছানো যায়নি। আপনার নির্দেশ সেভ থাকছে।')}</p>}
      </section>
      <div className="oc-tabs" role="tablist">{TABS.map(([k, l, I]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}><I size={16} />{l}{k === 'guide' && guideLeft(ai, ticks) > 0 && <b className="oc-badge">{guideLeft(ai, ticks)}</b>}</button>)}</div>
      {err && <p className="form-err">{err}</p>}
      {tab === 'today' && <TodayTab {...common} goTask={toTasks} />}
      {tab === 'guide' && <GuideTab ai={ai} />}
      {tab === 'web' && <WebTab {...common} goTask={toTasks} />}
      {tab === 'gov' && <GovTab {...common} user={user} setDays={setDays} goTasks={(eid) => { setFilter({ expert: eid, status: '' }); setTab('tasks'); }} />}
      {tab === 'tasks' && <TasksTab {...common} filter={filter} setFilter={setFilter} />}
      {tab === 'captain' && <CaptainTab {...common} goTask={toTasks} />}
      {tab === 'decisions' && <DecisionsTab {...common} />}
      {tab === 'settings' && <SettingsTab {...common} user={user} />}
      {sheet && sheet.kind === 'give' && <GiveSheet expert={sheet.expert} task={sheet.task} onClose={close} reload={load} />}
      {sheet && sheet.kind === 'chat' && <ChatSheet expert={sheet.expert} onClose={close} />}
      {sheet && sheet.kind === 'details' && <DetailsSheet expert={experts.find((e) => e.id === sheet.expert.id) || sheet.expert} tasks={tasks} days={days} onClose={close} reload={load} setSheet={setSheet} />}
      {sheet && sheet.kind === 'edit' && <EditSheet expert={sheet.expert} onClose={close} reload={load} />}
      {sheet && sheet.kind === 'release' && <ReleaseSheet user={user} onClose={close} />}
    </div>
  );
}

// ---------------- Government ----------------
function GovTab({ experts, tasks, ops, user, days, setDays, setSheet, goTasks }) {
  const active = experts.filter((e) => e.status === 'active').length;
  const open = tasks.filter((t) => t.status === 'open').length; const ready = tasks.filter((t) => t.status === 'ready').length;
  return (
    <>
      <Chain user={user} experts={experts} ops={ops} />
      <section className="oc-sum card pad">
        <div><b>{experts.length}</b><small>{L('Experts', 'বিশেষজ্ঞ')}</small></div><div><b>{active}</b><small>{L('Active', 'চালু')}</small></div><div><b>{open}</b><small>{L('Waiting', 'অপেক্ষায়')}</small></div><div><b>{ready}</b><small>{L('To review', 'দেখার বাকি')}</small></div>
      </section>
      <label className="row gap oc-range"><small className="muted grow">{L('Numbers below are for', 'নিচের সংখ্যা কোন সময়ের')}</small><select className="input sel" aria-label={L('Date range', 'সময়')} value={days} onChange={(e) => setDays(Number(e.target.value))}>{RANGES().map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      {!experts.length && <Empty title={L('No experts yet', 'এখনো কোনো বিশেষজ্ঞ নেই')} text={L('Open Settings and tap “Add missing default experts” to get the starting team.', 'সেটিং খুলে "ডিফল্ট বিশেষজ্ঞ যোগ করুন" চাপুন, তাহলে শুরুর টিম পাবেন।')} />}
      {experts.map((e) => {
        const st = stat(tasks, e.id, days); const cur = currentTask(tasks, e.id); const x = trExpert(e);
        return (
          <section key={e.id} className={'card pad oc-card' + (e.status === 'paused' ? ' paused' : '')}>
            <div className="row gap">
              <span className="oc-av" style={{ background: `hsl(${hue(e.name)} 60% 46%)` }} aria-hidden="true">{initials(e.name)}</span>
              <div className="grow"><b className="oc-name">{x.name}</b><small className="muted oc-role">{e.key === 'captain' ? L('Prime Minister · ', 'প্রধানমন্ত্রী · ') : ''}{x.role}</small></div>
              <span className={'oc-dot ' + e.status}>{e.status === 'active' ? L('Active', 'চালু') : L('Paused', 'বন্ধ')}</span>
            </div>
            {x.duties.length > 0 && <details className="oc-duty"><summary>{L('Their work (' + x.duties.length + ' duties)', 'তাদের কাজ (' + x.duties.length + 'টি)')}</summary><ul>{x.duties.map((d, i) => <li key={i}>{d}</li>)}</ul></details>}
            <OfficerList expert={e} ops={ops} />
            <p className="oc-cur"><small className="muted">{L('Current task', 'বর্তমান কাজ')}</small><span>{cur ? tr(cur.title) : L('No pending task on record', 'অপেক্ষার কোনো কাজ নেই')}</span></p>
            <div className="oc-prog"><div className="row"><small className="muted grow">{L('Recorded tasks completed', 'রেকর্ড করা কাজের মধ্যে শেষ')}</small><small><b>{st.pct === null ? L('No work on record', 'কাজের রেকর্ড নেই') : st.pct + '%'}</b></small></div>
              {st.pct !== null && <div className="oc-bar" role="progressbar" aria-valuenow={st.pct} aria-valuemin="0" aria-valuemax="100"><i style={{ width: st.pct + '%' }} /></div>}
              {st.pct !== null && <small className="muted">{L(st.done + ' done of ' + st.total + ' recorded', st.total + 'টির মধ্যে ' + st.done + 'টি শেষ')}</small>}
            </div>
            <div className="oc-btns">
              <button className="btn primary" disabled={e.status === 'paused'} onClick={() => setSheet({ kind: 'give', expert: e })}>{L('Give instruction', 'নির্দেশ দিন')}</button>
              <button className="btn ghost sm" onClick={() => goTasks(e.id)}>{L('Tasks', 'কাজ')}{st.open + st.ready > 0 && <em className="count">{st.open + st.ready}</em>}</button>
              <button className="btn ghost sm" onClick={() => setSheet({ kind: 'details', expert: e })}>{L('Details', 'বিস্তারিত')}</button>
              <button className="btn ghost sm" disabled={e.status === 'paused'} onClick={() => setSheet({ kind: 'chat', expert: e })}>{L('Chat', 'চ্যাট')}</button>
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
  const name = trExpert(expert).name;
  const run = async (row) => {
    setBusy(true); setErr('');
    try { const r = await ownerAi({ mode: 'task', expert_id: expert.id, task_id: row.id }); setAnswer(r.text || ''); } catch (e) { setErr(e.message || L('The AI could not answer.', 'AI উত্তর দিতে পারেনি।')); }
    setBusy(false); reload();
  };
  const send = async () => {
    const t = text.trim(); if (!t || busy) return;
    setBusy(true); setErr('');
    let row; try { row = await createTask(expert.id, t); setSaved(row); } catch (e) { setErr(e.message || L('Could not save.', 'সেভ করা যায়নি।')); setBusy(false); return; }
    reload(); await run(row);
  };
  useEffect(() => { if (task && !task.result) run(task); }, []); // eslint-disable-line
  const markDone = async () => { try { await patchTask(saved.id, { status: 'done', done_at: new Date().toISOString() }); toast(L('Marked as done.', 'শেষ করা হলো।')); reload(); onClose(); } catch (e) { toast(e.message); } };
  return (
    <Sheet title={name} onClose={onClose}>
      {!saved && <>
        <label htmlFor="oc-ins">{L('What should ' + name + ' do?', name + '-কে কী করতে হবে?')}</label>
        <textarea id="oc-ins" className="input" rows={5} maxLength={1500} autoFocus placeholder={L('Example: Write a 7-day plan to get my first 100 users.', 'যেমন: প্রথম ১০০ জন ব্যবহারকারী পাওয়ার ৭ দিনের পরিকল্পনা লেখো।')} value={text} onChange={(e) => setText(e.target.value)} />
        <small className="muted">{text.length}/1500. {L('The expert will write a plan or draft. Nothing is posted or changed for you.', 'বিশেষজ্ঞ একটা পরিকল্পনা বা খসড়া লিখবে। আপনার হয়ে কিছু পোস্ট বা বদলানো হবে না।')} {L('', 'বাংলায় লিখলে সাধারণত উত্তরও বাংলায় আসে।')}</small>
        {err && <p className="form-err">{err}</p>}
        <button className="btn primary big" disabled={!text.trim() || busy} onClick={send}><IoSend size={16} /> {busy ? L('Saving…', 'সেভ হচ্ছে…') : L('Send instruction', 'নির্দেশ পাঠান')}</button>
      </>}
      {saved && <>
        <div className="oc-you"><small className="muted">{L('Your instruction', 'আপনার নির্দেশ')}</small><div>{tr(saved.title)}</div></div>
        {busy && <p className="muted">{L(name + ' is writing…', name + ' লিখছে…')}</p>}
        {answer && <><small className="muted">{L(name + ' wrote this draft. It may contain mistakes, so check it before you use it.', name + ' এই খসড়া লিখেছে। এতে ভুল থাকতে পারে, তাই ব্যবহারের আগে যাচাই করুন।')}</small><Rich text={answer} /></>}
        {err && <><p className="form-err">{err}</p><p className="muted">{L('Your instruction is saved on the Tasks board.', 'আপনার নির্দেশ "কাজ" বোর্ডে সেভ আছে।')}</p></>}
        <div className="row gap wrap">
          {!busy && !answer && <button className="btn primary grow" onClick={() => run(saved)}>{L('Try again', 'আবার চেষ্টা করুন')}</button>}
          {answer && <button className="btn ghost grow" onClick={() => copy(answer)}>{L('Copy', 'কপি')}</button>}
          {answer && <button className="btn primary grow" onClick={markDone}>{L('Mark done', 'শেষ করুন')}</button>}
          <button className="btn ghost grow" onClick={onClose}>{L('Close', 'বন্ধ করুন')}</button>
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
  const name = trExpert(expert).name;
  useEffect(() => { loadMessages(expert.id).then(setMsgs).catch((e) => { setErr(e.message); setMsgs([]); }); }, [expert.id]);
  useEffect(() => { if (end.current && end.current.scrollIntoView) end.current.scrollIntoView({ block: 'end' }); }, [msgs, busy]);
  const send = async () => {
    const t = text.trim(); if (!t || busy) return;
    setBusy(true); setErr(''); setText('');
    setMsgs((m) => [...(m || []), { id: 'tmp' + Date.now(), role: 'user', content: t, created_at: new Date().toISOString() }]);
    try { const r = await ownerAi({ mode: 'chat', expert_id: expert.id, text: t }); setMsgs((m) => [...m, { id: 'a' + Date.now(), role: 'assistant', content: r.text || '', created_at: new Date().toISOString() }]); } catch (e) { setErr(e.message || L('The AI could not answer.', 'AI উত্তর দিতে পারেনি।')); }
    setBusy(false);
  };
  const clear = async () => { if (!sure) { setSure(true); return; } try { await clearMessages(expert.id); setMsgs([]); setSure(false); toast(L('Chat cleared.', 'চ্যাট মুছে ফেলা হয়েছে।')); } catch (e) { toast(e.message); } };
  return (
    <Sheet title={L('Chat · ', 'চ্যাট · ') + name} onClose={onClose}>
      <div className="oc-chat">
        {msgs === null && <p className="muted">{L('Loading…', 'লোড হচ্ছে…')}</p>}
        {msgs && !msgs.length && !busy && <p className="muted">{L('Ask ' + name + ' anything in your role area. Answers are drafts and advice, and can be wrong.', name + '-কে তার কাজের বিষয়ে যা খুশি জিজ্ঞেস করুন। উত্তর খসড়া ও পরামর্শ, ভুল হতে পারে।')}</p>}
        {(msgs || []).map((m) => <div key={m.id} className={'oc-msg ' + m.role}>{m.role === 'assistant' ? <Rich text={m.content} /> : m.content}</div>)}
        {busy && <div className="oc-msg assistant muted">{L('Writing…', 'লিখছে…')}</div>}
        <div ref={end} />
      </div>
      {err && <p className="form-err">{err}</p>}
      <div className="row gap">
        <textarea className="input grow" rows={2} maxLength={4000} placeholder={L('Type your message', 'আপনার মেসেজ লিখুন')} aria-label={L('Message', 'মেসেজ')} value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn primary" aria-label={L('Send', 'পাঠান')} disabled={!text.trim() || busy} onClick={send}><IoSend size={18} /></button>
      </div>
      {msgs && msgs.length > 0 && <button className={'btn sm ' + (sure ? 'danger' : 'ghost')} onClick={clear}>{sure ? L('Tap again to delete this chat', 'মুছতে আবার চাপুন') : L('Clear this chat', 'এই চ্যাট মুছুন')}</button>}
    </Sheet>
  );
}

// ---------------- Details ----------------
function DetailsSheet({ expert, tasks, days, onClose, reload, setSheet }) {
  const st = stat(tasks, expert.id, days); const all = stat(tasks, expert.id, 0);
  const mine = tasks.filter((t) => t.expert_id === expert.id).slice(0, 5); const x = trExpert(expert);
  const toggle = async () => { try { await saveExpert(expert.id, { status: expert.status === 'active' ? 'paused' : 'active' }); reload(); toast(expert.status === 'active' ? L('Paused.', 'বন্ধ করা হলো।') : L('Active again.', 'আবার চালু।')); } catch (e) { toast(e.message); } };
  return (
    <Sheet title={x.name} onClose={onClose}>
      <p>{x.role}</p>
      {x.duties.length > 0 && <><small className="muted">{L('Their work', 'তাদের কাজ')}</small><ul className="oc-ul">{x.duties.map((d, i) => <li key={i}>{d}</li>)}</ul></>}
      {expert.notes && <><small className="muted">{L('Your standing notes for this expert', 'এই বিশেষজ্ঞের জন্য আপনার স্থায়ী নোট')}</small><div className="oc-you">{expert.notes}</div></>}
      <div className="oc-sum"><div><b>{all.total}</b><small>{L('All tasks', 'সব কাজ')}</small></div><div><b>{all.done}</b><small>{L('Done', 'শেষ')}</small></div><div><b>{all.open + all.ready}</b><small>{L('Pending', 'বাকি')}</small></div><div><b>{st.pct === null ? '—' : st.pct + '%'}</b><small>{(RANGES().find((r) => r[0] === days) || RANGES()[0])[1]}</small></div></div>
      {mine.length > 0 && <><small className="muted">{L('Latest tasks', 'সাম্প্রতিক কাজ')}</small>{mine.map((t) => <div key={t.id} className="oc-mini"><span className="grow">{tr(t.title)}</span><em className={'oc-st ' + t.status}>{statusText(t.status)}</em></div>)}</>}
      {!mine.length && <p className="muted">{L('No work on record for this expert yet.', 'এই বিশেষজ্ঞের কাজের রেকর্ড এখনো নেই।')}</p>}
      <div className="row gap wrap">
        <button className="btn ghost grow" onClick={toggle}>{expert.status === 'active' ? L('Pause expert', 'বিশেষজ্ঞকে বন্ধ করুন') : L('Make active', 'চালু করুন')}</button>
        <button className="btn ghost grow" onClick={() => setSheet({ kind: 'edit', expert })}>{L('Edit', 'বদলান')}</button>
      </div>
    </Sheet>
  );
}

// ---------------- Captain ----------------
// Real checks computed from your records (no AI), plus optional AI review of answers. The Captain can miss mistakes and cannot verify real-world facts.
export function captainChecks(experts, tasks, now = Date.now()) {
  const byId = Object.fromEntries(experts.map((e) => [e.id, e])); const out = [];
  const days = (x) => (now - T(x)) / 864e5; const nm = (e) => trExpert(e).name;
  experts.forEach((e) => {
    const mine = tasks.filter((t) => t.expert_id === e.id); const pend = mine.filter((t) => t.status === 'open' || t.status === 'ready'); const n = nm(e);
    if (!String(e.duties || '').trim()) out.push({ level: 'warn', text: L(n + ' has no duties written.', n + '-এর কোনো দায়িত্ব লেখা নেই।'), expert: e.id });
    if (e.status === 'active' && !mine.length) out.push({ level: 'warn', text: L(n + ' has no tasks on record.', n + '-এর কোনো কাজের রেকর্ড নেই।'), expert: e.id });
    if (e.status === 'paused' && pend.length) out.push({ level: 'warn', text: L(n + ' is paused but has ' + pend.length + ' pending task(s).', n + ' বন্ধ আছে কিন্তু ' + pend.length + 'টি কাজ বাকি।'), expert: e.id });
  });
  tasks.forEach((t) => {
    const e = byId[t.expert_id]; const n = e ? nm(e) : L('Expert', 'বিশেষজ্ঞ'); const d = days(t.created_at); const ti = tr(t.title).slice(0, 60);
    if (t.status === 'open' && t.error) out.push({ level: 'bad', text: L(n + ': AI error on “' + t.title.slice(0, 60) + '” — ' + t.error, n + ': "' + ti + '" কাজে AI-র ভুল — ' + t.error), expert: t.expert_id, task: t.id });
    else if (t.status === 'open' && d > 2) out.push({ level: 'warn', text: L(n + ': waiting ' + Math.floor(d) + ' days with no answer — “' + t.title.slice(0, 60) + '”', n + ': ' + Math.floor(d) + ' দিন ধরে উত্তর নেই — "' + ti + '"'), expert: t.expert_id, task: t.id });
    if (t.status === 'ready' && d > 2) out.push({ level: 'warn', text: L(n + ': answer ready for ' + Math.floor(d) + ' days, not reviewed — “' + t.title.slice(0, 60) + '”', n + ': ' + Math.floor(d) + ' দিন ধরে উত্তর তৈরি, আপনি দেখেননি — "' + ti + '"'), expert: t.expert_id, task: t.id });
    if (t.verdict === 'fix' && (t.status === 'open' || t.status === 'ready')) out.push({ level: 'bad', text: L(n + ': the Captain marked FIX — “' + t.title.slice(0, 60) + '”', n + ': ক্যাপ্টেন বলেছে ঠিক করতে হবে — "' + ti + '"'), expert: t.expert_id, task: t.id });
  });
  const rank = (x) => (x.level === 'bad' ? 0 : x.task ? 1 : 2); // errors first, then stuck tasks, then expert-level notes
  return out.map((x, i) => ({ x, i })).sort((a, b) => rank(a.x) - rank(b.x) || a.i - b.i).map((o) => o.x);
}

function CaptainTab({ experts, tasks, reviews, reload, setSheet, goTask }) {
  const lang = useLang();
  const issues = useMemo(() => captainChecks(experts, tasks), [experts, tasks, lang]); // eslint-disable-line
  const unchecked = tasks.filter((t) => t.result && t.result.trim() && !t.reviewed_at && t.status !== 'cancelled');
  const captain = experts.find((e) => e.key === 'captain');
  const [busy, setBusy] = useState(''); const [err, setErr] = useState(''); const [open, setOpen] = useState(0); const [more, setMore] = useState(false); const [txt, setTxt] = useState('');
  const report = async () => { setBusy('report'); setErr(''); setTxt(''); try { const r = await ownerAi({ mode: 'report', days: 7 }); setTxt(r.text || ''); } catch (e) { setErr(e.message || L('The AI could not write the report.', 'AI রিপোর্ট লিখতে পারেনি।')); } setBusy(''); };
  const batch = async () => {
    setBusy('batch'); setErr(''); let n = 0;
    for (const t of unchecked.slice(0, 5)) { try { await reviewTask(t.id); n++; } catch (e) { setErr(e.message || L('The Captain could not check.', 'ক্যাপ্টেন যাচাই করতে পারেনি।')); break; } }
    setBusy(''); if (n) toast(L(n + ' answer(s) checked.', n + 'টি উত্তর যাচাই হয়েছে।')); reload();
  };
  const full = async () => { setBusy('full'); setErr(''); try { await teamReview(); toast(L('Team review saved.', 'টিম রিভিউ সেভ হয়েছে।')); setOpen(0); } catch (e) { setErr(e.message || L('The Captain could not write the review.', 'ক্যাপ্টেন রিভিউ লিখতে পারেনি।')); } setBusy(''); reload(); };
  const shown = more ? issues : issues.slice(0, 8);
  return (
    <>
      <section className={'card pad oc-cap ' + (issues.length ? 'warn' : 'ok')}>
        <b>{issues.length ? L(issues.length + ' thing(s) need attention', issues.length + 'টি বিষয় দেখা দরকার') : L('No problems found by the rules', 'নিয়ম অনুযায়ী কোনো সমস্যা পাওয়া যায়নি')}</b>
        <small className="muted">{L('The Captain checks your real records: duties, waiting tasks, AI errors and answers nobody reviewed. It also re-checks every problem the officers found and reopens work that is not really fixed. The AI check below can miss mistakes and cannot prove that facts are true or that something works. You decide.', 'ক্যাপ্টেন আপনার আসল রেকর্ড দেখে: দায়িত্ব, অপেক্ষার কাজ, AI-র ভুল, আর যে উত্তর কেউ দেখেনি। কর্মকর্তারা যে সমস্যা পায় তা আবার যাচাই করে, আর সত্যিই ঠিক না হলে কাজ আবার খুলে দেয়। নিচের AI-যাচাই ভুল মিস করতে পারে, আর তথ্য সত্য কিনা বা কিছু কাজ করে কিনা তা প্রমাণ করতে পারে না। সিদ্ধান্ত আপনার।')}</small>
      </section>
      {shown.map((x, i) => <button key={i} className={'oc-issue ' + x.level} onClick={() => goTask({ expert: x.expert, status: '' })}><span className="oc-evd" /><span className="grow">{x.text}</span></button>)}
      {issues.length > 8 && <button className="btn ghost sm" onClick={() => setMore(!more)}>{more ? L('Show less', 'কম দেখান') : L('Show all ' + issues.length, 'সব ' + issues.length + 'টি দেখান')}</button>}
      <section className="card pad stack">
        <b>{L('AI checks', 'AI দিয়ে যাচাই')}</b>
        <button className="btn primary" disabled={!!busy || !unchecked.length} onClick={batch}>{busy === 'batch' ? L('Checking…', 'যাচাই হচ্ছে…') : unchecked.length ? L('Check ' + Math.min(5, unchecked.length) + ' unchecked answer(s)', 'না-দেখা ' + Math.min(5, unchecked.length) + 'টি উত্তর যাচাই করুন') : L('All answers are checked', 'সব উত্তর যাচাই হয়েছে')}</button>
        <button className="btn ghost" disabled={!!busy} onClick={full}><IoSparkles size={16} /> {busy === 'full' ? L('Writing…', 'লিখছে…') : L('Ask the Captain for a full team review', 'ক্যাপ্টেনকে পুরো টিমের রিভিউ লিখতে বলুন')}</button>
        <button className="btn ghost" disabled={!!busy} onClick={report}><IoSparkles size={16} /> {busy === 'report' ? L('Writing…', 'লিখছে…') : L('Ask the Chief of Staff for a written report (7 days)', 'প্রধান সহকারীকে লিখিত রিপোর্ট (৭ দিন) লিখতে বলুন')}</button>
        {txt && <><small className="muted">{L('Written by AI from your task board. It can make mistakes.', 'আপনার কাজের বোর্ড থেকে AI লিখেছে। ভুল থাকতে পারে।')}</small><Rich text={txt} /><button className="btn ghost sm" onClick={() => copy(txt)}>{L('Copy', 'কপি')}</button></>}
        {err && <p className="form-err">{err}</p>}
        {captain && <div className="row gap"><button className="btn ghost sm grow" onClick={() => setSheet({ kind: 'give', expert: captain })}>{L('Give the Captain an instruction', 'ক্যাপ্টেনকে নির্দেশ দিন')}</button><button className="btn ghost sm grow" onClick={() => setSheet({ kind: 'chat', expert: captain })}>{L('Chat', 'চ্যাট')}</button></div>}
      </section>
      {!reviews.length && <Empty title={L('No report yet', 'এখনো কোনো রিপোর্ট নেই')} text={L('The Captain writes a short report by itself once a day. You can also ask for a full team review above.', 'ক্যাপ্টেন দিনে একবার নিজে ছোট রিপোর্ট লেখে। উপরে বলে পুরো টিমের রিভিউও চাইতে পারেন।')} />}
      {reviews.slice(0, 4).map((r, i) => <section key={r.id} className="card pad stack"><button className="oc-trow" onClick={() => setOpen(open === i + 1 ? 0 : i + 1)} aria-expanded={open === i + 1}><span className="grow"><small className="muted">{/^Cabinet report/.test(r.summary) ? L('Cabinet report · automatic', 'মন্ত্রিসভার রিপোর্ট · অটোমেটিক') : L('Team review', 'টিম রিভিউ')} · {ago(r.created_at)}</small><span className="oc-ttl">{L(r.flags + ' problem(s) found by the rules', 'নিয়ম অনুযায়ী ' + r.flags + 'টি সমস্যা পাওয়া গেছে')}</span></span></button>{open === i + 1 && <><Rich text={tr(r.summary)} /><button className="btn ghost sm" onClick={() => copy(tr(r.summary))}>{L('Copy', 'কপি')}</button></>}</section>)}
    </>
  );
}

// ---------------- Tasks ----------------
function TasksTab({ experts, tasks, ai, filter, setFilter, reload, setSheet }) {
  const [chk, setChk] = useState('');
  const byId = useMemo(() => Object.fromEntries(experts.map((e) => [e.id, e])), [experts]);
  const list = tasks.filter((t) => (!filter.expert || t.expert_id === filter.expert) && (!filter.status || t.status === filter.status));
  const [open, setOpen] = useState(null);
  const act = async (fn, msg) => { try { await fn(); if (msg) toast(msg); reload(); } catch (e) { toast(e.message || L('Failed.', 'হয়নি।')); } };
  const check = async (t) => { setChk(t.id); try { const r = await reviewTask(t.id); toast(r.verdict === 'pass' ? L('Captain: looks OK.', 'ক্যাপ্টেন: ঠিক আছে মনে হচ্ছে।') : r.verdict === 'fix' ? L('Captain: needs a fix.', 'ক্যাপ্টেন: ঠিক করতে হবে।') : L('Captain wrote notes.', 'ক্যাপ্টেন নোট লিখেছে।')); } catch (e) { toast(e.message || L('The Captain could not check it.', 'ক্যাপ্টেন যাচাই করতে পারেনি।')); } setChk(''); reload(); };
  const aiWait = tasks.filter((t) => t.status === 'open' && t.source !== 'captain').length;
  const autoOpen = tasks.filter((t) => t.status === 'open' && t.source === 'captain').length;
  return (
    <>
      {(aiWait > 0 || autoOpen > 0) && (
        <section className="card pad stack oc-why">
          <b>{L('Why are many tasks “Waiting”?', 'কেন অনেক কাজ "অপেক্ষায়"?')}</b>
          {aiWait > 0 && <small>{ai === 'ready'
            ? L(aiWait + ' task(s) have no answer yet. Open one and tap “Get answer”.', aiWait + 'টি কাজের উত্তর এখনো নেওয়া হয়নি। একটা খুলে "উত্তর নিন" চাপুন।')
            : L(aiWait + ' task(s) are waiting for an AI minister to answer. The AI is not switched on yet because the Gemini key is not added. After you add the key, open a task and tap “Get answer”. Until then they just wait. Nothing is lost.', aiWait + 'টি কাজ AI মন্ত্রীর উত্তরের অপেক্ষায়। AI এখনো চালু হয়নি, কারণ Gemini key বসানো নেই। key বসানোর পর কাজ খুলে "উত্তর নিন" চাপলে উত্তর আসবে। তার আগ পর্যন্ত এরা অপেক্ষায় থাকবে। কিছু হারাচ্ছে না।')}</small>}
          {autoOpen > 0 && <small>{L(autoOpen + ' “Auto” task(s) were opened by the system when it found a problem. They close by themselves when the problem is gone. You do not need to do anything for them.', autoOpen + 'টি "অটো" কাজ সিস্টেম নিজে খুলেছে, কোনো সমস্যা পেয়ে। সমস্যা মিটলে এরা নিজে বন্ধ হয়ে যায়। এগুলোর জন্য আপনার কিছু করতে হবে না।')}</small>}
        </section>
      )}
      <section className="card pad stack">
        <div className="row gap wrap">
          <select className="input sel grow" aria-label={L('Expert', 'বিশেষজ্ঞ')} value={filter.expert} onChange={(e) => setFilter({ ...filter, expert: e.target.value })}><option value="">{L('All experts', 'সব বিশেষজ্ঞ')}</option>{experts.map((e) => <option key={e.id} value={e.id}>{trExpert(e).name}</option>)}</select>
          <select className="input sel" aria-label={L('Status', 'অবস্থা')} value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value })}><option value="">{L('All', 'সব')}</option>{STATUS_KEYS.map((k) => <option key={k} value={k}>{statusText(k)}</option>)}</select>
        </div>
        <small className="muted">{L('“Answer ready” means the expert wrote a draft for you to review. Only you can mark a task Done.', '"উত্তর তৈরি" মানে বিশেষজ্ঞ আপনার জন্য একটা খসড়া লিখেছে, আপনি পড়ে দেখবেন। শুধু আপনি কাজ "শেষ" করতে পারেন।')}</small>
      </section>
      {!list.length && <Empty title={L('No tasks', 'কোনো কাজ নেই')} text={L('Give an instruction to an expert on the Government tab. It will show up here.', '"সরকার" ট্যাবে কোনো বিশেষজ্ঞকে নির্দেশ দিন। সেটা এখানে দেখা যাবে।')} />}
      {list.map((t) => {
        const e = byId[t.expert_id]; const o = open === t.id; const x = trTask(t);
        return (
          <section key={t.id} className="card pad oc-task">
            <button className="oc-trow" onClick={() => setOpen(o ? null : t.id)} aria-expanded={o}>
              <span className="grow"><small className="muted">{e ? trExpert(e).name : L('Expert', 'বিশেষজ্ঞ')} · {ago(t.created_at)}</small><span className="oc-ttl">{x.title}</span></span>
              <span className="oc-chips"><em className={'oc-st ' + t.status}>{statusText(t.status)}</em>{t.source === 'plan' && <em className="oc-st plan">{L('Planned', 'পরিকল্পিত')}</em>}{t.source === 'captain' && <em className="oc-st plan">{L('Auto', 'অটো')}</em>}{t.verdict === 'pass' && <em className="oc-st done">{L('Captain OK', 'ক্যাপ্টেন: ঠিক')}</em>}{t.verdict === 'fix' && <em className="oc-st fix">{L('Needs fix', 'ঠিক করতে হবে')}</em>}</span>
            </button>
            {o && <div className="stack">
              {t.error && t.status === 'open' && <p className="form-err">{t.error}</p>}
              {t.result ? <Rich text={t.result} /> : <p className="muted">{t.source === 'captain' ? L('No answer needed. The system closes this task by itself when the problem is gone.', 'উত্তর লাগবে না। সমস্যা মিটলে সিস্টেম নিজে এই কাজ বন্ধ করবে।') : L('No answer yet.', 'এখনো উত্তর নেই।')}</p>}
              {t.review && <div className={'oc-rev ' + (t.verdict || '')}><small className="muted">{L("Captain's check", 'ক্যাপ্টেনের যাচাই')}{t.reviewed_at ? ' · ' + ago(t.reviewed_at) : ''}</small><Rich text={x.review} /></div>}
              <div className="row gap wrap">
                {e && t.status === 'open' && t.source !== 'captain' && <button className="btn primary sm" onClick={() => setSheet({ kind: 'give', expert: e, task: t })}>{L('Get answer', 'উত্তর নিন')}</button>}
                {t.status === 'ready' && <button className="btn primary sm" onClick={() => act(() => patchTask(t.id, { status: 'done', done_at: new Date().toISOString() }), L('Marked as done.', 'শেষ করা হলো।'))}>{L('Mark done', 'শেষ করুন')}</button>}
                {t.status === 'done' && <button className="btn ghost sm" onClick={() => act(() => patchTask(t.id, { status: t.result ? 'ready' : 'open', done_at: null }), L('Reopened.', 'আবার খোলা হলো।'))}>{L('Reopen', 'আবার খুলুন')}</button>}
                {(t.status === 'open' || t.status === 'ready') && <button className="btn ghost sm" onClick={() => act(() => patchTask(t.id, { status: 'cancelled' }), L('Cancelled.', 'বাতিল করা হলো।'))}>{L('Cancel', 'বাতিল')}</button>}
                {t.status === 'cancelled' && <button className="btn ghost sm" onClick={() => act(() => patchTask(t.id, { status: t.result ? 'ready' : 'open' }), L('Reopened.', 'আবার খোলা হলো।'))}>{L('Reopen', 'আবার খুলুন')}</button>}
                {t.result && <button className="btn ghost sm" disabled={chk === t.id} onClick={() => check(t)}>{chk === t.id ? L('Checking…', 'যাচাই হচ্ছে…') : t.reviewed_at ? L('Check again', 'আবার যাচাই') : L('Captain check', 'ক্যাপ্টেন যাচাই')}</button>}
                {t.result && <button className="btn ghost sm" onClick={() => copy(t.result)}>{L('Copy', 'কপি')}</button>}
                {t.result && <button className="btn ghost sm" onClick={() => act(() => addDecision(t.title.slice(0, 200), t.result.slice(0, 2000)), L('Saved to Decisions.', 'সিদ্ধান্তে রাখা হয়েছে।'))}>{L('Save as decision', 'সিদ্ধান্ত হিসেবে রাখুন')}</button>}
                <button className="btn ghost sm danger-txt" onClick={() => act(() => deleteTask(t.id), L('Deleted.', 'মুছে ফেলা হয়েছে।'))}>{L('Delete', 'মুছুন')}</button>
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
  const add = async (e) => { e.preventDefault(); if (!title.trim() || busy) return; setBusy(true); try { await addDecision(title.trim(), note.trim()); setTitle(''); setNote(''); reload(); toast(L('Decision saved.', 'সিদ্ধান্ত সেভ হয়েছে।')); } catch (er) { toast(er.message); } setBusy(false); };
  return (
    <>
      <form className="card pad stack" onSubmit={add}>
        <b>{L('Write down a decision', 'একটা সিদ্ধান্ত লিখে রাখুন')}</b>
        <input className="input" maxLength={200} placeholder={L('What did you decide?', 'কী সিদ্ধান্ত নিলেন?')} aria-label={L('Decision', 'সিদ্ধান্ত')} value={title} onChange={(e) => setTitle(e.target.value)} />
        <textarea className="input" rows={3} maxLength={2000} placeholder={L('Why, and what happens next (optional)', 'কেন, আর এরপর কী হবে (না লিখলেও চলে)')} aria-label={L('Note', 'নোট')} value={note} onChange={(e) => setNote(e.target.value)} />
        <button className="btn primary" disabled={!title.trim() || busy}>{L('Save decision', 'সিদ্ধান্ত সেভ করুন')}</button>
      </form>
      {!decisions.length && <Empty title={L('No decisions yet', 'এখনো কোনো সিদ্ধান্ত নেই')} text={L('Keep a simple log of what you decided and why.', 'কী সিদ্ধান্ত নিলেন আর কেন, তার একটা সহজ খাতা রাখুন।')} />}
      {decisions.map((d) => (
        <section key={d.id} className="card pad">
          <div className="row gap"><div className="grow"><b>{d.title}</b><small className="muted" style={{ display: 'block' }}>{new Date(d.decided_on + 'T00:00:00').toLocaleDateString()}</small></div><button className="btn ghost sm danger-txt" onClick={async () => { try { await deleteDecision(d.id); reload(); } catch (e) { toast(e.message); } }}>{L('Delete', 'মুছুন')}</button></div>
          {d.note && <p className="oc-note">{d.note}</p>}
        </section>
      ))}
    </>
  );
}

// ---------------- Settings ----------------
function SettingsTab({ experts, user, ai, setSheet, reload }) {
  const [busy, setBusy] = useState(false);
  const seed = async () => { setBusy(true); try { const n = await seedDefault(); toast(Number(n) ? L(n + ' expert(s) added.', n + ' জন বিশেষজ্ঞ যোগ হয়েছে।') : L('Your team already has all default experts.', 'আপনার টিমে সব ডিফল্ট বিশেষজ্ঞ আগে থেকেই আছে।')); reload(); } catch (e) { toast(e.message); } setBusy(false); };
  return (
    <>
      <section className="card pad stack">
        <b>{L('AI connection', 'AI সংযোগ')}</b>
        <p className={'oc-pill ' + (ai === 'ready' ? 'ok' : ai === 'checking' ? '' : ai === 'nokey' ? 'warn' : 'bad')} style={{ alignSelf: 'flex-start' }}>{ai === 'ready' ? L('AI key found on the server', 'সার্ভারে AI key পাওয়া গেছে') : ai === 'nokey' ? L('AI key missing', 'AI key নেই') : ai === 'down' ? L('AI not reachable', 'AI-তে পৌঁছানো যাচ্ছে না') : L('Checking…', 'দেখা হচ্ছে…')}</p>
        <small className="muted">{L('The AI uses the same Gemini key as the FYNZA Assistant. The key is kept in Supabase → Edge Functions → Secrets (name GEMINI_API_KEY). It is never put in the app and never typed in chat. “Found” only means the key exists; Google can still refuse it.', 'AI সেই একই Gemini key ব্যবহার করে যা FYNZA Assistant ব্যবহার করে। key থাকে Supabase → Edge Functions → Secrets-এ (নাম GEMINI_API_KEY)। এটা অ্যাপে বসানো হয় না, চ্যাটেও লেখা হয় না। "পাওয়া গেছে" মানে শুধু key আছে; Google তবুও সেটা না-মানতে পারে।')}</small>
      </section>
      <section className="card pad stack">
        <b>{L('What can and cannot happen', 'কী হতে পারে আর কী পারে না')}</b>
        <small className="muted">{L('Ministers (AI) write advice, plans, checklists and drafts. They cannot post, send messages, spend money, run code or change the app or website files. Officers only look; they run by themselves about every 15 minutes on the server. The only things that can change FYNZA are the requests under “Needs your OK” on the Today tab (remove a post, comment, reel or listing; ban an account; close a report), and only after you tap approve. Every approved action is saved in the Admin log. AI answers can be wrong, so you decide. At most 80 AI answers per day.', 'মন্ত্রীরা (AI) পরামর্শ, পরিকল্পনা, চেকলিস্ট ও খসড়া লেখে। তারা পোস্ট করতে, মেসেজ পাঠাতে, টাকা খরচ করতে, কোড চালাতে বা অ্যাপ/ওয়েবসাইটের ফাইল বদলাতে পারে না। কর্মকর্তারা শুধু দেখে; সার্ভারে নিজে নিজে প্রায় প্রতি ১৫ মিনিটে চলে। FYNZA বদলাতে পারে শুধু "আজ" ট্যাবের "আপনার অনুমতি লাগবে" অংশের অনুরোধ (পোস্ট, মন্তব্য, রিল বা বিক্রির বিজ্ঞাপন সরানো; অ্যাকাউন্ট ব্যান; রিপোর্ট বন্ধ করা) — আর সেটাও আপনি অনুমতি দিলে তবেই। অনুমতি দেওয়া প্রতিটা কাজ Admin লগে লেখা থাকে। AI-র উত্তর ভুল হতে পারে, তাই সিদ্ধান্ত আপনার। দিনে সর্বোচ্চ ৮০টি AI উত্তর।')}</small>
      </section>
      <section className="card pad stack">
        <div className="row gap"><b className="grow">{L('Your ministers (' + experts.length + ')', 'আপনার মন্ত্রীরা (' + experts.length + ' জন)')}</b><button className="btn primary sm" onClick={() => setSheet({ kind: 'edit', expert: null })}>{L('Add expert', 'বিশেষজ্ঞ যোগ করুন')}</button></div>
        {experts.map((e) => <div key={e.id} className="oc-mini"><span className="grow"><b>{trExpert(e).name}</b><small className="muted" style={{ display: 'block' }}>{e.status === 'paused' ? L('Paused', 'বন্ধ') : L('Active', 'চালু')}</small></span><button className="btn ghost sm" onClick={() => setSheet({ kind: 'edit', expert: e })}>{L('Edit', 'বদলান')}</button></div>)}
        <button className="btn ghost" disabled={busy} onClick={seed}>{L('Add missing default experts', 'ডিফল্ট বিশেষজ্ঞ যোগ করুন (যারা নেই)')}</button>
      </section>
      <section className="card pad stack">
        <b>{L('Ownership', 'মালিকানা')}</b>
        <small className="muted">{L('@' + user.username + ' is the owner. Nobody else can open Owner Command. If you give it up, your tasks, chats and decisions stay saved and come back if an admin sets it up again.', '@' + user.username + ' হলো owner। আর কেউ Owner Command খুলতে পারে না। ছেড়ে দিলেও আপনার কাজ, চ্যাট ও সিদ্ধান্ত সেভ থাকে, কোনো অ্যাডমিন আবার চালু করলে ফিরে আসে।')}</small>
        <button className="btn ghost danger-txt" onClick={() => setSheet({ kind: 'release' })}>{L('Give up ownership', 'মালিকানা ছেড়ে দিন')}</button>
      </section>
    </>
  );
}

function EditSheet({ expert, onClose, reload }) {
  const [f, setF] = useState({ name: expert ? expert.name : '', role: expert ? expert.role : '', duties: expert ? expert.duties || '' : '', notes: expert ? expert.notes : '' });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [sure, setSure] = useState(false);
  const save = async () => {
    if (!f.name.trim() || busy) return; setBusy(true); setErr('');
    try { await saveExpert(expert && expert.id, { name: f.name.trim(), role: f.role.trim(), duties: f.duties.trim(), notes: f.notes.trim() }); toast(L('Saved.', 'সেভ হয়েছে।')); reload(); onClose(); } catch (e) { setErr(e.message || L('Could not save.', 'সেভ করা যায়নি।')); setBusy(false); }
  };
  const del = async () => { if (!sure) { setSure(true); return; } try { await deleteExpert(expert.id); toast(L('Expert deleted.', 'বিশেষজ্ঞকে মুছে ফেলা হয়েছে।')); reload(); onClose(); } catch (e) { setErr(e.message); } };
  return (
    <Sheet title={expert ? L('Edit expert', 'বিশেষজ্ঞ বদলান') : L('Add expert', 'বিশেষজ্ঞ যোগ করুন')} onClose={onClose}>
      {expert && <small className="muted">{L('Note: the screens show the Bangla names of the starting team. What you save here is shown exactly as you type it.', 'মনে রাখবেন: শুরুর টিমের নাম স্ক্রিনে বাংলায় দেখায়। এখানে আপনি যা সেভ করবেন তা হুবহু সেভাবেই দেখাবে।')}</small>}
      <label htmlFor="oc-n">{L('Name', 'নাম')}</label><input id="oc-n" className="input" maxLength={60} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      <label htmlFor="oc-r">{L('What this expert is for', 'এই বিশেষজ্ঞ কীসের জন্য')}</label><input id="oc-r" className="input" maxLength={160} placeholder={L('Example: Helps me write replies to users', 'যেমন: ব্যবহারকারীদের উত্তর লিখতে সাহায্য করে')} value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} />
      <label htmlFor="oc-d">{L('Their work (one duty per line)', 'তাদের কাজ (প্রতি লাইনে একটা)')}</label><textarea id="oc-d" className="input" rows={4} maxLength={2000} placeholder={L('Example:\nWrite replies to user problems\nKeep the FAQ up to date', 'যেমন:\nব্যবহারকারীর সমস্যার উত্তর লেখা\nFAQ হালনাগাদ রাখা')} value={f.duties} onChange={(e) => setF({ ...f, duties: e.target.value })} />
      <label htmlFor="oc-t">{L('Standing notes (the expert always follows these)', 'স্থায়ী নোট (বিশেষজ্ঞ সবসময় এগুলো মানবে)')}</label><textarea id="oc-t" className="input" rows={4} maxLength={1500} placeholder={L('Example: Keep answers under 100 words.', 'যেমন: উত্তর ১০০ শব্দের মধ্যে রাখো। সবসময় সহজ বাংলায় উত্তর দাও।')} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} />
      {err && <p className="form-err">{err}</p>}
      <button className="btn primary big" disabled={!f.name.trim() || busy} onClick={save}>{busy ? L('Saving…', 'সেভ হচ্ছে…') : L('Save', 'সেভ করুন')}</button>
      {expert && <button className={'btn big ' + (sure ? 'danger' : 'ghost danger-txt')} onClick={del}>{sure ? L('Tap again to delete this expert and its tasks', 'এই বিশেষজ্ঞ ও তার কাজগুলো মুছতে আবার চাপুন') : L('Delete expert', 'বিশেষজ্ঞকে মুছুন')}</button>}
    </Sheet>
  );
}

function ReleaseSheet({ user, onClose }) {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const go_ = async () => { setBusy(true); try { await ownerRelease(); forgetOwnerState(user.id); toast(L('Ownership given up.', 'মালিকানা ছেড়ে দেওয়া হয়েছে।')); location.hash = '#/menu'; location.reload(); } catch (e) { setErr(e.message); setBusy(false); } };
  return (
    <Sheet title={L('Give up ownership?', 'মালিকানা ছেড়ে দেবেন?')} onClose={onClose}>
      <p>{L('After this, Owner Command is hidden for everyone until an admin sets it up again. Nothing is deleted.', 'এরপর কোনো অ্যাডমিন আবার চালু না করা পর্যন্ত Owner Command সবার কাছ থেকে লুকানো থাকবে। কিছু মোছা হবে না।')}</p>
      {err && <p className="form-err">{err}</p>}
      <div className="row gap"><button className="btn ghost grow" onClick={onClose}>{L('Cancel', 'থাক')}</button><button className="btn danger grow" disabled={busy} onClick={go_}>{busy ? L('Working…', 'হচ্ছে…') : L('Give up', 'ছেড়ে দিন')}</button></div>
    </Sheet>
  );
}
