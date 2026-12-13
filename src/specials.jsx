import { useEffect, useState } from 'react';
import { useStore, me, mySettings, updateSettings, lockProfile } from './store.js';
import { mfaFactors } from './supabase.js';
import { loadDetails, saveDetails } from './profileApi.js';
import { toast, LocalNote } from './ui.jsx';
import { Head } from './more.jsx';

// Guided privacy checkup: every row reads a real setting and can be fixed inline.
export function PrivacyCheckup() {
  const s = useStore();
  const user = me(s);
  const st = mySettings(s);
  const cloud = !!user?.cloud;
  const [mfa, setMfa] = useState(cloud ? null : undefined);
  const [busy, setBusy] = useState('');
  const [det, setDet] = useState(cloud ? null : undefined);
  useEffect(() => { if (cloud) loadDetails(user.id).then((d) => setDet(d || {})).catch(() => setDet(undefined)); }, [cloud]); // eslint-disable-line
  useEffect(() => {
    if (!cloud) return undefined;
    let on = true;
    mfaFactors().then((f) => on && setMfa(f.some((x) => x.status === 'verified'))).catch(() => on && setMfa(undefined));
    return () => { on = false; };
  }, [cloud]);
  if (!user) return null;
  const fix = async (key, fn) => { setBusy(key); try { const e = await fn(); if (e) toast(e); } finally { setBusy(''); } };
  const rows = [
    { k: 'lock', ok: st.profilePublic === false, title: 'Locked profile', now: st.profilePublic === false ? 'Only friends can see your posts and info.' : 'Your profile is public.', fixLabel: 'Lock profile', run: () => lockProfile(true), undo: 'Unlock', undoRun: () => lockProfile(false) },
    { k: 'aud', ok: st.postAudience !== 'public', title: 'Default post audience', now: { public: 'New posts are public.', friends: 'New posts are for friends only.', me: 'New posts are only visible to you.' }[st.postAudience] || '', fixLabel: 'Set to Friends', run: () => updateSettings({ postAudience: 'friends' }) },
  ];
  if (det) {
    const setD = async (patch) => { const next = { ...det, ...patch }; await saveDetails(user.id, { work: '', education: '', current_city: '', hometown: '', relationship: '', website: '', ...next }); setDet(next); };
    const fvv = det.field_vis || {};
    rows.push(
      { k: 'about', ok: (det.details_visibility || 'public') !== 'public', title: 'Who can open your About section', now: { public: 'Anyone can see the details you share.', friends: 'Only friends can open your About section.', me: 'Only you can open your About section.' }[det.details_visibility || 'public'], fixLabel: 'Friends only', run: () => setD({ details_visibility: 'friends' }), undo: 'Make public', undoRun: () => setD({ details_visibility: 'public' }) },
      { k: 'frl', ok: (det.friends_visibility || 'public') !== 'public', title: 'Who can see your friends list', now: { public: 'Anyone can see your friends list.', friends: 'Only friends can see your friends list.', me: 'Only you can see your friends list.' }[det.friends_visibility || 'public'], fixLabel: 'Friends only', run: () => setD({ friends_visibility: 'friends' }), undo: 'Make public', undoRun: () => setD({ friends_visibility: 'public' }) },
      { k: 'byr', ok: (fvv.birth_year || 'me') === 'me', title: 'Birth year', now: (fvv.birth_year || 'me') === 'me' ? 'Only you can see the year you were born.' : 'Your birth year is visible to ' + (fvv.birth_year === 'friends' ? 'friends.' : 'everyone.'), fixLabel: 'Only me', run: () => setD({ field_vis: { ...fvv, birth_year: 'me' } }) },
    );
  }
  const showMfa = cloud && mfa !== undefined;
  const total = rows.length + (showMfa ? 1 : 0);
  const score = rows.filter((r) => r.ok).length + (showMfa && mfa ? 1 : 0);
  return (
    <div className="stack">
      <Head title="Privacy Checkup" />
      <section className="card pad">
        <b>Privacy Checkup</b>
        <p className="muted"><b>{score} of {total} protected</b>{score === total ? ' — great job!' : ' — fix the items below.'}</p>
        <div className="pc-bar"><i style={{ width: (total ? (score / total) * 100 : 0) + '%' }} /></div>
        {!cloud && <LocalNote what="Privacy settings" phase="4" />}
      </section>
      {rows.map((r) => (
        <section className="card pad pc-row" key={r.k}>
          <span className={'pc-dot ' + (r.ok ? 'ok' : 'warn')} aria-hidden="true">{r.ok ? '✓' : '!'}</span>
          <div className="grow"><b>{r.title}</b><p className="muted">{r.now}</p></div>
          {r.ok ? (r.undo ? <button className="btn ghost sm" disabled={busy === r.k} onClick={() => fix(r.k, r.undoRun)}>{r.undo}</button> : <span className="chip">Protected</span>)
            : <button className="btn primary sm" disabled={busy === r.k} onClick={() => fix(r.k, r.run)}>{r.fixLabel}</button>}
        </section>
      ))}
      <Simulator st={st} det={det} />
      {showMfa && (
        <section className="card pad pc-row">
          <span className={'pc-dot ' + (mfa ? 'ok' : 'warn')} aria-hidden="true">{mfa ? '✓' : mfa === null ? '…' : '!'}</span>
          <div className="grow"><b>Two-factor authentication</b><p className="muted">{mfa === null ? 'Checking…' : mfa ? '2FA is on for your account.' : '2FA is off. Turn it on with one tap for stronger protection.'}</p></div>
          {mfa === false && <a className="btn primary sm" href="#/security">Set up 2FA</a>}
        </section>
      )}
    </div>
  );
}

/** Read-only preview: what a stranger or a friend can do with your account, worked out from your current settings. */
export function Simulator({ st, det }) {
  const [who, setWho] = useState('stranger');
  const stranger = who === 'stranger';
  const vis = (v) => (v === 'public' || v == null ? true : v === 'friends' ? !stranger : false);
  const everyone = (v) => (v == null || v === 'everyone' ? true : !stranger);
  const d = det || {};
  const fv = d.field_vis || {};
  const rows = [
    ['See your posts', stranger ? (st.profilePublic === false ? 'Only a limited view (profile is locked)' : 'Posts you made public') : 'Public and friends-only posts'],
    ['Open your About section', vis(d.details_visibility || 'public') ? 'Yes' : 'No'],
    ['See your friends list', vis(d.friends_visibility || 'public') ? 'Yes' : 'No'],
    ['See your birth year', vis(fv.birth_year || 'me') ? 'Yes' : 'No'],
    ['Message you', everyone(st.whoCanMessage) ? 'Yes' : 'No'],
    ['Send you a friend request', stranger ? (everyone(st.whoCanRequest) ? 'Yes' : 'No') : 'Already friends'],
    ['Comment on your posts', everyone(st.whoCanComment) ? 'Yes' : 'No'],
  ];
  return (
    <section className="card pad stack"><b>See your profile as someone else</b>
      <div className="chips">{[['stranger', 'A stranger'], ['friend', 'A friend']].map(([k, l]) => <button key={k} className={'chip' + (who === k ? ' on' : '')} onClick={() => setWho(k)}>{l}</button>)}</div>
      {rows.map(([a, b]) => <div key={a} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '4px 0' }}><span>{a}</span><b style={{ textAlign: 'right' }}>{b}</b></div>)}
      <small className="muted">This is worked out from your current settings. Change them above or in Settings.</small></section>
  );
}
