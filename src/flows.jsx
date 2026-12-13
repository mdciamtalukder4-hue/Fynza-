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
  if (onPreview) return (
    <Sheet title="View as" onClose={onClose}>
      <p className="muted">See your profile the way other people see it. You can't change anything while previewing.</p>
      <button className="btn primary big" onClick={() => onPreview('public', 'the public')}>View as Public</button>
      {!pick && <button className="btn ghost big" onClick={() => setPick(true)}>View as a specific person</button>}
      {pick && <div className="card pad"><b>Choose a friend</b><input className="input" placeholder="Search your friends" value={q} onChange={(e) => setQ(e.target.value)} />
        {myFriends.filter((x) => (x.name || '').toLowerCase().includes(q.toLowerCase())).slice(0, 30).map((x) => <button key={x.id} className="menu-item" onClick={() => onPreview('friend', x.name)}>{x.name}</button>)}
        {!myFriends.length && <p className="muted">You have no friends yet.</p>}</div>}
    </Sheet>
  );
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
const STEPS = 4;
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
  const myGroups = (s.groups || []).filter((g) => (g.members || []).includes(user.id)).length;
  const pages = [
    <>
      <h2>Turn on Professional mode</h2>
      <p className="muted">Add tools to your profile so you can grow as a creator on FYNZA.</p>
      <Feat icon={IoBarChart} t="See content insights" d="Learn about your audience and how your posts perform." />
      <Feat icon={IoPeople} t="Grow your audience" d="Your followers can see your public content in their feed. You can still share privately with friends." />
      <Feat icon={IoBrush} t="Show your category" d="Your category appears under your name on your profile." />
      <label className="toggle-row"><span><b>Your category</b></span><select className="input sel" value={cat} onChange={(e) => setCat(e.target.value)}>{PRO_CATS.map((c) => <option key={c}>{c}</option>)}</select></label>
      <label className="toggle-row"><span><b>Who can see your new posts</b></span><select className="input sel" value={aud} onChange={(e) => setAud(e.target.value)}><option value="public">Public</option><option value="friends">Friends</option></select></label>
    </>,
    <>
      <h2>Now the fun stuff</h2>
      <p className="muted">What you are into and what you have to offer.</p>
      <b>Communities</b>
      <a className="person" href="#/groups" style={{ color: 'inherit', textDecoration: 'none' }}><IoPeople size={26} /><div className="grow"><b>Your groups</b><p className="muted" style={{ margin: 0 }}>{myGroups ? 'You are in ' + myGroups + ' group' + (myGroups > 1 ? 's' : '') + '. Tap to manage.' : 'Join or create a group to build a community.'}</p></div></a>
      <b>Offers</b>
      <div className="person" style={{ opacity: 0.55 }}><IoCash size={26} /><div className="grow"><b>Promotions or affiliate links</b><p className="muted" style={{ margin: 0 }}>Coming soon in future</p></div></div>
      <b>Hobbies and interests</b>
      <p className="muted" style={{ margin: 0 }}>Add them later: Profile → ⋯ → Edit details.</p>
    </>,
    <>
      <h2>Monetization tools</h2>
      <p className="muted">In pro mode your profile may be eligible to earn money on FYNZA.</p>
      <b>Not yet eligible</b>
      <Feat icon={IoCash} t="Stars" d="Let your fans support you by sending Stars and gifts. Coming soon in future." />
      <Feat icon={IoSchool} t="Subscriptions" d="Generate income monthly with exclusive content. Coming soon in future." />
      <small className="muted">Payments are not open on FYNZA yet. Professional accounts will get access first.</small>
    </>,
    <>
      <h2>Review selection</h2>
      <p className="muted">Use {aud === 'public' ? 'Public' : 'Friends'} default audience settings? We suggest these settings to creators who want to grow.</p>
      <Feat icon={IoGlobe} t="Who can see your new posts and reels?" d={aud === 'public' ? 'Public' : 'Friends'} />
      <Feat icon={IoBrush} t="Profile category" d={cat} />
      <Feat icon={IoChatbubbles} t="Who can follow you?" d="Anyone" />
      <button className="btn ghost" style={{ width: '100%' }} onClick={() => setI(0)}>Edit settings</button>
      <small className="muted">You can switch back to a personal account any time in Settings.</small>
    </>,
  ];
  return (
    <div className="pad proflow" style={{ paddingBottom: 150 }}>
      <div className="row gap" style={{ alignItems: 'center' }}><button className="icon-btn" aria-label="Back" onClick={() => (i ? setI(i - 1) : go('#/settings'))}><IoArrowBack size={22} /></button><b>Professional mode</b></div>
      <div style={{ display: 'flex', gap: 6, margin: '12px 0' }}>{Array.from({ length: STEPS }).map((_, k) => <i key={k} style={{ flex: 1, height: 5, borderRadius: 3, background: k <= i ? '#0757F5' : 'rgba(128,128,128,.35)' }} />)}</div>
      {pages[i]}
      <div className="mn-fix"><button className="btn primary big" style={{ width: '100%' }} disabled={busy} onClick={next}>{i === STEPS - 1 ? (busy ? 'Turning on…' : 'Confirm') : 'Next'}</button></div>
    </div>
  );
}
