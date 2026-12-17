import { useCallback, useEffect, useState } from 'react';
import { IoShieldCheckmark } from 'react-icons/io5';
import { useStore, me, timeAgo } from './store.js';
import * as cloud from './cloud.js';
import { toast, Empty } from './ui.jsx';
import { Head } from './more.jsx';
import { sendLoginCode, verifyLoginCode, adminCodeState, adminSetCode, getSession } from './supabase.js';
import { AdminMore, MORE_TABS, useAsk } from './admin2.jsx';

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
  const [dlg, ask] = useAsk();
  const sure = async (title, then) => { if (await ask({ title, text: 'Are you sure?', ok: 'Yes', danger: true })) then(); };
  return (
    <>
      {dlg}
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
              {r.target?.exists && r.kind !== 'user' && <button className="btn danger sm" onClick={() => sure('Delete this content?', () => act(() => cloud.adminRemove(r.kind, r.target_id, 'removed after report'), 'Content deleted.'))}>Remove content</button>}
              {r.target?.author_id && !r.target.banned && <button className="btn ghost sm" onClick={() => sure('Ban @' + r.target.author_username + '?', () => act(() => cloud.adminBan(r.target.author_id, true, 'banned after report'), 'Banned.'))}>Ban @{r.target.author_username}</button>}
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
  const [dlg, ask] = useAsk();
  const ban = async (u, on) => { if (!(await ask({ title: (on ? 'Ban @' : 'Unban @') + u.username + '?', text: 'Are you sure?', ok: 'Yes', danger: on }))) return; try { await cloud.adminBan(u.id, on, on ? 'banned' : 'unbanned'); toast(on ? 'Banned.' : 'Unbanned.'); load(q.trim()); } catch (e) { toast(e.message); } };
  return (
    <>
      {dlg}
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


// One-box "e-mail a code, type it" used to unlock admin tools and to test the e-mail service.
function EmailCodeBox({ onVerified, sendText = 'E-mail me a code' }) {
  const email = getSession()?.user?.email || '';
  const [sent, setSent] = useState(false); const [code, setCode] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const send = async () => {
    setBusy(true); setErr('');
    try { await sendLoginCode(email); setSent(true); } catch (x) { setErr(x.status === 429 ? 'A code was just sent. Wait one minute, then try again.' : 'Could not send the code. ' + x.message); }
    setBusy(false);
  };
  const verify = async (e) => {
    e.preventDefault(); setBusy(true); setErr('');
    try { await verifyLoginCode(email, code); setCode(''); onVerified(); }
    catch (x) { setErr(x.message); }
    setBusy(false);
  };
  if (!email) return <p className="form-err">This account has no email address.</p>;
  return (
    <div className="form">
      {!sent ? <button className="btn primary big" disabled={busy} onClick={send}>{busy ? 'Sending…' : sendText}</button> : (
        <form onSubmit={verify} className="form">
          <label htmlFor="adc">6-digit code sent to {email.replace(/^(.).*(@.*)$/, '$1•••$2')}</label>
          <input id="adc" inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} autoFocus />
          <small className="muted">Check Spam too. If nothing arrives in a few minutes the e-mail service is not working yet (see Admin → System).</small>
          <button className="btn primary big" disabled={busy || code.length < 4}>{busy ? 'Checking…' : 'Check code'}</button>
          <button type="button" className="btn link" disabled={busy} onClick={send}>Send a new code</button>
        </form>)}
      {err && <div className="form-error" role="alert">{err}</div>}
    </div>
  );
}

// When "login by e-mail code" is ON, the server only treats an admin as an admin if this session itself came from an e-mail code.
// This gate shows the code box instead of "permission denied". (The server, not this screen, enforces it.)
function AdminGate({ children }) {
  const s = useStore(); const user = me(s);
  const [st, setSt] = useState(user.role === 'admin' ? null : { on: false });
  const load = () => adminCodeState().then(setSt).catch(() => setSt({ on: false }));
  useEffect(() => { if (user.role === 'admin') load(); }, []); // eslint-disable-line
  if (!st) return <div className="stack"><Head title="Admin" /><p className="muted">Checking…</p></div>;
  if (st.on && !st.this_session_proved) return (
    <div className="stack">
      <Head title="Admin" />
      <section className="card pad gate">
        <b>🔐 Unlock admin tools</b>
        <p className="muted">Admin actions (ban, remove content, grant badges, review cases) need a code that we e-mail to your own address, so nobody can use your admin account with only a stolen password.</p>
        <EmailCodeBox onVerified={() => { toast('Admin tools unlocked.'); load(); }} />
      </section>
    </div>
  );
  return children;
}

// Admin → System: the owner's switch for "login by e-mail code". It can only be switched ON after a real code was received in this session.
function LoginCodeSwitch() {
  const [st, setSt] = useState(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [dlg, ask] = useAsk();
  const load = () => adminCodeState().then(setSt).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);
  const set = async (on) => {
    if (!on && !(await ask({ title: 'Switch off login by e-mail code?', text: 'Logins will only need the password again.', ok: 'Switch off', danger: true }))) return;
    setBusy(true); setErr('');
    try { await adminSetCode(on); toast(on ? 'Login by e-mail code is ON.' : 'Login by e-mail code is OFF.'); await load(); } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  return (
    <div className="card" style={{ padding: 14, marginTop: 12 }}>
      {dlg}
      <h3 style={{ margin: '0 0 8px' }}>Login by e-mail code</h3>
      <p className="muted">When ON: a member who logs in with a password on a new phone must type a 6-digit code e-mailed to them (admins every time). The server also refuses admin actions unless the admin session came from an e-mail code. There is no SMS and no authenticator.</p>
      {err && <p className="form-err">{err}</p>}
      {!st && !err && <p className="muted">Checking…</p>}
      {st && <p><b>{st.on ? 'ON' : 'OFF'}</b></p>}
      {st && !st.on && !st.this_session_proved && (<>
        <p className="muted"><b>Step 1.</b> Check that FYNZA e-mail really reaches you. Press the button, then type the code from your e-mail.</p>
        <EmailCodeBox sendText="Send test code" onVerified={() => { toast('The e-mail code works.'); load(); }} />
      </>)}
      {st && !st.on && st.this_session_proved && (<>
        <p className="muted">✅ The test code worked. <b>Step 2.</b> Switch it on.</p>
        <button className="btn primary big" disabled={busy} onClick={() => set(true)}>Switch ON</button>
      </>)}
      {st && st.on && <button className="btn ghost danger" disabled={busy} onClick={() => set(false)}>Switch OFF</button>}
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
      {tab === 'overview' && <Overview />}{tab === 'reports' && <Reports />}{tab === 'users' && <Users />}{tab === 'log' && <Log />}{tab === 'system' && <><SystemHealth /><LoginCodeSwitch /></>}<AdminMore tab={tab} />
    </div>
    </AdminGate>
  );
}
function SystemHealth() {
  const [h, setH] = useState(null); const [err, setErr] = useState('');
  const load = () => { setErr(''); import('./supabase.js').then(({ rest }) => rest('rpc/admin_health', { method: 'POST', body: {} })).then(setH).catch((e) => setErr(e.message || 'Failed')); };
  useEffect(load, []);
  const rows = h ? [['Users', h.users], ['New users (24h)', h.new_users_24h], ['Posts', h.posts], ['Posts (24h)', h.posts_24h], ['Comments', h.comments], ['Messages', h.messages], ['Open reports', h.open_reports], ['Workspaces', h.orgs], ['Database size (MB)', h.db_mb], ['Locked logins now', h.locked_logins_now], ['Failed logins (1h)', h.failed_logins_1h], ['Security events (24h)', h.security_events_24h], ['Admin actions (24h)', h.admin_actions_24h], ['Banned users', h.banned_users]] : [];
  return (<div className="card" style={{ padding: 14 }}><h3 style={{ margin: '0 0 8px' }}>System health</h3>
    {err && <p className="muted">Could not load: {err}</p>}
    {!h && !err && <p className="muted">Loading…</p>}
    {rows.map(([k, v]) => <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--line,#0001)' }}><span>{k}</span><b>{v}</b></div>)}
    {h && <p className="muted" style={{ fontSize: 12 }}>Checked {new Date(h.checked_at).toLocaleTimeString()} · Database reachable</p>}
    <button className="btn sm" onClick={load}>Refresh</button></div>);
}
export const AdminIcon = IoShieldCheckmark;
