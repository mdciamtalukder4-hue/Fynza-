import { useState } from 'react';
import { Sheet, Avatar, toast, Empty } from './ui.jsx';

const Head = ({ title }) => <div className="page-head"><button className="icon-btn" aria-label="Back" onClick={() => window.history.back()}>←</button><h1>{title}</h1><div /></div>;
import { useStore, me, mySettings, updateSettings } from './store.js';

const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
export const circlesOf = (s) => mySettings(s).circles || [];
export const collectionsOf = (s) => mySettings(s).collections || [];
export const saveCircles = (list) => updateSettings({ circles: list.slice(0, 12) });
export const saveCollections = (list) => updateSettings({ collections: list.slice(0, 20) });

/** Private friend circles (and Favorites). Only you can see them. Used to filter your feed. */
export function CirclesSheet({ onClose }) {
  const s = useStore(); const user = me(s);
  const circles = circlesOf(s);
  const [name, setName] = useState(''); const [open, setOpen] = useState('');
  const people = [...new Set([...s.friends.filter(([a, b]) => a === user.id || b === user.id).map(([a, b]) => (a === user.id ? b : a)), ...s.follows.filter(([a]) => a === user.id).map(([, b]) => b)])].map((id) => s.users[id]).filter(Boolean);
  const add = () => { const n = name.trim().slice(0, 30); if (!n) return; if (circles.some((c) => c.name.toLowerCase() === n.toLowerCase())) return toast('You already have a circle with that name.'); saveCircles([...circles, { id: uid(), name: n, members: [] }]); setName(''); };
  const toggle = (c, id) => saveCircles(circles.map((x) => (x.id === c.id ? { ...x, members: x.members.includes(id) ? x.members.filter((m) => m !== id) : [...x.members, id].slice(0, 60) } : x)));
  const del = (c) => { if (window.confirm('Delete the circle "' + c.name + '"? The people stay your friends.')) saveCircles(circles.filter((x) => x.id !== c.id)); };
  return (
    <Sheet title="My circles" onClose={onClose}>
      <p className="muted">Circles are private groups of your friends and people you follow, like Favorites, Family or Work. Only you can see them. Pick a circle above your feed to see only those people.</p>
      <div className="row gap"><input className="input grow" maxLength={30} placeholder="New circle name" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} /><button className="btn primary" onClick={add}>Create</button></div>
      {!circles.length && <button className="btn ghost" onClick={() => saveCircles([{ id: uid(), name: 'Favorites', members: [] }])}>Create "Favorites"</button>}
      {circles.map((c) => (
        <section className="card pad" key={c.id}>
          <div className="row gap"><b className="grow">{c.name} <small className="muted">· {c.members.length}</small></b><button className="btn ghost sm" onClick={() => setOpen(open === c.id ? '' : c.id)}>{open === c.id ? 'Done' : 'Edit people'}</button><button className="btn ghost sm danger" onClick={() => del(c)}>Delete</button></div>
          {open === c.id && (people.length ? people.map((u) => <label className="person" key={u.id}><input type="checkbox" checked={c.members.includes(u.id)} onChange={() => toggle(c, u.id)} /><Avatar user={u} size={34} /><b className="grow">{u.name}</b></label>) : <p className="muted">Add friends or follow people first.</p>)}
        </section>
      ))}
    </Sheet>
  );
}

/** Add a post to personal collections (private). */
export function CollectionSheet({ postId, onClose }) {
  const s = useStore();
  const cols = collectionsOf(s);
  const [name, setName] = useState('');
  const toggle = (c) => saveCollections(cols.map((x) => (x.id === c.id ? { ...x, posts: x.posts.includes(postId) ? x.posts.filter((p) => p !== postId) : [postId, ...x.posts].slice(0, 150) } : x)));
  const add = () => { const n = name.trim().slice(0, 30); if (!n) return; saveCollections([...cols, { id: uid(), name: n, posts: [postId] }]); setName(''); toast('Added to "' + n + '".'); };
  return (
    <Sheet title="Save to collection" onClose={onClose}>
      <p className="muted">Collections are private. Only you can see them.</p>
      {cols.map((c) => <label className="person" key={c.id}><input type="checkbox" checked={c.posts.includes(postId)} onChange={() => toggle(c)} /><b className="grow">{c.name}</b><small className="muted">{c.posts.length}</small></label>)}
      <div className="row gap"><input className="input grow" maxLength={30} placeholder="New collection" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} /><button className="btn primary" onClick={add}>Create</button></div>
    </Sheet>
  );
}

export const draftsOf = (s) => mySettings(s).drafts || [];
export const saveDrafts = (list) => updateSettings({ drafts: list.slice(0, 20) });
/** Text drafts, synced with your account. */
export const templatesOf = (s) => mySettings(s).templates || [];
export function DraftsSheet({ onPick, onClose }) {
  const s = useStore(); const drafts = draftsOf(s); const tpls = templatesOf(s);
  return (
    <Sheet title="Drafts and templates" onClose={onClose}>
      {!drafts.length && <p className="muted">No drafts. Write a post, then tap Save draft.</p>}
      {drafts.map((d) => <div className="person" key={d.id}><div className="grow"><span>{d.text.slice(0, 90)}</span><small className="muted">{new Date(d.t).toLocaleString()}</small></div><button className="btn ghost sm" onClick={() => { onPick(d); }}>Use</button><button className="btn ghost sm" onClick={() => { updateSettings({ templates: [newDraft(d.text), ...tpls].slice(0, 15) }); toast('Saved as a template.'); }}>Template</button><button className="btn ghost sm danger" onClick={() => saveDrafts(drafts.filter((x) => x.id !== d.id))}>Delete</button></div>)}
      {tpls.length > 0 && <><b>Templates</b><p className="muted">Reusable texts. Tap Insert to start a post from one.</p></>}
      {tpls.map((d) => <div className="person" key={d.id}><span className="grow">{d.text.slice(0, 90)}</span><button className="btn ghost sm" onClick={() => onPick({ ...d, keep: true })}>Insert</button><button className="btn ghost sm danger" onClick={() => updateSettings({ templates: tpls.filter((x) => x.id !== d.id) })}>Delete</button></div>)}
    </Sheet>
  );
}
export const newDraft = (text) => ({ id: uid(), text: text.slice(0, 2000), t: Date.now() });

/** Media library: all your own photos and videos, searchable, with albums (private collections). */
export function MediaLibrary() {
  const s = useStore(); const user = me(s);
  const [tab, setTab] = useState('all'); const [q, setQ] = useState(''); const [pick, setPick] = useState(''); const [album, setAlbum] = useState('');
  const cols = collectionsOf(s);
  const all = s.posts.filter((p) => p.author === user.id && (p.img || p.videoUrl) && !p.groupId).sort((a, b) => b.time - a.time);
  const alb = cols.find((c) => c.id === album);
  const list = all.filter((p) => (tab === 'all' || (tab === 'photos' && p.img) || (tab === 'videos' && p.videoUrl) || (tab === 'albums' && alb && alb.posts.includes(p.id))) && (!q.trim() || (p.text || '').toLowerCase().includes(q.trim().toLowerCase())));
  return (
    <div className="stack">
      <Head title="Media library" />
      <div className="circle-chips">{[['all', 'All'], ['photos', 'Photos'], ['videos', 'Videos'], ['albums', 'Albums']].map(([k, l]) => <button key={k} className={'chip' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{l}</button>)}</div>
      {tab === 'albums' && <div className="circle-chips">{cols.map((c) => <button key={c.id} className={'chip' + (album === c.id ? ' on' : '')} onClick={() => setAlbum(c.id)}>{c.name}</button>)}{!cols.length && <small className="muted">No albums yet. Tap a picture's ＋ to create one.</small>}</div>}
      <input className="input" type="search" aria-label="Search your media by caption" placeholder="Search your media by caption" value={q} onChange={(e) => setQ(e.target.value)} />
      {!list.length ? <Empty title="No media" text={all.length ? 'Nothing matches.' : 'Photos and videos you post will appear here.'} /> : (
        <div className="media-grid">{list.map((p) => <div className="media-tile" key={p.id}>
          <a href={'#/post/' + p.id} aria-label="Open post">{p.img ? <img src={p.img} alt={p.alt || p.text || 'Your photo'} loading="lazy" /> : <video src={p.videoUrl} preload="metadata" muted playsInline />}</a>
          {p.videoUrl && <i className="vbadge">▶</i>}
          <button className="icon-btn mt-add" aria-label="Add to album" onClick={() => setPick(p.id)}>＋</button>
        </div>)}</div>
      )}
      {pick && <CollectionSheet postId={pick} onClose={() => setPick('')} />}
    </div>
  );
}
