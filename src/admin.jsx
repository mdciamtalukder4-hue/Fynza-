import { useCallback, useEffect, useState } from 'react';
import { IoShieldCheckmark } from 'react-icons/io5';
import { useStore, me, timeAgo } from './store.js';
import * as cloud from './cloud.js';
import { toast, Empty } from './ui.jsx';
import { Head } from './more.jsx';
import { TwoFactor } from './monet.jsx';
import { totpCode, getKey } from './totp.js';
import { sessionAal, mfaFactors, mfaLoginVerify, mfaResend, getSession } from './supabase.js';
import { AdminMore, MORE_TABS } from './admin2.jsx';

const KIND = { reel: 'Reel', listing: 'Listing', reel_comment: 'Reel comment', post: 'Post', comment: 'Comment', message: 'Message', user: 'User', group: 'Group', page: 'Page' };
const T = (x) => new Date(x).getTime();

function Overview() {
  const [st, setSt] = useState(null); const [err, setErr] = useState('');
  useEffect(() => { cloud.adminStats().then(setSt).catch((e) => setErr(e.message)); }, []);
  if (err) return <p className="form-err">{err}</p>;
  if (!st) return <p className="muted">Loading…</p>;
  const cells = [['Users', st.users], ['New (7 days)', st.new_users_7d], ['Posts', st.posts], ['Open reports', st.open_reports], ['All reports', st.reports_total], ['Banned', st.banned]];
  return (<>
    <div className="admin-stats">{cells.map(([l, v]) => <div className="card pad stat" key={l}><b>{v}</b><small className="muted">{l}</small></div>)}</div>
    <OfficialPost />
    <section className="card pad"><b>SMS gateway</b><p className="muted">Use an Android phone with a SIM card as FYNZA’s own SMS sender for phone sign-up, login codes and SMS 2FA.</p><a className="btn ghost" href="#/sms-gateway">Open gateway screen</a></section>
  </>);
}

// The "FYNZA" account is the platform's official account (it sends welcome messages). Nobody logs in as it; admins post as it from here (audited).
function OfficialPost() {
  const [t, setT] = useState(''); const [busy, setBusy] = useState(false);
  const send = async () => { setBusy(true); try { await cloud.adminPostAsOfficial(t); toast('Posted as FYNZA.'); setT(''); } catch (e) { toast(e.message); } setBusy(false); };
  return (
    <section className="card pad"><b>Post as the official FYNZA account</b>
      <p className="muted">Public announcement from the “FYNZA” account. Every use is recorded in the admin log.</p>
      <textarea className="input" rows={3} maxLength={5000} value={t} onChange={(e) => setT(e.target.value)} placeholder="Write an announcement…" />
      <button className="btn primary" disabled={busy || !t.trim()} onClick={send}>{busy ? 'Posting…' : 'Post as FYNZA'}</button>
    </section>
  );
}

function Reports() {
  const [status, setStatus] = useState('open');
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');
  const load = useCallback(() => { setRows(null); cloud.adminReports(status).then(setRows).catch((e) => setErr(e.message)); }, [status]);
  useEffect(load, [load]);
  const act = async (fn, okMsg) => { try { await fn(); toast(okMsg); load(); } catch (e) { toast(e.message); } };
  return (
    <>
      <div className="tabs card" role="tablist">{[['open', 'Open'], ['resolved', 'Resolved'], ['dismissed', 'Dismissed']].map(([k, l]) => <button key={k} role="tab" aria-selected={status === k} className={status === k ? 'on' : ''} onClick={() => setStatus(k)}>{l}</button>)}</div>
      {err && <p className="form-err">{err}</p>}
      {rows === null && !err && <p className="muted">Loading…</p>}
      {rows && rows.length === 0 && <Empty title="No reports" />}
      {rows && rows.map((r) => (
        <article className="card pad report" key={r.id}>
          <div className="row gap"><b>{KIND[r.kind] || r.kind}</b><small className="muted grow">Reporter: @{r.reporter_username} · {timeAgo(T(r.created_at))}</small></div>
          {r.reason && <p>Reason: {r.reason}</p>}
          {r.target?.exists
            ? <blockquote className="rp-target">{r.target.author_username ? <small className="muted">@{r.target.author_username}</small> : null}<p>{r.target.text || '(no text)'}{r.target.has_media ? ' · [has photo/video]' : ''}</p></blockquote>
            : <p className="muted">This content no longer exists (deleted).</p>}
          {r.admin_note && <small className="muted">Note: {r.admin_note}</small>}
          {r.status === 'open' && (
            <div className="row gap wrap">
              {r.target?.exists && r.kind !== 'user' && <button className="btn danger sm" onClick={() => window.confirm('Delete this content?') && act(() => cloud.adminRemove(r.kind, r.target_id, 'removed after report'), 'Content deleted.')}>Remove content</button>}
              {r.target?.author_id && !r.target.banned && <button className="btn ghost sm" onClick={() => window.confirm('@' + r.target.author_username + ' — ban this user?') && act(() => cloud.adminBan(r.target.author_id, true, 'banned after report'), 'Banned.')}>Ban @{r.target.author_username}</button>}
              <button className="btn ghost sm" onClick={() => act(() => cloud.adminResolve(r.id, 'resolved', ''), 'Resolved.')}>Resolve</button>
              <button className="btn ghost sm" onClick={() => act(() => cloud.adminResolve(r.id, 'dismissed', ''), 'Dismissed.')}>Dismiss</button>
            </div>
          )}
        </article>
      ))}
    </>
  );
}

function Users() {
  const isAdminUser = me(useStore()).role === 'admin';
  const [q, setQ] = useState(''); const [rows, setRows] = useState(null); const [err, setErr] = useState('');
  const load = useCallback((term) => cloud.adminUsers(term).then(setRows).catch((e) => setErr(e.message)), []);
  useEffect(() => { const t = setTimeout(() => load(q.trim()), 300); return () => clearTimeout(t); }, [q, load]);
  const ban = async (u, on) => { if (!window.confirm((on ? 'Ban @' : 'Unban @') + u.username + '?')) return; try { await cloud.adminBan(u.id, on, on ? 'banned' : 'unbanned'); toast(on ? 'Banned.' : 'Unbanned.'); load(q.trim()); } catch (e) { toast(e.message); } };
  return (
    <>
      <input className="input" type="search" placeholder="Search by name or @username" aria-label="Search users" value={q} onChange={(e) => setQ(e.target.value)} />
      {err && <p className="form-err">{err}</p>}
      <section className="card pad">
        {rows && rows.length === 0 && <p className="muted">No one found.</p>}
        {rows && rows.map((u) => (
          <div className="person" key={u.id}><div className="grow"><b>{u.name}</b> <small className="muted">@{u.username}{u.role && u.role !== 'user' ? ' · ' + u.role : ''}{u.banned ? ' · BANNED' : ''}</small></div>
            {isAdminUser && u.role !== 'admin' && <select className="input sm" aria-label="Role" value={u.role || 'user'} onChange={async (e) => { try { await cloud.adminSetRole(u.id, e.target.value); toast('Role updated.'); load(q.trim()); } catch (er) { toast(er.message); } }}><option value="user">User</option><option value="moderator">Moderator</option><option value="support">Support</option></select>}
            {isAdminUser && u.role !== 'admin' && <button className={'btn sm ' + (u.banned ? 'primary' : 'ghost')} onClick={() => ban(u, !u.banned)}>{u.banned ? 'Unban' : 'Ban'}</button>}
          </div>
        ))}
      </section>
    </>
  );
}

function Log() {
  const [rows, setRows] = useState(null); const [err, setErr] = useState('');
  useEffect(() => { cloud.adminLog().then(setRows).catch((e) => setErr(e.message)); }, []);
  if (err) return <p className="form-err">{err}</p>;
  if (!rows) return <p className="muted">Loading…</p>;
  return <section className="card pad">{rows.length === 0 && <p className="muted">No actions yet.</p>}{rows.map((a) => <div className="person" key={a.id}><div className="grow"><b>{a.action}</b> <small className="muted">by @{a.admin_username} · {timeAgo(T(a.created_at))}</small>{a.note && <small className="muted"> · {a.note}</small>}</div></div>)}</section>;
}


// Admin actions are protected by 2FA on the server. This gate guides the owner step by step instead of showing "permission denied".
function AdminGate({ children }) {
  const [aal, setAal] = useState(sessionAal());
  const [factors, setFactors] = useState(null);
  const [code, setCode] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  useEffect(() => {
    if (aal === 'aal2') return;
    mfaFactors().then(async (f) => {
      setFactors(f);
      const v = f.find((x) => x.status === 'verified' && x.factor_type === 'totp'); const k = v && getKey(getSession()?.user?.id);
      if (k) { try { await mfaLoginVerify(v.id, getSession().access_token, await totpCode(k)); setAal(sessionAal()); } catch (e) { /* user can type the code */ } }
    }).catch(() => setFactors([]));
  }, [aal]);
  if (aal === 'aal2') return children;
  const verified = (factors || []).find((f) => f.status === 'verified');
  const stepUp = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { await mfaLoginVerify(verified.id, getSession().access_token, code); setAal(sessionAal()); toast('Admin tools unlocked.'); }
    catch (x) { setErr(/expired|invalid|incorrect/i.test(x.message) ? 'Wrong or expired code. Try again.' : x.message); }
    setBusy(false);
  };
  return (
    <div className="stack">
      <Head title="Admin" />
      <section className="card pad gate">
        <b>🔐 Unlock admin tools</b>
        <p className="muted">Admin actions (ban, remove content, grant badges, review cases) need a second security step, so nobody can use your admin account with only a stolen password.</p>
        {factors === null ? <p className="muted">Checking…</p> : verified ? (
          <form onSubmit={stepUp} className="form">
            <label htmlFor="adc">{verified.factor_type === 'phone' ? 'Enter the 6-digit code we text to your phone' : 'Enter the login code shown in FYNZA on the phone where 2FA is on (Settings, Security)'}</label>
            {verified.factor_type === 'phone' && <button type="button" className="btn ghost" onClick={async () => { try { await mfaResend(verified.id, getSession().access_token); toast('Code sent by text message.'); } catch (x) { setErr(x.message); } }}>Text me a code</button>}
            <input id="adc" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
            {err && <div className="form-error" role="alert">{err}</div>}
            <button className="btn primary big" disabled={busy || code.length !== 6}>{busy ? 'Checking…' : 'Unlock admin tools'}</button>
          </form>
        ) : (<><p><b>Step 1.</b> Turn on 2FA below. Step 2 happens automatically.</p><TwoFactor onDone={() => setAal(sessionAal())} /></>)}
      </section>
    </div>
  );
}

export function Admin() {
  const s = useStore();
  const user = me(s);
  const role = user.role;
  const staff = ['admin', 'moderator', 'support'].includes(role);
  const [tab, setTab] = useState(role === 'admin' ? 'overview' : 'reports');
  if (!user.cloud || !staff) return <><Head title="Admin" /><Empty title="This page is for admins only" text="Log in with an admin account in online mode to see this."><a className="btn primary sm" href="#/feed">Home</a></Empty></>;
  return (
    <AdminGate>
    <div className="stack">
      <Head title="Admin" />
      <div className="tabs card" role="tablist">{(role === 'admin' ? [['overview', 'Overview'], ['reports', 'Reports'], ['users', 'Users'], ...MORE_TABS, ['system', 'System'], ['log', 'Log']] : role === 'moderator' ? [['reports', 'Reports'], ['users', 'Users'], ['guardian', 'Guardian']] : [['reports', 'Reports'], ['users', 'Users']]).map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>
      {tab === 'overview' && <Overview />}{tab === 'reports' && <Reports />}{tab === 'users' && <Users />}{tab === 'log' && <Log />}{tab === 'system' && <SystemHealth />}<AdminMore tab={tab} />
    </div>
    </AdminGate>
  );
}
function SystemHealth() {
  const [h, setH] = useState(null); const [err, setErr] = useState('');
  const load = () => { setErr(''); import('./supabase.js').then(({ rest }) => rest('rpc/admin_health', { method: 'POST', body: {} })).then(setH).catch((e) => setErr(e.message || 'Failed')); };
  useEffect(load, []);
  const rows = h ? [['Users', h.users], ['New users (24h)', h.new_users_24h], ['Posts', h.posts], ['Posts (24h)', h.posts_24h], ['Comments', h.comments], ['Messages', h.messages], ['Open reports', h.open_reports], ['Workspaces', h.orgs], ['Database size (MB)', h.db_mb]] : [];
  return (<div className="card" style={{ padding: 14 }}><h3 style={{ margin: '0 0 8px' }}>System health</h3>
    {err && <p className="muted">Could not load: {err}</p>}
    {!h && !err && <p className="muted">Loading…</p>}
    {rows.map(([k, v]) => <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--line,#0001)' }}><span>{k}</span><b>{v}</b></div>)}
    {h && <p className="muted" style={{ fontSize: 12 }}>Checked {new Date(h.checked_at).toLocaleTimeString()} · Database reachable</p>}
    <button className="btn sm" onClick={load}>Refresh</button></div>);
}
export const AdminIcon = IoShieldCheckmark;
