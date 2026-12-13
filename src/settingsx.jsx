import { useEffect, useRef, useState } from 'react';
import {
  IoPerson, IoShieldCheckmark, IoLockClosed, IoBriefcase, IoStatsChart, IoStar, IoTime, IoEye, IoBan, IoList, IoCash, IoHelpCircle, IoLogOut, IoChevronForward,
  IoCheckmarkCircle, IoImages, IoServer, IoKey, IoCard,
} from 'react-icons/io5';
import { useLatestApk } from './update.jsx';
import { useStore, me, mySettings, updateSettings, setHiddenWords, blockUser, unblockUser, logout, clearDemo, toggleMute, addAccount, switchAccount } from './store.js';
import { Avatar, Sheet, toast, go, Toggle } from './ui.jsx';
import { Head } from './more.jsx';
import { ConnectSheet } from './auth.jsx';
import { isOnline, rest, patchMyProfile, changePassword, listAccounts } from './supabase.js';
import { IoDownload, IoTrash, IoPeople, IoSettings, IoNotifications, IoMoon, IoVolumeMute, IoGlobe } from 'react-icons/io5';
import { PRO_CATS, setPro } from './profileApi.js';

const Row = ({ icon: I, color = '#0757F5', title, hint, to, onClick, right }) => (
  <button className="set-row" onClick={onClick || (() => go(to))}>
    <span className="set-ic" style={{ background: color }}><I size={20} color="#fff" /></span>
    <span className="set-tx"><b>{title}</b>{hint && <small>{hint}</small>}</span>
    {right || <IoChevronForward size={18} color="#8A99B8" />}
  </button>
);
const Group = ({ title, children }) => <section className="card set-group"><h4>{title}</h4>{children}</section>;

// Personal details: email/phone are read-only here (they are the login); birthday + gender are private to the owner.
function Personal({ user, onClose }) {
  const [d, setD] = useState(null);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState(user.name);
  const [bio, setBio] = useState(user.bio || '');
  const [gender, setGender] = useState('');
  useEffect(() => { rest('profile_private?select=birthday,gender').then((r) => { setD(r?.[0] || {}); setGender(r?.[0]?.gender || ''); }).catch(() => setD({})); }, []);
  const save = async () => {
    if (name.trim().length < 2) return toast('Name must be at least 2 characters.');
    setBusy(true);
    try {
      await patchMyProfile({ name: name.trim().slice(0, 60), bio: bio.slice(0, 300) });
      if (gender) await rest('profile_private?user_id=eq.' + user.id, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: { gender } });
      toast('Saved. Reopen your profile to see the change.'); onClose();
    } catch (e) { toast('Could not save: ' + e.message); setBusy(false); }
  };
  return (
    <Sheet title="Personal details" onClose={onClose}>
      <label htmlFor="pn">Name <small className="muted">(many people can share a name)</small></label>
      <input id="pn" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
      <label>Username</label><input className="input" value={'@' + user.username} disabled />
      <label htmlFor="pb">Bio</label>
      <textarea id="pb" className="input" rows={3} value={bio} onChange={(e) => setBio(e.target.value)} maxLength={300} />
      <label>Email or phone</label><input className="input" value={user.email || user.phone || 'Not shown'} disabled />
      <label>Date of birth <small className="muted">(only you can see this)</small></label>
      <input className="input" value={d === null ? 'Loading…' : d.birthday || 'Not added'} disabled />
      <label htmlFor="pg">Gender <small className="muted">(only you can see this)</small></label>
      <select id="pg" className="input" value={gender} onChange={(e) => setGender(e.target.value)}>
        <option value="">Not added</option><option value="female">Female</option><option value="male">Male</option><option value="custom">Custom</option><option value="none">Prefer not to say</option>
      </select>
      <button className="btn primary big" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save changes'}</button>
    </Sheet>
  );
}

// Everything the app has loaded about me, as a JSON file (profile, my posts, my stories, friends, settings).
function downloadMyInfo(s, user) {
  const mine = (x) => x.author === user.id;
  const data = {
    exportedAt: new Date().toISOString(), note: 'Data loaded in the FYNZA app on this device.',
    profile: { id: user.id, name: user.name, username: user.username, bio: user.bio || '', email: user.email || '', phone: user.phone || '' },
    settings: s.settings[user.id] || {},
    posts: s.posts.filter(mine).map((p) => ({ id: p.id, text: p.text, time: new Date(p.time).toISOString(), audience: p.audience || '' })),
    stories: s.stories.filter(mine).map((p) => ({ id: p.id, text: p.text, time: new Date(p.time).toISOString() })),
    friends: s.friends.filter((f) => f.includes?.(user.id)).map((f) => { const o = f.find((x) => x !== user.id); return { id: o, name: s.users[o]?.name || '', username: s.users[o]?.username || '' }; }),
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'fynza-my-information.json';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('Your information was downloaded.');
}

function DeleteSheet({ onClose }) {
  const [txt, setTxt] = useState(''); const [busy, setBusy] = useState(false);
  const del = async () => {
    setBusy(true);
    try { await rest('rpc/delete_my_account', { method: 'POST', body: {} }); toast('Your account was deleted.'); logout(); go('#/'); }
    catch (e) { toast(e.message || 'Could not delete the account.'); setBusy(false); }
  };
  return (
    <Sheet title="Delete account" onClose={onClose}>
      <p className="muted">This permanently deletes your profile, posts, stories, messages and friends. It cannot be undone. Photos you uploaded may take a little longer to disappear from storage.</p>
      <label htmlFor="dl">Type DELETE to confirm</label>
      <input id="dl" className="input" value={txt} onChange={(e) => setTxt(e.target.value)} autoComplete="off" />
      <button className="btn primary big danger-fill" disabled={busy || txt !== 'DELETE'} onClick={del}>{busy ? 'Deleting…' : 'Delete my account forever'}</button>
    </Sheet>
  );
}

function PasswordSheet({ onClose }) {
  const [a, setA] = useState(''); const [b, setB] = useState(''); const [busy, setBusy] = useState(false);
  const go1 = async () => {
    if (a !== b) return toast('The two passwords do not match.');
    setBusy(true);
    try { await changePassword(a); toast('Password changed.'); onClose(); } catch (e) { toast(e.message); setBusy(false); }
  };
  return (
    <Sheet title="Change password" onClose={onClose}>
      <label htmlFor="np1">New password</label><input id="np1" type="password" autoComplete="new-password" className="input" value={a} onChange={(e) => setA(e.target.value)} />
      <label htmlFor="np2">Repeat new password</label><input id="np2" type="password" autoComplete="new-password" className="input" value={b} onChange={(e) => setB(e.target.value)} />
      <button className="btn primary big" disabled={busy || !a} onClick={go1}>{busy ? 'Please wait…' : 'Change password'}</button>
    </Sheet>
  );
}

// Professional mode: category on the profile + a link to the real Creator Studio numbers.
function ProCard({ user }) {
  const [on, setOn] = useState(null); const [cat, setCat] = useState('Creator'); const [busy, setBusy] = useState(false);
  useEffect(() => { rest(`profiles?select=professional_mode,pro_category&id=eq.${user.id}`).then((r) => { setOn(!!r?.[0]?.professional_mode); if (r?.[0]?.pro_category) setCat(r[0].pro_category); }).catch(() => setOn(false)); }, [user.id]);
  const apply = async (v) => { setBusy(true); try { await setPro(user.id, v, cat); setOn(v); toast(v ? 'Professional mode is on.' : 'Professional mode is off.'); } catch (e) { toast('Could not save: ' + e.message); } setBusy(false); };
  return (
    <Group title="Professional mode">
      <p className="muted">Switch your account to a professional profile: show a category under your name and get Insights about your posts, reels and followers.</p>
      {on === null ? <p className="muted">Loading…</p> : (<>
        <label className="toggle-row"><span><b>Category</b></span><select className="input sel" value={cat} onChange={(e) => setCat(e.target.value)}>{PRO_CATS.map((c) => <option key={c}>{c}</option>)}</select></label>
        {!on && <button className="btn primary big" disabled={busy} onClick={() => go('#/pro')}><IoBriefcase /> Switch to Professional</button>}
        {on && <>
          <p className="ok-line"><IoCheckmarkCircle /> Professional mode is on · {cat}</p>
          <button className="btn ghost" disabled={busy} onClick={() => apply(true)}>Save category</button>
          <Row icon={IoStatsChart} color="#0757F5" title="Insights & Creator Studio" hint="Reach, reactions, followers" to="#/studio" />
          <Row icon={IoCash} color="#14A0FF" title="Creator tools" hint="Earnings and eligibility" to="#/creator" />
          <button className="btn ghost danger" disabled={busy} onClick={() => apply(false)}>Switch back to a personal account</button>
        </>}
      </>)}
    </Group>
  );
}

export function Settings() {
  const [conn, setConn] = useState(false); const [sheet, setSheet] = useState('');
  const s = useStore(); const user = me(s); const st = mySettings(s);
  const online = !!user.cloud;
  const apk = useLatestApk();
  const blocked = s.blocks.filter(([a]) => a === user.id).map(([, b]) => s.users[b]).filter(Boolean);
  const muted = (st.mutedUsers || []).map((id) => s.users[id]).filter(Boolean);
  const [q, setQ] = useState('');
  const [ds, setDs] = useState(() => { try { return localStorage.getItem('fz_datasaver') === '1'; } catch (e) { return false; } });
  const wrapRef = useRef(null);
  useEffect(() => {
    const root = wrapRef.current; if (!root) return;
    const k = q.trim().toLowerCase();
    root.querySelectorAll('section.set-group').forEach((g) => {
      let any = false;
      g.querySelectorAll('.set-row').forEach((r) => { const ok = !k || r.textContent.toLowerCase().includes(k); r.style.display = ok ? '' : 'none'; if (ok) any = true; });
      const nested = g.querySelector('section.set-group');
      g.style.display = !k || any || nested ? '' : 'none';
    });
  }, [q, sheet]);
  const fid = 'FZ-' + String(user.id).replace(/[^a-z0-9]/gi, '').slice(-8).toUpperCase();
  const R = (icon, title, hint, sh, color) => <Row icon={icon} color={color} title={title} hint={hint} onClick={() => setSheet(sh)} />;
  return (
    <div className="stack" ref={wrapRef}>
      <Head title="Settings & Privacy" />
      <input className="set-search" type="search" placeholder="Search settings" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search settings" />
      <section className="card pad set-me" onClick={() => go('#/profile/' + user.id)}>
        <Avatar user={user} size={64} />
        <div className="grow"><b>{user.name}</b><div className="muted">@{user.username}</div><small className="muted">ID {fid}</small></div>
        <IoChevronForward color="#8A99B8" />
      </section>

      <Group title="Your account">
        {online ? <Row icon={IoPerson} title="Personal details" hint="Name, bio, birthday, gender" onClick={() => setSheet('personal')} /> : <p className="muted">Personal details are available for online accounts.</p>}
        {online && <Row icon={IoKey} color="#6D5BFF" title="Change password" onClick={() => setSheet('pw')} />}
        <Row icon={IoShieldCheckmark} color="#00A86B" title="Password & security" hint="Two-step login, devices, login alerts" to="#/security" />
        <Row icon={IoCheckmarkCircle} color="#14A0FF" title="FYNZA Verified" to="#/verify" />
        {isOnline() && user.cloud && R(IoPeople, 'Accounts on this phone', 'Add account or switch account', 'accts', '#0A3DC4')}
      </Group>

      <Group title="Tools and resources">
        <Row icon={IoLockClosed} color="#0A3DC4" title="Privacy checkup" hint="Review who sees what" to="#/privacy-checkup" />
        {R(IoSettings, 'Default audience settings', 'Who sees your new posts, public profile, friend requests', 'privacy', '#475569')}
        <Row icon={IoDownload} color="#475569" title="Download your information" hint="Profile, posts, stories and friends as a file" onClick={() => downloadMyInfo(s, user)} />
      </Group>

      <Group title="Preferences">
        {R(IoNotifications, 'Notifications', 'Choose what you get notified about', 'notifs', '#F59E0B')}
        {R(IoMoon, 'Dark mode', st.darkMode ? 'On' : 'Off', 'display', '#475569')}
        {R(IoList, 'Content and activity', 'Saved, activity log, story archive', 'content', '#475569')}
        {R(IoVolumeMute, 'Muted people', muted.length + ' muted', 'muted', '#475569')}
        {R(IoSettings, 'Hidden words', (st.hiddenWords || []).length + ' words hidden', 'hidden', '#475569')}
        {R(IoSettings, 'Not interested', (st.notInterested || []).length + ' hidden posts', 'notint', '#475569')}
      </Group>

      <Group title="Audience and visibility">
        {online && <ProCard user={user} />}
        {R(IoGlobe, 'Profile and who can contact you', 'Public profile, messages, active status, read receipts', 'privacy', '#2DB2FF')}
        <Row icon={IoEye} color="#2DB2FF" title="Profile visitors" hint="Who viewed my profile and its privacy" to="#/visitors" />
        {online && <Row icon={IoStar} color="#1FA85A" title="Close friends" hint="Share stories with a smaller list" to="#/close-friends" />}
        {R(IoBan, 'Blocking', blocked.length + ' blocked', 'blocked', '#D6334A')}
      </Group>

      <Group title="More">
        <Row icon={IoHelpCircle} color="#475569" title="Help & support" to="#/help" />
        <Row icon={IoCheckmarkCircle} color="#475569" title="About FYNZA" hint={'Version: ' + process.env.FYNZA_VER} onClick={() => toast('FYNZA ' + process.env.FYNZA_VER)} right={<span />} />
        {apk && <Row icon={IoCheckmarkCircle} color="#1F4FE0" title={'Android app: latest v1.' + apk.n} hint={'Tap to download (' + apk.mb + ' MB)'} onClick={() => window.open(apk.url, '_blank')} right={<span />} />}
        {online && <Row icon={IoTrash} color="#D6334A" title="Delete account" hint="Permanently remove your account" onClick={() => setSheet('del')} />}
        {s.demoOn && <button className="btn ghost" onClick={() => { clearDemo(); toast('Demo data removed.'); }}>Remove demo people &amp; posts</button>}
        <button className="btn ghost danger" onClick={() => { logout(); go('#/'); }}><IoLogOut /> Log out</button>
      </Group>

      {conn && <ConnectSheet onClose={() => setConn(false)} />}
      {sheet === 'personal' && <Personal user={user} onClose={() => setSheet('')} />}
      {sheet === 'pw' && <PasswordSheet onClose={() => setSheet('')} />}
      {sheet === 'del' && <DeleteSheet onClose={() => setSheet('')} />}
      {sheet === 'privacy' && <Sheet title="Audience & privacy" onClose={() => setSheet('')}>
      <Group title="Privacy">
        <Row icon={IoLockClosed} color="#0A3DC4" title="Privacy checkup" hint="Review who sees what" to="#/privacy-checkup" />
        <Toggle on={st.profilePublic} onChange={(v) => updateSettings({ profilePublic: v })} label="Public profile" hint="If turned off, only friends can see your posts and info." />
        {isOnline() && user.cloud && <label className="toggle-row"><span><b>Who can send you friend requests</b></span><select className="input sel" value={st.whoCanRequest || 'everyone'} onChange={(e) => updateSettings({ whoCanRequest: e.target.value })}><option value="everyone">Everyone</option><option value="friends_of_friends">Friends of friends</option></select></label>}
        {isOnline() && user.cloud && <label className="toggle-row"><span><b>Who can comment on your posts</b></span><select className="input sel" value={st.whoCanComment || 'everyone'} onChange={(e) => updateSettings({ whoCanComment: e.target.value })}><option value="everyone">Everyone who can see them</option><option value="friends">Friends only</option></select></label>}
        {isOnline() && user.cloud && <div className="toggle-row"><span><b>Limit past posts</b><small className="muted" style={{ display: 'block' }}>Change all your older posts to Friends only.</small></span><button className="btn ghost sm" onClick={async () => { if (!window.confirm('Make all your past posts visible to friends only?')) return; try { const { rest } = await import('./supabase.js'); await rest('posts?author_id=eq.' + user.id + '&group_id=is.null', { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: { audience: 'friends' } }); toast('Past posts are now friends only.'); } catch (e) { toast('Could not change: ' + e.message); } }}>Limit</button></div>}
        <label className="toggle-row"><span><b>Default post audience</b></span><select className="input sel" value={st.postAudience} onChange={(e) => updateSettings({ postAudience: e.target.value })}><option value="public">Public</option><option value="friends">Friends</option><option value="me">Only me</option></select></label>
        <label className="toggle-row"><span><b>Who can message me</b></span><select className="input sel" value={st.whoCanMessage} onChange={(e) => updateSettings({ whoCanMessage: e.target.value })}><option value="everyone">Everyone</option><option value="friends">Friends only</option></select></label>
        <Toggle on={st.showLastSeen} onChange={(v) => updateSettings({ showLastSeen: v })} label="Active status" hint="If turned off, you will not see anyone's online/last seen status, and no one will see yours." />
        <Toggle on={st.showReadReceipts} onChange={(v) => updateSettings({ showReadReceipts: v })} label="Read receipts (Seen)" hint="If turned off, others will not see 'Seen' when you read their messages." />
        <Row icon={IoEye} color="#2DB2FF" title="Profile visitors" hint="Who viewed my profile and its privacy" to="#/visitors" />
        {online && <Row icon={IoStar} color="#1FA85A" title="Close friends" hint="Share stories with a smaller list" to="#/close-friends" />}
      </Group>
      </Sheet>}
      {sheet === 'notifs' && <Sheet title="Notifications" onClose={() => setSheet('')}>
      <Group title="Notifications">
        <small className="muted">Choose what appears in your notification list and the red badge.</small>
        {[['reactions', 'Reactions on my posts'], ['comments', 'Comments'], ['shares', 'Shares'], ['requests', 'Friend requests'], ['visits', 'Profile visits']].map(([k, label]) => (
          <Toggle key={k} on={!(st.notifOff || []).includes(k)} label={label} onChange={(v) => updateSettings({ notifOff: v ? (st.notifOff || []).filter((x) => x !== k) : [...(st.notifOff || []), k] })} />
        ))}
        <Toggle on={!!st.quietHours?.on} label="Quiet hours" onChange={(v) => updateSettings({ quietHours: { from: '22:00', to: '07:00', ...(st.quietHours || {}), on: v } })} />
        {st.quietHours?.on && <div className="row gap"><label>From <input className="input" type="time" value={st.quietHours.from || '22:00'} onChange={(e) => updateSettings({ quietHours: { ...st.quietHours, from: e.target.value } })} /></label><label>To <input className="input" type="time" value={st.quietHours.to || '07:00'} onChange={(e) => updateSettings({ quietHours: { ...st.quietHours, to: e.target.value } })} /></label></div>}
        <small className="muted">During quiet hours the red badge and browser message alerts are paused. Nothing is deleted; you still see everything in your list.</small>
      </Group>
      </Sheet>}
      {sheet === 'display' && <Sheet title="Display" onClose={() => setSheet('')}>
      <Group title="Display">
        <Toggle on={!!st.darkMode} onChange={(v) => updateSettings({ darkMode: v })} label="Dark mode" hint="Easier on the eyes at night. Photos and videos keep their real colours." />
        <Toggle on={ds} onChange={(v) => { setDs(v); try { localStorage.setItem('fz_datasaver', v ? '1' : '0'); } catch (e) { /* ignore */ } toast(v ? 'Data saver on. Videos load only when you press play.' : 'Data saver off.'); }} label="Data saver" hint="Videos in posts load only when you press play, so they use less mobile data. This phone only." />
        <div className="set-row" style={{ display: 'block' }}><b>Text size</b><div className="chips">{[['Small', 0.92], ['Normal', 1], ['Large', 1.12], ['Extra large', 1.25]].map(([l, v]) => <button key={l} className={'chip' + ((st.textScale || 1) === v ? ' on' : '')} onClick={() => updateSettings({ textScale: v })}>{l}</button>)}</div></div>
        <Toggle on={!!st.reduceMotion} onChange={(v) => updateSettings({ reduceMotion: v })} label="Reduce motion" hint="Turns off most animations. Also follows your phone's setting." />
      </Group>
      </Sheet>}
      {sheet === 'hidden' && <Sheet title="Hidden words" onClose={() => setSheet('')}><HiddenWords /></Sheet>}
      {sheet === 'notint' && <Sheet title="Not interested" onClose={() => setSheet('')}><Group title="Hidden posts"><p className="muted">Posts you marked "Not interested" are hidden from your feed.</p><button className="btn ghost" disabled={!(st.notInterested || []).length} onClick={() => { updateSettings({ notInterested: [] }); toast('Cleared. Those posts can show up again.'); }}>Show them again</button></Group></Sheet>}
      {sheet === 'muted' && <Sheet title="Muted people" onClose={() => setSheet('')}>
      <Group title="Muted people">
        {muted.length === 0 && <p className="muted">No muted people. Muting hides someone's posts from your feed without unfriending or blocking them. Use the ⋯ menu on their profile.</p>}
        {muted.map((u) => <div className="person" key={u.id}><Avatar user={u} size={40} /><b className="grow">{u.name}</b><button className="btn ghost sm" onClick={() => toggleMute(u.id)}>Unmute</button></div>)}
      </Group>
      </Sheet>}
      {sheet === 'blocked' && <Sheet title="Blocking" onClose={() => setSheet('')}>
      <Group title="Blocked people">
        {blocked.length === 0 && <p className="muted">No blocked users.</p>}
        {blocked.map((u) => <div className="person" key={u.id}><Avatar user={u} size={40} /><b className="grow">{u.name}</b><button className="btn ghost sm" onClick={() => unblockUser(u.id)}>Unblock</button></div>)}
        <small className="muted"><IoBan size={12} /> To block someone, use the ⋯ menu on their profile.</small>
      </Group>
      </Sheet>}
      {sheet === 'accts' && <Sheet title="Accounts on this phone" onClose={() => setSheet('')}>
      {isOnline() && user.cloud && <Group title="Accounts on this phone">
        <div className="person"><Avatar user={user} size={40} /><div className="grow"><b>{user.name}</b><small className="muted">@{user.username} · using now</small></div><IoCheckmarkCircle color="#16A34A" /></div>
        {listAccounts().filter((a) => a.id !== user.id).map((a) => (
          <div className="person" key={a.id}><div className="avatar" style={{ width: 40, height: 40, display: 'grid', placeItems: 'center', fontWeight: 700 }}>{(a.name || '?')[0]}</div><div className="grow"><b>{a.name}</b><small className="muted">@{a.username}</small></div>
            <button className="btn ghost sm" onClick={async () => { const m = await switchAccount(a.id); if (m) toast(m); }}>Switch</button></div>
        ))}
        <button className="btn ghost" onClick={() => { addAccount(); go('#/'); }}>Add account</button>
        <small className="muted">Log in to a second account without logging out of this one. Accounts stay saved on this phone only. Log out removes the current account from the list.</small>
      </Group>}
      </Sheet>}
      {sheet === 'content' && <Sheet title="Your content & activity" onClose={() => setSheet('')}>
      <Group title="Your content & activity">
        <Row icon={IoTime} color="#475569" title="Activity log" to="#/activity" />
        {online && <Row icon={IoImages} color="#475569" title="Story archive" to="#/archive" />}
        <Row icon={IoList} color="#475569" title="Saved" to="#/saved" />
      </Group>
      </Sheet>}
    </div>
  );
}

function HiddenWords() {
  const s = useStore();
  const list = mySettings(s).hiddenWords || [];
  const [w, setW] = useState('');
  const add = () => { const v = w.trim(); if (!v) return; setHiddenWords([...list, v]); setW(''); };
  return (
    <Group title="Hidden words">
      <p className="muted">Posts and comments that contain any of these words or phrases are hidden from your feed and from comments under posts. Your own comments always stay visible. This works on this account on every device.</p>
      <div className="row gap"><input className="input grow" value={w} maxLength={40} placeholder="Add a word or phrase" onChange={(e) => setW(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} /><button className="btn primary" onClick={add}>Add</button></div>
      <div className="chips">{list.map((x) => <button key={x} className="chip" onClick={() => setHiddenWords(list.filter((y) => y !== x))}>{x} ✕</button>)}</div>
      {!list.length && <small className="muted">No hidden words yet.</small>}
    </Group>
  );
}
