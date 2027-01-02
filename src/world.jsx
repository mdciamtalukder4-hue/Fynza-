import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore, mySettings, updateSettings } from './store.js';
import { Empty, go, toast } from './ui.jsx';
import { COUNTRIES, REGIONS, BY_CODE } from './worldCountries.js';

// =====================================================================
// World Tour & Global Explorer.
// Every fact comes live from a free public source and its name is shown on the page:
//   Wikipedia (text, photos, search) · World Bank (capital, population, area) · Open-Meteo (forecast, past weather, place search)
//   Nager.Date (public holidays) · Frankfurter (currency rates) · OpenStreetMap (map).
// Country names, regions and currencies are built into the app (Unicode CLDR + UN M49), so the country list works even when a live source is down.
// Nothing is invented. If a source cannot be reached the page says so.
// =====================================================================
const Head = ({ title, back }) => <div className="page-head"><button className="icon-btn" aria-label="Back" onClick={() => (back ? go(back) : window.history.back())}>←</button><h1>{title}</h1><div /></div>;
const Src = ({ list }) => <small className="muted" style={{ display: 'block', marginTop: 8 }}>Sources: {list}</small>;
const enc = encodeURIComponent;
const cache = new Map();
const host = (u) => { try { return new URL(u).hostname; } catch { return 'the data source'; } };
// Say the real reason, not just "check your internet": offline, too slow, the site answered with an error, or the site could not be reached at all.
const explain = (e, url) => {
  if (e && e.name === 'AbortError') return 'The source (' + host(url) + ') took too long to answer. Try again.';
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'You are offline. Connect to the internet and try again.';
  if (e && e.status) return host(url) + ' answered with an error (HTTP ' + e.status + '). Try again in a little while.';
  return 'Could not reach ' + host(url) + '. Your internet may be slow, or this site may be blocked on your network.';
};
// Some sources have a second address (or an older one): if the first cannot be used, the same question is asked there.
const WIKI_SUM = 'https://en.wikipedia.org/api/rest_v1/page/summary/';
const NAGER = 'https://nagerholidays.com/api/v3/'; const NAGER_OLD = 'https://date.nager.at/api/v3/';
const FRANK = 'https://api.frankfurter.dev/v1/latest?';
const wikiActionSummary = (j) => { const p = j?.query?.pages?.[0]; if (!p || p.missing) { const e = new Error('HTTP 404'); e.status = 404; throw e; } return { title: p.title, extract: p.extract || '', thumbnail: p.thumbnail, originalimage: p.original, content_urls: { desktop: { page: p.fullurl } } }; };
function alternatives(url) {
  if (url.startsWith(WIKI_SUM)) { let t = url.slice(WIKI_SUM.length); try { t = decodeURIComponent(t); } catch { /* keep as is */ } return [{ url: 'https://en.wikipedia.org/w/api.php?action=query&redirects=1&prop=extracts|pageimages|info&inprop=url&exintro=1&explaintext=1&piprop=thumbnail|original&pithumbsize=640&titles=' + enc(t) + '&format=json&formatversion=2&origin=*', map: wikiActionSummary }]; }
  if (url.startsWith(NAGER)) return [{ url: NAGER_OLD + url.slice(NAGER.length), map: (x) => x }];
  if (url.startsWith(FRANK)) { const q = new URLSearchParams(url.slice(FRANK.length)); return [{ url: 'https://api.frankfurter.app/latest?from=' + enc(q.get('base') || '') + '&to=' + enc(q.get('symbols') || ''), map: (x) => x }]; }
  return [];
}
async function fetchJson(url) {
  let last = null;
  for (let i = 0; i < 2; i += 1) { // one quiet retry: public free sources sometimes fail once
    const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 12000);
    try { const r = await fetch(url, { signal: ctl.signal }); if (r.status === 204) return []; if (!r.ok) { const e = new Error('HTTP ' + r.status); e.status = r.status; throw e; } return await r.json(); }
    catch (e) { last = e; if (e.status && e.status >= 400 && e.status < 500 && e.status !== 429) break; }
    finally { clearTimeout(tm); }
    await new Promise((res) => setTimeout(res, 700));
  }
  throw last;
}
async function getJson(url) {
  if (cache.has(url)) return cache.get(url);
  let first = null;
  try { const j = await fetchJson(url); cache.set(url, j); return j; } catch (e) { first = e; }
  for (const alt of alternatives(url)) { try { const j = alt.map(await fetchJson(alt.url)); cache.set(url, j); return j; } catch { /* try the next address */ } }
  throw new Error(explain(first, url));
}
function useData(url) {
  const [st, setSt] = useState({ data: null, err: '', loading: !!url });
  const [tick, setTick] = useState(0);
  useEffect(() => { if (!url) { setSt({ data: null, err: '', loading: false }); return undefined; } let live = true; setSt({ data: null, err: '', loading: true }); getJson(url).then((d) => live && setSt({ data: d, err: '', loading: false })).catch((e) => live && setSt({ data: null, err: e.message, loading: false })); return () => { live = false; }; }, [url, tick]);
  return { ...st, retry: () => setTick((x) => x + 1) };
}
const Status = ({ st, empty }) => st.loading ? <small className="muted pad">Loading…</small> : st.err ? <div className="pad stack" role="alert"><small className="muted">{st.err}</small>{st.retry && <button className="btn ghost sm" style={{ alignSelf: 'flex-start' }} onClick={st.retry}>Try again</button>}</div> : empty || null;

// ---------- saved data (synced with the account's settings) ----------
const useTravel = () => { const s = useStore(); const t = mySettings(s).travel || {}; return { saved: t.saved || [], trips: t.trips || [], journal: t.journal || [], set: (patch) => updateSettings({ travel: { saved: t.saved || [], trips: t.trips || [], journal: t.journal || [], ...patch } }) }; };
const uid = () => Math.random().toString(36).slice(2, 10);

// ---------- Wikipedia helpers ----------
const wikiSearchUrl = (q, n = 12, px = 480) => 'https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=' + enc(q) + '&gsrlimit=' + n + '&prop=pageimages|extracts&exintro=1&explaintext=1&exchars=240&piprop=thumbnail&pithumbsize=' + px + '&format=json&origin=*';
const wikiList = (d) => Object.values(d?.query?.pages || {}).sort((a, b) => a.index - b.index);
const wikiLink = (title) => 'https://en.wikipedia.org/wiki/' + enc(String(title).replace(/ /g, '_'));
const wikiSummaryUrl = (title) => 'https://en.wikipedia.org/api/rest_v1/page/summary/' + enc(String(title).replace(/ /g, '_'));
const geoUrl = (name) => 'https://geocoding-api.open-meteo.com/v1/search?count=5&name=' + enc(name);
const WCODE = (c) => c === 0 ? 'Clear' : c <= 3 ? 'Cloudy' : c <= 48 ? 'Fog' : c <= 57 ? 'Drizzle' : c <= 67 ? 'Rain' : c <= 77 ? 'Snow' : c <= 82 ? 'Showers' : c <= 86 ? 'Snow showers' : 'Thunderstorm';
const mapSrc = (lat, lon, span = 0.6) => `https://www.openstreetmap.org/export/embed.html?bbox=${lon - span},${lat - span / 1.6},${lon + span},${lat + span / 1.6}&layer=mapnik&marker=${lat},${lon}`;
const Map_ = ({ lat, lon, span }) => lat == null ? null : <div><iframe title="Map" src={mapSrc(lat, lon, span)} style={{ width: '100%', height: 220, border: 0, borderRadius: 12 }} loading="lazy" /><small className="muted"><a href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=8/${lat}/${lon}`} target="_blank" rel="noopener noreferrer">Open the full map ↗</a> · Map © OpenStreetMap contributors</small></div>;

// ---------- pictures: photos come live from Wikipedia; every photo has a colour fallback so a page is never empty ----------
const THUMB_KEY = 'fz_wt_thumbs'; const THUMB_TTL = 3 * 864e5;
const readThumbs = () => { try { return JSON.parse(localStorage.getItem(THUMB_KEY) || '{}') || {}; } catch { return {}; } };
const saveThumbs = (o) => {
  try {
    const keys = Object.keys(o);
    if (keys.length > 150) keys.sort((a, b) => o[a].t - o[b].t).slice(0, keys.length - 150).forEach((k) => { delete o[k]; });
    localStorage.setItem(THUMB_KEY, JSON.stringify(o));
  } catch { /* storage blocked or full: photos just load again next time */ }
};
const thumbsUrl = (titles, size) => 'https://en.wikipedia.org/w/api.php?action=query&redirects=1&titles=' + enc(titles.join('|')) + '&prop=pageimages&piprop=thumbnail&pithumbsize=' + size + '&format=json&formatversion=2&origin=*';
function mapThumbs(j, titles) {
  const q = j?.query || {}; const nm = {}; const rd = {}; const by = {};
  (q.normalized || []).forEach((x) => { nm[x.from] = x.to; });
  (q.redirects || []).forEach((x) => { rd[x.from] = x.to; });
  (q.pages || []).forEach((p) => { if (p.thumbnail?.source) by[p.title] = p.thumbnail.source; });
  const out = {};
  titles.forEach((t) => { const n = nm[t] || t; const r = rd[n] || n; if (by[r]) out[t] = by[r]; });
  return out;
}
// one request gives the lead photo of many articles; the answer is kept for 3 days so pages open with their pictures
function useThumbs(titles, size = 640) {
  const sig = titles.join('|') + '@' + size;
  const fresh = (c, t) => { const e = c[t + '@' + size]; return e && Date.now() - e.t < THUMB_TTL ? e : null; };
  const [map, setMap] = useState(() => { const c = readThumbs(); const o = {}; titles.forEach((t) => { const e = fresh(c, t); if (e && e.src) o[t] = e.src; }); return o; });
  useEffect(() => {
    const c = readThumbs(); const need = titles.filter((t) => !fresh(c, t));
    if (!need.length) return undefined;
    let live = true;
    for (let k = 0; k < need.length; k += 25) {
      const part = need.slice(k, k + 25);
      getJson(thumbsUrl(part, size)).then((j) => {
        const m = mapThumbs(j, part); const c2 = readThumbs();
        part.forEach((t) => { c2[t + '@' + size] = { src: m[t] || '', t: Date.now() }; }); saveThumbs(c2);
        if (live) setMap((o) => ({ ...o, ...m }));
      }).catch(() => {});
    }
    return () => { live = false; };
  }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps
  return map;
}
// a larger copy of a summary's photo (never larger than the original)
const bigThumb = (s, w = 800) => { const t = s?.thumbnail?.source; if (!t) return ''; const ow = s.originalimage?.width || 0; return ow >= w && /\/\d+px-/.test(t) ? t.replace(/\/\d+px-/, '/' + w + 'px-') : t; };
const flagEmoji = (cc) => /^[A-Za-z]{2}$/.test(cc || '') ? String.fromCodePoint(...[...cc.toUpperCase()].map((ch) => 127397 + ch.charCodeAt(0))) : '🌍';
// photo box: a brand-colour gradient (with a faint icon) shows first and while the photo loads or if it never arrives
function Pic({ src, alt = '', className = '', grad = 0, emoji, children }) {
  // state is tied to the address, so a new photo starts hidden again and a photo that finished early (cached) is never reset
  const [done, setDone] = useState(''); const [failed, setFailed] = useState('');
  const ok = !!src && done === src; const bad = !!src && failed === src;
  return (
    <div className={'wt-pic g' + (grad % 5) + (className ? ' ' + className : '')}>
      {emoji && !ok ? <span className="wt-emo" aria-hidden="true">{emoji}</span> : null}
      {src && !bad ? <img src={src} alt={alt} loading="lazy" decoding="async" referrerPolicy="no-referrer" className={ok ? 'in' : ''} ref={(el) => { if (el && el.complete && el.naturalWidth > 0 && done !== src) setDone(src); }} onLoad={() => setDone(src)} onError={() => setFailed(src)} /> : null}
      {children}
    </div>
  );
}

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
const BORING = /^(tourism in|list of|outline of|geography of|history of|economy of|transport in|demographics of)/i;
// ---------- live country facts: World Bank (capital, population, area) ----------
const WB = 'https://api.worldbank.org/v2/';
const WB_LIST = WB + 'country?format=json&per_page=400';
const wbInd = (cc, ind) => WB + 'country/' + enc(cc) + '/indicator/' + ind + '?format=json&mrnev=1&per_page=5';
const wbRows = (d) => (Array.isArray(d) && Array.isArray(d[1]) ? d[1] : []);
const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
// capital and the capital's position, by two-letter code (World Bank also lists regions such as "World": those are skipped)
const wbMap = (d) => { const o = {}; wbRows(d).forEach((r) => { if (r && r.iso2Code && r.region && r.region.value !== 'Aggregates') o[r.iso2Code] = { capital: (r.capitalCity || '').trim(), lat: num(r.latitude), lon: num(r.longitude) }; }); return o; };
// the newest year that has a value
const wbLatest = (d) => wbRows(d).filter((r) => r && r.value != null).sort((x, y) => String(y.date).localeCompare(String(x.date)))[0] || null;
const flagUrl = (cc, w = 80) => 'https://flagcdn.com/w' + w + '/' + String(cc).toLowerCase() + '.png';
const Flag = ({ cc, width = 40 }) => <img src={flagUrl(cc, width > 40 ? 160 : 80)} alt="" width={width} style={{ borderRadius: 4, marginRight: 10 }} loading="lazy" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />;
function Country({ code }) {
  const base = BY_CODE[String(code).toUpperCase()]; const cc = base ? base.c : '';
  const wb = useData(base ? WB_LIST : ''); const pop = useData(base ? wbInd(cc, 'SP.POP.TOTL') : ''); const area = useData(base ? wbInd(cc, 'AG.SRF.TOTL.K2') : '');
  const wbc = useMemo(() => wbMap(wb.data)[cc] || null, [wb.data, cc]);
  // if World Bank gave no position, ask Open-Meteo for the country's place (only a country-level match is accepted)
  const needGeo = !!base && !wb.loading && !(wbc && wbc.lat != null && wbc.lon != null);
  const geo = useData(needGeo ? geoUrl(base.n) : ''); const geoHit = (geo.data?.results || []).find((r) => r.country_code === cc && /^PCL/.test(r.feature_code || '')) || null;
  const lat = wbc && wbc.lat != null ? wbc.lat : geoHit ? geoHit.latitude : null; const lon = wbc && wbc.lon != null ? wbc.lon : geoHit ? geoHit.longitude : null;
  const pp = wbLatest(pop.data); const ar = wbLatest(area.data);
  const c = base ? { cca2: cc, name: { common: base.n }, region: base.r, subregion: base.s, capital: wbc && wbc.capital ? [wbc.capital] : [], population: pp ? pp.value : null, popYear: pp ? pp.date : '', area: ar ? ar.value : null, latlng: lat != null && lon != null ? [lat, lon] : [] } : null;
  const liveErr = wb.err || pop.err || area.err;
  const name = c?.name?.common;
  const wiki = useData(name ? wikiSummaryUrl(name) : '');
  const ph = useData(name ? wikiSearchUrl(`tourist attractions in ${name}`, 12, 800) : '');
  const spots = wikiList(ph.data).filter((x) => x.thumbnail && !BORING.test(x.title)).slice(0, 8);
  const yr = new Date().getFullYear();
  const hol = useData(c ? `${NAGER}PublicHolidays/${yr}/${enc(cc)}` : '');
  const stats = c ? [['🏛️', 'Capital', c.capital.join(', ') || '—'], ['🧭', 'Region', c.region + ' · ' + c.subregion], ['👥', 'Population' + (c.popYear ? ' (' + c.popYear + ')' : ''), c.population != null ? Number(c.population).toLocaleString() : '—'], ['📐', 'Area', c.area != null ? Number(c.area).toLocaleString() + ' km²' : '—'], ['💱', 'Currency', base.cur.map(([k, n, sym]) => `${n} (${k}${sym ? ' ' + sym : ''})`).join(', ') || '—']] : [];
  if (!base) return <div className="stack"><Head title="Country" back="#/world/explorer" /><Empty title="Country not found" text="This country code is not in the list." /></div>;
  return (
    <div className="stack"><Head title={name} back="#/world/explorer" />
      {liveErr && <div className="pad stack" role="alert"><small className="muted">Live facts (capital, population, area) are not available right now. {liveErr}</small><button className="btn ghost sm" style={{ alignSelf: 'flex-start' }} onClick={() => { wb.retry(); pop.retry(); area.retry(); }}>Try again</button></div>}
      <section className="wt-chero">
        <img className="wt-flagbg" src={flagUrl(cc, 320)} alt="" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} />
        <Pic src={spots[0]?.thumbnail.source} alt={spots[0]?.title || ''} className="fill" emoji="🌍" />
        <div className="wt-shade" />
        <div className="wt-save"><SaveBtn item={{ key: 'c-' + cc, type: 'Country', title: name, to: '#/world/country~' + cc }} /></div>
        <div className="wt-chero-t"><span className="wt-flag" aria-hidden="true">{flagEmoji(cc)}</span><div><h3>{name}</h3><small>{base.s}</small></div></div>
        {spots[0] ? <small className="wt-credit">📷 {spots[0].title}</small> : null}
      </section>
      <section className="card pad stack">
        <div className="wt-stats">{stats.map(([em, l, v]) => <div key={l} className="wt-stat"><span aria-hidden="true">{em}</span><small>{l}</small><b>{v}</b></div>)}</div>
        <Src list="World Bank (capital, population, area) · Unicode CLDR (names, currencies) · UN M49 (regions)" />
        <div className="row gap" style={{ flexWrap: 'wrap' }}><button className="btn ghost sm" onClick={() => go('#/world/weather~' + enc(c.capital[0] || name))}>Weather planner</button><button className="btn ghost sm" onClick={() => go('#/world/docs~' + enc(name))}>Documents guide</button><button className="btn ghost sm" onClick={() => go(`#/world/tour~${enc(name)}`)}>Photo tour</button></div></section>
      {spots.length > 0 && <section className="stack"><h4 className="wt-h">Highlights of {name}</h4>
        <div className="wt-rail">{spots.map((sp, i) => <a key={sp.pageid} className="wt-dest" href={wikiLink(sp.title)} target="_blank" rel="noopener noreferrer"><Pic src={sp.thumbnail.source} grad={i} emoji="📷"><div className="wt-cap"><b>{sp.title}</b></div></Pic></a>)}</div>
        <Src list="Wikipedia — photos belong to their authors; open an article to see the credit" /></section>}
      <section className="card pad"><h4 className="hub-h">About</h4><Status st={wiki} />{wiki.data?.extract && <><p>{wiki.data.extract}</p><Src list={<a href={wiki.data.content_urls?.desktop?.page || wikiLink(name)} target="_blank" rel="noopener noreferrer">Wikipedia ↗</a>} /></>}</section>
      <Map_ lat={lat} lon={lon} span={c.area > 1e6 ? 12 : c.area > 1e5 ? 4 : 1.5} />
      <Weather lat={lat} lon={lon} />
      <section className="card pad"><h4 className="hub-h">Public holidays {yr}</h4><Status st={hol} />{Array.isArray(hol.data) && (hol.data.length === 0 ? <small className="muted">No data for this country.</small> : hol.data.map((h) => <div key={h.date + h.name} className="row gap" style={{ justifyContent: 'space-between', padding: '3px 0' }}><span>{h.localName === h.name ? h.name : `${h.localName} (${h.name})`}</span><small className="muted">{new Date(h.date + 'T00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</small></div>))}<Src list="Nager.Date" /></section>
      <div className="row gap" style={{ flexWrap: 'wrap' }}>{[['Landmarks', 'landmarks'], ['Food', 'food'], ['Culture', 'culture'], ['Festivals', 'festivals']].map(([l, k]) => <button key={k} className="btn ghost sm" onClick={() => go(`#/world/topic~${k}~${enc(name)}`)}>{l} in {name}</button>)}</div>
    </div>
  );
}

// ---------- World Explorer: country list (names come with the app; capitals arrive live from the World Bank) ----------
function Explorer() {
  const wb = useData(WB_LIST); const caps = useMemo(() => wbMap(wb.data), [wb.data]);
  const [q, setQ] = useState(''); const [reg, setReg] = useState('All');
  const list = useMemo(() => { const k = q.trim().toLowerCase(); return COUNTRIES.filter((c) => (reg === 'All' || c.r === reg) && (!k || c.n.toLowerCase().includes(k) || (caps[c.c]?.capital || '').toLowerCase().includes(k))); }, [q, reg, caps]);
  return (
    <div className="stack"><Head title="World Explorer" back="#/world" />
      <input className="input" placeholder="Search country or capital" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search country" />
      <div className="circle-chips">{['All', ...REGIONS].map((r) => <button key={r} className={'chip' + (reg === r ? ' on' : '')} onClick={() => setReg(r)}>{r}</button>)}</div>
      {wb.err && <div className="pad stack" role="alert"><small className="muted">Capitals are not available right now. {wb.err}</small><button className="btn ghost sm" style={{ alignSelf: 'flex-start' }} onClick={wb.retry}>Try again</button></div>}
      <small className="muted pad">{list.length} countries</small>
      {list.map((c) => <button key={c.c} className="card pad set-row" style={{ textAlign: 'left', width: '100%' }} onClick={() => go('#/world/country~' + c.c)}><Flag cc={c.c} /><span className="set-tx"><b>{c.n}</b><small>{caps[c.c]?.capital || c.s} · {c.r}</small></span><span className="hub-cat-go">›</span></button>)}
      <Src list="Unicode CLDR (names) · UN M49 (regions) · World Bank (capitals)" />
    </div>
  );
}

// ---------- City / place page (any place name) ----------
function Place({ name }) {
  const g = useData(geoUrl(name)); const p = g.data?.results?.[0];
  const w = useData(wikiSummaryUrl(name));
  const img = bigThumb(w.data, 800);
  return (
    <div className="stack"><Head title={name} back="#/world/city" />
      <Status st={g} />
      <section className="wt-chero">
        <Pic src={img} alt={w.data?.title || name} className="fill" emoji="🏙️" />
        <div className="wt-shade" />
        <div className="wt-save"><SaveBtn item={{ key: 'p-' + name.toLowerCase(), type: 'Place', title: name, to: '#/world/place~' + enc(name) }} /></div>
        <div className="wt-chero-t"><div><h3>{p?.name || name}</h3>{p ? <small>{[p.admin1, p.country].filter(Boolean).join(', ')}</small> : null}</div></div>
        {img ? <small className="wt-credit">📷 Wikipedia</small> : null}
      </section>
      <section className="card pad stack">
        {p && <div className="wt-stats"><div className="wt-stat"><span aria-hidden="true">👥</span><small>Population</small><b>{p.population ? Number(p.population).toLocaleString() : 'not listed'}</b></div><div className="wt-stat"><span aria-hidden="true">🕒</span><small>Time zone</small><b>{p.timezone}</b></div></div>}
        {w.data?.extract ? <p>{w.data.extract}</p> : w.err ? null : <small className="muted">No article found for this exact name.</small>}
        <Src list={<>Wikipedia · Open-Meteo geocoding{w.data?.content_urls ? <> · <a href={w.data.content_urls.desktop.page} target="_blank" rel="noopener noreferrer">Read more ↗</a></> : null}</>} /></section>
      {p && <Map_ lat={p.latitude} lon={p.longitude} span={0.3} />}
      {p && <Weather lat={p.latitude} lon={p.longitude} />}
      <div className="row gap" style={{ flexWrap: 'wrap' }}><button className="btn ghost sm" onClick={() => go('#/world/nearby~' + enc(name))}>Places nearby</button><button className="btn ghost sm" onClick={() => go('#/world/weather~' + enc(name))}>Weather planner</button><button className="btn ghost sm" onClick={() => go('#/world/topic~food~' + enc(name))}>Food</button><button className="btn ghost sm" onClick={() => go('#/world/tour~' + enc(name))}>Photo tour</button></div>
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
const TOPIC_EM = { landmarks: '🏛️', wonders: '✨', food: '🍜', culture: '🎎', streets: '🛣️', airports: '✈️', railways: '🚆', oceans: '🌊', mountains: '🏔️', festivals: '🎉' };
function Topic({ kind, place }) {
  const T = TOPICS[kind] || TOPICS.landmarks;
  const [p, setP] = useState(place || ''); const [applied, setApplied] = useState(place || '');
  const st = useData(wikiSearchUrl(T.q(applied), 12, 640));
  const items = wikiList(st.data);
  return (
    <div className="stack"><Head title={T.name} back="#/world" />
      {T.ask && <form className="row gap" onSubmit={(e) => { e.preventDefault(); setApplied(p.trim()); }}><input className="input grow" placeholder={T.ask} value={p} onChange={(e) => setP(e.target.value)} aria-label="Place" /><button className="btn primary">Go</button></form>}
      <Status st={st} empty={st.data && !items.length ? <Empty title="Nothing found" text="Try a different place name." /> : null} />
      {items.map((it, n) => <article key={it.pageid} className="card wt-art"><Pic src={it.thumbnail?.source} alt={it.title} grad={n} emoji={TOPIC_EM[kind] || '🖼️'} className="art"><div className="wt-cap"><b>{it.title}</b></div></Pic><div className="pad stack"><small>{it.extract}</small><div className="row gap"><a className="btn ghost sm" href={wikiLink(it.title)} target="_blank" rel="noopener noreferrer">Read on Wikipedia ↗</a><span className="grow" /><SaveBtn item={{ key: 'w-' + it.pageid, type: T.name, title: it.title, url: wikiLink(it.title) }} /></div></div></article>)}
      <Src list="Wikipedia (search results can include related articles; photos belong to their authors)" />
    </div>
  );
}

// ---------- Virtual world tour: a guided slideshow of Wikipedia articles with photos (not 360°) ----------
const TOUR_IDEAS = [['Egypt', '🇪🇬'], ['Japan', '🇯🇵'], ['Italy', '🇮🇹'], ['Bangladesh', '🇧🇩'], ['Peru', '🇵🇪'], ['Turkey', '🇹🇷'], ['Greece', '🇬🇷'], ['Iceland', '🇮🇸']];
function Tour({ initial }) {
  const [place, setPlace] = useState(initial || ''); const [applied, setApplied] = useState(initial || ''); const [i, setI] = useState(0); const [auto, setAuto] = useState(false);
  const st = useData(applied ? wikiSearchUrl(`tourist attractions in ${applied}`, 15, 800) : '');
  const items = wikiList(st.data).filter((x) => x.thumbnail);
  const cur = items[i]; const n = items.length;
  const start = (v) => { const t = v.trim(); setPlace(t); setApplied(t); setI(0); setAuto(false); };
  const touch = useRef(0);
  const prev = () => setI((x) => Math.max(0, x - 1));
  const next = () => setI((x) => Math.min(n - 1, x + 1));
  useEffect(() => { if (!auto || n < 2) return undefined; const t = setInterval(() => setI((x) => (x + 1 < n ? x + 1 : 0)), 6000); return () => clearInterval(t); }, [auto, n]);
  useEffect(() => { const nx = items[i + 1]; if (nx) { const im = new Image(); im.src = nx.thumbnail.source; } }, [i, n]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="stack"><Head title="Virtual World Tour" back="#/world" />
      {!cur && <p className="muted pad">Take a guided tour of a country or city, stop by stop, with photos and facts. This is a photo tour, not 360° street view.</p>}
      <form className="row gap" onSubmit={(e) => { e.preventDefault(); start(place); }}><input className="input grow" placeholder="Where to? For example Egypt" value={place} onChange={(e) => setPlace(e.target.value)} aria-label="Tour place" /><button className="btn primary" disabled={place.trim().length < 2}>Start tour</button></form>
      {!applied && <><h4 className="wt-h">Or pick a destination</h4><div className="wt-ideas">{TOUR_IDEAS.map(([t, f]) => <button key={t} className="wt-idea" onClick={() => start(t)}><span aria-hidden="true">{f}</span>{t}</button>)}</div></>}
      {applied && st.loading && <div className="wt-tour wt-skel" aria-hidden="true" />}
      <Status st={st} empty={applied && st.data && !items.length ? <Empty title="No tour found" text="Try a bigger place name." /> : null} />
      {cur && <>
        <article className="wt-tour" onTouchStart={(e) => { touch.current = e.touches[0].clientX; }} onTouchEnd={(e) => { const dx = e.changedTouches[0].clientX - touch.current; if (dx > 55) prev(); else if (dx < -55) next(); }}>
          <div className="wt-seg">{items.map((x, k) => <span key={x.pageid} className={k < i ? 'done' : k === i ? 'cur' : ''} />)}</div>
          <Pic key={cur.pageid} src={cur.thumbnail.source} alt={cur.title} className="fill" emoji="🧭" />
          <div className="wt-shade" />
          <button className="wt-nav l" aria-label="Previous stop" disabled={i === 0} onClick={prev}>‹</button>
          <button className="wt-nav r" aria-label="Next stop" disabled={i >= n - 1} onClick={next}>›</button>
          <div className="wt-tour-t"><small>Stop {i + 1} of {n}</small><h3>{cur.title}</h3></div>
        </article>
        <section className="card pad stack"><p>{cur.extract}</p>
          <div className="row gap"><button className="btn ghost" disabled={i === 0} onClick={prev}>← Previous</button><button className="btn ghost sm" onClick={() => setAuto(!auto)} aria-pressed={auto}>{auto ? '⏸ Pause' : '▶ Auto-play'}</button><span className="grow" /><button className="btn primary" disabled={i >= n - 1} onClick={next}>Next →</button></div>
          <div className="row gap"><a href={wikiLink(cur.title)} target="_blank" rel="noopener noreferrer" className="btn ghost sm">Read more ↗</a><span className="grow" /><SaveBtn item={{ key: 'w-' + cur.pageid, type: 'Tour stop', title: cur.title, url: wikiLink(cur.title) }} /></div></section>
      </>}
      <Src list="Wikipedia — photos belong to their authors; open “Read more” to see the credit" />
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
  const cs = useData(NAGER + 'AvailableCountries');
  const avail = Array.isArray(cs.data) ? cs.data.filter((x) => x && x.countryCode && x.name) : []; // only countries the holiday service really lists; otherwise the built-in list
  const [cc, setCc] = useState('BD'); const [yr, setYr] = useState(new Date().getFullYear());
  const st = useData(`${NAGER}PublicHolidays/${yr}/${cc}`);
  return (
    <div className="stack"><Head title="World Festival Calendar" back="#/world" />
      <p className="muted pad">Public holidays and national celebrations by country. Religious festivals that are not public holidays may not be listed.</p>
      <div className="row gap"><select className="input grow" value={cc} onChange={(e) => setCc(e.target.value)} aria-label="Country">{(avail.length ? avail : COUNTRIES.map((x) => ({ countryCode: x.c, name: x.n }))).map((c) => <option key={c.countryCode} value={c.countryCode}>{c.name}</option>)}</select><select className="input" value={yr} onChange={(e) => setYr(Number(e.target.value))} aria-label="Year">{[yr - 1, yr, yr + 1].filter((v, i, a) => a.indexOf(v) === i).map((v) => <option key={v}>{v}</option>)}</select></div>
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
  const rateSt = useData(conv && t && conv !== t.cur ? `${FRANK}base=${enc(t.cur)}&symbols=${enc(conv)}` : '');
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
// [route, name, about, icon, Wikipedia article whose photo decorates the tile]
const MODS = [
  ['explorer', 'World Explorer', 'All countries with facts, maps and weather', '🌍', 'Earth'], ['city', 'City Explorer', 'Search any city', '🏙️', 'Burj Khalifa'], ['topic~landmarks', 'Landmarks', 'Famous places', '🏛️', 'Colosseum'], ['tour', 'Virtual World Tour', 'Guided photo tour', '🧭', 'Machu Picchu'],
  ['topic~wonders', 'World Wonders', 'Wonders of the world', '✨', 'Great Pyramid of Giza'], ['topic~food', 'World Food', 'Dishes and cuisines', '🍜', 'Sushi'], ['topic~culture', 'Culture Guide', 'Traditions and customs', '🎎', 'Holi'], ['map', 'World Map', 'Pan and zoom the world', '🗺️', 'Globe'],
  ['trips', 'Travel Planner', 'Itinerary, budget, documents', '📅', 'Santorini'], ['journal', 'Travel Journal', 'Memories and story map', '📖', 'Lake Bled'], ['topic~streets', 'Streets', 'Famous streets', '🛣️', 'Champs-Élysées'], ['topic~airports', 'Airports', 'Airports of the world', '✈️', 'Airport'],
  ['topic~railways', 'Railways', 'Train lines and journeys', '🚆', 'Glacier Express'], ['topic~oceans', 'Oceans', 'Seas and oceans', '🌊', 'Great Barrier Reef'], ['topic~mountains', 'Mountains', 'Peaks and ranges', '🏔️', 'Mount Everest'], ['calendar', 'Festival Calendar', 'Holidays by country', '🎉', 'Diwali'],
  ['trips', 'Travel Budget', 'Budget and expenses inside a trip', '💰', 'Bali'], ['docs', 'Travel Documents', 'Checklist, no invented rules', '🛂', 'Passport'], ['weather', 'Travel Weather', 'Forecast or last year’s weather', '⛅', 'Rainbow'], ['journal', 'Story Map', 'Your memories on a map', '📍', 'Petra'],
  ['trips', 'Travel Companion', 'One place for your trip', '🧳', 'Backpacking (travel)'], ['nearby', 'Local Discovery', 'Places near a city', '🔎', 'Hagia Sophia'], ['saved', 'Saved', 'Your saved destinations', '⭐', 'Cappadocia'],
];
// the same 23 modules, shown in four groups (numbers are positions in MODS)
const GROUPS = [['Discover the world', [0, 1, 2, 3, 4, 5, 6, 7]], ['Nature & journeys', [10, 11, 12, 13, 14]], ['Plan your trip', [8, 16, 20, 17, 18, 15, 21]], ['Your memories', [9, 19, 22]]];
// [photo article, country, ISO code, landmark label] — each opens that country's page
const DEST = [
  ['Machu Picchu', 'Peru', 'PE', 'Machu Picchu'], ['Mount Fuji', 'Japan', 'JP', 'Mount Fuji'], ['Great Pyramid of Giza', 'Egypt', 'EG', 'Pyramids of Giza'], ['Eiffel Tower', 'France', 'FR', 'Eiffel Tower'],
  ['Santorini', 'Greece', 'GR', 'Santorini'], ['Taj Mahal', 'India', 'IN', 'Taj Mahal'], ['Cox\'s Bazar', 'Bangladesh', 'BD', 'Cox’s Bazar'], ['Petra', 'Jordan', 'JO', 'Petra'],
  ['Hagia Sophia', 'Turkey', 'TR', 'Hagia Sophia'], ['Matterhorn', 'Switzerland', 'CH', 'Matterhorn'], ['Colosseum', 'Italy', 'IT', 'Colosseum'], ['Great Wall of China', 'China', 'CN', 'Great Wall'],
  ['Sydney Opera House', 'Australia', 'AU', 'Sydney Opera House'], ['Angkor Wat', 'Cambodia', 'KH', 'Angkor Wat'],
];
const DEST_TITLES = DEST.map((d) => d[0]);
const MOD_TITLES = [...new Set([...DEST_TITLES, ...MODS.map((m) => m[4])])];
const reduced = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };

function Hero({ pics }) {
  const withPic = DEST.filter((d) => pics[d[0]]); const list = withPic.length ? withPic : DEST;
  const [i, setI] = useState(0);
  const k = i % list.length; const d = list[k];
  useEffect(() => { if (list.length < 2 || reduced()) return undefined; const t = setInterval(() => { if (!document.hidden) setI((x) => x + 1); }, 5500); return () => clearInterval(t); }, [list.length]);
  useEffect(() => { const nx = list[(k + 1) % list.length]; if (nx && pics[nx[0]]) { const im = new Image(); im.src = pics[nx[0]]; } }, [k, list.length]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section className="wt-hero" aria-label="Featured destinations">
      <Pic key={d[0]} src={pics[d[0]]} alt={d[3]} className="fill" emoji="🌍" />
      <div className="wt-shade" />
      <span className="wt-badge">🌍 World Tour</span>
      <div className="wt-hero-b">
        <h2>Explore the world</h2>
        <button className="wt-pill" onClick={() => go('#/world/country~' + d[2])}>{flagEmoji(d[2])} {d[3]} · {d[1]} →</button>
        <div className="wt-dots">{list.slice(0, 8).map((x, j) => <button key={x[0]} aria-label={'Show ' + x[3]} className={j === k % 8 ? 'on' : ''} onClick={() => setI(j)} />)}</div>
      </div>
    </section>
  );
}
function WorldMap() {
  const [q, setQ] = useState(''); const [pt, setPt] = useState({ lat: 20, lon: 10, span: 60 });
  const find = async (e) => { e.preventDefault(); try { const j = await getJson(geoUrl(q.trim())); const r = j.results?.[0]; if (!r) return toast('Place not found'); setPt({ lat: r.latitude, lon: r.longitude, span: 0.8 }); } catch (x) { toast(x.message); } };
  return <div className="stack"><Head title="World Map Explorer" back="#/world" /><form className="row gap" onSubmit={find}><input className="input grow" placeholder="Search a place on the map" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Place" /><button className="btn primary" disabled={q.trim().length < 2}>Go</button></form><Map_ lat={pt.lat} lon={pt.lon} span={pt.span} /></div>;
}
function Home() {
  const big = useThumbs(DEST_TITLES, 960); const small = useThumbs(MOD_TITLES, 480);
  const [q, setQ] = useState('');
  return (
    <div className="stack"><Head title="World Tour" />
      <Hero pics={big} />
      <form className="row gap" onSubmit={(e) => { e.preventDefault(); if (q.trim().length > 1) go('#/world/place~' + enc(q.trim())); }}><input className="input grow" placeholder="Where to? Type a city or place" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search a place" /><button className="btn primary" disabled={q.trim().length < 2}>Go</button></form>
      <section className="stack"><h4 className="wt-h">Popular destinations</h4>
        <div className="wt-rail">{DEST.map((d, i) => <button key={d[0]} className="wt-dest" onClick={() => go('#/world/country~' + d[2])}><Pic src={small[d[0]]} alt={d[3]} grad={i} emoji={flagEmoji(d[2])}><div className="wt-cap"><b>{flagEmoji(d[2])} {d[1]}</b><small>{d[3]}</small></div></Pic></button>)}</div></section>
      {GROUPS.map(([title, idx]) => <section key={title} className="stack"><h4 className="wt-h">{title}</h4>
        <div className="wt-grid">{idx.map((n) => { const [to, name, about, em, ph] = MODS[n]; return <button key={n} className="wt-tile" onClick={() => go('#/world/' + to)}><Pic src={small[ph]} grad={n} emoji={em}><span className="wt-tile-em" aria-hidden="true">{em}</span><span className="wt-cap"><b>{name}</b><small>{about}</small></span></Pic></button>; })}</div></section>)}
      <section className="card pad"><p className="muted">Countries, cities, landmarks, food, culture, maps, weather, holidays and a full trip planner. Facts and photos come live from Wikipedia, REST Countries, Open-Meteo, Nager.Date and OpenStreetMap, with the source shown. You need internet. Photos belong to their authors.</p></section>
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
    case 'tour': return <Tour initial={dec(a)} key={a} />;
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
