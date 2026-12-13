import { useEffect, useState } from 'react';
import { useStore, me } from './store.js';
import { toast } from './ui.jsx';
import { Related } from './hub.jsx';

const Head = ({ title }) => <div className="page-head"><button className="icon-btn" aria-label="Back" onClick={() => window.history.back()}>←</button><h1>{title}</h1><div /></div>;
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } };
const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

/** Study timer (focus / break). Sessions are kept on this device only. The timer uses a clock time, so it stays correct if the app is in the background. */
export function StudyTimer() {
  const s = useStore(); const user = me(s);
  const key = 'fz_study_' + (user?.id || 'x');
  const [mins, setMins] = useState(25);
  const [run, setRun] = useState(() => read(key + '_run', null));
  const [hist, setHist] = useState(() => read(key, []));
  const [, tick] = useState(0);
  useEffect(() => { if (!run) return undefined; const t = setInterval(() => tick((x) => x + 1), 500); return () => clearInterval(t); }, [run]);
  const left = run ? Math.max(0, Math.round((run.end - Date.now()) / 1000)) : 0;
  useEffect(() => {
    if (run && left === 0) {
      const h = [{ at: Date.now(), mins: run.mins, label: run.label }, ...hist].slice(0, 60);
      setHist(h); write(key, h); setRun(null); write(key + '_run', null);
      toast('Session finished: ' + run.mins + ' minutes. Nice work!');
      try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) { /* ignore */ }
    }
  }, [left, run]); // eslint-disable-line
  const start = (m, label) => { const r = { end: Date.now() + m * 60000, mins: m, label }; setRun(r); write(key + '_run', r); };
  const stop = () => { setRun(null); write(key + '_run', null); };
  const week = hist.filter((x) => x.label === 'Focus' && Date.now() - x.at < 7 * 86400000).reduce((a, x) => a + x.mins, 0);
  const today = hist.filter((x) => x.label === 'Focus' && new Date(x.at).toDateString() === new Date().toDateString()).reduce((a, x) => a + x.mins, 0);
  return (
    <div className="stack"><Head title="Study timer" /><Related ids={['assistant','school','meetings']} />
      <section className="card pad stack" style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 56, fontWeight: 800, letterSpacing: 2 }} aria-live="off">{mmss(run ? left : mins * 60)}</div>
        {run ? <><small className="muted">{run.label} · {run.mins} min</small><button className="btn" onClick={stop}>Stop</button></> : <>
          <div className="chips" style={{ justifyContent: 'center' }}>{[15, 25, 45, 60].map((m) => <button key={m} className={'chip' + (mins === m ? ' on' : '')} onClick={() => setMins(m)}>{m} min</button>)}</div>
          <div className="row gap" style={{ justifyContent: 'center' }}><button className="btn primary" onClick={() => start(mins, 'Focus')}>Start focus</button><button className="btn" onClick={() => start(5, 'Break')}>5 min break</button></div></>}
      </section>
      <section className="card pad"><b>Your study time</b><p className="muted">Today: {today} min · Last 7 days: {week} min</p></section>
      {hist.length > 0 && <section className="card pad"><div className="row gap"><b className="grow">History</b><button className="btn ghost sm" onClick={() => { if (confirm('Clear study history on this device?')) { setHist([]); write(key, []); } }}>Clear</button></div>
        {hist.slice(0, 15).map((x, i) => <div key={i} className="person"><span>{x.label} · {x.mins} min</span><small className="muted">{new Date(x.at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</small></div>)}</section>}
      <small className="muted pad">The history is saved on this phone only.</small>
    </div>
  );
}
