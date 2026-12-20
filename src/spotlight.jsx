// "Fynza Features Explore": a spotlight tour on the REAL screens. The screen goes dark, a hole is cut around the real button, and a card explains it.
// It moves between the real pages by itself. Nothing is clicked for the user; Next / Back / Skip are the only controls.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useStore, me, mySettings, updateSettings } from './store.js';
import { HOW } from './guide.js';
import { CATS, available } from './hub.jsx';

const KEY = 'fz_explore_step'; // last step id seen on this phone
const AUTO = 'fz_explore_auto'; const TOUR_V = '2'; // the tour already started by itself once on this phone (bump TOUR_V when the tour grows, so everyone sees the new one once)
const q = (sel) => () => document.querySelector(sel);
const byText = (sel, re) => () => [...document.querySelectorAll(sel)].find((e) => re.test((e.textContent || '').trim()));

// One entry per step. find() returns the real element to light up (null/undefined -> the card is shown without a hole).
// optional: skipped automatically when that element is not on the screen (for example "your first post" on an empty feed).
// g: key into HOW (guide.js) for the "How:" line. clip: short demo video in /guide/<name>.mp4 (recorded from the real screens with sample data).
const BASICS = [
  { id: 'welcome', route: '#/feed', title: 'Fynza Features Explore', text: 'Welcome to FYNZA! This tour lights up the real buttons on the real screens and tells you what each one does, what it is used for and how to use it. Part 1 is the basics, part 2 goes through every feature. Tap Next to go on, or Skip any time. Nothing is changed while you tour.' },
  { id: 'create', g: 'post', route: '#/feed', find: q('.top-actions .top-btn[aria-label="Create"]'), title: 'Create (+)', text: 'Tap + to write a post, add a photo or a video, share a story, make a poll or open Reels.' },
  { id: 'search', g: 'search', route: '#/feed', find: q('.top-actions a[aria-label="Search"]'), title: 'Search', text: 'Find people, posts, groups and pages. You can also search for any FYNZA feature by name.' },
  { id: 'messages', g: 'messages', route: '#/feed', find: q('.top-actions a[aria-label="Message"]'), title: 'Messages', text: 'Private chats and group chats: text, photos, voice messages, folders and disappearing messages.' },
  { id: 'notifs', route: '#/feed', find: q('.top-actions a[aria-label="Notifications"]'), title: 'Notifications', text: 'Reactions, comments, friend requests and security alerts appear here. The red number shows what is new.' },
  { id: 'stories', g: 'story', route: '#/feed', find: q('.stories'), optional: true, title: 'Stories', text: 'Photos or short videos that disappear after 24 hours. Tap the first circle to add yours; tap a friend\u2019s circle to watch.' },
  { id: 'composer', g: 'post', route: '#/feed', find: q('.card.composer'), optional: true, title: 'Write a post', text: 'Tap here to share what is on your mind. You choose who can see it: Public, Friends or only you.' },
  { id: 'tab-friends', g: 'friends', route: '#/feed', find: q('.tabbar a[href="#/friends"]'), title: 'Friends', text: 'Friend requests, people you may know and your friends list. Professional accounts are followed instead of added.' },
  { id: 'tab-reels', g: 'reels', route: '#/feed', find: q('.tabbar a[href="#/reels"]'), title: 'Reels', text: 'Short videos to watch, like, comment on and share. Swipe up for the next one.' },
  { id: 'tab-groups', g: 'groups', route: '#/feed', find: q('.tabbar a[href="#/groups"]'), title: 'Groups', text: 'Find, create and manage groups and communities for school, work, hobbies or family.' },
  { id: 'tab-menu', route: '#/feed', find: q('.tabbar a[href="#/menu"]'), title: 'Menu', text: 'Everything else lives in Menu: your profile, all features, saved posts, settings and help. Let\u2019s open it.' },
  { id: 'm-profile', g: 'profile', route: '#/menu', find: q('a.mn-prof[href^="#/profile/"]'), title: 'Your profile', text: 'Your page: photos, About details, friends and posts. Tap it any time to edit your details.' },
  { id: 'm-features', route: '#/menu', find: q('a.mn-prof[href="#/features"]'), title: 'All features', text: 'Every FYNZA feature in one place, in categories, with search and favourites. When you open a feature and press Back, you return to the same place here.' },
  { id: 'm-tiles', route: '#/menu', find: q('.mn-grid'), title: 'Shortcuts', text: 'Quick shortcuts: Dashboard, Messages, Saved, Workspace, Study timer, Privacy Checkup and more.' },
  { id: 'm-settings', route: '#/menu', find: byText('.mn-h', /Settings/i), title: 'Settings & privacy', text: 'Tap to open Settings, Password & security, and Dark mode.' },
  { id: 'h-search', route: '#/features', find: q('.hub-search'), title: 'Find any feature', text: 'Type a word like \u201Cstudy\u201D, \u201Cprivacy\u201D or \u201Cmeeting\u201D and the matching features appear. Tap the star next to a feature to pin it to Quick Access.' },
  { id: 'h-cats', route: '#/features', find: q('.hub-cats'), title: 'Feature categories', text: 'Features are grouped: social, media, groups, learning, work, safety and more. World Tour is under Media & creators.' },
  { id: 'world', route: '#/world', find: q('.main .stack'), title: 'World Tour', text: 'Countries, cities, landmarks, maps, weather, holidays and a trip planner. Facts and photos come live from public sources, so you need internet.' },
  { id: 's-settings', route: '#/settings', find: byText('.set-row', /Security/i), optional: true, title: 'Password & security', text: 'Change your password, see where you are logged in, and read how the e-mail login code protects your account.' },
  { id: 's-privacy', route: '#/settings', find: byText('.set-row', /Privacy/i), optional: true, title: 'Privacy', text: 'Choose who can see your profile, who can message you, and who can find you.' },
  { id: 's-storage', route: '#/settings', find: byText('.set-row', /^Storage/i), optional: true, title: 'Storage', text: 'See how much space FYNZA uses on this phone, clear saved pictures and videos, and choose to load videos on Wi-Fi only.' },
];
// Demo clips (public/guide). Only steps that have a clip show a video.
export const CLIPS = { create: 'post', composer: 'post', stories: 'story', search: 'search', 'h-search': 'hub', 'tab-groups': 'group', 'f-privacycheck': 'privacy', 'f-studytimer': 'timer' };
// Features that are already explained in the basics are not repeated in the feature-by-feature part.
const BASIC_FEATURES = new Set(['feed', 'friends', 'reels', 'messages', 'groups', 'settings', 'explore', 'world']);
const findMain = (id) => () => {
  const m = document.querySelector('.main'); if (!m) return null;
  const want = HOW[id] && HOW[id].btn;
  if (want) { const el = [...m.querySelectorAll('button,a,[role=tab]')].find((e) => (e.textContent || '').trim().startsWith(want) && e.getBoundingClientRect().width > 0); if (el) return el; }
  return m.querySelector('.page-head') || m;
};
export const stepsFor = (user) => {
  const basics = BASICS.map((b) => ({ ...b, group: 'basics', chap: 'The basics', how: b.g && HOW[b.g] ? HOW[b.g].how : undefined, clip: CLIPS[b.id] }));
  const list = available(user).filter((f) => !BASIC_FEATURES.has(f.id) && HOW[f.id]);
  const parts = [];
  CATS.forEach(([key, name]) => {
    const fs = list.filter((f) => f.cat === key); if (!fs.length) return;
    fs.forEach((f, n) => parts.push({ id: 'f-' + f.id, route: f.to, find: findMain(f.id), group: 'c:' + key, chap: name + ' \u00B7 ' + (n + 1) + '/' + fs.length, title: f.name, text: HOW[f.id].use, how: HOW[f.id].how, clip: CLIPS['f-' + f.id] }));
  });
  const mid = parts.length ? [{ id: 'every', route: '#/features', group: 'every', chap: 'Every feature', title: 'Every feature, one by one', text: 'Now the tour goes through the features in All features: what each one does, what it is used for and how to use it. Tap Skip part to jump to the next group.' }] : [];
  return [...basics, ...mid, ...parts, { id: 'done', route: '#/feed', group: 'done', title: 'You are ready', text: 'That is the whole app. Run this tour again any time from Menu \u2192 Fynza Features Explore. Features marked as needing an online account only work when you are logged in with an online account.', last: true }];
};

const gotoRoute = (hash) => { if (location.hash === hash) return; try { location.replace(location.pathname + location.search + hash); } catch (e) { location.hash = hash; } };
export const startSpotlight = () => window.dispatchEvent(new Event('fz-spotlight'));

export function SpotlightTour() {
  const s = useStore(); const user = me(s); const st = mySettings(s);
  const steps = useRef([]); steps.current = stepsFor(user);
  const [i, setI] = useState(-1);
  const [rect, setRect] = useState(null);
  const [lost, setLost] = useState(false);
  const [big, setBig] = useState(false); const [badClip, setBadClip] = useState({});
  const [resume, setResume] = useState(null); // number when asking "continue where you stopped?"
  const dir = useRef(1); const expected = useRef('');
  const stRef = useRef(st); stRef.current = st; // latest settings (they can arrive after login)
  const cardRef = useRef(null); const [ch, setCh] = useState(210);
  useLayoutEffect(() => { const h = cardRef.current ? cardRef.current.offsetHeight : 0; if (h && Math.abs(h - ch) > 1) setCh(h); });
  const vh = () => window.innerHeight; const vw = () => window.innerWidth;

  const stop = (save = true) => {
    if (save && i >= 0 && steps.current[i]) { try { localStorage.setItem(KEY, steps.current[i].id); } catch (e) { /* ignore */ } }
    setI(-1); setRect(null); setResume(null); expected.current = '';
  };
  const finish = () => {
    try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    const d = st.exploreDone && typeof st.exploreDone === 'object' && !Array.isArray(st.exploreDone) ? st.exploreDone : {};
    if (!d.tour) updateSettings({ exploreDone: { ...d, tour: true } });
    setI(-1); setRect(null); expected.current = '';
  };

  // start from the menu card / feature hub / #/explore
  useEffect(() => {
    const h = () => {
      let at = -1; try { const id = localStorage.getItem(KEY); at = steps.current.findIndex((x) => x.id === id); } catch (e) { /* ignore */ }
      if (at > 0 && at < steps.current.length - 1) { setResume(at); setI(0); } else { dir.current = 1; setResume(null); setI(0); }
    };
    window.addEventListener('fz-spotlight', h); return () => window.removeEventListener('fz-spotlight', h);
  }, []);

  // Right after the opening video (or the first time someone is inside the app) the tour starts by itself: once per phone for each tour version.
  // It does not matter if this account finished an older, shorter tour. Skip / Finish / the menu card still work as before.
  useEffect(() => {
    if (!user) return undefined;
    let dead = false; let t = 0;
    const tryStart = (n) => {
      if (dead) return;
      let seen = false; try { seen = localStorage.getItem(AUTO) === TOUR_V; } catch (e) { seen = true; /* storage blocked: do not nag */ }
      if (seen) return;
      if (document.querySelector('.intro-root') && n < 80) { t = setTimeout(() => tryStart(n + 1), 400); return; } // wait for the opening video
      try { localStorage.setItem(AUTO, TOUR_V); } catch (e) { /* ignore */ }
      dir.current = 1; setResume(null); setI(0);
    };
    t = setTimeout(() => tryStart(0), 900);
    return () => { dead = true; clearTimeout(t); };
  }, [user?.id]); // eslint-disable-line

  // leaving the tour with the phone's Back button (a change we did not make) ends it quietly
  useEffect(() => {
    if (i < 0) return undefined;
    const h = () => { if (expected.current && location.hash !== expected.current) stop(true); };
    window.addEventListener('hashchange', h); return () => window.removeEventListener('hashchange', h);
  }); // eslint-disable-line

  // go to the step's page, wait for the real element, scroll it into view, measure it
  useEffect(() => {
    if (i < 0 || resume !== null) return undefined;
    const step = steps.current[i]; if (!step) return undefined;
    let dead = false; let timer = 0; let poll = 0;
    setRect(null); setLost(false); setBig(false);
    expected.current = step.route; gotoRoute(step.route);
    const measure = (el) => { const r = el.getBoundingClientRect(); setRect({ x: r.left, y: r.top, w: r.width, h: r.height }); };
    const t0 = Date.now();
    const tick = () => {
      if (dead) return;
      const el = step.find ? step.find() : null;
      if (!step.find) { setLost(true); return; }
      if (el && el.getBoundingClientRect().width > 0) {
        try { el.scrollIntoView({ block: 'center', inline: 'nearest' }); } catch (e) { /* ignore */ }
        timer = setTimeout(() => { if (!dead) { measure(el); poll = setInterval(() => { if (!dead && document.contains(el)) measure(el); }, 350); } }, 260);
        return;
      }
      if (Date.now() - t0 > 3200) {
        if (step.optional) { if (dir.current < 0) setI((n) => Math.max(0, n - 1)); else setI((n) => Math.min(steps.current.length - 1, n + 1)); } else setLost(true);
        return;
      }
      timer = setTimeout(tick, 140);
    };
    timer = setTimeout(tick, location.hash === step.route ? 60 : 380);
    return () => { dead = true; clearTimeout(timer); clearInterval(poll); };
  }, [i, resume]); // eslint-disable-line

  if (i < 0) return null;
  const step = steps.current[i]; if (!step) return null;
  const total = steps.current.length;
  const next = () => { dir.current = 1; if (step.last) finish(); else setI(i + 1); };
  const prev = () => { dir.current = -1; setI(Math.max(0, i - 1)); };
  const nextPart = steps.current.findIndex((x, n) => n > i && x.group !== step.group && !x.last);
  const skipPart = () => { if (nextPart > i) { dir.current = 1; setI(nextPart); } };
  const clip = step.clip && !badClip[step.id] ? '/guide/' + step.clip + '.mp4' : '';

  if (resume !== null) return (
    <div className="sp-root" role="dialog" aria-modal="true" aria-label="Guided tour"><div className="sp-block sp-dim" />
      <div className="sp-card sp-mid"><b className="sp-t">Continue the tour?</b><p>You stopped at step {resume + 1} of {total}.</p>
        <div className="sp-btns"><button className="btn ghost" onClick={() => { dir.current = 1; setResume(null); setI(0); }}>Start over</button><button className="btn primary" onClick={() => { dir.current = 1; setI(resume); setResume(null); }}>Continue</button></div>
        <button className="sp-skip" onClick={() => stop(false)}>Skip</button></div></div>
  );

  const pad = 7; const hole = rect && !lost ? { left: rect.x - pad, top: rect.y - pad, width: rect.w + pad * 2, height: rect.h + pad * 2 } : null;
  const gap = 54; const room = (above) => (above ? hole.top - gap - 10 : vh() - (hole.top + hole.height + gap) - 12);
  const place = !hole ? 'mid' : hole.height > vh() * 0.6 ? 'dock' : room(false) >= ch ? 'below' : room(true) >= ch ? 'above' : 'dock';
  const center = place === 'mid';
  const below = place === 'below';
  const tall = place === 'dock'; // the card does not fit next to the hole: it sits at the bottom and the hand is hidden
  const cardStyle = place === 'mid' ? { top: '50%', transform: 'translateY(-50%)' } : place === 'below' ? { top: hole.top + hole.height + gap } : place === 'above' ? { top: hole.top - gap - ch } : hole && hole.top + hole.height / 2 > vh() * 0.5 ? { top: 12 } : { bottom: 12 };
  const handX = hole ? Math.min(vw() - 34, Math.max(6, hole.left + hole.width / 2 - 14)) : 0;
  return (
    <div className="sp-root" role="dialog" aria-modal="true" aria-label={'Guided tour, step ' + (i + 1) + ' of ' + total}>
      <div className={'sp-block' + (hole ? '' : ' sp-dim')} />
      {hole && <div className="sp-hole" style={hole} aria-hidden="true" />}
      {hole && !tall && <span className="sp-hand" aria-hidden="true" style={below ? { left: handX, top: hole.top + hole.height + 4 } : { left: handX, top: hole.top - 40 }}>{below ? '👆' : '👇'}</span>}
      <div ref={cardRef} className={'sp-card' + (center ? ' sp-mid' : '')} style={cardStyle} aria-live="polite">
        <div className={clip ? 'sp-body has-clip' : 'sp-body'}>
          {clip && (
            <button className="sp-clip" onClick={() => setBig(true)} aria-label={'Enlarge the demo video: ' + step.title}>
              <video key={clip} src={clip} muted loop autoPlay playsInline preload="auto" onError={() => setBadClip((b) => ({ ...b, [step.id]: 1 }))} />
              <small>Demo with sample data. Tap to enlarge</small>
            </button>
          )}
          <div className="sp-txt">
            {step.chap && <small className="sp-chap">{step.chap}</small>}
            <b className="sp-t">{step.title}</b>
            <p>{step.text}</p>
            {step.how && <p className="sp-how"><b>How: </b>{step.how}</p>}
            {lost && step.find && <small className="muted">This part is not on the screen right now.</small>}
          </div>
        </div>
        <div className="sp-foot">
          <span className="sp-bar" aria-hidden="true"><i style={{ width: ((i + 1) / total * 100) + '%' }} /></span>
          <small className="muted sp-n">{i + 1} / {total}</small>
          {nextPart > i && <button className="sp-link" onClick={skipPart}>Skip part ›</button>}
        </div>
        <div className="sp-btns">
          {!step.last && <button className="btn ghost" onClick={() => stop(true)}>Skip</button>}
          {i > 0 && <button className="btn ghost" onClick={prev}>Back</button>}
          <button className="btn primary" onClick={next}>{step.last ? 'Finish' : 'Next'}</button>
        </div>
      </div>
      {big && clip && (
        <div className="sp-big" role="dialog" aria-label="Demo video" onClick={() => setBig(false)}>
          <video src={clip} muted loop autoPlay playsInline />
          <button className="btn primary" onClick={() => setBig(false)}>Close video</button>
        </div>
      )}
    </div>
  );
}
