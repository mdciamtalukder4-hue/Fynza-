import { useEffect, useRef, useState } from 'react';
import { IoRefresh, IoCheckmarkCircle, IoWarning, IoAlertCircle, IoHelpCircle, IoShieldCheckmark, IoGlobe } from 'react-icons/io5';
import { toast, Empty } from './ui.jsx';
import { runNow, decideAction, snoozeFinding } from './ownerApi.js';
import { Ring } from './ownerUi.jsx';
import { L, ago, tr, trExpert, trOfficer, trFinding, trAction, trWatch, statusText, sevText, CHECKS } from './ownerBn.js';

// Owner Command - the automatic part. Officers (automatic checks) look at FYNZA's real records and the public website/APK,
// the Captain re-checks, and anything that would CHANGE something waits here for the owner's OK.
// All of it is enforced by the server (docs/database/applied-2026-12-27/v69_command_ops.sql). This file only shows it, in Bangla or English.

export const T = (x) => new Date(x).getTime();
export { ago };
export const STATUS_KEYS = ['open', 'ready', 'done', 'cancelled'];
const SEV_RANK = { high: 0, warn: 1, info: 2 };
const KIND_TEXT = { ban_user: ['ban this account', 'এই অ্যাকাউন্ট ব্যান করবে'], remove_content: ['remove this content from FYNZA', 'FYNZA থেকে এই কনটেন্ট সরিয়ে দেবে'], resolve_report: ['mark this report as handled', 'এই রিপোর্ট "সামলানো হয়েছে" করে দেবে'] };
const KIND_BTN = { ban_user: ['Yes, ban it', 'হ্যাঁ, ব্যান করুন'], remove_content: ['Yes, remove it', 'হ্যাঁ, সরিয়ে দিন'], resolve_report: ['Yes, close the report', 'হ্যাঁ, রিপোর্ট বন্ধ করুন'] };
const WEB_WAIT = 15000;

export const ministerName = (experts, key) => { const e = experts.find((x) => x.key === key); return e ? trExpert(e).name : L('Expert', 'বিশেষজ্ঞ'); };
export const isSnoozed = (f, now = Date.now()) => !!f.snoozed_until && T(f.snoozed_until) > now;
export const sortFindings = (list) => list.slice().sort((a, b) => (SEV_RANK[a.severity] ?? 3) - (SEV_RANK[b.severity] ?? 3) || T(b.last_seen) - T(a.last_seen));
const isFileWatch = (w) => (w.checks || []).includes('file');
const when = (d) => new Date(d).toLocaleDateString();

// ---------------- Today ----------------
export function TodayTab({ ops, experts, tasks, reload, goTask, ai }) {
  const [busy, setBusy] = useState(''); const [err, setErr] = useState(''); const [note, setNote] = useState(''); const [sure, setSure] = useState('');
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  if (!ops) {
    return (
      <section className="card pad stack">
        <b>{L('The automatic checks could not be loaded.', 'অটো-চেকের তথ্য আনা যায়নি।')}</b>
        <small className="muted">{L('Your internet may be down, or this database does not have the automatic checks yet. Nothing was changed.', 'ইন্টারনেট বন্ধ থাকতে পারে, অথবা এই ডাটাবেসে অটো-চেক এখনো বসানো হয়নি। কিছু বদলানো হয়নি।')}</small>
        <button className="btn primary" onClick={reload}>{L('Try again', 'আবার চেষ্টা করুন')}</button>
      </section>
    );
  }
  const { findings, actions, watch, runs } = ops;
  const now = Date.now();
  const last = runs[0];
  const stale = !last || now - T(last.at) > 45 * 60000;
  const waiting = actions.filter((a) => a.status === 'proposed');
  const open = sortFindings(findings.filter((f) => f.status === 'open'));
  const live = open.filter((f) => !isSnoozed(f, now));
  const solved7 = findings.filter((f) => f.status === 'resolved' && f.resolved_at && now - T(f.resolved_at) < 7 * 864e5);
  const sites = watch.filter((w) => w.enabled); const sitesOk = sites.filter((w) => w.last_ok === true).length;
  const mainDown = sites.filter((w) => !isFileWatch(w) && w.last_ok === false);
  const taskOf = (f) => tasks.find((t) => t.id === f.task_id);
  const high = live.filter((f) => f.severity === 'high');
  const readyTasks = tasks.filter((t) => t.status === 'ready').length;
  const level = high.length || mainDown.length ? 'bad' : (waiting.length || live.length || stale) ? 'warn' : 'ok';
  const HEAD = {
    ok: [L('Everything is fine', 'সব ঠিক আছে'), L('No problem was found at the last check.', 'শেষ চেকে কোনো সমস্যা পাওয়া যায়নি।')],
    warn: [L('Some things need a look', 'কিছু বিষয় দেখা দরকার'), L('Nothing is broken, but please read the list below.', 'কিছু ভাঙেনি, তবে নিচের তালিকাটা একটু দেখুন।')],
    bad: [L('Something important needs you', 'জরুরি একটা বিষয়ে আপনাকে দরকার'), high.length ? L('Please read the red items below first.', 'আগে নিচের লাল চিহ্নের বিষয়গুলো দেখুন।') : L('A website or the app did not answer. See “Website and APK” below.', 'একটা ওয়েবসাইট বা অ্যাপ সাড়া দিচ্ছে না। নিচে "ওয়েবসাইট ও APK" অংশ দেখুন।')],
  }[level];
  const LvIcon = { ok: IoCheckmarkCircle, warn: IoWarning, bad: IoAlertCircle }[level];

  const checkNow = async () => {
    if (busy) return;
    setBusy('check'); setErr(''); setNote('');
    try {
      const r = await runNow(); await reload();
      if (r && r.throttled) setNote(L('A check ran a few seconds ago. Wait a little and tap again.', 'কয়েক সেকেন্ড আগেই চেক হয়েছে। একটু পরে আবার চাপুন।'));
      else {
        setNote(L('Done. The websites and the APK were asked just now. Their answers are collected in about 15 seconds.', 'হয়ে গেছে। ওয়েবসাইট ও APK-কে এইমাত্র জিজ্ঞেস করা হয়েছে। প্রায় ১৫ সেকেন্ডে তাদের উত্তর জমা হবে।'));
        clearTimeout(timer.current);
        timer.current = setTimeout(async () => { try { await runNow(); await reload(); setNote(L('Done. Website and APK answers are included.', 'হয়ে গেছে। ওয়েবসাইট ও APK-র উত্তর যোগ হয়েছে।')); } catch (e) { setNote(''); } }, WEB_WAIT);
      }
    } catch (e) { setErr(e.message || L('Could not run the check.', 'চেক চালানো যায়নি।')); }
    setBusy('');
  };
  const decide = async (a, yes) => {
    if (yes && sure !== a.id) { setSure(a.id); return; }
    setBusy(a.id); setErr(''); setSure('');
    try {
      const r = await decideAction(a.id, yes);
      if (r === 'done') { toast(L('Done. It is saved in the Admin log.', 'হয়ে গেছে। Admin লগে লেখা আছে।')); runNow().catch(() => {}); }
      else if (r === 'rejected') toast(L('Rejected. It will not be asked again for 7 days.', 'বাতিল করা হলো। ৭ দিন আর জিজ্ঞেস করবে না।'));
      else toast(L('It could not be done. The reason is listed under “What happened”.', 'করা যায়নি। কারণটা "কী কী ঘটেছে" অংশে লেখা আছে।'));
    } catch (e) { setErr(e.message || L('Could not save your answer.', 'আপনার উত্তর সেভ করা যায়নি।')); }
    setBusy(''); reload();
  };
  const snooze = async (f, days) => {
    try { await snoozeFinding(f.id, days); toast(days ? L('Snoozed for ' + days + ' days.', days + ' দিনের জন্য পিছিয়ে দেওয়া হলো।') : L('Woken up again.', 'আবার চালু করা হলো।')); reload(); } catch (e) { toast(e.message || L('Failed.', 'হয়নি।')); }
  };

  const happened = [];
  actions.filter((a) => a.status !== 'proposed').forEach((a) => {
    const at = a.decided_at || a.created_at; const x = trAction(a);
    const t = { done: L('You approved: ', 'আপনি অনুমতি দিয়েছেন: '), rejected: L('You rejected: ', 'আপনি বাতিল করেছেন: '), failed: L('Could not be done: ', 'করা যায়নি: '), expired: L('No longer needed (the problem went away): ', 'আর দরকার নেই (সমস্যাটা মিটে গেছে): ') }[a.status] || '';
    happened.push({ at, text: t + x.summary + (a.status === 'failed' && a.result ? ' — ' + x.result : '') });
  });
  findings.filter((f) => f.status === 'resolved' && f.resolved_at).forEach((f) => happened.push({ at: f.resolved_at, text: L('Solved. The Captain checked again and it is gone: ', 'সমাধান হয়েছে। ক্যাপ্টেন আবার দেখেছে, আর নেই: ') + trFinding(f).title }));
  happened.sort((a, b) => T(b.at) - T(a.at));

  const todo = [];
  if (waiting.length) todo.push({ k: 'ok', text: L(waiting.length + ' request(s) need your OK (just below).', waiting.length + 'টি অনুরোধে আপনার অনুমতি লাগবে (ঠিক নিচে)।') });
  if (ai === 'nokey') todo.push({ k: 'ai', text: L('Add the Gemini key so the AI ministers can answer: Supabase → Edge Functions → Secrets → name GEMINI_API_KEY. Never type the key in chat.', 'AI মন্ত্রীরা যেন উত্তর দিতে পারে তাই Gemini key বসান: Supabase → Edge Functions → Secrets → নাম GEMINI_API_KEY। key কখনো চ্যাটে লিখবেন না।') });
  if (ai === 'down') todo.push({ k: 'ai', text: L('The AI service could not be reached right now. It can be a short problem. Try again later.', 'এখন AI সার্ভিসে পৌঁছানো যাচ্ছে না। এটা অল্প সময়ের সমস্যা হতে পারে। পরে আবার দেখুন।') });
  if (readyTasks) todo.push({ k: 'ready', text: L(readyTasks + ' answer(s) are ready. Read them and tap “Mark done”.', readyTasks + 'টি উত্তর তৈরি আছে। পড়ে "শেষ করুন" চাপুন।'), go: () => goTask({ expert: '', status: 'ready' }), btn: L('Open', 'খুলুন') });

  return (
    <>
      <section className={'card pad oc-tl ' + level}>
        <LvIcon size={40} aria-hidden="true" />
        <div className="grow"><b className="oc-tl-h">{HEAD[0]}</b><small className="muted" style={{ display: 'block' }}>{HEAD[1]}</small></div>
        {sites.length > 0 && (
          <div className="oc-tl-ring">
            <Ring value={sitesOk} max={sites.length} size={62} stroke={7} tone={sitesOk === sites.length ? 'ok' : level === 'bad' ? 'bad' : 'warn'} label={sitesOk + ' / ' + sites.length}><b>{sitesOk}/{sites.length}</b></Ring>
            <small className="muted">{L('Sites OK', 'সাইট ঠিক')}</small>
          </div>
        )}
      </section>

      <section className={'card pad oc-run' + (stale ? ' warn' : '')}>
        <div className="row gap wrap">
          <div className="grow">
            <b>{last ? L('Last check ', 'শেষ চেক ') + ago(last.at) : L('No check has run yet', 'এখনো কোনো চেক চলেনি')}</b>
            <small className="muted" style={{ display: 'block' }}>{L('FYNZA is checked by itself about every 15 minutes. You can also check now.', 'FYNZA নিজে নিজে প্রায় প্রতি ১৫ মিনিটে চেক হয়। চাইলে এখনই চেক করতে পারেন।')}</small>
          </div>
          <button className="btn primary sm" disabled={!!busy} onClick={checkNow}><IoRefresh size={15} /> {busy === 'check' ? L('Checking…', 'চেক হচ্ছে…') : L('Check now', 'এখনই চেক করুন')}</button>
        </div>
        {stale && <p className="oc-warn">{L('The automatic check has not run for a while. Tap “Check now”. If this keeps happening, tell Claude.', 'অটো-চেক অনেকক্ষণ চলেনি। "এখনই চেক করুন" চাপুন। বারবার হলে Claude-কে জানান।')}</p>}
        {last && last.error && <p className="oc-warn">{L('The last run had a problem: ', 'শেষ রানে একটা সমস্যা হয়েছিল: ')}{last.error}</p>}
        {note && <small className="muted">{note}</small>}
        {err && <p className="form-err">{err}</p>}
      </section>

      <section className="oc-sum card pad">
        <div className="t-ok"><span className="oc-ti"><IoShieldCheckmark size={16} /></span><b>{waiting.length}</b><small>{L('Need your OK', 'আপনার অনুমতি')}</small></div>
        <div className={live.length ? 't-warn' : 't-good'}><span className="oc-ti"><IoWarning size={16} /></span><b>{live.length}</b><small>{L('Problems', 'সমস্যা')}</small></div>
        <div className="t-good"><span className="oc-ti"><IoCheckmarkCircle size={16} /></span><b>{solved7.length}</b><small>{L('Solved (7 d)', 'সমাধান (৭ দিন)')}</small></div>
        <div className="t-web"><span className="oc-ti"><IoGlobe size={16} /></span><b>{sitesOk}/{sites.length}</b><small>{L('Sites OK', 'সাইট ঠিক')}</small></div>
      </section>

      <h3 className="oc-sec">{L('What only you can do', 'যা শুধু আপনি করতে পারেন')}</h3>
      <section className="card pad oc-todo">
        {!todo.length && <small className="muted">{L('Nothing right now. Everything else is handled by the team.', 'এখন কিছু নেই। বাকি সব টিম সামলাচ্ছে।')}</small>}
        {todo.map((x) => <div key={x.k} className="oc-mini"><span className="oc-evd" /><span className="grow">{x.text}</span>{x.go && <button className="btn ghost sm" onClick={x.go}>{x.btn}</button>}</div>)}
      </section>

      <h3 className="oc-sec" id="oc-ok">{L('Needs your OK', 'আপনার অনুমতি লাগবে')}</h3>
      {!waiting.length && <section className="card pad"><small className="muted">{L('Nothing is waiting. No expert can change FYNZA without asking you here first.', 'কিছু অপেক্ষায় নেই। এখানে আপনাকে না জিজ্ঞেস করে কোনো বিশেষজ্ঞ FYNZA বদলাতে পারে না।')}</small></section>}
      {waiting.map((a) => {
        const x = trAction(a);
        return (
          <section key={a.id} className="card pad stack oc-ask">
            <small className="muted">{ministerName(experts, a.expert_key)}{L(' asks · ', ' জানতে চাইছে · ')}{ago(a.created_at)}</small>
            <b>{x.summary}</b>
            {a.evidence && <p className="oc-note">{x.evidence}</p>}
            <small className="muted">{L('If you approve, FYNZA will ' + (KIND_TEXT[a.kind] ? KIND_TEXT[a.kind][0] : 'do this') + '. It is written in the Admin log. If you are not sure, tap Reject.', 'অনুমতি দিলে FYNZA ' + (KIND_TEXT[a.kind] ? KIND_TEXT[a.kind][1] : 'এটা করবে') + '। Admin লগে লেখা থাকবে। নিশ্চিত না হলে "না" চাপুন।')}</small>
            <div className="row gap">
              <button className="btn ghost grow" disabled={busy === a.id} onClick={() => decide(a, false)}>{L('Reject', 'না, থাক')}</button>
              <button className={'btn grow ' + (sure === a.id ? 'danger' : 'primary')} disabled={busy === a.id} onClick={() => decide(a, true)}>{busy === a.id ? L('Working…', 'হচ্ছে…') : sure === a.id ? L('Tap again to confirm', 'নিশ্চিত করতে আবার চাপুন') : (KIND_BTN[a.kind] ? L(KIND_BTN[a.kind][0], KIND_BTN[a.kind][1]) : L('Approve', 'অনুমতি দিন'))}</button>
            </div>
          </section>
        );
      })}

      <h3 className="oc-sec">{L('Problems found', 'যে সমস্যা পাওয়া গেছে')}</h3>
      {!open.length && <section className="card pad"><small className="muted">{L('The officers found no open problems at the last check.', 'শেষ চেকে কর্মকর্তারা কোনো খোলা সমস্যা পাননি।')}</small></section>}
      {open.map((f) => {
        const t = taskOf(f); const sn = isSnoozed(f, now); const x = trFinding(f);
        return (
          <section key={f.id} className={'card pad stack oc-find ' + f.severity + (sn ? ' snoozed' : '')}>
            <div className="row gap wrap"><em className={'oc-sev ' + f.severity}>{sevText(f.severity)}</em><small className="muted grow">{ministerName(experts, f.expert_key)} · {f.source === 'web' ? L('website check', 'ওয়েবসাইট চেক') : L('FYNZA records', 'FYNZA-র রেকর্ড')}</small></div>
            <b>{x.title}</b>
            {f.detail && <p className="oc-note">{x.detail}</p>}
            <small className="muted">{L('First seen ', 'প্রথম দেখা গেছে ')}{ago(f.first_seen)} · {L('seen in ' + f.seen_count + ' check(s)', f.seen_count + 'বার চেকে দেখা গেছে')}{sn ? ' · ' + L('snoozed until ', 'পিছিয়ে দেওয়া আছে ') + when(f.snoozed_until) : ''}</small>
            {t && <small className="muted">{L('Task for ', 'কাজ: ')}{ministerName(experts, f.expert_key)}: <b>{statusText(t.status)}</b>{t.verdict === 'fix' ? L(' · Captain says: not fixed yet', ' · ক্যাপ্টেন বলছে: এখনো ঠিক হয়নি') : ''}</small>}
            <div className="row gap wrap">
              {t && <button className="btn ghost sm" onClick={() => goTask({ expert: t.expert_id, status: '' })}>{L('Open the task', 'কাজটা খুলুন')}</button>}
              {sn ? <button className="btn ghost sm" onClick={() => snooze(f, 0)}>{L('Wake up', 'আবার চালু করুন')}</button> : <button className="btn ghost sm" onClick={() => snooze(f, 7)}>{L('Snooze 7 days', '৭ দিন পিছিয়ে দিন')}</button>}
            </div>
          </section>
        );
      })}

      <h3 className="oc-sec">{L('Website and APK', 'ওয়েবসাইট ও APK')}</h3>
      <section className="card pad">
        {!sites.length && <small className="muted">{L('Nothing is being watched.', 'কিছুই পাহারা দেওয়া হচ্ছে না।')}</small>}
        {sites.map((w) => { const x = trWatch(w); return (
          <div key={w.id} className="oc-mini">
            <span className="grow"><b>{x.label}</b><small className="muted" style={{ display: 'block' }}>{w.last_checked ? x.note + ' · ' + ago(w.last_checked) : L('Not checked yet', 'এখনো চেক হয়নি')}</small></span>
            <em className={'oc-st ' + (w.last_ok === true ? 'done' : w.last_ok === false ? 'fix' : '')}>{w.last_ok === true ? L('OK', 'ঠিক আছে') : w.last_ok === false ? L('Problem', 'সমস্যা') : L('Not checked', 'চেক হয়নি')}</em>
          </div>
        ); })}
        <small className="muted" style={{ display: 'block', marginTop: 8 }}>{L('“OK” only means the page or file answered and has what is listed. It does not prove that every button works. Test on your phone.', '"ঠিক আছে" মানে শুধু পেজ বা ফাইল খুলেছে এবং তাতে যা থাকার কথা তা আছে। এর মানে এই না যে প্রতিটা বোতাম কাজ করছে। ফোনে নিজে টেস্ট করুন।')}</small>
      </section>

      <h3 className="oc-sec">{L('What happened', 'কী কী ঘটেছে')}</h3>
      {!happened.length && <Empty title={L('Nothing yet', 'এখনো কিছু নেই')} text={L('What you approve or reject, and what the Captain re-checked, is listed here.', 'আপনি যা অনুমতি দেন বা বাতিল করেন, আর ক্যাপ্টেন যা আবার যাচাই করে, তা এখানে লেখা থাকবে।')} />}
      {happened.length > 0 && <section className="card pad">{happened.slice(0, 8).map((x, i) => <div key={i} className="oc-ev"><span className="oc-evd" /><span className="grow">{x.text}</span><small className="muted">{ago(x.at)}</small></div>)}</section>}
    </>
  );
}

// ---------------- Website (what the website ministers look at, in one place) ----------------
const STATE_ICON = { ok: IoCheckmarkCircle, bad: IoAlertCircle, unknown: IoHelpCircle };
function stateOf(w, ck, openByKey) {
  const def = CHECKS[ck]; if (!def) return { s: 'unknown' };
  if (!w.last_checked) return { s: 'unknown' };
  const f = openByKey[def[2] + ':' + def[3](w.id)];
  if (f) return { s: 'bad', f };
  if (ck !== 'file' && w.last_ok === false) return { s: 'unknown' }; // the page itself did not open, so the details are not known
  return { s: 'ok' };
}

export function WebTab({ ops, experts, tasks, reload, goTask }) {
  const [busy, setBusy] = useState(false); const [note, setNote] = useState('');
  if (!ops) {
    return (
      <section className="card pad stack">
        <b>{L('The website checks could not be loaded.', 'ওয়েবসাইট-চেকের তথ্য আনা যায়নি।')}</b>
        <button className="btn primary" onClick={reload}>{L('Try again', 'আবার চেষ্টা করুন')}</button>
      </section>
    );
  }
  const { findings, watch } = ops;
  const openByKey = {}; findings.filter((f) => f.status === 'open').forEach((f) => { openByKey[f.fkey] = f; });
  const groups = [
    [L('Website (the public FYNZA site)', 'ওয়েবসাইট (সবার জন্য FYNZA সাইট)'), watch.filter((w) => w.id === 'site')],
    [L('Web app (FYNZA in the browser)', 'ওয়েব অ্যাপ (ব্রাউজারে FYNZA)'), watch.filter((w) => w.id === 'webapp')],
    [L('Files and pages the website must have', 'ওয়েবসাইটে যে ফাইল ও পেজ থাকতে হয়'), watch.filter(isFileWatch)],
  ];
  const rows = [];
  groups.forEach(([title, ws]) => ws.forEach((w) => (w.checks || []).forEach((ck) => { if (CHECKS[ck]) rows.push({ title, w, ck, st: stateOf(w, ck, openByKey) }); })));
  const nOk = rows.filter((r) => r.st.s === 'ok').length; const nBad = rows.filter((r) => r.st.s === 'bad').length; const nUnk = rows.length - nOk - nBad;
  const webExpert = experts.find((e) => e.key === 'web');
  const webTaskIds = new Set(findings.filter((f) => f.source === 'web' && f.task_id).map((f) => f.task_id));
  const wtasks = tasks.filter((t) => (t.status === 'open' || t.status === 'ready') && ((webExpert && t.expert_id === webExpert.id) || webTaskIds.has(t.id)));
  const byId = Object.fromEntries(experts.map((e) => [e.id, e]));
  const lastAt = watch.map((w) => w.last_checked).filter(Boolean).sort().pop();
  const level = nBad ? 'warn' : nUnk && !nOk ? 'warn' : 'ok';
  const LvIcon = { ok: IoCheckmarkCircle, warn: IoWarning }[level];
  const again = async () => { if (busy) return; setBusy(true); setNote(''); try { const r = await runNow(); await reload(); setNote(r && r.throttled ? L('A check ran a few seconds ago. Wait a little and tap again.', 'কয়েক সেকেন্ড আগেই চেক হয়েছে। একটু পরে আবার চাপুন।') : L('Asked just now. Open this tab again in about 15 seconds to see the answers.', 'এইমাত্র জিজ্ঞেস করা হয়েছে। প্রায় ১৫ সেকেন্ড পরে এই ট্যাব আবার দেখুন।')); } catch (e) { toast(e.message || L('Failed.', 'হয়নি।')); } setBusy(false); };

  let lastTitle = '';
  return (
    <>
      <section className={'card pad oc-tl ' + level}>
        <LvIcon size={40} aria-hidden="true" />
        <div className="grow"><b className="oc-tl-h">{nBad ? L(nBad + ' website problem(s) found', 'ওয়েবসাইটে ' + nBad + 'টি সমস্যা পাওয়া গেছে') : L('The website checks look fine', 'ওয়েবসাইটের চেকগুলো ঠিক আছে')}</b>
          <small className="muted" style={{ display: 'block' }}>{L(nOk + ' fine · ' + nBad + ' problem · ' + nUnk + ' not known yet', nOk + 'টি ঠিক · ' + nBad + 'টি সমস্যা · ' + nUnk + 'টি এখনো জানা নেই')}{lastAt ? ' · ' + L('last check ', 'শেষ চেক ') + ago(lastAt) : ''}</small></div>
      </section>
      <section className="card pad stack">
        <b>{L('Who looks after the website', 'ওয়েবসাইট কে দেখছে')}</b>
        <small className="muted">{L('The Website & Hosting minister and the SEO, Legal and UI/UX ministers look at the website. Their automatic officers open the site every 15 minutes and check each point below. When something is missing, a task is made for the right minister by itself and it closes by itself when the problem is gone.', 'ওয়েবসাইট ও হোস্টিং মন্ত্রী, সাথে SEO, আইন ও ডিজাইন মন্ত্রীরা ওয়েবসাইট দেখেন। তাদের অটো-কর্মকর্তারা প্রতি ১৫ মিনিটে সাইট খুলে নিচের প্রতিটা বিষয় দেখেন। কিছু না থাকলে ঠিক মন্ত্রীর জন্য নিজে নিজে কাজ খোলে, আর সমস্যা মিটলে সেই কাজ নিজেই বন্ধ হয়।')}</small>
        <button className="btn ghost sm" style={{ alignSelf: 'flex-start' }} disabled={busy} onClick={again}><IoRefresh size={15} /> {busy ? L('Asking…', 'জিজ্ঞেস করা হচ্ছে…') : L('Check the website now', 'ওয়েবসাইট এখনই চেক করুন')}</button>
        {note && <small className="muted">{note}</small>}
      </section>

      {rows.map((r, i) => {
        const head = r.title !== lastTitle; lastTitle = r.title;
        const def = CHECKS[r.ck]; const Ic = STATE_ICON[r.st.s]; const exp = experts.find((e) => e.key === def[4]);
        return (
          <div key={r.w.id + r.ck + i}>
            {head && <h3 className="oc-sec">{r.title}</h3>}
            <div className="card pad oc-chk">
              <Ic size={24} className={'oc-chk-i ' + r.st.s} aria-hidden="true" />
              <span className="grow"><b>{r.ck === 'file' ? trWatch(r.w).label : L(def[0], def[1])}</b>
                <small className="muted" style={{ display: 'block' }}>{r.st.s === 'ok' ? L('Fine', 'ঠিক আছে') : r.st.s === 'bad' ? trFinding(r.st.f).detail || trFinding(r.st.f).title : r.w.last_checked ? L('Not known: the page did not open', 'জানা যায়নি: পেজ খোলেনি') : L('Not checked yet', 'এখনো চেক হয়নি')}{exp ? ' · ' + L('minister: ', 'মন্ত্রী: ') + trExpert(exp).name : ''}</small></span>
              <em className={'oc-st ' + (r.st.s === 'ok' ? 'done' : r.st.s === 'bad' ? 'fix' : '')}>{r.st.s === 'ok' ? L('OK', 'ঠিক') : r.st.s === 'bad' ? L('Problem', 'সমস্যা') : '?'}</em>
            </div>
          </div>
        );
      })}

      <h3 className="oc-sec">{L('Website work (open tasks)', 'ওয়েবসাইটের কাজ (খোলা কাজ)')}</h3>
      {!wtasks.length && <section className="card pad"><small className="muted">{L('There is no open website task right now.', 'এখন ওয়েবসাইটের কোনো খোলা কাজ নেই।')}</small></section>}
      {wtasks.length > 0 && <section className="card pad">{wtasks.slice(0, 12).map((t) => { const e = byId[t.expert_id]; return (
        <button key={t.id} className="oc-trow oc-mini" onClick={() => goTask({ expert: t.expert_id, status: '' })}>
          <span className="grow"><small className="muted">{e ? trExpert(e).name : L('Expert', 'বিশেষজ্ঞ')} · {ago(t.created_at)}</small><span className="oc-ttl">{tr(t.title)}</span></span>
          <em className={'oc-st ' + t.status}>{statusText(t.status)}</em>
        </button>); })}</section>}

      <h3 className="oc-sec">{L('What a website needs', 'একটা ওয়েবসাইটে কী কী লাগে')}</h3>
      <section className="card pad stack">
        <ul className="oc-ul">
          <li>{L('It must open (uptime) — checked every 15 minutes.', 'খুলতে হবে (চালু থাকা) — প্রতি ১৫ মিনিটে চেক হয়।')}</li>
          <li>{L('A page name and a search description — checked.', 'পেজের নাম ও সার্চের বর্ণনা — চেক হয়।')}</li>
          <li>{L('It must fit phone screens — checked.', 'ফোনের স্ক্রিনে ঠিকমতো বসতে হবে — চেক হয়।')}</li>
          <li>{L('Privacy Policy and Terms of Use pages — checked (drafts are written; a lawyer must read them).', 'Privacy Policy ও Terms of Use পেজ — চেক হয় (খসড়া লেখা আছে; আইনজীবীকে পড়াতে হবে)।')}</li>
          <li>{L('A way to contact you, a share preview, robots.txt and sitemap.xml, the language tag and the tab icon — checked.', 'যোগাযোগের উপায়, শেয়ার-প্রিভিউ, robots.txt ও sitemap.xml, ভাষার ট্যাগ ও ট্যাব-আইকন — চেক হয়।')}</li>
          <li>{L('Speed: NOT checked automatically yet (Not Verified). Test with Google PageSpeed Insights on your phone.', 'গতি: এখনো অটো-চেক হয় না (যাচাই হয়নি)। ফোনে Google PageSpeed Insights দিয়ে নিজে দেখুন।')}</li>
          <li>{L('The real address and phone number: only you can give them.', 'আসল ঠিকানা ও ফোন নম্বর: শুধু আপনি দিতে পারেন।')}</li>
        </ul>
        <small className="muted">{L('Owner Command is not on the public website on purpose. You open it only inside the FYNZA app or the web app, logged in as your owner account: Menu (3 dots) → Owner Command.', 'Owner Command ইচ্ছা করেই পাবলিক ওয়েবসাইটে নেই। এটা শুধু FYNZA অ্যাপ বা ওয়েব অ্যাপে, আপনার owner অ্যাকাউন্টে ঢুকে খোলা যায়: Menu (৩ ডট) → Owner Command।')}</small>
      </section>
    </>
  );
}

// ---------------- Government (who is who) ----------------
export function Chain({ user, experts, ops }) {
  const officers = ops ? ops.officers : [];
  const ministers = experts.filter((e) => e.key !== 'captain');
  const aiOnly = ministers.filter((e) => !officers.some((o) => o.expert_key === e.key)).length;
  return (
    <section className="card pad stack oc-chain">
      <b>{L('How FYNZA is run', 'FYNZA কীভাবে চলে')}</b>
      <div className="oc-lvl"><em>1</em><span><b>{L('Head of state: you (@' + user.username + ')', 'রাষ্ট্রপ্রধান: আপনি (@' + user.username + ')')}</b><small>{L('Nothing important happens without your OK.', 'আপনার অনুমতি ছাড়া গুরুত্বপূর্ণ কিছু হয় না।')}</small></span></div>
      <div className="oc-lvl"><em>2</em><span><b>{L('Prime Minister: the Captain', 'প্রধানমন্ত্রী: ক্যাপ্টেন')}</b><small>{L("Checks every minister's work. Re-checks each problem and reopens work that is not really fixed.", 'প্রতিটা মন্ত্রীর কাজ যাচাই করে। প্রতিটা সমস্যা আবার দেখে, আর সত্যিই ঠিক না হলে কাজ আবার খুলে দেয়।')}</small></span></div>
      <div className="oc-lvl"><em>3</em><span><b>{L('Ministers (' + ministers.length + ')', 'মন্ত্রী (' + ministers.length + ' জন)')}</b><small>{L('One for each department. They are AI advisers and write plans and drafts. They answer only when the AI key is added.', 'প্রতিটা বিভাগের জন্য একজন। এরা AI পরামর্শদাতা, পরিকল্পনা ও খসড়া লেখে। AI key বসালে তবেই উত্তর দেয়।')}</small></span></div>
      <div className="oc-lvl"><em>4</em><span><b>{L('Officers (' + officers.length + ')', 'কর্মকর্তা (' + officers.length + ' জন)')}</b><small>{L("Automatic checks under a minister. They look at FYNZA's records and the website all by themselves. They are not AI.", 'মন্ত্রীর অধীনে অটো-চেক। এরা নিজে নিজে FYNZA-র রেকর্ড ও ওয়েবসাইট দেখে। এরা AI নয়।')}{aiOnly ? L(' ' + aiOnly + ' ministers have no officer yet.', ' ' + aiOnly + ' জন মন্ত্রীর এখনো কোনো কর্মকর্তা নেই।') : ''}</small></span></div>
    </section>
  );
}

export function OfficerList({ expert, ops }) {
  if (!ops) return null;
  const mine = ops.officers.filter((o) => o.expert_key === expert.key);
  const probs = ops.findings.filter((f) => f.status === 'open' && f.expert_key === expert.key && !isSnoozed(f)).length;
  if (!mine.length) return <p className="oc-aionly"><small className="muted">{L('AI adviser only. No automatic officer under this minister yet.', 'শুধু AI পরামর্শদাতা। এই মন্ত্রীর অধীনে এখনো কোনো অটো-কর্মকর্তা নেই।')}</small></p>;
  return (
    <details className="oc-duty oc-off">
      <summary>{L('Officers (' + mine.length + ')', 'কর্মকর্তা (' + mine.length + ' জন)')}{probs ? ' · ' + L(probs + ' problem(s) open', probs + 'টি সমস্যা খোলা') : ''}</summary>
      <ul>{mine.map((o) => { const x = trOfficer(o); return <li key={o.key}><b>{x.name}</b> <small className="muted">— {x.duty}<br />{o.last_run ? L('Checked ', 'চেক করেছে ') + ago(o.last_run) + (o.last_found != null ? L(' · found ' + o.last_found, ' · পেয়েছে ' + o.last_found) : '') : L('Has not run yet', 'এখনো চলেনি')}</small></li>; })}</ul>
    </details>
  );
}
