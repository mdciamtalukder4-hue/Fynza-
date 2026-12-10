import { useCallback, useEffect, useState } from 'react';
import { IoCalendar, IoLocation, IoAdd, IoTrash, IoCreate, IoChatbubble, IoHeart, IoBookmark, IoDocumentText, IoPlayCircle } from 'react-icons/io5';
import { useStore, me, compressImage, addPostOnline } from './store.js';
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

function EventForm({ meId, initial, onClose, onSaved }) {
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
      const id = await X.saveEvent(meId, { title, description: f.description.trim(), location: f.location.trim(), starts_at: s.toISOString(), ends_at: e ? e.toISOString() : null, privacy: f.privacy, coverDataUrl: f.cover }, initial?.id);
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

// ---------- Creator Studio: simple, real numbers from your own posts and reels ----------
export function Studio() {
  const s = useStore();
  const u = me(s);
  const [tab, setTab] = useState('overview');
  const [cat, setCat] = useState('');
  useEffect(() => { if (u?.cloud) import('./profileApi.js').then((m) => m.loadFlags(u.id)).then((f) => setCat(f.cat || '')).catch(() => {}); }, [u?.id]);
  const DAY = 86400000; const now = Date.now();
  const mine = s.posts.filter((p) => p.author === s.me && !(p.text || '').includes('[[reel:'));
  const rx = (p) => Object.keys(p.reactions || {}).length;
  const cm = (p) => (p.comments || []).reduce((n, c) => n + 1 + (c.replies || []).length, 0);
  const win = (from, to) => mine.filter((p) => p.time >= now - to * DAY && p.time < now - from * DAY);
  const cur = win(0, 28); const prev = win(28, 56);
  const sum = (l, f) => l.reduce((n, p) => n + f(p), 0);
  const visits = s.visits.filter((v) => v.profile === s.me);
  const vCur = visits.filter((v) => now - v.time < 28 * DAY).length; const vPrev = visits.filter((v) => now - v.time >= 28 * DAY && now - v.time < 56 * DAY).length;
  const reels = (s.reels || []).filter((r) => r.author === s.me);
  const followersList = s.follows.filter(([, b]) => b === s.me).map(([a]) => s.users[a]).filter(Boolean);
  const friendsList = s.friends.filter(([a, b]) => a === s.me || b === s.me).map(([a, b]) => s.users[a === s.me ? b : a]).filter(Boolean);
  const Delta = ({ a, b }) => { if (!b && !a) return <small className="muted">—</small>; if (!b) return <small style={{ color: '#16A34A' }}>new</small>; const d = Math.round(((a - b) / b) * 100); return <small style={{ color: d >= 0 ? '#16A34A' : '#DC2626' }}>{d >= 0 ? '▲' : '▼'} {Math.abs(d)}%</small>; };
  const Box = ({ n, t, a, b }) => <div className="studio-box"><b>{n}</b><span>{t}</span>{a !== undefined && <Delta a={a} b={b} />}</div>;
  const ranked = [...mine].sort((a, b) => rx(b) + 2 * cm(b) - (rx(a) + 2 * cm(a)));
  const tabs = [['overview', 'Overview'], ['content', 'Content'], ['audience', 'Audience'], ['tools', 'Tools']];
  return (
    <div className="stack">
      <Head title="Professional dashboard" />
      <section className="card pad pd-head">
        <Avatar user={u} size={56} />
        <div className="grow"><b>{u?.name}</b><small className="muted" style={{ display: 'block' }}>{cat || 'Professional mode'} · @{u?.username}</small></div>
        <a className="btn ghost sm" href={'#/profile/' + u?.id}>View profile</a>
      </section>
      <div className="tabs card" role="tablist">{tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>
      {tab === 'overview' && (<>
        <section className="card pad"><b>Last 28 days</b><small className="muted" style={{ display: 'block' }}>Compared with the 28 days before. Numbers come from real activity on FYNZA.</small>
          <div className="studio-grid">
            <Box n={vCur} t="Profile visits" a={vCur} b={vPrev} />
            <Box n={sum(cur, rx)} t="Reactions" a={sum(cur, rx)} b={sum(prev, rx)} />
            <Box n={sum(cur, cm)} t="Comments" a={sum(cur, cm)} b={sum(prev, cm)} />
            <Box n={cur.length} t="Posts shared" a={cur.length} b={prev.length} />
            <Box n={followersList.length} t="Followers" />
            <Box n={friendsList.length} t="Friends" />
          </div>
          <p className="muted">Post views (reach) are not counted yet. We will add them once enough people use FYNZA.</p>
        </section>
        <section className="card pad"><b>Your top post</b>
          {ranked[0] ? <><p className="post-text">{ranked[0].text || 'Photo or video post'}</p><p className="muted">{rx(ranked[0])} reactions · {cm(ranked[0])} comments · {new Date(ranked[0].time).toLocaleDateString()}</p><a className="btn ghost sm" href={'#/post/' + ranked[0].id}>Open post</a></> : <p className="muted">Share your first post and its numbers show up here.</p>}
        </section>
      </>)}
      {tab === 'content' && (
        <section className="card pad"><b>Your content</b><small className="muted" style={{ display: 'block' }}>{mine.length} posts · {reels.length} reels. Best performing first.</small>
          {!ranked.length && <p className="muted">No posts yet.</p>}
          {ranked.slice(0, 30).map((p) => <a key={p.id} className="person" href={'#/post/' + p.id}><div className="grow"><span>{(p.text || 'Photo or video post').slice(0, 90)}</span><small className="muted">{new Date(p.time).toLocaleDateString()} · {rx(p)} reactions · {cm(p)} comments</small></div></a>)}
        </section>
      )}
      {tab === 'audience' && (
        <section className="card pad"><b>Followers ({followersList.length})</b>
          {!followersList.length && <p className="muted">No followers yet. Share posts and reels to grow your audience.</p>}
          {followersList.slice(0, 50).map((f) => <a key={f.id} className="person" href={'#/profile/' + f.id}><Avatar user={f} size={42} /><div className="grow"><b className="name">{f.name}</b><small className="muted" style={{ display: 'block' }}>@{f.username}</small></div></a>)}
        </section>
      )}
      {tab === 'tools' && (
        <section className="card pad pd-tools">
          <a className="pd-tool" href="#/feed"><b>Create post</b><small className="muted">Write on your home feed</small></a>
          <a className="pd-tool" href="#/events"><b>Events</b><small className="muted">Plan and share events</small></a>
          <a className="pd-tool" href="#/visitors"><b>Profile visitors</b><small className="muted">Who looked at your profile</small></a>
          <a className="pd-tool" href="#/settings"><b>Settings</b><small className="muted">Privacy and audience</small></a>
          <div className="pd-tool off"><b>Monetization</b><small className="muted">Coming soon</small></div>
          <div className="pd-tool off"><b>Ads</b><small className="muted">Coming soon</small></div>
        </section>
      )}
    </div>
  );
}
