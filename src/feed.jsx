import { t } from './i18n.js';
import { confirmSendLinks } from './linksafe.js';
import { MusicPicker } from './musicx.jsx';
import { useRef, useState, useEffect, useMemo } from 'react';
import { IoImage, IoVideocam, IoEllipsisHorizontal, IoThumbsUp, IoThumbsUpOutline, IoChatbubbleOutline, IoShareSocialOutline, IoBookmark, IoBookmarkOutline, IoGlobeOutline, IoPeopleOutline, IoLockClosedOutline, IoAdd, IoSend, IoAlbumsOutline, IoTimeOutline, IoLinkOutline, IoPaperPlaneOutline } from 'react-icons/io5';
import {
  useStore, me, uid, timeAgo, addPost, addPostOnline, refreshFeed, sameWorld, deletePost, react, addComment, sharePost, toggleSave, addStory, addStoryOnline, deleteStory, liveStories,
  areFriends, getState, isBlocked, compressImage, saveVideo, sendRequest, toggleFollow, acceptRequest, declineRequest, requestBetween, report, blockUser, mySettings, saveError, updateSettings, hiddenWordsOf, hitsHidden, hidePostForMe, trendingTags,
  fullTime, loadMoreFeed, openPostOnline, ensureUsers, deleteComment, toggleCommentLike, publishNow, openChatOnline, openChat, sendMessage,
  isMuted, openStoryOnline,
} from './store.js';
import { postLink, storyLink } from './sharelinks.jsx';
import { askReport, SponsoredSlot } from './monet.jsx';
import { HighlightPicker } from './profile.jsx';
import { Avatar, Scene, Video, Sheet, toast, Empty, go, Badge, useHash, LocalNote, ShareWing, useBackClose } from './ui.jsx';
import { RxIcon } from './reactionIcons.jsx';
import { trackView } from './views.js';
import { PhotoEditor, VideoEditor } from './mediaedit.jsx';
import { callFunction } from './supabase.js';
import { CirclesSheet, CollectionSheet, circlesOf, DraftsSheet, draftsOf, saveDrafts, newDraft } from './spaces.jsx';
import { pollCounts, votePoll, adminRemove, markStorySeen, storyViewers, reactStory, setStoryReplies, storyReactions, voteStoryPoll, storyPollCounts, answerStoryQuestion, storyAnswersList } from './cloud.js';

// ---------- FYNZA reactions (single shared definition; emoji are Unicode <= 11 so they render on old Android) ----------
export const RX_DEF = [
  { k: 'like', e: '👍', label: 'Like', color: '#1F4FE0' }, { k: 'love', e: '❤️', label: 'Love', color: '#E11D48' },
  { k: 'care', e: '🤗', label: 'Care', color: '#D97706' }, { k: 'haha', e: '😂', label: 'Haha', color: '#CA8A04' },
  { k: 'wow', e: '😮', label: 'Wow', color: '#CA8A04' }, { k: 'sad', e: '😢', label: 'Sad', color: '#CA8A04' },
  { k: 'angry', e: '😡', label: 'Angry', color: '#EA580C' },
];
export const REACTIONS = Object.fromEntries(RX_DEF.map((r) => [r.k, r.e]));
export const RX_INFO = Object.fromEntries(RX_DEF.map((r) => [r.k, r]));
export const rxEmoji = (t) => REACTIONS[t] || '👍';

export function ReactionPicker({ onPick, onClose, className = '', hot = '' }) {
  const btn = (r, i) => <button key={r.k} role="menuitem" data-rx={r.k} className={'rxp-b rxp-' + r.k + (hot === r.k ? ' hot' : '')} style={{ '--i': i }} aria-label={r.label} onClick={() => onPick(r.k)}><RxIcon type={r.k} size={44} animate /><em>{r.label}</em></button>;
  const main = RX_DEF.filter((r) => !r.special);
  return (
    <div className={'rxp ' + className} role="menu" aria-label="Choose a reaction" onMouseLeave={onClose}>
      <div className="rxp-row r1">{main.slice(0, 3).map((r, i) => btn(r, i))}</div>
      <div className="rxp-row r2">{main.slice(3).map((r, i) => btn(r, i + 3))}</div>
    </div>
  );
}
// Finds the reaction key under a pointer (for slide-to-select).
export const rxAt = (x, y) => { const el = document.elementFromPoint(x, y); const b = el && el.closest && el.closest('[data-rx]'); return b ? b.getAttribute('data-rx') : ''; };
export function RxBurst({ type }) { return <span className="rx-burst" aria-hidden="true">{[0, 1, 2].map((i) => <i key={i} style={{ '--x': (i - 1) * 18 + 'px', '--d': i * 90 + 'ms' }}><RxIcon type={type} size={26} /></i>)}</span>; }

// ---------- Translate (MyMemory, free) ----------
const LANGS = [['en', 'English'], ['bn', 'Bengali'], ['hi', 'Hindi'], ['ar', 'Arabic'], ['es', 'Spanish'], ['fr', 'French'], ['pt', 'Portuguese'], ['id', 'Indonesian'], ['tr', 'Turkish'], ['ru', 'Russian'], ['ur', 'Urdu'], ['zh-CN', 'Chinese'], ['ja', 'Japanese']];
const trCache = new Map();
const getLang = () => { try { const l = localStorage.getItem('fynza_tr_lang'); if (LANGS.some((x) => x[0] === l)) return l; } catch (e) { /* ignore */ } return 'en'; };
async function translateText(text, lang) {
  const q = text.slice(0, 450); const key = lang + '|' + q;
  if (trCache.has(key)) return trCache.get(key);
  const r = await fetch('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(q) + '&langpair=autodetect|' + encodeURIComponent(lang));
  if (!r.ok) throw new Error('http');
  const j = await r.json();
  const out = j && j.responseData && j.responseData.translatedText;
  if (!out || (j.responseStatus && Number(j.responseStatus) !== 200) || /MYMEMORY WARNING|INVALID|PLEASE SELECT/i.test(out)) throw new Error('api');
  trCache.set(key, out); return out;
}
export function TranslateSheet({ text, onClose }) {
  const [lang, setLang] = useState(getLang);
  const [res, setRes] = useState(null); // null = loading, '' = failed
  const [showOrig, setShowOrig] = useState(false);
  useEffect(() => {
    let on = true; setRes(null); setShowOrig(false);
    translateText(text, lang).then((x) => on && setRes(x)).catch(() => on && setRes(''));
    return () => { on = false; };
  }, [lang, text]);
  const pick = (l) => { setLang(l); try { localStorage.setItem('fynza_tr_lang', l); } catch (e) { /* ignore */ } };
  return (
    <Sheet title="Translate" onClose={onClose}>
      <label className="tr-lang">Translate to <select className="aud" value={lang} onChange={(e) => pick(e.target.value)} aria-label="Target language">{LANGS.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></label>
      {res === null && <p className="muted">Translating…</p>}
      {res === '' && <p className="muted" role="alert">Translation is temporarily unavailable.</p>}
      {res && <>
        <div className="seg" role="tablist"><button role="tab" aria-selected={!showOrig} className={!showOrig ? 'on' : ''} onClick={() => setShowOrig(false)}>Translated</button><button role="tab" aria-selected={showOrig} className={showOrig ? 'on' : ''} onClick={() => setShowOrig(true)}>Original</button></div>
        <p className="tr-text">{showOrig ? text : res}</p>
        <small className="muted">Translated by MyMemory{text.length > 450 ? ' (first 450 characters)' : ''}</small>
      </>}
    </Sheet>
  );
}

// ---------- Smart feed ranking (client-side, deterministic, never hides posts) ----------
const firstName = (u) => (u?.name || 'them').split(' ')[0];
function rankPosts(s, posts) {
  const meId = s.me; const now = Date.now();
  const inter = {};
  s.posts.forEach((p) => {
    const bump = (n) => { if (p.author !== meId) inter[p.author] = (inter[p.author] || 0) + n; };
    if (p.reactions && p.reactions[meId]) bump(1);
    (p.comments || []).forEach((c) => { if (c.author === meId) bump(1); (c.replies || []).forEach((r) => { if (r.author === meId) bump(1); }); });
  });
  const scored = posts.map((p) => {
    const age = Math.max(0, now - p.time) / 3600000;
    const recency = 50 * Math.pow(0.5, age / 12);
    let aff = 0; let label = '';
    if (p.author === meId) { aff = 14; label = 'New'; }
    else if (areFriends(s, meId, p.author)) { aff = 20; label = 'Friend'; }
    else if (s.follows.some(([a, b]) => a === meId && b === p.author)) { aff = 16; label = 'Friend'; }
    const n = inter[p.author] || 0;
    const ia = Math.min(20, 6 * Math.log2(1 + n));
    const engN = Object.keys(p.reactions || {}).length + 2 * (p.comments || []).reduce((m, c) => m + 1 + (c.replies || []).length, 0);
    const eng = 10 * Math.log10(1 + engN);
    const media = p.img || p.videoKey || p.videoUrl ? 3 : 0;
    const parts = [[aff, label === 'Friend' ? 'Friend' : ''], [ia, n > 0 ? 'You interact with ' + firstName(s.users[p.author]) : ''], [eng, engN >= 3 ? 'Popular' : ''], [recency, 'New']].filter((x) => x[1] && x[0] > 0);
    parts.sort((x, y) => y[0] - x[0]);
    return { p, score: recency + aff + ia + eng + media, why: parts.length ? parts[0][1] : 'New' };
  });
  scored.sort((x, y) => y.score - x.score || y.p.time - x.p.time || (x.p.id < y.p.id ? -1 : 1));
  return scored;
}
const AUD = { public: ['Public', IoGlobeOutline], friends: ['Friends', IoPeopleOutline], me: ['Only me', IoLockClosedOutline] };

export const canSee = (s, p) => {
  const u = s.me;
  if (!!p.cloud !== !!s.users[u]?.cloud) return false;
  if (isBlocked(s, u, p.author)) return false;
  if (p.author === u || p.aud === 'public') return true;
  return p.aud === 'friends' && areFriends(s, u, p.author);
};

// ---------- Stories ----------
const BGS = ['linear-gradient(160deg,#2E6BFF,#1A2BB8)', 'linear-gradient(160deg,#FF8F5A,#C2477B)', 'linear-gradient(160deg,#16A34A,#0E7490)', 'linear-gradient(160deg,#7C3AED,#DB2777)'];
const STORY_MS = 6000;

async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch (e) {
    try { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok; } catch (e2) { return false; }
  }
}
const pad2 = (n) => String(n).padStart(2, '0');
const localInput = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;

function Stories({ creating, setCreating }) {
  const s = useStore();
  const user = me(s);
  const [view, setView] = useState(null);
  const visible = liveStories(s).filter((x) => !!x.cloud === !!user.cloud && !isBlocked(s, user.id, x.author));
  const authors = [...new Set(visible.map((x) => x.author))].sort((p, q) => (p === user.id ? -1 : q === user.id ? 1 : Number(allSeen(visible.filter((x) => x.author === p))) - Number(allSeen(visible.filter((x) => x.author === q)))));
  const ordered = authors.flatMap((au) => visible.filter((x) => x.author === au).sort((p, q) => p.time - q.time));
  return (
    <>
      <div className="stories" aria-label="Stories">
        <button className="story add" onClick={() => setCreating(true)} aria-label="Create story">
          <Avatar user={user} size={64} /><i className="plus"><IoAdd size={16} /></i><span>{t('Create story')}</span>
        </button>
        {authors.map((au) => {
          const a = s.users[au];
          const first = ordered.find((x) => x.author === au);
          return (
            <button key={au} className="story" onClick={() => setView(ordered.indexOf(first))}>
              <Avatar user={a} size={64} ring seen={allSeen(visible.filter((x) => x.author === au))} /><span>{au === user.id ? t('Your story') : a?.name.split(' ')[0]}</span>
            </button>
          );
        })}
      </div>
      {creating && <StoryCreate onClose={() => setCreating(false)} />}
      {view !== null && <StoryView list={ordered} start={view} onClose={() => setView(null)} />}
    </>
  );
}

const SEEN_KEY = 'fz_seen_stories';
const seenSet = () => { try { return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || '[]')); } catch { return new Set(); } };
const markSeenLocal = (id) => { try { const a = [...seenSet(), id].slice(-300); localStorage.setItem(SEEN_KEY, JSON.stringify(a)); } catch { /* storage unavailable */ } };
export const allSeen = (list) => { const z = seenSet(); return list.length > 0 && list.every((x) => z.has(x.id)); };
const FILTERS = [['None', ''], ['Warm', 'sepia(.35) saturate(1.3) brightness(1.05)'], ['Cool', 'hue-rotate(185deg) saturate(1.1) brightness(1.05)'], ['B&W', 'grayscale(1)'], ['Vivid', 'saturate(1.7) contrast(1.1)'], ['Fade', 'contrast(.85) brightness(1.12) saturate(.8)']];
const STK = ['😀', '😍', '🔥', '❤️', '🎉', '👍', '😂', '✨', '🌈', '🎵', '📍', '💯'];
function bakeFilter(url, css) {
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => { try { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.filter = css; g.drawImage(im, 0, 0); res(c.toDataURL('image/jpeg', 0.85)); } catch { res(url); } };
    im.onerror = () => res(url); im.src = url;
  });
}
function StoryCreate({ onClose }) {
  useBackClose(onClose);
  const s0 = useStore();
  const [text, setText] = useState('');
  const [bg, setBg] = useState(BGS[0]);
  const [img0, setImg] = useState('');
  const file = useRef();
  const vfile = useRef();
  const [vid, setVid] = useState(null); // { file, url } video story (online account only)
  const [busy, setBusy] = useState(false);
  const [stk, setStk] = useState(null); // null | 'poll' | 'question'
  const [flt, setFlt] = useState('');
  const [close, setClose] = useState(() => !!mySettings(getState()).storyDefaultClose);
  const [mus, setMus] = useState(null); // { file, title } or { ext: {url,title,credit}, title }
  const [mp, setMp] = useState(false);
  const [pq, setPq] = useState('');
  const [opts, setOpts] = useState(['', '']);
  const [qp, setQp] = useState('Ask me anything');
  const cloudMe = () => me(s0).cloud;
  const post = async () => {
    let img = img0;
    if (!text.trim() && !img && !vid && !stk) return toast('Add some text, a photo or a video.');
    let poll = null; let question = '';
    if (stk === 'poll') {
      const o = opts.map((x) => x.trim()).filter(Boolean);
      if (!pq.trim() || o.length < 2) return toast('A poll needs a question and at least 2 options.');
      poll = { q: pq.trim(), options: o };
    } else if (stk === 'question') {
      if (!qp.trim()) return toast('Write a prompt for your question.');
      question = qp.trim();
    }
    setBusy(true);
    if (img && flt) img = await bakeFilter(img, flt);
    const err = cloudMe() ? await addStoryOnline({ text: text.trim(), img, bg, poll, question, audience: close ? 'close' : 'all', videoFile: vid?.file, audioFile: vid ? undefined : mus?.file, musicTitle: vid ? undefined : mus?.title, musicExt: vid ? undefined : mus?.ext }) : (addStory({ text: text.trim(), img, bg }), null);
    setBusy(false);
    if (err) return toast('Story failed: ' + err);
    toast('Story posted — it will stay for 24 hours.'); onClose();
  };
  const [tray, setTray] = useState('');
  const friendsL = Object.values(s0.users).filter((u) => u.id !== s0.me && areFriends(s0, s0.me, u.id) && !!u.cloud === !!cloudMe());
  const tools = [
    ['Stickers', '☺', 'stickers'], ['Text', 'Aa', 'text'],
    ...(cloudMe() && !vid ? [['Music', '♪', 'music']] : []),
    ['Mention', '@', 'mention'], ['Photo', '🖼', 'photo'],
    ...(cloudMe() ? [['Video', '🎬', 'video']] : []),
    ...(img0 ? [['Filters', '◐', 'filters']] : []),
    ...(cloudMe() ? [['Close friends', '★', 'close']] : []),
  ];
  const tap = (k) => { if (k === 'photo') return file.current.click(); if (k === 'video') return vfile.current.click(); if (k === 'close') { setClose(!close); return toast(close ? 'Story is for everyone.' : 'Close friends only.'); } setTray(tray === k ? '' : k); };
  return (
    <div className="sc-full" role="dialog" aria-label="Create story">
      <div className="sc-stage" style={{ background: img0 ? `#000 center/cover url(${img0})` : vid ? '#000' : bg }}>
        {vid && <video className="sc-vid" src={vid.url} muted loop autoPlay playsInline />}
        {img0 && flt && <span className="flt-prev" style={{ backgroundImage: `url(${img0})`, filter: flt }} />}
        {text && <p className="sc-text">{text}</p>}
        {!text && !img0 && !vid && <p className="sc-hint">Tap Text to write, or Photo / Video to add media</p>}
      </div>
      <button className="sc-x" aria-label="Close" onClick={onClose}>✕</button>
      <div className="sc-rail">{tools.map(([l, g, k]) => <button key={k} className={tray === k || (k === 'close' && close) ? 'on' : ''} onClick={() => tap(k)}><span>{l}</span><i>{g}</i></button>)}</div>
      <input ref={file} type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files[0]; if (f) { setImg(await compressImage(f, 800)); if (vid) { URL.revokeObjectURL(vid.url); setVid(null); } } e.target.value = ''; }} />
      <input ref={vfile} type="file" accept="video/mp4,video/webm,video/quicktime,video/*" hidden onChange={(e) => {
        const f = e.target.files[0]; e.target.value = ''; if (!f) return;
        if (!/^video\/(mp4|webm|quicktime)$/.test(f.type)) return toast('Please choose an MP4, WebM or MOV video.');
        if (f.size > 50 * 1024 * 1024) return toast('This video is too large (' + (f.size / 1048576).toFixed(1) + ' MB). The limit is 50 MB.');
        if (vid) URL.revokeObjectURL(vid.url);
        setImg(''); setFlt(''); setMus(null); setVid({ file: f, url: URL.createObjectURL(f) }); toast('Video added. Tap Share now to post.');
      }} />
      {tray && (
        <div className="sc-tray">
          <div className="sc-tray-h"><b>{{ stickers: 'Add a sticker', text: 'Text', music: 'Music', mention: 'Mention a friend', filters: 'Filters' }[tray]}</b><button onClick={() => setTray('')}>Close</button></div>
          {tray === 'stickers' && <>
            <div className="row gap stk-emo">{STK.map((e) => <button key={e} className="btn ghost sm" onClick={() => setText((t) => (t + e).slice(0, 140))}>{e}</button>)}</div>
            {cloudMe() ? <>
              <div className="row gap"><button className={'btn ghost sm' + (stk === 'poll' ? ' on' : '')} onClick={() => setStk(stk === 'poll' ? null : 'poll')}>Poll</button><button className={'btn ghost sm' + (stk === 'question' ? ' on' : '')} onClick={() => setStk(stk === 'question' ? null : 'question')}>Question</button></div>
              {stk === 'poll' && <>
                <input className="input" maxLength={80} placeholder="Poll question" aria-label="Poll question" value={pq} onChange={(e) => setPq(e.target.value)} />
                {opts.map((o, n) => <input key={n} className="input" maxLength={40} placeholder={'Option ' + (n + 1)} value={o} onChange={(e) => setOpts(opts.map((x, k) => (k === n ? e.target.value : x)))} />)}
                {opts.length < 4 && <button className="btn ghost sm" onClick={() => setOpts([...opts, ''])}>+ Add option</button>}
              </>}
              {stk === 'question' && <input className="input" maxLength={80} placeholder="Your prompt, e.g. Ask me anything" value={qp} onChange={(e) => setQp(e.target.value)} />}
            </> : <small className="muted">Polls and questions need an online account.</small>}
          </>}
          {tray === 'text' && <>
            <textarea className="input" rows={2} maxLength={140} placeholder="Write something…" value={text} onChange={(e) => setText(e.target.value)} aria-label="Story text" autoFocus />
            <div className="row gap">{BGS.map((b) => <button key={b} aria-label="Background" className={'swatch' + (bg === b && !img0 ? ' on' : '')} style={{ background: b }} onClick={() => { setBg(b); setImg(''); }} />)}</div>
          </>}
          {tray === 'music' && <div className="stk-box mus-box">
            <div className="row gap"><button className="btn primary sm" onClick={() => setMp(true)}>{mus?.title ? 'Change music' : 'Add music'}</button>{mus && <button className="btn ghost sm" onClick={() => setMus(null)}>Remove</button>}</div>
            {mus?.ext && <p className="muted">♪ <b>{mus.ext.title}</b></p>}
            {mp && <MusicPicker onClose={() => setMp(false)} onPick={(x) => { setMus({ ext: x, title: x.title }); setTray(''); }} />}
            <small className="muted">Use only music you own or have the right to share.</small>
          </div>}
          {tray === 'mention' && (friendsL.length ? <div className="sc-ment">{friendsL.map((u) => <button key={u.id} className="menu-item" onClick={() => { setText((t) => (t + (t && !t.endsWith(' ') ? ' ' : '') + '@' + u.username + ' ').slice(0, 140)); setTray(''); }}><Avatar user={u} size={30} /> <b>{u.name}</b> <small className="muted">@{u.username}</small></button>)}</div> : <p className="muted">Add friends first, then you can mention them here.</p>)}
          {tray === 'filters' && <div className="row gap flt-row">{FILTERS.map(([n, c]) => <button key={n} className={'btn ghost sm' + (flt === c ? ' on' : '')} onClick={() => setFlt(c)}>{n}</button>)}</div>}
        </div>
      )}
      <button className="sc-share" disabled={busy} onClick={post}>{busy ? 'Uploading…' : 'Share now'} ➤</button>
    </div>
  );
}

const RX_SET = [['like', 'Like'], ['love', 'Love'], ['care', 'Care'], ['haha', 'Haha'], ['wow', 'Wow'], ['sad', 'Sad'], ['angry', 'Angry']];
const RX_EMOJI = { like: '👍', love: '❤️', care: '🥰', haha: '😂', wow: '😮', sad: '😢', angry: '😡' };
const RxOrEmoji = ({ v }) => (RX_EMOJI[v] ? <RxIcon type={v} size={26} /> : <span style={{ fontSize: 22 }}>{v}</span>);
function StoryReply({ st, pause }) {
  const s = useStore();
  const [t, setT] = useState(''); const [busy, setBusy] = useState(false); const [open, setOpen] = useState(false);
  const online = !!me(s)?.cloud;
  const [mine, setMine] = useState('');
  const react = async (e) => {
    if (!online || !st.cloud) return sendTo(RX_EMOJI[e] || e);
    try { await reactStory(st.id, e); setMine(e); toast('You reacted: ' + (RX_SET.find((x) => x[0] === e) || [e, e])[1]); } catch (x) { toast('Could not react: ' + x.message); }
  };
  const sendTo = async (text) => {
    if (!text.trim() || busy) return; setBusy(true);
    try {
      let id;
      if (online) { const r = await openChatOnline(st.author); if (r.error) throw new Error(r.error); id = r.id; } else id = openChat(st.author);
      await sendMessage(id, 'Replied to your story: ' + text.trim());
      setT(''); toast('Sent.');
    } catch (e) { toast('Could not send: ' + e.message); }
    setBusy(false);
  };
  return (
    <div className="story-reply" onPointerDown={(e) => e.stopPropagation()}>
      <div className="story-emo always">{RX_SET.map(([k, lab]) => <button key={k} className={mine === k ? 'on' : ''} aria-label={lab} onClick={() => react(k)}><RxIcon type={k} size={34} /></button>)}</div>
      <form onSubmit={(e) => { e.preventDefault(); sendTo(t); }}>
        <input aria-label="Reply to story" placeholder="Send message" maxLength={300} value={t} onFocus={() => { pause(true); setOpen(true); }} onBlur={() => { pause(false); setTimeout(() => setOpen(false), 200); }} onChange={(e) => setT(e.target.value)} />
        {t.trim() ? <button className="story-send" disabled={busy}>Send</button> : <button type="button" className="story-heart" aria-label="Send a heart" onClick={() => react('love')}>♡</button>}
      </form>
    </div>
  );
}

export function StoryView({ list, start, onClose }) {
  useBackClose(onClose);
  const s = useStore();
  const [i, setI] = useState(start);
  const [pct, setPct] = useState(0);
  const paused = useRef(false);
  const down = useRef(0);
  const [vw, setVw] = useState(null); // viewers list sheet
  const [roff, setRoff] = useState({});
  const [hl, setHl] = useState(null);
  const [dots, setDots] = useState(false);
  const [send, setSend] = useState(false);
  const st = list[i];
  const sidRef = useRef(); sidRef.current = st?.id;
  const online = !!me(s)?.cloud;
  const [muted, setMuted] = useState(false);
  const aud = useRef();
  const vref = useRef(); // video story element
  const [vmuted, setVmuted] = useState(false);
  useEffect(() => { if (vref.current) vref.current.muted = vmuted; }, [vmuted, i]);
  useEffect(() => { const a = aud.current; if (a && st?.audioUrl) { a.currentTime = 0; a.play().catch(() => {}); } }, [st?.id]); // eslint-disable-line
  useEffect(() => { if (st) markSeenLocal(st.id); if (online && st && st.author !== s.me) markStorySeen(st.id).catch(() => {}); }, [st?.id]); // eslint-disable-line
  const showViewers = async () => { paused.current = true; try { const [v, rx] = await Promise.all([storyViewers(st.id), storyReactions(st.id).catch(() => [])]); const m = {}; (rx || []).forEach((r) => { m[r.user_id] = r.emoji; }); setVw((v || []).map((x) => ({ ...x, emoji: m[x.id] }))); } catch (e) { toast('Could not load viewers.'); paused.current = false; } };
  const group = list.map((x, k) => [x, k]).filter(([x]) => x.author === st?.author).map(([, k]) => k);
  const next = () => (i < list.length - 1 ? (setI(i + 1), setPct(0)) : onClose());
  const prev = () => (i > 0 && list[i - 1].author === st.author ? (setI(i - 1), setPct(0)) : setPct(0));
  useEffect(() => {
    let raf; let last = performance.now();
    const tick = (t) => {
      const v = vref.current;
      if (v && v.dataset.sid === String(sidRef.current)) { // video story: progress follows the video; holding pauses it
        if (paused.current) { if (!v.paused) v.pause(); } else if (v.paused && !v.ended) v.play().catch(() => {});
        if (Number.isFinite(v.duration) && v.duration > 0) setPct((v.currentTime / v.duration) * 100);
      } else if (!v && !paused.current) setPct((p) => p + ((t - last) / STORY_MS) * 100);
      last = t; raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [i]);
  useEffect(() => { if (pct >= 100) next(); }); // eslint-disable-line
  if (!st) return null;
  const a = s.users[st.author];
  const pos = group.indexOf(i);
  const onDown = () => { paused.current = true; down.current = Date.now(); };
  const onUp = (e) => {
    paused.current = false;
    if (Date.now() - down.current < 250) { const r = e.currentTarget.getBoundingClientRect(); (e.clientX - r.left < r.width * 0.35 ? prev : next)(); }
  };
  return (
    <div className="story-view" style={{ background: st.img ? `#000 center/contain no-repeat url(${st.img})` : st.video ? '#000' : st.bg }}>
      {st.video && <video ref={vref} key={st.id} data-sid={st.id} className="story-vid" src={st.video} playsInline autoPlay preload="auto"
        onLoadedData={(e) => { const v = e.currentTarget; v.muted = vmuted; v.play().catch(() => { v.muted = true; setVmuted(true); v.play().catch(() => {}); }); }}
        onEnded={() => setPct(100)} onError={() => { toast('This video could not be played.'); next(); }} />}
      {st.video && <button className="icon-btn story-vmute" aria-label={vmuted ? 'Unmute video' : 'Mute video'} onClick={() => setVmuted(!vmuted)}>{vmuted ? '🔇' : '🔊'}</button>}
      <div className="story-tap" onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => { paused.current = false; }} onContextMenu={(e) => e.preventDefault()} aria-label="Story: tap right for next, left for previous, hold to pause" />
      <div className="story-bars">{group.map((k, n) => <div key={k} className="story-bar2"><i style={{ width: (n < pos ? 100 : n === pos ? Math.min(100, pct) : 0) + '%' }} /></div>)}</div>
      <div className="story-who"><Avatar user={a} size={36} /><b>{a?.name}</b><small>{timeAgo(st.time)}</small>{st.audience === 'close' && <span className="cf-badge">★ Close friends</span>}</div>
      <button className="icon-btn story-x" aria-label="Close story" onClick={onClose}>✕</button>
      {st.audioUrl && <>
        <audio ref={aud} key={st.id} src={st.audioUrl} loop autoPlay muted={muted} preload="auto" />
        <button className="music-pill" onClick={() => setMuted(!muted)} aria-label={muted ? 'Unmute music' : 'Mute music'}>{st.musicArt ? <img className="mp-art" src={st.musicArt} alt="" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.style.display = 'none'; }} /> : null}<span className={'eq' + (muted ? ' off' : '')}><i /><i /><i /></span><span className="mt">{st.music || 'Music'}{st.musicCredit ? <small>{st.musicCredit.split(' · ').slice(0, 2).join(' · ')}</small> : null}</span>{muted ? '🔇' : '🔊'}</button>
      </>}
      {st.text && <p className="story-text">{st.text}</p>}
      {online && st.cloud && (st.poll || st.question) && <StorySticker key={st.id} st={st} owner={st.author === s.me} pause={(v) => { paused.current = v; }} />}
      {st.author !== s.me && (roff[st.id] ?? st.repliesOff) && <div className="story-reply"><small className="muted" style={{ color: '#fff', opacity: .85 }}>Replies and reactions are turned off for this story.</small></div>}
      {st.author !== s.me && !(roff[st.id] ?? st.repliesOff) && <StoryReply key={st.id} st={st} pause={(v) => { paused.current = v; }} />}
      {st.author === s.me && online && <button className="btn ghost sm story-views" onClick={showViewers}>👁 Viewers</button>}
      {hl && <HighlightPicker story={hl} onClose={() => { setHl(null); paused.current = false; }} />}
      {vw && <Sheet title={'Seen by ' + vw.length} onClose={() => { setVw(null); paused.current = false; }}>{vw.length ? vw.map((v) => <a key={v.id} className="menu-item" href={'#/profile/' + v.id}><Avatar user={{ name: v.name, avatar: v.avatar_url }} size={32} /> <span className="grow">{v.name}</span> {v.emoji && <RxOrEmoji v={v.emoji} />} <small className="muted">{timeAgo(new Date(v.viewed_at).getTime())}</small></a>) : <p className="muted pad">No one has seen this story yet.</p>}</Sheet>}
      <button className="icon-btn story-dots" aria-label="More" onClick={() => { paused.current = true; setDots(true); }}>⋯</button>
      {dots && <Sheet title="Story" onClose={() => { setDots(false); paused.current = false; }}>
        {st.author === s.me ? <>
          <button className="menu-item danger" onClick={() => { deleteStory(st.id); setDots(false); onClose(); toast('Story deleted.'); }}>Delete</button>
          {st.cloud && <button className="menu-item" onClick={() => { setDots(false); setTimeout(() => setSend(true), 150); }}>Send story link</button>}
          {st.cloud && <button className="menu-item" onClick={async () => { setDots(false); paused.current = false; toast((await copyText(storyLink(st.id))) ? 'Story link copied. Only people who can see the story (for 24 hours) can open it.' : storyLink(st.id)); }}>Copy story link</button>}
          <button className="menu-item" onClick={() => { setDots(false); onClose(); go('#/archive'); }}>Story archive (stories are kept here after 24 hours)</button>
          {st.img && <a className="menu-item" href={st.img} download={'fynza-story-' + st.id + '.jpg'} onClick={() => setDots(false)}>Save photo</a>}
          {st.video && <a className="menu-item" href={st.video} download={'fynza-story-' + st.id + '.mp4'} onClick={() => setDots(false)}>Save video</a>}
          {st.cloud && <button className="menu-item" onClick={() => { setDots(false); paused.current = true; setHl(st); }}>Add to highlight</button>}
          {online && <button className="menu-item" onClick={() => { setDots(false); showViewers(); }}>Viewers and reactions</button>}
          {st.cloud && <button className="menu-item" onClick={async () => { setDots(false); const off = !(roff[st.id] ?? st.repliesOff); try { await setStoryReplies(st.id, off); setRoff({ ...roff, [st.id]: off }); toast(off ? 'Replies and reactions turned off.' : 'Replies and reactions turned on.'); } catch (e) { toast('Could not change: ' + e.message); } }}>{(roff[st.id] ?? st.repliesOff) ? 'Turn on replies and reactions' : 'Turn off replies and reactions'}</button>}
          <button className="menu-item" onClick={() => { setDots(false); onClose(); go('#/settings/privacy'); }}>Go to story settings</button>
        </> : <>
          {st.cloud && online && (st.audience || 'all') === 'all' && <button className="menu-item" onClick={() => { setDots(false); setTimeout(() => setSend(true), 150); }}>Send to a friend</button>}
          <button className="menu-item" onClick={() => { setDots(false); paused.current = false; askReport('user', st.author); }}>Report story</button>
        </>}
      </Sheet>}
      {send && <StorySend story={st} onClose={() => { setSend(false); paused.current = false; }} />}
    </div>
  );
}

function StorySticker({ st, owner, pause }) {
  const [cnt, setCnt] = useState(null); // { counts, mine }
  const [ans, setAns] = useState('');
  const [sent, setSent] = useState(false);
  const [list, setList] = useState(null);
  const [busy, setBusy] = useState(false);
  const norm = (r) => { const x = Array.isArray(r) ? r[0] : r; return x && Array.isArray(x.counts) ? x : null; };
  useEffect(() => { if (st.poll) storyPollCounts(st.id).then((r) => setCnt(norm(r))).catch(() => {}); }, [st.id]); // eslint-disable-line
  const vote = async (n) => { if (busy) return; setBusy(true); try { setCnt(norm(await voteStoryPoll(st.id, n))); } catch (e) { toast('Could not save your vote.'); } setBusy(false); };
  const send = async () => { if (!ans.trim()) return; setBusy(true); try { await answerStoryQuestion(st.id, ans.trim()); setSent(true); setAns(''); toast('Answer sent.'); } catch (e) { toast('Could not send your answer.'); } setBusy(false); };
  const openAnswers = async () => { pause(true); try { setList(await storyAnswersList(st.id) || []); } catch (e) { toast('Could not load answers.'); pause(false); } };
  const total = cnt ? cnt.counts.reduce((a, b) => a + b, 0) : 0;
  const showBars = cnt && (cnt.mine !== null && cnt.mine !== undefined || owner);
  return (
    <div className="stk" onPointerDown={(e) => e.stopPropagation()}>
      {st.poll && <div className="stk-poll"><b>{st.poll.q}</b>
        {st.poll.options.map((o, n) => {
          const pc = total ? Math.round(((cnt.counts[n] || 0) / total) * 100) : 0;
          return <button key={n} className={'stk-opt' + (showBars ? ' voted' : '') + (cnt && cnt.mine === n ? ' mine' : '')} disabled={busy || owner || showBars} onClick={() => vote(n)}>
            {showBars && <i style={{ width: pc + '%' }} />}<span>{o}</span>{showBars && <small>{pc}%</small>}</button>;
        })}
        {owner && cnt && <small>{total} {total === 1 ? 'vote' : 'votes'}</small>}
      </div>}
      {st.question && <div className="stk-q"><b>{st.question}</b>
        {owner ? <button className="btn ghost sm" onClick={openAnswers}>Answers</button>
          : sent ? <small>Thanks! Your answer was sent.</small>
            : <div className="row gap"><input className="input" maxLength={300} placeholder="Type your answer…" aria-label="Your answer" value={ans} onFocus={() => pause(true)} onBlur={() => pause(false)} onChange={(e) => setAns(e.target.value)} /><button className="btn primary sm" disabled={busy || !ans.trim()} onClick={send}>Send</button></div>}
      </div>}
      {list && <Sheet title={'Answers (' + list.length + ')'} onClose={() => { setList(null); pause(false); }}>{list.length ? list.map((a) => <div key={a.id} className="menu-item stk-ans"><b>{a.name}</b><span>{a.answer}</span><small className="muted">{timeAgo(new Date(a.at).getTime())}</small></div>) : <p className="muted pad">No answers yet.</p>}</Sheet>}
    </div>
  );
}

// ---------- Welcome card ----------
function WelcomeCard() {
  const s = useStore();
  const user = me(s);
  const key = 'fynza_welcome_off_' + user.id;
  const [off, setOff] = useState(() => { try { return localStorage.getItem(key) === '1'; } catch (e) { return false; } });
  if (off || !user.cloud || !user.created || Date.now() - user.created > 7 * 86400000) return null;
  const hasPhoto = !!user.avatar;
  const hasFriend = s.friends.some(([x, y]) => x === user.id || y === user.id);
  const hasPost = s.posts.some((p) => p.author === user.id && p.cloud && !p.groupId);
  const items = [[hasPhoto, 'Add a profile photo', '#/profile/' + user.id], [hasFriend, 'Add a friend', '#/friends'], [hasPost, 'Share your first post', '#/feed']];
  const done = items.filter((i) => i[0]).length;
  const dismiss = () => { setOff(true); try { localStorage.setItem(key, '1'); } catch (e) { /* ignore */ } };
  return (
    <section className="card pad welcome-card" aria-label="Welcome">
      <div className="row gap"><b className="grow">Welcome to FYNZA, {user.name.split(' ')[0]}!</b><button className="icon-btn" aria-label="Dismiss welcome card" onClick={dismiss}>✕</button></div>
      <p className="muted">{done} of 3 done. Finish these steps to get started.</p>
      {items.map(([ok, label, href]) => (
        <a key={label} className={'wc-item' + (ok ? ' ok' : '')} href={href}><span className="wc-tick">{ok ? '✓' : ''}</span>{label}</a>
      ))}
    </section>
  );
}

// ---------- Composer ----------
export function Composer({ onStory }) {
  const s = useStore();
  const user = me(s);
  const [text, setText] = useState('');
  const [img, setImg] = useState('');
  const [vid, setVid] = useState(null);
  const [aud, setAud] = useState(mySettings(s).postAudience);
  const [busy, setBusy] = useState(false);
  const [sched, setSched] = useState(false);
  const [when, setWhen] = useState('');
  const [poll, setPoll] = useState(null); // { opts: [], multi, days }
  const [pct, setPct] = useState(-1); const [alt, setAlt] = useState('');
  useEffect(() => { const h = (e) => setPct(e.detail); window.addEventListener('fz-upload', h); return () => window.removeEventListener('fz-upload', h); }, []);
  const [vEditing, setVEditing] = useState(false); const [aiBusy, setAiBusy] = useState(''); const [aiOut, setAiOut] = useState(null);
  const [editing, setEditing] = useState(false); const [draftsOpen, setDraftsOpen] = useState(false);
  const aiPhoto = async (kind) => {
    setAiBusy(kind); setAiOut(null);
    try {
      const im = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = img; });
      const k = Math.min(1, 1024 / Math.max(im.width, im.height)); const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      const prompt = kind === 'alt' ? 'Describe this photo in one or two plain sentences for a person who cannot see it. No introduction.' : 'Write 3 short, friendly social media captions for this photo, one per line, no numbering. Match the language of: ' + (text || 'English');
      const r = await callFunction('ai-chat', { provider: 'gemini', image: c.toDataURL('image/jpeg', 0.8), messages: [{ role: 'user', content: prompt }] });
      setAiOut({ kind, lines: String(r.text || '').split('\n').map((x) => x.replace(/^[-*\d.\s]+/, '').trim()).filter(Boolean).slice(0, 3) });
    } catch (e) { toast(e.message || 'The assistant could not look at this photo.'); }
    setAiBusy('');
  };
  const nDrafts = draftsOf(s).length;
  const imgRef = useRef(); const vidRef = useRef();
  const minV = () => localInput(new Date(Date.now() + 60000));
  const maxV = () => localInput(new Date(Date.now() + 365 * 86400000));
  const post = async () => {
    if (!text.trim() && !img && !vid) return;
    if (!confirmSendLinks(text)) return;
    let pollBody = null;
    if (poll) {
      const o = poll.opts.map((x) => x.trim()).filter(Boolean);
      if (!text.trim()) return toast('Write the poll question in the post box.');
      if (o.length < 2) return toast('A poll needs at least 2 options.');
      pollBody = { options: o.slice(0, 6), multi: poll.multi, endsAt: poll.days ? new Date(Date.now() + poll.days * 86400000).toISOString() : null };
    }
    let publishAt = null;
    if (user.cloud && sched) {
      const t = Date.parse(when);
      if (!when || !t) return toast('Pick a date and time to schedule.');
      if (t < Date.now() + 55000) return toast('Choose a time at least 1 minute from now.');
      if (t > Date.now() + 365 * 86400000) return toast('You can schedule up to 1 year ahead.');
      publishAt = t;
    }
    setBusy(true);
    try {
      if (user.cloud) {
        const err = await addPostOnline({ text: text.trim(), imgDataUrl: img, videoFile: vid, aud, publishAt, poll: pollBody, alt: img ? alt : '' });
        if (err) { toast('Post failed: ' + err); setBusy(false); return; }
        setText(''); setImg(''); setVid(null); setSched(false); setWhen(''); setPoll(null); setAlt(''); toast(publishAt ? 'Post scheduled.' : 'Post published online.');
      } else {
        const videoKey = vid ? await saveVideo(vid) : '';
        addPost({ text: text.trim(), img, videoKey, aud });
        setText(''); setImg(''); setVid(null); toast('Post published.');
        if (saveError) toast(saveError);
      }
    } catch (e) { toast('Could not post. Please try again.'); }
    setBusy(false);
  };
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const h = (e) => {
      if (typeof e.detail === 'string' && e.detail.startsWith('tag:')) { setOpen(true); setText((x) => x || e.detail.slice(4) + ' '); }
      if (e.detail === 'photo') imgRef.current && imgRef.current.click();
      if (e.detail === 'video') vidRef.current && vidRef.current.click();
      if (e.detail === 'poll' && user.cloud) { setOpen(true); setPoll((p0) => p0 || { opts: ['', ''], multi: false, days: 1 }); }
      if (e.detail === 'schedule' && user.cloud) { setOpen(true); setSched(true); setWhen((w) => w || minV()); }
    };
    window.addEventListener('fynza-create', h);
    return () => window.removeEventListener('fynza-create', h);
  }, [user.cloud]); // eslint-disable-line
  const active = open || !!text || !!img || !!vid || sched || !!poll;
  return (
    <section className="card composer">
      <div className="row gap comp-row">
        <Avatar user={user} size={38} onClick={() => go('#/profile/' + user.id)} />
        <textarea className="comp-input" rows={text.length > 60 ? 3 : 1} placeholder="What's on your mind?" value={text} onFocus={() => setOpen(true)} onChange={(e) => setText(e.target.value)} aria-label="Write a post" />
        <button className="comp-mini" aria-label="Add photo" onClick={() => imgRef.current.click()}><IoImage size={20} color="#16A34A" /></button>
      </div>
      {active && (() => { const w = (text.match(/#[\p{L}\p{N}_]*$/u) || [])[0]; if (!w) return null; const sg = trendingTags(s, 30).filter((t) => t.tag.startsWith(w.toLowerCase()) && t.tag !== w.toLowerCase()).slice(0, 5); return sg.length ? <div className="chips" aria-label="Hashtag suggestions">{sg.map((t) => <button key={t.tag} className="chip" onClick={() => setText(text.slice(0, text.length - w.length) + t.tag + ' ')}>{t.tag}</button>)}</div> : null; })()}
      {user.cloud && active && (text.trim() || nDrafts > 0 || (mySettings(s).templates || []).length > 0) && <div className="row gap draft-row">{text.trim() && <button className="btn ghost sm" onClick={() => { saveDrafts([newDraft(text.trim()), ...draftsOf(s)]); setText(''); toast('Draft saved.'); }}>Save draft</button>}{(nDrafts > 0 || (mySettings(s).templates || []).length > 0) && <button className="btn ghost sm" onClick={() => setDraftsOpen(true)}>Drafts ({nDrafts}) · Templates</button>}</div>}
      {draftsOpen && <DraftsSheet onClose={() => setDraftsOpen(false)} onPick={(d) => { setText(d.text); setOpen(true); if (!d.keep) saveDrafts(draftsOf(s).filter((x) => x.id !== d.id)); setDraftsOpen(false); }} />}
      {poll && (
        <div className="poll-edit">
          <b>Poll</b> <small className="muted">Your post text is the question. Votes are private.</small>
          {poll.opts.map((o, i) => <input key={i} className="input" maxLength={60} placeholder={'Option ' + (i + 1)} aria-label={'Poll option ' + (i + 1)} value={o} onChange={(e) => setPoll({ ...poll, opts: poll.opts.map((x, j) => (j === i ? e.target.value : x)) })} />)}
          <div className="row gap">
            {poll.opts.length < 6 && <button className="btn ghost sm" onClick={() => setPoll({ ...poll, opts: [...poll.opts, ''] })}>+ Option</button>}
            <label className="row gap"><input type="checkbox" checked={poll.multi} onChange={(e) => setPoll({ ...poll, multi: e.target.checked })} /> Multiple choices</label>
            <select className="input sm" aria-label="Poll length" value={poll.days} onChange={(e) => setPoll({ ...poll, days: +e.target.value })}><option value={1}>1 day</option><option value={3}>3 days</option><option value={7}>7 days</option><option value={0}>No end</option></select>
            <button className="btn ghost sm" onClick={() => setPoll(null)}>Remove poll</button>
          </div>
        </div>
      )}
      {img && user.cloud && <div className="chips"><button className="chip" disabled={!!aiBusy} onClick={() => aiPhoto('alt')}>{aiBusy === 'alt' ? 'Looking…' : '✨ Describe photo'}</button><button className="chip" disabled={!!aiBusy} onClick={() => aiPhoto('cap')}>{aiBusy === 'cap' ? 'Thinking…' : '✨ Suggest captions'}</button></div>}
      {aiOut && <div className="card pad"><small className="muted">AI suggestion. Nothing is posted until you tap Post. Tap one to use it.</small>{aiOut.lines.map((l, i) => <button key={i} className="menu-item" onClick={() => { if (aiOut.kind === 'alt') setAlt(l.slice(0, 300)); else setText(l); setAiOut(null); }}>{l}</button>)}<button className="btn ghost sm" onClick={() => setAiOut(null)}>Dismiss</button></div>}
      {img && <div className="row gap"><button className="btn ghost sm" onClick={() => setEditing(true)}>✎ Edit photo</button><input className="input grow" maxLength={300} placeholder="Describe the photo for people who cannot see it (optional)" aria-label="Photo description" value={alt} onChange={(e) => setAlt(e.target.value)} /></div>}
      {editing && <PhotoEditor src={img} onClose={() => setEditing(false)} onDone={(d) => { setImg(d); setEditing(false); }} />}
      {img && <div className="preview"><img src={img} alt="" /><button className="icon-btn x" aria-label="Remove photo" onClick={() => setImg('')}>✕</button></div>}
      {vid && <div className="preview"><span className="chip">🎬 {vid.name}</span><button className="icon-btn x" aria-label="Remove video" onClick={() => setVid(null)}>✕</button></div>}
      {vid && user.cloud && !!window.MediaRecorder && <button className="btn ghost sm" onClick={() => setVEditing(true)}>✂ Edit video</button>}
      {vEditing && vid && <VideoEditor file={vid} onClose={() => setVEditing(false)} onDone={(f) => { if (f.size > 45e6) toast('The edited video is too large (max 45 MB). Trim it shorter.'); else { setVid(f); setVEditing(false); } }} />}
      <input ref={imgRef} type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files[0]; if (f) { setImg(await compressImage(f)); setOpen(true); } e.target.value = ''; }} />
      <input ref={vidRef} type="file" accept="video/*" hidden onChange={(e) => { const f = e.target.files[0]; if (f) { if (f.size > (user.cloud ? 45e6 : 60e6)) toast('Video must be under ' + (user.cloud ? '45' : '60') + ' MB.'); else { setVid(f); setOpen(true); } } e.target.value = ''; }} />
      {user.cloud && sched && (
        <div className="sched-row"><label>Publish on <input type="datetime-local" className="input" value={when} min={minV()} max={maxV()} onChange={(e) => setWhen(e.target.value)} aria-label="Schedule date and time" /></label>
          <small className="muted">Time Capsule: only you can see it until then (up to 1 year ahead).</small></div>
      )}
      {active && <div className="comp-actions">
        <select className="aud" value={aud} onChange={(e) => setAud(e.target.value)} aria-label="Audience">
          <option value="public">🌐 Public</option><option value="friends">👥 Friends</option><option value="me">🔒 Only me</option>
        </select>
        <button className="btn primary sm" disabled={busy || (!text.trim() && !img && !vid)} onClick={post}>{busy && pct >= 0 ? 'Uploading ' + pct + '%' : user.cloud && sched ? 'Schedule' : 'Post'}</button>
      </div>}
    </section>
  );
}

// ---------- Comments ----------
// Shows @username in a post/comment as a link to that person's profile (only when we know the person; otherwise it stays plain text).
export function MentionText({ text, users }) {
  const str = String(text || ''); if (!str.includes('@')) return str;
  const re = /(^|[^a-z0-9_.@])@([a-z0-9_.]{3,20})/gi; const out = []; let last = 0; let m; let i = 0;
  while ((m = re.exec(str))) {
    const name = m[2].replace(/\.+$/, '').toLowerCase(); if (name.length < 3) continue;
    const hit = Object.entries(users || {}).find(([, x]) => x && x.username && x.username.toLowerCase() === name); if (!hit) continue;
    const at = m.index + m[1].length; if (at > last) out.push(str.slice(last, at));
    out.push(<a key={i++} className="mention" href={'#/profile/' + hit[0]}>{str.slice(at, at + 1 + name.length)}</a>); last = at + 1 + name.length;
  }
  if (!out.length) return str; if (last < str.length) out.push(str.slice(last)); return <>{out}</>;
}

function Comments({ post }) {
  const s = useStore();
  const [t, setT] = useState('');
  const [reply, setReply] = useState(null); // top-level comment id
  const [showAll, setShowAll] = useState(false);
  const [openReplies, setOpenReplies] = useState({});
  const [trText, setTrText] = useState('');
  const [sug, setSug] = useState(null); const [sugBusy, setSugBusy] = useState(false);
  const suggest = async () => {
    setSugBusy(true); setSug(null);
    try {
      const tgt = reply && post.comments.find((c) => c.id === reply);
      const prompt = 'Write 3 short, friendly, respectful ' + (tgt ? 'replies to this comment' : 'comments for this social media post') + ', one per line, no numbering, no quotes, under 15 words each. Use the same language as the text.\nPost: ' + (post.text || '').slice(0, 400) + (tgt ? '\nComment: ' + tgt.text.slice(0, 300) : '');
      const r = await callFunction('ai-chat', { provider: 'gemini', mode: 'general', messages: [{ role: 'user', content: prompt }] });
      setSug(String(r.text || '').split('\n').map((x) => x.replace(/^[-*\d.\s"]+|"$/g, '').trim()).filter(Boolean).slice(0, 3));
    } catch (e) { toast(e.message || 'Suggestions are not available right now.'); }
    setSugBusy(false);
  };
  const send = (e) => { e.preventDefault(); if (!t.trim()) return; addComment(post.id, t.trim(), reply); if (reply) setOpenReplies((o) => ({ ...o, [reply]: true })); setT(''); setReply(null); };
  const one = (c, top, sub) => {
    const a = s.users[c.author];
    const likes = c.likes || [];
    const liked = likes.includes(s.me);
    if (hitsHidden(hiddenWordsOf(s), c.text) && c.author !== s.me) return null;
    return (
      <div key={c.id} className={'comment' + (sub ? ' sub' : '')}>
        <Avatar user={a} size={sub ? 28 : 34} />
        <div><div className="bubble"><b>{a?.name || 'Unknown'}</b><p><MentionText text={c.text} users={s.users} /></p>{likes.length > 0 && <span className="c-likes" aria-label={likes.length + ' likes'}>👍 {likes.length}</span>}</div>
          <small>{timeAgo(c.time)} · <button className={'link-btn' + (liked ? ' on' : '')} onClick={() => toggleCommentLike(post.id, c.id)}>{liked ? 'Liked' : 'Like'}</button> · <button className="link-btn" onClick={() => setReply(top.id)}>Reply</button> · <button className="link-btn" onClick={() => setTrText(c.text)}>Translate</button>
            {c.author === s.me && <> · <button className="link-btn danger" onClick={() => { deleteComment(post.id, c.id); toast('Comment deleted.'); }}>Delete</button></>}</small></div>
      </div>
    );
  };
  const rs = (mySettings(s).restricted || []);
  const all = post.comments.filter((c) => !rs.includes(c.author) || c.author === s.me);
  const shown = showAll ? all : all.slice(-3);
  const target = reply && all.find((c) => c.id === reply);
  return (
    <div className="comments">
      {all.length > shown.length && <button className="link-btn" onClick={() => setShowAll(true)}>View {all.length - shown.length} more comments</button>}
      {shown.map((c) => {
        const open = openReplies[c.id];
        const reps = open ? c.replies : c.replies.slice(0, 1);
        return (<div key={c.id}>{one(c, c)}{reps.map((r) => one(r, c, true))}
          {c.replies.length > 1 && !open && <button className="link-btn reply-more" onClick={() => setOpenReplies((o) => ({ ...o, [c.id]: true }))}>View {c.replies.length - 1} more {c.replies.length - 1 === 1 ? 'reply' : 'replies'}</button>}</div>);
      })}
      <form className="row gap" onSubmit={send}>
        <input className="input" aria-label="Write a comment" placeholder={reply ? 'Write a reply…' : 'Write a comment…'} value={t} onChange={(e) => setT(e.target.value)} />
        {post.cloud && <button type="button" className="icon-btn" aria-label="Suggest replies with AI" title="Suggest with AI" disabled={sugBusy} onClick={suggest}>{sugBusy ? '…' : '✨'}</button>}
        <button className="icon-btn send" aria-label="Send comment"><IoSend size={20} /></button>
      </form>
      {sug && <div className="ev-chips">{sug.map((x) => <button key={x} type="button" className="chip" onClick={() => { setT(x); setSug(null); }}>{x}</button>)}<button type="button" className="chip" onClick={() => setSug(null)}>✕</button></div>}
      {trText && <TranslateSheet text={trText} onClose={() => setTrText('')} />}
      {reply && <small className="muted">Replying to {s.users[target?.author]?.name || 'comment'} · <button className="link-btn" onClick={() => setReply(null)}>Cancel</button></small>}
    </div>
  );
}

// ---------- Reactions list ----------
function ReactorsSheet({ post, onClose }) {
  const s = useStore();
  const [tab, setTab] = useState('all');
  const ids = Object.keys(post.reactions);
  useEffect(() => { ensureUsers(ids); }, []); // eslint-disable-line
  const types = [...Object.keys(REACTIONS), ...new Set(ids.map((u) => post.reactions[u]))].filter((k, i, a) => a.indexOf(k) === i && ids.some((u) => post.reactions[u] === k));
  const rows = ids.filter((u) => tab === 'all' || post.reactions[u] === tab);
  return (
    <Sheet title="People who reacted" onClose={onClose}>
      <div className="rx-tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'all'} className={tab === 'all' ? 'on' : ''} onClick={() => setTab('all')}>All {ids.length}</button>
        {types.map((k) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}><RxIcon type={k} size={18} /> {ids.filter((u) => post.reactions[u] === k).length}</button>)}
      </div>
      {rows.map((u) => { const x = s.users[u]; return (
        <div className="person" key={u}><Avatar user={x} size={40} /><div className="grow"><a className="name" href={'#/profile/' + u} onClick={onClose}>{x?.name || 'FYNZA user'}<Badge on={x?.verified} /></a></div><span className="rx-emoji"><RxIcon type={post.reactions[u]} size={26} /></span></div>
      ); })}
    </Sheet>
  );
}

// ---------- Post ----------
export function PostCard({ post, embedded, why }) {
  const s = useStore();
  const user = me(s);
  const a = s.users[post.author];
  const [open, setOpen] = useState(false);
  const [picker, setPicker] = useState(false);
  const [menu, setMenu] = useState(false);
  const [share, setShare] = useState(false);
  const [rxList, setRxList] = useState(false);
  const [tr, setTr] = useState(false);
  const [coll, setColl] = useState(false);
  const [burst, setBurst] = useState('');
  const [hot, setHot] = useState(''); const hotR = useRef('');
  const timer = useRef(); const longp = useRef(false);
  const artRef = useRef(null);
  useEffect(() => {
    if (embedded || !artRef.current || typeof IntersectionObserver === 'undefined') return undefined;
    let t; const io = new IntersectionObserver(([e]) => { clearTimeout(t); if (e.isIntersecting) t = setTimeout(() => trackView(post, user.id), 1000); }, { threshold: 0.5 });
    io.observe(artRef.current);
    return () => { clearTimeout(t); io.disconnect(); };
  }, [post.id, embedded]); // eslint-disable-line
  const mine = post.reactions[user.id];
  const counts = Object.values(post.reactions);
  const top = Object.entries(counts.reduce((m, t) => ({ ...m, [t]: (m[t] || 0) + 1 }), {})).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([t]) => t);
  const saved = (s.saved[user.id] || []).includes(post.id);
  const orig = post.shareOf && s.posts.find((p) => p.id === post.shareOf);
  const commentsN = post.comments.reduce((n, c) => n + 1 + c.replies.length, 0);
  const sharesN = Math.max(post.shares || 0, s.posts.filter((p) => p.shareOf === post.id).length);
  const [audLabel, AudIcon] = AUD[post.aud] || AUD.public;
  const press = () => { longp.current = false; timer.current = setTimeout(() => { longp.current = true; setPicker(true); }, 450); };
  const pick = (k) => { react(post.id, k); setPicker(false); setBurst(k); setTimeout(() => setBurst(''), 900); };
  const release = () => { clearTimeout(timer.current); if (longp.current && hotR.current) { const k = hotR.current; hotR.current = ''; setHot(''); pick(k); } };
  const slide = (e) => { if (!longp.current) return; const k = rxAt(e.clientX, e.clientY); if (k !== hotR.current) { hotR.current = k; setHot(k); } };
  const own = post.author === user.id;

  return (
    <article ref={artRef} className={'card post' + (embedded ? ' embedded' : '')} id={embedded ? undefined : 'post-' + post.id}>
      <div className="post-head">
        <Avatar user={a} size={44} onClick={() => go('#/profile/' + post.author)} />
        <div className="grow"><a className="name" href={'#/profile/' + post.author}>{a?.name || 'Unknown'}<Badge on={a?.verified} /></a>
          <small className="muted">{timeAgo(post.time)}{post.pageId && s.pages.find((x) => x.id === post.pageId) ? <> · <a href={'#/page/' + post.pageId}>📄 {s.pages.find((x) => x.id === post.pageId).name}</a></> : null} · <AudIcon size={12} style={{ verticalAlign: '-1px' }} aria-label={audLabel} /></small></div>
        {!embedded && <button className="icon-btn" aria-label="More" onClick={() => setMenu(true)}><IoEllipsisHorizontal size={20} /></button>}
      </div>
      {post.sched && own && !embedded && (
        <div className="sched-label"><IoTimeOutline /> <span>Scheduled for {fullTime(post.sched)}</span>
          <button className="btn primary sm" onClick={async () => { const e = await publishNow(post.id); toast(e ? 'Could not publish: ' + e : 'Post published.'); }}>Publish now</button>
          <button className="btn ghost sm" onClick={() => { deletePost(post.id); toast('Scheduled post cancelled.'); }}>Cancel</button></div>
      )}
      {post.text && (() => { const m = post.text.match(/\[\[reel:([^\]]+)\]\]/); const t = post.text.replace(/\s*\[\[reel:[^\]]+\]\]/, ''); return <>{t && <p className="post-text"><MentionText text={t} users={s.users} /></p>}{m && <a className="btn ghost sm repost-open" href={'#/reels/' + m[1]}>▶ Watch reel</a>}</>; })()}
      {post.poll && post.cloud && <PollBox post={post} />}
      {post.scene && <Scene kind={post.scene} />}
      {post.img && <img className="post-img" src={post.img} alt={post.alt || 'Photo shared by ' + (a?.name || 'a user')} loading="lazy" />}
      {post.videoKey && <Video vkey={post.videoKey} className="post-video" />}
      {post.videoUrl && <Video url={post.videoUrl} className="post-video" />}
      {post.shareOf && (orig && canSee(s, orig) ? <PostCard post={orig} embedded /> : <div className="muted pad">This post is no longer available.</div>)}
      {!embedded && !post.sched && (
        <>
          <div className="post-stats">
            <span>{counts.length > 0 && <button className="link-btn rx-sum" aria-label="See who reacted" onClick={() => setRxList(true)}><span className="rx-stack">{top.map((t) => <RxIcon key={t} type={t} size={18} />)}</span> {counts.length}</button>}</span>
            <span>{commentsN > 0 && <button className="link-btn" onClick={() => setOpen(!open)}>{commentsN} {commentsN === 1 ? 'comment' : 'comments'}</button>}{sharesN > 0 && <span> · {sharesN} {sharesN === 1 ? 'share' : 'shares'}</span>}</span>
          </div>
          <div className="post-actions">
            <div className="react-wrap">
              {burst && <RxBurst key={burst} type={burst} />}
              {picker && <ReactionPicker hot={hot} onPick={pick} onClose={() => setPicker(false)} />}
              <button className={mine ? 'on' : ''} style={mine ? { color: (RX_INFO[mine] || RX_INFO.like).color } : undefined} onClick={() => { if (longp.current) { longp.current = false; return; } if (mine) react(post.id, null); else pick('like'); }} onContextMenu={(e) => e.preventDefault()} onMouseEnter={() => setPicker(true)} onPointerDown={press} onPointerMove={slide} onPointerUp={release} onPointerCancel={release} onPointerLeave={(e) => { if (e.pointerType !== 'touch') clearTimeout(timer.current); }}>
                {mine ? <span key={burst || mine} className={'rxe' + (burst === mine ? ' rxe-' + mine : '')}><RxIcon type={mine} size={22} animate /></span> : <IoThumbsUpOutline size={20} />} {mine ? (RX_INFO[mine] || RX_INFO.like).label : 'Like'}
              </button>
            </div>
            <button onClick={() => setOpen(!open)}><IoChatbubbleOutline size={20} /> Comment</button>
            <button onClick={() => setShare(true)}><ShareWing size={20} /> Share</button>
            <button className={saved ? 'on' : ''} onClick={() => { toggleSave(post.id); toast(saved ? 'Removed from saved.' : 'Saved.'); }}>{saved ? <IoBookmark size={20} /> : <IoBookmarkOutline size={20} />} Save</button>
          </div>
          {open && <Comments post={post} />}
        </>
      )}
      {menu && (
        <Sheet title="Post options" onClose={() => setMenu(false)}>
          <button className="menu-item" onClick={async () => { setMenu(false); toast((await copyText(postLink(post.id))) ? 'Link copied.' : postLink(post.id)); }}>Copy link</button>
          {post.text && <button className="menu-item" onClick={() => { setMenu(false); setTr(true); }}>Translate</button>}
          {why && <p className="why-line muted">Why am I seeing this? <b>{why}</b> · Smart feed</p>}
          {own ? (
            <button className="menu-item danger" onClick={() => { deletePost(post.id); setMenu(false); toast('Post deleted.'); }}>Delete post</button>
          ) : (
            <>
              {user.cloud && <button className="menu-item" onClick={() => { setMenu(false); setColl(true); }}>Add to collection</button>}
              <button className="menu-item" onClick={() => { setMenu(false); hidePostForMe(post.id); toast('Got it. You will see fewer posts like this.'); }}>Not interested</button>
              <button className="menu-item" onClick={() => { setMenu(false); askReport('post', post.id); }}>Report post</button>
              {['admin', 'moderator'].includes(user.role) && post.cloud && <button className="menu-item danger" onClick={async () => { setMenu(false); if (!window.confirm('Admin: remove this post for everyone?')) return; try { await adminRemove('post', post.id, 'removed by admin from feed'); toast('Post removed.'); refreshFeed(); } catch (e) { toast(/permission|aal|mfa|denied/i.test(e.message) ? 'Open Menu → Admin dashboard first to unlock admin tools (2FA).' : e.message); } }}>Admin: remove post</button>}
              <button className="menu-item danger" onClick={() => { blockUser(post.author); setMenu(false); toast(a?.name + ' blocked.'); }}>Block {a?.name}</button>
            </>
          )}
        </Sheet>
      )}
      {coll && <CollectionSheet postId={post.id} onClose={() => setColl(false)} />}
      {tr && <TranslateSheet text={post.text} onClose={() => setTr(false)} />}
      {share && <ShareSheet post={post} onClose={() => setShare(false)} />}
      {rxList && <ReactorsSheet post={post} onClose={() => setRxList(false)} />}
    </article>
  );
}

function ShareSheet({ post, onClose }) {
  const s = useStore();
  const user = me(s);
  const [t, setT] = useState('');
  const [pick, setPick] = useState(false);
  const [busy, setBusy] = useState(false);
  const link = postLink(post.shareOf || post.id);
  const friends = s.friends.filter(([x, y]) => x === user.id || y === user.id).map(([x, y]) => s.users[x === user.id ? y : x]).filter((u) => u && sameWorld(s, u) && !isBlocked(s, user.id, u.id));
  const sendTo = async (u) => {
    setBusy(true);
    let id;
    if (user.cloud) { const r = await openChatOnline(u.id); if (r.error) { setBusy(false); return toast(r.error); } id = r.id; } else id = openChat(u.id);
    await sendMessage(id, (t.trim() ? t.trim() + ' ' : '') + link);
    setBusy(false); onClose(); toast('Sent to ' + u.name.split(' ')[0] + '.');
  };
  if (pick) return (
    <Sheet title="Send in a message" onClose={onClose}>
      {friends.length === 0 && <p className="muted">Add a friend first to send posts in messages.</p>}
      {friends.map((u) => <button key={u.id} className="menu-item person-btn" disabled={busy} onClick={() => sendTo(u)}><Avatar user={u} size={34} /> {u.name}</button>)}
      <button className="btn ghost" onClick={() => setPick(false)}>Back</button>
    </Sheet>
  );
  return (
    <Sheet title="Share post" onClose={onClose}>
      <textarea className="input" rows={2} placeholder="Say something (optional)…" value={t} onChange={(e) => setT(e.target.value)} aria-label="Share caption" />
      <button className="btn primary big" onClick={() => { sharePost(post.shareOf || post.id, t.trim()); onClose(); toast('Shared to your feed.'); }}>Share now to your feed</button>
      <button className="menu-item" onClick={() => setPick(true)}><ShareWing /> Send in a message</button>
      <button className="menu-item" onClick={async () => { toast((await copyText(link)) ? 'Link copied.' : link); onClose(); }}><IoLinkOutline /> Copy link</button>
    </Sheet>
  );
}

// ---------- Send a story link to a friend, and the story link page (#/story/<id>) ----------
function StorySend({ story, onClose }) {
  const s = useStore();
  const user = me(s);
  const [busy, setBusy] = useState(false);
  const friends = s.friends.filter(([x, y]) => x === user.id || y === user.id).map(([x, y]) => s.users[x === user.id ? y : x]).filter((u) => u && sameWorld(s, u) && !isBlocked(s, user.id, u.id));
  const sendTo = async (u) => {
    if (busy) return; setBusy(true);
    try {
      const r = await openChatOnline(u.id); if (r.error) { setBusy(false); return toast(r.error); }
      await sendMessage(r.id, 'Story from ' + (s.users[story.author]?.name || 'a friend') + ': ' + storyLink(story.id));
      onClose(); toast('Sent to ' + u.name.split(' ')[0] + '.');
    } catch (e) { toast('Could not send: ' + e.message); }
    setBusy(false);
  };
  return (
    <Sheet title="Send story to a friend" onClose={onClose}>
      <p className="muted">They get a link. It opens only for people who are allowed to see this story, and only for 24 hours after it was posted.</p>
      {friends.length === 0 && <p className="muted">Add a friend first to send stories in messages.</p>}
      {friends.map((u) => <button key={u.id} className="menu-item person-btn" disabled={busy} onClick={() => sendTo(u)}><Avatar user={u} size={34} /> {u.name}</button>)}
    </Sheet>
  );
}

export function StoryPage({ id }) {
  const s = useStore();
  const user = me(s);
  const [state, setState] = useState('load');
  const [story, setStory] = useState(null);
  useEffect(() => {
    let on = true; setState('load'); setStory(null);
    (async () => {
      if (!user?.cloud) return on && setState('local');
      try {
        const ok = await openStoryOnline(id);
        if (!on) return;
        const found = getState().stories.find((x) => x.id === id);
        if (ok && found) { setStory(found); setState('ok'); } else setState('gone');
      } catch (e) { if (on) setState('err'); }
    })();
    return () => { on = false; };
  }, [id, user?.cloud]);
  if (state === 'ok' && story) return <StoryView list={[story]} start={0} onClose={() => go('#/feed')} />;
  return (
    <div className="stack">
      <a className="btn ghost sm" href="#/feed" style={{ alignSelf: 'flex-start' }}>← Back to feed</a>
      {state === 'load' ? <div className="muted pad">Loading…</div>
        : state === 'local' ? <Empty title="Online account needed" text="Story links work with an online FYNZA account." />
        : state === 'err' ? <Empty title="Could not load" text="Check your internet connection and try again." />
        : <Empty title="Story not available" text="Stories disappear after 24 hours, and only the people allowed to see a story can open it. It may have expired, been deleted, or you may not have permission." />}
    </div>
  );
}

// ---------- Single post page (#/post/<id>) ----------
export function PostPage({ id: idProp }) {
  const s = useStore();
  const hash = useHash();
  const id = idProp || decodeURIComponent((hash.match(/^#\/post\/([^/?]+)/) || [])[1] || '');
  const [tried, setTried] = useState(false);
  useEffect(() => { let on = true; setTried(false); openPostOnline(id).finally(() => on && setTried(true)); return () => { on = false; }; }, [id]);
  const p = s.posts.find((x) => x.id === id);
  return (
    <div className="stack">
      <a className="btn ghost sm" href="#/feed" style={{ alignSelf: 'flex-start' }}>← Back to feed</a>
      {p && canSee(s, p) ? <PostCard post={p} /> : tried ? <Empty title="Post not available" text="It may have been deleted, scheduled for later, or you may not have permission to see it." /> : <div className="muted pad">Loading…</div>}
    </div>
  );
}

// ---------- Feed ----------
export function Feed() {
  const s = useStore();
  const user = me(s);
  const [creating, setCreating] = useState(false);
  useEffect(() => {
    const h = (e) => { if (e.detail === 'story') setCreating(true); if (e.detail === 'post') { const el = document.querySelector('.composer textarea, .composer input'); if (el) { el.scrollIntoView({ block: 'center' }); el.focus(); } } };
    window.addEventListener('fynza-create', h);
    if (window.__fzCreate) { const d = window.__fzCreate; window.__fzCreate = null; setTimeout(() => window.dispatchEvent(new CustomEvent('fynza-create', { detail: d })), 400); }
    return () => window.removeEventListener('fynza-create', h);
  }, []);
  const [more, setMore] = useState(false);
  const st0 = mySettings(s); const hw = hiddenWordsOf(s); const ni = st0.notInterested || [];
  const [mode, setModeS] = useState(() => { try { const m = localStorage.getItem('fynza_feed_mode'); return ['smart', 'latest', 'friends', 'following'].includes(m) ? m : (st0.feedMode || 'smart'); } catch (e) { return 'smart'; } });
  const setMode = (m) => { setModeS(m); try { localStorage.setItem('fynza_feed_mode', m); } catch (e) { /* ignore */ } updateSettings({ feedMode: m }); };
  const [circle, setCircle] = useState(''); const [circlesOpen, setCirclesOpen] = useState(false);
  const circles = circlesOf(s); const circleSel = circles.find((c) => c.id === circle);
  const [wait, setWait] = useState(true);
  useEffect(() => { const t = setTimeout(() => setWait(false), 2500); return () => clearTimeout(t); }, []);
  const base = s.posts.filter((p) => canSee(s, p) && !p.groupId && !p.extra && !isMuted(s, p.author) && !ni.includes(p.id) && !hitsHidden(hw, p.text) && (!circleSel || circleSel.members.includes(p.author))
    && (mode !== 'friends' || p.author === s.me || areFriends(s, s.me, p.author))
    && (mode !== 'following' || p.author === s.me || s.follows.some(([a, b]) => a === s.me && b === p.author)));
  // order is recomputed only when the set of posts or the mode changes, so posts do not jump around while you react
  const idKey = base.map((p) => p.id).join(',');
  const ranked = useMemo(() => (mode === 'smart' && mySettings(s).personalize !== false ? rankPosts(s, base) : null), [mode, idKey, mySettings(s).personalize]); // eslint-disable-line
  const byId = Object.fromEntries(base.map((p) => [p.id, p]));
  const rows = ranked ? ranked.filter((x) => byId[x.p.id]).map((x) => ({ p: byId[x.p.id], why: x.why })) : base.map((p) => ({ p, why: '' }));
  const posts = rows;
  return (
    <div className="stack">
      <WelcomeCard />
      <div className="home-hello"><b>{t('Hello')}, {(me(s)?.name || '').split(' ')[0]} 👋</b><small>{t('Welcome back to FYNZA')}</small></div>
      <Composer onStory={() => setCreating(true)} />
      <Stories creating={creating} setCreating={setCreating} />
      <div className="seg feed-seg" role="tablist" aria-label="Feed order">{[['smart', 'Smart'], ['latest', 'Latest'], ['friends', 'Friends'], ['following', 'Following']].map(([k, l]) => <button key={k} role="tab" aria-selected={mode === k} className={mode === k ? 'on' : ''} onClick={() => setMode(k)}>{l}</button>)}</div>
      {user.cloud && <div className="circle-chips" aria-label="Feed circles"><button className={'chip' + (!circleSel ? ' on' : '')} onClick={() => setCircle('')}>Everyone</button>{circles.map((c) => <button key={c.id} className={'chip' + (circle === c.id ? ' on' : '')} onClick={() => setCircle(c.id)}>{c.name}</button>)}<button className="chip" onClick={() => setCirclesOpen(true)}>{circles.length ? 'Manage' : '+ Circles'}</button></div>}
      {circlesOpen && <CirclesSheet onClose={() => setCirclesOpen(false)} />}
      {posts.length === 0 && user.cloud && wait && [0, 1].map((i) => <div key={i} className="card skel-card" aria-hidden="true"><div className="row gap"><i className="skel c" /><div className="grow"><i className="skel l" /><i className="skel l s" /></div></div><i className="skel l" /><i className="skel b" /></div>)}
      {posts.length === 0 && !(user.cloud && wait) && <Empty title={mode === 'friends' ? 'No posts from friends yet' : mode === 'following' ? 'No posts from people you follow' : 'Your feed is empty'} text={mode === 'smart' || mode === 'latest' ? 'Write your first post above, or find friends.' : 'Try the Smart tab, or find more people.'}><a className="btn primary sm" href="#/friends">Find friends</a></Empty>}
      {user.cloud && <SponsoredSlot country={user.country} />}
      {posts.map((x) => <PostCard key={x.p.id} post={x.p} why={x.why} />)}
      {user.cloud && s.feedMore && <button className="btn ghost big" disabled={more} onClick={async () => { setMore(true); await loadMoreFeed(); setMore(false); }}>{more ? 'Loading…' : 'Load more'}</button>}
    </div>
  );
}

// ---------- Right rail (desktop) ----------
export function SideRail() {
  const s = useStore();
  const user = me(s);
  const reqs = s.requests.filter((r) => r.to === user.id);
  const sug = Object.values(s.users).filter((u) => sameWorld(s, u) && u.id !== user.id && !areFriends(s, user.id, u.id) && !requestBetween(s, user.id, u.id) && !isBlocked(s, user.id, u.id)).slice(0, 4);
  return (
    <div className="stack">
      <section className="card pad"><b>Friend requests</b>
        {reqs.length === 0 && <p className="muted">No new requests.</p>}
        {reqs.map((r) => { const u = s.users[r.from]; return u && (
          <div className="person" key={r.from}><Avatar user={u} size={40} /><div className="grow"><a className="name" href={'#/profile/' + u.id}>{u.name}</a>
            <div className="row gap"><button className="btn primary sm" onClick={() => acceptRequest(u.id)}>Confirm</button><button className="btn ghost sm" onClick={() => declineRequest(u.id)}>Delete</button></div></div></div>); })}
      </section>
      <section className="card pad"><b>People you may know</b>
        {sug.length === 0 && <p className="muted">No suggestions right now.</p>}
        {sug.map((u) => (<div className="person" key={u.id}><Avatar user={u} size={40} /><div className="grow"><a className="name" href={'#/profile/' + u.id}>{u.name}</a></div>
          {u.pro ? (s.follows.some(([x, y]) => x === user.id && y === u.id) ? <button className="btn ghost sm" disabled>Following</button> : <button className="btn primary sm" onClick={() => { toggleFollow(u.id); toast('Following.'); }}>Follow</button>) : <button className="btn primary sm" onClick={() => { sendRequest(u.id); toast('Request sent.'); }}>Add</button>}</div>))}
      </section>
    </div>
  );
}

export function PollBox({ post }) {
  const [d, setD] = useState(null);
  const [pick, setPick] = useState([]);
  const [busy, setBusy] = useState(false);
  const load = () => pollCounts(post.id).then((r) => { setD(r); setPick(r?.mine || []); }).catch(() => {});
  useEffect(() => { load(); }, [post.id]); // eslint-disable-line
  if (!d) return null;
  const voted = d.mine.length > 0; const total = d.counts.reduce((a, b) => a + b, 0);
  const submit = async (opts) => { setBusy(true); try { await votePoll(post.id, opts); await load(); } catch (e) { toast(e.message === 'poll closed' ? 'This poll is closed.' : 'Could not vote: ' + e.message); } setBusy(false); };
  const show = voted || d.closed;
  return (
    <div className="poll-box">
      {d.options.map((o, i) => {
        const pct = total ? Math.round((d.counts[i] / total) * 100) : 0;
        return show
          ? <button key={i} className={'poll-opt res' + (d.mine.includes(i) ? ' mine' : '')} disabled={busy || d.closed} onClick={() => !d.multi && submit([i])}><i style={{ width: pct + '%' }} /><span>{o}</span><b>{pct}%</b></button>
          : <button key={i} className={'poll-opt' + (pick.includes(i) ? ' sel' : '')} disabled={busy} onClick={() => (d.multi ? setPick(pick.includes(i) ? pick.filter((x) => x !== i) : [...pick, i]) : submit([i]))}><span>{o}</span></button>;
      })}
      {d.multi && !show && <button className="btn primary sm" disabled={busy || !pick.length} onClick={() => submit(pick)}>Vote</button>}
      <small className="muted">{d.voters} {d.voters === 1 ? 'vote' : 'voters'} · {d.closed ? 'Closed' : d.ends_at ? 'Ends ' + new Date(d.ends_at).toLocaleDateString() : 'No end date'}{voted && !d.closed && !d.multi ? ' · tap another option to change' : ''}</small>
    </div>
  );
}
