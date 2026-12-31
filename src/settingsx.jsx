import { t, getLang, LANGS } from './i18n.js';
import { useEffect, useRef, useState } from 'react';
import {
  IoPerson, IoShieldCheckmark, IoLockClosed, IoBriefcase, IoStatsChart, IoStar, IoTime, IoEye, IoBan, IoList, IoCash, IoHelpCircle, IoLogOut, IoChevronForward,
  IoCheckmarkCircle, IoImages, IoServer, IoKey, IoCard, IoFlag, IoPlayCircle } from 'react-icons/io5';
import { useLatestApk } from './update.jsx';
import { useStore, me, mySettings, updateSettings, setHiddenWords, blockUser, unblockUser, logout, clearDemo, toggleMute, toggleRestrict, addAccount, switchAccount } from './store.js';
import { Avatar, Sheet, toast, go, Toggle } from './ui.jsx';
import { Head } from './more.jsx';
import { HelpAsk } from './hub.jsx';
import { askReport } from './monet.jsx';
import { ConnectSheet } from './auth.jsx';
import { isOnline, rest, patchMyProfile, changePassword, listAccounts } from './supabase.js';
import { IoDownload, IoTrash, IoPeople, IoSettings, IoNotifications, IoMoon, IoVolumeMute, IoGlobe } from 'react-icons/io5';
import { PRO_CATS, setPro } from './profileApi.js';
import { StoragePanel, clearAppCache } from './storage.jsx';
import { playIntro, introAlways, setIntroAlways, introMuted, setIntroMuted } from './intro.jsx';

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
      <label>Email</label><input className="input" value={user.email || 'Not shown'} disabled />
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
export function downloadMyInfo(s, user) {
  const mine = (x) => x.author === user.id;
  const data = {
    exportedAt: new Date().toISOString(), note: 'Data loaded in the FYNZA app on this device.',
    profile: { id: user.id, name: user.name, username: user.username, bio: user.bio || '', email: user.email || '' },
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

export function Settings({ cat }) {
  const [conn, setConn] = useState(false); const [sheet, setSheet] = useState('');
  const s = useStore(); const user = me(s); const st = mySettings(s);
  const online = !!user.cloud;
  const apk = useLatestApk();
  const blocked = s.blocks.filter(([a]) => a === user.id).map(([, b]) => s.users[b]).filter(Boolean);
  const muted = (st.mutedUsers || []).map((id) => s.users[id]).filter(Boolean);
  const restricted = (st.restricted || []).map((id) => s.users[id]).filter(Boolean);
  const [q, setQ] = useState('');
  const [introOn, setIntroOn] = useState(() => introAlways());
  const [introQuiet, setIntroQuiet] = useState(() => introMuted());
  const [ds, setDs] = useState(() => { try { return localStorage.getItem('fz_datasaver') === '1'; } catch (e) { return false; } });
  const wrapRef = useRef(null);
  const fid = 'FZ-' + String(user.id).replace(/[^a-z0-9]/gi, '').slice(-8).toUpperCase();
  const R = (icon, title, hint, sh, color) => <Row icon={icon} color={color} title={title} hint={hint} onClick={() => setSheet(sh)} />;
  const pro = online && !!user.pro;
  const clearCache = async () => {
    try { await clearAppCache(); toast('Saved video positions, recent searches, World Tour photos and cached files were cleared. Your account and posts are not affected.'); } catch (e) { toast('Could not clear the cache.'); }
  };
  const CATS = [
    ['account', 'Accounts Center', 'Personal details, password, sessions, account', IoPerson, '#1F4FE0'],
    ['privacy', 'Privacy', 'Who can see and contact you', IoLockClosed, '#0A3DC4'],
    ['security', 'Security', 'Password, login code, devices', IoShieldCheckmark, '#00A86B'],
    ['notifications', 'Notifications', 'What alerts you get, quiet hours', IoNotifications, '#F59E0B'],
    ['content', 'Content preferences', 'Feed, hidden and muted content, saved', IoList, '#7C3AED'],
    ['access', 'Accessibility', 'Text size and motion', IoEye, '#0891B2'],
    ['storage', 'Storage', 'Space used, clear cached files, videos on Wi-Fi only', IoServer, '#0891B2'],
    ['app', 'App preferences', 'Theme, data saver, cache, updates', IoSettings, '#475569'],
    ['support', 'Help and support', 'Help center, report a problem, policies', IoHelpCircle, '#475569'],
  ];
  // every entry opens a real setting: either a page/sheet in Settings or another page
  const INDEX = [
    { t: 'Change password', w: 'password change reset secret', cat: 'account', sheet: 'pw', on: online },
    { t: 'Personal details', w: 'name bio birthday gender profile edit', cat: 'account', sheet: 'personal', on: online },
    { t: 'Manage account', w: 'account manage', cat: 'account' },
    { t: 'Switch or add account', w: 'accounts switch add second', cat: 'account', sheet: 'accts', on: online },
    { t: 'Download your information', w: 'download export data copy', to: '#/privacy' },
    { t: 'Deactivate account', w: 'deactivate pause temporarily hide account', to: '#/security', on: online },
    { t: 'Delete account', w: 'delete remove account permanently', cat: 'account', sheet: 'del', on: online },
    { t: 'Login activity and devices', w: 'login activity sessions devices sign out review', to: '#/security', on: online },
    { t: 'Login code by e-mail', w: 'login code email security password two step', to: '#/security', on: online },
    { t: 'Hide my profile (make private)', w: 'hide profile private lock public visibility', cat: 'privacy', sheet: 'privacy' },
    { t: 'Who can message or comment', w: 'message comment contact friend request audience', cat: 'privacy', sheet: 'privacy' },
    { t: 'Block someone', w: 'block unblock stop ban', cat: 'privacy', sheet: 'blocked' },
    { t: 'Manage privacy', w: 'privacy manage center', to: '#/privacy' },
    { t: 'Privacy Check', w: 'privacy check checkup review', to: '#/privacy-checkup' },
    { t: 'Notification settings', w: 'notification notifications alerts badge change', cat: 'notifications', sheet: 'notifs' },
    { t: 'Quiet hours', w: 'quiet hours silence night', cat: 'notifications', sheet: 'notifs' },
    { t: 'Hidden words', w: 'hidden words filter hide mute', cat: 'content', sheet: 'hidden' },
    { t: 'Muted people', w: 'muted mute unmute', cat: 'content', sheet: 'muted' },
    { t: 'Language', w: 'language bangla bengali hindi arabic spanish french translate', cat: 'app', sheet: 'lang' },
    { t: 'Restricted accounts', w: 'restrict restricted limit comments', cat: 'privacy', sheet: 'restricted' },
    { t: 'Story privacy', w: 'story stories close friends default audience', cat: 'privacy', sheet: 'storyprivacy' },
    { t: 'Not interested posts', w: 'not interested hidden posts', cat: 'content', sheet: 'notint' },
    { t: 'Saved posts', w: 'saved bookmarks collections', to: '#/saved' },
    { t: 'Activity log', w: 'activity log history', to: '#/activity' },
    { t: 'Text size', w: 'text size font bigger larger accessibility', cat: 'access', sheet: 'a11y' },
    { t: 'Reduce motion', w: 'reduce motion animation accessibility', cat: 'access', sheet: 'a11y' },
    { t: 'Dark mode', w: 'dark mode theme night appearance', cat: 'app', sheet: 'display' },
    { t: 'Data saver', w: 'data saver usage mobile data video', cat: 'app', sheet: 'display' },
    { t: 'Clear cache', w: 'cache clear storage space', cat: 'app', sheet: 'cache' },
    { t: 'Storage', w: 'storage space used free memory videos wifi wi-fi mobile data downloads cache', cat: 'storage' },
    { t: 'Help center', w: 'help support question', cat: 'support' },
    { t: 'Report a problem', w: 'report problem bug issue', cat: 'support' },
  ].filter((x) => x.on !== false);
  const k = q.trim().toLowerCase();
  const words = k.split(/\s+/).filter((x) => x.length > 1);
  const found = k ? INDEX.map((x) => ({ x, sc: words.filter((w) => (x.t + ' ' + x.w).toLowerCase().includes(w)).length })).filter((r) => r.sc > 0).sort((a, b) => b.sc - a.sc).slice(0, 8).map((r) => r.x) : [];
  const openEntry = (x) => { if (x.sheet) setSheet(x.sheet); if (x.to) go(x.to); else go('#/settings/' + x.cat); setQ(''); };
  const catInfo = CATS.find((c) => c[0] === cat);
  const page = () => {
    switch (cat) {
      case 'account': return (<>
        <Group title="Your information">
          {online ? <Row icon={IoPerson} title="Personal details" hint="Name, bio, birthday, gender" onClick={() => setSheet('personal')} /> : <p className="muted">Personal details are available for online accounts.</p>}
          {online && <Row icon={IoCheckmarkCircle} color="#14A0FF" title="FYNZA Verified" to="#/verify" />}
          {isOnline() && user.cloud && R(IoPeople, 'Accounts on this phone', 'Add account or switch account', 'accts', '#0A3DC4')}
          <Row icon={IoDownload} color="#475569" title="Download your information" hint="Profile, posts, stories and friends as a file" onClick={() => downloadMyInfo(s, user)} />
        </Group>
        {online && <ProCard user={user} />}
        <Group title="Sign-in">
          {online && <Row icon={IoKey} color="#6D5BFF" title="Change password" onClick={() => setSheet('pw')} />}
          <Row icon={IoShieldCheckmark} color="#00A86B" title="Login activity and devices" hint="See where you are logged in" to="#/security" />
        </Group>
        {online && <Group title="Leave FYNZA">
          <Row icon={IoTime} color="#475569" title="Deactivate account" hint="Hide your account until you log in again" to="#/security" />
          <Row icon={IoTrash} color="#D6334A" title="Delete account" hint="Permanently remove your account" onClick={() => setSheet('del')} />
        </Group>}
        <button className="btn ghost danger" onClick={() => { logout(); go('#/'); }}><IoLogOut /> Log out</button>
      </>);
      case 'privacy': return (<>
        <Group title="Who can see you">
          <Row icon={IoLockClosed} color="#0A3DC4" title="Privacy Check" hint="A guided review in five short steps" to="#/privacy-checkup" />
          <Row icon={IoLockClosed} color="#0A3DC4" title="Privacy Center" hint="Your data, consent and explanations" to="#/privacy" />
          {R(IoGlobe, 'Profile, posts and contact', 'Public profile, post audience, messages, active status', 'privacy', '#2DB2FF')}
          <Row icon={IoEye} color="#2DB2FF" title="Profile visitors" hint="Who viewed my profile and its privacy" to="#/visitors" />
          {online && <Row icon={IoStar} color="#1FA85A" title="Close friends" hint="Share stories with a smaller list" to="#/close-friends" />}
        </Group>
        <Group title="People you limit">{R(IoBan, 'Blocking', blocked.length + ' blocked', 'blocked', '#D6334A')}{R(IoVolumeMute, 'Muted people', muted.length + ' muted', 'muted', '#475569')}{R(IoBan, 'Restricted accounts', restricted.length + ' restricted', 'restricted', '#B45309')}{R(IoPeople, 'Story privacy', st.storyDefaultClose ? 'New stories: Close friends only' : 'New stories: Everyone', 'storyprivacy', '#7C3AED')}</Group>
      </>);
      case 'security': return (<Group title="Protect your account">
        <Row icon={IoShieldCheckmark} color="#00A86B" title="Password & security" hint="Login code, login alerts, active sessions" to="#/security" />
        {online && <Row icon={IoKey} color="#6D5BFF" title="Change password" onClick={() => setSheet('pw')} />}
        <small className="muted">Security keeps other people out of your account. Privacy decides what people can see. They are separate settings.</small>
      </Group>);
      case 'notifications': return (<Group title="Alerts">{R(IoNotifications, 'Notifications and quiet hours', 'What you are told about, and when', 'notifs', '#F59E0B')}</Group>);
      case 'content': return (<>
        <Group title="Your feed">
          <Row icon={IoList} color="#475569" title="Feed type" hint="Choose Smart, Latest, Friends or Following at the top of your feed" to="#/feed" />
          <Toggle on={st.personalize !== false} onChange={(v) => updateSettings({ personalize: v })} label="Personalised Smart feed" hint="Smart feed uses what you like and who you talk to. If off, Smart works like Latest. Only this phone and your account are used." />
        </Group>
        <Group title="Hide and mute">
          {R(IoSettings, 'Hidden words', (st.hiddenWords || []).length + ' words hidden', 'hidden', '#475569')}
          {R(IoSettings, 'Not interested', (st.notInterested || []).length + ' hidden posts', 'notint', '#475569')}
          {R(IoVolumeMute, 'Muted people', muted.length + ' muted', 'muted', '#475569')}
        </Group>
        <Group title="Your content"><Row icon={IoList} color="#475569" title="Saved" to="#/saved" /><Row icon={IoTime} color="#475569" title="Activity log" to="#/activity" />{online && <Row icon={IoImages} color="#475569" title="Story archive" to="#/archive" />}</Group>
      </>);
      case 'access': return (<Group title="Make FYNZA easier to use">{R(IoEye, 'Text size and motion', 'Text size ' + (st.textScale || 1) + 'x' + (st.reduceMotion ? ', reduced motion on' : ''), 'a11y', '#0891B2')}</Group>);
      case 'storage': return <StoragePanel online={online} />;
      case 'app': return (<>
        <Group title="Appearance and data">{R(IoMoon, 'Dark mode and data saver', (st.darkMode ? 'Dark' : 'Light') + (ds ? ', data saver on' : ''), 'display', '#475569')}{R(IoServer, 'Clear cache', 'Free space used by saved files', 'cache', '#475569')}</Group>
        <Group title="Opening video">
          <Row icon={IoPlayCircle} color="#7C3AED" title="Watch the opening video" hint="The FYNZA intro, about 15 seconds" onClick={() => playIntro()} right={<span />} />
          <Toggle on={introOn} onChange={(v) => { setIntroOn(v); setIntroAlways(v); toast(v ? 'The opening video will play every time you open FYNZA.' : 'The opening video will not play again by itself.'); }} label="Play it every time I open FYNZA" hint="Off by default. You can always skip it." />
          <Toggle on={!introQuiet} onChange={(v) => { setIntroQuiet(!v); setIntroMuted(!v); toast(v ? 'The opening video will play its soft sound.' : 'The opening video will play without sound.'); }} label="Sound in the opening video" hint="A soft FYNZA melody. If your phone does not allow sound by itself, tap Tap for sound." />
        </Group>
        <Group title="App">
          <Row icon={IoGlobe} color="#0757F5" title={t('Language')} hint={(LANGS.find((x) => x[0] === getLang()) || [])[1] + (st.lang ? '' : ' (automatic)')} onClick={() => setSheet('lang')} />
          <Row icon={IoCheckmarkCircle} color="#475569" title="About FYNZA" hint={'Company, version ' + process.env.FYNZA_VER} to="#/about" />
          {apk && <Row icon={IoCheckmarkCircle} color="#1F4FE0" title={'Android app: latest ' + (apk.ver ? 'v' + apk.ver : 'build ' + apk.n)} hint={'Tap to download (' + apk.mb + ' MB)'} onClick={() => window.open(apk.url, '_blank')} right={<span />} />}
          {s.demoOn && <button className="btn ghost" onClick={() => { clearDemo(); toast('Demo data removed.'); }}>Remove demo people &amp; posts</button>}
        </Group>
      </>);
      case 'support': return (<>
        <Group title="Get help"><Row icon={IoHelpCircle} color="#475569" title="Help center" hint="Answers and guided help" to="#/help" /><Row icon={IoFlag} color="#475569" title="Report a problem" hint="Tell us what went wrong" onClick={() => askReport('problem', 'app')} /></Group>
        <Group title="Policies"><Row icon={IoCheckmarkCircle} color="#475569" title="Privacy policy" hint="Your privacy choices" to="#/privacy" /><Row icon={IoCheckmarkCircle} color="#475569" title="Terms and community rules" hint="How to use FYNZA safely" to="#/help" /></Group>
      </>);
      default: return null;
    }
  };
  return (
    <div className="stack" ref={wrapRef}>
      <Head title={catInfo ? catInfo[1] : 'Settings'} />
      {!cat && <>
        <input className="set-search" type="search" placeholder="Search settings, e.g. change password" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search settings" />
        {k && <section className="card set-group"><h4>Results</h4>
          {found.map((x) => <button key={x.t} className="set-row" onClick={() => openEntry(x)}><span className="set-tx"><b>{x.t}</b><small>{x.to ? 'Opens ' + x.to.replace('#/', '') : (CATS.find((c) => c[0] === x.cat) || [])[1]}</small></span><IoChevronForward size={18} color="#8A99B8" /></button>)}
          {!found.length && <p className="muted">No setting matches “{q}”. Try the help box below.</p>}
        </section>}
        {k && !found.length && <HelpAsk />}
        {!k && <>
          <section className="card pad set-me" onClick={() => go('#/profile/' + user.id)}>
            <Avatar user={user} size={64} />
            <div className="grow"><b>{user.name}</b><div className="muted">@{user.username}</div><small className="muted">ID {fid}</small></div>
            <IoChevronForward color="#8A99B8" />
          </section>
          <section className="card set-group">
            {CATS.map(([c, title, hint, I, color]) => <Row key={c} icon={I} color={color} title={t(title)} hint={hint} onClick={() => go('#/settings/' + c)} />)}
          </section>
          <Row icon={IoStatsChart} color="#1F4FE0" title="Dashboard" hint="Your overview and shortcuts" to="#/dashboard" />
        </>}
      </>}
      {cat && page()}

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
        {isOnline() && user.cloud && <label className="toggle-row"><span><b>Who can mention you (@yourname)</b></span><select className="input sel" value={st.whoCanMention || 'everyone'} onChange={(e) => updateSettings({ whoCanMention: e.target.value })}><option value="everyone">Everyone</option><option value="friends">Friends only</option><option value="nobody">Nobody</option></select></label>}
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
        {[['reactions', 'Reactions on my posts'], ['comments', 'Comments'], ['shares', 'Shares'], ['mentions', 'Mentions'], ['requests', 'Friend requests'], ['visits', 'Profile visits']].map(([k, label]) => (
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
      </Group>
      </Sheet>}
      {sheet === 'a11y' && <Sheet title="Text size and motion" onClose={() => setSheet('')}>
      <Group title="Accessibility">
        <div className="set-row" style={{ display: 'block' }}><b>Text size</b><div className="chips">{[['Small', 0.92], ['Normal', 1], ['Large', 1.12], ['Extra large', 1.25]].map(([l, v]) => <button key={l} className={'chip' + ((st.textScale || 1) === v ? ' on' : '')} onClick={() => updateSettings({ textScale: v })}>{l}</button>)}</div></div>
        <Toggle on={!!st.reduceMotion} onChange={(v) => updateSettings({ reduceMotion: v })} label="Reduce motion" hint="Turns off most animations. Also follows your phone's setting." />
      </Group>
      </Sheet>}
      {sheet === 'cache' && <Sheet title="Clear cache" onClose={() => setSheet('')}><Group title="Cache"><p className="muted">Clears saved video positions, recent searches, feature shortcuts history and files your browser stored for speed. Your account, posts, messages and settings are not touched.</p><button className="btn primary" onClick={clearCache}>Clear cache</button></Group></Sheet>}
      {sheet === 'hidden' && <Sheet title="Hidden words" onClose={() => setSheet('')}><HiddenWords /></Sheet>}
      {sheet === 'notint' && <Sheet title="Not interested" onClose={() => setSheet('')}><Group title="Hidden posts"><p className="muted">Posts you marked "Not interested" are hidden from your feed.</p><button className="btn ghost" disabled={!(st.notInterested || []).length} onClick={() => { updateSettings({ notInterested: [] }); toast('Cleared. Those posts can show up again.'); }}>Show them again</button></Group></Sheet>}
      {sheet === 'lang' && <Sheet title={t('Language')} onClose={() => setSheet('')}><Group title={t('Language')}>
        <button className={'set-row' + (!st.lang ? ' on' : '')} onClick={() => { updateSettings({ lang: '' }); try { localStorage.removeItem('fz_lang'); } catch (e) { /* ignore */ } toast('Language follows your country and phone.'); }}><span className="set-tx"><b>Automatic</b><small>Uses your country, then your phone's language</small></span>{!st.lang && <span>✓</span>}</button>
        {LANGS.map(([c, nm]) => <button key={c} className={'set-row' + (st.lang === c ? ' on' : '')} onClick={() => { updateSettings({ lang: c }); try { localStorage.setItem('fz_lang', c); } catch (e) { /* ignore */ } }}><span className="set-tx"><b>{nm}</b></span>{st.lang === c && <span>✓</span>}</button>)}
        <small className="muted">Menus, navigation and settings titles are translated. Other text and everything people post stay as written. Translations are machine-made and may have mistakes.</small>
      </Group></Sheet>}
      {sheet === 'restricted' && <Sheet title="Restricted accounts" onClose={() => setSheet('')}><Group title="Restricted accounts">
        {restricted.length === 0 && <p className="muted">Nobody is restricted. Restricting hides someone's comments on your posts from you, without blocking them or telling them. Use the ⋯ menu on their profile.</p>}
        {restricted.map((u) => <div className="person" key={u.id}><Avatar user={u} size={40} /><b className="grow">{u.name}</b><button className="btn ghost sm" onClick={() => toggleRestrict(u.id)}>Remove</button></div>)}
      </Group></Sheet>}
      {sheet === 'storyprivacy' && <Sheet title="Story privacy" onClose={() => setSheet('')}><Group title="Who sees your new stories">
        <Toggle on={!!st.storyDefaultClose} onChange={(v) => updateSettings({ storyDefaultClose: v })} label="Close friends only by default" hint="New stories start as Close friends only. You can still change it for each story." />
        <button className="btn ghost" onClick={() => go('#/close-friends')}>Edit my Close friends list</button>
      </Group></Sheet>}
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
