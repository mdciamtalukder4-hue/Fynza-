import { useEffect, useState } from 'react';
import { rest } from './supabase.js';

// Team calendar, recent activity and department overview for a workspace (company or school).
// All three are READ-ONLY views built from rows the workspace already keeps (meetings, tasks, projects, assignments, leave, posts, members).
// Nothing new is stored. Who may see what is still decided by the database rules for organization members.

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const get = (path) => rest(path).then((r) => r || []).catch(() => null); // null = could not load (shown honestly)
const KIND = { meeting: 'Meeting', task: 'Task due', project: 'Project due', milestone: 'Milestone', assignment: 'Assignment due', leave: 'On leave' };

/** One month, grouped by day. Shows meetings, task due dates, project/milestone due dates, assignment deadlines and approved leave. */
export function TeamCalendar({ org, school, nameOf }) {
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [items, setItems] = useState(null); const [partial, setPartial] = useState(false);
  useEffect(() => {
    let dead = false; setItems(null);
    const a = new Date(month), b = new Date(month.getFullYear(), month.getMonth() + 1, 1);
    const d1 = ymd(a), d2 = ymd(b), last = ymd(new Date(b.getTime() - 86400000)); const o = 'org_id=eq.' + org.id;
    (async () => {
      const reqs = [
        get(`org_meetings?select=id,title,starts_at,duration_min&${o}&starts_at=gte.${a.toISOString()}&starts_at=lt.${b.toISOString()}`),
        get(`org_tasks?select=id,title,due,status,assignee&${o}&due=gte.${d1}&due=lt.${d2}`),
        get(`org_leaves?select=id,user_id,start_day,end_day&${o}&status=eq.approved&start_day=lte.${last}&end_day=gte.${d1}`),
        school ? get(`org_assignments?select=id,title,due_at&${o}&due_at=gte.${a.toISOString()}&due_at=lt.${b.toISOString()}`) : get(`org_projects?select=id,name,due,status&${o}&due=gte.${d1}&due=lt.${d2}`),
        school ? Promise.resolve([]) : get(`org_milestones?select=id,title,due,done&${o}&due=gte.${d1}&due=lt.${d2}`),
      ];
      const [mt, tk, lv, pa, ms] = await Promise.all(reqs);
      const out = [];
      (mt || []).forEach((x) => { const d = new Date(x.starts_at); out.push({ day: ymd(d), at: d.getTime(), kind: 'meeting', title: x.title, note: d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + (x.duration_min ? ' · ' + x.duration_min + ' min' : '') }); });
      (tk || []).forEach((x) => out.push({ day: x.due, at: Date.parse(x.due), kind: 'task', title: x.title, note: (x.status === 'done' ? 'Done' : x.status === 'doing' ? 'In progress' : 'To do') + (x.assignee ? ' · ' + nameOf(x.assignee) : ''), done: x.status === 'done' }));
      (lv || []).forEach((x) => { for (let t = Math.max(Date.parse(x.start_day), Date.parse(d1)); t <= Math.min(Date.parse(x.end_day), Date.parse(last)); t += 86400000) out.push({ day: new Date(t).toISOString().slice(0, 10), at: t, kind: 'leave', title: nameOf(x.user_id), note: '' }); });
      (school ? (pa || []).map((x) => ({ day: ymd(new Date(x.due_at)), at: Date.parse(x.due_at), kind: 'assignment', title: x.title, note: new Date(x.due_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) })) : (pa || []).map((x) => ({ day: x.due, at: Date.parse(x.due), kind: 'project', title: x.name, note: x.status || '', done: x.status === 'done' }))).forEach((x) => out.push(x));
      (ms || []).forEach((x) => out.push({ day: x.due, at: Date.parse(x.due), kind: 'milestone', title: x.title, note: x.done ? 'Done' : '', done: x.done }));
      if (!dead) { setPartial([mt, tk, lv, pa, ms].some((r) => r === null)); setItems(out.sort((p, q) => (p.day < q.day ? -1 : p.day > q.day ? 1 : p.at - q.at))); }
    })();
    return () => { dead = true; };
  }, [org.id, month, school]); // eslint-disable-line
  const days = {}; (items || []).forEach((x) => { (days[x.day] = days[x.day] || []).push(x); });
  const label = month.toLocaleDateString([], { month: 'long', year: 'numeric' }); const today = ymd(new Date());
  return (
    <section className="card pad stack">
      <div className="row gap" style={{ alignItems: 'center' }}>
        <button className="btn ghost sm" aria-label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>←</button>
        <b className="grow" style={{ textAlign: 'center' }} aria-live="polite">{label}</b>
        <button className="btn ghost sm" aria-label="Next month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>→</button>
      </div>
      {items === null && <p className="muted">Loading…</p>}
      {partial && <p className="muted">Some items could not be loaded. Pull the page again to retry.</p>}
      {items && !items.length && <p className="muted">Nothing planned this month. Meetings, task due dates, {school ? 'assignment deadlines' : 'project dates'} and approved leave show up here by themselves.</p>}
      {Object.keys(days).map((day) => (
        <div key={day} className="cal-day">
          <b className={day === today ? 'cal-today' : ''}>{new Date(day + 'T12:00:00').toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })}{day === today ? ' · Today' : ''}</b>
          {days[day].map((x, i) => <div className="person" key={i} style={x.done ? { opacity: 0.6 } : null}><span className="chip">{KIND[x.kind]}</span><div className="grow"><span>{x.title}</span>{x.note && <small className="muted">{x.note}</small>}</div></div>)}
        </div>
      ))}
    </section>
  );
}

/** "What happened lately": new items only (announcements, tasks, meetings, projects, notes, people who joined, leave requests). It does not record edits or deletions. */
export function OrgActivity({ org, school, nameOf }) {
  const [rows, setRows] = useState(null); const [partial, setPartial] = useState(false);
  useEffect(() => {
    let dead = false; const o = 'org_id=eq.' + org.id; const q = (t, cols, by = 'created_at') => get(`${t}?select=${cols}&${o}&order=${by}.desc&limit=15`);
    (async () => {
      const res = await Promise.all([q('org_posts', 'title,author_id,created_at'), q('org_tasks', 'title,created_by,created_at'), q('org_meetings', 'title,created_by,created_at'), school ? q('org_assignments', 'title,created_by,created_at') : q('org_projects', 'name,created_by,created_at'), q('org_docs', 'title,created_by,updated_at', 'updated_at'), q('org_members', 'user_id,role,joined_at', 'joined_at'), q('org_leaves', 'user_id,start_day,end_day,status,created_at')]);
      const [po, tk, me, pa, dc, mb, lv] = res; const out = [];
      (po || []).forEach((x) => out.push({ at: x.created_at, who: x.author_id, text: 'posted an announcement: ' + x.title }));
      (tk || []).forEach((x) => out.push({ at: x.created_at, who: x.created_by, text: 'added a task: ' + x.title }));
      (me || []).forEach((x) => out.push({ at: x.created_at, who: x.created_by, text: 'planned a meeting: ' + x.title }));
      (pa || []).forEach((x) => out.push({ at: x.created_at, who: x.created_by, text: school ? 'created an assignment: ' + x.title : 'started a project: ' + x.name }));
      (dc || []).forEach((x) => out.push({ at: x.updated_at, who: x.created_by, text: (school ? 'updated material: ' : 'updated a note: ') + x.title }));
      (mb || []).forEach((x) => out.push({ at: x.joined_at, who: x.user_id, text: 'joined as ' + x.role }));
      (lv || []).forEach((x) => out.push({ at: x.created_at, who: x.user_id, text: `asked for leave ${x.start_day} → ${x.end_day} (${x.status})` }));
      if (!dead) { setPartial(res.some((r) => r === null)); setRows(out.filter((x) => x.at).sort((p, q) => Date.parse(q.at) - Date.parse(p.at)).slice(0, 40)); }
    })();
    return () => { dead = true; };
  }, [org.id, school]); // eslint-disable-line
  return (
    <section className="card pad stack">
      <b>Recent activity</b>
      {rows === null && <p className="muted">Loading…</p>}
      {partial && <p className="muted">Some parts could not be loaded.</p>}
      {rows && !rows.length && <p className="muted">Nothing yet.</p>}
      {(rows || []).map((x, i) => <div className="person" key={i}><div className="grow"><span><b>{x.who ? nameOf(x.who) : 'Someone'}</b> {x.text}</span><small className="muted">{new Date(x.at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</small></div></div>)}
      <small className="muted">This list shows new things people added. It does not record edits or deletions.</small>
    </section>
  );
}

/** People grouped by department (company) or class (school), with counts. Admins set the department in People → Edit. */
export function Departments({ members, nameOf, school }) {
  const groups = {}; members.forEach((m) => { const k = (m.dept || '').trim(); (groups[k || ''] = groups[k || ''] || []).push(m); });
  const keys = Object.keys(groups).filter((k) => k).sort((a, b) => a.localeCompare(b)); const none = groups[''] || [];
  if (!keys.length) return <section className="card pad"><b>{school ? 'Classes' : 'Departments'}</b><p className="muted">No {school ? 'class' : 'department'} is set yet. An admin can set it in People → Edit next to a person.</p></section>;
  return (
    <section className="card pad stack">
      <b>{school ? 'Classes' : 'Departments'} · {keys.length}</b>
      {keys.map((k) => <div key={k} className="cal-day"><b>{k} <small className="muted">· {groups[k].length} {groups[k].length === 1 ? 'person' : 'people'}</small></b><small className="muted">{groups[k].map((m) => nameOf(m.user_id)).join(', ')}</small></div>)}
      {none.length > 0 && <small className="muted">No {school ? 'class' : 'department'} set: {none.map((m) => nameOf(m.user_id)).join(', ')}</small>}
    </section>
  );
}
