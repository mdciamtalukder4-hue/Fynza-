import { useEffect, useState } from 'react';
import { IoLockClosed, IoShieldCheckmark, IoDownload, IoTrash, IoBan, IoEye, IoGlobe, IoDocumentText, IoSettings, IoChevronForward } from 'react-icons/io5';
import { useStore, me, mySettings, updateSettings, lockProfile } from './store.js';
import { mfaFactors } from './supabase.js';
import { loadDetails, saveDetails } from './profileApi.js';
import { toast, go, Toggle, Sheet } from './ui.jsx';
import { Head } from './more.jsx';
import { Simulator } from './specials.jsx';
import { downloadMyInfo } from './settingsx.jsx';

const Sel = ({ label, hint, value, onChange, options }) => (
  <label className="toggle-row"><span><b>{label}</b>{hint && <small className="muted" style={{ display: 'block' }}>{hint}</small>}</span>
    <select className="input sel" value={value} onChange={(e) => onChange(e.target.value)}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
);
const aud = { public: 'Public (anyone)', friends: 'Friends only', me: 'Only me' };

function useDetails(user) {
  const cloud = !!user?.cloud;
  const [det, setDet] = useState(cloud ? null : undefined);
  useEffect(() => { if (cloud) loadDetails(user.id).then((d) => setDet(d || {})).catch(() => setDet(undefined)); }, [cloud]); // eslint-disable-line
  const setD = async (patch) => {
    const next = { ...det, ...patch };
    try { await saveDetails(user.id, { work: '', education: '', current_city: '', hometown: '', relationship: '', website: '', ...next }); setDet(next); } catch (e) { toast('Could not save. Check your connection and try again.'); }
  };
  return [det, setD];
}

const STEPS = [
  ['See', 'Who can see your information?', 'Choose who can see your profile, posts and personal details. You can change this any time.'],
  ['Find', 'How people can find and contact you', 'Decide who can send you messages and friend requests, and what others can tell about your activity.'],
  ['Interact', 'Who can interact with your content?', 'Control who can comment, and which people or words you do not want to see.'],
  ['Data', 'How your personal information is used', 'What FYNZA uses to run your feed and your account, and how you can get your data.'],
  ['Protect', 'How your account is protected', 'Privacy decides what people see. Security keeps other people out. Check both.'],
];

export function PrivacyCheck() {
  const s = useStore(); const user = me(s); const st = mySettings(s); const cloud = !!user?.cloud;
  const [step, setStep] = useState(0);
  const [started, setStarted] = useState(false);
  const [det, setD] = useDetails(user);
  const [mfa, setMfa] = useState(cloud ? null : undefined);
  useEffect(() => { if (!cloud) return undefined; let on = true; mfaFactors().then((f) => on && setMfa(f.some((x) => x.status === 'verified'))).catch(() => on && setMfa(undefined)); return () => { on = false; }; }, [cloud]);
  if (!user) return null;
  const fv = (det && det.field_vis) || {};
  const done = step >= STEPS.length;
  const blocked = s.blocks.filter(([a]) => a === user.id).length;
  const summary = [
    ['Profile', st.profilePublic === false ? 'Locked: only friends see your posts and info' : 'Public'],
    ['New posts', aud[st.postAudience] || 'Public (anyone)'],
    ...(det ? [['About section', aud[det.details_visibility || 'public']], ['Friends list', aud[det.friends_visibility || 'public']], ['Birth year', aud[fv.birth_year || 'me']]] : []),
    ['Messages from', st.whoCanMessage === 'friends' ? 'Friends only' : 'Everyone'],
    ...(cloud ? [['Friend requests from', st.whoCanRequest === 'friends_of_friends' ? 'Friends of friends' : 'Everyone'], ['Comments on your posts', st.whoCanComment === 'friends' ? 'Friends only' : 'Everyone who can see them']] : []),
    ['Active status', st.showLastSeen === false ? 'Hidden' : 'Shown to people you chat with'],
    ['Read receipts', st.showReadReceipts === false ? 'Off' : 'On'],
    ['Blocked people', String(blocked)],
    ['Personalised Smart feed', st.personalize === false ? 'Off' : 'On'],
    ...(cloud ? [['Two-step login', mfa === null ? 'Checking…' : mfa === undefined ? 'Could not check' : mfa ? 'On' : 'Off']] : []),
  ];
  return (
    <div className="stack"><Head title="Privacy Check" />
      {!started && <section className="card pad pc-hero"><IoShieldCheckmark size={64} color="#0757F5" /><h3>Your Privacy, Your Control</h3><p className="muted">Review your privacy settings and keep your account safer.</p>
        <div style={{ width: '100%', textAlign: 'left' }}>{STEPS.map((x, i) => <div key={x[0]} className="set-row" style={{ cursor: 'default' }}><span className="set-tx"><b>{x[1]}</b></span></div>)}</div>
        <button className="btn primary" style={{ width: '100%' }} onClick={() => setStarted(true)}>Start Privacy Check</button></section>}
      {started && !done && <section className="card pad">
        <div className="pc-steps" aria-label={'Step ' + (step + 1) + ' of ' + STEPS.length}>{STEPS.map((x, i) => <button key={x[0]} className={'pc-step' + (i === step ? ' on' : i < step ? ' done' : '')} onClick={() => setStep(i)} aria-label={'Go to step ' + (i + 1) + ': ' + x[1]}>{i + 1}</button>)}</div>
        <h2 style={{ margin: '8px 0 4px' }}>{STEPS[step][1]}</h2>
        <p className="muted">{STEPS[step][2]}</p>
      </section>}

      {started && step === 0 && <section className="card pad stack">
        <Toggle on={st.profilePublic !== false} label="Public profile" hint="Off = only friends can see your posts and info." onChange={async (v) => { const e = await lockProfile(!v); if (e) toast(e); }} />
        <Sel label="Who sees your new posts" hint="You can still change it for each post." value={st.postAudience || 'public'} onChange={(v) => updateSettings({ postAudience: v })} options={[['public', 'Public'], ['friends', 'Friends'], ['me', 'Only me']]} />
        {det && <>
          <Sel label="Who can open your About section" value={det.details_visibility || 'public'} onChange={(v) => setD({ details_visibility: v })} options={[['public', 'Anyone'], ['friends', 'Friends'], ['me', 'Only me']]} />
          <Sel label="Who can see your friends list" value={det.friends_visibility || 'public'} onChange={(v) => setD({ friends_visibility: v })} options={[['public', 'Anyone'], ['friends', 'Friends'], ['me', 'Only me']]} />
          <Sel label="Who can see your birth year" hint="Day and month can still show on birthdays." value={fv.birth_year || 'me'} onChange={(v) => setD({ field_vis: { ...fv, birth_year: v } })} options={[['public', 'Anyone'], ['friends', 'Friends'], ['me', 'Only me']]} />
        </>}
        {cloud && det === null && <small className="muted">Loading your details settings…</small>}
      </section>}

      {started && step === 1 && <section className="card pad stack">
        <Sel label="Who can message you" value={st.whoCanMessage || 'everyone'} onChange={(v) => updateSettings({ whoCanMessage: v })} options={[['everyone', 'Everyone'], ['friends', 'Friends only']]} />
        {cloud && <Sel label="Who can send you friend requests" value={st.whoCanRequest || 'everyone'} onChange={(v) => updateSettings({ whoCanRequest: v })} options={[['everyone', 'Everyone'], ['friends_of_friends', 'Friends of friends']]} />}
        <Toggle on={st.showLastSeen !== false} label="Active status" hint="If off, you will not see others' status and they will not see yours." onChange={(v) => updateSettings({ showLastSeen: v })} />
        <Toggle on={st.showReadReceipts !== false} label="Read receipts" hint="If off, people will not see 'Seen' when you read their message." onChange={(v) => updateSettings({ showReadReceipts: v })} />
        <button className="set-row" onClick={() => go('#/visitors')}><span className="set-tx"><b>Profile visitors</b><small>See and control who can tell you viewed their profile</small></span><IoChevronForward color="#8A99B8" /></button>
      </section>}

      {started && step === 2 && <section className="card pad stack">
        {cloud && <Sel label="Who can comment on your posts" value={st.whoCanComment || 'everyone'} onChange={(v) => updateSettings({ whoCanComment: v })} options={[['everyone', 'Everyone who can see them'], ['friends', 'Friends only']]} />}
        <button className="set-row" onClick={() => go('#/settings/privacy')}><span className="set-tx"><b>Blocked people</b><small>{blocked} blocked. Block from a profile’s ⋯ menu.</small></span><IoChevronForward color="#8A99B8" /></button>
        <button className="set-row" onClick={() => go('#/settings/content')}><span className="set-tx"><b>Hidden words and muted people</b><small>{(st.hiddenWords || []).length} words hidden, {(st.mutedUsers || []).length} people muted</small></span><IoChevronForward color="#8A99B8" /></button>
        {cloud && <button className="set-row" onClick={() => go('#/close-friends')}><span className="set-tx"><b>Close friends</b><small>Share stories with a smaller list</small></span><IoChevronForward color="#8A99B8" /></button>}
      </section>}

      {started && step === 3 && <section className="card pad stack">
        <Toggle on={st.personalize !== false} label="Personalised Smart feed" hint="Smart feed uses what you like and who you talk to to order posts. If off, Smart works like Latest." onChange={(v) => updateSettings({ personalize: v })} />
        <p className="muted">FYNZA uses your profile, posts, messages and the people you connect with to run the app. It does not use your contacts, location, SMS, microphone or camera unless you start a feature that needs it (voice message, photo).</p>
        <button className="btn" onClick={() => downloadMyInfo(s, user)}><IoDownload /> Download your information</button>
        <button className="set-row" onClick={() => go('#/privacy')}><span className="set-tx"><b>Privacy Center</b><small>What we collect, why, and your choices</small></span><IoChevronForward color="#8A99B8" /></button>
      </section>}

      {started && step === 4 && <section className="card pad stack">
        {cloud ? <div className="person"><span className={'pc-dot ' + (mfa ? 'ok' : 'warn')} aria-hidden="true">{mfa ? '✓' : mfa === null ? '…' : '!'}</span><div className="grow"><b>Two-step login</b><p className="muted">{mfa === null ? 'Checking…' : mfa === undefined ? 'Could not check right now.' : mfa ? 'On for your account.' : 'Off. It asks for a code from an authenticator app when you log in.'}</p></div>{mfa === false && <button className="btn primary sm" onClick={() => go('#/security')}>Set up</button>}</div> : <p className="muted">Security settings are available for online accounts.</p>}
        {cloud && <button className="set-row" onClick={() => go('#/security')}><span className="set-tx"><b>Devices and login activity</b><small>See where you are logged in and sign out other devices</small></span><IoChevronForward color="#8A99B8" /></button>}
        {cloud && <button className="set-row" onClick={() => go('#/settings/account')}><span className="set-tx"><b>Change password</b><small>Use a long password you do not use anywhere else</small></span><IoChevronForward color="#8A99B8" /></button>}
      </section>}

      {done && <>
        <section className="card pad"><h2 style={{ margin: '0 0 6px' }}>Your privacy summary</h2>
          <p className="muted">These are your current choices. They are a summary of your settings, not a promise that your account is safe from every risk.</p>
          {summary.map(([a, b]) => <div key={a} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '6px 0', borderBottom: '1px solid var(--line,#0001)' }}><span>{a}</span><b style={{ textAlign: 'right' }}>{b}</b></div>)}
        </section>
        <Simulator st={st} det={det || undefined} />
        <button className="btn ghost" onClick={() => setStep(0)}>Review again</button>
      </>}

      {started && !done && <div className="row gap"><button className="btn ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</button><span className="grow" /><button className="btn primary" onClick={() => setStep(step + 1)}>{step === STEPS.length - 1 ? 'See summary' : 'Next'}</button></div>}
    </div>
  );
}

// ---------- Privacy Center ----------
const COLLECT = [
  ['Your profile', 'Name, username, photo, bio and the details you choose to add.', 'To show your profile to the people you allow.', 'Edit in Settings → Accounts Center. Choose who sees it in Privacy Check.'],
  ['Your posts, comments, reactions, stories', 'What you share and react to.', 'To show them to your audience and rank your feed.', 'Delete them any time. Set the audience for each post.'],
  ['Your messages', 'Chats, photos, voice messages and files you send.', 'To deliver them to the people you message.', 'Delete messages. Use disappearing messages in a chat.'],
  ['Your login and devices', 'Email, login times and the device name of your sessions.', 'To keep your account secure and show your login activity.', 'Review and sign out devices in Password & security.'],
  ['Photos and videos you upload', 'Only the file you pick or record.', 'To post, send or edit them.', 'FYNZA does not read your gallery. It only receives files you choose.'],
  ['AI Assistant chats', 'What you type to the assistant (and a picture, only if you choose).', 'To write the reply. Sent to Google Gemini for that request.', 'Saved chats stay on your phone. Delete them in the assistant. Memory is off unless you turn it on.'],
];
export function PrivacyCenter() {
  const s = useStore(); const user = me(s); const st = mySettings(s); const cloud = !!user?.cloud;
  const [sheet, setSheet] = useState('');
  const blocked = s.blocks.filter(([a]) => a === user.id).length;
  const R = (I, title, hint, onClick, color = '#0A3DC4') => <button className="set-row" onClick={onClick}><span className="set-ic" style={{ background: color }}><I size={20} color="#fff" /></span><span className="set-tx"><b>{title}</b><small>{hint}</small></span><IoChevronForward size={18} color="#8A99B8" /></button>;
  return (
    <div className="stack"><Head title="Privacy Center" />
      <section className="card pad"><b>Your privacy, in one place</b><p className="muted">Privacy decides what people can see about you. Account security (passwords, two-step login, devices) is separate: see Settings → Security.</p></section>
      <section className="card set-group"><h4>Who can see what</h4>
        {R(IoShieldCheckmark, 'Privacy Check', 'A guided review in five steps', () => go('#/privacy-checkup'))}
        {R(IoGlobe, 'Profile visibility', st.profilePublic === false ? 'Locked: friends only' : 'Public', () => go('#/settings/privacy'), '#2DB2FF')}
        {R(IoEye, 'Content visibility', 'Default audience of new posts: ' + (aud[st.postAudience] || 'Public'), () => go('#/settings/privacy'), '#2DB2FF')}
        {R(IoBan, 'Blocked accounts', blocked + ' blocked', () => go('#/settings/privacy'), '#D6334A')}
      </section>
      <section className="card set-group"><h4>Your data</h4>
        {R(IoDocumentText, 'What FYNZA collects', 'And why, in plain words', () => setSheet('collect'), '#475569')}
        {R(IoDownload, 'Download your information', 'Profile, posts, stories and friends as a file', () => downloadMyInfo(s, user), '#475569')}
        {cloud && R(IoTrash, 'Delete or deactivate', 'Pause your account or remove it permanently', () => go('#/settings/account'), '#D6334A')}
      </section>
      <section className="card set-group"><h4>Your choices</h4>
        <Toggle on={st.personalize !== false} label="Personalised Smart feed" hint="Use my likes and chats to order my Smart feed." onChange={(v) => updateSettings({ personalize: v })} />
        <Toggle on={!!st.aiMemoryOn} label="AI Assistant memory" hint="Let the assistant remember notes you write. Off by default. Manage the notes inside the assistant." onChange={(v) => updateSettings({ aiMemoryOn: v })} />
        {R(IoSettings, 'Connected services', 'Only Google Gemini (AI Assistant) when you use it', () => setSheet('services'), '#475569')}
      </section>
      <section className="card set-group"><h4>Device permissions</h4>
        <p className="muted">FYNZA does not use your contacts, location, SMS, call log, files, gallery, accessibility services, or other apps’ data. Camera and microphone are used only when you tap a feature that needs them, such as a voice message, and Android asks you first.</p>
      </section>
      <section className="card set-group"><h4>Learn more</h4>
        <details><summary>Who can see my posts?</summary><p className="muted">Only the audience you pick for each post. Your default is shown above.</p></details>
        <details><summary>What happens when I delete a post?</summary><p className="muted">It is removed from FYNZA for everyone. Copies others made outside the app are not under our control.</p></details>
        <details><summary>What is the difference between privacy and security?</summary><p className="muted">Privacy controls what other people can see. Security protects your account from being used by someone else.</p></details>
      </section>
      {sheet === 'collect' && <Sheet title="What FYNZA collects" onClose={() => setSheet('')}>{COLLECT.map(([a, b, c, d]) => <div key={a} className="faq"><b>{a}</b><p className="muted">{b}</p><p className="muted"><b>Why:</b> {c}</p><p className="muted"><b>Your control:</b> {d}</p></div>)}</Sheet>}
      {sheet === 'services' && <Sheet title="Connected services" onClose={() => setSheet('')}><p className="muted">FYNZA runs on Supabase (accounts, database, file storage) and Vercel (the website). When you use the AI Assistant, your message is sent to Google Gemini to write the reply. No ads or tracking services are connected.</p></Sheet>}
    </div>
  );
}
