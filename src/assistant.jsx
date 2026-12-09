import { useEffect, useRef, useState } from 'react';
import { Empty, toast } from './ui.jsx';
import { Head } from './more.jsx';
import { useStore, me } from './store.js';
import { callFunction } from './supabase.js';

// FYNZA Assistant: chat with Claude (Anthropic) or Grok (xAI) through a server function; the API keys never reach the app.
const AIS = [['gemini', 'Gemini'], ['free', 'Free AI'], ['claude', 'Claude'], ['grok', 'Grok']];
export function Assistant() {
  const s = useStore();
  const [ai, setAi] = useState(() => { try { return localStorage.getItem('fz_ai') || 'gemini'; } catch (e) { return 'claude'; } });
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef(null);
  useEffect(() => { try { localStorage.setItem('fz_ai', ai); } catch (e) { /* ignore */ } }, [ai]);
  useEffect(() => { end.current && end.current.scrollIntoView({ block: 'end' }); }, [msgs, busy]);
  if (!me(s)?.cloud) return (<><Head title="AI Assistant" /><Empty title="Online account needed" text="The AI assistant works with an online FYNZA account. Log in with an online account to use it." /></>);
  const send = async (e) => {
    e && e.preventDefault();
    const t = text.trim(); if (!t || busy) return;
    const next = [...msgs, { role: 'user', content: t }];
    setMsgs(next); setText(''); setBusy(true);
    try {
      let r;
      try { r = await callFunction('ai-chat', { provider: ai, messages: next }); }
      catch (x1) { if (ai === 'gemini' && /not set up/i.test(x1.message)) r = await callFunction('ai-chat', { provider: 'free', messages: next }); else throw x1; }
      setMsgs([...next, { role: 'assistant', content: r.text || '(no answer)', ai }]);
    } catch (x) { setMsgs([...next, { role: 'error', content: x.message }]); }
    setBusy(false);
  };
  return (
    <div className="stack ai-page"><Head title="AI Assistant" />
      <div className="tabs card" role="tablist">{AIS.map(([k, l]) => <button key={k} role="tab" aria-selected={ai === k} className={ai === k ? 'on' : ''} onClick={() => setAi(k)}>{l}</button>)}</div>
      <section className="card pad ai-box">
        {!msgs.length && <p className="muted">Ask {ai === 'grok' ? 'Grok' : ai === 'claude' ? 'Claude' : ai === 'gemini' ? 'Gemini' : 'the free AI'} anything: write a post, reply to a comment, get ideas, or translate. Answers come from an AI and can be wrong. Please do not share passwords or private details. You can send up to 30 messages a day.</p>}
        {msgs.map((m, i) => <div key={i} className={'ai-msg ' + m.role}><small className="muted">{m.role === 'user' ? 'You' : m.role === 'error' ? 'Problem' : (m.ai === 'grok' ? 'Grok' : 'Claude')}</small><p style={{ whiteSpace: 'pre-wrap' }}>{m.content}</p></div>)}
        {busy && <p className="muted">Thinking…</p>}
        <div ref={end} />
      </section>
      <form className="ai-input card pad" onSubmit={send}>
        <textarea className="input" rows={2} maxLength={2000} placeholder={'Message ' + (ai === 'grok' ? 'Grok' : 'Claude') + '…'} value={text} onChange={(e) => setText(e.target.value)} />
        <div className="row gap"><button className="btn primary" disabled={busy || !text.trim()}>Send</button>{msgs.length > 0 && <button type="button" className="btn ghost" onClick={() => { setMsgs([]); toast('Chat cleared.'); }}>Clear</button>}</div>
      </form>
    </div>
  );
}
