import { useEffect, useRef, useState } from 'react';
import { Sheet, toast } from './ui.jsx';

// Free music from Openverse (openverse.org): only licenses that allow commercial use and no-derivatives-free use.
// Every pick keeps its creator + license so the story can show the credit the license asks for.
const API = 'https://api.openverse.org/v1/audio/';
const MOODS = ['Chill', 'Happy', 'Upbeat', 'Lo-fi', 'Piano', 'Acoustic', 'Cinematic', 'Dance'];
export const licLabel = (l, v) => (l ? ('CC ' + String(l).toUpperCase() + (v ? ' ' + v : '')).replace('CC CC0', 'CC0').replace('CC PDM', 'Public domain') : '');
export const isHttps = (u) => /^https:\/\/[A-Za-z0-9.-]+\//.test(u || '');

export function MusicPicker({ onPick, onClose }) {
  const [q, setQ] = useState('chill');
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');
  const [play, setPlay] = useState('');
  const aud = useRef();
  const run = async (term) => {
    setRows(null); setErr('');
    try {
      const u = `${API}?q=${encodeURIComponent(term)}&category=music&license=cc0,by,pdm&page_size=20&mature=false`;
      const r = await fetch(u, { headers: { Accept: 'application/json' } });
      if (!r.ok) throw new Error(r.status === 429 ? 'Too many searches. Try again in a minute.' : 'Music search is not available right now.');
      const j = await r.json();
      setRows((j.results || []).filter((x) => isHttps(x.url) && x.title).slice(0, 20));
    } catch (e) { setErr(e.message || 'Could not load music.'); setRows([]); }
  };
  useEffect(() => { run('chill'); return () => { aud.current?.pause(); }; }, []); // eslint-disable-line
  const toggle = (x) => {
    const a = aud.current; if (!a) return;
    if (play === x.id) { a.pause(); setPlay(''); return; }
    a.src = x.url; a.currentTime = 0; a.play().then(() => setPlay(x.id)).catch(() => { setPlay(''); toast('This song cannot be played. Try another.'); });
  };
  const pick = (x) => {
    aud.current?.pause();
    const lic = licLabel(x.license, x.license_version);
    onPick({ url: x.url, title: String(x.title).slice(0, 60), credit: (`${x.creator || 'Unknown artist'} · ${lic} · ${x.foreign_landing_url || ''}`).slice(0, 290) });
    onClose();
  };
  return (
    <Sheet title="Free music" onClose={onClose}>
      <form className="row gap" onSubmit={(e) => { e.preventDefault(); if (q.trim()) run(q.trim()); }}>
        <input className="input grow" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search songs, mood or artist" aria-label="Search music" />
        <button className="btn primary">Search</button>
      </form>
      <div className="row gap mood-row">{MOODS.map((m) => <button key={m} className="btn ghost sm" onClick={() => { setQ(m); run(m); }}>{m}</button>)}</div>
      <audio ref={aud} onEnded={() => setPlay('')} />
      {rows === null && <p className="muted">Loading…</p>}
      {err && <p className="muted">{err}</p>}
      {rows && !rows.length && !err && <p className="muted">No songs found. Try another word.</p>}
      <div className="mus-list">
        {(rows || []).map((x) => (
          <div className="mus-item" key={x.id}>
            <button className="mus-play" aria-label={play === x.id ? 'Pause preview' : 'Play preview'} onClick={() => toggle(x)}>{play === x.id ? '❚❚' : '▶'}</button>
            <div className="grow mus-meta"><b>{x.title}</b><small>{x.creator || 'Unknown artist'} · {licLabel(x.license, x.license_version)}{x.duration ? ' · ' + Math.round(x.duration / 1000) + 's' : ''}</small></div>
            <button className="btn primary sm" onClick={() => pick(x)}>Use</button>
          </div>
        ))}
      </div>
      <small className="muted">Songs come from Openverse. Each keeps its artist credit, which is shown on your story as the license asks.</small>
    </Sheet>
  );
}
