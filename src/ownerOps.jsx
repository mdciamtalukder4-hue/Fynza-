import { useEffect, useRef, useState } from 'react';
import { IoRefresh } from 'react-icons/io5';
import { toast, Empty } from './ui.jsx';
import { runNow, decideAction, snoozeFinding } from './ownerApi.js';

// Owner Command - the automatic part. Officers (automatic checks) look at FYNZA's real records and the public website/APK,
// the Captain re-checks, and anything that would CHANGE something waits here for the owner's OK.
// All of it is enforced by the server (security/applied-2026-12-27/v69_command_ops.sql). This file only shows it.

export const T = (x) => new Date(x).getTime();
export const ago = (x) => { const d = Math.max(0, Date.now() - T(x)); const m = Math.floor(d / 60000); if (m < 1) return 'just now'; if (m < 60) return m + ' min ago'; const h = Math.floor(m / 60); if (h < 24) return h + ' h ago'; const dd = Math.floor(h / 24); return dd < 30 ? dd + ' d ago' : new Date(x).toLocaleDateString(); };
export const STATUS = { open: 'Waiting', ready: 'Answer ready', done: 'Done', cancelled: 'Cancelled' };
export const SEV = { high: 'Serious', warn: 'Warning', info: 'Note' };
const SEV_RANK = { high: 0, warn: 1, info: 2 };
const KIND_TEXT = { ban_user: 'ban this account', remove_content: 'remove this content from FYNZA', resolve_report: 'mark this report as handled' };
const KIND_BTN = { ban_user: 'Yes, ban it', remove_content: 'Yes, remove it', resolve_report: 'Yes, close the report' };
const WEB_WAIT = 15000;

export const ministerName = (experts, key) => { const e = experts.find((x) => x.key === key); return e ? e.name : 'Expert'; };
export const isSnoozed = (f, now = Date.now()) => !!f.snoozed_until && T(f.snoozed_until) > now;
export const sortFindings = (list) => list.slice().sort((a, b) => (SEV_RANK[a.severity] ?? 3) - (SEV_RANK[b.severity] ?? 3) || T(b.last_seen) - T(a.last_seen));

// ---------------- Today ----------------
export function TodayTab({ ops, experts, tasks, reload, goTask }) {
  const [busy, setBusy] = useState(''); const [err, setErr] = useState(''); const [note, setNote] = useState(''); const [sure, setSure] = useState('');
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  if (!ops) {
    return (
      <section className="card pad stack">
        <b>The automatic checks could not be loaded.</b>
        <small className="muted">Your internet may be down, or this database does not have the automatic checks yet. Nothing was changed.</small>
        <button className="btn primary" onClick={reload}>Try again</button>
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
  const taskOf = (f) => tasks.find((t) => t.id === f.task_id);

  const checkNow = async () => {
    if (busy) return;
    setBusy('check'); setErr(''); setNote('');
    try {
      const r = await runNow(); await reload();
      if (r && r.throttled) setNote('A check ran a few seconds ago. Wait a little and tap again.');
      else {
        setNote('Done. The websites and the APK were asked just now. Their answers are collected in about 15 seconds.');
        clearTimeout(timer.current);
        timer.current = setTimeout(async () => { try { await runNow(); await reload(); setNote('Done. Website and APK answers are included.'); } catch (e) { setNote(''); } }, WEB_WAIT);
      }
    } catch (e) { setErr(e.message || 'Could not run the check.'); }
    setBusy('');
  };
  const decide = async (a, yes) => {
    if (yes && sure !== a.id) { setSure(a.id); return; }
    setBusy(a.id); setErr(''); setSure('');
    try {
      const r = await decideAction(a.id, yes);
      if (r === 'done') { toast('Done. It is saved in the Admin log.'); runNow().catch(() => {}); }
      else if (r === 'rejected') toast('Rejected. It will not be asked again for 7 days.');
      else toast('It could not be done. The reason is listed under “What happened”.');
    } catch (e) { setErr(e.message || 'Could not save your answer.'); }
    setBusy(''); reload();
  };
  const snooze = async (f, days) => {
    try { await snoozeFinding(f.id, days); toast(days ? 'Snoozed for ' + days + ' days.' : 'Woken up again.'); reload(); } catch (e) { toast(e.message || 'Failed.'); }
  };

  const happened = [];
  actions.filter((a) => a.status !== 'proposed').forEach((a) => {
    const at = a.decided_at || a.created_at;
    const t = { done: 'You approved: ', rejected: 'You rejected: ', failed: 'Could not be done: ', expired: 'No longer needed (the problem went away): ' }[a.status] || '';
    happened.push({ at, text: t + a.summary + (a.status === 'failed' && a.result ? ' — ' + a.result : '') });
  });
  findings.filter((f) => f.status === 'resolved' && f.resolved_at).forEach((f) => happened.push({ at: f.resolved_at, text: 'Solved. The Captain checked again and it is gone: ' + f.title }));
  happened.sort((a, b) => T(b.at) - T(a.at));

  return (
    <>
      <section className={'card pad oc-run' + (stale ? ' warn' : '')}>
        <div className="row gap wrap">
          <div className="grow">
            <b>{last ? 'Last check ' + ago(last.at) : 'No check has run yet'}</b>
            <small className="muted" style={{ display: 'block' }}>FYNZA is checked by itself about every 15 minutes. You can also check now.</small>
          </div>
          <button className="btn primary sm" disabled={!!busy} onClick={checkNow}><IoRefresh size={15} /> {busy === 'check' ? 'Checking…' : 'Check now'}</button>
        </div>
        {stale && <p className="oc-warn">The automatic check has not run for a while. Tap “Check now”. If this keeps happening, tell Claude.</p>}
        {last && last.error && <p className="oc-warn">The last run had a problem: {last.error}</p>}
        {note && <small className="muted">{note}</small>}
        {err && <p className="form-err">{err}</p>}
      </section>

      <section className="oc-sum card pad">
        <div><b>{waiting.length}</b><small>Need your OK</small></div>
        <div><b>{live.length}</b><small>Problems</small></div>
        <div><b>{solved7.length}</b><small>Solved (7 d)</small></div>
        <div><b>{sitesOk}/{sites.length}</b><small>Sites OK</small></div>
      </section>

      <h3 className="oc-sec">Needs your OK</h3>
      {!waiting.length && <section className="card pad"><small className="muted">Nothing is waiting. No expert can change FYNZA without asking you here first.</small></section>}
      {waiting.map((a) => (
        <section key={a.id} className="card pad stack oc-ask">
          <small className="muted">{ministerName(experts, a.expert_key)} asks · {ago(a.created_at)}</small>
          <b>{a.summary}</b>
          {a.evidence && <p className="oc-note">{a.evidence}</p>}
          <small className="muted">If you approve, FYNZA will {KIND_TEXT[a.kind] || 'do this'}. It is written in the Admin log. If you are not sure, tap Reject.</small>
          <div className="row gap">
            <button className="btn ghost grow" disabled={busy === a.id} onClick={() => decide(a, false)}>Reject</button>
            <button className={'btn grow ' + (sure === a.id ? 'danger' : 'primary')} disabled={busy === a.id} onClick={() => decide(a, true)}>{busy === a.id ? 'Working…' : sure === a.id ? 'Tap again to confirm' : KIND_BTN[a.kind] || 'Approve'}</button>
          </div>
        </section>
      ))}

      <h3 className="oc-sec">Problems found</h3>
      {!open.length && <section className="card pad"><small className="muted">The officers found no open problems at the last check.</small></section>}
      {open.map((f) => {
        const t = taskOf(f); const sn = isSnoozed(f, now);
        return (
          <section key={f.id} className={'card pad stack oc-find ' + f.severity + (sn ? ' snoozed' : '')}>
            <div className="row gap wrap"><em className={'oc-sev ' + f.severity}>{SEV[f.severity] || f.severity}</em><small className="muted grow">{ministerName(experts, f.expert_key)} · {f.source === 'web' ? 'website check' : 'FYNZA records'}</small></div>
            <b>{f.title}</b>
            {f.detail && <p className="oc-note">{f.detail}</p>}
            <small className="muted">First seen {ago(f.first_seen)} · seen in {f.seen_count} check(s){sn ? ' · snoozed until ' + new Date(f.snoozed_until).toLocaleDateString() : ''}</small>
            {t && <small className="muted">Task for {ministerName(experts, f.expert_key)}: <b>{STATUS[t.status] || t.status}</b>{t.verdict === 'fix' ? ' · Captain says: not fixed yet' : ''}</small>}
            <div className="row gap wrap">
              {t && <button className="btn ghost sm" onClick={() => goTask({ expert: t.expert_id, status: '' })}>Open the task</button>}
              {sn ? <button className="btn ghost sm" onClick={() => snooze(f, 0)}>Wake up</button> : <button className="btn ghost sm" onClick={() => snooze(f, 7)}>Snooze 7 days</button>}
            </div>
          </section>
        );
      })}

      <h3 className="oc-sec">Website and APK</h3>
      <section className="card pad">
        {!sites.length && <small className="muted">Nothing is being watched.</small>}
        {sites.map((w) => (
          <div key={w.id} className="oc-mini">
            <span className="grow"><b>{w.label}</b><small className="muted" style={{ display: 'block' }}>{w.last_checked ? w.last_note + ' · ' + ago(w.last_checked) : 'Not checked yet'}</small></span>
            <em className={'oc-st ' + (w.last_ok === true ? 'done' : w.last_ok === false ? 'fix' : '')}>{w.last_ok === true ? 'OK' : w.last_ok === false ? 'Problem' : 'Not checked'}</em>
          </div>
        ))}
        <small className="muted" style={{ display: 'block', marginTop: 8 }}>“OK” only means the page or file answered and has what is listed. It does not prove that every button works. Test on your phone.</small>
      </section>

      <h3 className="oc-sec">What happened</h3>
      {!happened.length && <Empty title="Nothing yet" text="What you approve or reject, and what the Captain re-checked, is listed here." />}
      {happened.length > 0 && <section className="card pad">{happened.slice(0, 8).map((x, i) => <div key={i} className="oc-ev"><span className="oc-evd" /><span className="grow">{x.text}</span><small className="muted">{ago(x.at)}</small></div>)}</section>}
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
      <b>How FYNZA is run</b>
      <div className="oc-lvl"><em>1</em><span><b>Head of state: you (@{user.username})</b><small>Nothing important happens without your OK.</small></span></div>
      <div className="oc-lvl"><em>2</em><span><b>Prime Minister: the Captain</b><small>Checks every minister's work. Re-checks each problem and reopens work that is not really fixed.</small></span></div>
      <div className="oc-lvl"><em>3</em><span><b>Ministers ({ministers.length})</b><small>One for each department. They are AI advisers and write plans and drafts. They answer only when the AI key is added.</small></span></div>
      <div className="oc-lvl"><em>4</em><span><b>Officers ({officers.length})</b><small>Automatic checks under a minister. They look at FYNZA's records and the website all by themselves. They are not AI.{aiOnly ? ' ' + aiOnly + ' ministers have no officer yet.' : ''}</small></span></div>
    </section>
  );
}

export function OfficerList({ expert, ops }) {
  if (!ops) return null;
  const mine = ops.officers.filter((o) => o.expert_key === expert.key);
  const probs = ops.findings.filter((f) => f.status === 'open' && f.expert_key === expert.key && !isSnoozed(f)).length;
  if (!mine.length) return <p className="oc-aionly"><small className="muted">AI adviser only. No automatic officer under this minister yet.</small></p>;
  return (
    <details className="oc-duty oc-off">
      <summary>Officers ({mine.length}){probs ? ' · ' + probs + ' problem(s) open' : ''}</summary>
      <ul>{mine.map((o) => <li key={o.key}><b>{o.name}</b> <small className="muted">— {o.duty}<br />{o.last_run ? 'Checked ' + ago(o.last_run) + (o.last_found != null ? ' · found ' + o.last_found : '') : 'Has not run yet'}</small></li>)}</ul>
    </details>
  );
}
