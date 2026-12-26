import { useCallback, useEffect, useState } from 'react';
import { IoCalendar, IoLocation, IoAdd, IoTrash, IoCreate, IoChatbubble, IoHeart, IoBookmark, IoDocumentText, IoPlayCircle, IoChevronForward } from 'react-icons/io5';
import { useStore, me, compressImage, addPostOnline, timeAgo, deletePost, refreshFeed } from './store.js';
import { publishPostNow } from './cloud.js';
import { Sheet, Empty, LocalNote, Avatar, toast, go } from './ui.jsx';
import { Head } from './more.jsx';
import * as X from './extrasApi.js';

const fmtDate = (t) => new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
const toLocalInput = (t) => { const d = new Date(t); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
const OnlineOnly = ({ title, what }) => (<div className="stack"><Head title={title} /><div className="local-note">ℹ️ {what} need an online account. Log out and sign up or log in with an online account to use this.</div><LocalNote what={what} phase={5} /></div>);

function DateBadge({ t }) {
  const d = new Date(t);
  return <div className="ev-badge"><b>{d.toLocaleString([], { month: 'short' }).toUpperCase()}</b><span>{d.getDate()}</span></div>;
}

function RsvpButtons({ ev, onDone }) {
  const [busy, setBusy] = useState(false);
  const pick = async (st) => {
    if (busy) return; setBusy(true);
    try { await X.rsvpEvent(ev.id, ev.my_status === st ? 'none' : st); await onDone(); } catch (e) { toast(X.friendlyError(e)); }
    setBusy(false);
  };
  return (
    <div className="ev-rsvp">
      <button className={'btn sm ' + (ev.my_status === 'going' ? 'primary' : 'ghost')} disabled={busy} aria-pressed={ev.my_status === 'going'} onClick={() => pick('going')}>{ev.my_status === 'going' ? '✓ Going' : 'Going'}</button>
      <button className={'btn sm ' + (ev.my_status === 'interested' ? 'primary' : 'ghost')} disabled={busy} aria-pressed={ev.my_status === 'interested'} onClick={() => pick('interested')}>{ev.my_status === 'interested' ? '★ Interested' : 'Interested'}</button>
    </div>
  );
}

export function EventForm({ meId, initial, groupId, onClose, onSaved }) {
  const [f, setF] = useState(() => ({
    title: initial?.title || '', description: initial?.description || '', location: initial?.location || '',
    start: initial ? toLocalInput(initial.starts_at) : '', end: initial?.ends_at ? toLocalInput(initial.ends_at) : '',
    privacy: initial?.privacy || 'public', cover: '',
  }));
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const set = (k, v) => setF((o) => ({ ...o, [k]: v }));
  const pickCover = async (file) => { if (!file) return; try { set('cover', await compressImage(file, 1200)); } catch { setErr('Could not read that image.'); } };
  const submit = async () => {
    const title = f.title.trim();
    if (title.length < 3 || title.length > 100) return setErr('Title must be 3 to 100 characters.');
    if (!f.start) return setErr('Please choose a start date and time.');
    const s = new Date(f.start); const e = f.end ? new Date(f.end) : null;
    if (!initial && s.getTime() <= Date.now()) return setErr('Start time must be in the future.');
    if (e && e <= s) return setErr('End time must be after the start time.');
    if (f.description.length > 2000) return setErr('Description is too long (max 2000).');
    if (f.location.length > 200) return setErr('Location is too long (max 200).');
    setBusy(true); setErr('');
    try {
      const id = await X.saveEvent(meId, { title, description: f.description.trim(), location: f.location.trim(), starts_at: s.toISOString(), ends_at: e ? e.toISOString() : null, groupId, privacy: groupId ? 'friends' : f.privacy, coverDataUrl: f.cover }, initial?.id);
      toast(initial ? 'Event updated.' : 'Event created.'); onSaved(id);
    } catch (x) { setErr(X.friendlyError(x)); setBusy(false); }
  };
  return (
    <Sheet title={initial ? 'Edit event' : 'Create event'} onClose={onClose}>
      <div className="stack">
        <input className="input" placeholder="Event title" maxLength={100} value={f.title} onChange={(e) => set('title', e.target.value)} aria-label="Event title" />
        <textarea className="input" rows={3} placeholder="Description (optional)" maxLength={2000} value={f.description} onChange={(e) => set('description', e.target.value)} aria-label="Description" />
        <input className="input" placeholder="Location (optional)" maxLength={200} value={f.location} onChange={(e) => set('location', e.target.value)} aria-label="Location" />
        <label className="ev-lbl">Starts<input className="input" type="datetime-local" value={f.start} onChange={(e) => set('start', e.target.value)} /></label>
        <label className="ev-lbl">Ends (optional)<input className="input" type="datetime-local" value={f.end} onChange={(e) => set('end', e.target.value)} /></label>
        <label className="ev-lbl">Privacy
          <select className="input" value={f.privacy} onChange={(e) => set('privacy', e.target.value)}>
            <option value="public">Public</option><option value="friends">Friends</option><option value="private">Private</option>
          </select></label>
        <label className="ev-lbl">Cover photo (optional)<input type="file" accept="image/*" onChange={(e) => pickCover(e.target.files[0])} /></label>
        {f.cover && <img className="ev-cover-prev" src={f.cover} alt="Cover preview" />}
        {err && <p className="ev-err" role="alert">{err}</p>}
        <button className="btn primary big" disabled={busy} onClick={submit}>{busy ? 'Saving…' : initial ? 'Save changes' : 'Create event'}</button>
      </div>
    </Sheet>
  );
}

function EventCard({ ev, onChange }) {
  return (
    <article className="card ev-card">
      <a href={'#/event/' + ev.id} className="ev-cover" style={ev.cover_url ? { backgroundImage: `url(${ev.cover_url})` } : undefined} aria-label={ev.title} />
      <div className="ev-body">
        <DateBadge t={ev.starts_at} />
        <div className="ev-info">
          <a href={'#/event/' + ev.id}><b>{ev.title}</b></a>
          <small className="muted"><IoCalendar size={13} /> {fmtDate(ev.starts_at)}</small>
          {ev.location && <small className="muted"><IoLocation size={13} /> {ev.location}</small>}
          <small className="muted">{ev.going} going · {ev.interested} interested</small>
        </div>
      </div>
      <RsvpButtons ev={ev} onDone={onChange} />
    </article>
  );
}

export function Events() {
  const s = useStore(); const user = me(s);
  const [tab, setTab] = useState('upcoming'); const [list, setList] = useState(null); const [err, setErr] = useState(''); const [create, setCreate] = useState(false);
  const load = useCallback(async () => {
    try { setList(await X.listEvents(tab)); setErr(''); } catch (e) { setErr(X.friendlyError(e)); setList([]); }
  }, [tab]);
  useEffect(() => { if (user?.cloud) { setList(null); load(); } }, [load]); // eslint-disable-line
  if (!user?.cloud) return <OnlineOnly title="Events" what="Events" />;
  const tabs = [['upcoming', 'Upcoming'], ['mine', 'Going / Mine'], ['past', 'Past']];
  return (
    <div className="stack">
      <Head title="Events" right={<button className="btn sm primary" onClick={() => setCreate(true)}><IoAdd /> Create event</button>} />
      <div className="card tabs" role="tablist">{tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>
      {err && <p className="ev-err" role="alert">{err}</p>}
      {list === null ? <p className="muted pad">Loading…</p>
        : list.length === 0 ? <Empty title="No events here" text={tab === 'upcoming' ? 'No upcoming events. Create one!' : tab === 'mine' ? 'Events you host or join will show up here.' : 'No past events.'} />
          : list.map((ev) => <EventCard key={ev.id} ev={ev} onChange={load} />)}
      {create && <EventForm meId={user.id} onClose={() => setCreate(false)} onSaved={(id) => { setCreate(false); if (id) go('#/event/' + id); else load(); }} />}
    </div>
  );
}

export function EventPage({ id }) {
  const s = useStore(); const user = me(s);
  const [ev, setEv] = useState(undefined); const [att, setAtt] = useState([]); const [edit, setEdit] = useState(false); const [del, setDel] = useState(false);
  const load = useCallback(async () => {
    try { setEv(await X.getEvent(id)); setAtt(await X.eventAttendees(id)); } catch (e) { setEv(null); }
  }, [id]);
  useEffect(() => { if (user?.cloud) load(); }, [load]); // eslint-disable-line
  if (!user?.cloud) return <OnlineOnly title="Event" what="Events" />;
  if (ev === undefined) return <div className="stack"><Head title="Event" /><p className="muted pad">Loading…</p></div>;
  if (!ev) return <div className="stack"><Head title="Event" /><Empty title="Event not found" text="It may have been deleted or is private." /></div>;
  const mine = ev.host_id === user.id;
  const doDelete = async () => { try { await X.deleteEvent(ev.id); toast('Event deleted.'); go('#/events'); } catch (e) { toast(X.friendlyError(e)); } };
  const going = att.filter((a) => a.status === 'going'); const interested = att.filter((a) => a.status === 'interested');
  const Row = ({ list, label }) => list.length > 0 && (<><b>{label} ({list.length})</b>{list.map((u) => <a key={u.id + label} className="person" href={'#/profile/' + u.id}><Avatar user={u} size={40} /><div><b>{u.name}</b>{u.username && <small className="muted">@{u.username}</small>}</div></a>)}</>);
  return (
    <div className="stack">
      <Head title="Event" />
      <article className="card ev-card">
        <div className="ev-cover big" style={ev.cover_url ? { backgroundImage: `url(${ev.cover_url})` } : undefined} />
        <div className="ev-body"><DateBadge t={ev.starts_at} />
          <div className="ev-info"><h2>{ev.title}</h2>
            <small className="muted"><IoCalendar size={13} /> {fmtDate(ev.starts_at)}{ev.ends_at ? ' – ' + fmtDate(ev.ends_at) : ''}</small>
            {ev.location && <small className="muted"><IoLocation size={13} /> {ev.location}</small>}
            <small className="muted">Hosted by {ev.host_name || 'Member'} · {ev.privacy}</small>
            <small className="muted">{ev.going} going · {ev.interested} interested</small>
          </div></div>
        {ev.description && <p className="ev-desc">{ev.description}</p>}
        <RsvpButtons ev={ev} onDone={load} />
        {mine && <div className="ev-rsvp"><button className="btn sm ghost" onClick={() => setEdit(true)}><IoCreate /> Edit</button><button className="btn sm danger" onClick={() => setDel(true)}><IoTrash /> Delete</button></div>}
      </article>
      <section className="card pad">{att.length === 0 ? <p className="muted">No one has responded yet.</p> : <><Row list={going} label="Going" /><Row list={interested} label="Interested" /></>}</section>
      {edit && <EventForm meId={user.id} initial={ev} onClose={() => setEdit(false)} onSaved={() => { setEdit(false); load(); }} />}
      {del && <Sheet title="Delete event?" onClose={() => setDel(false)}><p>This will permanently delete "{ev.title}" and all responses.</p><div className="ev-rsvp"><button className="btn ghost" onClick={() => setDel(false)}>Cancel</button><button className="btn danger" onClick={doDelete}>Delete event</button></div></Sheet>}
    </div>
  );
}

export function Memories() {
  const s = useStore(); const user = me(s);
  const [list, setList] = useState(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState('');
  useEffect(() => { if (user?.cloud) X.myMemories().then(setList).catch((e) => { setErr(X.friendlyError(e)); setList([]); }); }, []); // eslint-disable-line
  if (!user?.cloud) return <OnlineOnly title="Memories" what="Memories" />;
  const share = async (m) => {
    setBusy(m.id);
    const e = await addPostOnline({ text: `On this day, ${m.years_ago} year${m.years_ago === 1 ? '' : 's'} ago`, sharedId: m.id, aud: 'friends' });
    setBusy(''); toast(e ? 'Could not share: ' + e : 'Shared to your feed (friends).');
  };
  const groups = {}; (list || []).forEach((m) => { (groups[m.years_ago] = groups[m.years_ago] || []).push(m); });
  return (
    <div className="stack">
      <Head title="Memories" />
      {err && <p className="ev-err" role="alert">{err}</p>}
      {list === null ? <p className="muted pad">Loading…</p>
        : list.length === 0 ? <Empty title="No memories for today yet" text="When you post something, it will come back here on the same date in future years." />
          : Object.keys(groups).sort((a, b) => a - b).map((y) => (
            <section key={y} className="card pad"><b className="mem-h">{y} year{+y === 1 ? '' : 's'} ago today</b>
              {groups[y].map((m) => (
                <div key={m.id} className="mem">
                  <small className="muted">{fmtDate(m.created_at)}</small>
                  {m.body && <p>{m.body}</p>}
                  {m.media_url && <small className="muted">{m.media_type === 'video' ? '🎬 Video attached' : '📷 Photo attached'}</small>}
                  <div className="ev-rsvp"><button className="btn sm primary" disabled={busy === m.id} onClick={() => share(m)}>{busy === m.id ? 'Sharing…' : 'Share again'}</button><a className="btn sm ghost" href={'#/post/' + m.id}>Open</a></div>
                </div>))}
            </section>))}
    </div>
  );
}

const FILTERS = [['all', 'All'], ['post', 'Posts'], ['comment', 'Comments'], ['reaction', 'Reactions'], ['saved', 'Saved']];
const kindOf = (k) => (k === 'reel_comment' ? 'comment' : k);
const DESC = { post: 'You posted', comment: 'You commented', reel_comment: 'You commented on a reel', reaction: 'You reacted', saved: 'You saved a post' };
function describe(a) {
  const t = (a.text || '').trim();
  if (a.kind === 'reaction') return t ? `You reacted ${t} to a post` : 'You reacted to a post';
  if (a.kind === 'saved') return 'You saved a post';
  if (a.kind === 'reel_comment') return 'You commented on a reel' + (t ? ': ' + t : '');
  return (DESC[a.kind] || 'Activity') + (t ? ': ' + t : '');
}
const ICON = { post: IoDocumentText, comment: IoChatbubble, reel_comment: IoPlayCircle, reaction: IoHeart, saved: IoBookmark };

export function ActivityLog() {
  const s = useStore(); const user = me(s);
  const [rows, setRows] = useState([]); const [filter, setFilter] = useState('all'); const [loading, setLoading] = useState(true); const [more, setMore] = useState(false); const [err, setErr] = useState('');
  const PAGE = 30;
  const load = async (before) => {
    setLoading(true);
    try { const r = await X.activityLog(PAGE, before || null); setRows((o) => (before ? [...o, ...r] : r)); setMore(r.length >= PAGE); setErr(''); } catch (e) { setErr(X.friendlyError(e)); }
    setLoading(false);
  };
  useEffect(() => { if (user?.cloud) load(); }, []); // eslint-disable-line
  if (!user?.cloud) return <OnlineOnly title="Activity log" what="The activity log" />;
  const shown = rows.filter((a) => filter === 'all' || kindOf(a.kind) === filter);
  const days = []; shown.forEach((a) => { const d = new Date(a.at).toLocaleDateString([], { dateStyle: 'full' }); const g = days[days.length - 1]; if (g && g.d === d) g.items.push(a); else days.push({ d, items: [a] }); });
  return (
    <div className="stack">
      <Head title="Activity log" />
      <div className="ev-chips">{FILTERS.map(([k, l]) => <button key={k} className={'chip' + (filter === k ? ' on' : '')} aria-pressed={filter === k} onClick={() => setFilter(k)}>{l}</button>)}</div>
      {err && <p className="ev-err" role="alert">{err}</p>}
      {days.map((g) => (
        <section key={g.d} className="card pad"><b>{g.d}</b>
          {g.items.map((a, i) => { const I = ICON[a.kind] || IoDocumentText; const href = a.ref ? (a.kind === 'reel_comment' ? '#/reels/' : '#/post/') + a.ref : null;
            const inner = <><span className="act-ic"><I size={18} /></span><div><span>{describe(a)}</span><small className="muted">{new Date(a.at).toLocaleTimeString([], { timeStyle: 'short' })}</small></div></>;
            return href ? <a key={a.kind + a.ref + a.at + i} className="act-row" href={href}>{inner}</a> : <div key={i} className="act-row">{inner}</div>; })}
        </section>))}
      {!loading && shown.length === 0 && <Empty title="Nothing here" text={rows.length ? 'No activity of this type loaded yet. Try Load more.' : 'Your activity will appear here.'} />}
      {loading && <p className="muted pad">Loading…</p>}
      {!loading && more && rows.length > 0 && <button className="btn ghost" onClick={() => load(rows[rows.length - 1].at)}>Load more</button>}
    </div>
  );
}


// Small line chart (real numbers only)
function Spark({ data, label }) {
  const W = 300, H = 90, max = Math.max(1, ...data), step = W / Math.max(1, data.length - 1);
  const pts = data.map((v, i) => [i * step, H - 8 - (v / max) * (H - 20)]);
  const line = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  return <svg viewBox={'0 0 ' + W + ' ' + H} className="spark" role="img" aria-label={label}><path d={line + ' L' + W + ' ' + H + ' L0 ' + H + ' Z'} fill="rgba(7,87,245,.12)" /><path d={line} fill="none" stroke="#0757F5" strokeWidth="2.5" strokeLinejoin="round" />{pts.map((p, i) => (data[i] > 0 ? <circle key={i} cx={p[0]} cy={p[1]} r="2.6" fill="#0757F5" /> : null))}</svg>;
}

// Weekly bars for the Growth tab. Every number comes from real activity; weeks with no data are shown as 0, never invented.
function WeekBars({ title, note, data, labels }) {
  const max = Math.max(1, ...data); const W = 300, H = 110, bw = W / data.length;
  return (
    <section className="card pad"><b>{title}</b>{note && <small className="muted" style={{ display: 'block' }}>{note}</small>}
      <svg viewBox={'0 0 ' + W + ' ' + H} className="spark" role="img" aria-label={title + ': ' + data.map((v, i) => labels[i] + ' ' + v).join(', ')}>
        {data.map((v, i) => { const h = Math.max(v ? 3 : 1, (v / max) * (H - 38)); return <g key={i}><rect x={i * bw + bw * 0.2} y={H - 18 - h} width={bw * 0.6} height={h} rx="3" fill={i === data.length - 1 ? '#0757F5' : 'rgba(7,87,245,.35)'} /><text x={i * bw + bw / 2} y={H - 22 - h} textAnchor="middle" fontSize="10" fill="currentColor">{v}</text><text x={i * bw + bw / 2} y={H - 4} textAnchor="middle" fontSize="9" fill="currentColor" opacity=".6">{labels[i]}</text></g>; })}
      </svg>
    </section>
  );
}

// ---------- Creator dashboard: real numbers from your own posts, reels and views ----------
export function Studio() {
  const s = useStore();
  const u = me(s);
  const [tab, setTab] = useState('home');
  const [cat, setCat] = useState('');
  const [views, setViews] = useState(null);
  const [rviews, setRviews] = useState([]);
  useEffect(() => { if (u?.cloud) import('./profileApi.js').then((m) => m.loadFlags(u.id)).then((f) => setCat(f.cat || '')).catch(() => {}); }, [u?.id]);
  useEffect(() => { if (u?.cloud) import('./views.js').then((m) => Promise.all([m.viewStats(30), m.reelViewStats(30)])).then(([a, b]) => { setViews(a); setRviews(b); }).catch(() => setViews([])); }, [u?.id]);
  const DAY = 86400000; const now = Date.now();
  const mine = s.posts.filter((p) => p.author === s.me && !p.groupId && !(p.text || '').includes('[[reel:'));
  const rx = (p) => Object.keys(p.reactions || {}).length;
  const cm = (p) => (p.comments || []).reduce((n, c) => n + 1 + (c.replies || []).length, 0);
  const win = (from, to) => mine.filter((p) => p.time >= now - to * DAY && p.time < now - from * DAY);
  const cur = win(0, 30); const prev = win(30, 60);
  const sum = (l, f) => l.reduce((n, p) => n + f(p), 0);
  const visits = s.visits.filter((v) => v.profile === s.me);
  const vCur = visits.filter((v) => now - v.time < 30 * DAY).length; const vPrev = visits.filter((v) => now - v.time >= 30 * DAY && now - v.time < 60 * DAY).length;
  const rvCur = rviews.filter((v) => now - v.t < 30 * DAY).length; const rvPrev = rviews.filter((v) => now - v.t >= 30 * DAY).length;
  const viewsCur = (views || []).filter((v) => now - v.t < 30 * DAY).length + rvCur; const viewsPrev = (views || []).filter((v) => now - v.t >= 30 * DAY).length + rvPrev;
  const viewsOf = (id) => (views || []).filter((v) => v.id === id).length;
  const reels = (s.reels || []).filter((r) => r.author === s.me);
  const followersList = s.follows.filter(([, b]) => b === s.me).map(([a]) => s.users[a]).filter(Boolean);
  const friendsList = s.friends.filter(([a, b]) => a === s.me || b === s.me).map(([a, b]) => s.users[a === s.me ? b : a]).filter(Boolean);
  const engCur = sum(cur, rx) + sum(cur, cm); const engPrev = sum(prev, rx) + sum(prev, cm);
  const Delta = ({ a, b }) => { if (!b && !a) return <small className="muted">from previous 30 days: —</small>; if (!b) return <small style={{ color: '#16A34A' }}>new · from previous 30 days</small>; const d = Math.round(((a - b) / b) * 100); return <small style={{ color: d >= 0 ? '#16A34A' : '#DC2626' }}>{d >= 0 ? '▲' : '▼'} {Math.abs(d)}% from previous 30 days</small>; };
  const Tile = ({ n, t, a, b }) => <div className="studio-box"><span>{t}</span><b>{n}</b>{a !== undefined && <Delta a={a} b={b} />}</div>;
  const ranked = [...mine].sort((a, b) => viewsOf(b.id) + rx(b) + 2 * cm(b) - (viewsOf(a.id) + rx(a) + 2 * cm(a)));
  const recent = [];
  mine.forEach((p) => (p.comments || []).forEach((c) => { if (c.author !== s.me) recent.push({ ...c, post: p.id }); }));
  recent.sort((a, b) => (b.time || 0) - (a.time || 0));
  const tabs = [['home', 'Home'], ['insights', 'Insights'], ['growth', 'Growth'], ['content', 'Content'], ['engagement', 'Engagement'], ['money', 'Monetization']];
  const ViewsTile = <Tile n={views === null ? '…' : viewsCur} t="Views" a={views === null ? undefined : viewsCur} b={viewsPrev} />;
  const Engagement = (
    <>
      {recent.length === 0 && <p className="muted" style={{ textAlign: 'center' }}>You don't have any recent comments.</p>}
      {recent.slice(0, 20).map((c) => { const w = s.users[c.author]; return <a key={c.id} className="person" href={'#/post/' + c.post}>{w && <Avatar user={w} size={38} />}<div className="grow"><b className="name">{w ? w.name : 'Someone'}</b><span style={{ display: 'block' }}>{(c.text || '').slice(0, 120)}</span><small className="muted">{c.time ? timeAgo(c.time) : ''}</small></div></a>; })}
    </>
  );
  return (
    <div className="stack">
      <Head title="Creator Dashboard" />
      <div className="pd-chips" role="tablist">{tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>
      {tab === 'home' && (<>
        <section className="dash-hero"><div className="dash-hello"><b>Welcome back, {(u?.name || '').split(' ')[0]}!</b><small>Keep creating, connecting and growing.</small></div>
          <div className="studio-grid4"><div><b>{views === null && u?.cloud ? '…' : viewsCur}</b><small>Views</small></div><div><b>{sum(cur, rx)}</b><small>Reactions</small></div><div><b>{sum(cur, cm)}</b><small>Comments</small></div><div><b>{followersList.length}</b><small>Followers</small></div></div></section>
        <section className="card pad"><b>Quick Actions</b>
          <div className="dash-grid5">{[['Create Post', IoCreate, () => { window.__fzCreate = 'post'; go('#/feed'); }], ['Create Story', IoAdd, () => { window.__fzCreate = 'story'; go('#/feed'); }], ['Upload Photo', IoCreate, () => { window.__fzCreate = 'photo'; go('#/feed'); }], ['Upload Video', IoPlayCircle, () => { window.__fzCreate = 'video'; go('#/feed'); }], ['Reels', IoPlayCircle, () => go('#/reels')]].map(([l, I, fn]) => <button key={l} className="dash-qa" onClick={fn}><I size={22} /><small>{l}</small></button>)}</div></section>
        <section className="card pad"><b>Your Progress</b><small className="muted" style={{ display: 'block' }}>{views && views.length ? 'Daily views of your posts, last 28 days' : 'Daily profile visits, last 28 days'}</small>
          {(() => { const src = views && views.length ? [...views.map((v) => v.t), ...rviews.map((v) => v.t)] : visits.map((v) => v.time); const d = Array.from({ length: 28 }, (_, i) => src.filter((x) => { const a = now - (27 - i) * DAY; return x >= a - (a % DAY) && x < a - (a % DAY) + DAY; }).length); return d.some((n) => n > 0) ? <Spark data={d} label="Your progress over 28 days" /> : <p className="muted">No views or visits in the last 28 days yet. Post something to get started.</p>; })()}</section>
        <section className="card pad"><div className="row" style={{ justifyContent: 'space-between' }}><b>Top Content</b><button className="link-btn" onClick={() => setTab('content')}>See all</button></div>
          {ranked.slice(0, 3).map((p) => <a key={p.id} className="person" href={'#/post/' + p.id}><div className="grow"><b className="name">{(p.text || 'Photo or video post').replace(/\s*\[\[reel:[^\]]+\]\]/, '').slice(0, 60)}</b><small className="muted" style={{ display: 'block' }}>{views === null ? '' : viewsOf(p.id) + ' views · '}{rx(p)} reactions · {cm(p)} comments</small></div><IoChevronForward /></a>)}
          {ranked.length === 0 && <p className="muted">Your best posts will appear here.</p>}</section>
        <section className="card pad pd-head">
          <Avatar user={u} size={56} />
          <div className="grow"><b>{u?.name}</b><small className="muted" style={{ display: 'block' }}>{followersList.length} followers{cat ? ' · ' + cat : ''}</small></div>
          <a className="btn ghost sm" href={'#/profile/' + u?.id}>View profile</a>
        </section>
        <section className="card pad"><b>Next steps</b>
          <a className="pd-next" href="#/feed"><div className="grow"><b>Create new public content</b><small className="muted" style={{ display: 'block' }}>Share your creativity with more people when you post publicly or create a public reel.</small></div><IoChevronForward /></a>
        </section>
        <section className="card pad"><div className="row" style={{ justifyContent: 'space-between' }}><b>Insights</b><button className="link-btn" onClick={() => setTab('insights')}>See all</button></div><small className="muted">Last 30 days</small>
          <div className="studio-grid">{ViewsTile}<Tile n={vCur} t="Profile visits" a={vCur} b={vPrev} /><Tile n={engCur} t="Engagement" a={engCur} b={engPrev} /><Tile n={followersList.length} t="Followers" /></div>
        </section>
        <section className="card pad"><div className="row" style={{ justifyContent: 'space-between' }}><b>Engagement</b><button className="link-btn" onClick={() => setTab('engagement')}>See all</button></div>{Engagement}</section>
        <section className="card pad"><div className="row" style={{ justifyContent: 'space-between' }}><b>Monetization</b><button className="link-btn" onClick={() => setTab('money')}>See all</button></div>
          <div className="pd-tools"><div className="pd-tool off"><small className="muted">Content monetization</small><b>Coming soon in future</b></div><div className="pd-tool off"><small className="muted">Stars and subscriptions</small><b>Coming soon in future</b></div></div>
        </section>
        <section className="card pd-other"><b className="pad" style={{ display: 'block' }}>Other</b>
          <a href="#/events"><span>Tools: Events</span><IoChevronForward /></a>
          <a href="#/visitors"><span>Profile visitors</span><IoChevronForward /></a>
          <a href="#/help"><span>Support</span><IoChevronForward /></a>
          <a href="#/settings"><span>Settings</span><IoChevronForward /></a>
        </section>
      </>)}
      {tab === 'insights' && (<>
        <section className="card pad"><b>Last 30 days</b><small className="muted" style={{ display: 'block' }}>Compared with the 30 days before. A view is counted once per person per post. Everything here is real activity.</small>
          <div className="studio-grid">
            {ViewsTile}
            <Tile n={vCur} t="Profile visits" a={vCur} b={vPrev} />
            <Tile n={sum(cur, rx)} t="Reactions" a={sum(cur, rx)} b={sum(prev, rx)} />
            <Tile n={sum(cur, cm)} t="Comments" a={sum(cur, cm)} b={sum(prev, cm)} />
            <Tile n={cur.length} t="Posts shared" a={cur.length} b={prev.length} />
            <Tile n={friendsList.length} t="Friends" />
            <Tile n={followersList.length} t="Followers" />
            <Tile n={rvCur} t="Reel views" a={rvCur} b={rvPrev} />
          </div>
          <p className="muted">Views include posts and reels. Each person counts once per item.</p>
        </section>
        <section className="card pad"><b>Your top post</b>
          {ranked[0] ? <><p className="post-text">{ranked[0].text || 'Photo or video post'}</p><p className="muted">{viewsOf(ranked[0].id)} views · {rx(ranked[0])} reactions · {cm(ranked[0])} comments</p><a className="btn ghost sm" href={'#/post/' + ranked[0].id}>Open post</a></> : <p className="muted">Share your first post and its numbers show up here.</p>}
        </section>
        <section className="card pad"><b>Followers ({followersList.length})</b>
          {!followersList.length && <p className="muted">No followers yet. Share public posts and reels to grow your audience.</p>}
          {followersList.slice(0, 50).map((f) => <a key={f.id} className="person" href={'#/profile/' + f.id}><Avatar user={f} size={42} /><div className="grow"><b className="name">{f.name}</b><small className="muted" style={{ display: 'block' }}>@{f.username}</small></div></a>)}
        </section>
      </>)}
      {tab === 'growth' && (() => {
        const WK = 7 * DAY; const wlab = (n) => Array.from({ length: n }, (_, i) => (i === n - 1 ? 'This wk' : (n - 1 - i) + 'w ago'));
        const bucket = (times, n) => Array.from({ length: n }, (_, i) => times.filter((t) => t >= now - (n - i) * WK && t < now - (n - 1 - i) * WK + (i === n - 1 ? 1 : 0)).length);
        const allViews = [...(views || []).map((v) => v.t), ...rviews.map((v) => v.t)];
        const vW = bucket(allViews, 4); const visW = bucket(visits.map((v) => v.time), 4); const postW = bucket(mine.map((p) => p.time), 8);
        const engW = Array.from({ length: 8 }, (_, i) => mine.filter((p) => p.time >= now - (8 - i) * WK && p.time < now - (7 - i) * WK + (i === 7 ? 1 : 0)).reduce((n, p) => n + rx(p) + cm(p), 0));
        const active = postW.filter((n) => n > 0).length; const avg = cur.length ? Math.round((viewsCur / cur.length) * 10) / 10 : null;
        return (<>
          <section className="card pad"><b>Your growth</b><small className="muted" style={{ display: 'block' }}>Week by week, from your real activity. Nothing is estimated.</small>
            <div className="studio-grid">
              <Tile n={active + ' of 8'} t="Weeks you posted" />
              <Tile n={avg === null ? '—' : avg} t="Views per post (30 days)" />
              <Tile n={followersList.length} t="Followers now" />
              <Tile n={friendsList.length} t="Friends now" />
            </div>
            <p className="muted">FYNZA does not keep a history of follower or friend counts yet, so no follower growth line is drawn. Only counts with a real date are charted below.</p>
          </section>
          <WeekBars title="Views per week" note={views === null && u?.cloud ? 'Loading…' : 'Posts and reels. Each person counts once per item. FYNZA keeps the last 30 days of view data.'} data={vW} labels={wlab(4)} />
          <WeekBars title="Profile visits per week" note="People who opened your profile, as far as visit history is kept." data={visW} labels={wlab(4)} />
          <WeekBars title="Posts shared per week" note="Last 8 weeks" data={postW} labels={wlab(8)} />
          <WeekBars title="Reactions and comments on posts shared that week" note="Counted on the posts you shared in each week, including reactions and comments that came later." data={engW} labels={wlab(8)} />
        </>);
      })()}
      {tab === 'content' && <BestTime posts={mine.filter((p) => !p.sched)} rx={rx} cm={cm} />}
      {tab === 'content' && <Calendar posts={mine.filter((p) => p.sched)} />}
      {tab === 'content' && (
        <section className="card pad"><b>Your content</b><small className="muted" style={{ display: 'block' }}>{mine.length} posts · {reels.length} reels. Best performing first.</small>
          {!ranked.length && <p className="muted">No posts yet.</p>}
          {ranked.slice(0, 30).map((p) => <a key={p.id} className="person" href={'#/post/' + p.id}><div className="grow"><span>{(p.text || 'Photo or video post').slice(0, 90)}</span><small className="muted">{new Date(p.time).toLocaleDateString()} · {viewsOf(p.id)} views · {rx(p)} reactions · {cm(p)} comments</small></div></a>)}
        </section>
      )}
      {tab === 'engagement' && <section className="card pad"><b>Recent comments</b>{Engagement}</section>}
      {tab === 'money' && (
        <section className="card pad"><b>Monetization tools</b><p className="muted">Not yet eligible. Payments are not open on FYNZA yet. When they open, professional accounts get access first.</p>
          <div className="pd-tools"><div className="pd-tool off"><b>Stars</b><small className="muted">Coming soon in future</small></div><div className="pd-tool off"><b>Subscriptions</b><small className="muted">Coming soon in future</small></div><div className="pd-tool off"><b>Ads</b><small className="muted">Coming soon in future</small></div><div className="pd-tool off"><b>Content monetization</b><small className="muted">Coming soon in future</small></div></div>
        </section>
      )}
    </div>
  );
}

function BestTime({ posts, rx, cm }) {
  const buckets = Array.from({ length: 24 }, () => ({ n: 0, e: 0 }));
  posts.filter((p) => Date.now() - p.time > 86400000).forEach((p) => { const h = new Date(p.time).getHours(); buckets[h].n += 1; buckets[h].e += rx(p) + 2 * cm(p); });
  const used = buckets.map((b, h) => ({ h, n: b.n, avg: b.n ? b.e / b.n : 0 })).filter((b) => b.n > 0);
  const total = used.reduce((a, b) => a + b.n, 0);
  const fmt = (h) => { const x = h % 12 || 12; return x + (h < 12 ? ' AM' : ' PM'); };
  const top = [...used].sort((a, b) => b.avg - a.avg).slice(0, 3);
  return (
    <section className="card pad"><b>Best time to post</b>
      {total < 5 ? <p className="muted">Not enough data yet. Share at least 5 posts (older than a day) and FYNZA will show when your audience reacts most. Based only on your real post reactions and comments.</p>
        : <><small className="muted" style={{ display: 'block' }}>Hours when your past posts got the most reactions and comments (your device time):</small>
          {top.map((b) => <div className="person" key={b.h}><b className="grow">{fmt(b.h)} – {fmt((b.h + 1) % 24)}</b><small className="muted">{b.avg.toFixed(1)} avg engagement · {b.n} posts</small></div>)}</>}
    </section>
  );
}

function Calendar({ posts }) {
  const [busy, setBusy] = useState('');
  const sorted = [...posts].sort((a, b) => a.sched - b.sched);
  const now = async (id) => { setBusy(id); try { await publishPostNow(id); await refreshFeed(); toast('Published now.'); } catch (e) { toast(e.message); } setBusy(''); };
  return (
    <section className="card pad"><b>Content calendar</b>
      {!sorted.length ? <p className="muted">No scheduled posts. Use + → Schedule post to plan ahead.</p>
        : sorted.map((p) => <div className="person" key={p.id}><div className="grow"><span>{(p.text || 'Photo or video post').slice(0, 70)}</span><small className="muted">{new Date(p.sched).toLocaleString()}</small></div>
          <button className="btn ghost sm" disabled={busy === p.id} onClick={() => now(p.id)}>Post now</button>
          <button className="btn ghost sm danger" onClick={() => { if (window.confirm('Cancel this scheduled post?')) deletePost(p.id); }}>Cancel</button></div>)}
    </section>
  );
}
