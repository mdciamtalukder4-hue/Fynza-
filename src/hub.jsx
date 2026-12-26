import { t } from './i18n.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  IoHome, IoPeople, IoPlayCircle, IoChatbubbleOutline, IoSparkles, IoBookmark, IoImages, IoBriefcase, IoTime, IoCalendar, IoFlag, IoStatsChart,
  IoShieldCheckmark, IoLockClosed, IoSettings, IoHelpCircle, IoEye, IoList, IoPeopleCircle, IoSearch, IoStar, IoStarOutline, IoCreate, IoNotifications, IoRocket, IoStorefront, IoAdd, IoSchool, IoHardwareChip, IoVideocam, IoSettingsSharp, IoCheckmarkCircle, IoCompass, IoChevronForward,
} from 'react-icons/io5';
import { useStore, me, mySettings, updateSettings } from './store.js';
import { Avatar, go, Empty, toast } from './ui.jsx';
import { Head } from './more.jsx';
import { startSpotlight } from './spotlight.jsx';
import { callFunction } from './supabase.js';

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
  { id: 'sciencelab', name: 'Interactive Science Lab', cat: 'edu', icon: IoRocket, color: '#0891B2', to: '#/lab/science', about: 'Six experiments with real formulas: projectile, pendulum, circuit, sound, gas law and pH.' },
  { id: 'slides', name: 'Presentation Studio', cat: 'edu', icon: IoImages, color: '#E8195A', to: '#/lab/slides', about: 'Make slides, present them full screen and save them as a PDF. Stored on this phone.' },
  { id: 'infographic', name: 'Infographic Studio', cat: 'edu', icon: IoStatsChart, color: '#F59E0B', to: '#/lab/infographic', about: 'Turn your own numbers into a bar chart, pie chart, big numbers or steps picture.' },
  { id: 'worldtimeline', name: 'World Timeline', cat: 'edu', icon: IoTime, color: '#6D3AE0', to: '#/lab/timeline', about: 'Well-known events from 3200 BCE to 2020, with search, topics and a link to check each one.' },
  { id: 'courses', name: 'Community courses', cat: 'edu', icon: IoSchool, color: '#0B5BD3', to: '#/hub/courses', cloud: true, about: 'Members teach with lessons. Enrol and tick lessons off. Made by members, not checked by FYNZA.' },
  { id: 'bookclub', name: 'Book club', cat: 'edu', icon: IoBookmark, color: '#E8195A', to: '#/hub/bookclubs', cloud: true, about: 'Start or join a club that reads one book together, with a plan and a talk thread.' },
  { id: 'boards', name: 'Collaboration boards', cat: 'work', icon: IoList, color: '#0F766E', to: '#/hub/boards', cloud: true, about: 'Boards with 2 to 5 columns and cards. Add cards and move them with your team or friends.' },
  { id: 'experts', name: 'Expert directory', cat: 'edu', icon: IoStar, color: '#F59E0B', to: '#/hub/experts', cloud: true, about: 'Members list what they are good at and others endorse them. Self-declared, not verified by FYNZA.' },
  { id: 'debate', name: 'Debate arena', cat: 'edu', icon: IoChatbubbleOutline, color: '#E11D48', to: '#/community/debate', cloud: true, about: 'Argue For or Against a question, respectfully.' },
  { id: 'skills', name: 'Skill exchange', cat: 'edu', icon: IoPeople, color: '#0891B2', to: '#/community/skill', cloud: true, about: 'Offer a skill you can teach or ask for one you want to learn.' },
  { id: 'life', name: 'My life tools', cat: 'work', icon: IoCreate, color: '#EA7B1E', to: '#/life', about: 'Journal, planner, goals and habits, recipes, family circle, resume, decision guide, mind map, drawing and AI business helpers.' },
  { id: 'tools', name: 'Smart tools', cat: 'work', icon: IoHardwareChip, color: '#475569', to: '#/tools', about: 'Calculator, unit converter, password tool, world clock, QR scanner, notes and calendar.' },
  { id: 'explore', name: 'Fynza Features Explore', cat: 'social', icon: IoCompass, color: '#0B5BD3', to: '#/explore', about: 'A guided tour that lights up the real buttons on the real screens, explains what each one does and how to use it, with short demo videos.' },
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
// Remember where you were in All features (search word, category, scroll) so the phone's Back button from a feature returns to the same place.
const HUB_KEY = 'fz_hub_state';
export const resetHubState = () => { try { sessionStorage.removeItem(HUB_KEY); } catch (e) { /* ignore */ } };
const readHub = () => { try { const o = JSON.parse(sessionStorage.getItem(HUB_KEY) || 'null'); if (o && Date.now() - (o.at || 0) < 30 * 60 * 1000) return o; } catch (e) { /* ignore */ } return { q: '', cat: null, view: null, y: 0 }; };
export function FeatureHub() {
  const s = useStore(); const user = me(s); const st = mySettings(s);
  const list = useMemo(() => available(user), [user?.cloud, user?.role]); // eslint-disable-line
  const [init] = useState(readHub);
  const [q, setQ] = useState(init.q || ''); const [cat, setCat] = useState(init.cat || null); const [view, setView] = useState(init.view || null);
  const mem = useRef({}); mem.current = { q, cat, view };
  useEffect(() => { // put the page back where it was (the list renders first, then we scroll)
    if (!init.y) return undefined;
    const a = setTimeout(() => window.scrollTo(0, init.y), 60); const b = setTimeout(() => window.scrollTo(0, init.y), 300);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []); // eslint-disable-line
  useEffect(() => () => { try { sessionStorage.setItem(HUB_KEY, JSON.stringify({ ...mem.current, y: window.scrollY, at: Date.now() })); } catch (e) { /* ignore */ } }, []);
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

// ---------- Fynza Features Explore: a spotlight tour on the real screens (see spotlight.jsx) ----------
function ExploreCard() {
  const s = useStore(); const st = mySettings(s);
  const done = !!(st.exploreDone && typeof st.exploreDone === 'object' && st.exploreDone.tour);
  return (
    <button className="card pad ex-card" onClick={() => startSpotlight()} aria-label="Start Fynza Features Explore, the guided tour">
      <span className="set-ic" style={{ background: '#0B5BD3' }}><IoCompass size={22} color="#fff" /></span>
      <span className="set-tx"><b>Fynza Features Explore</b><small>{done ? 'You finished the tour. Tap to see it again.' : 'A guided tour with demo videos: what each feature does and how to use it.'}</small></span>
      <IoChevronForward color="#8A99B8" />
    </button>
  );
}
// #/explore (menu card, old links, end of the welcome tour): start the spotlight tour straight away
export function Explore() {
  useEffect(() => { const t = setTimeout(startSpotlight, 50); return () => clearTimeout(t); }, []);
  return <div className="stack"><p className="muted center" style={{ marginTop: 40 }}>Starting the tour…</p></div>;
}

// the old welcome slides were replaced by Fynza Features Explore (spotlight.jsx), which starts by itself the first time
export const openTour = () => window.dispatchEvent(new Event('fz-spotlight'));

// ---------- Command Center (#/command): type what you want, tap to go ----------
// Ask the AI to pick features from FYNZA's own list, and (only if the person asks for it) to propose a change to one of a few safe settings.
// The AI can only choose ids that really exist. It never changes anything: a setting changes only when the person taps Confirm.
const AI_SETTINGS = [
  { id: 'darkmode', name: 'Dark mode', get: (st) => !!st.darkMode, set: (v) => updateSettings({ darkMode: v }), about: 'dark theme, night, easier on the eyes' },
  { id: 'reducemotion', name: 'Reduce motion', get: (st) => !!st.reduceMotion, set: (v) => updateSettings({ reduceMotion: v }), about: 'fewer animations' },
  { id: 'quiethours', name: 'Quiet hours (10 pm to 7 am)', get: (st) => !!st.quietHours?.on, set: (v) => updateSettings({ quietHours: { from: '22:00', to: '07:00', ...(mySettings().quietHours || {}), on: v } }), about: 'silence alerts at night' },
  { id: 'activestatus', name: 'Show my active status and last seen', get: (st) => st.showLastSeen !== false, set: (v) => updateSettings({ showLastSeen: v }), about: 'let chat partners see when I am online' },
  { id: 'readreceipts', name: 'Send read receipts (Seen)', get: (st) => st.showReadReceipts !== false, set: (v) => updateSettings({ showReadReceipts: v }), about: 'let people see that I read their message' },
];
async function aiPickFeatures(q, list) {
  const catalog = list.map((f) => f.id + ' | ' + f.name + ' | ' + (f.about || '')).join('\n').slice(0, 9500);
  const sets = AI_SETTINGS.map((x) => x.id + ' | ' + x.name + ' | ' + x.about).join('\n');
  const prompt = 'You are the feature finder of the FYNZA app. Features (id | name | what it does):\n' + catalog + '\n\nSettings you may propose (id | name | meaning):\n' + sets + '\n\nThe user wants to: "' + q.slice(0, 200).replace(/"/g, "'") + '"\nReply with ONLY a JSON object like {"features":["id"],"settings":[{"id":"darkmode","on":true}]}. "features": up to 5 feature ids from the feature list that fit best, most relevant first. "settings": only if the user clearly asks to turn one of the listed settings on or off, use its id and on=true or on=false. Use only ids from the lists above. If nothing fits, reply {"features":[],"settings":[]}.';
  const r = await callFunction('ai-chat', { provider: 'gemini', mode: 'general', messages: [{ role: 'user', content: prompt }] });
  const text = String(r.text || ''); let ids = []; let sets2 = [];
  const mo = /\{[\s\S]*\}/.exec(text); const ma = /\[[\s\S]*?\]/.exec(text);
  try {
    if (mo) { const o = JSON.parse(mo[0]); if (o && typeof o === 'object' && !Array.isArray(o)) { if (Array.isArray(o.features)) ids = o.features; if (Array.isArray(o.settings)) sets2 = o.settings; } }
    else if (ma) { const a2 = JSON.parse(ma[0]); if (Array.isArray(a2)) ids = a2; }
  } catch (e) { /* not JSON: nothing is suggested */ }
  const features = [...new Set(ids.filter((x) => typeof x === 'string'))].map((id) => list.find((f) => f.id === id)).filter(Boolean).slice(0, 5);
  const seen = new Set(); const settings = [];
  for (const x of sets2) { const d = x && AI_SETTINGS.find((y) => y.id === x.id); if (d && typeof x.on === 'boolean' && !seen.has(d.id)) { seen.add(d.id); settings.push({ id: d.id, on: x.on }); } }
  return { features, settings: settings.slice(0, 2) };
}

export function CommandCenter() {
  const s = useStore(); const user = me(s);
  const list = useMemo(() => available(user), [user?.cloud, user?.role]); // eslint-disable-line
  const [q, setQ] = useState(''); const [ai, setAi] = useState(null); const [aiBusy, setAiBusy] = useState(false);
  const actions = [['Create a post', () => { window.__fzCreate = 'post'; go('#/feed'); }], ['Create a story', () => { window.__fzCreate = 'story'; go('#/feed'); }], ['Open my profile', () => go('#/profile/' + user.id)], ['Run Privacy Check', () => go('#/privacy-checkup')], ['Change settings', () => go('#/settings')], ['Ask the help assistant', () => go('#/help')]];
  const t = q.trim().toLowerCase();
  const acts = t ? actions.filter(([l]) => l.toLowerCase().includes(t)) : actions;
  const feats = t ? matchFeatures(list, q).slice(0, 8) : [];
  return (
    <div className="stack">
      <Head title="Command Center" />
      <label className="hub-search"><IoSearch /><input autoFocus type="search" placeholder="What do you want to do?" aria-label="Command" value={q} onChange={(e) => { setQ(e.target.value); setAi(null); }} /></label>
      <section className="card pad"><h4 className="hub-h">Actions</h4>{acts.length ? acts.map(([l, fn]) => <button key={l} className="set-row" onClick={fn}><span className="set-tx"><b>{l}</b></span><span className="hub-cat-go">›</span></button>) : <small className="muted">No action matches.</small>}</section>
      {t && <section className="card pad"><h4 className="hub-h">Features</h4>{feats.length ? feats.map((f) => <Tile key={f.id} f={f} st={mySettings(s)} />) : <small className="muted">No feature matches. Try the help assistant.</small>}</section>}
      {t && user?.cloud && <section className="card pad stack"><h4 className="hub-h">Not sure? Ask AI</h4>
        <small className="muted">The AI reads FYNZA's own feature list and your sentence. It does not see your account and cannot change anything. It can only suggest, and a setting changes only when you tap Confirm.</small>
        <button className="btn ghost" disabled={aiBusy || t.length < 3} onClick={async () => { setAiBusy(true); setAi(null); try { setAi(await aiPickFeatures(q.trim(), list)); } catch (e) { toast(e.message || 'The AI is not available right now.'); } setAiBusy(false); }}>{aiBusy ? 'Thinking…' : 'Find with AI'}</button>
        {ai && (() => { const st0 = mySettings(s); const ch = ai.settings.map((x) => ({ ...x, d: AI_SETTINGS.find((y) => y.id === x.id) })).filter((x) => x.d.get(st0) !== x.on);
          return (ai.features.length || ch.length ? <>
            {ai.features.map((f) => <Tile key={f.id} f={f} st={st0} />)}
            {ch.map((x) => <div key={x.id} className="set-row" style={{ cursor: 'default' }}><span className="set-tx"><b>{x.on ? 'Turn on' : 'Turn off'}: {x.d.name}</b><small className="muted">The AI suggests this. Nothing changes until you tap Confirm.</small></span><button className="btn" onClick={() => { x.d.set(x.on); toast(x.d.name + (x.on ? ' is on.' : ' is off.')); }}>Confirm</button></div>)}
            <small className="muted">Suggested by AI from FYNZA's own lists. It can be wrong, so check before you rely on it.</small></> : <small className="muted">{ai.settings.length ? 'That setting is already the way you asked.' : 'The AI could not find a matching feature. Try other words.'}</small>); })()}</section>}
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
