import { useEffect, useRef, useState } from 'react';
import { Empty, toast } from './ui.jsx';
import { Head } from './more.jsx';
import { useStore, me } from './store.js';
import { callFunction } from './supabase.js';

// FYNZA Assistant: chat with Google Gemini through a server function; the API key never reaches the app.
export function Assistant() {
  const s = useStore();
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef(null);
  useEffect(() => { end.current && end.current.scrollIntoView({ block: 'end' }); }, [msgs, busy]);
  if (!me(s)?.cloud) return (<><Head title="AI Assistant" /><Empty title="Online account needed" text="The AI assistant works with an online FYNZA account. Log in with an online account to use it." /></>);
  const send = async (e) => {
    e && e.preventDefault();
    const t = text.trim(); if (!t || busy) return;
    const next = [...msgs, { role: 'user', content: t }];
    setMsgs(next); setText(''); setBusy(true);
    try {
      const r = await callFunction('ai-chat', { provider: 'gemini', messages: next });
      setMsgs([...next, { role: 'assistant', content: r.text || '(no answer)' }]);
    } catch (x) { setMsgs([...next, { role: 'error', content: x.message }]); }
    setBusy(false);
  };
  return (
    <div className="stack ai-page"><Head title="AI Assistant" />
      <section className="card pad ai-box">
        {!msgs.length && <p className="muted">Ask Gemini anything: write a post, reply to a comment, get ideas, or translate. Answers come from an AI and can be wrong. Please do not share passwords or private details. You can send up to 30 messages a day.</p>}
        {msgs.map((m, i) => <div key={i} className={'ai-msg ' + m.role}><small className="muted">{m.role === 'user' ? 'You' : m.role === 'error' ? 'Problem' : 'Gemini'}</small><p style={{ whiteSpace: 'pre-wrap' }}>{m.content}</p></div>)}
        {busy && <p className="muted">Thinking…</p>}
        <div ref={end} />
      </section>
      <form className="ai-input card pad" onSubmit={send}>
        <textarea className="input" rows={2} maxLength={2000} placeholder={'Message Gemini…'} value={text} onChange={(e) => setText(e.target.value)} />
        <div className="row gap"><button className="btn primary" disabled={busy || !text.trim()}>Send</button>{msgs.length > 0 && <button type="button" className="btn ghost" onClick={() => { setMsgs([]); toast('Chat cleared.'); }}>Clear</button>}</div>
      </form>
    </div>
  );
}
