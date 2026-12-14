import { useEffect, useMemo, useState } from 'react';
import { useStore, mySettings, updateSettings } from './store.js';
import { Empty, go, toast } from './ui.jsx';

// =====================================================================
// World Tour & Global Explorer.
// Every fact comes live from a free public source and its name is shown on the page:
//   Wikipedia (text, photos, search) · REST Countries (country facts) · Open-Meteo (forecast, past weather, place search)
//   Nager.Date (public holidays) · Frankfurter (currency rates) · OpenStreetMap (map).
// Nothing is invented. If a source cannot be reached the page says so.
// =====================================================================
const Head = ({ title, back }) => <div className="page-head"><button className="icon-btn" aria-label="Back" onClick={() => (back ? go(back) : window.history.back())}>←</button><h1>{title}</h1><div /></div>;
const Src = ({ list }) => <small className="muted" style={{ display: 'block', marginTop: 8 }}>Sources: {list}</small>;
const enc = encodeURIComponent;
const cache = new Map();
async function getJson(url) {
  if (cache.has(url)) return cache.get(url);
  const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 15000);
  try { const r = await fetch(url, { signal: ctl.signal }); if (!r.ok) throw new Error('HTTP ' + r.status); const j = await r.json(); cache.set(url, j); return j; }
  catch (e) { throw new Error(e.name === 'AbortError' ? 'The source took too long to answer.' : 'Could not reach the data source. Check your internet and try again.'); }
  finally { clearTimeout(tm); }
}
function useData(url) {
  const [st, setSt] = useState({ data: null, err: '', loading: !!url });
  useEffect(() => { if (!url) { setSt({ data: null, err: '', loading: false }); return undefined; } let live = true; setSt({ data: null, err: '', loading: true }); getJson(url).then((d) => live && setSt({ data: d, err: '', loading: false })).catch((e) => live && setSt({ data: null, err: e.message, loading: false })); return () => { live = false; }; }, [url]);
  return st;
}
const Status = ({ st, empty }) => st.loading ? <small className="muted pad">Loading…</small> : st.err ? <small className="muted pad" role="alert">{st.err}</small> : empty || null;

// ---------- saved data (synced with the account's settings) ----------
const useTravel = () => { const s = useStore(); const t = mySettings(s).travel || {}; return { saved: t.saved || [], trips: t.trips || [], journal: t.journal || [], set: (patch) => updateSettings({ travel: { saved: t.saved || [], trips: t.trips || [], journal: t.journal || [], ...patch } }) }; };
const uid = () => Math.random().toString(36).slice(2, 10);

// ---------- Wikipedia helpers ----------
const wikiSearchUrl = (q, n = 12) => 'https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=' + enc(q) + '&gsrlimit=' + n + '&prop=pageimages|extracts&exintro=1&explaintext=1&exchars=240&piprop=thumbnail&pithumbsize=480&format=json&origin=*';
const wikiList = (d) => Object.values(d?.query?.pages || {}).sort((a, b) => a.index - b.index);
const wikiLink = (title) => 'https://en.wikipedia.org/wiki/' + enc(String(title).replace(/ /g, '_'));
const wikiSummaryUrl = (title) => 'https://en.wikipedia.org/api/rest_v1/page/summary/' + enc(String(title).replace(/ /g, '_'));
const geoUrl = (name) => 'https://geocoding-api.open-meteo.com/v1/search?count=5&name=' + enc(name);
const WCODE = (c) => c === 0 ? 'Clear' : c <= 3 ? 'Cloudy' : c <= 48 ? 'Fog' : c <= 57 ? 'Drizzle' : c <= 67 ? 'Rain' : c <= 77 ? 'Snow' : c <= 82 ? 'Showers' : c <= 86 ? 'Snow showers' : 'Thunderstorm';
const mapSrc = (lat, lon, span = 0.6) => `https://www.openstreetmap.org/export/embed.html?bbox=${lon - span},${lat - span / 1.6},${lon + span},${lat + span / 1.6}&layer=mapnik&marker=${lat},${lon}`;
const Map_ = ({ lat, lon, span }) => lat == null ? null : <div><iframe title="Map" src={mapSrc(lat, lon, span)} style={{ width: '100%', height: 220, border: 0, borderRadius: 12 }} loading="lazy" /><small className="muted"><a href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=8/${lat}/${lon}`} target="_blank" rel="noopener noreferrer">Open the full map ↗</a> · Map © OpenStreetMap contributors</small></div>;

function SaveBtn({ item }) {
  const T = useTravel(); const on = T.saved.some((x) => x.key === item.key);
  return <button className={'btn sm ' + (on ? 'ghost' : 'primary')} onClick={() => { T.set({ saved: on ? T.saved.filter((x) => x.key !== item.key) : [...T.saved, item] }); toast(on ? 'Removed from saved' : 'Saved'); }}>{on ? '★ Saved' : '☆ Save'}</button>;
}

// ---------- Weather block (forecast, real) ----------
function Weather({ lat, lon }) {
  const st = useData(lat == null ? '' : `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=weathercode,temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto&forecast_days=7`);
  if (lat == null) return null;
  const d = st.data?.daily;
  return <section className="card pad"><h4 className="hub-h">7-day forecast</h4><Status st={st} />{d && d.time.map((t, i) => <div key={t} className="row gap" style={{ justifyContent: 'space-between', padding: '4px 0' }}><span>{new Date(t).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}</span><span>{WCODE(d.weathercode[i])}</span><span>{Math.round(d.temperature_2m_min[i])}° / {Math.round(d.temperature_2m_max[i])}°C</span><small className="muted">{d.precipitation_sum[i]} mm</small></div>)}<Src list="Open-Meteo.com" /></section>;
}

// ---------- Country page ----------
function Country({ code }) {
  const st = useData(`https://restcountries.com/v3.1/alpha/${enc(code)}?fields=name,cca2,flags,capital,region,subregion,population,area,latlng,currencies`);
  const c = Array.isArray(st.data) ? st.data[0] : st.data;
  const name = c?.name?.common;
  const wiki = useData(name ? wikiSummaryUrl(name) : '');
  const yr = new Date().getFullYear();
  const hol = useData(c ? `https://date.nager.at/api/v3/PublicHolidays/${yr}/${enc(c.cca2)}` : '');
  const [lat, lon] = c?.latlng || [];
  return (
    <div className="stack"><Head title={name || 'Country'} back="#/world/explorer" />
      <Status st={st} />
      {c && <>
        <section className="card pad stack"><div className="row gap"><img src={c.flags?.png} alt="" width="64" style={{ borderRadius: 6 }} /><div className="grow"><h3>{c.name.common}</h3><small className="muted">{c.name.official}</small></div><SaveBtn item={{ key: 'c-' + c.cca2, type: 'Country', title: c.name.common, to: '#/world/country~' + c.cca2 }} /></div>
          <div><b>Capital:</b> {(c.capital || ['—']).join(', ')}</div><div><b>Region:</b> {c.region}{c.subregion ? ' · ' + c.subregion : ''}</div><div><b>Population:</b> {Number(c.population).toLocaleString()}</div><div><b>Area:</b> {Number(c.area).toLocaleString()} km²</div>
          <div><b>Currency:</b> {Object.entries(c.currencies || {}).map(([k, v]) => `${v.name} (${k}${v.symbol ? ' ' + v.symbol : ''})`).join(', ') || '—'}</div>
          <Src list="REST Countries" />
          <div className="row gap"><button className="btn ghost sm" onClick={() => go('#/world/weather~' + enc((c.capital || [c.name.common])[0]))}>Weather planner</button><button className="btn ghost sm" onClick={() => go('#/world/docs~' + enc(c.name.common))}>Documents guide</button></div></section>
        <section className="card pad"><h4 className="hub-h">About</h4><Status st={wiki} />{wiki.data?.extract && <><p>{wiki.data.extract}</p><Src list={<a href={wiki.data.content_urls?.desktop?.page || wikiLink(name)} target="_blank" rel="noopener noreferrer">Wikipedia ↗</a>} /></>}</section>
        <Map_ lat={lat} lon={lon} span={c.area > 1e6 ? 12 : c.area > 1e5 ? 4 : 1.5} />
        <Weather lat={lat} lon={lon} />
        <section className="card pad"><h4 className="hub-h">Public holidays {yr}</h4><Status st={hol} />{Array.isArray(hol.data) && (hol.data.length === 0 ? <small className="muted">No data for this country.</small> : hol.data.map((h) => <div key={h.date + h.name} className="row gap" style={{ justifyContent: 'space-between', padding: '3px 0' }}><span>{h.localName === h.name ? h.name : `${h.localName} (${h.name})`}</span><small className="muted">{new Date(h.date + 'T00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</small></div>))}<Src list="Nager.Date" /></section>
        <div className="row gap" style={{ flexWrap: 'wrap' }}>{[['Landmarks', 'landmarks'], ['Food', 'food'], ['Culture', 'culture'], ['Festivals', 'festivals']].map(([l, k]) => <button key={k} className="btn ghost sm" onClick={() => go(`#/world/topic~${k}~${enc(name)}`)}>{l} in {name}</button>)}</div>
      </>}
    </div>
  );
}

// ---------- World Explorer: country list ----------
function Explorer() {
  const st = useData('https://restcountries.com/v3.1/all?fields=name,cca2,flags,capital,region,population');
  const [q, setQ] = useState(''); const [reg, setReg] = useState('All');
  const list = useMemo(() => (st.data || []).filter((c) => (reg === 'All' || c.region === reg) && (!q.trim() || c.name.common.toLowerCase().includes(q.trim().toLowerCase()) || (c.capital || []).some((x) => x.toLowerCase().includes(q.trim().toLowerCase())))).sort((a, b) => a.name.common.localeCompare(b.name.common)), [st.data, q, reg]);
  return (
    <div className="stack"><Head title="World Explorer" back="#/world" />
      <input className="input" placeholder="Search country or capital" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search country" />
      <div className="circle-chips">{['All', 'Africa', 'Americas', 'Asia', 'Europe', 'Oceania'].map((r) => <button key={r} className={'chip' + (reg === r ? ' on' : '')} onClick={() => setReg(r)}>{r}</button>)}</div>
      <Status st={st} />
      {st.data && <small className="muted pad">{list.length} countries</small>}
      {list.map((c) => <button key={c.cca2} className="card pad set-row" style={{ textAlign: 'left', width: '100%' }} onClick={() => go('#/world/country~' + c.cca2)}><img src={c.flags?.png} alt="" width="40" style={{ borderRadius: 4, marginRight: 10 }} /><span className="set-tx"><b>{c.name.common}</b><small>{(c.capital || ['—'])[0]} · {c.region}</small></span><span className="hub-cat-go">›</span></button>)}
      <Src list="REST Countries" />
    </div>
  );
}

// ---------- City / place page (any place name) ----------
function Place({ name }) {
  const g = useData(geoUrl(name)); const p = g.data?.results?.[0];
  const w = useData(wikiSummaryUrl(name));
  return (
    <div className="stack"><Head title={name} back="#/world/city" />
      <Status st={g} />
      <section className="card pad stack"><div className="row gap"><h3 className="grow">{p?.name || name}</h3><SaveBtn item={{ key: 'p-' + name.toLowerCase(), type: 'Place', title: name, to: '#/world/place~' + enc(name) }} /></div>
        {p && <small className="muted">{[p.admin1, p.country].filter(Boolean).join(', ')} · Population {p.population ? Number(p.population).toLocaleString() : 'not listed'} · Time zone {p.timezone}</small>}
        {w.data?.thumbnail && <img src={w.data.thumbnail.source} alt="" style={{ width: '100%', borderRadius: 12 }} />}
        {w.data?.extract ? <p>{w.data.extract}</p> : w.err ? null : <small className="muted">No article found for this exact name.</small>}
        <Src list={<>Wikipedia · Open-Meteo geocoding{w.data?.content_urls ? <> · <a href={w.data.content_urls.desktop.page} target="_blank" rel="noopener noreferrer">Read more ↗</a></> : null}</>} /></section>
      {p && <Map_ lat={p.latitude} lon={p.longitude} span={0.3} />}
      {p && <Weather lat={p.latitude} lon={p.longitude} />}
      <div className="row gap" style={{ flexWrap: 'wrap' }}><button className="btn ghost sm" onClick={() => go('#/world/nearby~' + enc(name))}>Places nearby</button><button className="btn ghost sm" onClick={() => go('#/world/weather~' + enc(name))}>Weather planner</button><button className="btn ghost sm" onClick={() => go('#/world/topic~food~' + enc(name))}>Food</button></div>
    </div>
  );
}
function CitySearch() {
  const [q, setQ] = useState(''); const [go_, setGo] = useState('');
  const st = useData(go_ ? geoUrl(go_) : '');
  return (
    <div className="stack"><Head title="City Explorer" back="#/world" />
      <form className="row gap" onSubmit={(e) => { e.preventDefault(); setGo(q.trim()); }}><input className="input grow" placeholder="Type a city, for example Istanbul" value={q} onChange={(e) => setQ(e.target.value)} aria-label="City name" /><button className="btn primary" disabled={q.trim().length < 2}>Search</button></form>
      <Status st={st} empty={go_ && st.data && !(st.data.results || []).length ? <Empty title="No place found" text="Check the spelling or try a bigger nearby city." /> : null} />
      {(st.data?.results || []).map((r) => <button key={r.id} className="card pad set-row" style={{ textAlign: 'left', width: '100%' }} onClick={() => go('#/world/place~' + enc(r.name))}><span className="set-tx"><b>{r.name}</b><small>{[r.admin1, r.country].filter(Boolean).join(', ')}</small></span><span className="hub-cat-go">›</span></button>)}
      <Src list="Open-Meteo geocoding" />
    </div>
  );
}

// ---------- Topic explorers (Wikipedia search with a topic template) ----------
const TOPICS = {
  landmarks: { name: 'Landmark Information', q: (p) => p ? `famous landmarks in ${p}` : 'famous landmarks of the world', ask: 'Country or city (optional)' },
  wonders: { name: 'World Wonders', q: () => 'Wonders of the World', ask: null },
  food: { name: 'World Food Explorer', q: (p) => p ? `traditional dishes of ${p}` : 'national dishes of the world', ask: 'Country or city (optional)' },
  culture: { name: 'Culture Guide', q: (p) => p ? `culture of ${p}` : 'cultures of the world', ask: 'Country (optional)' },
  streets: { name: 'World Street Explorer', q: (p) => p ? `famous streets in ${p}` : 'famous streets of the world', ask: 'City (optional)' },
  airports: { name: 'World Airport Explorer', q: (p) => p ? `international airports in ${p}` : 'busiest airports in the world', ask: 'Country or city (optional)' },
  railways: { name: 'World Railway Explorer', q: (p) => p ? `railway lines in ${p}` : 'famous railway journeys of the world', ask: 'Country (optional)' },
  oceans: { name: 'World Ocean Explorer', q: (p) => p ? `sea and ocean near ${p}` : 'oceans and seas of the world', ask: 'Region (optional)' },
  mountains: { name: 'World Mountain Explorer', q: (p) => p ? `mountains of ${p}` : 'highest mountains in the world', ask: 'Country (optional)' },
  festivals: { name: 'Festivals', q: (p) => p ? `festivals in ${p}` : 'famous festivals of the world', ask: 'Country (optional)' },
};
function Topic({ kind, place }) {
  const T = TOPICS[kind] || TOPICS.landmarks;
  const [p, setP] = useState(place || ''); const [applied, setApplied] = useState(place || '');
  const st = useData(wikiSearchUrl(T.q(applied)));
  const items = wikiList(st.data);
  return (
    <div className="stack"><Head title={T.name} back="#/world" />
      {T.ask && <form className="row gap" onSubmit={(e) => { e.preventDefault(); setApplied(p.trim()); }}><input className="input grow" placeholder={T.ask} value={p} onChange={(e) => setP(e.target.value)} aria-label="Place" /><button className="btn primary">Go</button></form>}
      <Status st={st} empty={st.data && !items.length ? <Empty title="Nothing found" text="Try a different place name." /> : null} />
      {items.map((it) => <article key={it.pageid} className="card pad stack">{it.thumbnail && <img src={it.thumbnail.source} alt="" loading="lazy" style={{ width: '100%', borderRadius: 12, maxHeight: 220, objectFit: 'cover' }} />}<div className="row gap"><b className="grow">{it.title}</b><SaveBtn item={{ key: 'w-' + it.pageid, type: T.name, title: it.title, url: wikiLink(it.title) }} /></div><small>{it.extract}</small><a className="btn ghost sm" href={wikiLink(it.title)} target="_blank" rel="noopener noreferrer">Read on Wikipedia ↗</a></article>)}
      <Src list="Wikipedia (search results can include related articles)" />
    </div>
  );
}

// ---------- Virtual world tour: a guided slideshow of Wikipedia articles with photos (not 360°) ----------
function Tour() {
  const [place, setPlace] = useState(''); const [applied, setApplied] = useState(''); const [i, setI] = useState(0);
  const st = useData(applied ? wikiSearchUrl(`tourist attractions in ${applied}`, 15) : '');
  const items = wikiList(st.data).filter((x) => x.thumbnail);
  const cur = items[i];
  return (
    <div className="stack"><Head title="Virtual World Tour" back="#/world" />
      <p className="muted pad">Take a guided tour of a country or city, stop by stop, with photos and facts. This is a photo tour, not 360° street view.</p>
      <form className="row gap" onSubmit={(e) => { e.preventDefault(); setApplied(place.trim()); setI(0); }}><input className="input grow" placeholder="Where to? For example Egypt" value={place} onChange={(e) => setPlace(e.target.value)} aria-label="Tour place" /><button className="btn primary" disabled={place.trim().length < 2}>Start tour</button></form>
      <Status st={st} empty={applied && st.data && !items.length ? <Empty title="No tour found" text="Try a bigger place name." /> : null} />
      {cur && <article className="card pad stack"><small className="muted">Stop {i + 1} of {items.length}</small><img src={cur.thumbnail.source} alt={cur.title} style={{ width: '100%', borderRadius: 12 }} /><h3>{cur.title}</h3><p>{cur.extract}</p><div className="row gap"><button className="btn ghost" disabled={i === 0} onClick={() => setI(i - 1)}>← Previous</button><span className="grow" /><button className="btn primary" disabled={i >= items.length - 1} onClick={() => setI(i + 1)}>Next →</button></div><a href={wikiLink(cur.title)} target="_blank" rel="noopener noreferrer" className="btn ghost sm">Read more ↗</a></article>}
      <Src list="Wikipedia" />
    </div>
  );
}

// ---------- Weather planner: forecast (next 16 days) or what the weather really was a year ago on those dates ----------
function WeatherPlanner({ initial }) {
  const [q, setQ] = useState(initial || ''); const [applied, setApplied] = useState(initial || '');
  const today = new Date().toISOString().slice(0, 10);
  const [from, setFrom] = useState(today); const [to, setTo] = useState(new Date(Date.now() + 6 * 864e5).toISOString().slice(0, 10));
  const g = useData(applied ? geoUrl(applied) : ''); const p = g.data?.results?.[0];
  const days = (new Date(to) - new Date(from)) / 864e5;
  const soon = new Date(from) >= new Date(today) && new Date(to) <= new Date(Date.now() + 15 * 864e5);
  const ly = (d) => { const x = new Date(d); x.setFullYear(x.getFullYear() - 1); return x.toISOString().slice(0, 10); };
  const url = p && days >= 0 && days <= 30 ? (soon ? `https://api.open-meteo.com/v1/forecast?latitude=${p.latitude}&longitude=${p.longitude}&daily=weathercode,temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto&start_date=${from}&end_date=${to}` : `https://archive-api.open-meteo.com/v1/archive?latitude=${p.latitude}&longitude=${p.longitude}&daily=weathercode,temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto&start_date=${ly(from)}&end_date=${ly(to)}`) : '';
  const w = useData(url); const d = w.data?.daily;
  return (
    <div className="stack"><Head title="Travel Weather Planner" back="#/world" />
      <form className="card pad stack" onSubmit={(e) => { e.preventDefault(); setApplied(q.trim()); }}>
        <input className="input" placeholder="City, for example Bangkok" value={q} onChange={(e) => setQ(e.target.value)} aria-label="City" />
        <div className="row gap"><label className="grow"><small className="muted">From</small><input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label><label className="grow"><small className="muted">To</small><input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label></div>
        <button className="btn primary" disabled={q.trim().length < 2}>Check weather</button>
        <small className="muted">Dates within the next 15 days show a real forecast. Later dates show what the weather actually was on the same dates last year — a guide, not a forecast. Up to 31 days.</small></form>
      {days > 30 && <small className="muted pad">Please choose at most 31 days.</small>}
      <Status st={g} empty={applied && g.data && !p ? <Empty title="Place not found" text="Check the spelling." /> : null} /><Status st={w} />
      {d && <section className="card pad"><h4 className="hub-h">{p.name}: {soon ? 'forecast' : 'same dates last year (actual)'}</h4>{d.time.map((t, i) => <div key={t} className="row gap" style={{ justifyContent: 'space-between', padding: '3px 0' }}><span>{new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: soon ? undefined : 'numeric' })}</span><span>{WCODE(d.weathercode[i])}</span><span>{Math.round(d.temperature_2m_min[i])}° / {Math.round(d.temperature_2m_max[i])}°C</span><small className="muted">{d.precipitation_sum[i]} mm</small></div>)}<Src list="Open-Meteo.com" /></section>}
    </div>
  );
}

// ---------- Nearby places: Wikipedia geosearch around a typed place (no phone location used) ----------
function Nearby({ name }) {
  const [q, setQ] = useState(name || ''); const [applied, setApplied] = useState(name || '');
  const g = useData(applied ? geoUrl(applied) : ''); const p = g.data?.results?.[0];
  const st = useData(p ? `https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${p.latitude}|${p.longitude}&gsradius=10000&gslimit=30&format=json&origin=*` : '');
  const items = st.data?.query?.geosearch || [];
  return (
    <div className="stack"><Head title="Local Discovery Guide" back="#/world" />
      <p className="muted pad">Find places of interest within 10 km of a city you type. FYNZA does not use your phone’s location.</p>
      <form className="row gap" onSubmit={(e) => { e.preventDefault(); setApplied(q.trim()); }}><input className="input grow" placeholder="City or area" value={q} onChange={(e) => setQ(e.target.value)} aria-label="City or area" /><button className="btn primary" disabled={q.trim().length < 2}>Find</button></form>
      <Status st={g} /><Status st={st} empty={p && st.data && !items.length ? <Empty title="Nothing listed nearby" text="Wikipedia has no places for this spot." /> : null} />
      {p && <Map_ lat={p.latitude} lon={p.longitude} span={0.15} />}
      {items.map((it) => <div key={it.pageid} className="card pad row gap"><div className="grow"><b>{it.title}</b><small className="muted" style={{ display: 'block' }}>{(it.dist / 1000).toFixed(1)} km away</small></div><a className="btn ghost sm" href={wikiLink(it.title)} target="_blank" rel="noopener noreferrer">Read ↗</a></div>)}
      <Src list="Wikipedia GeoSearch · Open-Meteo geocoding" />
    </div>
  );
}

// ---------- Festival & holiday calendar by country ----------
function Calendar() {
  const cs = useData('https://date.nager.at/api/v3/AvailableCountries');
  const [cc, setCc] = useState('BD'); const [yr, setYr] = useState(new Date().getFullYear());
  const st = useData(`https://date.nager.at/api/v3/PublicHolidays/${yr}/${cc}`);
  return (
    <div className="stack"><Head title="World Festival Calendar" back="#/world" />
      <p className="muted pad">Public holidays and national celebrations by country. Religious festivals that are not public holidays may not be listed.</p>
      <div className="row gap"><select className="input grow" value={cc} onChange={(e) => setCc(e.target.value)} aria-label="Country">{(cs.data || [{ countryCode: 'BD', name: 'Bangladesh' }]).map((c) => <option key={c.countryCode} value={c.countryCode}>{c.name}</option>)}</select><select className="input" value={yr} onChange={(e) => setYr(Number(e.target.value))} aria-label="Year">{[yr - 1, yr, yr + 1].filter((v, i, a) => a.indexOf(v) === i).map((v) => <option key={v}>{v}</option>)}</select></div>
      <Status st={st} />
      {Array.isArray(st.data) && (st.data.length === 0 ? <Empty title="No data" text="No holidays are listed for this country and year." /> : <section className="card pad">{st.data.map((h) => <div key={h.date + h.name} className="row gap" style={{ justifyContent: 'space-between', padding: '5px 0' }}><span><b>{h.name}</b>{h.localName !== h.name ? <small className="muted" style={{ display: 'block' }}>{h.localName}</small> : null}</span><small className="muted">{new Date(h.date + 'T00:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}</small></div>)}</section>)}
      <Src list="Nager.Date" />
    </div>
  );
}

// ---------- Trips: planner + budget + documents checklist + companion, all in one trip record ----------
const CATEGORIES = ['Flights', 'Stay', 'Food', 'Transport', 'Activities', 'Shopping', 'Other'];
const DOCS = ['Passport (check its expiry date)', 'Visa or entry permit, if your destination requires one', 'Return or onward ticket', 'Travel insurance', 'Accommodation booking', 'Money or a card that works abroad', 'Copies of documents, stored separately', 'Emergency contacts', 'Any required health documents'];
const money = (n, cur) => { try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: cur || 'USD', maximumFractionDigits: 2 }).format(n); } catch { return `${n} ${cur}`; } };

function Trips() {
  const T = useTravel(); const [name, setName] = useState(''); const [dest, setDest] = useState('');
  const add = (e) => { e.preventDefault(); const t = { id: uid(), name: name.trim(), dest: dest.trim(), start: '', end: '', cur: 'USD', budget: 0, days: [], expenses: [], docs: {} }; T.set({ trips: [t, ...T.trips] }); setName(''); setDest(''); go('#/world/trip~' + t.id); };
  return (
    <div className="stack"><Head title="Travel Planner" back="#/world" />
      <p className="muted pad">A trip holds your day-by-day plan, budget and expenses, and a documents checklist. It is saved with your account.</p>
      <form className="card pad stack" onSubmit={add}><input className="input" placeholder="Trip name, for example Summer in Turkey" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} aria-label="Trip name" /><input className="input" placeholder="Destination" maxLength={60} value={dest} onChange={(e) => setDest(e.target.value)} aria-label="Destination" /><button className="btn primary" disabled={name.trim().length < 2}>Create trip</button></form>
      {T.trips.length === 0 ? <Empty title="No trips yet" text="Create your first trip above." /> : T.trips.map((t) => <button key={t.id} className="card pad set-row" style={{ textAlign: 'left', width: '100%' }} onClick={() => go('#/world/trip~' + t.id)}><span className="set-tx"><b>{t.name}</b><small>{t.dest || 'No destination'} · {t.days.reduce((n, d) => n + d.items.length, 0)} plans · spent {money(t.expenses.reduce((n, e) => n + Number(e.amount), 0), t.cur)}</small></span><span className="hub-cat-go">›</span></button>)}
    </div>
  );
}
function Trip({ id }) {
  const T = useTravel(); const t = T.trips.find((x) => x.id === id);
  const [tab, setTab] = useState('plan'); const [dayItem, setDayItem] = useState(''); const [exA, setExA] = useState(''); const [exN, setExN] = useState(''); const [exC, setExC] = useState('Food'); const [rate, setRate] = useState(null);
  const [conv, setConv] = useState('');
  const upd = (patch) => T.set({ trips: T.trips.map((x) => x.id === id ? { ...x, ...patch } : x) });
  const rateSt = useData(conv && t && conv !== t.cur ? `https://api.frankfurter.app/latest?from=${t.cur}&to=${conv}` : '');
  if (!t) return <div className="stack"><Head title="Trip" back="#/world/trips" /><Empty title="Trip not found" text="It may have been deleted." /></div>;
  const spent = t.expenses.reduce((n, e) => n + Number(e.amount), 0); const left = Number(t.budget || 0) - spent;
  const nDays = t.start && t.end ? Math.max(1, Math.round((new Date(t.end) - new Date(t.start)) / 864e5) + 1) : 0;
  const addDay = () => upd({ days: [...t.days, { id: uid(), label: 'Day ' + (t.days.length + 1), items: [] }] });
  const addItem = (dId) => { if (!dayItem.trim()) return; upd({ days: t.days.map((d) => d.id === dId ? { ...d, items: [...d.items, { id: uid(), text: dayItem.trim() }] } : d) }); setDayItem(''); };
  const byCat = CATEGORIES.map((c) => [c, t.expenses.filter((e) => e.cat === c).reduce((n, e) => n + Number(e.amount), 0)]).filter(([, v]) => v > 0);
  return (
    <div className="stack"><Head title={t.name} back="#/world/trips" />
      <section className="card pad stack"><div className="row gap"><b className="grow">{t.dest || 'No destination yet'}</b><button className="btn ghost sm" onClick={() => { if (window.confirm('Delete this trip?')) { T.set({ trips: T.trips.filter((x) => x.id !== id) }); go('#/world/trips'); } }}>Delete</button></div>
        <div className="row gap"><label className="grow"><small className="muted">Start</small><input className="input" type="date" value={t.start} onChange={(e) => upd({ start: e.target.value })} /></label><label className="grow"><small className="muted">End</small><input className="input" type="date" value={t.end} onChange={(e) => upd({ end: e.target.value })} /></label></div>
        {t.dest && <div className="row gap" style={{ flexWrap: 'wrap' }}><button className="btn ghost sm" onClick={() => go('#/world/weather~' + enc(t.dest))}>Weather</button><button className="btn ghost sm" onClick={() => go('#/world/place~' + enc(t.dest))}>About {t.dest}</button><button className="btn ghost sm" onClick={() => go('#/world/nearby~' + enc(t.dest))}>Nearby</button></div>}</section>
      <div className="circle-chips">{[['plan', 'Plan'], ['budget', 'Budget'], ['docs', 'Documents']].map(([k, l]) => <button key={k} className={'chip' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{l}</button>)}</div>
      {tab === 'plan' && <>{t.days.length === 0 && <small className="muted pad">Add a day, then add what you plan to do.</small>}
        {t.days.map((d) => <section key={d.id} className="card pad stack"><div className="row gap"><b className="grow">{d.label}</b><button className="btn ghost sm" onClick={() => upd({ days: t.days.filter((x) => x.id !== d.id) })}>Remove day</button></div>
          {d.items.map((it) => <div key={it.id} className="row gap"><span className="grow">• {it.text}</span><button className="icon-btn" aria-label="Remove" onClick={() => upd({ days: t.days.map((x) => x.id === d.id ? { ...x, items: x.items.filter((y) => y.id !== it.id) } : x) })}>×</button></div>)}
          <form className="row gap" onSubmit={(e) => { e.preventDefault(); addItem(d.id); }}><input className="input grow" placeholder="Add a plan (place, time…)" maxLength={100} value={dayItem} onChange={(e) => setDayItem(e.target.value)} aria-label="Plan" /><button className="btn primary sm">Add</button></form></section>)}
        <button className="btn primary" onClick={addDay}>+ Add day</button>{nDays > 0 && t.days.length < nDays && <small className="muted pad">Your trip is {nDays} days; you planned {t.days.length}.</small>}</>}
      {tab === 'budget' && <section className="card pad stack">
        <div className="row gap"><label className="grow"><small className="muted">Budget</small><input className="input" type="number" min="0" value={t.budget || ''} onChange={(e) => upd({ budget: Number(e.target.value) })} /></label><label><small className="muted">Currency</small><input className="input" style={{ width: 90 }} maxLength={3} value={t.cur} onChange={(e) => upd({ cur: e.target.value.toUpperCase() })} /></label></div>
        <div><b>Spent:</b> {money(spent, t.cur)} · <b>{left >= 0 ? 'Left:' : 'Over by:'}</b> {money(Math.abs(left), t.cur)}{nDays > 0 && t.budget ? <> · <b>Per day:</b> {money(Number(t.budget) / nDays, t.cur)}</> : null}</div>
        {byCat.length > 0 && <small className="muted">{byCat.map(([c, v]) => `${c} ${money(v, t.cur)}`).join(' · ')}</small>}
        <form className="stack" onSubmit={(e) => { e.preventDefault(); if (!exA) return; upd({ expenses: [{ id: uid(), amount: Number(exA), note: exN.trim(), cat: exC, date: new Date().toISOString().slice(0, 10) }, ...t.expenses] }); setExA(''); setExN(''); }}>
          <div className="row gap"><input className="input grow" type="number" min="0" step="0.01" placeholder="Amount" value={exA} onChange={(e) => setExA(e.target.value)} aria-label="Amount" /><select className="input" value={exC} onChange={(e) => setExC(e.target.value)} aria-label="Category">{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></div>
          <input className="input" placeholder="Note (optional)" maxLength={80} value={exN} onChange={(e) => setExN(e.target.value)} aria-label="Note" /><button className="btn primary" disabled={!exA}>Add expense</button></form>
        {t.expenses.map((e) => <div key={e.id} className="row gap"><span className="grow">{e.cat}{e.note ? ' · ' + e.note : ''}<small className="muted" style={{ display: 'block' }}>{e.date}</small></span><b>{money(e.amount, t.cur)}</b><button className="icon-btn" aria-label="Remove" onClick={() => upd({ expenses: t.expenses.filter((x) => x.id !== e.id) })}>×</button></div>)}
        <div className="row gap"><input className="input grow" maxLength={3} placeholder="Convert total to (USD, EUR…)" value={conv} onChange={(e) => setConv(e.target.value.toUpperCase())} aria-label="Convert to" /></div>
        <Status st={rateSt} />{rateSt.data?.rates?.[conv] && <small>{money(spent, t.cur)} ≈ {money(spent * rateSt.data.rates[conv], conv)} (rate of {rateSt.data.date}, European Central Bank reference rates via Frankfurter; a bank’s rate will differ)</small>}
      </section>}
      {tab === 'docs' && <section className="card pad stack"><p className="muted">A general checklist. Entry rules differ for every country and change often — always confirm with the official government or embassy website of your destination.</p>
        {DOCS.map((d) => <label key={d} className="row gap"><input type="checkbox" checked={!!t.docs[d]} onChange={() => upd({ docs: { ...t.docs, [d]: !t.docs[d] } })} /><span>{d}</span></label>)}
        {t.dest && <a className="btn ghost sm" href={'https://en.wikipedia.org/w/index.php?search=' + enc('visa policy of ' + t.dest)} target="_blank" rel="noopener noreferrer">Background reading: visa policy of {t.dest} (Wikipedia) ↗</a>}
        <small className="muted">{Object.values(t.docs).filter(Boolean).length} of {DOCS.length} done</small></section>}
    </div>
  );
}
function Docs({ place }) {
  return <div className="stack"><Head title="Travel Document Guide" back="#/world" /><section className="card pad stack"><p>FYNZA cannot know current visa or entry rules for your passport, so it does not guess. Use the checklist inside a trip, and confirm rules with the official government or embassy website of {place || 'your destination'}.</p><a className="btn ghost sm" href={'https://en.wikipedia.org/w/index.php?search=' + enc('visa policy of ' + (place || ''))} target="_blank" rel="noopener noreferrer">Background reading on Wikipedia ↗</a><button className="btn primary" onClick={() => go('#/world/trips')}>Open my trips</button></section></div>;
}

// ---------- Travel journal + story map ----------
function Journal() {
  const T = useTravel(); const [place, setPlace] = useState(''); const [text, setText] = useState(''); const [date, setDate] = useState(new Date().toISOString().slice(0, 10)); const [view, setView] = useState('');
  const add = (e) => { e.preventDefault(); T.set({ journal: [{ id: uid(), place: place.trim(), text: text.trim(), date }, ...T.journal] }); setPlace(''); setText(''); toast('Saved'); };
  const sel = T.journal.find((j) => j.id === view);
  const g = useData(sel ? geoUrl(sel.place) : ''); const p = g.data?.results?.[0];
  return (
    <div className="stack"><Head title="Travel Journal & Story Map" back="#/world" />
      <p className="muted pad">Write memories from your trips. Tap an entry to see its place on the map. Journal entries are private and saved with your account.</p>
      <form className="card pad stack" onSubmit={add}><input className="input" placeholder="Place, for example Lisbon" maxLength={80} value={place} onChange={(e) => setPlace(e.target.value)} aria-label="Place" /><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Date" /><textarea className="input" rows={3} maxLength={2000} placeholder="What happened? What did you see or taste?" value={text} onChange={(e) => setText(e.target.value)} aria-label="Memory" /><button className="btn primary" disabled={place.trim().length < 2 || text.trim().length < 2}>Save memory</button></form>
      {T.journal.length === 0 ? <Empty title="No memories yet" text="Your travel stories will appear here." /> : T.journal.map((j) => <section key={j.id} className="card pad stack"><button className="set-row" style={{ textAlign: 'left' }} onClick={() => setView(view === j.id ? '' : j.id)}><span className="set-tx"><b>{j.place}</b><small>{j.date}</small></span><span className="hub-cat-go">{view === j.id ? '⌃' : '⌄'}</span></button><p style={{ whiteSpace: 'pre-wrap' }}>{j.text}</p>
        {view === j.id && <><Status st={g} />{p ? <Map_ lat={p.latitude} lon={p.longitude} span={0.4} /> : g.data ? <small className="muted">This place could not be found on the map.</small> : null}</>}
        <button className="btn ghost sm" onClick={() => { if (window.confirm('Delete this memory?')) T.set({ journal: T.journal.filter((x) => x.id !== j.id) }); }}>Delete</button></section>)}
    </div>
  );
}
function Saved() {
  const T = useTravel();
  return <div className="stack"><Head title="Saved destinations" back="#/world" />{T.saved.length === 0 ? <Empty title="Nothing saved" text="Tap ☆ Save on a country, city or article." /> : T.saved.map((x) => <div key={x.key} className="card pad row gap"><div className="grow"><b>{x.title}</b><small className="muted" style={{ display: 'block' }}>{x.type}</small></div>{x.to ? <button className="btn ghost sm" onClick={() => go(x.to)}>Open</button> : <a className="btn ghost sm" href={x.url} target="_blank" rel="noopener noreferrer">Open ↗</a>}<button className="icon-btn" aria-label="Remove" onClick={() => T.set({ saved: T.saved.filter((y) => y.key !== x.key) })}>×</button></div>)}</div>;
}

// ---------- Home ----------
const MODS = [
  ['explorer', 'World Explorer', 'All countries with facts, maps and weather', '🌍'], ['city', 'City Explorer', 'Search any city', '🏙️'], ['topic~landmarks', 'Landmarks', 'Famous places', '🏛️'], ['tour', 'Virtual World Tour', 'Guided photo tour', '🧭'],
  ['topic~wonders', 'World Wonders', 'Wonders of the world', '✨'], ['topic~food', 'World Food', 'Dishes and cuisines', '🍜'], ['topic~culture', 'Culture Guide', 'Traditions and customs', '🎎'], ['map', 'World Map', 'Pan and zoom the world', '🗺️'],
  ['trips', 'Travel Planner', 'Itinerary, budget, documents', '📅'], ['journal', 'Travel Journal', 'Memories and story map', '📖'], ['topic~streets', 'Streets', 'Famous streets', '🛣️'], ['topic~airports', 'Airports', 'Airports of the world', '✈️'],
  ['topic~railways', 'Railways', 'Train lines and journeys', '🚆'], ['topic~oceans', 'Oceans', 'Seas and oceans', '🌊'], ['topic~mountains', 'Mountains', 'Peaks and ranges', '🏔️'], ['calendar', 'Festival Calendar', 'Holidays by country', '🎉'],
  ['trips', 'Travel Budget', 'Budget and expenses inside a trip', '💰'], ['docs', 'Travel Documents', 'Checklist, no invented rules', '🛂'], ['weather', 'Travel Weather', 'Forecast or last year’s weather', '⛅'], ['journal', 'Story Map', 'Your memories on a map', '📍'],
  ['trips', 'Travel Companion', 'One place for your trip', '🧳'], ['nearby', 'Local Discovery', 'Places near a city', '🔎'], ['saved', 'Saved', 'Your saved destinations', '⭐'],
];
function WorldMap() {
  const [q, setQ] = useState(''); const [pt, setPt] = useState({ lat: 20, lon: 10, span: 60 });
  const find = async (e) => { e.preventDefault(); try { const j = await getJson(geoUrl(q.trim())); const r = j.results?.[0]; if (!r) return toast('Place not found'); setPt({ lat: r.latitude, lon: r.longitude, span: 0.8 }); } catch (x) { toast(x.message); } };
  return <div className="stack"><Head title="World Map Explorer" back="#/world" /><form className="row gap" onSubmit={find}><input className="input grow" placeholder="Search a place on the map" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Place" /><button className="btn primary" disabled={q.trim().length < 2}>Go</button></form><Map_ lat={pt.lat} lon={pt.lon} span={pt.span} /></div>;
}
function Home() {
  return (
    <div className="stack"><Head title="World Tour" />
      <section className="card pad"><h3>Explore the world with FYNZA</h3><p className="muted">Countries, cities, landmarks, food, culture, maps, weather, holidays and a full trip planner. Facts come live from Wikipedia, REST Countries, Open-Meteo, Nager.Date and OpenStreetMap, with the source shown. You need internet.</p></section>
      <div className="hub-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>{MODS.map(([to, name, about, em], i) => <button key={i} className="card pad" style={{ textAlign: 'left' }} onClick={() => go('#/world/' + to)}><div style={{ fontSize: 26 }}>{em}</div><b>{name}</b><small className="muted" style={{ display: 'block' }}>{about}</small></button>)}</div>
      <small className="muted pad">Not available: live transport schedules, ticket prices, visa rules and 360° street views. FYNZA does not invent them.</small>
    </div>
  );
}

export function World({ arg }) {
  const [mod, a, b] = decodeURIComponent(arg || '').split('~');
  const dec = (v) => v || '';
  if (!mod) return <Home />;
  switch (mod) {
    case 'explorer': return <Explorer />;
    case 'country': return <Country code={dec(a)} />;
    case 'city': return <CitySearch />;
    case 'place': return <Place name={dec(a)} />;
    case 'topic': return <Topic kind={a} place={dec(b)} key={a + b} />;
    case 'tour': return <Tour />;
    case 'weather': return <WeatherPlanner initial={dec(a)} key={a} />;
    case 'nearby': return <Nearby name={dec(a)} key={a} />;
    case 'calendar': return <Calendar />;
    case 'trips': return <Trips />;
    case 'trip': return <Trip id={a} />;
    case 'docs': return <Docs place={dec(a)} />;
    case 'journal': return <Journal />;
    case 'saved': return <Saved />;
    case 'map': return <WorldMap />;
    default: return <Home />;
  }
}
