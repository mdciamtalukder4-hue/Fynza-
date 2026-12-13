import { useCallback, useEffect, useRef, useState } from 'react';
import { useStore, me } from './store.js';
import { Avatar, Empty, toast, go } from './ui.jsx';
import * as api from './cloud.js';

const Head = ({ title }) => <div className="page-head"><button className="icon-btn" aria-label="Back" onClick={() => window.history.back()}>←</button><h1>{title}</h1><div /></div>;

// ---------- list: my rooms, public rooms, create, join by code ----------
export function StudyRooms() {
  const s = useStore(); const user = me(s);
  const [mine, setMine] = useState(null); const [pub, setPub] = useState([]);
  const [name, setName] = useState(''); const [topic, setTopic] = useState(''); const [isPub, setIsPub] = useState(false);
  const [code, setCode] = useState(''); const [busy, setBusy] = useState(false);
  const load = useCallback(() => { api.myStudyRooms().then(setMine).catch(() => setMine([])); api.publicStudyRooms().then(setPub).catch(() => setPub([])); }, []);
  useEffect(() => { if (user?.cloud) load(); }, [user?.cloud, load]);
  if (!user?.cloud) return <div className="stack"><Head title="Study rooms" /><Empty title="Online account needed" text="Study rooms are shared with other people, so they need an online FYNZA account." /></div>;
  const create = async (e) => { e.preventDefault(); if (busy) return; setBusy(true); try { const id = await api.createStudyRoom(name, topic, isPub); go('#/room/' + id); } catch (x) { toast(x.message); } setBusy(false); };
  const join = async (e) => { e.preventDefault(); if (busy || !code.trim()) return; setBusy(true); try { const id = await api.joinStudyRoom(code); go('#/room/' + id); } catch (x) { toast(x.message); } setBusy(false); };
  const joinPub = async (id) => { try { await api.joinStudyRoom('', id); go('#/room/' + id); } catch (x) { toast(x.message); } };
  const mineIds = (mine || []).map((r) => r.id);
  return (
    <div className="stack">
      <Head title="Study rooms" />
      <p className="muted pad">Study together. Everyone in a room sees who is focusing, and you can chat. Only people in the room can see it.</p>
      <section className="card pad"><h4 className="hub-h">My rooms</h4>
        {mine === null ? <small className="muted">Loading…</small> : mine.length === 0 ? <small className="muted">You are not in any room yet.</small> : mine.map((r) => <button key={r.id} className="set-row" onClick={() => go('#/room/' + r.id)}><span className="set-tx"><b>{r.name}</b><small>{r.topic || 'No topic'} · {r.members} {Number(r.members) === 1 ? 'person' : 'people'}{r.is_public ? ' · Public' : ' · Private'}</small></span><span className="hub-cat-go">›</span></button>)}
      </section>
      <form className="card pad stack" onSubmit={create}><h4 className="hub-h">Create a room</h4>
        <input className="input" placeholder="Room name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} aria-label="Room name" />
        <input className="input" placeholder="Topic (optional), for example Physics" maxLength={80} value={topic} onChange={(e) => setTopic(e.target.value)} aria-label="Topic" />
        <label className="row gap"><input type="checkbox" checked={isPub} onChange={(e) => setIsPub(e.target.checked)} /> <span>Public: anyone can find and join it</span></label>
        <small className="muted">Private rooms can only be joined with the 6-letter code. Up to 30 people per room, up to 5 rooms owned by you.</small>
        <button className="btn primary" disabled={busy || name.trim().length < 2}>Create room</button></form>
      <form className="card pad stack" onSubmit={join}><h4 className="hub-h">Join with a code</h4>
        <div className="row gap"><input className="input grow" placeholder="6-letter code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} aria-label="Room code" /><button className="btn primary" disabled={busy || code.trim().length < 6}>Join</button></div></form>
      <section className="card pad"><h4 className="hub-h">Public rooms</h4>
        {pub.filter((r) => !mineIds.includes(r.id)).length === 0 ? <small className="muted">No public rooms to join right now.</small> : pub.filter((r) => !mineIds.includes(r.id)).map((r) => <div key={r.id} className="person"><div className="grow"><b>{r.name}</b><small className="muted" style={{ display: 'block' }}>{r.topic || 'No topic'} · {r.members} {Number(r.members) === 1 ? 'person' : 'people'}</small></div><button className="btn ghost sm" onClick={() => joinPub(r.id)}>Join</button></div>)}
      </section>
    </div>
  );
}

const leftMin = (p, now) => (p.status === 'focus' ? Math.max(0, Math.ceil((new Date(p.status_at).getTime() + p.focus_min * 60000 - now) / 60000)) : 0);

// ---------- one room ----------
export function StudyRoom({ id }) {
  const s = useStore(); const user = me(s);
  const [people, setPeople] = useState(null); const [msgs, setMsgs] = useState([]); const [info, setInfo] = useState(null);
  const [text, setText] = useState(''); const [now, setNow] = useState(Date.now()); const [err, setErr] = useState('');
  const box = useRef(null);
  const poll = useCallback(async () => {
    try { const [p, m] = await Promise.all([api.studyRoomPeople(id), api.studyRoomMsgs(id)]); setPeople(p); setMsgs(m); setErr(''); }
    catch (e) { setErr(e.message || 'Could not load the room.'); }
  }, [id]);
  useEffect(() => { if (!user?.cloud) return undefined; poll(); api.myStudyRooms().then((l) => setInfo((l || []).find((r) => r.id === id) || null)).catch(() => {}); const t = setInterval(poll, 6000); const c = setInterval(() => setNow(Date.now()), 15000); return () => { clearInterval(t); clearInterval(c); }; }, [user?.cloud, poll, id]);
  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight; }, [msgs.length]);
  const myP = (people || []).find((p) => p.user_id === user?.id);
  // when my own focus time is over, go back to idle
  useEffect(() => { if (myP && myP.status === 'focus' && leftMin(myP, now) === 0) { api.studySetStatus(id, 'idle', 0).then(poll).catch(() => {}); toast('Focus time finished. Well done!'); } }, [now, myP, id, poll]);
  if (!user?.cloud) return <div className="stack"><Head title="Study room" /><Empty title="Online account needed" text="Study rooms need an online FYNZA account." /></div>;
  if (err && !people) return <div className="stack"><Head title="Study room" /><Empty title="Cannot open this room" text={err} /><button className="btn" onClick={() => go('#/rooms')}>Back to rooms</button></div>;
  const set = async (st, min) => { try { await api.studySetStatus(id, st, min); poll(); } catch (e) { toast(e.message); } };
  const say = async (e) => { e.preventDefault(); const t = text.trim(); if (!t) return; setText(''); try { await api.studyRoomSay(id, t); poll(); } catch (x) { toast(x.message); setText(t); } };
  const leave = async () => { if (!window.confirm('Leave this room?')) return; try { await api.leaveStudyRoom(id); go('#/rooms'); } catch (e) { toast(e.message); } };
  const del = async () => { if (!window.confirm('Delete this room for everyone?')) return; try { await api.deleteStudyRoom(id); go('#/rooms'); } catch (e) { toast(e.message); } };
  const owner = (people || []).some((p) => p.user_id === user.id && p.is_owner);
  const label = (p) => (p.status === 'focus' ? '🎯 Focusing · ' + leftMin(p, now) + ' min left' : p.status === 'break' ? '☕ On a break' : 'Here');
  const focusing = (people || []).filter((p) => p.status === 'focus').length;
  return (
    <div className="stack">
      <Head title={info?.name || 'Study room'} />
      <section className="card pad stack">
        <div className="row gap" style={{ justifyContent: 'space-between' }}><div><b>{info?.topic || 'Study room'}</b><small className="muted" style={{ display: 'block' }}>{(people || []).length} in the room · {focusing} focusing</small></div>
          {info && <button className="btn ghost sm" onClick={() => { try { navigator.clipboard.writeText(info.code); toast('Code ' + info.code + ' copied.'); } catch (e) { toast('Code: ' + info.code); } }}>Code {info.code}</button>}</div>
        <div className="chips">{[[25, 'Focus 25'], [45, 'Focus 45'], [60, 'Focus 60']].map(([m, l]) => <button key={m} className="chip" onClick={() => set('focus', m)}>{l} min</button>)}<button className="chip" onClick={() => set('break', 0)}>Break</button><button className="chip" onClick={() => set('idle', 0)}>Stop</button></div>
        <small className="muted">Your status: {myP ? label(myP) : '…'}. Others in the room see it.</small>
      </section>
      <section className="card pad"><h4 className="hub-h">People</h4>
        {(people || []).map((p) => <div key={p.user_id} className="person"><Avatar user={{ name: p.name, avatar: p.avatar_url }} size={38} /><div className="grow"><b>{p.name}{p.is_owner ? ' · Owner' : ''}</b><small className="muted" style={{ display: 'block' }}>{label(p)}</small></div></div>)}
      </section>
      <section className="card pad"><h4 className="hub-h">Room chat</h4>
        <div ref={box} style={{ maxHeight: 280, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6, margin: '6px 0' }}>
          {msgs.length === 0 && <small className="muted">No messages yet. Say hello!</small>}
          {msgs.map((m) => <div key={m.id}><b style={{ fontSize: 13 }}>{m.user_id === user.id ? 'You' : m.name}</b> <span style={{ wordBreak: 'break-word' }}>{m.body}</span></div>)}
        </div>
        <form className="row gap" onSubmit={say}><input className="input grow" maxLength={300} placeholder="Write a message" value={text} onChange={(e) => setText(e.target.value)} aria-label="Room message" /><button className="btn primary" disabled={!text.trim()}>Send</button></form>
        <small className="muted">Messages are visible only to people in this room. Be kind. Avoid sharing private information.</small>
      </section>
      <div className="row gap"><button className="btn ghost" onClick={leave}>Leave room</button>{owner && <button className="btn ghost" style={{ color: '#D6334A' }} onClick={del}>Delete room</button>}</div>
    </div>
  );
}
