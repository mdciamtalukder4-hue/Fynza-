import { t, pickLang, setLang, LANGS } from './i18n.js';
import { StudyRooms, StudyRoom } from './rooms.jsx';
import { Community, CommunityItem } from './community.jsx';
import { Interests, Timeline } from './social2.jsx';
import { World } from './world.jsx';
import { Learn } from './learn.jsx';
import { Life } from './life.jsx';
import { Tools, Universe } from './tools.jsx';
import { Dashboard, FeatureHub, Explore, CommandCenter, trackRoute, Tour } from './hub.jsx';
import { PrivacyCenter, PrivacyCheck } from './privacy.jsx';
import { StudyTimer } from './study.jsx';
import { Challenges } from './challenges.jsx';
import { MediaLibrary } from './spaces.jsx';
import { Work } from './work.jsx';
import { useEffect, useRef, useState } from 'react';
import { IoHome, IoHomeOutline, IoPeople, IoPeopleOutline, IoPlayCircle, IoPlayCircleOutline, IoMenu, IoSearch, IoAdd, IoNotificationsOutline, IoChatbubbleEllipsesOutline, IoPeopleCircle, IoPeopleCircleOutline, IoBookmark, IoSettings, IoEye, IoFlag } from 'react-icons/io5';
import { ProFlow } from './flows.jsx';
import { answerLogin, useStore, me, refreshAll, notifShown, mySettings, inQuiet } from './store.js';
import { useHash, go, Avatar, Wordmark, LogoMark, Toaster, useBackClose, closeTopOverlay, toast, Sheet } from './ui.jsx';
import { Welcome, Login, Register, Forgot, ResetPassword } from './auth.jsx';
import { SecurityPage, VerifyPage, AdsPage, CreatorPage, MoneyHub, ReportLayer } from './monet.jsx';
import { Feed, SideRail, PostPage } from './feed.jsx';
import { PrivacyCheckup } from './specials.jsx';
import { Profile } from './profile.jsx';
import { Messenger, Chat, CallLayer } from './messenger.jsx';
import { startMessengerSync, stopMessengerSync } from './msgx.js';
import { Friends, Reels, MenuPage, Notifications, Visitors, Saved, Help, SearchPage } from './more.jsx';
import { Settings } from './settingsx.jsx';
import { Groups, GroupPage, Pages, PagePage } from './groups.jsx';
import { Admin } from './admin.jsx';
import { Market } from './market.jsx';
import { UpdateBanner } from './update.jsx';
import { Assistant } from './assistant.jsx';
import { Events, EventPage, Memories, ActivityLog, Studio } from './extras.jsx';
import { CloseFriends, StoryArchive } from './storyx.jsx';
import { MarketGate } from './market.jsx';

const TABS = [
  ['feed', 'Home', IoHomeOutline, IoHome],
  ['friends', 'Friends', IoPeopleOutline, IoPeople],
  ['reels', 'Reels', IoPlayCircleOutline, IoPlayCircle],
  ['groups', 'Groups', IoPeopleCircleOutline, IoPeopleCircle],
  ['menu', 'Menu', IoMenu, IoMenu],
];

// Pull down at the top of a page (or tap the current tab again) to refresh, like Facebook.
function usePullRefresh(enabled, onRefresh) {
  const [pull, setPull] = useState(0); const [busy, setBusy] = useState(false);
  const st = useRef({ y: 0, on: false, d: 0 });
  useEffect(() => {
    if (!enabled) return undefined;
    const ok = (t) => !(t.closest && t.closest('input,textarea,[contenteditable],.reels,.rl,.story-view,.sheet,.modal,.chat-body'));
    const start = (e) => { st.current = { y: e.touches[0].clientY, on: window.scrollY <= 0 && ok(e.target), d: 0 }; };
    const move = (e) => { if (!st.current.on) return; const d = e.touches[0].clientY - st.current.y; if (d > 0 && window.scrollY <= 0) { st.current.d = d; setPull(Math.min(d * 0.5, 90)); } else { st.current.on = false; setPull(0); } };
    const end = async () => { const d = st.current.d; st.current = { y: 0, on: false, d: 0 }; setPull(0); if (d > 130) { setBusy(true); try { await onRefresh(); } finally { setTimeout(() => setBusy(false), 500); } } };
    window.addEventListener('touchstart', start, { passive: true }); window.addEventListener('touchmove', move, { passive: true }); window.addEventListener('touchend', end);
    return () => { window.removeEventListener('touchstart', start); window.removeEventListener('touchmove', move); window.removeEventListener('touchend', end); };
  }, [enabled, onRefresh]);
  return { pull, busy };
}

// Small movable Gemini button on the feed: drag it to any side, top or bottom; tap to open the assistant.
function AiFab() {
  const W = () => window.innerWidth; const H = () => window.innerHeight;
  const TOP = 64; const SZ = 40; const MAXY = () => H() - SZ - 76;
  const init = () => { try { const p = JSON.parse(localStorage.getItem('fz_ai_fab')); if (p && typeof p.x === 'number') return p; } catch (e) { /* ignore */ } return { x: W() - SZ / 2, y: H() - SZ - 150 }; };
  const [pos, setPos] = useState(init);
  const drag = useRef(null);
  const clamp = (p) => ({ x: Math.max(-SZ / 2, Math.min(W() - SZ / 2, p.x)), y: Math.max(TOP, Math.min(MAXY(), p.y)) });
  const down = (e) => { drag.current = { sx: e.clientX, sy: e.clientY, ox: pos.x, oy: pos.y, moved: false }; try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } };
  const move = (e) => { const d = drag.current; if (!d) return; const dx = e.clientX - d.sx; const dy = e.clientY - d.sy; if (Math.abs(dx) + Math.abs(dy) > 6) d.moved = true; if (d.moved) setPos(clamp({ x: d.ox + dx, y: d.oy + dy })); };
  const up = () => {
    const d = drag.current; drag.current = null; if (!d) return;
    if (!d.moved) { go('#/assistant'); return; }
    const p = clamp(pos); const L = p.x + SZ / 2; const R = W() - SZ / 2 - p.x; const T = p.y - TOP; const B = MAXY() - p.y;
    const m = Math.min(L, R, T, B);
    const q = m === L ? { ...p, x: -SZ / 2 } : m === R ? { ...p, x: W() - SZ / 2 } : m === T ? { ...p, y: TOP } : { ...p, y: MAXY() };
    setPos(q); try { localStorage.setItem('fz_ai_fab', JSON.stringify(q)); } catch (e) { /* ignore */ }
  };
  return <button className="ai-fab" aria-label="Gemini assistant. Drag to move, tap to open." style={{ left: pos.x, top: pos.y }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { drag.current = null; }}>✦</button>;
}

export default function App() {
  const s = useStore();
  const hash = useHash();
  const [, path = '', arg = ''] = hash.replace(/\?.*$/, '').split('/');
  const user = me(s);
  useEffect(() => { if (user) trackRoute(hash.replace(/\?.*$/, '')); }, [hash]); // eslint-disable-line
  const dark = !!(user && mySettings(s).darkMode);
  useEffect(() => { document.documentElement.classList.toggle('dark', dark); }, [dark]);
  const tscale = (user && mySettings(s).textScale) || 1; const rmotion = !!(user && mySettings(s).reduceMotion);
  useEffect(() => { document.body.style.zoom = tscale === 1 ? '' : String(tscale); document.documentElement.classList.toggle('reduce-motion', rmotion); }, [tscale, rmotion]);
  const [tick, setTick] = useState(0);
  setLang(pickLang(mySettings(s).lang || (() => { try { return localStorage.getItem('fz_lang'); } catch (e) { return ''; } })(), user?.country));
  const [plus, setPlus] = useState(false);
  useBackClose(() => setPlus(false), plus);
  // Phone Back: step back through pages; at the very first page ask once more before leaving the app.
  useEffect(() => {
    // Android app: take over the phone Back button (works even when WebView skips history entries).
    let capApp = null;
    try { const C = window.Capacitor; capApp = (C && C.Plugins && C.Plugins.App) || (C && C.isNativePlatform && C.isNativePlatform() && C.registerPlugin ? C.registerPlugin('App') : null); } catch (e) { capApp = null; }
    let cleanup = () => {};
    const webGuard = () => {
      try { history.replaceState({ ...(history.state || {}), fzInit: 1 }, '', location.href); history.pushState({ fzRoot: 1 }, '', location.href); } catch (e) { return; }
      let timer = 0;
      const onPop = (e) => {
        if (!(e.state && e.state.fzInit)) return;
        toast('Press Back again to exit FYNZA.');
        clearTimeout(timer);
        timer = setTimeout(() => { try { if (history.state && history.state.fzInit) history.pushState({ fzRoot: 1 }, '', location.href); } catch (x) { /* ignore */ } }, 2500);
      };
      window.addEventListener('popstate', onPop);
      cleanup = () => { window.removeEventListener('popstate', onPop); clearTimeout(timer); };
    };
    if (capApp && typeof capApp.addListener === 'function') {
      let last = 0, handle = null, gone = false;
      const isRoot = () => ['', '#', '#/', '#/feed'].includes(location.hash.replace(/\?.*$/, ''));
      const onBack = () => {
        if (closeTopOverlay()) return;
        if (!isRoot()) {
          const before = location.hash;
          history.back();
          setTimeout(() => { if (location.hash === before) go('#/feed'); }, 250);
          return;
        }
        if (Date.now() - last < 2200) { try { capApp.exitApp(); } catch (e) { /* ignore */ } return; }
        last = Date.now(); toast('Press Back again to exit FYNZA.');
      };
      try { Promise.resolve(capApp.addListener('backButton', onBack)).then((h) => { handle = h; if (gone && h && h.remove) h.remove(); }).catch(() => { if (!gone) webGuard(); }); } catch (e) { webGuard(); }
      return () => { gone = true; if (handle && handle.remove) handle.remove(); cleanup(); };
    }
    webGuard();
    return () => cleanup();
  }, []);
  const doRefresh = async () => { setTick((t) => t + 1); try { await refreshAll(); } catch (e) { /* errors are shown by the store */ } };
  const pr = usePullRefresh(!!user, doRefresh);

  useEffect(() => { window.scrollTo(0, 0); }, [hash]);
  useEffect(() => { if (user?.cloud) { startMessengerSync(); return stopMessengerSync; } return undefined; }, [user?.id, user?.cloud]);

  if (path === 'reset') return <><ResetPassword /><Toaster /><UpdateBanner /></>;
  // logged-out screens
  if (!user) {
    let v;
    if (path === 'login') v = <Login />;
    else if (path === 'register') v = <Register />;
    else if (path === 'forgot') v = <Forgot />;
    else v = <Welcome />;
    return <>{v}<Toaster /><UpdateBanner /></>;
  }

  let page;
  switch (path) {
    case 'friends': page = <Friends />; break;
    case 'reels': page = <Reels />; break;
    case 'groups': page = <Groups />; break;
    case 'menu': page = <MenuPage />; break;
    case 'profile': page = <Profile id={arg || user.id} />; break;
    case 'messenger': page = <Messenger />; break;
    case 'chat': page = <Chat id={arg} />; break;
    case 'notifications': page = <Notifications />; break;
    case 'visitors': page = <Visitors />; break;
    case 'saved': page = <Saved />; break;
    case 'library': page = <MediaLibrary />; break;
    case 'challenges': page = <Challenges />; break;
    case 'study': page = <StudyTimer />; break;
    case 'rooms': page = <StudyRooms />; break;
    case 'interests': page = <Interests />; break;
    case 'timeline': page = <Timeline />; break;
    case 'world': page = <World arg={arg} />; break;
    case 'learn': page = <Learn arg={arg} />; break;
    case 'life': page = <Life arg={arg} />; break;
    case 'tools': page = <Tools arg={arg} />; break;
    case 'universe': page = <Universe />; break;
    case 'room': page = <StudyRoom id={arg} />; break;
    case 'community': page = arg ? (['help','decision','project','portfolio','collab','debate','skill','request'].includes(arg) ? <Community key={arg} tab={arg} /> : <CommunityItem key={arg} id={arg} />) : <Community />; break;
    case 'work': page = <Work id={arg} />; break;
    case 'admin': page = <Admin />; break;
    case 'market': page = <MarketGate />; break;
    case 'events': page = <Events />; break;
    case 'event': page = <EventPage id={arg} />; break;
    case 'memories': page = <Memories />; break;
    case 'studio': page = <Studio />; break;
    case 'close-friends': page = <CloseFriends />; break;
    case 'archive': page = <StoryArchive />; break;
    case 'activity': page = <ActivityLog />; break;
    case 'assistant': page = <Assistant />; break;
    case 'post': page = <PostPage id={arg} />; break;
    case 'privacy-checkup': page = <PrivacyCheck />; break;
    case 'pages': page = <Pages />; break;
    case 'group': page = <GroupPage id={arg} />; break;
    case 'page': page = <PagePage id={arg} />; break;
    case 'settings': page = <Settings cat={arg} />; break;
    case 'dashboard': page = <Dashboard />; break;
    case 'command': page = <CommandCenter />; break;
    case 'features': page = <FeatureHub />; break;
    case 'explore': page = <Explore />; break;
    case 'privacy': page = <PrivacyCenter />; break;
    case 'pro': page = <ProFlow />; break;
    case 'help': page = <Help />; break;
    case 'security': page = <SecurityPage />; break;
    case 'verify': page = <VerifyPage />; break;
    case 'ads': page = <AdsPage />; break;
    case 'creator': page = <CreatorPage />; break;
    case 'earn': page = <MoneyHub />; break;
    case 'search': page = <SearchPage />; break;
    default: page = <Feed />;
  }
  const full = path === 'chat' || path === 'reels' || path === 'pro';
  const unread = inQuiet(s) ? 0 : s.notifs.filter((n) => n.to === user.id && !n.read && notifShown(s, n)).length;
  const reqs = s.requests.filter((r) => r.to === user.id).length;
  const active = path || 'feed';

  return (
    <div className={'shell' + (full ? ' shell-full' : '') + (active === 'reels' ? ' on-reels' : '')}>
      {s.loginAsk && Date.now() - new Date(s.loginAsk.created_at).getTime() < 5 * 60000 && (
        <div className="login-ask" role="alertdialog" aria-label="Approve login">
          <div className="card pad">
            <b>Is this you logging in?</b>
            <p className="muted">A login to your account was just started on <b>{s.loginAsk.device || 'a new device'}</b>. Only approve if it is you.</p>
            <div className="row gap"><button className="btn primary" onClick={() => answerLogin(true)}>Approve</button><button className="btn ghost" onClick={() => answerLogin(false)}>Not me</button></div>
          </div>
        </div>
      )}
      {user && <Tour Sheet={Sheet} />}
      {plus && <div className="plus-backdrop" onClick={() => setPlus(false)}><div className="plus-menu" onClick={(e) => e.stopPropagation()}>
        {[['Post', 'post'], ['Photo', 'photo'], ['Video', 'video'], ['Story', 'story'], ...(user.cloud ? [['Poll', 'poll'], ['Schedule post', 'schedule']] : []), ['Reel', 'reel']].map(([l, k]) => <button key={k} onClick={() => { setPlus(false); if (k === 'reel') return go('#/reels'); if (path === 'feed' || path === '') window.dispatchEvent(new CustomEvent('fynza-create', { detail: k })); else { window.__fzCreate = k; go('#/feed'); } }}>{l}</button>)}
      </div></div>}
      {(path === 'feed' || path === '') && user?.cloud && <AiFab />}
      <header className="topbar">
        <a href="#/feed" className="brand" aria-label="FYNZA Home"><LogoMark size={34} /><Wordmark color="#fff" size={26} /></a>
        <nav className="desk-tabs" aria-label="Main">
          {TABS.filter((t) => t[0] !== 'menu').map(([k, label, I, IA]) => {
            const Ic = active === k ? IA : I;
            return <a key={k} href={'#/' + k} className={active === k ? 'on' : ''} aria-label={label}><Ic size={26} />{k === 'friends' && reqs > 0 && <i className="badge">{reqs}</i>}</a>;
          })}
        </nav>
        <div className="top-actions">
          <button className="top-btn" aria-label="Create" onClick={() => setPlus(!plus)}><IoAdd size={22} /></button>
          <a href="#/search" aria-label="Search" className="top-btn"><IoSearch size={22} /></a>
          <a href="#/messenger" aria-label="Message" className="top-btn"><IoChatbubbleEllipsesOutline size={22} /></a>
          <a href="#/notifications" aria-label="Notifications" className="top-btn"><IoNotificationsOutline size={22} />{unread > 0 && <i className="badge">{unread > 9 ? '9+' : unread}</i>}</a>
          <a href={'#/profile/' + user.id} className="top-btn desk-only" aria-label="My profile"><Avatar user={user} size={32} /></a>
        </div>
      </header>
      <div className="body">
        <aside className="left-rail desk-only">
          <a href={'#/profile/' + user.id} className="rail-link"><Avatar user={user} size={36} /><b>{user.name}</b></a>
          <a href="#/friends" className="rail-link"><IoPeople size={24} color="#1F4FE0" />Friends</a>
          <a href="#/groups" className="rail-link"><IoPeopleCircle size={24} color="#1F4FE0" />Groups</a>
          <a href="#/pages" className="rail-link"><IoFlag size={24} color="#E11D48" />Pages</a>
          <a href="#/visitors" className="rail-link"><IoEye size={24} color="#0EA5E9" />Who viewed my profile</a>
          <a href="#/saved" className="rail-link"><IoBookmark size={24} color="#4F46E5" />Saved</a>
          <a href="#/settings" className="rail-link"><IoSettings size={24} color="#475569" />Settings &amp; Privacy</a>
        </aside>
        <main className="main" key={tick}>{page}</main>
        <aside className="right-rail desk-only"><SideRail /></aside>
      </div>
      <div className={'ptr' + (pr.busy ? ' busy' : '')} style={{ transform: `translate(-50%, ${pr.busy ? 56 : pr.pull - 36}px)`, opacity: pr.busy ? 1 : Math.min(pr.pull / 60, 1) }} aria-hidden="true"><i /></div>
      <nav className="tabbar" aria-label="Main">
        {TABS.map(([k, label, I, IA]) => {
          const Ic = active === k ? IA : I;
          return <a key={k} href={'#/' + k} className={active === k ? 'on' : ''} onClick={() => { if (active === k) { window.scrollTo({ top: 0, behavior: 'smooth' }); doRefresh(); } }}><Ic size={25} /><span>{t(label)}</span>{k === 'friends' && reqs > 0 && <i className="badge">{reqs}</i>}</a>;
        })}
      </nav>
      <CallLayer />
      <ReportLayer />
      <Toaster /><UpdateBanner />
    </div>
  );
}
