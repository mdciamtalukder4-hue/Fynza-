import { openExternal } from './linksafe.js';
import { useEffect, useState, useCallback } from 'react';
import { Empty, Sheet, Avatar, toast } from './ui.jsx';
import { Related } from './hub.jsx';
import { useStore, me, getState } from './store.js';
import { rest } from './supabase.js';
import { TeamCalendar, OrgActivity, Departments } from './work2.jsx';

const rpc = (fn, body = {}) => rest('rpc/' + fn, { method: 'POST', body });
const Head = ({ title, right }) => <div className="page-head"><button className="icon-btn" aria-label="Back" onClick={() => window.history.back()}>←</button><h1>{title}</h1><div>{right}</div></div>;
const STAFF = ['owner', 'admin', 'manager', 'teacher'];
const ROLES_COMPANY = ['member', 'manager', 'admin'];
const ROLES_SCHOOL = ['student', 'teacher', 'admin'];
const ago = (t) => new Date(t).toLocaleDateString();

/** Workspaces: companies and schools. Every record is private to the organization's members (enforced by database rules, not by the app). */
export function Work({ id }) {
  const s = useStore(); const user = me(s);
  if (!user?.cloud) return (<><Head title="Workspace" /><Related ids={['studytimer','assistant','events']} /><Empty title="Online account needed" text="Workspaces use your online FYNZA account." /></>);
  return id ? <Org id={id} /> : <OrgList />;
}

function OrgList() {
  const [orgs, setOrgs] = useState(null); const [sheet, setSheet] = useState(''); const [f, setF] = useState({ name: '', kind: 'company', desc: '', code: '' }); const [busy, setBusy] = useState(false);
  const load = useCallback(() => rest('organizations?select=id,name,kind,description&order=created_at.desc').then(setOrgs).catch(() => setOrgs([])), []);
  useEffect(() => { load(); }, [load]);
  const create = async () => { if (f.name.trim().length < 2) return toast('Enter a name.'); setBusy(true); try { const id = await rpc('create_org', { p_name: f.name, p_kind: f.kind, p_desc: f.desc }); setSheet(''); window.location.hash = '#/work/' + id; } catch (e) { toast(e.message); } setBusy(false); };
  const join = async () => { setBusy(true); try { const id = await rpc('join_org', { p_code: f.code }); setSheet(''); window.location.hash = '#/work/' + id; } catch (e) { toast(e.message === 'Invalid code' ? 'That code is not valid.' : e.message); } setBusy(false); };
  return (
    <div className="stack"><Head title="Workspace" />
      <p className="muted pad">Create a company or a school (class), invite people with a code, and work together: announcements, tasks, notes, assignments and attendance. Only members can see an organization.</p>
      <div className="row gap pad"><button className="btn primary grow" onClick={() => setSheet('create')}>Create</button><button className="btn ghost grow" onClick={() => setSheet('join')}>Join with code</button></div>
      {orgs && !orgs.length && <Empty title="No organizations yet" text="Create one or join with a code you received." />}
      {(orgs || []).map((o) => <a key={o.id} className="card pad person" href={'#/work/' + o.id}><div className="grow"><b>{o.name}</b><small className="muted" style={{ display: 'block' }}>{o.kind === 'school' ? 'School / class' : 'Company / team'}</small></div>›</a>)}
      {sheet === 'create' && <Sheet title="Create organization" onClose={() => setSheet('')}>
        <div className="chips"><button className={'chip' + (f.kind === 'company' ? ' on' : '')} onClick={() => setF({ ...f, kind: 'company' })}>Company / team</button><button className={'chip' + (f.kind === 'school' ? ' on' : '')} onClick={() => setF({ ...f, kind: 'school' })}>School / class</button></div>
        <input className="input" maxLength={80} placeholder="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <textarea className="input" rows={3} maxLength={500} placeholder="Description (optional)" value={f.desc} onChange={(e) => setF({ ...f, desc: e.target.value })} />
        <button className="btn primary" disabled={busy} onClick={create}>Create</button>
      </Sheet>}
      {sheet === 'join' && <Sheet title="Join with code" onClose={() => setSheet('')}>
        <input className="input" maxLength={12} placeholder="Join code" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} />
        <button className="btn primary" disabled={busy || f.code.length < 4} onClick={join}>Join</button>
      </Sheet>}
    </div>
  );
}

function Org({ id }) {
  const s = useStore(); const user = me(s);
  const [org, setOrg] = useState(null); const [members, setMembers] = useState([]); const [tab, setTab] = useState('news');
  const load = useCallback(async () => {
    try {
      const [o, m] = await Promise.all([rest('organizations?select=*&id=eq.' + id), rest('org_members?select=user_id,role,dept,title&org_id=eq.' + id)]);
      setOrg(o[0] || false); setMembers(m);
      const ids = m.map((x) => x.user_id).filter((u) => !s.users[u]);
      if (ids.length) { const p = await rest('profiles?select=id,name,username,avatar_url&id=in.(' + ids.join(',') + ')'); setPeople((prev) => ({ ...prev, ...Object.fromEntries(p.map((x) => [x.id, x])) })); }
    } catch (e) { setOrg(false); }
  }, [id]); // eslint-disable-line
  const [people, setPeople] = useState({});
  useEffect(() => { load(); }, [load]);
  if (org === null) return <div className="stack"><Head title="Workspace" /><p className="muted pad">Loading…</p></div>;
  if (org === false) return <div className="stack"><Head title="Workspace" /><Empty title="Not found" text="This organization does not exist or you are not a member." /></div>;
  const my = members.find((m) => m.user_id === user.id)?.role;
  const staff = STAFF.includes(my); const admin = my === 'owner' || my === 'admin';
  const school = org.kind === 'school';
  const nameOf = (uid) => (s.users[uid] || people[uid] || {}).name || 'Member';
  const tabs = [['news', 'Announcements'], ['tasks', 'Tasks'], ...(school ? [['assign', 'Assignments'], ['quiz', 'Quizzes']] : [['proj', 'Projects']]), ['meet', 'Meetings'], ['cal', 'Calendar'], ['attend', school ? 'Attendance' : 'Attendance & leave'], ['notes', school ? 'Materials' : 'Notes'], ['people', 'People'], ['act', 'Activity']];
  return (
    <div className="stack"><Head title={org.name} />
      <div className="circle-chips">{tabs.map(([k, l]) => <button key={k} className={'chip' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{l}</button>)}</div>
      {tab === 'news' && <News org={org} staff={staff} nameOf={nameOf} />}
      {tab === 'tasks' && <Tasks org={org} staff={staff} members={members} nameOf={nameOf} me={user.id} />}
      {tab === 'assign' && <Assignments org={org} staff={staff} nameOf={nameOf} />}
      {tab === 'quiz' && <Quizzes org={org} staff={staff} nameOf={nameOf} />}
      {tab === 'proj' && <Projects org={org} staff={staff} />}
      {tab === 'meet' && <Meetings org={org} staff={staff} members={members} nameOf={nameOf} me={user.id} />}
      {tab === 'cal' && <TeamCalendar org={org} school={school} nameOf={nameOf} />}
      {tab === 'act' && <OrgActivity org={org} school={school} nameOf={nameOf} />}
      {tab === 'attend' && <Attendance org={org} staff={staff} members={members} nameOf={nameOf} me={user.id} />}
      {tab === 'notes' && <Notes org={org} staff={staff} />}
      {tab === 'people' && <People org={org} members={members} my={my} admin={admin} nameOf={nameOf} people={people} reload={load} me={user.id} school={school} />}
    </div>
  );
}

const useList = (path) => { const [l, setL] = useState(null); const load = useCallback(() => rest(path).then(setL).catch(() => setL([])), [path]); useEffect(() => { load(); }, [load]); return [l, load]; };

function News({ org, staff, nameOf }) {
  const [l, load] = useList('org_posts?select=*&order=created_at.desc&org_id=eq.' + org.id);
  const [t, setT] = useState(''); const [b, setB] = useState('');
  const add = async () => { if (!t.trim()) return; try { await rest('org_posts', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: { org_id: org.id, title: t.trim(), body: b.trim(), author_id: getState().me } }); setT(''); setB(''); load(); } catch (e) { toast(e.message); } };
  return (<>
    {staff && <section className="card pad"><b>New announcement</b><input className="input" maxLength={120} placeholder="Title" value={t} onChange={(e) => setT(e.target.value)} /><textarea className="input" rows={3} maxLength={3000} placeholder="Message" value={b} onChange={(e) => setB(e.target.value)} /><button className="btn primary" onClick={add}>Post</button></section>}
    {l && !l.length && <Empty title="No announcements" text={staff ? 'Post the first one above.' : 'Nothing yet.'} />}
    {(l || []).map((p) => <section className="card pad" key={p.id}><b>{p.title}</b><small className="muted" style={{ display: 'block' }}>{nameOf(p.author_id)} · {ago(p.created_at)}</small><p style={{ whiteSpace: 'pre-wrap' }}>{p.body}</p>{staff && <button className="btn ghost sm danger" onClick={async () => { await rest('org_posts?id=eq.' + p.id, { method: 'DELETE' }); load(); }}>Delete</button>}</section>)}
  </>);
}

function Tasks({ org, staff, members, nameOf, me: meId }) {
  const [l, load] = useList('org_tasks?select=*&order=created_at.desc&org_id=eq.' + org.id);
  const [f, setF] = useState({ title: '', assignee: '', priority: 'medium', due: '' });
  const add = async () => { if (!f.title.trim()) return; try { await rest('org_tasks', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: { org_id: org.id, title: f.title.trim(), assignee: f.assignee || null, priority: f.priority, due: f.due || null, created_by: meId } }); setF({ title: '', assignee: '', priority: 'medium', due: '' }); load(); } catch (e) { toast(e.message); } };
  const move = async (t, status) => { try { await rest('org_tasks?id=eq.' + t.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: { status } }); load(); } catch (e) { toast(e.message); } };
  const cols = [['todo', 'To do'], ['doing', 'In progress'], ['done', 'Done']];
  return (<>
    {staff && <section className="card pad"><b>New task</b><input className="input" maxLength={140} placeholder="Task title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
      <div className="row gap"><select className="input" aria-label="Assign to" value={f.assignee} onChange={(e) => setF({ ...f, assignee: e.target.value })}><option value="">Unassigned</option>{members.map((m) => <option key={m.user_id} value={m.user_id}>{nameOf(m.user_id)}</option>)}</select>
        <select className="input" aria-label="Priority" value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select>
        <input className="input" type="date" aria-label="Due date" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} /></div><button className="btn primary" onClick={add}>Add task</button></section>}
    {cols.map(([k, label]) => { const items = (l || []).filter((t) => t.status === k); return (
      <section className="card pad" key={k}><b>{label} · {items.length}</b>
        {items.map((t) => <div className="person" key={t.id}><div className="grow"><span>{t.title}</span><small className="muted" style={{ display: 'block' }}>{t.priority} priority{t.assignee ? ' · ' + nameOf(t.assignee) : ''}{t.due ? ' · due ' + t.due : ''}</small></div>
          {(staff || t.assignee === meId) && <select className="input sm" aria-label="Move task" value={t.status} onChange={(e) => move(t, e.target.value)}>{cols.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select>}
          {staff && <button className="btn ghost sm danger" aria-label="Delete task" onClick={async () => { await rest('org_tasks?id=eq.' + t.id, { method: 'DELETE' }); load(); }}>✕</button>}</div>)}
      </section>); })}
  </>);
}

function Assignments({ org, staff, nameOf }) {
  const [l, load] = useList('org_assignments?select=*&order=created_at.desc&org_id=eq.' + org.id);
  const [f, setF] = useState({ title: '', instructions: '', due: '', points: 100 }); const [open, setOpen] = useState('');
  const add = async () => { if (!f.title.trim()) return; try { await rest('org_assignments', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: { org_id: org.id, title: f.title.trim(), instructions: f.instructions, due_at: f.due ? new Date(f.due).toISOString() : null, points: +f.points || 100, created_by: getState().me } }); setF({ title: '', instructions: '', due: '', points: 100 }); load(); } catch (e) { toast(e.message); } };
  return (<>
    {staff && <section className="card pad"><b>New assignment</b><input className="input" maxLength={140} placeholder="Title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /><textarea className="input" rows={3} maxLength={3000} placeholder="Instructions" value={f.instructions} onChange={(e) => setF({ ...f, instructions: e.target.value })} />
      <div className="row gap"><input className="input" type="datetime-local" aria-label="Deadline" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} /><input className="input" type="number" min="1" max="1000" aria-label="Points" value={f.points} onChange={(e) => setF({ ...f, points: e.target.value })} /></div><button className="btn primary" onClick={add}>Create</button></section>}
    {l && !l.length && <Empty title="No assignments" text="Assignments appear here." />}
    {(l || []).map((a) => <section className="card pad" key={a.id}><b>{a.title}</b><small className="muted" style={{ display: 'block' }}>{a.points} points{a.due_at ? ' · due ' + new Date(a.due_at).toLocaleString() : ''}</small><p style={{ whiteSpace: 'pre-wrap' }}>{a.instructions}</p>
      <button className="btn ghost sm" onClick={() => setOpen(open === a.id ? '' : a.id)}>{open === a.id ? 'Close' : staff ? 'Submissions' : 'My submission'}</button>
      {open === a.id && <Subs a={a} staff={staff} nameOf={nameOf} />}
      {staff && <button className="btn ghost sm danger" onClick={async () => { if (window.confirm('Delete this assignment and all submissions?')) { await rest('org_assignments?id=eq.' + a.id, { method: 'DELETE' }); load(); } }}>Delete</button>}</section>)}
  </>);
}

function Subs({ a, staff, nameOf }) {
  const [l, load] = useList('org_submissions?select=*&order=submitted_at.desc&assignment_id=eq.' + a.id);
  const [body, setBody] = useState(''); const [g, setG] = useState({});
  const mine = !staff && l && l[0];
  useEffect(() => { if (mine) setBody(mine.body); }, [mine && mine.id]); // eslint-disable-line
  const submit = async () => { try { await rpc('submit_assignment', { p_assignment: a.id, p_body: body }); toast('Submitted.'); load(); } catch (e) { toast(e.message); } };
  const grade = async (sub) => { const v = g[sub.id] || {}; try { await rpc('grade_submission', { p_sub: sub.id, p_grade: +v.grade, p_feedback: v.feedback || '' }); toast('Graded.'); load(); } catch (e) { toast(e.message); } };
  if (!l) return <p className="muted">Loading…</p>;
  if (!staff) return (<div className="stack"><textarea className="input" rows={5} maxLength={8000} placeholder="Write your answer" value={body} disabled={mine && mine.grade != null} onChange={(e) => setBody(e.target.value)} /><button className="btn primary" disabled={mine && mine.grade != null} onClick={submit}>{mine ? 'Update submission' : 'Submit'}</button>{mine && mine.grade != null && <p><b>Grade: {mine.grade} / {a.points}</b><br />{mine.feedback}</p>}{mine && mine.grade == null && <small className="muted">Submitted {new Date(mine.submitted_at).toLocaleString()}. Not graded yet.</small>}</div>);
  return (<div className="stack">{!l.length && <p className="muted">No submissions yet.</p>}{l.map((x) => <div className="card pad" key={x.id}><b>{nameOf(x.student_id)}</b><small className="muted" style={{ display: 'block' }}>{new Date(x.submitted_at).toLocaleString()}</small><p style={{ whiteSpace: 'pre-wrap' }}>{x.body}</p>
    <div className="row gap"><input className="input" type="number" min="0" max={a.points} placeholder={'Grade /' + a.points} defaultValue={x.grade ?? ''} onChange={(e) => setG({ ...g, [x.id]: { ...(g[x.id] || {}), grade: e.target.value } })} /><input className="input grow" maxLength={1500} placeholder="Feedback" defaultValue={x.feedback} onChange={(e) => setG({ ...g, [x.id]: { ...(g[x.id] || {}), feedback: e.target.value } })} /><button className="btn primary sm" onClick={() => grade(x)}>Save</button></div></div>)}</div>);
}

function Attendance({ org, staff, members, nameOf, me: meId }) {
  const today = new Date().toISOString().slice(0, 10);
  const [att, loadA] = useList('org_attendance?select=*&order=day.desc&limit=300&org_id=eq.' + org.id);
  const [leaves, loadL] = useList('org_leaves?select=*&order=created_at.desc&limit=100&org_id=eq.' + org.id);
  const [f, setF] = useState({ start: today, end: today, reason: '' });
  const mark = async (uid, status) => { try { await rpc('mark_attendance', { p_org: org.id, p_user: uid, p_day: today, p_status: status }); loadA(); } catch (e) { toast(e.message); } };
  const checkIn = async () => { try { await rpc('org_check_in', { p_org: org.id }); toast('Checked in for today.'); loadA(); } catch (e) { toast(e.message); } };
  const reqLeave = async () => { try { await rest('org_leaves', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: { org_id: org.id, user_id: meId, start_day: f.start, end_day: f.end, reason: f.reason } }); toast('Leave requested.'); loadL(); } catch (e) { toast(e.message); } };
  const decide = async (id, st) => { try { await rpc('decide_leave', { p_leave: id, p_status: st }); loadL(); } catch (e) { toast(e.message); } };
  const todayRows = Object.fromEntries((att || []).filter((r) => r.day === today).map((r) => [r.user_id, r.status]));
  const mineToday = todayRows[meId];
  return (<>
    <section className="card pad"><b>Today ({today})</b>
      {!staff && <div className="row gap"><span className="grow muted">{mineToday ? 'Marked: ' + mineToday : 'Not marked yet'}</span>{!mineToday && <button className="btn primary sm" onClick={checkIn}>Check in</button>}</div>}
      {staff && members.map((m) => <div className="person" key={m.user_id}><span className="grow">{nameOf(m.user_id)} <small className="muted">· {todayRows[m.user_id] || 'not marked'}</small></span>{['present', 'late', 'absent'].map((x) => <button key={x} className={'btn sm ' + (todayRows[m.user_id] === x ? 'primary' : 'ghost')} onClick={() => mark(m.user_id, x)}>{x[0].toUpperCase() + x.slice(1)}</button>)}</div>)}
    </section>
    <section className="card pad"><b>Request leave</b><div className="row gap"><input className="input" type="date" aria-label="From" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} /><input className="input" type="date" aria-label="To" value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} /></div><input className="input" maxLength={500} placeholder="Reason" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /><button className="btn primary" onClick={reqLeave}>Send request</button></section>
    <section className="card pad"><b>Leave requests</b>{leaves && !leaves.length && <p className="muted">None.</p>}{(leaves || []).map((l) => <div className="person" key={l.id}><div className="grow"><span>{nameOf(l.user_id)} · {l.start_day} → {l.end_day}</span><small className="muted" style={{ display: 'block' }}>{l.reason || 'No reason'} · {l.status}</small></div>{staff && l.status === 'pending' && l.user_id !== meId && <><button className="btn primary sm" onClick={() => decide(l.id, 'approved')}>Approve</button><button className="btn ghost sm danger" onClick={() => decide(l.id, 'rejected')}>Reject</button></>}</div>)}</section>
  </>);
}

function Notes({ org, staff }) {
  const [l, load] = useList('org_docs?select=*&order=updated_at.desc&org_id=eq.' + org.id);
  const [ed, setEd] = useState(null);
  const save = async () => { try { if (ed.id) await rest('org_docs?id=eq.' + ed.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: { title: ed.title, body: ed.body, updated_at: new Date().toISOString() } }); else await rest('org_docs', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: { org_id: org.id, title: ed.title || 'Untitled', body: ed.body || '', created_by: getState().me } }); setEd(null); load(); } catch (e) { toast(e.message); } };
  return (<>
    {staff && <button className="btn primary" onClick={() => setEd({ title: '', body: '' })}>+ New</button>}
    {l && !l.length && <Empty title="Nothing here yet" text="Notes, guides and study materials appear here." />}
    {(l || []).map((d) => <section className="card pad" key={d.id}><b>{d.title}</b><small className="muted" style={{ display: 'block' }}>Updated {ago(d.updated_at)}</small><p style={{ whiteSpace: 'pre-wrap' }}>{d.body.slice(0, 600)}{d.body.length > 600 ? '…' : ''}</p>{staff && <div className="row gap"><button className="btn ghost sm" onClick={() => setEd(d)}>Edit</button><button className="btn ghost sm danger" onClick={async () => { if (window.confirm('Delete?')) { await rest('org_docs?id=eq.' + d.id, { method: 'DELETE' }); load(); } }}>Delete</button></div>}</section>)}
    {ed && <Sheet title={ed.id ? 'Edit' : 'New'} onClose={() => setEd(null)}><input className="input" maxLength={120} placeholder="Title" value={ed.title} onChange={(e) => setEd({ ...ed, title: e.target.value })} /><textarea className="input" rows={10} maxLength={20000} placeholder="Write here" value={ed.body} onChange={(e) => setEd({ ...ed, body: e.target.value })} /><button className="btn primary" onClick={save}>Save</button></Sheet>}
  </>);
}

function People({ org, members, my, admin, nameOf, people, reload, me: meId, school }) {
  const s = useStore(); const [code, setCode] = useState(org.join_code); const [edit, setEdit] = useState(null);
  const roles = school ? ROLES_SCHOOL : ROLES_COMPANY;
  const user = (id) => s.users[id] || people[id] || { id, name: 'Member' };
  const save = async () => { try { await rpc('org_set_member', { p_org: org.id, p_user: edit.user_id, p_role: edit.role, p_dept: edit.dept, p_title: edit.title }); setEdit(null); reload(); } catch (e) { toast(e.message); } };
  const remove = async (uid, self) => { if (!window.confirm(self ? 'Leave this organization?' : 'Remove this person?')) return; try { await rpc('org_remove_member', { p_org: org.id, p_user: uid }); if (self) window.location.hash = '#/work'; else reload(); } catch (e) { toast(e.message); } };
  return (<>
    <section className="card pad"><b>Join code</b><p className="muted">Share this code so people can join as {school ? 'students' : 'members'}. Only the people you give it to can join.</p><div className="row gap"><code className="chip">{code}</code>{admin && <button className="btn ghost sm" onClick={async () => { try { setCode(await rpc('org_rotate_code', { p_org: org.id })); toast('New code created. The old one stopped working.'); } catch (e) { toast(e.message); } }}>New code</button>}</div></section>
    <Departments members={members} nameOf={nameOf} school={school} />
    <section className="card pad"><b>People · {members.length}</b>
      {members.map((m) => <div className="person" key={m.user_id}><Avatar user={user(m.user_id)} size={38} /><div className="grow"><b>{nameOf(m.user_id)}</b><small className="muted" style={{ display: 'block' }}>{m.role}{m.title ? ' · ' + m.title : ''}{m.dept ? ' · ' + m.dept : ''}</small></div>
        {admin && m.role !== 'owner' && m.user_id !== meId && <button className="btn ghost sm" onClick={() => setEdit({ ...m })}>Edit</button>}
        {m.user_id === meId && m.role !== 'owner' && <button className="btn ghost sm danger" onClick={() => remove(m.user_id, true)}>Leave</button>}
        {admin && m.role !== 'owner' && m.user_id !== meId && (m.role !== 'admin' || my === 'owner') && <button className="btn ghost sm danger" onClick={() => remove(m.user_id, false)}>Remove</button>}</div>)}</section>
    {my === 'owner' && <button className="btn ghost danger" onClick={async () => { if (window.confirm('Delete this organization and everything in it? This cannot be undone.')) { try { await rpc('org_delete', { p_org: org.id }); window.location.hash = '#/work'; } catch (e) { toast(e.message); } } }}>Delete organization</button>}
    {edit && <Sheet title={nameOf(edit.user_id)} onClose={() => setEdit(null)}><select className="input" aria-label="Role" value={edit.role} onChange={(e) => setEdit({ ...edit, role: e.target.value })}>{roles.filter((r) => r !== 'admin' || my === 'owner').map((r) => <option key={r} value={r}>{r}</option>)}</select><input className="input" maxLength={60} placeholder={school ? 'Class / department' : 'Department'} value={edit.dept} onChange={(e) => setEdit({ ...edit, dept: e.target.value })} /><input className="input" maxLength={60} placeholder="Job title" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /><button className="btn primary" onClick={save}>Save</button></Sheet>}
  </>);
}

function Quizzes({ org, staff, nameOf }) {
  const [l, setL] = useState(null); const [mk, setMk] = useState(null); const [take, setTake] = useState(null); const [res, setRes] = useState(null);
  const load = useCallback(() => (staff ? rest('org_quizzes?select=id,title,questions&order=created_at.desc&org_id=eq.' + org.id) : rpc('org_quiz_list', { p_org: org.id })).then(setL).catch(() => setL([])), [org.id, staff]);
  useEffect(() => { load(); }, [load]);
  const blank = () => ({ q: '', options: ['', '', '', ''], answer: 0 });
  const save = async () => {
    const qs = mk.questions.filter((x) => x.q.trim() && x.options.filter((o) => o.trim()).length >= 2).map((x) => ({ q: x.q.trim(), options: x.options.map((o) => o.trim()).filter(Boolean), answer: Math.min(x.answer, x.options.filter((o) => o.trim()).length - 1) }));
    if (!mk.title.trim() || !qs.length) { toast('Add a title and at least one question with two options.'); return; }
    try { await rest('org_quizzes', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: { org_id: org.id, title: mk.title.trim(), questions: qs, created_by: getState().me } }); setMk(null); load(); } catch (e) { toast(e.message); }
  };
  const submit = async () => { try { const r = await rpc('submit_quiz', { p_quiz: take.q.id, p_answers: take.a.map((x) => (x == null ? null : x)) }); setRes(r); setTake(null); load(); } catch (e) { toast(e.message); } };
  const seeResults = async (q) => { const r = await rest('org_quiz_results?select=user_id,score,total&quiz_id=eq.' + q.id).catch(() => []); setRes({ list: r, title: q.title }); };
  return (<>
    {staff && !mk && <button className="btn primary" onClick={() => setMk({ title: '', questions: [blank()] })}>+ New quiz</button>}
    {mk && <section className="card pad stack"><input className="input" placeholder="Quiz title" value={mk.title} maxLength={120} onChange={(e) => setMk({ ...mk, title: e.target.value })} />
      {mk.questions.map((x, i) => <div key={i} className="stack"><input className="input" placeholder={'Question ' + (i + 1)} value={x.q} onChange={(e) => { const qs = [...mk.questions]; qs[i] = { ...x, q: e.target.value }; setMk({ ...mk, questions: qs }); }} />
        {x.options.map((o, j) => <label key={j} className="row gap"><input type="radio" name={'ans' + i} checked={x.answer === j} onChange={() => { const qs = [...mk.questions]; qs[i] = { ...x, answer: j }; setMk({ ...mk, questions: qs }); }} /><input className="input" placeholder={'Option ' + (j + 1) + (x.answer === j ? ' (correct)' : '')} value={o} onChange={(e) => { const qs = [...mk.questions]; const op = [...x.options]; op[j] = e.target.value; qs[i] = { ...x, options: op }; setMk({ ...mk, questions: qs }); }} /></label>)}</div>)}
      <div className="row gap">{mk.questions.length < 30 && <button className="btn" onClick={() => setMk({ ...mk, questions: [...mk.questions, blank()] })}>+ Question</button>}<button className="btn primary" onClick={save}>Save quiz</button><button className="btn ghost" onClick={() => setMk(null)}>Cancel</button></div></section>}
    {l && !l.length && !mk && <Empty title="No quizzes yet" text={staff ? 'Create a quiz. Scores are worked out automatically.' : 'Your teacher has not added a quiz yet.'} />}
    {(l || []).map((q) => <section className="card pad" key={q.id}><b>{q.title}</b><small className="muted" style={{ display: 'block' }}>{(q.count ?? q.questions?.length)} questions{q.result ? ' · your score ' + q.result.score + '/' + q.result.total : ''}</small>
      {!staff && !q.result && <button className="btn primary sm" onClick={() => setTake({ q, a: [] })}>Start quiz</button>}
      {staff && <div className="row gap"><button className="btn sm" onClick={() => seeResults(q)}>Results</button><button className="btn ghost sm danger" onClick={async () => { if (confirm('Delete this quiz and its results?')) { await rest('org_quizzes?id=eq.' + q.id, { method: 'DELETE' }); load(); } }}>Delete</button></div>}</section>)}
    {take && <Sheet title={take.q.title} onClose={() => setTake(null)}>
      {take.q.questions.map((x, i) => <div key={i} className="stack"><b>{i + 1}. {x.q}</b>{x.options.map((o, j) => <label key={j} className="menu-item"><input type="radio" name={'q' + i} checked={take.a[i] === j} onChange={() => { const a = [...take.a]; a[i] = j; setTake({ ...take, a }); }} /> {o}</label>)}</div>)}
      <button className="btn primary" onClick={submit}>Submit (you can take it once)</button></Sheet>}
    {res && <Sheet title={res.list ? 'Results: ' + res.title : 'Your score'} onClose={() => setRes(null)}>
      {res.list ? (res.list.length ? res.list.map((r) => <div key={r.user_id} className="person"><span>{nameOf(r.user_id)}</span><b>{r.score}/{r.total}</b></div>) : <p className="muted">Nobody has taken it yet.</p>) : <h2 style={{ textAlign: 'center' }}>{res.score} / {res.total}</h2>}</Sheet>}
  </>);
}

function Projects({ org, staff }) {
  const [l, load] = useList('org_projects?select=*&order=created_at.desc&org_id=eq.' + org.id);
  const [ms, setMs] = useState({}); const [nm, setNm] = useState(''); const [open, setOpen] = useState(null); const [mt, setMt] = useState('');
  const loadMs = useCallback(() => rest('org_milestones?select=*&order=created_at.asc&org_id=eq.' + org.id).then((r) => { const o = {}; r.forEach((m) => { (o[m.project_id] ||= []).push(m); }); setMs(o); }).catch(() => {}), [org.id]);
  useEffect(() => { loadMs(); }, [loadMs]);
  const add = async () => { if (!nm.trim()) return; try { await rest('org_projects', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: { org_id: org.id, name: nm.trim(), created_by: getState().me } }); setNm(''); load(); } catch (e) { toast(e.message); } };
  const addM = async (p) => { if (!mt.trim()) return; try { await rest('org_milestones', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: { project_id: p.id, org_id: org.id, title: mt.trim() } }); setMt(''); loadMs(); } catch (e) { toast(e.message); } };
  return (<>
    {staff && <section className="card pad"><div className="row gap"><input className="input" placeholder="New project name" value={nm} maxLength={120} onChange={(e) => setNm(e.target.value)} /><button className="btn primary" onClick={add}>Add</button></div></section>}
    {l && !l.length && <Empty title="No projects yet" text="Projects group milestones so everyone can see progress." />}
    {(l || []).map((p) => { const m = ms[p.id] || []; const done = m.filter((x) => x.done).length; const pct = m.length ? Math.round((done / m.length) * 100) : 0; return (
      <section className="card pad stack" key={p.id}><div className="row gap"><b className="grow" onClick={() => setOpen(open === p.id ? null : p.id)} style={{ cursor: 'pointer' }}>{p.name}</b><small className="muted">{p.status}</small></div>
        <div className="poll-bar" aria-label={pct + '% done'}><i style={{ width: pct + '%' }} /></div><small className="muted">{done}/{m.length} milestones · {pct}%</small>
        {open === p.id && <>{m.map((x) => <label key={x.id} className="row gap"><input type="checkbox" checked={x.done} disabled={!staff} onChange={async () => { await rest('org_milestones?id=eq.' + x.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: { done: !x.done } }); loadMs(); }} /><span>{x.title}</span></label>)}
          {staff && <div className="row gap"><input className="input" placeholder="New milestone" value={mt} onChange={(e) => setMt(e.target.value)} /><button className="btn" onClick={() => addM(p)}>Add</button></div>}
          {staff && <div className="row gap"><select className="input sm" aria-label="Status" value={p.status} onChange={async (e) => { await rest('org_projects?id=eq.' + p.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: { status: e.target.value } }); load(); }}><option value="active">Active</option><option value="paused">Paused</option><option value="done">Done</option></select><button className="btn ghost sm danger" onClick={async () => { if (confirm('Delete this project?')) { await rest('org_projects?id=eq.' + p.id, { method: 'DELETE' }); load(); loadMs(); } }}>Delete project</button></div>}</>}
      </section>); })}
  </>);
}

const fdt = (t) => new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
/** Meetings: schedule, agenda, shared notes and action items. Video happens on the link you paste (Meet, Zoom, Jitsi…); FYNZA does not host video yet. */
function Meetings({ org, staff, members, nameOf, me: meId }) {
  const [l, load] = useList('org_meetings?select=*&order=starts_at.asc&org_id=eq.' + org.id);
  const [mk, setMk] = useState(null); const [open, setOpen] = useState(null);
  const save = async () => {
    if (!mk.title.trim() || !mk.when) { toast('Add a title and a time.'); return; }
    if (mk.link && !/^https:\/\/\S{4,}$/.test(mk.link.trim())) { toast('The meeting link must start with https://'); return; }
    try { await rest('org_meetings', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: { org_id: org.id, title: mk.title.trim(), starts_at: new Date(mk.when).toISOString(), duration_min: +mk.dur || 30, link: mk.link.trim() || null, agenda: mk.agenda, created_by: getState().me } }); setMk(null); load(); } catch (e) { toast(e.message); }
  };
  const now = Date.now(); const up = (l || []).filter((m) => new Date(m.starts_at).getTime() + m.duration_min * 60000 >= now); const past = (l || []).filter((m) => !up.includes(m)).reverse();
  const card = (m) => <Meeting key={m.id} m={m} org={org} staff={staff} members={members} nameOf={nameOf} meId={meId} open={open === m.id} toggle={() => setOpen(open === m.id ? null : m.id)} reload={load} />;
  return (<>
    {staff && !mk && <button className="btn primary" onClick={() => setMk({ title: '', when: '', dur: 30, link: '', agenda: '' })}>+ Schedule a meeting</button>}
    {mk && <section className="card pad stack"><input className="input" placeholder="Meeting title" maxLength={120} value={mk.title} onChange={(e) => setMk({ ...mk, title: e.target.value })} />
      <input className="input" type="datetime-local" aria-label="Start time" value={mk.when} onChange={(e) => setMk({ ...mk, when: e.target.value })} />
      <select className="input" aria-label="Length" value={mk.dur} onChange={(e) => setMk({ ...mk, dur: e.target.value })}>{[15, 30, 45, 60, 90, 120].map((d) => <option key={d} value={d}>{d} minutes</option>)}</select>
      <input className="input" placeholder="Video link (optional, https://…)" value={mk.link} onChange={(e) => setMk({ ...mk, link: e.target.value })} />
      <textarea className="input" rows={3} placeholder="Agenda" maxLength={4000} value={mk.agenda} onChange={(e) => setMk({ ...mk, agenda: e.target.value })} />
      <div className="row gap"><button className="btn primary" onClick={save}>Schedule</button><button className="btn ghost" onClick={() => setMk(null)}>Cancel</button></div></section>}
    {l && !l.length && !mk && <Empty title="No meetings" text={staff ? 'Schedule one. Members see the time in their own time zone.' : 'No meetings scheduled.'} />}
    {up.length > 0 && <b className="pad">Upcoming</b>}{up.map(card)}
    {past.length > 0 && <b className="pad">Past</b>}{past.map(card)}
  </>);
}

function Meeting({ m, org, staff, members, nameOf, meId, open, toggle, reload }) {
  const [acts, loadA] = useList('org_meeting_actions?select=*&order=created_at.asc&meeting_id=eq.' + m.id);
  const [notes, setNotes] = useState(m.notes || ''); const [txt, setTxt] = useState(''); const [who, setWho] = useState('');
  const soon = new Date(m.starts_at) - Date.now() < 3600000 && new Date(m.starts_at) > Date.now();
  const saveNotes = async () => { try { await rpc('meeting_set_notes', { p_meeting: m.id, p_notes: notes }); toast('Notes saved.'); } catch (e) { toast(e.message); } };
  const addA = async () => { if (!txt.trim()) return; try { await rest('org_meeting_actions', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: { meeting_id: m.id, org_id: org.id, text: txt.trim(), assignee: who || null, created_by: meId } }); setTxt(''); loadA(); } catch (e) { toast(e.message); } };
  const summary = () => { const t = ['Meeting: ' + m.title, 'Time: ' + fdt(m.starts_at), m.agenda ? 'Agenda:\n' + m.agenda : '', notes ? 'Notes:\n' + notes : '', (acts || []).length ? 'Action items:\n' + acts.map((a) => (a.done ? '[x] ' : '[ ] ') + a.text + (a.assignee ? ' (' + nameOf(a.assignee) + ')' : '')).join('\n') : ''].filter(Boolean).join('\n\n'); try { navigator.clipboard.writeText(t); toast('Meeting summary copied.'); } catch (e) { toast('Could not copy.'); } };
  return (
    <section className="card pad stack"><div className="row gap"><b className="grow" style={{ cursor: 'pointer' }} onClick={toggle}>{m.title}</b>{soon && <span className="chip on">Starts soon</span>}</div>
      <small className="muted">{fdt(m.starts_at)} · {m.duration_min} min</small>
      {m.link && <a className="btn primary sm" href={m.link} target="_blank" rel="noopener noreferrer" onClick={(e) => { e.preventDefault(); openExternal(m.link); }}>Join meeting</a>}
      {open && <>
        {m.agenda && <div><b>Agenda</b><p style={{ whiteSpace: 'pre-wrap' }}>{m.agenda}</p></div>}
        <div><b>Shared notes</b><textarea className="input" rows={5} maxLength={20000} value={notes} onChange={(e) => setNotes(e.target.value)} /><button className="btn sm" onClick={saveNotes}>Save notes</button></div>
        <div><b>Action items</b>{(acts || []).map((a) => <label key={a.id} className="row gap"><input type="checkbox" checked={a.done} disabled={!(staff || a.assignee === meId || a.created_by === meId)} onChange={async () => { await rest('org_meeting_actions?id=eq.' + a.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: { done: !a.done } }); loadA(); }} /><span>{a.text}{a.assignee ? ' · ' + nameOf(a.assignee) : ''}</span></label>)}
          <div className="row gap"><input className="input" placeholder="New action item" value={txt} onChange={(e) => setTxt(e.target.value)} /><select className="input sm" aria-label="Assign to" value={who} onChange={(e) => setWho(e.target.value)}><option value="">Anyone</option>{members.map((x) => <option key={x.user_id} value={x.user_id}>{nameOf(x.user_id)}</option>)}</select><button className="btn" onClick={addA}>Add</button></div></div>
        <div className="row gap"><button className="btn sm" onClick={summary}>Copy summary</button>{staff && <button className="btn ghost sm danger" onClick={async () => { if (confirm('Delete this meeting?')) { await rest('org_meetings?id=eq.' + m.id, { method: 'DELETE' }); reload(); } }}>Delete</button>}</div>
      </>}
    </section>);
}
