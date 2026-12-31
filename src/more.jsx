import { t } from './i18n.js';
import { HelpAsk, openTour, matchFeatures, matchHelp, available, resetHubState } from './hub.jsx';
import { useEffect, useRef, useState } from 'react';
import { collectionsOf, saveCollections } from './spaces.jsx';
import {
  IoPeople, IoImages, IoBriefcase, IoPeopleCircle, IoFlag, IoPlayCircle, IoBookmark, IoStorefront, IoCalendar, IoTime, IoList, IoSparkles, IoCompass, IoEye, IoSettings, IoHelpCircle, IoLogOut, IoChevronForward, IoAdd, IoSend, IoImage,
  IoHeart, IoHeartOutline, IoArrowBack, IoEyeOff, IoTrash, IoBan, IoSearch, IoVideocam, IoShieldCheckmark, IoPlay, IoVolumeHigh, IoVolumeMute, IoChatbubbleOutline, IoShareSocialOutline, IoPause, IoEllipsisHorizontal, IoMusicalNotes,
  IoPlaySkipForward, IoStatsChart, IoBookmarkOutline, IoPaperPlaneOutline, IoPersonAdd, IoPerson, IoLinkOutline, IoSpeedometerOutline, IoInformationCircleOutline, IoCheckmarkCircleOutline, IoCloseCircleOutline, IoAlertCircleOutline,
} from 'react-icons/io5';
import {
  useStore, me, timeAgo, fullTime, areFriends, isBlocked, requestBetween, sendRequest, acceptRequest, declineRequest, logout, clearDemo,
  createGroup, toggleGroup, createPage, togglePage, addReel, reactReel, addReelComment, deleteReelComment, countReelShare, saveVideo, openChat, createGroupChat, sendMessage, markNotifsRead, deleteNotif, clearNotifs,
  visitsOfMe, removeVisit, clearVisits, addAccount, mySettings, updateSettings, blockUser, unblockUser, compressImage,
  trendingTags,
} from './store.js';
import { Avatar, Sheet, toast, go, back, Empty, Toggle, Video, LocalNote, Badge, ShareWing, RepostLoop } from './ui.jsx';
import { notifShown, sameWorld, searchPeopleOnline, suggestPeopleOnline, refreshAll, refreshMedia, addReelOnline, deletePost, addPost, addPostOnline, deleteReel, toggleFollow, report, refreshChats, openChatOnline, createGroupChatOnline } from './store.js';
import { PostCard, canSee, ReactionPicker, RxBurst } from './feed.jsx';
import { trackReelView } from './views.js';
import { RxIcon } from './reactionIcons.jsx';
import { ConnectSheet } from './auth.jsx';
import { isOnline } from './supabase.js';
import { useOwnerState } from './ownerApi.js';
import { L } from './ownerBn.js';
import { holdVideos } from './netpref.js';
import { smartSearch } from './extrasApi.js';

export const Head = ({ title, right, noBack }) => (
  <div className="page-head">
    {!noBack && <button className="icon-btn" aria-label="Back" onClick={() => back()}><IoArrowBack size={22} /></button>}
    <h1>{title}</h1><div>{right}</div>
  </div>
);

// ---------- Friends ----------
export function Friends() {
  const s = useStore();
  const user = me(s);
  const reqs = s.requests.filter((r) => r.to === user.id);
  const mine = s.friends.filter(([a, b]) => a === user.id || b === user.id).map(([a, b]) => s.users[a === user.id ? b : a]).filter(Boolean);
  useEffect(() => { if (user.cloud) { suggestPeopleOnline(); refreshAll(); } }, []); // eslint-disable-line
  const sug = Object.values(s.users).filter((u) => sameWorld(s, u) && u.id !== user.id && !areFriends(s, user.id, u.id) && !isBlocked(s, user.id, u.id));
  return (
    <div className="stack">
      <Head title="Friends" noBack />
      <section className="card pad"><b>Friend requests ({reqs.length})</b>
        {reqs.length === 0 && <p className="muted">No new requests.</p>}
        {reqs.map((r) => { const u = s.users[r.from]; return u && (
          <div className="person" key={r.from}><Avatar user={u} size={52} /><div className="grow"><a className="name" href={'#/profile/' + u.id}>{u.name}</a><small className="muted">{timeAgo(r.time)}</small>
            <div className="row gap"><button className="btn primary sm" onClick={() => acceptRequest(u.id)}>Confirm</button><button className="btn ghost sm" onClick={() => declineRequest(u.id)}>Delete</button></div></div></div>); })}
      </section>
      <section className="card pad"><b>People you may know</b>
        {sug.length === 0 && <p className="muted">No suggestions right now.</p>}
        {sug.map((u) => { const rq = requestBetween(s, user.id, u.id); return (
          <div className="person" key={u.id}><Avatar user={u} size={48} /><div className="grow"><a className="name" href={'#/profile/' + u.id}>{u.name}</a><small className="muted">@{u.username}</small></div>
            {rq ? <button className="btn ghost sm" onClick={() => declineRequest(u.id)}>Cancel</button> : u.pro ? (s.follows.some(([x, y]) => x === user.id && y === u.id) ? <button className="btn ghost sm" disabled>Following</button> : <button className="btn primary sm" onClick={() => { toggleFollow(u.id); toast('Following.'); }}>Follow</button>) : <button className="btn primary sm" onClick={() => { sendRequest(u.id); toast('Request sent.'); }}>Add</button>}</div>); })}
      </section>
      <section className="card pad"><b>Your friends ({mine.length})</b>
        {mine.length === 0 && <p className="muted">No friends yet.</p>}
        {mine.map((u) => <a className="person" key={u.id} href={'#/profile/' + u.id}><Avatar user={u} size={44} /><b>{u.name}</b></a>)}
      </section>
    </div>
  );
}

// ---------- Reels ----------
const SND_KEY = 'fynza_reel_sound';
let reelSound = (() => { try { return localStorage.getItem(SND_KEY) !== '0'; } catch (e) { return true; } })(); // sound preference shared by all reels
const saveSound = (on) => { reelSound = on; try { localStorage.setItem(SND_KEY, on ? '1' : '0'); } catch (e) { /* storage blocked */ } };
const lsGet = (k) => { try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch (e) { return []; } };
const lsToggle = (k, id) => { const a = lsGet(k); const on = !a.includes(id); try { localStorage.setItem(k, JSON.stringify(on ? [...a, id].slice(-500) : a.filter((x) => x !== id))); } catch (e) { /* ignore */ } window.dispatchEvent(new Event('hashchange')); return on; };
const SAVED = 'fz_saved_reels'; const LIKEA = 'fz_interested_authors';
const HID = 'fz_hidden_reels';
const hiddenReels = () => { try { return JSON.parse(localStorage.getItem(HID) || '[]'); } catch (e) { return []; } };
const hideReel = (id) => { try { localStorage.setItem(HID, JSON.stringify([...hiddenReels(), id].slice(-300))); } catch (e) { /* ignore */ } window.dispatchEvent(new Event('hashchange')); };
function ReelComments({ r, onClose }) {
  const s = useStore(); const user = me(s);
  const live = s.reels.find((x) => x.id === r.id) || r;
  const [t, setT] = useState(''); const [reply, setReply] = useState(null);
  const send = (e) => { e.preventDefault(); if (!t.trim()) return; addReelComment(r.id, t.trim(), reply?.id); setT(''); setReply(null); };
  const one = (c, sub, parentId) => {
    const a = s.users[c.author];
    return (
      <div key={c.id} className={'comment' + (sub ? ' sub' : '')}>
        <Avatar user={a} size={sub ? 28 : 34} />
        <div><div className="bubble"><b>{a?.name || 'Unknown'}</b><p>{c.text}</p></div>
          <small>{timeAgo(c.time)}{!sub && <> · <button className="link-btn" onClick={() => setReply(c)}>Reply</button></>}{(c.author === user.id || live.author === user.id) && <> · <button className="link-btn" onClick={() => deleteReelComment(r.id, c.id)}>Delete</button></>}</small></div>
      </div>
    );
  };
  const list = live.comments || [];
  return (
    <Sheet title={'Comments (' + list.reduce((n, c) => n + 1 + c.replies.length, 0) + ')'} onClose={onClose}>
      <div className="comments">
        {list.length === 0 && <p className="muted center">No comments yet. Start the conversation.</p>}
        {list.map((c) => (<div key={c.id}>{one(c)}{c.replies.map((x) => one(x, true))}</div>))}
        <form className="row gap" onSubmit={send}>
          <input className="input" aria-label="Write a comment" maxLength={1000} placeholder={reply ? 'Reply to ' + (s.users[reply.author]?.name || 'comment') + '…' : 'Write a comment…'} value={t} onChange={(e) => setT(e.target.value)} />
          <button className="icon-btn send" aria-label="Send comment"><IoSend size={20} /></button>
        </form>
        {reply && <small className="muted">Replying · <button className="link-btn" onClick={() => setReply(null)}>Cancel</button></small>}
      </div>
    </Sheet>
  );
}
function ReelItem({ r, auto }) {
  const s = useStore();
  const user = me(s);
  const a = s.users[r.author];
  const ref = useRef(), bar = useRef(), act = useRef(false), hold = useRef(false), tap = useRef(0), tapT = useRef(), lp = useRef(false), timer = useRef(), seeking = useRef(false);
  const vt = useRef();
  const [near, setNear] = useState(false);
  const [muted, setMuted] = useState(!reelSound);
  const [forced, setForced] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [flash, setFlash] = useState(null);
  const [hearts, setHearts] = useState([]);
  const [ready, setReady] = useState(false);
  const [err, setErr] = useState(false);
  const [land, setLand] = useState(false);
  const [tries, setTries] = useState(0);
  const [full, setFull] = useState(false);
  const [picker, setPicker] = useState(false);
  const [burst, setBurst] = useState('');
  const [cm, setCm] = useState(false);
  const [sh, setSh] = useState(false);
  const [more, setMore] = useState('');
  const vid = () => ref.current?.querySelector('video');
  const playNow = (v) => {
    v.muted = !reelSound; setMuted(!reelSound); setForced(false);
    const p = v.play();
    if (p && p.then) p.then(() => setBlocked(false)).catch(() => { v.muted = true; setMuted(true); if (reelSound) setForced(true); v.play().then(() => setBlocked(false)).catch(() => setBlocked(true)); }); // browser blocked sound autoplay: play muted, show 'Tap to unmute'
  };
  useEffect(() => {
    const el = ref.current; if (!el) return undefined;
    const io = new IntersectionObserver(([e]) => {
      act.current = e.isIntersecting;
      clearTimeout(vt.current); if (e.isIntersecting) vt.current = setTimeout(() => trackReelView(r, user.id), 2000);
      const v = vid();
      if (e.isIntersecting) { if (holdVideos()) { hold.current = true; setBlocked(true); } else { hold.current = false; if (v) playNow(v); } } else { if (v) { v.pause(); v.currentTime = 0; } if (bar.current) bar.current.style.transform = 'scaleX(0)'; setFull(false); setPicker(false); }
    }, { threshold: 0.7 });
    const io2 = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: '100% 0px' });
    io.observe(el); io2.observe(el);
    return () => { io.disconnect(); io2.disconnect(); clearTimeout(tapT.current); clearTimeout(timer.current); };
  }, []); // eslint-disable-line
  const mine = r.reactions?.[user.id];
  const total = Object.keys(r.reactions || {}).length;
  const ncm = (r.comments || []).reduce((n, c) => n + 1 + c.replies.length, 0);
  const isMe = r.author === user.id;
  const saved = lsGet(SAVED).includes(r.id);
  const marker = '[[reel:' + r.id + ']]';
  const reposts = s.posts.filter((p) => p.text && p.text.includes(marker));
  const nrep = reposts.length; const reposted = reposts.some((p) => p.author === user.id);
  const doRepost = async () => {
    if (reposted) { const mine = reposts.find((p) => p.author === user.id); if (mine) { deletePost(mine.id); toast('Repost removed.'); } return; }
    const text = '🔁 Reposted a reel by ' + (a?.name || 'someone') + (r.caption ? ': ' + r.caption.slice(0, 120) : '') + ' ' + marker;
    if (user.cloud) { const err = await addPostOnline({ text, aud: 'friends' }); if (err) { toast('Could not repost: ' + err); return; } } else addPost({ text, aud: 'friends' });
    toast('Reposted to your feed.');
  };
  const following = s.follows.some(([x, y]) => x === user.id && y === r.author);
  const flashIt = (type) => { setFlash({ k: Date.now(), type }); };
  const toggle = () => {
    const v = vid(); if (!v) return;
    if (v.paused) { hold.current = false; playNow(v); flashIt('play'); } else { hold.current = true; v.pause(); flashIt('pause'); }
  };
  const onTap = (e) => {
    const now = Date.now();
    if (now - tap.current < 300) {
      tap.current = now; clearTimeout(tapT.current);
      const rc = ref.current.getBoundingClientRect();
      const id = now + Math.random();
      setHearts((h) => [...h.slice(-3), { id, x: e.clientX - rc.left, y: e.clientY - rc.top, rot: Math.round(Math.random() * 30 - 15) }]);
      setTimeout(() => setHearts((h) => h.filter((x) => x.id !== id)), 850);
      if (!mine) reactReel(r.id, 'love');
      return;
    }
    tap.current = now; clearTimeout(tapT.current); tapT.current = setTimeout(toggle, 280);
  };
  const toggleSound = (e) => { e.stopPropagation(); const v = vid(); const on = muted; saveSound(on); setMuted(!on); setForced(false); if (v) { v.muted = !on; if (v.paused && !hold.current) v.play().catch(() => {}); } };
  const unmute = (e) => { e.stopPropagation(); saveSound(true); setMuted(false); setForced(false); const v = vid(); if (v) { v.muted = false; if (v.paused) v.play().catch(() => {}); } };
  const press = () => { lp.current = false; clearTimeout(timer.current); timer.current = setTimeout(() => { lp.current = true; setPicker(true); }, 420); };
  const rel = () => clearTimeout(timer.current);
  const likeClick = () => { if (lp.current) { lp.current = false; return; } if (picker) setPicker(false); else reactReel(r.id, mine || 'love'); };
  const seek = (e) => { const v = vid(); if (!v || !v.duration) return; const b = e.currentTarget.getBoundingClientRect(); const f = Math.min(1, Math.max(0, (e.clientX - b.left) / b.width)); v.currentTime = f * v.duration; if (bar.current) bar.current.style.transform = 'scaleX(' + f + ')'; };
  const link = location.origin + location.pathname + '#/reels/' + r.id;
  const doShare = async (how) => {
    if (how === 'copy') { try { await navigator.clipboard.writeText(link); toast('Link copied.'); } catch (e) { toast(link); } }
    else if (navigator.share) { try { await navigator.share({ title: 'FYNZA reel', text: r.caption || 'Watch this reel on FYNZA', url: link }); } catch (e) { return; } }
    else { try { await navigator.clipboard.writeText(link); toast('Sharing is not supported here. Link copied.'); } catch (e) { toast(link); } }
    countReelShare(r.id); setSh(false);
  };
  const cap = r.caption || '';
  const long = cap.length > 80;
  const REASONS = ['Spam', 'Nudity or sexual content', 'Violence or hate', 'Scam or fraud', 'Something else'];
  return (
    <div className={'reel rl' + (land ? ' land' : '')} ref={ref} id={'reel-' + r.id}>
      {near && !err && <Video key={tries} vkey={r.videoKey} url={r.videoUrl ? r.videoUrl + '#t=0.001' : ''} className="reel-video" controls={false} loop={!auto} playsInline preload={holdVideos() ? 'metadata' : 'auto'}
        onEnded={() => { if (auto) ref.current?.nextElementSibling?.scrollIntoView({ behavior: 'smooth' }); }}
        onLoadedMetadata={(e) => { if (!e.target.videoWidth) { setErr('This phone cannot show the picture of this video (unsupported format).'); return; } setLand(e.target.videoWidth > e.target.videoHeight * 1.1); }}
        onLoadedData={() => setReady(true)}
        onCanPlay={(e) => { if (act.current && e.target.paused && !hold.current) playNow(e.target); }}
        onPlaying={() => { setReady(true); setBlocked(false); }}
        onError={(e) => setErr('This video could not be played' + (e.target?.error?.code ? ' (error ' + e.target.error.code + ')' : '') + '.')}
        onTimeUpdate={(e) => { const v = e.target; if (bar.current && v.duration && !seeking.current) bar.current.style.transform = 'scaleX(' + v.currentTime / v.duration + ')'; }} />}
      {near && !err && !r.videoUrl && !r.videoKey && <div className="reel-err"><p>Could not load this video. Check your internet and open Reels again.</p></div>}
      {!ready && !err && <div className="reel-shimmer" />}
      {err && <div className="reel-err"><p>{typeof err === 'string' ? err : 'This video could not be played'}</p><button className="btn primary" onClick={() => { setErr(false); setReady(false); setTries((t) => t + 1); }}>Retry</button></div>}
      {!err && <div className="reel-hit" onClick={onTap} />}
      <div className="reel-scrim" />
      {flash && <div key={flash.k} className="reel-flash" onAnimationEnd={() => setFlash(null)}>{flash.type === 'play' ? <IoPlay size={38} /> : <IoPause size={38} />}</div>}
      {blocked && !flash && !err && <div className="reel-flash still"><IoPlay size={38} /></div>}
      {hearts.map((h) => <span key={h.id} className="reel-heart" style={{ left: h.x, top: h.y, '--rot': h.rot + 'deg' }}><IoHeart size={92} /></span>)}
      {!err && <button className="reel-sound" aria-label={muted ? 'Turn sound on' : 'Turn sound off'} onClick={toggleSound}>{muted ? <IoVolumeMute size={18} /> : <IoVolumeHigh size={18} />}</button>}
      {forced && muted && <button className="reel-pill" onClick={unmute}><IoVolumeMute size={16} /> Tap to unmute</button>}
      <div className="reel-side">
        <div className="reel-rx">
          {burst && <RxBurst key={burst} type={burst} />}
          {picker && <ReactionPicker className="reel-rxp" onClose={() => setPicker(false)} onPick={(k) => { reactReel(r.id, k); setPicker(false); setBurst(k); setTimeout(() => setBurst(''), 900); }} />}
          <button aria-label="React" onClick={likeClick} onContextMenu={(e) => { e.preventDefault(); lp.current = true; setPicker(true); }} onPointerDown={press} onPointerUp={rel} onPointerLeave={rel} onPointerCancel={rel}>
            {mine ? <span key={burst || mine} className={'reel-emoji rxe' + (burst === mine ? ' rxe-' + mine : '')}><RxIcon type={mine} size={32} animate /></span> : <IoHeartOutline size={31} />}<small>{total}</small></button>
        </div>
        <button aria-label="Comments" onClick={() => setCm(true)}><IoChatbubbleOutline size={28} /><small>{ncm}</small></button>
        <button aria-label={reposted ? 'Remove repost' : 'Repost'} className={reposted ? 'on' : ''} onClick={doRepost}><RepostLoop size={30} done={reposted} /><small>{nrep}</small></button>
        <button aria-label="Share" onClick={() => setSh(true)}><ShareWing size={30} /><small>{r.shares || 0}</small></button>
        <button aria-label={saved ? 'Unsave reel' : 'Save reel'} onClick={() => { const on = lsToggle(SAVED, r.id); toast(on ? 'Saved.' : 'Removed from saved.'); }}>{saved ? <IoBookmark size={28} /> : <IoBookmarkOutline size={28} />}</button>
        <button aria-label="More options" onClick={() => setMore('menu')}><IoEllipsisHorizontal size={26} /></button>
      </div>
      <div className="reel-info">
        <div className="reel-who">
          <a href={'#/profile/' + r.author} aria-label="Open profile"><Avatar user={a} size={34} /></a>
          <a href={'#/profile/' + r.author} className="reel-name">{a?.name || 'Unknown'}<Badge on={a?.verified} size={14} /></a>
          {!isMe && !following && <button className="reel-follow" onClick={() => toggleFollow(r.author)}>Follow</button>}
        </div>
        {cap && <p className={'reel-cap' + (full ? ' open' : '')}>{long && !full ? cap.slice(0, 80).trimEnd() + '… ' : cap + ' '}{long && <button className="reel-more" onClick={() => setFull(!full)}>{full ? 'less' : 'more'}</button>}</p>}
        <div className="reel-audio"><IoMusicalNotes size={13} /><span>Original audio · {a?.name || 'Unknown'}</span><i className="reel-disc" /></div>
      </div>
      <div className="reel-bar" onPointerDown={(e) => { seeking.current = true; e.currentTarget.setPointerCapture(e.pointerId); e.currentTarget.classList.add('on'); seek(e); }} onPointerMove={(e) => { if (seeking.current) seek(e); }} onPointerUp={(e) => { seeking.current = false; e.currentTarget.classList.remove('on'); }} onPointerCancel={(e) => { seeking.current = false; e.currentTarget.classList.remove('on'); }}><i ref={bar} /></div>
      {cm && <ReelComments r={r} onClose={() => setCm(false)} />}
      {sh && (
        <Sheet title="Share reel" onClose={() => setSh(false)}>
          <button className="btn ghost big" onClick={() => doShare('copy')}>Copy link</button>
          <button className="btn primary big" onClick={() => doShare('native')}>Share…</button>
        </Sheet>
      )}
      {more === 'menu' && (
        <Sheet title="Reel options" onClose={() => setMore('')}>
          <div className="ig-menu">
            <button onClick={() => { const on = lsToggle(SAVED, r.id); setMore(''); toast(on ? 'Saved.' : 'Removed from saved.'); }}>{saved ? <IoBookmark /> : <IoBookmarkOutline />}<span>{saved ? 'Unsave' : 'Save'}</span></button>
            <button onClick={() => setMore('speed')}><IoSpeedometerOutline /><span>Playback</span></button>
            <button onClick={(e) => { toggleSound(e); setMore(''); toast(muted ? 'Sound on.' : 'Sound off.'); }}>{muted ? <IoVolumeHigh /> : <IoVolumeMute />}<span>{muted ? 'Turn sound on' : 'Turn sound off'}</span></button>
            <button onClick={() => { setMore(''); setSh(true); }}><ShareWing /><span>Share</span></button>
            <button onClick={() => { setMore(''); doShare('copy'); }}><IoLinkOutline /><span>Copy link</span></button>
            <hr />
            <button onClick={() => setMore('why')}><IoInformationCircleOutline /><span>Why you're seeing this reel</span></button>
            {!isMe && <button onClick={() => { if (!lsGet(LIKEA).includes(r.author)) lsToggle(LIKEA, r.author); setMore(''); toast('Great, we will show more reels from this creator.'); }}><IoCheckmarkCircleOutline /><span>Interested</span></button>}
            {!isMe && <button onClick={() => { hideReel(r.id); setMore(''); toast('We will show fewer reels like this.'); }}><IoCloseCircleOutline /><span>Not interested</span></button>}
            <a href={'#/profile/' + r.author}><IoPerson /><span>View profile</span></a>
            {!isMe && <button onClick={() => { toggleFollow(r.author); setMore(''); toast(following ? 'Unfollowed.' : 'Following.'); }}><IoPersonAdd /><span>{following ? 'Unfollow' : 'Follow'}</span></button>}
            {!isMe && <button className="red" onClick={() => setMore('report')}><IoAlertCircleOutline /><span>Report</span></button>}
            {!isMe && <button className="red" onClick={() => { blockUser(r.author); setMore(''); toast('Blocked.'); }}><IoBan /><span>Block this person</span></button>}
            {isMe && <button className="red" onClick={() => setMore('del')}><IoTrash /><span>Delete reel</span></button>}
          </div>
        </Sheet>
      )}
      {more === 'speed' && (
        <Sheet title="Playback speed" onClose={() => setMore('')}>
          <div className="ig-menu">{[0.5, 1, 1.5, 2].map((x) => <button key={x} onClick={() => { const v = vid(); if (v) v.playbackRate = x; setMore(''); toast(x + 'x speed'); }}><IoSpeedometerOutline /><span>{x === 1 ? 'Normal (1x)' : x + 'x'}</span></button>)}</div>
        </Sheet>
      )}
      {more === 'why' && (
        <Sheet title="Why you're seeing this reel" onClose={() => setMore('')}>
          <div className="ig-menu"><p>{following ? 'You follow ' + (a?.name || 'this creator') + ', so their reels show up here.' : isMe ? 'This is your own reel.' : 'FYNZA shows recent reels from people on the platform. Tap Interested or Not interested to tune what you see.'}</p></div>
        </Sheet>
      )}
      {more === 'report' && (
        <Sheet title="Why are you reporting this?" onClose={() => setMore('')}>
          {REASONS.map((x) => <button key={x} className="btn ghost big" onClick={() => { report('user', r.author, 'Reel ' + r.id + ': ' + x); setMore(''); toast('Thanks, your report was sent.'); }}>{x}</button>)}
        </Sheet>
      )}
      {more === 'del' && (
        <Sheet title="Delete this reel?" onClose={() => setMore('')}>
          <p className="muted">This cannot be undone.</p>
          <button className="btn danger big" onClick={() => { deleteReel(r.id); setMore(''); toast('Reel deleted.'); }}>Delete</button>
          <button className="btn ghost big" onClick={() => setMore('')}>Cancel</button>
        </Sheet>
      )}
    </div>
  );
}
export function Reels() {
  const s = useStore();
  useEffect(() => { if (me(s).cloud) refreshMedia(); }, []); // eslint-disable-line
  const [rtab, setRtab] = useState('all');
  const [auto, setAuto] = useState(() => { try { return localStorage.getItem('fz_reels_auto') === '1'; } catch (e) { return false; } });
  const toggleAuto = () => { const v = !auto; setAuto(v); try { localStorage.setItem('fz_reels_auto', v ? '1' : '0'); } catch (e) { /* ignore */ } toast(v ? 'Auto scroll on: the next reel plays when one ends.' : 'Auto scroll off.'); };
  const hid = hiddenReels(); const likeA = lsGet(LIKEA);
  const reels = s.reels.filter((r) => !!r.cloud === !!me(s).cloud && !isBlocked(s, s.me, r.author) && !hid.includes(r.id) && (rtab === 'all' || r.author === s.me || areFriends(s, s.me, r.author) || s.follows.some(([x, y]) => x === s.me && y === r.author)))
    .map((r, i) => [r, i]).sort((a, b) => (likeA.includes(b[0].author) - likeA.includes(a[0].author)) || a[1] - b[1]).map((x) => x[0]);
  const want = (location.hash.match(/#\/reels\/([^/?]+)/) || [])[1];
  useEffect(() => { if (want) setTimeout(() => document.getElementById('reel-' + want)?.scrollIntoView(), 200); }, [want, reels.length]); // eslint-disable-line
  const [up, setUp] = useState(false);
  const [file, setFile] = useState(null);
  const [cap, setCap] = useState('');
  const [busy, setBusy] = useState(false);
  const fr = useRef();
  const post = async () => {
    setBusy(true);
    try {
      if (me(s).cloud) { const err = await addReelOnline(file, cap.trim()); if (err) throw new Error(err); } else addReel(await saveVideo(file), cap.trim());
      setUp(false); setFile(null); setCap(''); toast(me(s).cloud ? 'Reel posted online.' : 'Reel posted.');
    } catch (e) { toast('Could not save reel: ' + e.message); }
    setBusy(false);
  };
  return (
    <div className="reels">
      <div className="reels-head"><button className="icon-btn light" aria-label="Back" onClick={() => back('#/feed')}><IoArrowBack size={24} /></button><div className="rl-tabs" role="tablist"><button role="tab" aria-selected={rtab === 'all'} className={rtab === 'all' ? 'on' : ''} onClick={() => setRtab('all')}>Reels</button><button role="tab" aria-selected={rtab === 'friends'} className={rtab === 'friends' ? 'on' : ''} onClick={() => setRtab('friends')}>Friends</button></div><button className={'icon-btn light rl-auto' + (auto ? ' on' : '')} aria-label={auto ? 'Turn auto scroll off' : 'Turn auto scroll on'} aria-pressed={auto} onClick={toggleAuto}><IoPlaySkipForward size={22} /></button><button className="icon-btn light" aria-label="Create reel" onClick={() => setUp(true)}><IoAdd size={26} /></button></div>
      {reels.length === 0 ? (
        <div className="reel empty-reel"><Empty title={rtab === 'friends' ? 'No reels from friends yet' : 'No reels yet'} text={rtab === 'friends' ? 'Reels from your friends and people you follow show up here.' : 'Be the first to upload a short video.'}><button className="btn primary" onClick={() => setUp(true)}><IoVideocam /> Upload a reel</button></Empty></div>
      ) : reels.map((r) => <ReelItem key={r.id} r={r} auto={auto} />)}
      {up && (
        <Sheet title="New reel" onClose={() => setUp(false)}>
          <button className="btn ghost" onClick={() => fr.current.click()}><IoVideocam /> {file ? file.name : 'Choose a video'}</button>
          <input ref={fr} hidden type="file" accept="video/*" onChange={(e) => { const f = e.target.files[0]; if (f && f.size > 80e6) toast('Video must be under 80 MB.'); else if (f) setFile(f); }} />
          <input className="input" placeholder="Caption (optional)" maxLength={120} value={cap} onChange={(e) => setCap(e.target.value)} />
          <button className="btn primary big" disabled={!file || busy} onClick={post}>{busy ? 'Saving…' : 'Post reel'}</button>
        </Sheet>
      )}
    </div>
  );
}

// ---------- Menu ----------
export function MenuPage() {
  const s = useStore();
  const user = me(s);
  const st = mySettings(s);
  const ownerSt = useOwnerState(user);
  const [open, setOpen] = useState({ set: true, help: true });
  const reqs = s.requests.filter((r) => r.to === user.id).length;
  const tiles = [
    ['Dashboard', '#/dashboard', IoStatsChart, '#1F4FE0'],
    ['Creator Dashboard', '#/studio', IoStatsChart, '#0EA5E9'],
    ['Messages', '#/messenger', IoChatbubbleOutline, '#7C3AED'],
    ['Groups', '#/groups', IoPeopleCircle, '#2563EB'],
    ['Friends', '#/friends', IoPeople, '#0891B2', reqs],
    ['Reels', '#/reels', IoPlayCircle, '#EA580C'],
    ['Marketplace', '#/market', IoStorefront, '#0891B2'],
    ['AI Assistant', '#/assistant', IoSparkles, '#7C3AED'],
    ['Pages', '#/pages', IoFlag, '#E11D48'],
    ['Saved', '#/saved', IoBookmark, '#4F46E5'],
    ['Media library', '#/library', IoImages, '#0EA5E9'],
    ['Workspace', '#/work', IoBriefcase, '#0F766E'],
    ['Challenges', '#/challenges', IoSparkles, '#D97706'],
    ['Study timer', '#/study', IoTime, '#7C3AED'],
    ['Memories', '#/memories', IoTime, '#8B5CF6'],
    ['Events', '#/events', IoCalendar, '#F59E0B'],
    ['Close friends', '#/close-friends', IoPeople, '#16A34A'],
    ['Story archive', '#/archive', IoTime, '#F97316'],
    ['Activity Log', '#/activity', IoList, '#64748B'],
    ['Profile visitors', '#/visitors', IoEye, '#0EA5E9'],
    ['Privacy Checkup', '#/privacy-checkup', IoShieldCheckmark, '#16A34A'],
    ['Verified, Ads & Creators', '#/earn', IoShieldCheckmark, '#1D4ED8'],
    ...(user.cloud && ['admin', 'moderator', 'support'].includes(user.role) ? [['Admin dashboard', '#/admin', IoShieldCheckmark, '#7C3AED']] : []),
    ...(ownerSt === 'owner' ? [[L('Owner Command (AI team)', 'মালিকের কমান্ড (AI টিম)'), '#/owner', IoSparkles, '#0F766E']] : []),
  ];
  const invite = async () => {
    const url = 'https://fynza-os.vercel.app';
    try { if (navigator.share) { await navigator.share({ title: 'FYNZA', text: 'Join me on FYNZA', url }); return; } } catch (e) { return; }
    try { await navigator.clipboard.writeText(url); toast('Link copied. Send it to your friends.'); } catch (e) { toast(url); }
  };
  const Sec = ({ k, title, icon: I, children }) => (
    <section className="card mn-sec">
      <button className="mn-h" onClick={() => setOpen({ ...open, [k]: !open[k] })} aria-expanded={!!open[k]}><I size={22} /><span>{title}</span><IoChevronForward style={{ transform: open[k] ? 'rotate(-90deg)' : 'rotate(90deg)' }} /></button>
      {open[k] && children}
    </section>
  );
  return (
    <div className="stack mn-top">
      <a className="card mn-prof" href={'#/profile/' + user.id}><Avatar user={user} size={52} /><div className="grow"><b>{user.name}</b><small className="muted" style={{ display: 'block' }}>View your profile</small></div><IoChevronForward className="chev" /></a>
      <a className="card mn-prof" href="#/explore"><span className="m-ic" style={{ background: 'linear-gradient(145deg,#0B5BD3bb,#0B5BD3)' }}><IoCompass size={20} color="#fff" /></span><span className="grow"><b>Fynza Features Explore</b><small className="muted" style={{ display: 'block' }}>Guided tour of every feature, with demo videos</small></span><IoChevronForward color="#8A99B8" /></a>
      <a className="card mn-prof" href="#/features" onClick={() => resetHubState()}><span className="m-ic" style={{ background: 'linear-gradient(145deg,#7C3AEDbb,#7C3AED)' }}><IoSparkles size={20} color="#fff" /></span><b className="grow">{t('All features')}</b><IoChevronForward color="#8A99B8" /></a>
      <div className="mn-grid">
        {tiles.map(([l, h, I, c, n]) => <a key={l} className="mn-tile" href={h}><span className="m-ic" style={{ background: 'linear-gradient(145deg,' + c + 'bb,' + c + ')' }}><I size={20} color="#fff" /></span><span>{t(l)}</span>{n > 0 && <i className="badge">{n}</i>}</a>)}
        <button className="mn-tile" onClick={invite} style={{ border: 0, font: 'inherit', color: 'inherit' }}><span className="m-ic" style={{ background: 'linear-gradient(145deg,#F43F5Ebb,#F43F5E)' }}><IoHeart size={20} color="#fff" /></span><span>{t('Invite friends')}</span></button>
      </div>
      <Sec k="set" title="Settings & privacy" icon={IoSettings}>
        <a href="#/settings"><span>Settings</span></a>
        <a href="#/security"><span>Password & security</span></a>
        <a href="#/earn"><span>Orders and payments</span><small className="muted">Coming soon in future</small></a>
        <div style={{ padding: '0 16px', borderTop: '1px solid var(--line)' }}><Toggle on={!!st.darkMode} onChange={(v) => updateSettings({ darkMode: v })} label="Dark mode" /></div>
      </Sec>
      <Sec k="help" title="Help & support" icon={IoHelpCircle}>
        <a href="#/help"><span>Help</span></a>
        <a href="#/settings"><span>About FYNZA</span></a>
      </Sec>
      <section className="card mn-sec">
        {user.cloud && <button className="mn-row" onClick={() => { addAccount(); go('#/'); }}><IoPersonAdd size={22} /><span>Add account</span></button>}
        <button className="mn-row" onClick={() => { logout(); go('#/'); }}><IoLogOut size={22} /><span>Log out</span></button>
      </section>
    </div>
  );
}

// ---------- Notifications ----------
export function Notifications() {
  const s = useStore();
  const user = me(s);
  const list = s.notifs.filter((n) => n.to === user.id && notifShown(s, n));
  const [seen] = useState(() => new Set(list.filter((n) => !n.read).map((n) => n.id)));
  useEffect(() => { markNotifsRead(); }, []);
  const clean = (n) => { const u = s.users[n.from]; let t = n.text || ''; if (u && t.startsWith(u.name)) t = t.slice(u.name.length).trim(); return t; };
  const text = (n) => n.type === 'system' ? clean(n) : ({ like: 'reacted to your post.', comment: 'commented on your post.', share: 'shared your post.', mention: n.text === 'comment' ? 'mentioned you in a comment.' : 'mentioned you in a post.', friend_request: 'sent you a friend request.', visit: 'viewed your profile.', friend_accept: 'accepted your friend request.' }[n.type] || n.text || 'sent you a notification.');
  // Group the same kind of notification on the same post ("Sara, Omar and 2 others reacted to your post").
  // Friend requests, accepted requests and security alerts are never grouped.
  const GROUPABLE = new Set(['like', 'comment', 'share', 'visit']);
  const groups = []; const at = new Map();
  [...list].sort((a, b) => Number(b.time) - Number(a.time)).forEach((n) => {
    const key = GROUPABLE.has(n.type) ? n.type + '|' + (n.postId || '') : '';
    if (key && at.has(key)) { groups[at.get(key)].items.push(n); return; }
    groups.push({ key: key || n.id, items: [n] }); if (key) at.set(key, groups.length - 1);
  });
  const who = (items) => {
    const ids = [...new Set(items.map((n) => n.from).filter(Boolean))]; const nm = ids.map((i) => s.users[i]?.name).filter(Boolean);
    if (nm.length <= 1) return { lead: nm[0] || '', more: '', n: ids.length };
    if (nm.length === 2) return { lead: nm[0] + ' and ' + nm[1], more: '', n: ids.length };
    return { lead: nm[0] + ', ' + nm[1], more: ' and ' + (ids.length - 2) + (ids.length - 2 === 1 ? ' other' : ' others'), n: ids.length };
  };
  return (
    <div className="stack">
      <Head title="Notifications" />
      <section className="card pad">
        {list.length === 0 && <p className="muted">No notifications.</p>}
        {list.length > 0 && <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn ghost sm" onClick={() => { if (window.confirm('Delete all notifications?')) clearNotifs(); }}>Clear all</button></div>}
        {groups.map((g) => { const n = g.items[0]; const u = s.users[n.from]; const w = who(g.items); const many = g.items.length > 1; const target = n.postId ? '#/post/' + n.postId : (n.type === 'visit' || n.type === 'friend_request' || n.type === 'friend_accept') && u && !many ? '#/profile/' + u.id : (n.type === 'visit' && many ? '#/visitors' : ''); return (
          <div key={g.key} className={'person notif' + (g.items.some((x) => seen.has(x.id)) ? ' new' : '')}>
            {u ? <Avatar user={u} size={48} /> : <span className="g-icon"><IoShieldCheckmark size={24} color="#1F4FE0" /></span>}
            <div className="grow" onClick={() => { if (target) go(target); }} style={target ? { cursor: 'pointer' } : undefined}><span>{many ? <><b className="name">{w.lead}</b>{w.more} </> : (u && <b className="name">{u.name} </b>)}{!u && n.type === 'system' && <b>Security alert: </b>}{text(n)}</span><small className="muted">{timeAgo(n.time)}{many ? ' · ' + g.items.length + ' notifications' : ''}</small>
              {n.type === 'friend_request' && requestBetween(s, n.from, user.id) && <div className="row gap"><button className="btn primary sm" onClick={() => acceptRequest(n.from)}>Confirm</button><button className="btn ghost sm" onClick={() => declineRequest(n.from)}>Delete</button></div>}
            </div>
            <button className="icon-btn" aria-label={many ? 'Delete these ' + g.items.length + ' notifications' : 'Delete notification'} onClick={() => g.items.forEach((x) => deleteNotif(x.id))}><IoTrash size={20} /></button>
          </div>); })}
      </section>
    </div>
  );
}

// ---------- Who viewed my profile ----------
export function Visitors() {
  const s = useStore();
  const user = me(s);
  const st = mySettings(s);
  const list = visitsOfMe(s);
  const DAY = 86400000;
  const t = Date.now();
  const last30 = list.filter((v) => t - v.time < 30 * DAY);
  const last7 = list.filter((v) => t - v.time < 7 * DAY);
  const unique = new Set(list.map((v) => v.visitor)).size;
  return (
    <div className="stack">
      <Head title="Who Viewed Your Profile?" />
      <section className="card pad center visitors-hero">
        <IoEye size={56} color="#1F4FE0" />
        <h2>{last30.length} {last30.length === 1 ? 'visit' : 'visits'} in the last 30 days</h2>
        <div className="p-stats center-stats">
          <span><b>{list.length}</b> Total visits</span><span><b>{unique}</b> Unique visitors</span><span><b>{last7.length}</b> Last 7 days</span>
        </div>
      </section>

      <section className="card pad">
        <b>Visitor history</b>
        {!st.keepVisitors && <p className="muted">Visitor log is off — new visits are not being recorded. Turn it on in Privacy controls below.</p>}
        {list.length === 0 && <p className="muted">No visitors yet.</p>}
        {list.map((v) => { const u = s.users[v.visitor]; return (
          <div className="person" key={v.id}>
            <Avatar user={u} size={46} />
            <div className="grow"><a className="name" href={'#/profile/' + u.id}>{u.name}</a><small className="muted" title={fullTime(v.time)}>{timeAgo(v.time)} · {fullTime(v.time)}</small></div>
            <button className="icon-btn" aria-label={'Remove ' + u.name + ' from history'} onClick={() => removeVisit(v.id)}><IoTrash size={20} /></button>
            <button className="icon-btn" aria-label={'Block ' + u.name} onClick={() => { blockUser(u.id); toast(u.name + ' blocked.'); }}><IoBan size={20} /></button>
          </div>); })}
        {list.length > 0 && <button className="btn ghost danger" onClick={() => { clearVisits(); toast('Visitor history cleared.'); }}>Clear all history</button>}
      </section>

      <section className="card pad">
        <b>Privacy controls</b>
        <Toggle on={st.keepVisitors} onChange={(v) => updateSettings({ keepVisitors: v })} label="Keep a visitors list for my profile" hint="If turned off, new visits to your profile will no longer be recorded." />
        <Toggle on={st.recordMyVisits} onChange={(v) => updateSettings({ recordMyVisits: v })} label="Let others see when I visit their profile" hint="If turned off (Private mode), others will not know when you visit their profile." />
        {me(s).cloud && <>
          <Toggle on={st.showLastSeen} onChange={(v) => updateSettings({ showLastSeen: v })} label="Show my online status & last seen" hint="If turned off, you will not see anyone's online/last seen status, and no one will see yours." />
          <Toggle on={st.showReadReceipts} onChange={(v) => updateSettings({ showReadReceipts: v })} label="Send read receipts (Seen)" hint="If turned off, others will not see 'Seen' when you read their messages." />
        </>}
        <label className="toggle-row"><span><b>Auto-delete visitor history</b><small>Old visits will be hidden automatically.</small></span>
          <select className="input sel" value={st.autoDeleteDays} onChange={(e) => updateSettings({ autoDeleteDays: +e.target.value })}><option value={0}>Never</option><option value={7}>After 7 days</option><option value={30}>After 30 days</option><option value={90}>After 90 days</option></select></label>
        <p className="muted"><IoEyeOff style={{ verticalAlign: '-2px' }} /> You can delete or block any visitor at any time.</p>
      </section>
    </div>
  );
}

// ---------- Saved ----------
export function Saved() {
  const s = useStore();
  const ids = s.saved[s.me] || [];
  const cols = collectionsOf(s);
  const [sel, setSel] = useState('');
  const col = cols.find((c) => c.id === sel);
  const list = col ? col.posts : ids;
  const posts = s.posts.filter((p) => list.includes(p.id) && canSee(s, p));
  const delCol = () => { if (window.confirm('Delete the collection "' + col.name + '"? The posts stay saved.')) { saveCollections(cols.filter((c) => c.id !== col.id)); setSel(''); } };
  return (
    <div className="stack"><Head title="Saved" />
      {cols.length > 0 && <div className="circle-chips"><button className={'chip' + (!col ? ' on' : '')} onClick={() => setSel('')}>All saved</button>{cols.map((c) => <button key={c.id} className={'chip' + (sel === c.id ? ' on' : '')} onClick={() => setSel(c.id)}>{c.name} · {c.posts.length}</button>)}</div>}
      {col && <button className="btn ghost sm" onClick={delCol}>Delete this collection</button>}
      {posts.length === 0 ? <Empty title={col ? 'This collection is empty' : 'No saved posts'} text={col ? 'Open a post menu and choose Add to collection.' : 'Tap Save under a post. Use the post menu to organize them into collections.'} /> : posts.map((p) => <PostCard key={p.id} post={p} />)}
    </div>
  );
}

// ---------- Settings ----------
export function Settings() {
  const [conn, setConn] = useState(false);
  const s = useStore();
  const user = me(s);
  const st = mySettings(s);
  const blocked = s.blocks.filter(([a]) => a === user.id).map(([, b]) => s.users[b]).filter(Boolean);
  return (
    <div className="stack">
      <Head title="Settings & Privacy" />
      <section className="card pad"><b>Account</b><p>{user.name} · @{user.username}</p><p className="muted">{user.email}</p><p className="muted">Account ID: <b>FZ-{String(user.id).replace(/[^a-z0-9]/gi, '').slice(-8).toUpperCase()}</b> <button className="btn link sm" onClick={() => { try { navigator.clipboard.writeText('FZ-' + String(user.id).replace(/[^a-z0-9]/gi, '').slice(-8).toUpperCase()); toast('Copied.'); } catch (e) { toast('Copy failed.'); } }}>Copy</button></p></section>
      <section className="card pad"><b>Privacy</b>
        <Toggle on={st.profilePublic} onChange={(v) => updateSettings({ profilePublic: v })} label="Public profile" hint="If turned off, only friends can see your posts and info." />
        <label className="toggle-row"><span><b>Default post audience</b></span><select className="input sel" value={st.postAudience} onChange={(e) => updateSettings({ postAudience: e.target.value })}><option value="public">Public</option><option value="friends">Friends</option><option value="me">Only me</option></select></label>
        <label className="toggle-row"><span><b>Who can message me</b></span><select className="input sel" value={st.whoCanMessage} onChange={(e) => updateSettings({ whoCanMessage: e.target.value })}><option value="everyone">Everyone</option><option value="friends">Friends only</option></select></label>
        <a className="btn ghost" href="#/visitors"><IoEye /> Profile visitor settings</a>
      </section>
      <section className="card pad"><b>Blocked people</b>
        {blocked.length === 0 && <p className="muted">No blocked users.</p>}
        {blocked.map((u) => <div className="person" key={u.id}><Avatar user={u} size={40} /><b className="grow">{u.name}</b><button className="btn ghost sm" onClick={() => unblockUser(u.id)}>Unblock</button></div>)}
      </section>
      
      <section className="card pad"><b>Data</b>
        <p className="muted">Demo users and posts are samples only.</p>
        {s.demoOn && <button className="btn ghost" onClick={() => { clearDemo(); toast('Demo data removed.'); }}>Remove demo people &amp; posts</button>}
        <button className="btn ghost danger" onClick={() => { logout(); go('#/'); }}>Log out</button>
      </section>
    </div>
  );
}

export function Help() {
  const q = [
    ['Who can see my posts?', 'Only the audience you pick for each post: Public, Friends or Only me. Check Settings → Default audience settings, or run Privacy Checkup.'],
    ['How do I stay logged in safely?', 'Use a long password that you use nowhere else, and check Settings → Password & security for your devices and login alerts.'],
    ['How do I turn on Professional mode?', 'Settings → Professional mode → Switch to Professional. Then open Creator Dashboard from the Menu.'],
    ['How do I preview my profile as someone else?', 'Open your profile, tap the ⋯ menu and choose View as.'],
    ['How do I add a friend?', 'Tap Add Friend on the Friends page or on a profile.'],
    ['How do I see my profile visitors?', 'Menu → Who viewed my profile. It has history, total visits and privacy controls.'],
    ['How do I report or block someone?', 'From the ⋯ menu on their profile or post.'],
  ];
  return (<div className="stack"><Head title="Help & Support" /><HelpAsk /><button className="btn ghost" onClick={openTour}>Open Fynza Features Explore</button><section className="card pad">{q.map(([a, b]) => <div key={a} className="faq"><b>{a}</b><p className="muted">{b}</p></div>)}</section></div>);
}

// ---------- Search ----------
const RECENT_KEY = 'fynza_recent_searches';
const readRecent = () => { try { const r = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'); return Array.isArray(r) ? r.slice(0, 8) : []; } catch { return []; } };
const writeRecent = (r) => { try { localStorage.setItem(RECENT_KEY, JSON.stringify(r)); } catch { /* ignore */ } };
export function SearchPage() {
  const s = useStore();
  const user = me(s);
  const [q, setQ] = useState(() => { try { const v = sessionStorage.getItem('fz_q') || ''; sessionStorage.removeItem('fz_q'); return v; } catch (e) { return ''; } });
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const [recent, setRecent] = useState(readRecent);
  const [ft, setFt] = useState('all'); const [ps, setPs] = useState('top');
  const k = q.trim().toLowerCase();
  const cloud = !!user.cloud;
  useEffect(() => {
    if (!cloud) return undefined;
    if (k.length < 2) { setRes(null); setBusy(false); return undefined; }
    let dead = false; setBusy(true);
    const t = setTimeout(() => {
      smartSearch(k).then((r) => { if (!dead) { setRes(r || {}); setBusy(false); } }).catch(() => { if (!dead) { setRes({}); setBusy(false); } });
    }, 300);
    return () => { dead = true; clearTimeout(t); };
  }, [k, cloud]);
  const remember = () => { if (k.length < 2) return; const r = [k, ...readRecent().filter((x) => x !== k)].slice(0, 8); writeRecent(r); setRecent(r); };
  const clearRecent = () => { writeRecent([]); setRecent([]); };
  const box = (
    <div className="search-box"><IoSearch size={20} /><input autoFocus className="input" type="search" placeholder="Search people, posts, groups, pages" value={q} onChange={(e) => setQ(e.target.value)} onBlur={remember} onKeyDown={(e) => e.key === 'Enter' && remember()} aria-label="Search" /></div>
  );
  if (cloud) {
    const sh = (n) => ft === 'all' || ft === n;
    const people = sh('people') ? res?.people || [] : []; const posts0 = sh('posts') ? res?.posts || [] : []; const posts = ps === 'new' ? [...posts0].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)) : posts0; const groups = sh('groups') ? res?.groups || [] : []; const pages = sh('pages') ? res?.pages || [] : []; const events = sh('events') ? res?.events || [] : [];
    const none = res && !busy && !people.length && !posts.length && !groups.length && !pages.length && !events.length;
    return (
      <div className="stack">
        <Head title="Search" />
        {box}
        {k.length < 2 && trendingTags(s).length > 0 && <section className="card pad"><b>Trending hashtags</b><div className="ev-chips">{trendingTags(s).map((t) => <button key={t.tag} className="chip" onClick={() => setQ(t.tag)}>{t.tag} · {t.n}</button>)}</div></section>}
        {k.length < 2 && (recent.length > 0
          ? <section className="card pad"><div className="rs-head"><b>Recent searches</b><button className="btn sm link" onClick={clearRecent}>Clear</button></div><div className="ev-chips">{recent.map((r) => <button key={r} className="chip" onClick={() => setQ(r)}>{r}</button>)}</div></section>
          : <p className="muted pad">Type at least 2 characters to search.</p>)}
        {k.length >= 2 && <div className="chips">{[['all', 'All'], ['people', 'People'], ['posts', 'Posts'], ['groups', 'Groups'], ['pages', 'Pages'], ['events', 'Events'], ['features', 'Features']].map(([v, l]) => <button key={v} className={'chip' + (ft === v ? ' on' : '')} onClick={() => setFt(v)}>{l}</button>)}{(ft === 'posts' || ft === 'all') && <button className="chip" onClick={() => setPs(ps === 'top' ? 'new' : 'top')}>Posts: {ps === 'top' ? 'Best match' : 'Newest'}</button>}</div>}
        {k.length >= 2 && (ft === 'all' || ft === 'features') && (() => { const fh = matchFeatures(available(user), k).slice(0, 4); const hh = matchHelp(k).slice(0, 2); return (fh.length || hh.length) ? <section className="card pad"><h4 className="hub-h">Features and help</h4>{fh.map((f) => <button key={f.id} className="set-row" onClick={() => go(f.to)}><span className="set-tx"><b>{f.name}</b><small>{f.about}</small></span></button>)}{hh.map((h) => <button key={h[0]} className="set-row" onClick={() => go(h[3])}><span className="set-tx"><b>{h[0][0].toUpperCase() + h[0].slice(1)}?</b><small>{h[2]}</small></span></button>)}</section> : null; })()}
        {busy && <p className="muted pad">Searching…</p>}
        {none && <Empty title="Nothing found" text={`No results for "${q}".`} />}
        {people.length > 0 && <section className="card pad"><b>People</b>{people.map((u) => <a key={u.id} className="person" href={'#/profile/' + u.id}><Avatar user={{ id: u.id, name: u.name, avatar: u.avatar_url }} size={44} /><div><b>{u.name}</b><small className="muted">@{u.username}</small></div></a>)}</section>}
        {posts.length > 0 && <section className="card pad"><b>Posts</b>{posts.map((p) => <a key={p.id} className="person" href={'#/post/' + p.id}><div><span>{(p.body || '').slice(0, 140) || 'Post'}</span><small className="muted">{timeAgo(p.created_at)}</small></div></a>)}</section>}
        {groups.length > 0 && <section className="card pad"><b>Groups</b>{groups.map((g) => <a key={g.id} className="person" href={'#/group/' + g.id}><span className="g-icon"><IoPeopleCircle size={28} /></span><div><b>{g.name}</b><small className="muted">{g.privacy}</small></div></a>)}</section>}
        {pages.length > 0 && <section className="card pad"><b>Pages</b>{pages.map((p) => <a key={p.id} className="person" href={'#/page/' + p.id}><span className="g-icon"><IoFlag size={24} /></span><b>{p.name}</b>{p.verified && <Badge on size={14} />}</a>)}</section>}
        {events.length > 0 && <section className="card pad"><b>Events</b>{events.map((e) => <a key={e.id} className="person" href={'#/event/' + e.id}><div><b>{e.title}</b><small className="muted">{fullTime(e.starts_at)}</small></div></a>)}</section>}
      </div>
    );
  }
  const people = k ? Object.values(s.users).filter((u) => sameWorld(s, u) && u.id !== user.id && !isBlocked(s, user.id, u.id) && (u.name.toLowerCase().includes(k) || u.username.includes(k))) : [];
  const posts = k ? s.posts.filter((p) => canSee(s, p) && p.text.toLowerCase().includes(k)) : [];
  const groups = k ? s.groups.filter((g) => g.name.toLowerCase().includes(k) && (g.privacy === 'public' || g.members.includes(user.id))) : [];
  const pages = k ? s.pages.filter((p) => p.name.toLowerCase().includes(k)) : [];
  const none = k && !people.length && !posts.length && !groups.length && !pages.length;
  return (
    <div className="stack">
      <Head title="Search" />
      {box}
      {none && <Empty title="Nothing found" text={`No results for "${q}".`} />}
      {people.length > 0 && <section className="card pad"><b>People</b>{people.map((u) => <a key={u.id} className="person" href={'#/profile/' + u.id}><Avatar user={u} size={44} /><div><b>{u.name}</b><small className="muted">@{u.username}</small></div></a>)}</section>}
      {groups.length > 0 && <section className="card pad"><b>Groups</b>{groups.map((g) => <a key={g.id} className="person" href="#/groups"><span className="g-icon"><IoPeopleCircle size={28} /></span><b>{g.name}</b></a>)}</section>}
      {pages.length > 0 && <section className="card pad"><b>Pages</b>{pages.map((p) => <a key={p.id} className="person" href="#/pages"><span className="g-icon"><IoFlag size={24} /></span><b>{p.name}</b></a>)}</section>}
      {posts.map((p) => <PostCard key={p.id} post={p} />)}
    </div>
  );
}
