// FB-style "About" sections (work & education history, places, links, family, life events ...).
// Stored in profile_extra (one JSON per person, v64). Others read it through get_profile_extra(), which applies the per-section privacy on the server.
import { useEffect, useState } from 'react';
import { Sheet, toast } from './ui.jsx';
import { openExternal } from './linksafe.js';
import * as api from './profileApi.js';

// field = [key, label, max length, kind]; a group is either `single` (fields stored once) or a repeating list of rows (`max` rows)
export const SECTIONS = [
  { key: 'workedu', title: 'Work & education history', def: 'public', hint: 'Add where you worked and studied.', groups: [
    { k: 'work', label: 'Work', add: 'Add a workplace', max: 5, fields: [['title', 'Position', 60], ['company', 'Company', 60], ['from', 'From (year)', 4, 'year'], ['to', 'To (year, empty = still there)', 4, 'year']] },
    { k: 'school', label: 'Education', add: 'Add a school', max: 5, fields: [['school', 'School or university', 80], ['study', 'Field or degree', 60], ['from', 'From (year)', 4, 'year'], ['to', 'To (year)', 4, 'year']] },
  ] },
  { key: 'places', title: 'Places lived', def: 'public', hint: 'Add the cities where you have lived.', groups: [
    { k: 'list', label: 'Place', add: 'Add a place', max: 6, fields: [['city', 'City or town', 60], ['country', 'Country', 40], ['from', 'From (year)', 4, 'year'], ['to', 'To (year)', 4, 'year']] },
  ] },
  { key: 'more', title: 'About you', def: 'public', hint: 'Nickname, languages, interests and a favourite quote.', groups: [
    { k: '', single: true, fields: [['nick', 'Nickname', 40], ['pronouns', 'Pronouns', 30], ['languages', 'Languages (separate with commas)', 100], ['interests', 'Interests (separate with commas)', 200], ['quote', 'Favourite quote', 200]] },
  ] },
  { key: 'contact', title: 'Contact & links', def: 'me', hint: 'A contact email and links to your other pages. Only you can see this until you change it.', groups: [
    { k: '', single: true, fields: [['email', 'Contact email', 80, 'email']] },
    { k: 'links', label: 'Link', add: 'Add a link', max: 5, fields: [['label', 'Name (e.g. YouTube)', 30], ['url', 'Address (https://…)', 120, 'url']] },
  ] },
  { key: 'family', title: 'Family', def: 'friends', hint: 'Add family members (only you decide who sees this).', groups: [
    { k: 'list', label: 'Family member', add: 'Add a family member', max: 6, fields: [['name', 'Name', 60], ['rel', 'Relation (e.g. Sister)', 30]] },
  ] },
  { key: 'life', title: 'Life events', def: 'public', hint: 'Moments you want to remember: a new job, a move, a graduation.', groups: [
    { k: 'list', label: 'Event', add: 'Add a life event', max: 10, fields: [['year', 'Year', 4, 'year'], ['title', 'What happened', 100]] },
  ] },
];

const arr = (x) => (Array.isArray(x) ? x : []);
const str = (x) => (typeof x === 'string' ? x : '');
const yrs = (a, b, open) => { a = str(a); b = str(b); return a ? ' · ' + a + '–' + (b || (open ? 'Present' : '')) : b ? ' · until ' + b : ''; };
const isWeb = (u) => /^https?:\/\//i.test(str(u));

// what the card shows: [label, value, href?]
export function linesOf(sec, val) {
  const v = val && typeof val === 'object' ? val : {};
  const out = [];
  if (sec.key === 'workedu') {
    arr(v.work).forEach((w) => { const t = [str(w.title), str(w.company) && (str(w.title) ? 'at ' : '') + str(w.company)].filter(Boolean).join(' '); if (t) out.push(['Work', t + yrs(w.from, w.to, true)]); });
    arr(v.school).forEach((w) => { const t = [str(w.study), str(w.school) && (str(w.study) ? 'at ' : '') + str(w.school)].filter(Boolean).join(' '); if (t) out.push(['Education', t + yrs(w.from, w.to, false)]); });
  } else if (sec.key === 'places') {
    arr(v.list).forEach((p) => { const t = [str(p.city), str(p.country)].filter(Boolean).join(', '); if (t) out.push(['Lived in', t + yrs(p.from, p.to, true)]); });
  } else if (sec.key === 'more') {
    [['nick', 'Nickname'], ['pronouns', 'Pronouns'], ['languages', 'Languages'], ['interests', 'Interests'], ['quote', 'Favourite quote']].forEach(([k, l]) => { if (str(v[k])) out.push([l, str(v[k])]); });
  } else if (sec.key === 'contact') {
    if (str(v.email)) out.push(['Email', str(v.email)]);
    arr(v.links).forEach((l) => { if (str(l.url)) out.push([str(l.label) || 'Link', str(l.url).replace(/^https?:\/\//i, ''), isWeb(l.url) ? str(l.url) : '']); });
  } else if (sec.key === 'family') {
    arr(v.list).forEach((f) => { if (str(f.name)) out.push([str(f.rel) || 'Family', str(f.name)]); });
  } else if (sec.key === 'life') {
    arr(v.list).slice().sort((a, b) => Number(str(b.year) || 0) - Number(str(a.year) || 0)).forEach((e) => { if (str(e.title)) out.push([str(e.year) || 'Event', str(e.title)]); });
  }
  return out;
}

// turn what was typed into clean data (trimmed, empty rows dropped, years / links / e-mail checked)
export function cleanSection(sec, val) {
  const errs = []; const out = {}; const thisYear = new Date().getFullYear();
  const cleanRow = (g, row) => {
    const o = {};
    g.fields.forEach(([k, label, max, kind]) => {
      let x = str(row?.[k]).trim().slice(0, max);
      if (x && kind === 'year' && !(/^(19|20)\d{2}$/.test(x) && Number(x) <= thisYear + 10)) errs.push(label.replace(/ \(.*$/, '') + ' must be a year like 2019.');
      if (x && kind === 'url') { const w = api.cleanWebsite(x); if (w === null) errs.push('"' + x + '" is not a valid web address.'); else x = w; }
      if (x && kind === 'email' && !/^\S+@\S+\.\S+$/.test(x)) errs.push('Enter a valid contact email.');
      if (x) o[k] = x;
    });
    return o;
  };
  sec.groups.forEach((g) => {
    if (g.single) Object.assign(out, cleanRow(g, val || {}));
    else out[g.k] = arr(val?.[g.k]).map((r) => cleanRow(g, r)).filter((o) => Object.keys(o).length).slice(0, g.max);
  });
  return { data: out, errs: [...new Set(errs)] };
}

function SectionEditor({ sec, value, level, onSave, onClose }) {
  const [v, setV] = useState(() => JSON.parse(JSON.stringify(value && typeof value === 'object' ? value : {})));
  const [lvl, setLvl] = useState(level);
  const [busy, setBusy] = useState(false);
  const setSingle = (k, x) => setV((o) => ({ ...o, [k]: x }));
  const setRow = (gk, i, k, x) => setV((o) => { const rows = arr(o[gk]).map((r) => ({ ...r })); rows[i] = { ...(rows[i] || {}), [k]: x }; return { ...o, [gk]: rows }; });
  const addRow = (g) => setV((o) => ({ ...o, [g.k]: [...arr(o[g.k]), {}] }));
  const delRow = (gk, i) => setV((o) => ({ ...o, [gk]: arr(o[gk]).filter((_, j) => j !== i) }));
  const input = (id, f, value, onChange) => <input id={id} className="input" maxLength={f[2]} inputMode={f[3] === 'year' ? 'numeric' : f[3] === 'url' ? 'url' : f[3] === 'email' ? 'email' : undefined} autoCapitalize={f[3] === 'url' || f[3] === 'email' ? 'none' : undefined} value={value} onChange={(e) => onChange(f[3] === 'year' ? e.target.value.replace(/\D/g, '') : e.target.value)} />;
  const save = async () => {
    const { data, errs } = cleanSection(sec, v);
    if (errs.length) return toast(errs[0]);
    setBusy(true);
    try { await onSave(data, lvl); toast('Saved.'); onClose(); } catch (e) { toast('Could not save: ' + e.message); setBusy(false); }
  };
  return (
    <Sheet title={sec.title} onClose={onClose}>
      {sec.groups.map((g, gi) => g.single ? (
        <div key={gi}>{g.fields.map((f) => <div className="fld" key={f[0]}><label htmlFor={'x_' + f[0]}>{f[1]}</label>{input('x_' + f[0], f, str(v[f[0]]), (x) => setSingle(f[0], x))}</div>)}</div>
      ) : (
        <div key={gi}>
          <b>{g.label === 'Work' ? 'Work' : g.label === 'Education' ? 'Education' : g.label + 's'}</b>
          {arr(v[g.k]).map((row, i) => (
            <div className="card pad" key={i} style={{ marginTop: 8 }}>
              {g.fields.map((f) => <div className="fld" key={f[0]}><label htmlFor={`x_${g.k}_${i}_${f[0]}`}>{f[1]}</label>{input(`x_${g.k}_${i}_${f[0]}`, f, str(row[f[0]]), (x) => setRow(g.k, i, f[0], x))}</div>)}
              <button className="btn ghost sm danger" onClick={() => delRow(g.k, i)}>Remove</button>
            </div>
          ))}
          {arr(v[g.k]).length < g.max && <button className="btn ghost" style={{ marginTop: 8 }} onClick={() => addRow(g)}>+ {g.add}</button>}
        </div>
      ))}
      <label htmlFor="x_vis">Who can see this section</label>
      <select id="x_vis" className="input" value={lvl} onChange={(e) => setLvl(e.target.value)}>{api.VIS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
      <button className="btn primary big" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save'}</button>
    </Sheet>
  );
}

// the cards under the basic "About" card. own = my profile (can edit); asMode = "View as" preview ('public' | 'friend')
export function AboutExtra({ id, meId, own, online, asMode }) {
  const [x, setX] = useState(undefined); // undefined = loading, null = nothing saved
  const [edit, setEdit] = useState(null);
  useEffect(() => { if (!online) return undefined; let on = true; api.loadExtra(id).then((r) => on && setX(r)).catch(() => on && setX(null)); return () => { on = false; }; }, [id, online]);
  if (!online || x === undefined) return null;
  const data = (x && x.data) || {}; const vis = (x && x.vis) || {};
  const visible = (sec) => {
    if (!own || !asMode) return true;
    const lvl = vis[sec.key] || sec.def;
    return asMode === 'public' ? lvl === 'public' : lvl === 'public' || lvl === 'friends';
  };
  const save = (sec) => async (val, lvl) => {
    const nd = { ...data, [sec.key]: val }; const nv = { ...vis, [sec.key]: lvl };
    await api.saveExtra(meId, nd, nv); setX({ data: nd, vis: nv });
  };
  const VL = Object.fromEntries(api.VIS);
  return (
    <>
      {SECTIONS.map((sec) => {
        if (!visible(sec)) return null;
        const lines = linesOf(sec, data[sec.key]);
        if (!lines.length && !(own && !asMode)) return null;
        return (
          <div className="card pad pv2-about" key={sec.key}>
            <div className="row between"><b>{sec.title}</b>{own && !asMode && <button className="btn ghost sm" onClick={() => setEdit(sec)}>{lines.length ? 'Edit' : 'Add'}</button>}</div>
            {own && !asMode && <small className="muted">Visible to: {VL[vis[sec.key] || sec.def]}</small>}
            {lines.length ? lines.map(([k, v, href], i) => (
              <p key={sec.key + i} className="pv2-row"><span className="muted">{k}</span>{href ? <a href={href} target="_blank" rel="noopener noreferrer nofollow" onClick={(e) => { e.preventDefault(); openExternal(href); }}>{v}</a> : <b>{v}</b>}</p>
            )) : <p className="muted">{sec.hint}</p>}
          </div>
        );
      })}
      {edit && <SectionEditor sec={edit} value={data[edit.key]} level={vis[edit.key] || edit.def} onSave={save(edit)} onClose={() => setEdit(null)} />}
    </>
  );
}
