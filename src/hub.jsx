import { t } from './i18n.js';
import { useEffect, useMemo, useState } from 'react';
import {
  IoHome, IoPeople, IoPlayCircle, IoChatbubbleOutline, IoSparkles, IoBookmark, IoImages, IoBriefcase, IoTime, IoCalendar, IoFlag, IoStatsChart,
  IoShieldCheckmark, IoLockClosed, IoSettings, IoHelpCircle, IoEye, IoList, IoPeopleCircle, IoSearch, IoStar, IoStarOutline, IoCreate, IoNotifications, IoRocket, IoStorefront, IoAdd, IoSchool, IoHardwareChip, IoVideocam, IoSettingsSharp, IoCheckmarkCircle, IoCompass, IoChevronForward,
} from 'react-icons/io5';
import { useStore, me, mySettings, updateSettings } from './store.js';
import { Avatar, go, Empty, toast } from './ui.jsx';
import { Head } from './more.jsx';

// ---------- Feature directory: every entry opens a page that really exists ----------
export const CAT_ICON = { social: [IoPeople, '#1F5FE0'], edu: [IoSchool, '#0B5BD3'], work: [IoBriefcase, '#EA7B1E'], ai: [IoHardwareChip, '#6D3AE0'], media: [IoVideocam, '#E8195A'], events: [IoCalendar, '#16A34A'], groups: [IoPeopleCircle, '#5B3FD0'], safe: [IoSettingsSharp, '#1E2A4A'], fav: [IoStar, '#F5A300'], rec: [IoTime, '#0757F5'] };
export const CATS = [
  ['social', 'Social', 'Connect with people, build your network', 'c-social'], ['edu', 'Education', 'Learn, grow and explore knowledge', 'c-edu'],
  ['work', 'Business & Work', 'Work smarter, achieve more', 'c-work'], ['ai', 'AI Assistant', 'Get smart help with AI technology', 'c-ai'],
  ['media', 'Media & Entertainment', 'Watch, create and enjoy content', 'c-media'], ['events', 'Events & Meetings', 'Join events and meetings easily', 'c-events'],
  ['groups', 'Groups & Community', 'Join groups and be part of community', 'c-groups'], ['safe', 'Settings & More', 'Manage your account and more options', 'c-safe'],
];
// cloud: needs an online account. staff: admin/moderator/support only.
export const FEATURES = [
  { id: 'feed', name: 'News feed', cat: 'social', icon: IoHome, color: '#2563EB', to: '#/feed', about: 'Posts from friends and people you follow. Switch between Smart, Latest, Friends and Following.' },
  { id: 'friends', name: 'Friends', cat: 'social', icon: IoPeople, color: '#0891B2', to: '#/friends', about: 'Friend requests, people you may know and your friends list.' },
  { id: 'reels', name: 'Reels', cat: 'media', icon: IoPlayCircle, color: '#EA580C', to: '#/reels', about: 'Short videos to watch and share.' },
  { id: 'events', name: 'Events', cat: 'events', icon: IoCalendar, color: '#F59E0B', to: '#/events', about: 'Create and join events with friends or groups.' },
  { id: 'memories', name: 'Memories', cat: 'media', icon: IoTime, color: '#8B5CF6', to: '#/memories', about: 'Posts you shared on this day in earlier years.' },
  { id: 'challenges', name: 'Challenges', cat: 'media', icon: IoSparkles, color: '#D97706', to: '#/challenges', cloud: true, about: 'Join a hashtag challenge or start your own.' },
  { id: 'saved', name: 'Saved', cat: 'social', icon: IoBookmark, color: '#4F46E5', to: '#/saved', about: 'Posts you saved, grouped in collections.' },
  { id: 'messages', name: 'Messages', cat: 'social', icon: IoChatbubbleOutline, color: '#7C3AED', to: '#/messenger', about: 'Private chats and group chats with voice, photos, folders and disappearing messages.' },
  { id: 'closefriends', name: 'Close friends', cat: 'social', icon: IoPeople, color: '#16A34A', to: '#/close-friends', cloud: true, about: 'A smaller list for sharing stories privately.' },
  { id: 'assistant', name: 'AI Assistant', cat: 'ai', icon: IoSparkles, color: '#7C3AED', to: '#/assistant', cloud: true, about: 'Ask questions, get writing help, summaries, translations and study help.' },
  { id: 'helpnet', name: 'Community help', cat: 'social', icon: IoHelpCircle, color: '#0891B2', to: '#/community/help', cloud: true, about: 'Ask the community for help and answer others. Mark the best answer as solved.' },
  { id: 'decisions', name: 'Community decisions', cat: 'groups', icon: IoCheckmarkCircle, color: '#16A34A', to: '#/community/decision', cloud: true, about: 'Start a vote. The result and the person responsible are recorded.' },
  { id: 'cprojects', name: 'Community projects', cat: 'groups', icon: IoBriefcase, color: '#EA7B1E', to: '#/community/project', cloud: true, about: 'Start a project, let others join and post progress updates.' },
  { id: 'portfolio', name: 'Digital portfolio', cat: 'media', icon: IoImages, color: '#6D3AE0', to: '#/community/portfolio', cloud: true, about: 'Show your work with links. Choose public or private for each item.' },
  { id: 'collab', name: 'Creator collab', cat: 'media', icon: IoPeople, color: '#E8195A', to: '#/community/collab', cloud: true, about: 'Find people to create with. Contributors are listed with credit.' },
  { id: 'interests', name: 'Interest communities', cat: 'groups', icon: IoSearch, color: '#5B3FD0', to: '#/interests', cloud: true, about: 'Pick your interests and find public groups about them.' },
  { id: 'timeline', name: 'Memory timeline', cat: 'media', icon: IoTime, color: '#8B5CF6', to: '#/timeline', about: 'Your own posts, grouped by year and month.' },
  { id: 'world', name: 'World Tour', cat: 'media', icon: IoRocket, color: '#0891B2', to: '#/world', about: 'Countries, cities, maps, weather, holidays, trip planner, budget and travel journal, with live sources.' },
  { id: 'knowledge', name: 'Knowledge hub', cat: 'edu', icon: IoSchool, color: '#0B5BD3', to: '#/learn', about: 'One place for learning: tutor, paths, research, study rooms, quizzes and Q&A.' },
  { id: 'paths', name: 'Learning paths', cat: 'edu', icon: IoRocket, color: '#16A34A', to: '#/learn/paths', about: 'Make a beginner-to-advanced study plan with AI and tick off each step.' },
  { id: 'research', name: 'Research center', cat: 'edu', icon: IoSearch, color: '#6D3AE0', to: '#/learn/research', about: 'Find real scientific papers with authors, year and DOI link (OpenAlex).' },
  { id: 'debate', name: 'Debate arena', cat: 'edu', icon: IoChatbubbleOutline, color: '#E11D48', to: '#/community/debate', cloud: true, about: 'Argue For or Against a question, respectfully.' },
  { id: 'skills', name: 'Skill exchange', cat: 'edu', icon: IoPeople, color: '#0891B2', to: '#/community/skill', cloud: true, about: 'Offer a skill you can teach or ask for one you want to learn.' },
  { id: 'life', name: 'My life tools', cat: 'work', icon: IoCreate, color: '#EA7B1E', to: '#/life', about: 'Journal, planner, goals and habits, recipes, family circle, resume, decision guide, mind map, drawing and AI business helpers.' },
  { id: 'tools', name: 'Smart tools', cat: 'work', icon: IoHardwareChip, color: '#475569', to: '#/tools', about: 'Calculator, unit converter, password tool, world clock, QR scanner, notes and calendar.' },
  { id: 'explore', name: 'Explore FYNZA', cat: 'social', icon: IoCompass, color: '#0B5BD3', to: '#/explore', about: 'A guided tour of every feature, area by area, with a button to open each one. Your progress is saved.' },
  { id: 'universe', name: 'Feature Universe', cat: 'ai', icon: IoRocket, color: '#6D3AE0', to: '#/universe', about: 'See every feature with its real status: Available, In development, Planned or Unavailable.' },
  { id: 'requests', name: 'Feature requests', cat: 'ai', icon: IoCreate, color: '#EA7B1E', to: '#/community/request', cloud: true, about: 'Suggest features and vote “I want this too”.' },
  { id: 'rooms', name: 'Study rooms', cat: 'edu', icon: IoPeopleCircle, color: '#0B5BD3', to: '#/rooms', cloud: true, about: 'Study together: see who is focusing and chat in a room.' },
  { id: 'studytimer', name: 'Study timer', cat: 'edu', icon: IoTime, color: '#7C3AED', to: '#/study', about: 'Focus and break timer that tracks your study time on this phone.' },
  { id: 'school', name: 'School workspace', cat: 'edu', icon: IoBriefcase, color: '#0F766E', to: '#/work', cloud: true, about: 'Classes with announcements, assignments, quizzes, attendance and notes.' },
  { id: 'company', name: 'Company workspace', cat: 'work', icon: IoBriefcase, color: '#0F766E', to: '#/work', cloud: true, about: 'Teams with tasks, projects, meetings, announcements and roles.' },
  { id: 'meetings', name: 'Meetings', cat: 'events', icon: IoCalendar, color: '#16A34A', to: '#/work', cloud: true, about: 'Schedule meetings with agenda, shared notes and action items.' },
  { id: 'groups', name: 'Groups', cat: 'groups', icon: IoPeopleCircle, color: '#2563EB', to: '#/groups', about: 'Find, create and manage groups and communities.' },
  { id: 'pages', name: 'Pages', cat: 'groups', icon: IoFlag, color: '#E11D48', to: '#/pages', about: 'Pages for brands, creators and organisations.' },
  { id: 'creator', name: 'Creator dashboard', cat: 'media', icon: IoStatsChart, color: '#0EA5E9', to: '#/studio', about: 'Insights, best time to post and your content calendar.' },
  { id: 'library', name: 'Media library', cat: 'media', icon: IoImages, color: '#0EA5E9', to: '#/library', cloud: true, about: 'Your photos and videos in one place.' },
  { id: 'archive', name: 'Story archive', cat: 'media', icon: IoTime, color: '#F97316', to: '#/archive', cloud: true, about: 'Your old stories, kept privately.' },
  { id: 'activity', name: 'Activity log', cat: 'safe', icon: IoList, color: '#64748B', to: '#/activity', about: 'Everything you have done on FYNZA.' },
  { id: 'market', name: 'Marketplace', cat: 'work', icon: IoStorefront, color: '#0891B2', to: '#/market', about: 'Buying and selling. Coming soon in future.' },
  { id: 'settings', name: 'Settings', cat: 'safe', icon: IoSettings, color: '#475569', to: '#/settings', about: 'Account, privacy, security, notifications and preferences.' },
  { id: 'privacycheck', name: 'Privacy Check', cat: 'safe', icon: IoShieldCheckmark, color: '#16A34A', to: '#/privacy-checkup', about: 'A guided review of who can see and contact you.' },
  { id: 'privacy', name: 'Privacy Center', cat: 'safe', icon: IoLockClosed, color: '#0A3DC4', to: '#/privacy', about: 'Your privacy controls and data in one place.' },
  { id: 'security', name: 'Password & security', cat: 'safe', icon: IoLockClosed, color: '#00A86B', to: '#/security', cloud: true, about: 'Login code by e-mail, devices, login alerts and sessions.' },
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
const QUICK_DEFAULT = ['feed', 'friends', 'reels', 'groups', 'events', 'saved'];
export function FeatureHub() {
  const s = useStore(); const user = me(s); const st = mySettings(s);
  const list = useMemo(() => available(user), [user?.cloud, user?.role]); // eslint-disable-line
  const [q, setQ] = useState(''); const [cat, setCat] = useState(null); const [view, setView] = useState(null);
  const { recent, often } = useStats(list);
  const favs = favoritesOf(st).map((id) => list.find((f) => f.id === id)).filter(Boolean);
  const quick = (favs.length ? favs : QUICK_DEFAULT.map((id) => list.find((f) => f.id === id)).filter(Boolean)).slice(0, 6);
  const hits = matchFeatures(list, q);
  const C = CATS.find((c) => c[0] === cat);
  const back = () => { setCat(null); setView(null); };
  const showList = (title, arr, empty) => <div className="stack"><button className="btn ghost sm hub-backbtn" onClick={back}>← All features</button><section className="card pad"><h4 className="hub-h">{title}</h4>{arr.length ? arr.map((f) => <Tile key={f.id} f={f} st={st} star />)  : <small className="muted">{empty}</small>}</section></div>;
  return (
    <div className="stack hub-page">
      <div className="hub-hero"><button className="icon-btn" aria-label="Back" onClick={() => window.history.back()}>←</button>
        <div className="grow"><h2>{t('All features')}</h2><p>Discover and explore all amazing features</p></div><span className="hub-star" aria-hidden="true"><IoStar size={40} color="#fff" /></span></div>
      <label className="hub-search"><IoSearch /><input type="search" placeholder={t('Search features...')} aria-label="Search features" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      {q.trim() ? (hits.length ? <section className="card pad">{hits.map((f) => <Tile key={f.id} f={f} st={st} star />)}</section> : <Empty title="No feature found" text="Try another word, like “study”, “privacy” or “meeting”." />)
        : C ? showList(C[1], list.filter((f) => f.cat === cat), 'Nothing here for your account yet.')
        : view === 'fav' ? showList('Your Favorites', favs, 'Tap the star next to any feature to pin it here.')
        : view === 'recent' ? showList('Recently Used', [...recent, ...often.filter((f) => !recent.includes(f))], 'Features you open will show up here.')
        : view === 'all' ? showList('All features', list, '')
        : <>
        <ExploreCard />
        <section className="card pad hub-quick"><div className="row gap"><h4 className="hub-h grow">🔥 {t('Quick Access')}</h4><button className="btn ghost sm" onClick={() => setView('all')}>See All ›</button></div>
          <div className="hub-qrow">{quick.map((f) => { const I = f.icon; return <button key={f.id} className="hub-qi" onClick={() => go(f.to)}><I size={26} color={f.color} /><small>{f.name}</small></button>; })}</div></section>
        <h4 className="hub-cath">{t('Feature Categories')}</h4>
        <div className="hub-cats">{CATS.map(([c, label, sub, cls]) => { const n = list.filter((f) => f.cat === c).length; return n ? <button key={c} className={'hub-cat ' + cls} onClick={() => setCat(c)}>{(() => { const [CI, cc] = CAT_ICON[c]; return <CI className="hub-cat-ic" size={28} color={cc} />; })()}<span className="hub-cat-t"><b>{t(label)}</b><small>{sub}</small></span><span className="hub-cat-go">›</span></button> : null; })}</div>
        <div className="hub-cats">
          <button className="hub-cat c-fav" onClick={() => setView('fav')}><IoStar className="hub-cat-ic" size={34} color="#F5A300" /><span className="hub-cat-t"><b>{t('Your Favorites')}</b><small>Quick access to your favorite features</small></span><span className="hub-cat-go">›</span></button>
          <button className="hub-cat c-rec" onClick={() => setView('recent')}><IoTime className="hub-cat-ic" size={34} color="#0757F5" /><span className="hub-cat-t"><b>{t('Recently Used')}</b><small>Continue where you left off</small></span><span className="hub-cat-go">›</span></button>
        </div>
        <div className="hub-banner"><span className="grow"><b>Explore More with FYNZA</b><small>A smarter, more connected social experience</small></span><button onClick={() => setView('all')}>Start Exploring ›</button></div>
        <small className="muted pad">Tap the star on any feature to pin it to your Quick Access. Only features available to your account are shown.</small></>}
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
  const myPosts = s.posts.filter((p) => p.author === user.id);
  const rxN = myPosts.reduce((n, p) => n + Object.keys(p.reactions || {}).length, 0);
  const cmN = myPosts.reduce((n, p) => n + (p.comments || []).length, 0);
  const [tab, setTab] = useState('recent');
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
    <div className="stack"><Head title="My Dashboard" />
      <div className="dash-hero">
        <div className="dash-hello"><b>Welcome back, {user.name.split(' ')[0]}!</b><small>Keep creating, connecting and growing.</small></div>
        <div className="dash-me"><Avatar user={user} size={60} /><div className="grow"><b>{user.name}</b><span>@{user.username}</span></div><button className="dash-view" onClick={() => go('#/profile/' + user.id)}>View Profile ›</button></div>
      </div>
      <button className="hub-search" onClick={() => go('#/command')} style={{ textAlign: 'left', color: 'var(--muted)', font: 'inherit' }}><IoSearch /> Command Center — type what you want to do</button>
      <section className="dash-stats4">
        {[['Posts', posts, '#/profile/' + user.id], ['Friends', friends, '#/friends'], ['Groups', groups, '#/groups'], ['Reactions', rxN, '#/studio'], ['Comments', cmN, '#/studio']].slice(0, 4).map(([l, n, to]) => <button key={l} className="dash-s4" onClick={() => go(to)}><b>{n}</b><small>{l}</small></button>)}
      </section>
      <section className="card pad"><div className="row gap"><h4 className="hub-h grow">Quick Actions</h4><button className="btn ghost sm" onClick={() => go('#/features')}>See All ›</button></div>
        <div className="dash-grid5">{[['Create Post', IoCreate, () => { window.__fzCreate = 'post'; go('#/feed'); }], ['Start Story', IoAdd, () => { window.__fzCreate = 'story'; go('#/feed'); }], ['Join Group', IoPeopleCircle, () => go('#/groups')], ['Meetings', IoCalendar, () => go(user.cloud ? '#/work' : '#/events')], ['AI Assistant', IoSparkles, () => go(user.cloud ? '#/assistant' : '#/help')]].map(([l, I, fn]) => <button key={l} className="dash-qa" onClick={fn}><I size={22} /><small>{l}</small></button>)}</div>
      </section>
      {(reqs > 0 || unread > 0 || unreadChats > 0) && <section className="card pad"><h4 className="hub-h">Needs your attention</h4>
        {reqs > 0 && <button className="set-row" onClick={() => go('#/friends')}><span className="set-tx"><b>{reqs} friend request{reqs > 1 ? 's' : ''}</b></span></button>}
        {unread > 0 && <button className="set-row" onClick={() => go('#/notifications')}><span className="set-tx"><b>{unread} new notification{unread > 1 ? 's' : ''}</b></span></button>}
        {unreadChats > 0 && <button className="set-row" onClick={() => go('#/messenger')}><span className="set-tx"><b>{unreadChats} chat{unreadChats > 1 ? 's' : ''} with unread messages</b></span></button>}
      </section>}
      <section className="card pad"><div className="row gap"><h4 className="hub-h grow">Your favorites</h4><button className="btn ghost sm" onClick={() => go('#/features')}>All features ›</button></div>
        <div className="dash-grid">{quick.map((f) => { const I = f.icon; return <button key={f.id} className="dash-q" onClick={() => go(f.to)}><span className="set-ic" style={{ background: f.color }}><I size={22} color="#fff" /></span><small>{f.name}</small></button>; })}</div>
        {!favs.length && <small className="muted">Pin your own favorites with the star in All features.</small>}
      </section>
      <section className="card pad"><h4 className="hub-h">Your Activity</h4>
        <div className="dash-tabs">{[['recent', 'Recent'], ['posts', 'Posts'], ['comments', 'Comments'], ['reactions', 'Reactions']].map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>
        {tab === 'recent' && (mine.length ? mine.map((n) => <div key={n.id} className="person"><IoNotifications color="#8A99B8" /><span className="grow">{s.users[n.from]?.name || 'Someone'} · {String(n.type).replace(/_/g, ' ')}</span></div>) : <small className="muted">Nothing yet.</small>)}
        {tab === 'posts' && (myPosts.length ? myPosts.slice(0, 5).map((p) => <button key={p.id} className="set-row" onClick={() => go('#/post/' + p.id)}><span className="set-tx"><b>{(p.text || 'Photo/video post').slice(0, 60)}</b><small>{Object.keys(p.reactions || {}).length} reactions · {(p.comments || []).length} comments</small></span></button>) : <small className="muted">You have not posted yet.</small>)}
        {tab === 'comments' && (() => { const c = s.posts.flatMap((p) => (p.comments || []).filter((x) => x.author === user.id).map((x) => ({ ...x, pid: p.id }))).slice(0, 5); return c.length ? c.map((x) => <button key={x.id} className="set-row" onClick={() => go('#/post/' + x.pid)}><span className="set-tx"><b>{String(x.text).slice(0, 60)}</b></span></button>) : <small className="muted">No comments yet.</small>; })()}
        {tab === 'reactions' && (() => { const r = s.posts.filter((p) => p.reactions && p.reactions[user.id]).slice(0, 5); return r.length ? r.map((p) => <button key={p.id} className="set-row" onClick={() => go('#/post/' + p.id)}><span className="set-tx"><b>{p.reactions[user.id]} · {(p.text || 'Post').slice(0, 50)}</b></span></button>) : <small className="muted">No reactions yet.</small>; })()}
      </section>
      {recent.length > 0 && <section className="card pad"><h4 className="hub-h">Continue where you left off</h4><div className="dash-grid">{recent.map((f) => { const I = f.icon; return <button key={f.id} className="dash-q" onClick={() => go(f.to)}><span className="set-ic" style={{ background: f.color }}><I size={22} color="#fff" /></span><small>{f.name}</small></button>; })}</div></section>}
      {user.cloud && <section className="card pad"><h4 className="hub-h">Privacy and security</h4>
        <button className="set-row" onClick={() => go('#/privacy-checkup')}><span className="set-tx"><b>Run Privacy Check</b><small>Review who can see and contact you</small></span></button>
        <button className="set-row" onClick={() => go('#/security')}><span className="set-tx"><b>Password & security</b><small>Login code, devices, login alerts</small></span></button></section>}
      {sug.length > 0 && <section className="card pad"><h4 className="hub-h">You have not tried yet</h4>{sug.map((f) => <Tile key={f.id} f={f} st={st} />)}<small className="muted">Suggested from the features you have not opened. Nothing is tracked outside this phone.</small></section>}
    </div>
  );
}

// ---------- Help assistant: answers come from the real feature list ----------
export const HELP = [
  ['make my account private', 'hide profile lock private', 'Lock your profile: Settings → Privacy → Public profile (turn off), or run Privacy Check.', '#/privacy-checkup'],
  ['secure my account', 'security login code email password protect', 'Use a long password and review your devices in Password & security.', '#/security'],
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

// ---------- Explore FYNZA (#/explore): guided tour of every feature, area by area ----------
const exploreAreas = (user) => CATS.map(([c, label, sub]) => ({ c, label, sub, items: FEATURES.filter((f) => f.cat === c && f.id !== 'explore' && (!f.staff || ['admin', 'moderator', 'support'].includes(user?.role))) })).filter((a) => a.items.length);
const doneOf = (st) => (st.exploreDone && typeof st.exploreDone === 'object' && !Array.isArray(st.exploreDone) ? st.exploreDone : {});
function ExploreCard() {
  const s = useStore(); const user = me(s); const st = mySettings(s);
  const areas = exploreAreas(user); const n = areas.filter((a) => doneOf(st)[a.c]).length;
  return (
    <button className="card pad ex-card" onClick={() => go('#/explore')} aria-label="Open Explore FYNZA, the guided tour">
      <span className="set-ic" style={{ background: '#0B5BD3' }}><IoCompass size={22} color="#fff" /></span>
      <span className="set-tx"><b>Explore FYNZA</b><small>{n >= areas.length ? 'You explored every area. Tap to look again.' : n ? n + ' of ' + areas.length + ' areas explored. Tap to continue.' : 'Take a guided tour of everything you can do here.'}</small></span>
      <IoChevronForward color="#8A99B8" />
    </button>
  );
}
let exStep = -1;
export function Explore() {
  const s = useStore(); const user = me(s); const st = mySettings(s);
  const areas = exploreAreas(user); const done = doneOf(st);
  const [step, setStep0] = useState(exStep); // -1 = overview, 0.. = one area at a time (kept when you open a feature and come back)
  const setStep = (v) => { exStep = v; setStep0(v); };
  const n = areas.filter((a) => done[a.c]).length; const total = areas.length;
  const use = readUse(); const total_feat = areas.reduce((x, a) => x + a.items.length, 0); const tried = areas.reduce((x, a) => x + a.items.filter((f) => use[f.id]).length, 0);
  const mark = (c) => { if (!done[c]) updateSettings({ exploreDone: { ...done, [c]: true } }); };
  const first = Math.max(0, areas.findIndex((a) => !done[a.c]));
  const Card = ({ f }) => {
    const I = f.icon; const locked = f.cloud && !user?.cloud;
    return (
      <div className="hub-tile">
        <button className="hub-open" disabled={locked} onClick={() => go(f.to)} aria-label={'Open ' + f.name}>
          <span className="set-ic" style={{ background: f.color }}><I size={20} color="#fff" /></span>
          <span className="set-tx"><b>{f.name}{use[f.id] && <span className="ex-done"> ✓ tried</span>}</b><small>{f.about}</small>{locked && <small className="ex-tag">Needs an online account</small>}</span>
        </button>
      </div>
    );
  };
  if (step >= 0 && areas[step]) {
    const a = areas[step]; const last = step === areas.length - 1;
    return (
      <div className="stack hub-page">
        <div className="hub-hero"><button className="icon-btn" aria-label="Back to overview" onClick={() => setStep(-1)}>←</button>
          <div className="grow"><h2>{a.label}</h2><p>{a.sub}</p></div><span className="hub-star" aria-hidden="true"><IoCompass size={40} color="#fff" /></span></div>
        <div className="muted" style={{ textAlign: 'center' }}>Step {step + 1} of {total}</div>
        <div className="ex-bar" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={step + 1}><i style={{ width: ((step + 1) / total) * 100 + '%' }} /></div>
        <section className="card pad">{a.items.map((f) => <Card key={f.id} f={f} />)}</section>
        <div className="row gap" style={{ justifyContent: 'space-between' }}>
          <button className="btn ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>← Back</button>
          {last ? <button className="btn primary" onClick={() => { mark(a.c); setStep(-1); toast('Tour complete. You can open any feature again from here.'); }}>Finish</button>
            : <button className="btn primary" onClick={() => { mark(a.c); setStep(step + 1); window.scrollTo(0, 0); }}>Next →</button>}
        </div>
      </div>
    );
  }
  return (
    <div className="stack hub-page">
      <div className="hub-hero"><button className="icon-btn" aria-label="Back" onClick={() => window.history.back()}>←</button>
        <div className="grow"><h2>Explore FYNZA</h2><p>A guided tour of everything you can do</p></div><span className="hub-star" aria-hidden="true"><IoCompass size={40} color="#fff" /></span></div>
      <section className="card pad">
        <b>{n >= total ? 'You explored every area.' : n ? 'You explored ' + n + ' of ' + total + ' areas.' : 'Start here. It takes about two minutes.'}</b>
        <div className="ex-bar" style={{ margin: '10px 0' }} role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={n}><i style={{ width: (n / total) * 100 + '%' }} /></div>
        <small className="muted">{tried} of {total_feat} features opened on this phone. Each step shows what a feature does and has a button to open it.</small>
        <div className="row gap" style={{ marginTop: 12 }}>
          <button className="btn primary" onClick={() => setStep(n >= total ? 0 : first)}>{n >= total ? 'Take the tour again' : n ? 'Continue the tour' : 'Start the guided tour'}</button>
          <button className="btn ghost" onClick={() => go('#/features')}>All features</button>
        </div>
      </section>
      <section className="card pad">
        <h4 className="hub-h">Areas</h4>
        {areas.map((a, i) => { const [CI, cc] = CAT_ICON[a.c] || [IoCompass, '#0B5BD3']; return (
          <button key={a.c} className="set-row" onClick={() => setStep(i)}>
            <span className="set-ic" style={{ background: cc }}><CI size={20} color="#fff" /></span>
            <span className="set-tx"><b>{a.label}{done[a.c] && <span className="ex-done"> ✓ explored</span>}</b><small>{a.sub} · {a.items.length} features</small></span>
            <IoChevronForward color="#8A99B8" />
          </button>); })}
      </section>
      <section className="card pad">
        <h4 className="hub-h">More ways to find things</h4>
        <button className="set-row" onClick={() => go('#/command')}><span className="set-tx"><b>Command Center</b><small>Type what you want to do and tap to go.</small></span><IoChevronForward color="#8A99B8" /></button>
        <button className="set-row" onClick={() => go('#/universe')}><span className="set-tx"><b>Feature Universe</b><small>Every feature with its honest status: Available, In development, Planned or Unavailable.</small></span><IoChevronForward color="#8A99B8" /></button>
        {user?.cloud && <button className="set-row" onClick={() => go('#/community/request')}><span className="set-tx"><b>Suggest a feature</b><small>Tell us what to build next and vote “I want this too”.</small></span><IoChevronForward color="#8A99B8" /></button>}
        <button className="set-row" onClick={() => openTour()}><span className="set-tx"><b>Replay the welcome tour</b><small>The short first-time introduction.</small></span><IoChevronForward color="#8A99B8" /></button>
      </section>
    </div>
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
          {i < TOUR.length - 1 ? <button className="btn primary" onClick={() => setI(i + 1)}>Next</button> : <button className="btn primary" onClick={() => { close(); go('#/explore'); }}>Explore FYNZA</button>}
        </div>
      </div>
    </Sheet>
  );
}

// ---------- Command Center (#/command): type what you want, tap to go ----------
export function CommandCenter() {
  const s = useStore(); const user = me(s);
  const list = useMemo(() => available(user), [user?.cloud, user?.role]); // eslint-disable-line
  const [q, setQ] = useState('');
  const actions = [['Create a post', () => { window.__fzCreate = 'post'; go('#/feed'); }], ['Create a story', () => { window.__fzCreate = 'story'; go('#/feed'); }], ['Open my profile', () => go('#/profile/' + user.id)], ['Run Privacy Check', () => go('#/privacy-checkup')], ['Change settings', () => go('#/settings')], ['Ask the help assistant', () => go('#/help')]];
  const t = q.trim().toLowerCase();
  const acts = t ? actions.filter(([l]) => l.toLowerCase().includes(t)) : actions;
  const feats = t ? matchFeatures(list, q).slice(0, 8) : [];
  return (
    <div className="stack">
      <Head title="Command Center" />
      <label className="hub-search"><IoSearch /><input autoFocus type="search" placeholder="What do you want to do?" aria-label="Command" value={q} onChange={(e) => setQ(e.target.value)} /></label>
      <section className="card pad"><h4 className="hub-h">Actions</h4>{acts.length ? acts.map(([l, fn]) => <button key={l} className="set-row" onClick={fn}><span className="set-tx"><b>{l}</b></span><span className="hub-cat-go">›</span></button>) : <small className="muted">No action matches.</small>}</section>
      {t && <section className="card pad"><h4 className="hub-h">Features</h4>{feats.length ? feats.map((f) => <Tile key={f.id} f={f} st={mySettings(s)} />) : <small className="muted">No feature matches. Try the help assistant.</small>}</section>}
      {t && matchHelp(q).length > 0 && <section className="card pad"><h4 className="hub-h">Help</h4>{matchHelp(q).slice(0, 3).map((h) => <div key={h[0]}><b>{h[0]}</b><p className="muted">{h[2]}</p></div>)}</section>}
    </div>
  );
}

// Small "related" chips shown on a screen (only features this account can use)
export function Related({ ids }) {
  const s = useStore(); const user = me(s);
  const list = available(user).filter((f) => ids.includes(f.id));
  if (!list.length) return null;
  return <div className="rel-row" aria-label="Related features">{list.map((f) => { const I = f.icon; return <button key={f.id} className="rel-chip" onClick={() => go(f.to)}><I size={16} color={f.color} /> {f.name}</button>; })}</div>;
}
