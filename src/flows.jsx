import { useEffect, useState } from 'react';
import { IoBarChart, IoBrush, IoChatbubbles, IoSchool, IoPeople, IoGlobe, IoCash, IoCheckmarkCircle, IoArrowBack } from 'react-icons/io5';
import { useStore, me, mySettings, updateSettings } from './store.js';
import { Sheet, toast, go } from './ui.jsx';
import { rest } from './supabase.js';
import { PRO_CATS, setPro, loadDetails } from './profileApi.js';

// ---------- View as: what other people see on my About ----------
const ROWS = [['work', 'Work'], ['education', 'Education'], ['current_city', 'Lives in'], ['hometown', 'From'], ['country', 'Country'], ['relationship', 'Relationship'], ['website', 'Website'], ['birthday', 'Birthday']];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function detailsAs(d, who) {
  if (!d) return d;
  const ok = (lvl) => lvl === 'public' || (who === 'friend' && lvl === 'friends');
  const fv = d.field_vis || {};
  if (!ok(d.details_visibility || 'public')) return { ...d, work: '', education: '', current_city: '', hometown: '', country: '', relationship: '', website: '', birthday: '' };
  const o = { ...d, hide_year: !ok(fv.birth_year || 'me') };
  for (const [k] of ROWS) if (!ok(fv[k] || 'public')) o[k] = '';
  return o;
}
export function ViewAsSheet({ onClose, onPreview }) {
  const s = useStore(); const user = me(s);
  const myFriends = s.friends.filter(([a, b]) => a === user.id || b === user.id).map(([a, b]) => s.users[a === user.id ? b : a]).filter(Boolean);
  const [q, setQ] = useState(''); const [pick, setPick] = useState(false);
  const [d, setD] = useState(undefined); const [who, setWho] = useState('public');
  useEffect(() => { loadDetails(user.id).then(setD).catch(() => setD(null)); }, [user.id]);
  const ok = (lvl) => lvl === 'public' || (who === 'friends' && lvl === 'friends');
  const fv = d?.field_vis || {};
  const shown = [];
  if (d && ok(d.details_visibility || 'public')) {
    for (const [k, label] of ROWS) {
      if (!d[k] || !ok(fv[k] || 'public')) continue;
      let v = d[k];
      if (k === 'birthday') { const [y, m, dd] = String(v).split('-'); v = MONTHS[(+m || 1) - 1] + ' ' + (+dd || ''); if (ok(fv.birth_year || 'me')) v += ', ' + y; }
      shown.push([label, v]);
    }
  }
  return (
    <Sheet title="View as" onClose={onClose}>
      <div className="row gap"><button className={'btn sm ' + (who === 'public' ? 'primary' : 'ghost')} onClick={() => setWho('public')}>Public</button><button className={'btn sm ' + (who === 'friends' ? 'primary' : 'ghost')} onClick={() => setWho('friends')}>A friend</button></div>
      <p className="muted">This is the About information {who === 'public' ? 'anyone on FYNZA' : 'one of your friends'} can see right now.</p>
      <div className="card pad">
        {d === undefined && <p className="muted">Loading…</p>}
        {d === null && <p className="muted">You have not added any details yet.</p>}
        {d && shown.length === 0 && <p className="muted">Nothing is visible to {who === 'public' ? 'the public' : 'friends'}.</p>}
        {shown.map(([l, v]) => <div className="person" key={l}><b style={{ minWidth: 100 }}>{l}</b><span className="grow">{v}</span></div>)}
      </div>
      {onPreview && !pick && <button className="btn ghost big" onClick={() => setPick(true)}>View as a specific person</button>}
      {onPreview && pick && <div className="card pad"><b>Choose a friend</b><input className="input" placeholder="Search your friends" value={q} onChange={(e) => setQ(e.target.value)} />
        {myFriends.filter((x) => (x.name || '').toLowerCase().includes(q.toLowerCase())).slice(0, 30).map((x) => <button key={x.id} className="menu-item" onClick={() => onPreview('friend', x.name)}>{x.name}</button>)}
        {!myFriends.length && <p className="muted">You have no friends yet.</p>}</div>}
      {onPreview && <button className="btn primary big" onClick={() => onPreview(who === 'friends' ? 'friend' : 'public')}>See my whole profile as {who === 'friends' ? 'a friend' : 'the public'}</button>}
      <small className="muted">Change who sees each item in Edit details. Birth year stays hidden unless you choose to show it.</small>
    </Sheet>
  );
}

// ---------- Professional mode: guided set-up ----------
const STEPS = 5;
export function ProFlow() {
  const s = useStore(); const user = me(s); const st = mySettings(s);
  const [i, setI] = useState(0); const [cat, setCat] = useState('Creator'); const [busy, setBusy] = useState(false);
  const [aud, setAud] = useState(st.postAudience === 'me' ? 'friends' : st.postAudience || 'public');
  useEffect(() => { if (user?.cloud) rest(`profiles?select=pro_category&id=eq.${user.id}`).then((r) => r?.[0]?.pro_category && setCat(r[0].pro_category)).catch(() => {}); }, [user?.id]); // eslint-disable-line
  if (!user) return null;
  if (!user.cloud) return <div className="pad"><h3>Professional mode</h3><p className="muted">Professional mode needs an online account. Log out and create an online account.</p><button className="btn" onClick={() => go('#/settings')}>Back</button></div>;
  const finish = async () => {
    setBusy(true);
    try { await setPro(user.id, true, cat); updateSettings({ postAudience: aud }); toast('Professional mode is on.'); go('#/studio'); }
    catch (e) { toast('Could not turn it on: ' + e.message); setBusy(false); }
  };
  const next = () => (i === STEPS - 1 ? finish() : setI(i + 1));
  const Feat = ({ icon: I, t, d }) => <div className="person" style={{ alignItems: 'flex-start' }}><I size={26} color="#0757F5" /><div className="grow"><b>{t}</b><p className="muted" style={{ margin: '2px 0 0' }}>{d}</p></div></div>;
  const pages = [
    <>
      <h2>Turn on Professional mode</h2>
      <p className="muted">Add tools to your profile so you can grow as a creator on FYNZA.</p>
      <Feat icon={IoBarChart} t="See content insights" d="Learn about your audience and how your posts and reels perform." />
      <Feat icon={IoPeople} t="Grow your audience" d="Anyone can follow you and see your public content." />
      <Feat icon={IoBrush} t="Show your category" d="Your category appears under your name on your profile." />
      <label className="toggle-row"><span><b>Your category</b></span><select className="input sel" value={cat} onChange={(e) => setCat(e.target.value)}>{PRO_CATS.map((c) => <option key={c}>{c}</option>)}</select></label>
    </>,
    <>
      <h2>Default audience</h2>
      <p className="muted">This sets the audience for your new posts and reels. You can change it for any single post.</p>
      {[['public', 'Public', 'Anyone can see what you share. Suggested for creators.', IoGlobe], ['friends', 'Friends', 'Only your friends can see what you share.', IoPeople]].map(([v, t, d, I]) => (
        <button key={v} className={'card pad choice' + (aud === v ? ' on' : '')} style={{ textAlign: 'left', width: '100%', border: aud === v ? '2px solid #0757F5' : undefined }} onClick={() => setAud(v)}>
          <div className="person"><I size={26} /><div className="grow"><b>{t}</b><p className="muted" style={{ margin: 0 }}>{d}</p></div>{aud === v && <IoCheckmarkCircle color="#0757F5" size={24} />}</div>
        </button>
      ))}
    </>,
    <>
      <h2>Review your choices</h2>
      <p className="muted">These will be saved when you finish.</p>
      <Feat icon={IoGlobe} t="Who can see your new posts and reels" d={aud === 'public' ? 'Public' : 'Friends'} />
      <Feat icon={IoBrush} t="Profile category" d={cat} />
      <Feat icon={IoChatbubbles} t="Followers" d="People can follow you without being friends." />
      <small className="muted">You can switch back to a personal account any time in Settings.</small>
    </>,
    <>
      <h2>Earning tools</h2>
      <p className="muted">Stars, subscriptions and ads are not available yet.</p>
      <Feat icon={IoCash} t="Coming soon" d="When payments open on FYNZA, professional accounts will be the first to get access. Nothing to set up now." />
    </>,
    <>
      <h2>You are ready</h2>
      <p className="muted">After you finish, open Insights to see your numbers.</p>
      <Feat icon={IoBarChart} t="Insights" d="Reach, reactions and followers from your real activity." />
      <Feat icon={IoSchool} t="Creator tools" d="Eligibility and next steps." />
    </>,
  ];
  return (
    <div className="pad proflow" style={{ paddingBottom: 100 }}>
      <div className="row gap" style={{ alignItems: 'center' }}><button className="icon-btn" aria-label="Back" onClick={() => (i ? setI(i - 1) : go('#/settings'))}><IoArrowBack size={22} /></button><b>Professional mode</b></div>
      <div style={{ display: 'flex', gap: 6, margin: '12px 0' }}>{Array.from({ length: STEPS }).map((_, k) => <i key={k} style={{ flex: 1, height: 5, borderRadius: 3, background: k <= i ? '#0757F5' : 'rgba(128,128,128,.35)' }} />)}</div>
      {pages[i]}
      <div style={{ position: 'sticky', bottom: 70, marginTop: 18, padding: '8px 0', background: 'var(--bg, #fff)', zIndex: 5 }}><button className="btn primary big" style={{ width: '100%' }} disabled={busy} onClick={next}>{i === STEPS - 1 ? (busy ? 'Turning on…' : 'Turn on') : 'Next'}</button></div>
    </div>
  );
}
