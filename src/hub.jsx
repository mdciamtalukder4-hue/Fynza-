import { useEffect, useMemo, useState } from 'react';
import {
  IoHome, IoPeople, IoPlayCircle, IoChatbubbleOutline, IoSparkles, IoBookmark, IoImages, IoBriefcase, IoTime, IoCalendar, IoFlag, IoStatsChart,
  IoShieldCheckmark, IoLockClosed, IoSettings, IoHelpCircle, IoEye, IoList, IoPeopleCircle, IoSearch, IoStar, IoStarOutline, IoCreate, IoNotifications, IoRocket, IoStorefront,
} from 'react-icons/io5';
import { useStore, me, mySettings, updateSettings } from './store.js';
import { Avatar, go, Empty, toast } from './ui.jsx';
import { Head } from './more.jsx';

// ---------- Feature directory: every entry opens a page that really exists ----------
export const CATS = [
  ['social', 'Social'], ['comm', 'Communication'], ['ai', 'AI tools'], ['edu', 'Study & learning'], ['work', 'Company & work'],
  ['groups', 'Groups & communities'], ['mine', 'Personal & creator'], ['safe', 'Account & security'],
];
// cloud: needs an online account. staff: admin/moderator/support only.
export const FEATURES = [
  { id: 'feed', name: 'News feed', cat: 'social', icon: IoHome, color: '#2563EB', to: '#/feed', about: 'Posts from friends and people you follow. Switch between Smart, Latest, Friends and Following.' },
  { id: 'friends', name: 'Friends', cat: 'social', icon: IoPeople, color: '#0891B2', to: '#/friends', about: 'Friend requests, people you may know and your friends list.' },
  { id: 'reels', name: 'Reels', cat: 'social', icon: IoPlayCircle, color: '#EA580C', to: '#/reels', about: 'Short videos to watch and share.' },
  { id: 'events', name: 'Events', cat: 'social', icon: IoCalendar, color: '#F59E0B', to: '#/events', about: 'Create and join events with friends or groups.' },
  { id: 'memories', name: 'Memories', cat: 'social', icon: IoTime, color: '#8B5CF6', to: '#/memories', about: 'Posts you shared on this day in earlier years.' },
  { id: 'challenges', name: 'Challenges', cat: 'social', icon: IoSparkles, color: '#D97706', to: '#/challenges', cloud: true, about: 'Join a hashtag challenge or start your own.' },
  { id: 'saved', name: 'Saved', cat: 'social', icon: IoBookmark, color: '#4F46E5', to: '#/saved', about: 'Posts you saved, grouped in collections.' },
  { id: 'messages', name: 'Messages', cat: 'comm', icon: IoChatbubbleOutline, color: '#7C3AED', to: '#/messenger', about: 'Private chats and group chats with voice, photos, folders and disappearing messages.' },
  { id: 'closefriends', name: 'Close friends', cat: 'comm', icon: IoPeople, color: '#16A34A', to: '#/close-friends', cloud: true, about: 'A smaller list for sharing stories privately.' },
  { id: 'assistant', name: 'AI Assistant', cat: 'ai', icon: IoSparkles, color: '#7C3AED', to: '#/assistant', cloud: true, about: 'Ask questions, get writing help, summaries, translations and study help.' },
  { id: 'studytimer', name: 'Study timer', cat: 'edu', icon: IoTime, color: '#7C3AED', to: '#/study', about: 'Focus and break timer that tracks your study time on this phone.' },
  { id: 'school', name: 'School workspace', cat: 'edu', icon: IoBriefcase, color: '#0F766E', to: '#/work', cloud: true, about: 'Classes with announcements, assignments, quizzes, attendance and notes.' },
  { id: 'company', name: 'Company workspace', cat: 'work', icon: IoBriefcase, color: '#0F766E', to: '#/work', cloud: true, about: 'Teams with tasks, projects, meetings, announcements and roles.' },
  { id: 'groups', name: 'Groups', cat: 'groups', icon: IoPeopleCircle, color: '#2563EB', to: '#/groups', about: 'Find, create and manage groups and communities.' },
  { id: 'pages', name: 'Pages', cat: 'groups', icon: IoFlag, color: '#E11D48', to: '#/pages', about: 'Pages for brands, creators and organisations.' },
  { id: 'creator', name: 'Creator dashboard', cat: 'mine', icon: IoStatsChart, color: '#0EA5E9', to: '#/studio', about: 'Insights, best time to post and your content calendar.' },
  { id: 'library', name: 'Media library', cat: 'mine', icon: IoImages, color: '#0EA5E9', to: '#/library', cloud: true, about: 'Your photos and videos in one place.' },
  { id: 'archive', name: 'Story archive', cat: 'mine', icon: IoTime, color: '#F97316', to: '#/archive', cloud: true, about: 'Your old stories, kept privately.' },
  { id: 'activity', name: 'Activity log', cat: 'mine', icon: IoList, color: '#64748B', to: '#/activity', about: 'Everything you have done on FYNZA.' },
  { id: 'market', name: 'Marketplace', cat: 'mine', icon: IoStorefront, color: '#0891B2', to: '#/market', about: 'Buying and selling. Coming soon.' },
  { id: 'settings', name: 'Settings', cat: 'safe', icon: IoSettings, color: '#475569', to: '#/settings', about: 'Account, privacy, security, notifications and preferences.' },
  { id: 'privacycheck', name: 'Privacy Check', cat: 'safe', icon: IoShieldCheckmark, color: '#16A34A', to: '#/privacy-checkup', about: 'A guided review of who can see and contact you.' },
  { id: 'privacy', name: 'Privacy Center', cat: 'safe', icon: IoLockClosed, color: '#0A3DC4', to: '#/privacy', about: 'Your privacy controls and data in one place.' },
  { id: 'security', name: 'Password & security', cat: 'safe', icon: IoLockClosed, color: '#00A86B', to: '#/security', cloud: true, about: 'Two-step login, devices, login alerts and sessions.' },
  { id: 'visitors', name: 'Profile visitors', cat: 'safe', icon: IoEye, color: '#0EA5E9', to: '#/visitors', about: 'Who viewed your profile, and its privacy.' },
  { id: 'help', name: 'Help & support', cat: 'safe', icon: IoHelpCircle, color: '#475569', to: '#/help', about: 'Answers, and an assistant that knows where things are.' },
  { id: 'admin', name: 'Admin dashboard', cat: 'safe', icon: IoShieldCheckmark, color: '#7C3AED', to: '#/admin', cloud: true, staff: true, about: 'Reports, users and platform health for staff.' },
];
export const available = (user) => FEATURES.filter((f) => (!f.cloud || user?.cloud) && (!f.staff || ['admin', 'moderator', 'support'].includes(user?.role)));

// ---------- usage tracking (kept on this phone) ----------
const UK = 'fz_feat_use';
const readUse = () => { try { return JSON.parse(localStorage.getItem(UK) || '{}'); } catch (e) { return {}; } };
export function trackRoute(hash) {
  const f = FEATURES.find((x) => hash === x.to || hash.startsWith(x.to + '/'));
  if (!f) return;
  const u = readUse(); const c = u[f.id] || { n: 0, t: 0 };
  u[f.id] = { n: c.n + 1, t: Date.now() };
  try { localStorage.setItem(UK, JSON.stringify(u)); } catch (e) { /* ignore */ }
}
const useStats = (list) => {
  const u = readUse();
  const used = list.filter((f) => u[f.id]);
  return {
    recent: [...used].sort((a, b) => u[b.id].t - u[a.id].t).slice(0, 4),
    often: [...used].filter((f) => u[f.id].n >= 3).sort((a, b) => u[b.id].n - u[a.id].n).slice(0, 4),
    unused: list.filter((f) => !u[f.id] && !['feed', 'settings', 'help', 'admin'].includes(f.id)),
  };
};

export const favoritesOf = (st) => (Array.isArray(st.favFeatures) ? st.favFeatures : []);
const toggleFav = (st, id) => { const a = favoritesOf(st); const on = a.includes(id); if (!on && a.length >= 8) { toast('You can pin up to 8 favorites.'); return; } updateSettings({ favFeatures: on ? a.filter((x) => x !== id) : [...a, id] }); };

function Tile({ f, st, star }) {
  const I = f.icon; const fav = favoritesOf(st).includes(f.id);
  return (
    <div className="hub-tile">
      <button className="hub-open" onClick={() => go(f.to)} aria-label={'Open ' + f.name}>
        <span className="set-ic" style={{ background: f.color }}><I size={20} color="#fff" /></span>
        <span className="set-tx"><b>{f.name}</b><small>{f.about}</small></span>
      </button>
      {star && <button className="icon-btn" aria-label={fav ? 'Remove ' + f.name + ' from favorites' : 'Add ' + f.name + ' to favorites'} aria-pressed={fav} onClick={() => toggleFav(st, f.id)}>{fav ? <IoStar color="#F59E0B" /> : <IoStarOutline />}</button>}
    </div>
  );
}

export const matchFeatures = (list, q) => {
  const k = q.trim().toLowerCase(); if (!k) return [];
  return list.filter((f) => (f.name + ' ' + f.about).toLowerCase().includes(k));
};

// ---------- Feature Hub ----------
export function FeatureHub() {
  const s = useStore(); const user = me(s); const st = mySettings(s);
  const list = useMemo(() => available(user), [user?.cloud, user?.role]); // eslint-disable-line
  const [q, setQ] = useState('');
  const { recent, often } = useStats(list);
  const favs = favoritesOf(st).map((id) => list.find((f) => f.id === id)).filter(Boolean);
  const hits = matchFeatures(list, q);
  return (
    <div className="stack"><Head title="All features" />
      <label className="hub-search"><IoSearch /><input type="search" placeholder="Search features" aria-label="Search features" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      {q.trim() ? (hits.length ? <section className="card pad">{hits.map((f) => <Tile key={f.id} f={f} st={st} star />)}</section> : <Empty title="No feature found" text="Try another word, like “study”, “privacy” or “meeting”." />) : <>
        {favs.length > 0 && <section className="card pad"><h4 className="hub-h">Your favorites</h4>{favs.map((f) => <Tile key={f.id} f={f} st={st} star />)}</section>}
        {recent.length > 0 && <section className="card pad"><h4 className="hub-h">Recently used</h4>{recent.map((f) => <Tile key={f.id} f={f} st={st} star />)}</section>}
        {often.length > 0 && <section className="card pad"><h4 className="hub-h">Often used</h4>{often.map((f) => <Tile key={f.id} f={f} st={st} star />)}</section>}
        {CATS.map(([c, label]) => { const fs = list.filter((f) => f.cat === c); return fs.length ? <section className="card pad" key={c}><h4 className="hub-h">{label}</h4>{fs.map((f) => <Tile key={f.id} f={f} st={st} star />)}</section> : null; })}
        <small className="muted pad">Tap the star to pin a feature to your dashboard. Only features available to your account are shown.</small></>}
    </div>
  );
}

// ---------- Dashboard ----------
const DEFAULT_QUICK = ['messages', 'groups', 'assistant', 'saved'];
export function Dashboard() {
  const s = useStore(); const user = me(s); const st = mySettings(s);
  const list = useMemo(() => available(user), [user?.cloud, user?.role]); // eslint-disable-line
  const posts = s.posts.filter((p) => p.author === user.id).length;
  const friends = s.friends.filter((f) => (Array.isArray(f) ? f.includes(user.id) : f.a === user.id || f.b === user.id)).length;
  const groups = s.groups.filter((g) => (g.members || []).includes(user.id)).length;
  const reqs = s.requests.filter((r) => r.to === user.id).length;
  const unread = s.notifs.filter((n) => n.to === user.id && !n.read).length;
  const unreadChats = s.chats.filter((c) => (c.members || []).includes(user.id) && (c.unread || 0) > 0).length;
  const favs = favoritesOf(st).map((id) => list.find((f) => f.id === id)).filter(Boolean);
  const quick = (favs.length ? favs : DEFAULT_QUICK.map((id) => list.find((f) => f.id === id)).filter(Boolean)).slice(0, 8);
  const { recent, unused } = useStats(list);
  const mine = s.notifs.filter((n) => n.to === user.id).slice(0, 4);
  const sug = unused.slice(0, 3);
  const [hour] = useState(new Date().getHours());
  const hello = hour < 5 ? 'Good night' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  return (
    <div className="stack"><Head title="Dashboard" />
      <section className="card pad dash-me">
        <Avatar user={user} size={64} />
        <div className="grow"><small className="muted">{hello},</small><b style={{ display: 'block', fontSize: 18 }}>{user.name}</b><span className="muted">@{user.username}</span></div>
        <button className="btn ghost sm" onClick={() => go('#/profile/' + user.id)}><IoCreate /> Profile</button>
      </section>
      <section className="dash-stats">
        {[['Posts', posts, '#/profile/' + user.id], ['Friends', friends, '#/friends'], ['Groups', groups, '#/groups']].map(([l, n, to]) => <button key={l} className="card dash-stat" onClick={() => go(to)}><b>{n}</b><small>{l}</small></button>)}
      </section>
      {(reqs > 0 || unread > 0 || unreadChats > 0) && <section className="card pad"><h4 className="hub-h">Needs your attention</h4>
        {reqs > 0 && <button className="set-row" onClick={() => go('#/friends')}><span className="set-tx"><b>{reqs} friend request{reqs > 1 ? 's' : ''}</b></span></button>}
        {unread > 0 && <button className="set-row" onClick={() => go('#/notifications')}><span className="set-tx"><b>{unread} new notification{unread > 1 ? 's' : ''}</b></span></button>}
        {unreadChats > 0 && <button className="set-row" onClick={() => go('#/messenger')}><span className="set-tx"><b>{unreadChats} chat{unreadChats > 1 ? 's' : ''} with unread messages</b></span></button>}
      </section>}
      <section className="card pad"><div className="row gap"><h4 className="hub-h grow">Quick access</h4><button className="btn ghost sm" onClick={() => go('#/features')}>All features</button></div>
        <div className="dash-grid">{quick.map((f) => { const I = f.icon; return <button key={f.id} className="dash-q" onClick={() => go(f.to)}><span className="set-ic" style={{ background: f.color }}><I size={22} color="#fff" /></span><small>{f.name}</small></button>; })}</div>
        {!favs.length && <small className="muted">Pin your own favorites with the star in All features.</small>}
      </section>
      <section className="card pad"><h4 className="hub-h">Create</h4>
        <div className="dash-grid">{[['Post', 'post'], ['Photo', 'photo'], ['Story', 'story'], ['Poll', 'poll']].map(([l, k]) => <button key={k} className="dash-q" onClick={() => { window.__fzCreate = k; go('#/feed'); }}><span className="set-ic" style={{ background: '#1F4FE0' }}><IoCreate size={22} color="#fff" /></span><small>{l}</small></button>)}</div>
      </section>
      {mine.length > 0 && <section className="card pad"><div className="row gap"><h4 className="hub-h grow">Recent activity</h4><button className="btn ghost sm" onClick={() => go('#/notifications')}>See all</button></div>
        {mine.map((n) => <div key={n.id} className="person"><IoNotifications color="#8A99B8" /><span className="grow">{s.users[n.from]?.name || 'Someone'} · {String(n.type).replace(/_/g, ' ')}</span></div>)}</section>}
      {recent.length > 0 && <section className="card pad"><h4 className="hub-h">Continue where you left off</h4><div className="dash-grid">{recent.map((f) => { const I = f.icon; return <button key={f.id} className="dash-q" onClick={() => go(f.to)}><span className="set-ic" style={{ background: f.color }}><I size={22} color="#fff" /></span><small>{f.name}</small></button>; })}</div></section>}
      {user.cloud && <section className="card pad"><h4 className="hub-h">Privacy and security</h4>
        <button className="set-row" onClick={() => go('#/privacy-checkup')}><span className="set-tx"><b>Run Privacy Check</b><small>Review who can see and contact you</small></span></button>
        <button className="set-row" onClick={() => go('#/security')}><span className="set-tx"><b>Password & security</b><small>Two-step login, devices, login alerts</small></span></button></section>}
      {sug.length > 0 && <section className="card pad"><h4 className="hub-h">You have not tried yet</h4>{sug.map((f) => <Tile key={f.id} f={f} st={st} />)}<small className="muted">Suggested from the features you have not opened. Nothing is tracked outside this phone.</small></section>}
    </div>
  );
}

// ---------- Help assistant: answers come from the real feature list ----------
export const HELP = [
  ['make my account private', 'hide profile lock private', 'Lock your profile: Settings → Privacy → Public profile (turn off), or run Privacy Check.', '#/privacy-checkup'],
  ['secure my account', 'security two step 2fa password protect', 'Turn on two-step login and review your devices in Password & security.', '#/security'],
  ['change my password', 'password change', 'Settings → Accounts Center → Change password.', '#/settings/account'],
  ['create a group', 'group community make', 'Open Groups and tap Create.', '#/groups'],
  ['start group study', 'study group room class school', 'Create a School workspace in Workspace, invite classmates with the join code, then use Quizzes and the Study timer.', '#/work'],
  ['organize a company workspace', 'company team work project task meeting', 'Workspace → Create → Company. Add tasks, projects and meetings, and invite people with the join code.', '#/work'],
  ['find my saved posts', 'saved bookmark collection', 'Your saved posts are in Saved (also Menu → Saved).', '#/saved'],
  ['manage notifications', 'notification alert quiet badge', 'Settings → Notifications. You can switch categories off and set Quiet hours.', '#/settings/notifications'],
  ['block someone', 'block ban stop', 'Open their profile, tap ⋯ and choose Block. Manage blocked people in Settings → Privacy → Blocking.', '#/settings/privacy'],
  ['download my data', 'export download data information', 'Privacy Center → Download your information.', '#/privacy'],
  ['delete my account', 'delete remove account', 'Settings → Accounts Center → Delete account. You can deactivate temporarily instead.', '#/settings/account'],
  ['change text size', 'text size font large accessibility', 'Settings → Accessibility → Text size.', '#/settings/access'],
  ['see login activity', 'login activity devices sessions sign out', 'Password & security → Active sessions. You can sign out any other device.', '#/security'],
];
export const matchHelp = (q) => {
  const k = q.trim().toLowerCase(); if (!k) return [];
  const w = k.split(/\s+/).filter((x) => x.length > 2);
  return HELP.map((h) => ({ h, sc: w.filter((x) => (h[0] + ' ' + h[1]).includes(x)).length })).filter((x) => x.sc > 0).sort((a, b) => b.sc - a.sc).slice(0, 3).map((x) => x.h);
};
export function HelpAsk() {
  const [q, setQ] = useState(''); const hits = matchHelp(q);
  return (
    <section className="card pad stack"><b>Ask for help</b>
      <label className="hub-search"><IoSearch /><input type="search" placeholder="e.g. How do I make my account private?" aria-label="Ask for help" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      {q.trim() && !hits.length && <p className="muted">No exact answer. Try the AI Assistant: it can explain FYNZA features.</p>}
      {hits.map((h) => <div key={h[0]} className="faq"><b>{h[0][0].toUpperCase() + h[0].slice(1)}?</b><p className="muted">{h[2]}</p><button className="btn primary sm" onClick={() => go(h[3])}>Take me there</button></div>)}
      {q.trim() && !hits.length && <button className="btn sm" onClick={() => go('#/assistant')}>Open AI Assistant</button>}
    </section>
  );
}

// ---------- Optional first-time tour (skippable, can be opened again from Help) ----------
const TOUR = [
  ['Welcome to FYNZA', 'Post, chat, learn and work together in one app. This short tour takes less than a minute. You can skip it.', IoHome, '#2563EB'],
  ['Find any feature', 'Open Menu → All features, or search in the Search page. Pin your favorites with the star and they appear on your Dashboard.', IoSearch, '#7C3AED'],
  ['You control your privacy', 'Settings → Privacy Check walks you through who can see and contact you, in five short steps.', IoShieldCheckmark, '#16A34A'],
  ['Study and work', 'Workspace is for classes and companies: tasks, quizzes, meetings and announcements. The Study timer helps you focus.', IoBriefcase, '#0F766E'],
  ['AI Assistant', 'Ask for writing help, translations, study help or where to find a setting. You choose what to use. It never posts for you.', IoSparkles, '#7C3AED'],
];
export const openTour = () => window.dispatchEvent(new Event('fz-tour'));
export function Tour({ Sheet }) {
  const [i, setI] = useState(-1);
  useEffect(() => {
    let seen = true; try { seen = localStorage.getItem('fz_tour') === '1'; } catch (e) { seen = true; }
    if (!seen) setI(0);
    const h = () => setI(0); window.addEventListener('fz-tour', h); return () => window.removeEventListener('fz-tour', h);
  }, []);
  const close = () => { try { localStorage.setItem('fz_tour', '1'); } catch (e) { /* ignore */ } setI(-1); };
  if (i < 0) return null;
  const [t, d, I, c] = TOUR[i];
  return (
    <Sheet title={t} onClose={close}>
      <div style={{ textAlign: 'center', padding: '8px 4px' }}>
        <span className="set-ic" style={{ background: c, width: 64, height: 64, borderRadius: 20, display: 'inline-grid', placeItems: 'center' }}><I size={32} color="#fff" /></span>
        <p style={{ margin: '14px 0' }}>{d}</p>
        <div className="muted" style={{ marginBottom: 10 }}>{i + 1} of {TOUR.length}</div>
        <div className="row gap" style={{ justifyContent: 'center' }}>
          <button className="btn ghost" onClick={close}>Skip</button>
          {i < TOUR.length - 1 ? <button className="btn primary" onClick={() => setI(i + 1)}>Next</button> : <button className="btn primary" onClick={() => { close(); go('#/features'); }}>Explore features</button>}
        </div>
      </div>
    </Sheet>
  );
}
