import { useEffect, useRef, useState } from 'react';
import { Empty, toast, Sheet } from './ui.jsx';
import { Head } from './more.jsx';
import { useStore, me, mySettings, updateSettings } from './store.js';
import { callFunction } from './supabase.js';
import { matchHelp, matchFeatures, available } from './hub.jsx';
import { go } from './ui.jsx';

// FYNZA Assistant: chat with Google Gemini through a server function; the API key never reaches the app.
const MODES = [['general', 'General', ''], ['tutor', 'Study tutor', 'Explain a topic step by step…'], ['research', 'Research', 'What do you want to research?'], ['writing', 'Writing', 'Paste text to improve…'], ['document', 'Document', 'Paste a document to summarise…'], ['meeting', 'Meeting notes', 'Paste meeting notes…'], ['business', 'Business', 'Describe your business question…'], ['productivity', 'Productivity', 'What goals do you want to plan?'], ['coding', 'Coding', 'Describe the code you need…'], ['translation', 'Translate', 'Text to translate (say the language)…'], ['knowledge', 'Knowledge', 'Ask a question…']];
const KEY = (id) => 'fz_ai_chats_' + id;
const readChats = (id) => { try { return JSON.parse(localStorage.getItem(KEY(id)) || '[]'); } catch (e) { return []; } };
const writeChats = (id, l) => { try { localStorage.setItem(KEY(id), JSON.stringify(l.slice(0, 30))); } catch (e) { /* ignore */ } };

export function Assistant() {
  const s = useStore();
  const user = me(s);
  const st = mySettings(s);
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState('general');
  const [sheet, setSheet] = useState('');
  const [chatId, setChatId] = useState(() => Date.now().toString(36));
  const [listening, setListening] = useState(false);
  const end = useRef(null);
  useEffect(() => { end.current && end.current.scrollIntoView({ block: 'end' }); }, [msgs, busy]);
  // auto-save this conversation on this device (you can delete it any time)
  useEffect(() => {
    if (!user?.cloud || !msgs.some((m) => m.role === 'assistant')) return;
    const list = readChats(user.id).filter((c) => c.id !== chatId);
    writeChats(user.id, [{ id: chatId, mode, t: Date.now(), title: (msgs.find((m) => m.role === 'user')?.content || 'Chat').slice(0, 50), msgs: msgs.filter((m) => m.role !== 'error').slice(-30) }, ...list]);
  }, [msgs]); // eslint-disable-line
  if (!user?.cloud) return (<><Head title="AI Assistant" /><Empty title="Online account needed" text="The AI assistant works with an online FYNZA account. Log in with an online account to use it." /></>);
  const memoryOn = st.aiMemoryOn !== false && (st.aiMemory || '').trim();
  const send = async (e) => {
    e && e.preventDefault();
    const t = text.trim(); if (!t || busy) return;
    const next = [...msgs, { role: 'user', content: t }];
    setMsgs(next); setText(''); setBusy(true);
    try {
      const r = await callFunction('ai-chat', { provider: 'gemini', mode: mode === 'general' ? undefined : mode, memory: memoryOn ? st.aiMemory : undefined, messages: next.filter((m) => m.role !== 'error') });
      // Real places in FYNZA that match the question (from the app's own feature list, not from the AI)
      const nav = []; const seen = new Set();
      matchHelp(t).slice(0, 1).forEach((h) => { if (h[3] && !seen.has(h[3])) { seen.add(h[3]); nav.push([h[0], h[3]]); } });
      matchFeatures(available(user), t).slice(0, 2).forEach((f) => { if (!seen.has(f.to)) { seen.add(f.to); nav.push([f.name, f.to]); } });
      setMsgs([...next, { role: 'assistant', content: r.text || '(no answer)', nav: nav.slice(0, 3) }]);
    } catch (x) { setMsgs([...next, { role: 'error', content: x.message }]); }
    setBusy(false);
  };
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const listen = () => {
    if (!SR) return toast('Voice input is not supported on this phone.');
    const r = new SR(); r.lang = navigator.language || 'en-US'; r.interimResults = false;
    r.onresult = (e) => setText((t) => (t ? t + ' ' : '') + e.results[0][0].transcript);
    r.onerror = () => toast('Could not hear you. Check the microphone permission.');
    r.onend = () => setListening(false);
    setListening(true); try { r.start(); } catch (e) { setListening(false); }
  };
  const speak = (t) => { if (!window.speechSynthesis) return toast('Read aloud is not supported on this phone.'); window.speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t.replace(/[*#`_]/g, '')); u.lang = navigator.language || 'en-US'; window.speechSynthesis.speak(u); };
  const newChat = () => { window.speechSynthesis && window.speechSynthesis.cancel(); setMsgs([]); setChatId(Date.now().toString(36)); };
  const ph = MODES.find((m) => m[0] === mode)?.[2] || 'Message Gemini…';
  return (
    <div className="stack ai-page"><Head title="AI Assistant" right={<div className="row gap"><button className="btn ghost sm" onClick={() => setSheet('history')}>History</button><button className="btn ghost sm" onClick={() => setSheet('memory')}>Memory</button></div>} />
      <div className="circle-chips" aria-label="Assistant type">{MODES.map(([k, l]) => <button key={k} className={'chip' + (mode === k ? ' on' : '')} onClick={() => setMode(k)}>{l}</button>)}</div>
      <section className="card pad ai-box">
        {!msgs.length && <p className="muted">Ask Gemini anything. Pick a type above for study help, research, writing, documents, meeting notes, business, coding or translation. Answers come from an AI and can be wrong, and the assistant never posts or sends anything for you. Please do not share passwords or private details. You can send up to 30 messages a day.{memoryOn ? ' Your memory notes are being shared with the assistant.' : ''}</p>}
        {msgs.map((m, i) => <div key={i} className={'ai-msg ' + m.role}><small className="muted">{m.role === 'user' ? 'You' : m.role === 'error' ? 'Problem' : 'Gemini'}</small><p style={{ whiteSpace: 'pre-wrap' }}>{m.content}</p>{m.nav && m.nav.length > 0 && <div className="row gap wrap">{m.nav.map(([l, to]) => <button key={to} className="btn ghost sm" onClick={() => go(to)}>Open: {l}</button>)}</div>}{m.role === 'assistant' && <div className="row gap"><button className="btn ghost sm" onClick={() => speak(m.content)}>🔊 Read aloud</button><button className="btn ghost sm" onClick={() => { navigator.clipboard && navigator.clipboard.writeText(m.content).then(() => toast('Copied.')); }}>Copy</button></div>}</div>)}
        {busy && <p className="muted">Thinking…</p>}
        <div ref={end} />
      </section>
      <form className="ai-input card pad" onSubmit={send}>
        <textarea className="input" aria-label="Your message" rows={2} maxLength={4000} placeholder={ph} value={text} onChange={(e) => setText(e.target.value)} />
        <div className="row gap"><button className="btn primary" disabled={busy || !text.trim()}>Send</button><button type="button" className={'btn ghost' + (listening ? ' on' : '')} aria-label="Speak your message" onClick={listen}>{listening ? '🎙 Listening…' : '🎙 Voice'}</button>{msgs.length > 0 && <button type="button" className="btn ghost" onClick={newChat}>New chat</button>}</div>
      </form>
      {sheet === 'memory' && <Sheet title="AI memory" onClose={() => setSheet('')}>
        <p className="muted">Notes you want the assistant to remember, for example your language, job, subjects you study or how you like answers. Only what you write here is shared, and only with the assistant. You can edit or delete it any time.</p>
        <textarea className="input" rows={5} maxLength={1000} placeholder="e.g. I am a Class 10 student. Explain simply. Reply in Bengali." value={st.aiMemory || ''} onChange={(e) => updateSettings({ aiMemory: e.target.value })} />
        <label className="row gap"><input type="checkbox" checked={st.aiMemoryOn !== false} onChange={(e) => updateSettings({ aiMemoryOn: e.target.checked })} /> Use my memory notes in chats</label>
        <button className="btn ghost danger" onClick={() => { updateSettings({ aiMemory: '' }); toast('Memory deleted.'); }}>Delete memory</button>
      </Sheet>}
      {sheet === 'history' && <Sheet title="Saved chats" onClose={() => setSheet('')}>
        <p className="muted">Chats are saved on this phone only. Delete any time.</p>
        {readChats(user.id).map((c) => <div className="person" key={c.id}><div className="grow"><b>{c.title}</b><small className="muted" style={{ display: 'block' }}>{new Date(c.t).toLocaleString()}</small></div><button className="btn ghost sm" onClick={() => { setMsgs(c.msgs); setChatId(c.id); setMode(c.mode || 'general'); setSheet(''); }}>Open</button><button className="btn ghost sm danger" onClick={() => { writeChats(user.id, readChats(user.id).filter((x) => x.id !== c.id)); setSheet(''); setTimeout(() => setSheet('history'), 0); }}>Delete</button></div>)}
        {!readChats(user.id).length && <p className="muted">No saved chats yet.</p>}
        {readChats(user.id).length > 0 && <button className="btn ghost danger" onClick={() => { writeChats(user.id, []); setSheet(''); toast('All saved chats deleted.'); }}>Delete all</button>}
      </Sheet>}
    </div>
  );
}
