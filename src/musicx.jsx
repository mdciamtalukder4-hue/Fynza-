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
// "For you": a mix built from songs you picked before, plus Bangla / Hindi / English favourites. Taste is kept on this phone only.
const HK = 'fz_music_hist';
const hist = () => { try { return JSON.parse(localStorage.getItem(HK) || '[]'); } catch (e) { return []; } };
const remember = (artist) => { try { localStorage.setItem(HK, JSON.stringify([artist, ...hist().filter((a) => a !== artist)].slice(0, 6))); } catch (e) { /* ignore */ } };
async function forYou() {
  const terms = [...hist().slice(0, 3).map((a) => [a, 'us']), ['bangla song', 'in'], ['hindi hits arijit', 'in'], ['top pop hits', 'us']].slice(0, 5);
  const lists = (await Promise.all(terms.map(([t, c]) => itSearch(t, c).catch(() => [])))).filter((l) => l.length);
  const seen = new Set(); const out = [];
  for (let i = 0; i < 12; i++) for (const l of lists) { const x = l[i]; if (x && !seen.has(x.id)) { seen.add(x.id); out.push(x); } }
  if (!out.length) throw new Error('Could not load songs. Check your internet and try again.');
  return out;
}
const GENRES = [['Bangla hits', 'bangla song', 'in'], ['Hindi hits', 'hindi hits arijit', 'in'], ['English pop', 'top pop hits', 'us'], ['Hip hop', 'hip hop hits', 'us'], ['Phonk', 'phonk', 'us'], ['Lo-fi', 'lofi chill', 'us'], ['Nasheed', 'nasheed', 'us'], ['Arabic', 'arabic pop', 'us'], ['K-pop', 'kpop', 'us'], ['Romantic', 'romantic songs', 'in'], ['Bangla band', 'bangla band song', 'in'], ['Arijit Singh', 'arijit singh', 'in'], ['Sad songs', 'sad songs', 'in'], ['Punjabi', 'punjabi songs', 'in'], ['Tamil', 'tamil hits', 'in'], ['Taylor Swift', 'taylor swift', 'us'], ['The Weeknd', 'the weeknd', 'us'], ['Bruno Mars', 'bruno mars', 'us'], ['Rock', 'rock classics', 'us'], ['EDM', 'edm party', 'us'], ['R&B', 'rnb hits', 'us'], ['Workout', 'workout music', 'us'], ['Party', 'party hits', 'us'], ['Latin', 'latin hits', 'us'], ['Afrobeats', 'afrobeats', 'us'], ['Classical', 'classical piano', 'us'], ['Turkish', 'turkish pop', 'tr'], ['Indonesian', 'indonesia pop', 'id']];
async function itSearch(term, cc = 'us') {
  const r = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=40&country=${cc}`);
  if (!r.ok) throw new Error('Music search is not available right now.');
  return mapIt((await r.json()).results);
}
const mapIt = (a) => (a || []).filter((x) => x.previewUrl && isHttps(x.previewUrl)).map((x) => ({ id: 'it' + x.trackId, url: x.previewUrl, title: x.trackName, creator: x.artistName, art: String(x.artworkUrl100 || x.artworkUrl60 || '').replace('http://','https://'), apple: true, duration: 30000 }));

export function MusicPicker({ onPick, onClose }) {
  const [tab, setTab] = useState('you');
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
      if (term) { const g = GENRES.find((x) => x[0] === term); setRows(await (g ? itSearch(g[1], g[2]) : itSearch(term, 'us'))); return; }
      setRows(await forYou());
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
    aud.current?.pause(); if (x.creator) remember(x.creator);
    const lic = x.apple ? '30s preview via Apple Music' : licLabel(x.license, x.license_version);
    onPick({ art: x.art || '', url: x.url, title: String(x.title).slice(0, 60), credit: (`${x.creator || 'Unknown artist'} · ${lic}${x.foreign_landing_url ? ' · ' + x.foreign_landing_url : ''}`).slice(0, 290) });
    onClose();
  };
  return (
    <Sheet title="Music" onClose={onClose}>
      <div className="row gap"><button className={'btn sm ' + (tab === 'you' ? 'primary' : 'ghost')} onClick={() => { setTab('you'); setQ(''); }}>For you</button><button className={'btn sm ' + (tab === 'top' ? 'primary' : 'ghost')} onClick={() => { setTab('top'); setQ(''); }}>Trending</button></div>
      <div className="row gap mood-row">{GENRES.map(([n]) => <button key={n} className={'btn sm ' + (q === n ? 'primary' : 'ghost')} onClick={() => { setQ(n); run(n); }}>{n}</button>)}</div>
      {tab === 'top' && <div className="row gap mood-row">{Object.keys(CH).map((k) => <button key={k} className={'btn sm ' + (cc === k && !q ? 'primary' : 'ghost')} onClick={() => setCc(k)}>{CH[k]}</button>)}</div>}
      <form className="row gap" onSubmit={(e) => { e.preventDefault(); if (q.trim()) run(q.trim()); }}>
        <input className="input grow" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search songs, mood or artist" aria-label="Search music" />
        <button className="btn primary">Search</button>
      </form>
      <audio ref={aud} onEnded={() => setPlay('')} />
      {rows === null && <p className="muted">Loading…</p>}
      {err && <p className="muted">{err}</p>}
      {rows && !rows.length && !err && <p className="muted">No songs found. Try another word.</p>}
      <div className="mus-list">
        {(rows || []).map((x) => (
          <div className="mus-item" key={x.id}>
            <button className="mus-play" aria-label={play === x.id ? 'Pause preview' : 'Play preview'} onClick={() => toggle(x)}>{play === x.id ? '❚❚' : '▶'}</button>
            <span className="mus-art">{x.art ? <img src={x.art} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.style.display = 'none'; }} /> : <i>♪</i>}</span>
            <div className="grow mus-meta"><b>{x.title}</b><small>{x.creator || 'Unknown artist'} · {x.apple ? '30s preview' : licLabel(x.license, x.license_version)}{x.duration ? ' · ' + Math.round(x.duration / 1000) + 's' : ''}</small></div>
            <button className="btn primary sm" onClick={() => pick(x)}>Use</button>
          </div>
        ))}
      </div>
      <small className="muted">Songs are 30-second previews provided by Apple. The artist name is shown on your story.</small>
    </Sheet>
  );
}
