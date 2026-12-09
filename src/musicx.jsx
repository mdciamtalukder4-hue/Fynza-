import { useEffect, useRef, useState } from 'react';
import { Sheet, toast } from './ui.jsx';

// Free music from Openverse (openverse.org): only licenses that allow commercial use and no-derivatives-free use.
// Every pick keeps its creator + license so the story can show the credit the license asks for.
const API = 'https://api.openverse.org/v1/audio/';
const MOODS = ['Chill', 'Happy', 'Upbeat', 'Lo-fi', 'Piano', 'Acoustic', 'Cinematic', 'Dance'];
export const licLabel = (l, v) => (l ? ('CC ' + String(l).toUpperCase() + (v ? ' ' + v : '')).replace('CC CC0', 'CC0').replace('CC PDM', 'Public domain') : '');
export const isHttps = (u) => /^https:\/\/[A-Za-z0-9.-]+\//.test(u || '');

// Trending: real chart songs (30-second previews) through Apple's public iTunes API. No key needed.
const CH = { us: 'Global / US', gb: 'UK', in: 'India', ca: 'Canada', au: 'Australia' };
async function chart(cc) {
  const r = await fetch(`https://rss.applemarketingtools.com/api/v2/${cc}/music/most-played/50/songs.json`);
  if (!r.ok) throw new Error('Charts are not available right now.');
  const ids = ((await r.json()).feed?.results || []).map((x) => x.id).join(',');
  const l = await fetch(`https://itunes.apple.com/lookup?id=${ids}&entity=song&country=${cc}`);
  if (!l.ok) throw new Error('Charts are not available right now.');
  return mapIt((await l.json()).results);
}
const GENRES = [['Bangla hits', 'bangla song', 'in'], ['Hindi hits', 'hindi hits arijit', 'in'], ['English pop', 'top pop hits', 'us'], ['Hip hop', 'hip hop hits', 'us'], ['Phonk', 'phonk', 'us'], ['Lo-fi', 'lofi chill', 'us'], ['Nasheed', 'nasheed', 'us'], ['Arabic', 'arabic pop', 'us'], ['K-pop', 'kpop', 'us'], ['Romantic', 'romantic songs', 'in']];
async function itSearch(term, cc = 'us') {
  const r = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=40&country=${cc}`);
  if (!r.ok) throw new Error('Music search is not available right now.');
  return mapIt((await r.json()).results);
}
const mapIt = (a) => (a || []).filter((x) => x.previewUrl && isHttps(x.previewUrl)).map((x) => ({ id: 'it' + x.trackId, url: x.previewUrl, title: x.trackName, creator: x.artistName, art: x.artworkUrl60, apple: true, duration: 30000 }));

export function MusicPicker({ onPick, onClose }) {
  const [tab, setTab] = useState('top');
  const [cc, setCc] = useState('us');
  const [q, setQ] = useState('');
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');
  const [play, setPlay] = useState('');
  const aud = useRef();
  const run = async (term) => {
    setRows(null); setErr('');
    try {
      if (tab === 'top') {
        if (term) { const g = GENRES.find((x) => x[0] === term); setRows(await (g ? itSearch(g[1], g[2]) : itSearch(term, cc))); return; }
        try { setRows(await chart(cc)); } catch (e) { setRows(await itSearch('top hits', cc)); }
        return;
      }
      term = term || 'chill';
      const u = `${API}?q=${encodeURIComponent(term)}&category=music&license=cc0,by,pdm&page_size=20&mature=false`;
      const r = await fetch(u, { headers: { Accept: 'application/json' } });
      if (!r.ok) throw new Error(r.status === 429 ? 'Too many searches. Try again in a minute.' : 'Music search is not available right now.');
      const j = await r.json();
      setRows((j.results || []).filter((x) => isHttps(x.url) && x.title).slice(0, 20));
    } catch (e) { setErr(e.message || 'Could not load music.'); setRows([]); }
  };
  useEffect(() => { aud.current?.pause(); setPlay(''); setQ(''); run(''); }, [tab, cc]); // eslint-disable-line
  useEffect(() => () => { aud.current?.pause(); }, []);
  const toggle = (x) => {
    const a = aud.current; if (!a) return;
    if (play === x.id) { a.pause(); setPlay(''); return; }
    a.src = x.url; a.currentTime = 0; a.play().then(() => setPlay(x.id)).catch(() => { setPlay(''); toast('This song cannot be played. Try another.'); });
  };
  const pick = (x) => {
    aud.current?.pause();
    const lic = x.apple ? '30s preview via Apple Music' : licLabel(x.license, x.license_version);
    onPick({ url: x.url, title: String(x.title).slice(0, 60), credit: (`${x.creator || 'Unknown artist'} · ${lic}${x.foreign_landing_url ? ' · ' + x.foreign_landing_url : ''}`).slice(0, 290) });
    onClose();
  };
  return (
    <Sheet title="Music" onClose={onClose}>
      <div className="row gap"><button className={'btn sm ' + (tab === 'top' ? 'primary' : 'ghost')} onClick={() => setTab('top')}>Trending songs</button><button className={'btn sm ' + (tab === 'free' ? 'primary' : 'ghost')} onClick={() => setTab('free')}>Free library</button></div>
      {tab === 'top' && <div className="row gap mood-row">{GENRES.map(([n]) => <button key={n} className={'btn sm ' + (q === n ? 'primary' : 'ghost')} onClick={() => { setQ(n); run(n); }}>{n}</button>)}</div>}
      {tab === 'top' && <div className="row gap mood-row">{Object.keys(CH).map((k) => <button key={k} className={'btn sm ' + (cc === k && !q ? 'primary' : 'ghost')} onClick={() => setCc(k)}>{CH[k]}</button>)}</div>}
      <form className="row gap" onSubmit={(e) => { e.preventDefault(); if (q.trim()) run(q.trim()); }}>
        <input className="input grow" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search songs, mood or artist" aria-label="Search music" />
        <button className="btn primary">Search</button>
      </form>
      {tab === 'free' && <div className="row gap mood-row">{MOODS.map((m) => <button key={m} className="btn ghost sm" onClick={() => { setQ(m); run(m); }}>{m}</button>)}</div>}
      <audio ref={aud} onEnded={() => setPlay('')} />
      {rows === null && <p className="muted">Loading…</p>}
      {err && <p className="muted">{err}</p>}
      {rows && !rows.length && !err && <p className="muted">No songs found. Try another word.</p>}
      <div className="mus-list">
        {(rows || []).map((x) => (
          <div className="mus-item" key={x.id}>
            <button className="mus-play" aria-label={play === x.id ? 'Pause preview' : 'Play preview'} onClick={() => toggle(x)}>{play === x.id ? '❚❚' : '▶'}</button>
            {x.art && <img src={x.art} alt="" width="40" height="40" style={{ borderRadius: 8 }} />}
            <div className="grow mus-meta"><b>{x.title}</b><small>{x.creator || 'Unknown artist'} · {x.apple ? '30s preview' : licLabel(x.license, x.license_version)}{x.duration ? ' · ' + Math.round(x.duration / 1000) + 's' : ''}</small></div>
            <button className="btn primary sm" onClick={() => pick(x)}>Use</button>
          </div>
        ))}
      </div>
      <small className="muted">{tab === 'top' ? 'Trending songs are 30-second previews provided by Apple. The artist name is shown on your story.' : 'Free library songs come from Openverse. Each keeps its artist credit, which is shown on your story as the license asks.'}</small>
    </Sheet>
  );
}
