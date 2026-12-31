import { useEffect, useState } from 'react';
import { useStore, me } from './store.js';
import { toast } from './ui.jsx';
import { Related } from './hub.jsx';
import { isOnline, rest } from './supabase.js';

const Head = ({ title }) => <div className="page-head"><button className="icon-btn" aria-label="Back" onClick={() => window.history.back()}>←</button><h1>{title}</h1><div /></div>;
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } };
const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

/** Study timer (focus / break). Sessions are kept on this device and, when you are signed in online, also in your account (table study_sessions, own rows only). The timer uses a clock time, so it stays correct if the app is in the background. */
export function StudyTimer() {
  const s = useStore(); const user = me(s);
  const key = 'fz_study_' + (user?.id || 'x');
  const [mins, setMins] = useState(25);
  const [run, setRun] = useState(() => read(key + '_run', null));
  const [hist, setHist] = useState(() => read(key, []));
  const [, tick] = useState(0);
  const cloud = isOnline() && !!user?.cloud; const [synced, setSynced] = useState(false);
  const toRow = (x) => ({ finished_at: new Date(x.at).toISOString(), mins: x.mins, label: x.label });
  const upload = (rows) => rest('study_sessions?on_conflict=user_id,finished_at', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: rows.map(toRow) });
  // Once per visit: pull the account history, push sessions that only exist on this phone, show the merged list.
  useEffect(() => {
    if (!cloud) return undefined; let dead = false;
    (async () => {
      try {
        const rows = (await rest('study_sessions?select=finished_at,mins,label&order=finished_at.desc&limit=60')) || [];
        const online = rows.map((r) => ({ at: Date.parse(r.finished_at), mins: r.mins, label: r.label }));
        const seen = new Set(online.map((x) => x.at)); const only = read(key, []).filter((x) => !seen.has(x.at)).slice(0, 60);
        if (only.length) await upload(only);
        const merged = [...online, ...only].sort((a, b) => b.at - a.at).slice(0, 60);
        if (!dead) { setHist(merged); write(key, merged); setSynced(true); }
      } catch (e) { /* offline or not set up: the history simply stays on this phone */ }
    })();
    return () => { dead = true; };
  }, [cloud, key]); // eslint-disable-line
  useEffect(() => { if (!run) return undefined; const t = setInterval(() => tick((x) => x + 1), 500); return () => clearInterval(t); }, [run]);
  const left = run ? Math.max(0, Math.round((run.end - Date.now()) / 1000)) : 0;
  useEffect(() => {
    if (run && left === 0) {
      const h = [{ at: Date.now(), mins: run.mins, label: run.label }, ...hist].slice(0, 60);
      setHist(h); write(key, h); setRun(null); write(key + '_run', null);
      if (cloud) upload([h[0]]).then(() => setSynced(true)).catch(() => { /* kept on the phone; it is sent next time */ });
      toast('Session finished: ' + run.mins + ' minutes. Nice work!');
      try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) { /* ignore */ }
    }
  }, [left, run]); // eslint-disable-line
  const start = (m, label) => { const r = { end: Date.now() + m * 60000, mins: m, label }; setRun(r); write(key + '_run', r); };
  const stop = () => { setRun(null); write(key + '_run', null); };
  const week = hist.filter((x) => x.label === 'Focus' && Date.now() - x.at < 7 * 86400000).reduce((a, x) => a + x.mins, 0);
  const today = hist.filter((x) => x.label === 'Focus' && new Date(x.at).toDateString() === new Date().toDateString()).reduce((a, x) => a + x.mins, 0);
  return (
    <div className="stack"><Head title="Study timer" /><Related ids={['rooms','assistant','school']} />
      <section className="card pad stack" style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 56, fontWeight: 800, letterSpacing: 2 }} aria-live="off">{mmss(run ? left : mins * 60)}</div>
        {run ? <><small className="muted">{run.label} · {run.mins} min</small><button className="btn" onClick={stop}>Stop</button></> : <>
          <div className="chips" style={{ justifyContent: 'center' }}>{[15, 25, 45, 60].map((m) => <button key={m} className={'chip' + (mins === m ? ' on' : '')} onClick={() => setMins(m)}>{m} min</button>)}</div>
          <div className="row gap" style={{ justifyContent: 'center' }}><button className="btn primary" onClick={() => start(mins, 'Focus')}>Start focus</button><button className="btn" onClick={() => start(5, 'Break')}>5 min break</button></div></>}
      </section>
      <section className="card pad"><b>Your study time</b><p className="muted">Today: {today} min · Last 7 days: {week} min</p></section>
      {hist.length > 0 && <section className="card pad"><div className="row gap"><b className="grow">History</b><button className="btn ghost sm" onClick={() => { if (confirm(cloud ? 'Clear study history on this phone and in your account?' : 'Clear study history on this device?')) { setHist([]); write(key, []); if (cloud && user?.id) rest('study_sessions?user_id=eq.' + user.id, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }).catch(() => toast('Could not clear the account copy. Try again when online.')); } }}>Clear</button></div>
        {hist.slice(0, 15).map((x, i) => <div key={i} className="person"><span>{x.label} · {x.mins} min</span><small className="muted">{new Date(x.at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</small></div>)}</section>}
      <small className="muted pad">{cloud ? (synced ? 'Saved on this phone and in your account.' : 'Saved on this phone. It is sent to your account when you are online.') : 'The history is saved on this phone only.'}</small>
    </div>
  );
}
