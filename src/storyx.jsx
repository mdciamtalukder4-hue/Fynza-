import { useEffect, useState } from 'react';
import { useStore, me, areFriends, isBlocked, sameWorld, timeAgo } from './store.js';
import * as cloud from './cloud.js';
import { Avatar, Empty, toast } from './ui.jsx';
import { Head } from './more.jsx';

const DAY = 24 * 3600 * 1000;

// Close friends: only people on this list can see stories shared as "Close friends only".
export function CloseFriends() {
  const s = useStore();
  const user = me(s);
  const [ids, setIds] = useState(null);
  const [busy, setBusy] = useState('');
  useEffect(() => { if (user?.cloud) cloud.closeFriendsOf(user.id).then((r) => setIds(r.map((x) => x.friend_id))).catch((e) => { setIds([]); toast('Could not load the list: ' + e.message); }); }, []); // eslint-disable-line
  if (!user) return null;
  if (!user.cloud) return <div className="stack"><Head title="Close friends" /><div className="local-note">ℹ️ Close friends needs an online account. Log in with an online account to use it.</div></div>;
  const friends = s.friends.filter(([a, b]) => a === user.id || b === user.id).map(([a, b]) => s.users[a === user.id ? b : a]).filter((u) => u && sameWorld(s, u) && !isBlocked(s, user.id, u.id) && areFriends(s, user.id, u.id));
  const on = (id) => (ids || []).includes(id);
  const toggle = async (u) => {
    setBusy(u.id);
    try {
      if (on(u.id)) { await cloud.removeCloseFriend(user.id, u.id); setIds(ids.filter((x) => x !== u.id)); }
      else { await cloud.addCloseFriend(user.id, u.id); setIds([...(ids || []), u.id]); }
    } catch (e) { toast('Could not update: ' + e.message); }
    setBusy('');
  };
  return (
    <div className="stack">
      <Head title="Close friends" />
      <p className="muted">Pick friends who can see your “Close friends only” stories. They are not told that they were added.</p>
      {ids === null ? <p className="muted">Loading…</p> : friends.length === 0 ? <Empty title="No friends yet" text="Add friends first, then choose your close friends here." />
        : <div className="card">{friends.map((u) => (
          <div key={u.id} className="menu-item row gap">
            <Avatar user={u} size={40} /><b className="grow">{u.name}</b>
            <button className={'btn sm ' + (on(u.id) ? 'primary' : 'ghost')} disabled={busy === u.id} aria-pressed={on(u.id)} onClick={() => toggle(u)}>{on(u.id) ? '★ Added' : 'Add'}</button>
          </div>))}</div>}
      <p className="muted">{(ids || []).length} close friend{(ids || []).length === 1 ? '' : 's'}</p>
    </div>
  );
}

// Story archive: your own stories older than 24 hours (only you can see them).
export function StoryArchive() {
  const s = useStore();
  const user = me(s);
  const [gone, setGone] = useState([]);
  if (!user) return null;
  const old = s.stories.filter((x) => x.author === user.id && Date.now() - x.time >= DAY && !gone.includes(x.id)).sort((a, b) => b.time - a.time);
  const del = async (st) => {
    try { if (st.cloud) await cloud.deleteStoryOnline(st); setGone([...gone, st.id]); toast('Deleted from archive.'); } catch (e) { toast('Could not delete: ' + e.message); }
  };
  return (
    <div className="stack">
      <Head title="Story archive" />
      <p className="muted">Stories disappear for others after 24 hours. Your old stories stay here, visible only to you.</p>
      {old.length === 0 ? <Empty title="Nothing archived yet" text="Stories you post will appear here after 24 hours." /> : (
        <div className="arch-grid">{old.map((st) => (
          <div key={st.id} className="arch-item" style={{ background: st.img ? `#000 center/cover url(${st.img})` : st.video ? '#000' : st.bg }}>
            {st.video && <video className="arch-vid" src={st.video} muted playsInline preload="metadata" controls />}
            {st.text && <p>{st.text}</p>}
            <small>{timeAgo(st.time)}{st.audience === 'close' ? ' · ★' : ''}</small>
            <button className="btn ghost sm" onClick={() => del(st)}>Delete</button>
          </div>))}</div>)}
    </div>
  );
}
