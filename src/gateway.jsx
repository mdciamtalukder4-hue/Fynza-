import { useEffect, useRef, useState } from 'react';
import { Empty, toast } from './ui.jsx';
import { Head } from './more.jsx';
import { anonRpc } from './supabase.js';

// SMS gateway: turns the owner's Android phone (with its own SIM) into FYNZA's SMS sender.
// Supabase Auth queues each login/sign-up code in sms_outbox; this screen fetches them and sends them as text messages.
const isNative = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const sendSms = (to, text) => {
  const C = window.Capacitor;
  const p = C.Plugins && C.Plugins.FynzaSms;
  return p ? p.send({ to, text }) : C.nativePromise('FynzaSms', 'send', { to, text });
};
const get = () => { try { return localStorage.getItem('fz_gw_key') || ''; } catch (e) { return ''; } };

export function SmsGateway() {
  const [key, setKey] = useState(get());
  const [on, setOn] = useState(false);
  const [log, setLog] = useState([]);
  const [stats, setStats] = useState(null);
  const stop = useRef(false); const wake = useRef(null);
  const add = (m) => setLog((l) => [new Date().toLocaleTimeString() + '  ' + m, ...l].slice(0, 30));
  useEffect(() => () => { stop.current = true; try { wake.current && wake.current.release(); } catch (e) { /* ignore */ } }, []);
  if (!isNative()) return (<><Head title="SMS gateway" /><Empty title="Open this in the FYNZA Android app" text="Only the installed Android app can send text messages from its SIM card." /></>);

  const loop = async (k) => {
    while (!stop.current) {
      try {
        const msgs = await anonRpc('gateway_claim', { p_key: k });
        for (const m of msgs || []) {
          try { await sendSms(m.phone, m.body); await anonRpc('gateway_report', { p_key: k, p_id: m.id, p_ok: true }); add('Sent to ' + m.phone.slice(0, -4) + '••••'); }
          catch (e) { await anonRpc('gateway_report', { p_key: k, p_id: m.id, p_ok: false, p_err: String(e.message || e) }); add('FAILED ' + m.phone.slice(0, -4) + '•••• : ' + (e.message || e)); }
          await new Promise((r) => setTimeout(r, 1500)); // go easy on the carrier
        }
        setStats(await anonRpc('gateway_stats', { p_key: k }));
      } catch (e) { add('Error: ' + (e.message || e)); if (/invalid gateway key/i.test(e.message || '')) { stop.current = true; setOn(false); toast('Gateway key is not valid.'); return; } }
      await new Promise((r) => setTimeout(r, 4000));
    }
  };
  const start = async () => {
    const k = key.trim(); if (k.length < 20) { toast('Paste the gateway key.'); return; }
    try { localStorage.setItem('fz_gw_key', k); } catch (e) { /* ignore */ }
    try { await sendSms('', ''); } catch (e) { /* triggers the permission prompt; an empty message just fails */ }
    try { if (navigator.wakeLock) wake.current = await navigator.wakeLock.request('screen'); } catch (e) { /* ignore */ }
    stop.current = false; setOn(true); add('Gateway started'); loop(k);
  };
  const halt = () => { stop.current = true; setOn(false); try { wake.current && wake.current.release(); } catch (e) { /* ignore */ } add('Gateway stopped'); };
  return (
    <div className="stack"><Head title="SMS gateway" />
      <section className="card pad">
        <b>FYNZA SMS gateway (this phone)</b>
        <p className="muted">Keep this screen open and the phone charging and connected to the internet. Each login or sign-up code is sent as a normal text message from this phone’s SIM card, so your mobile plan’s SMS rates apply. Sending to other countries can be expensive.</p>
        <input className="input" type="password" placeholder="Gateway key" value={key} onChange={(e) => setKey(e.target.value)} disabled={on} />
        {on ? <button className="btn ghost danger" onClick={halt}>Stop gateway</button> : <button className="btn primary" onClick={start}>Start gateway</button>}
        {stats && <p className="muted">Sent {stats.sent} · Failed {stats.failed} · Waiting {stats.pending}</p>}
      </section>
      <section className="card pad"><b>Activity</b>{!log.length && <p className="muted">Nothing yet.</p>}{log.map((l, i) => <div key={i}><small>{l}</small></div>)}</section>
    </div>
  );
}
