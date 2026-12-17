import { openExternal } from './linksafe.js';
import { useEffect, useRef, useState } from 'react';
import { IoArrowBack, IoEllipsisHorizontal, IoPersonAdd, IoChatbubbleEllipses, IoCamera, IoEye, IoCheckmark, IoLockClosed, IoAdd, IoPlay, IoBriefcase, IoPeople, IoLink } from 'react-icons/io5';
import {
  useStore, me, updateProfile, recordVisit, areFriends, requestBetween, sendRequest, acceptRequest, declineRequest, unfriend, toggleFollow,
  isBlocked, blockUser, unblockUser, report, openChat, compressImage, mySettings, visitsOfMe, fullTime, fetchUserOnline, loadProfileExtras, openChatOnline, liveStories, getState,
  isMuted, toggleMute, isRestricted, toggleRestrict, isSnoozed, snoozeUser,
} from './store.js';
import { askReport, COUNTRIES, countryName } from './monet.jsx';
import { ViewAsSheet, detailsAs } from './flows.jsx';
import { Avatar, Sheet, toast, go, back, Empty, LocalNote, Badge, Video } from './ui.jsx';
import { PostCard, canSee, StoryView, allSeen } from './feed.jsx';
import * as api from './profileApi.js';
import { AboutExtra } from './aboutx.jsx';
import { rest } from './supabase.js';

function EditProfile({ user, onClose, onMore }) {
  const [name, setName] = useState(user.name);
  const [bio, setBio] = useState(user.bio || '');
  const [avatar, setAvatar] = useState(user.avatar || '');
  const [cover, setCover] = useState(user.cover || '');
  const a = useRef(); const c = useRef();
  const save = async () => {
    if (name.trim().length < 2) return toast('Name must be at least 2 characters.');
    const err = await updateProfile({ name: name.trim(), bio: bio.trim(), avatar, cover });
    if (err) toast('Could not save online: ' + err);
    else toast(user.cloud ? 'Profile saved online.' : 'Profile saved.');
    onClose();
  };
  return (
    <Sheet title="Edit profile" onClose={onClose}>
      <div className="edit-cover" style={cover ? { background: `center/cover url(${cover})` } : undefined}>
        <button className="btn ghost sm" onClick={() => c.current.click()}><IoCamera /> Cover photo</button>
        <input ref={c} hidden type="file" accept="image/*" onChange={async (e) => { const f = e.target.files[0]; if (f) setCover(await compressImage(f, 1200)); }} />
      </div>
      <div className="row gap"><Avatar user={{ ...user, avatar }} size={64} />
        <button className="btn ghost sm" onClick={() => a.current.click()}><IoCamera /> Profile photo</button>
        <input ref={a} hidden type="file" accept="image/*" onChange={async (e) => { const f = e.target.files[0]; if (f) setAvatar(await compressImage(f, 400)); }} />
        {avatar && <button className="btn ghost sm" onClick={() => setAvatar('')}>Remove</button>}
      </div>
      <label htmlFor="en">Name</label><input id="en" className="input" value={name} onChange={(e) => setName(e.target.value)} />
      <label htmlFor="eb">Bio</label><textarea id="eb" className="input" rows={3} maxLength={160} value={bio} onChange={(e) => setBio(e.target.value)} />
      <button className="btn primary big" onClick={save}>Save</button>
      {onMore && <button className="btn ghost big" onClick={onMore}>Edit more details (work, education, places, links…)</button>}
    </Sheet>
  );
}


const LocalOnly = ({ what }) => <div className="local-note">{what} is available with an online account only.</div>;

// ---------- details (About) ----------
const fmtBirthday = (d, noYear) => { try { return new Date(d + 'T00:00:00').toLocaleDateString([], noYear ? { day: 'numeric', month: 'long' } : { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return d; } };
function DetailsCard({ d, own, onEdit }) {
  const rows = d ? [['Works at', d.work], ['Studied at', d.education], ['Lives in', d.current_city], ['From', d.hometown], ['Country', d.country && countryName(d.country)], ['Relationship', d.relationship], ['Website', d.website], ['Birthday', d.birthday && fmtBirthday(d.birthday, d.hide_year || (own && (d.field_vis?.birth_year || 'me') === 'hidden'))]].filter((r) => r[1]) : [];
  if (!rows.length && !own) return null;
  return (
    <div className="card pad pv2-about">
      <div className="row between"><b>About</b>{own && <button className="btn ghost sm" onClick={onEdit}>Edit details</button>}</div>
      {rows.length ? rows.map(([k, v]) => (
        <p key={k} className="pv2-row"><span className="muted">{k}</span>{k === 'Website' && /^https?:\/\//i.test(v) ? <a href={v} target="_blank" rel="noopener noreferrer nofollow" onClick={(e) => { e.preventDefault(); openExternal(v); }}>{v.replace(/^https?:\/\//i, '')}</a> : <b>{v}</b>}</p>
      )) : <p className="muted">Add your work, education, city and more.</p>}
    </div>
  );
}
function VisSelect({ id, value, onChange }) {
  return <select id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)}>{api.VIS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>;
}
const FIELDS = [['work', 'Work', 'Where do you work?'], ['education', 'Education', 'School or university'], ['current_city', 'Current city', ''], ['hometown', 'Hometown', ''], ['country', 'Country', ''], ['relationship', 'Relationship', ''], ['website', 'Website', 'https://example.com'], ['birthday', 'Birthday (day and month)', '']];
function EditDetails({ meId, d, onSaved, onClose }) {
  const [f, setF] = useState({ work: '', education: '', current_city: '', hometown: '', country: '', relationship: '', website: '', details_visibility: 'public', friends_visibility: 'public', ...(d || {}), birthday: d?.birthday || '' });
  const [fv, setFv] = useState({ birthday: 'public', birth_year: 'me', ...(d?.field_vis || {}) });
  const [busy, setBusy] = useState(false);
  useEffect(() => { // first time: bring in the birthday given at sign-up
    if (f.birthday) return; rest('profile_private?select=birthday').then((r) => r?.[0]?.birthday && setF((x) => ({ ...x, birthday: x.birthday || r[0].birthday }))).catch(() => {});
  }, []); // eslint-disable-line
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const vis = (k) => <select aria-label={k + ' visibility'} className="input fv" value={fv[k] || 'public'} onChange={(e) => setFv({ ...fv, [k]: e.target.value })}>{api.VIS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>;
  const save = async () => {
    const w = api.cleanWebsite(f.website);
    if (w === null) return toast('Website must be a valid http or https address.');
    setBusy(true);
    try { const row = await api.saveDetails(meId, { ...f, website: w, field_vis: fv }); toast('Details saved.'); onSaved(row); onClose(); }
    catch (e) { toast('Could not save: ' + e.message); setBusy(false); }
  };
  return (
    <Sheet title="Edit details" onClose={onClose}>
      <p className="muted small">Choose who sees each detail: Public, Friends or Only me.</p>
      {FIELDS.map(([k, label, ph]) => (
        <div key={k} className="fld">
          <label htmlFor={'d_' + k}>{label}</label>
          <div className="fld-row">
            {k === 'relationship' ? <select id="d_relationship" className="input" value={f.relationship} onChange={set('relationship')}>{api.REL.map((r) => <option key={r} value={r}>{r || 'Not set'}</option>)}</select>
              : k === 'country' ? <select id="d_country" className="input" value={f.country} onChange={set('country')}><option value="">Not set</option>{COUNTRIES.map((c) => <option key={c} value={c}>{countryName(c)}</option>)}</select>
              : k === 'birthday' ? <input id="d_birthday" type="date" className="input" value={f.birthday} onChange={set('birthday')} />
              : <input id={'d_' + k} className="input" maxLength={k === 'website' ? 120 : 80} placeholder={ph} inputMode={k === 'website' ? 'url' : undefined} value={f[k]} onChange={set(k)} />}
            {vis(k)}
          </div>
        </div>
      ))}
      <div className="fld"><label>Birth year</label><div className="fld-row"><span className="muted small grow">Show the year of your birthday to:</span>{vis('birth_year')}</div></div>
      <label htmlFor="dv">Overall: who can open my About section</label><VisSelect id="dv" value={f.details_visibility} onChange={(v) => setF({ ...f, details_visibility: v })} />
      <label htmlFor="df">Who can see my friends list</label><VisSelect id="df" value={f.friends_visibility} onChange={(v) => setF({ ...f, friends_visibility: v })} />
      <button className="btn primary big" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button>
    </Sheet>
  );
}
function ViewSettings({ meId, d, onSaved, onClose }) {
  const [dv, setDv] = useState(d?.details_visibility || 'public');
  const [fv, setFv] = useState(d?.friends_visibility || 'public');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      const base = { work: '', education: '', current_city: '', hometown: '', relationship: '', website: '', birthday: '', ...(d || {}) };
      const row = await api.saveDetails(meId, { ...base, details_visibility: dv, friends_visibility: fv });
      toast('Profile view settings saved.'); onSaved(row); onClose();
    } catch (e) { toast('Could not save: ' + e.message); setBusy(false); }
  };
  return (
    <Sheet title="Profile view settings" onClose={onClose}>
      <label htmlFor="pv1">Who can see my friends list</label><VisSelect id="pv1" value={fv} onChange={setFv} />
      <label htmlFor="pv2">Who can see my details</label><VisSelect id="pv2" value={dv} onChange={setDv} />
      <p className="muted small">Visit tracking (who can see that you viewed profiles) is in <a href="#/settings" onClick={onClose}>Settings</a>.</p>
      <button className="btn primary big" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button>
    </Sheet>
  );
}

// ---------- professional mode ----------
function ProSheet({ meId, flags, onChange, onClose }) {
  const [cat, setCat] = useState(flags.cat || 'Creator');
  const [busy, setBusy] = useState(false);
  const apply = async (on) => {
    setBusy(true);
    try { await api.setPro(meId, on, cat); onChange({ ...flags, pro: on, cat: on ? cat : '' }); toast(on ? 'Professional mode is on.' : 'Professional mode is off.'); onClose(); }
    catch (e) { toast('Could not save: ' + e.message); setBusy(false); }
  };
  return (
    <Sheet title="Professional mode" onClose={onClose}>
      <p className="muted">Show a category on your profile and get quick access to Creator tools and Insights.</p>
      <label htmlFor="pc">Category</label>
      <select id="pc" className="input" value={cat} onChange={(e) => setCat(e.target.value)}>{api.PRO_CATS.map((c) => <option key={c}>{c}</option>)}</select>
      <button className="btn primary big" disabled={busy} onClick={() => apply(true)}>{flags.pro ? 'Save category' : 'Turn on Professional mode'}</button>
      {flags.pro && <button className="btn ghost big" disabled={busy} onClick={() => apply(false)}>Turn off Professional mode</button>}
    </Sheet>
  );
}

// ---------- highlights ----------
// Save one of my ACTIVE stories to a new or existing highlight. Used by the profile and by the feed's story viewer.
export function HighlightPicker({ story, onClose }) {
  const [list, setList] = useState(null);
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const online = !!me(getState())?.cloud;
  useEffect(() => { if (!online) return; let on = true; api.loadHighlights(getState().me).then((x) => on && setList(x)).catch(() => on && setList([])); return () => { on = false; }; }, [online]);
  const add = async (hid, t) => {
    if (!hid && t.trim().length < 1) return toast('Enter a title for the new highlight.');
    setBusy(true);
    try { await api.addToHighlight(story.id, hid, t); toast('Saved to highlight.'); window.dispatchEvent(new Event('fynza-highlights')); onClose(); }
    catch (e) { toast(/story not found/.test(e.message) ? 'Only your own active stories can be saved.' : 'Could not save: ' + e.message); setBusy(false); }
  };
  return (
    <Sheet title="Save to highlight" onClose={onClose}>
      {!online ? <LocalOnly what="Story highlights" /> : list === null ? <p className="muted">Loading…</p> : (
        <>
          {list.length > 0 && <><b>Add to existing</b>{list.map((h) => <button key={h.id} disabled={busy} className="menu-item" onClick={() => add(h.id, '')}><span className="pv2-mini" style={h.cover ? { backgroundImage: `url(${h.cover})` } : undefined} />{h.title}<small className="muted"> · {h.items.length}</small></button>)}</>}
          <b>New highlight</b>
          <input className="input" aria-label="Highlight title" maxLength={30} placeholder="Highlight title" value={title} onChange={(e) => setTitle(e.target.value)} />
          <button className="btn primary big" disabled={busy} onClick={() => add(null, title)}>Create and save</button>
        </>
      )}
    </Sheet>
  );
}

function HighlightCreate({ onClose }) {
  const s = useStore();
  const mine = liveStories(s).filter((x) => x.author === s.me && x.cloud);
  const [pick, setPick] = useState(null);
  if (pick) return <HighlightPicker story={pick} onClose={onClose} />;
  return (
    <Sheet title="New highlight" onClose={onClose}>
      {mine.length ? <><p className="muted">Pick one of your active stories (last 24 hours) to save.</p>
        <div className="pv2-pick">{mine.map((x) => <button key={x.id} aria-label="Select story" className="pv2-tile" style={x.img ? { backgroundImage: `url(${x.img})` } : { background: x.bg || '#1F4FE0' }} onClick={() => setPick(x)}>{x.video ? <span>▶ Video</span> : !x.img && <span>{x.text}</span>}</button>)}</div></>
        : <><b>No active stories</b><p className="muted">Post a story first, then come back to save it as a highlight. You can also use "Save to highlight" while viewing your story.</p></>}
    </Sheet>
  );
}

function HighlightViewer({ h, own, onClose, onChanged }) {
  const [i, setI] = useState(0);
  const [ren, setRen] = useState(false);
  const [title, setTitle] = useState(h.title);
  const items = h.items;
  const it = items[Math.min(i, items.length - 1)];
  const paused = ren;
  useEffect(() => {
    if (!items.length || paused) return undefined;
    const t = setTimeout(() => { if (i + 1 < items.length) setI(i + 1); else onClose(); }, 5000);
    return () => clearTimeout(t);
  }, [i, items.length, paused]); // eslint-disable-line
  useEffect(() => { const k = (e) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  const tap = (e) => { const r = e.currentTarget.getBoundingClientRect(); if (e.clientX - r.left < r.width / 3) setI(Math.max(0, i - 1)); else if (i + 1 < items.length) setI(i + 1); else onClose(); };
  const rename = async () => { if (!title.trim()) return toast('Title cannot be empty.'); try { await api.renameHighlight(h.id, title); toast('Renamed.'); setRen(false); onChanged(); } catch (e) { toast('Could not rename: ' + e.message); } };
  const del = async () => { if (!window.confirm('Delete this highlight?')) return; try { await api.deleteHighlight(h.id); toast('Highlight deleted.'); onClose(); onChanged(); } catch (e) { toast('Could not delete: ' + e.message); } };
  const delItem = async () => { try { await api.deleteHighlightItem(it.id); toast('Removed from highlight.'); if (items.length <= 1) { await api.deleteHighlight(h.id); onClose(); } else setI(Math.max(0, i - 1)); onChanged(); } catch (e) { toast('Could not remove: ' + e.message); } };
  return (
    <div className="hl-view" role="dialog" aria-label={h.title}>
      <div className="hl-bars">{items.map((x, k) => <span key={x.id}><i className={k < i ? 'done' : k === i ? 'run' : ''} /></span>)}</div>
      <div className="hl-top"><b>{h.title}</b><span className="grow" />
        {own && <><button className="hl-btn" onClick={() => setRen(true)}>Rename</button><button className="hl-btn" onClick={delItem}>Remove story</button><button className="hl-btn" onClick={del}>Delete</button></>}
        <button className="hl-btn" aria-label="Close" onClick={onClose}>✕</button></div>
      {it && <div key={it.id} className="hl-body" onClick={tap} style={it.img || it.video ? undefined : { background: it.bg || 'linear-gradient(135deg,#1F4FE0,#0B1F6B)' }}>
        {it.video ? <video src={it.video} className="hl-vid" playsInline autoPlay controls /> : it.img ? <img src={it.img} alt="" /> : <p className="story-text">{it.text}</p>}
        {(it.img || it.video) && it.text && <p className="hl-cap">{it.text}</p>}
      </div>}
      {ren && <Sheet title="Rename highlight" onClose={() => setRen(false)}><input className="input" aria-label="Title" maxLength={30} value={title} onChange={(e) => setTitle(e.target.value)} /><button className="btn primary big" onClick={rename}>Save</button></Sheet>}
    </div>
  );
}

function Highlights({ userId, own }) {
  const [list, setList] = useState(null);
  const [view, setView] = useState(null);
  const [create, setCreate] = useState(false);
  const reload = () => api.loadHighlights(userId).then(setList).catch(() => setList([]));
  useEffect(() => { setList(null); reload(); const h = () => reload(); window.addEventListener('fynza-highlights', h); return () => window.removeEventListener('fynza-highlights', h); }, [userId]); // eslint-disable-line
  if (!list || (!list.length && !own)) return null;
  const cur = view && list.find((x) => x.id === view);
  return (
    <div className="card pad pv2-hl">
      <div className="hl-row">
        {own && <button className="hl-item" onClick={() => setCreate(true)} aria-label="New highlight"><span className="hl-circ add"><IoAdd size={28} /></span><small>New</small></button>}
        {list.map((h) => <button key={h.id} className="hl-item" onClick={() => h.items.length ? setView(h.id) : toast('This highlight is empty.')}>
          <span className="hl-circ" style={h.cover ? { backgroundImage: `url(${h.cover})` } : { background: h.items[0]?.bg || '#1F4FE0' }}>{!h.cover && <IoPlay color="#fff" />}</span><small>{h.title}</small></button>)}
      </div>
      {cur && <HighlightViewer h={cur} own={own} onClose={() => setView(null)} onChanged={reload} />}
      {create && <HighlightCreate onClose={() => { setCreate(false); reload(); }} />}
    </div>
  );
}

const copyText = async (t) => {
  try { await navigator.clipboard.writeText(t); return true; } catch (e) { /* fallback */ }
  try { const a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); const ok = document.execCommand('copy'); a.remove(); return ok; } catch (e) { return false; }
};

function FriendsTab({ id, own, u, s, friends }) {
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState(false);
  const online = !!u.cloud;
  useEffect(() => {
    if (!online) return undefined;
    let on = true; setRows(null); setErr(false);
    api.loadFriends(id).then((r) => on && setRows(Array.isArray(r) ? r : [])).catch(() => on && setErr(true));
    return () => { on = false; };
  }, [id, online]);
  let list = friends;
  if (online) {
    if (err) return <Empty title="Friends list is private" text="This person has limited who can see their friends." />;
    if (rows === null) return <p className="muted pad">Loading…</p>;
    list = rows.map((r) => { const fid = r.id || r.user_id || r.friend_id; const k = s.users[fid]; return { id: fid, name: r.name || k?.name || 'User', username: r.username || k?.username, avatar: r.avatar_url || r.avatar || k?.avatar, cloud: true }; }).filter((x) => x.id);
  }
  if (!list.length) return <Empty title={own ? 'No friends yet' : 'Nothing to show'} text={online && !own ? 'No friends to show, or the list is private.' : undefined} />;
  return <div className="card pad">{list.map((f) => <a key={f.id} className="person" href={'#/profile/' + f.id}><Avatar user={f} size={44} /><b>{f.name}</b></a>)}</div>;
}

export function Profile({ id }) {
  const s = useStore();
  const user = me(s);
  const u = s.users[id];
  const [asName, setAsName] = useState('');
  const [asMode, setAsMode] = useState(null); // 'public' | 'friend': preview of my profile as others see it
  const own = id === user.id && !asMode;
  const online = !!user.cloud && !!u?.cloud;
  const pst = liveStories(s).filter((x) => x.author === id && !!x.cloud === !!user.cloud).sort((p, q) => p.time - q.time);
  const [tab, setTab] = useState('posts');
  const [fl, setFl] = useState(null);
  const [edit, setEdit] = useState(false);
  const [menu, setMenu] = useState(false);
  const [sv, setSv] = useState(false);
  const [editD, setEditD] = useState(false);
  const [viewSet, setViewSet] = useState(false);
  const [viewAs, setViewAs] = useState(false);
  const [pro, setPro] = useState(false);
  const [flags, setFlags] = useState({ locked: false, pro: false, cat: '' });
  const [flagsOk, setFlagsOk] = useState(false);
  const [details, setDetails] = useState(null);

  useEffect(() => { if (!u) fetchUserOnline(id); else if (u.cloud) loadProfileExtras(id); }, [id, !!u]); // eslint-disable-line
  useEffect(() => { if (u && !own) recordVisit(id); }, [id, !!u]); // eslint-disable-line
  useEffect(() => {
    setFlagsOk(false); setFlags({ locked: false, pro: false, cat: '' }); setDetails(null);
    if (!online) { setFlagsOk(true); return undefined; }
    let on = true;
    api.loadFlags(id).then((f) => { if (on) { setFlags(f); setFlagsOk(true); } }).catch(() => on && setFlagsOk(true));
    api.loadDetails(id).then((d) => on && setDetails(d)).catch(() => {});
    return () => { on = false; };
  }, [id, online]);

  if (!u) return <Empty title="Profile not found" text="This user does not exist."><a className="btn primary sm" href="#/feed">Home</a></Empty>;
  if (!own && isBlocked(s, user.id, id)) {
    const iBlocked = s.blocks.some(([a, b]) => a === user.id && b === id);
    return <Empty title="This profile is not available">{iBlocked && <button className="btn primary sm" onClick={() => { unblockUser(id); toast('Unblocked.'); }}>Unblock {u.name}</button>}</Empty>;
  }

  const friend = asMode ? asMode === 'friend' : areFriends(s, user.id, id);
  const req = requestBetween(s, user.id, id);
  const following = s.follows.some(([a, b]) => a === user.id && b === id);
  const locked = !own && !friend && online && flags.locked;
  const hidden = !own && mySettings(s, id).profilePublic === false && !friend;
  const posts = s.posts.filter((p) => p.author === id && !p.groupId && (asMode ? (!!p.cloud === !!user.cloud && (p.aud === 'public' || (asMode === 'friend' && p.aud === 'friends'))) : canSee(s, p)));
  const friends = s.friends.filter(([a, b]) => a === id || b === id).map(([a, b]) => s.users[a === id ? b : a]).filter(Boolean);
  const followersL = s.follows.filter(([, b]) => b === id).map(([a]) => s.users[a]).filter(Boolean);
  const followingL = s.follows.filter(([a]) => a === id).map(([, b]) => s.users[b]).filter(Boolean);
  const followers = s.follows.filter(([, b]) => b === id).length;
  const followingN = s.follows.filter(([a]) => a === id).length;
  const photos = posts.filter((p) => p.img);
  const reels = s.reels.filter((r) => r.author === id && !!r.cloud === !!user.cloud);
  const visits = own ? visitsOfMe(s).length : 0;
  const proView = online && flagsOk && flags.pro && !locked;
  const tabs = proView ? ['all', 'photos', 'reels', 'mentions'] : ['posts', 'about', 'friends', 'photos', 'reels'];
  const cur = proView && !['photos', 'reels', 'mentions'].includes(tab) ? 'all' : (!proView && tab === 'all' ? 'posts' : tab);
  const toggleLock = async () => {
    const next = !flags.locked;
    try { await api.setLock(next); setFlags({ ...flags, locked: next }); toast(next ? 'Profile locked.' : 'Profile unlocked.'); }
    catch (e) { toast('Could not change lock: ' + e.message); }
  };

  const shownDetails = asMode ? detailsAs(details, asMode) : details;
  const proActions = proView && !own && !asMode && !locked ? (
    <>
      <button className={'btn ' + (following ? 'ghost' : 'primary')} onClick={() => toggleFollow(id)}>{following ? 'Following' : 'Follow'}</button>
      <button className="btn ghost" onClick={async () => { const r = await openChatOnline(id); if (r.error) toast(r.error); else go('#/chat/' + r.id); }}><IoChatbubbleEllipses /> Message</button>
    </>
  ) : null;
  const actionsBase = asMode ? (
    <>
      <button className="btn primary" disabled>{asMode === 'friend' ? 'Friends' : 'Add Friend'}</button>
      <button className="btn ghost" disabled>Message</button>
      <button className="btn ghost" disabled>Follow</button>
    </>
  ) : own ? (
    <>
      <button className="btn primary" onClick={() => setEdit(true)}>Edit profile</button>
      <a className="btn ghost" href="#/visitors"><IoEye /> Who viewed my profile{visits > 0 && <i className="count">{visits}</i>}</a>
    </>
  ) : (
    <>
      {friend ? <button className="btn ghost" onClick={() => { unfriend(id); toast('Removed from your friends list.'); }}><IoCheckmark /> Friends</button>
        : req && req.to === user.id ? <><button className="btn primary" onClick={() => acceptRequest(id)}>Confirm</button><button className="btn ghost" onClick={() => declineRequest(id)}>Delete</button></>
        : req ? <button className="btn ghost" onClick={() => { declineRequest(id); toast('Request cancelled.'); }}>Requested · Cancel</button>
        : (u.pro || flags.pro) ? null : <button className="btn primary" onClick={() => { sendRequest(id); toast('Friend request sent.'); }}><IoPersonAdd /> Add Friend</button>}
      {!locked && (u.cloud ? <button className="btn ghost" onClick={async () => { const r = await openChatOnline(id); if (r.error) toast(r.error); else go('#/chat/' + r.id); }}><IoChatbubbleEllipses /> Message</button> : <button className="btn ghost" onClick={() => { if (mySettings(s, id).whoCanMessage === 'friends' && !friend) return toast('This user only accepts messages from friends.'); go('#/chat/' + openChat(id)); }}><IoChatbubbleEllipses /> Message</button>)}
      {!locked && <button className="btn ghost" onClick={() => toggleFollow(id)}>{following ? 'Following' : 'Follow'}</button>}
    </>
  );
  const actions = proActions || actionsBase;

  return (
    <div className="stack">
      {asMode && <div className="viewas-bar"><span>Viewing your profile as <b>{asName || (asMode === 'friend' ? 'a friend' : 'the public')}</b></span><button className="btn sm" onClick={() => setAsMode(null)}>Exit</button></div>}
      <div className={'profile-head card' + (proView ? ' pro' : '')}>
        <div className="cover" style={u.cover ? { background: `center/cover url(${u.cover})` } : undefined}>
          <button className="icon-btn dark" aria-label="Back" onClick={() => back()}><IoArrowBack size={22} /></button>
          <button className="icon-btn dark right" aria-label="More" style={asMode ? { display: 'none' } : undefined} onClick={() => setMenu(true)}><IoEllipsisHorizontal size={22} /></button>
        </div>
        <div className="p-info">
          <div className="p-avatar">{pst.length ? <button className="p-story" aria-label="View story" onClick={() => setSv(true)}><Avatar user={u} size={104} ring seen={allSeen(pst)} /></button> : <Avatar user={u} size={112} />}</div>
          {sv && <StoryView list={pst} start={0} onClose={() => setSv(false)} />}
          <h1>{u.name}<Badge on={u.verified} size={22} />{online && flags.locked && <span className="pv2-lock"><IoLockClosed size={12} /> Locked</span>}</h1>
          <p className="muted">@{u.username}</p>
          {online && flags.pro && flags.cat && !locked && <p className="pv2-cat"><IoBriefcase size={13} /> {flags.cat}</p>}
          {!locked && u.bio && <p className="bio">{u.bio}</p>}
          {online && !locked && shownDetails && (shownDetails.work || shownDetails.current_city) && <p className="pv2-line muted">{[shownDetails.work && '💼 ' + shownDetails.work, shownDetails.current_city && '📍 ' + shownDetails.current_city].filter(Boolean).join('  ·  ')}</p>}
          <div className="p-actions">{actions}</div>
          {proView && <p className="pro-stats"><button className="link-btn" onClick={() => setFl('followers')}><b>{followers}</b> followers</button> · <button className="link-btn" onClick={() => setFl('following')}><b>{followingN}</b> following</button> · <b>{posts.length}</b> posts</p>}
          {!locked && !proView && <div className="p-stats"><span><b>{posts.length}</b> Posts</span>{(own || !u.cloud) && <span><b>{friends.length}</b> Friends</span>}<button className="link-btn" onClick={() => setFl('followers')}><b>{followers}</b> Followers</button><button className="link-btn" onClick={() => setFl('following')}><b>{followingN}</b> Following</button></div>}
        </div>
        {!locked && <div className="tabs" role="tablist">
          {tabs.map((t) => <button key={t} role="tab" aria-selected={cur === t} className={cur === t ? 'on' : ''} onClick={() => setTab(t)}>{t[0].toUpperCase() + t.slice(1)}</button>)}
        </div>}
      </div>

      {locked ? <div className="card pad pv2-locked"><IoLockClosed size={28} /><b>This profile is locked</b><p className="muted">Only friends can see what {u.name} shares. Send a friend request to connect.</p></div>
        : hidden ? <Empty title="This profile is private" text="Only friends can see it." /> : (
          <>
            {online && flagsOk && <Highlights userId={id} own={own} />}
            {cur === 'all' && (
              <>
                <div className="card pad pro-box"><b>Details</b>
                  {flags.cat && <p className="pro-row"><IoBriefcase size={18} /> {flags.cat}</p>}
                  <p className="pro-row"><IoPeople size={18} /> {followers} followers · {friends.length || 0} friends</p>
                  {shownDetails?.current_city && <p className="pro-row">📍 {shownDetails.current_city}</p>}
                  {shownDetails?.work && <p className="pro-row">💼 {shownDetails.work}</p>}
                </div>
                {shownDetails?.website && <div className="card pad pro-box"><b>Links</b><p className="pro-row"><IoLink size={18} /> <a href={/^https?:/.test(shownDetails.website) ? shownDetails.website : 'https://' + shownDetails.website} target="_blank" rel="noreferrer" onClick={(e) => { e.preventDefault(); openExternal(shownDetails.website); }}>{shownDetails.website}</a></p></div>}
                <div className="card pad pro-box"><b>Contact info</b><p className="pro-row"><IoChatbubbleEllipses size={18} /> FYNZA · @{u.username}</p></div>
                {own && !asMode && online && <div className="card pad pro-box"><b>Your details</b><p className="muted">Edit what people see about you: work, education, places, links, family and life events.</p><button className="btn ghost" onClick={() => setEditD(true)}>Edit basic details</button></div>}
                {online && <AboutExtra id={id} meId={user.id} own={own} online={online} asMode={asMode} />}
                {posts.length ? posts.map((pp) => <PostCard key={pp.id} post={pp} />) : <Empty title="No posts" />}
              </>
            )}
            {cur === 'posts' && (posts.length ? posts.map((p) => <PostCard key={p.id} post={p} />) : <Empty title="No posts" />)}
            {cur === 'about' && (
              <>
                <div className="card pad"><p><b>Name:</b> {u.name}</p><p><b>Username:</b> @{u.username}</p><p><b>Bio:</b> {u.bio || '—'}</p><p><b>Joined:</b> {fullTime(u.created)}</p></div>
                {online && <DetailsCard d={shownDetails} own={own} onEdit={() => setEditD(true)} />}
                {online && <AboutExtra id={id} meId={user.id} own={own} online={online} asMode={asMode} />}
              </>
            )}
            {cur === 'friends' && <FriendsTab id={id} own={own} u={u} s={s} friends={friends} />}
            {cur === 'mentions' && (() => { const k = '@' + u.username.toLowerCase(); const ms = s.posts.filter((p) => p.author !== id && !p.groupId && (p.text || '').toLowerCase().includes(k) && canSee(s, p)); return ms.length ? ms.map((p) => <PostCard key={p.id} post={p} />) : <Empty title="No mentions" text={'Posts that mention @' + u.username + ' show up here.'} />; })()}
            {cur === 'photos' && (photos.length ? <div className="photo-grid">{photos.map((p) => <img key={p.id} src={p.img} alt="" />)}</div> : <Empty title="No photos" />)}
            {cur === 'reels' && (reels.length ? <div className="pv2-reels">{reels.map((r) => <a key={r.id} className="pv2-reel" href={'#/reels/' + r.id}><Video vkey={r.videoKey} url={r.videoUrl} className="pv2-thumb" controls={false} muted preload="metadata" onLoadedMetadata={(e) => { try { e.currentTarget.currentTime = 0.1; } catch (x) { /* ignore */ } }} /><IoPlay size={22} /><span>{r.caption || 'Reel'}</span></a>)}</div> : <Empty title="No reels" />)}
          </>
        )}

      {fl && <Sheet title={fl === 'followers' ? 'Followers' : 'Following'} onClose={() => setFl(null)}>
        {(fl === 'followers' ? followersL : followingL).length === 0 && <p className="muted">{fl === 'followers' ? 'No followers yet.' : 'Not following anyone yet.'}</p>}
        {(fl === 'followers' ? followersL : followingL).map((x) => <a key={x.id} className="person" href={'#/profile/' + x.id} onClick={() => setFl(null)}><Avatar user={x} size={42} /><div className="grow"><b className="name">{x.name}</b><small className="muted" style={{ display: 'block' }}>@{x.username}</small></div></a>)}
      </Sheet>}
      {edit && <EditProfile user={u} onClose={() => setEdit(false)} onMore={u.cloud ? () => { setEdit(false); setTab(proView ? 'all' : 'about'); window.scrollTo(0, 0); toast('Tap Edit or Add on any section below.'); } : undefined} />}
      {editD && <EditDetails meId={user.id} d={details} onSaved={setDetails} onClose={() => setEditD(false)} />}
      {viewAs && <ViewAsSheet onClose={() => setViewAs(false)} onPreview={(w, nm) => { setViewAs(false); setAsName(nm || ''); setAsMode(w); setTab('posts'); window.scrollTo(0, 0); }} />}
      {viewSet && <ViewSettings meId={user.id} d={details} onSaved={setDetails} onClose={() => setViewSet(false)} />}
      {pro && <ProSheet meId={user.id} flags={flags} onChange={setFlags} onClose={() => setPro(false)} />}
      {menu && (
        <Sheet title={u.name} onClose={() => setMenu(false)}>
          {own ? (
            <>
              <button className="menu-item" onClick={() => { setMenu(false); setEdit(true); }}>Edit profile</button>
              {user.cloud ? (
                <>
                  <button className="menu-item" onClick={() => { setMenu(false); setEditD(true); }}>Edit details</button>
                  <button className="menu-item" onClick={() => { setMenu(false); setAsName('the public'); setAsMode('public'); setTab('posts'); window.scrollTo(0, 0); }}>View as</button>
                  <button className="menu-item" onClick={() => { setMenu(false); toggleLock(); }}>{flags.locked ? 'Unlock profile' : 'Lock profile'}</button>
                  <button className="menu-item" onClick={() => { setMenu(false); if (!flags.pro) go('#/pro'); else setPro(true); }}>Professional mode: {flags.pro ? 'On' : 'Off'}</button>
                  <button className="menu-item" onClick={() => { setMenu(false); setViewSet(true); }}>Profile view settings</button>
                </>
              ) : <div className="pad"><LocalOnly what="Profile lock, Professional mode and details" /></div>}
              <a className="menu-item" href="#/privacy-checkup" onClick={() => setMenu(false)}>Privacy Checkup</a>
            </>
          ) : (
            <>
              <button className="menu-item" onClick={() => { setMenu(false); askReport('user', id); }}>Report profile</button>
              <button className="menu-item" onClick={() => { const on = isRestricted(getState(), id); toggleRestrict(id); setMenu(false); toast(on ? 'Restriction removed.' : 'Restricted. Their comments on your posts are hidden from you.'); }}>{isRestricted(getState(), id) ? 'Remove restriction' : 'Restrict'}</button>
              <button className="menu-item" onClick={() => { const on = isSnoozed(getState(), id); snoozeUser(id, on ? 0 : 30); setMenu(false); toast(on ? 'Snooze removed.' : 'Snoozed for 30 days. Their posts are hidden from your feed until then.'); }}>{isSnoozed(s, id) ? 'Stop snooze' : 'Snooze 30 days'} {u.name}</button>
              <button className="menu-item" onClick={() => { toggleMute(id); setMenu(false); toast(isMuted(getState(), id) ? 'Muted. Their posts are hidden from your feed.' : 'Unmuted.'); }}>{isMuted(s, id) ? 'Unmute' : 'Mute'} {u.name}</button>
              <button className="menu-item danger" onClick={() => { blockUser(id); setMenu(false); toast('Blocked.'); }}>Block {u.name}</button>
            </>
          )}
        </Sheet>
      )}
    </div>
  );
}
