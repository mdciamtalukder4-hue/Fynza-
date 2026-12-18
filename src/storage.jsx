import { useCallback, useEffect, useState } from 'react';
import { Toggle, toast } from './ui.jsx';
import { canTellWifi, connType, flag, setFlag } from './netpref.js';

// Settings > Storage. Shows what this phone keeps for FYNZA (as reported by the phone), lets the person clear the
// re-downloadable part, and holds the "Wi-Fi only for videos" choice. Own posts, messages and account data are never touched here.
const CACHE_KEYS = ['fz_resume', 'fynza_recent_searches', 'fz_feat_use', 'fz_wt_thumbs', 'fz_hub_state'];

export const fmtBytes = (n) => {
  if (!n || n < 1) return '0 B';
  const u = ['B', 'KB', 'MB', 'GB', 'TB']; let i = 0; let v = n;
  while (v >= 1024 && i < u.length - 1) { v /= 1024; i += 1; }
  return (v >= 100 || i === 0 ? Math.round(v) : v.toFixed(1)) + ' ' + u[i];
};
const lsBytes = () => { let n = 0; try { for (let i = 0; i < localStorage.length; i += 1) { const k = localStorage.key(i); n += (k.length + (localStorage.getItem(k) || '').length) * 2; } } catch (e) { /* ignore */ } return n; };

export async function clearAppCache() {
  try { CACHE_KEYS.forEach((k) => localStorage.removeItem(k)); } catch (e) { /* ignore */ }
  if (typeof window !== 'undefined' && window.caches) { const ks = await window.caches.keys(); await Promise.all(ks.map((k) => window.caches.delete(k))); }
}

async function measure() {
  const out = { ok: false, usage: 0, quota: 0, caches: null, idb: null, local: lsBytes() };
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const e = await navigator.storage.estimate();
      out.ok = true; out.usage = e.usage || 0; out.quota = e.quota || 0;
      out.caches = e.usageDetails && typeof e.usageDetails.caches === 'number' ? e.usageDetails.caches : null;
      out.idb = e.usageDetails && typeof e.usageDetails.indexedDB === 'number' ? e.usageDetails.indexedDB : null;
    }
  } catch (e) { /* not available */ }
  return out;
}

export function StoragePanel({ online }) {
  const [m, setM] = useState(null); const [busy, setBusy] = useState(false);
  const [wifi, setWifi] = useState(() => flag('fz_wifi_only'));
  const refresh = useCallback(() => measure().then(setM), []);
  useEffect(() => { refresh(); }, [refresh]);
  const tell = canTellWifi(); const ct = connType();
  const now = !tell ? 'This phone does not say whether it is on Wi-Fi or mobile data.' : ct === 'cellular' ? 'Right now: mobile data.' : ct === 'wifi' ? 'Right now: Wi-Fi.' : ct === 'none' ? 'Right now: no connection.' : 'Right now: ' + ct + '.';
  const pct = m && m.quota ? Math.min(100, (m.usage / m.quota) * 100) : 0;
  const clear = async () => {
    setBusy(true);
    try { const before = m ? m.usage : 0; await clearAppCache(); const after = await measure(); setM(after); const freed = Math.max(0, before - after.usage); toast(freed > 0 ? 'Cleared. About ' + fmtBytes(freed) + ' freed.' : 'Cleared. There was not much to remove.'); }
    catch (e) { toast('Could not clear the cache.'); }
    setBusy(false);
  };
  return (
    <>
      <section className="card set-group" aria-label="Space used">
        <h4>Space used</h4>
        {!m ? <small className="muted">Measuring…</small> : m.ok ? <>
          <div className="stg-big"><b>{fmtBytes(m.usage)}</b><span>used by FYNZA on this phone</span></div>
          <div className="stg-bar" role="progressbar" aria-label="Space used by FYNZA" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}><i style={{ width: (m.usage > 0 ? Math.max(pct, 1.5) : 0) + '%' }} /></div>
          <div className="row between"><small>{fmtBytes(m.usage)} used</small><small>{fmtBytes(Math.max(0, m.quota - m.usage))} available to FYNZA</small></div>
          <small className="muted">These numbers come from your phone’s browser engine and are approximate. “Available to FYNZA” is the share the app is allowed to use, not your phone’s total free space.</small>
        </> : <small className="muted">This phone does not report how much space FYNZA uses, so it cannot be shown here.</small>}
      </section>
      <section className="card set-group" aria-label="What takes the space">
        <h4>What is kept on this phone</h4>
        {m && m.caches !== null && <div className="stg-row"><span><b>Pictures and files kept for speed</b><small>Safe to clear. They download again when needed.</small></span><b>{fmtBytes(m.caches)}</b></div>}
        {m && m.idb !== null && <div className="stg-row"><span><b>Videos and data saved on this phone</b><small>{online ? 'Kept only if you saved something on this phone.' : 'Your offline-mode posts and videos live here. They are not cleared by this page.'}</small></span><b>{fmtBytes(m.idb)}</b></div>}
        <div className="stg-row"><span><b>Settings, drafts and shortcuts</b><small>Small. Includes the list of recent searches and saved video positions.</small></span><b>{fmtBytes(m ? m.local : 0)}</b></div>
        <small className="muted">{online ? 'Your posts, photos, videos and messages are stored in your FYNZA account online, not on this phone. This page only shows what the phone keeps for speed.' : 'You are using FYNZA in offline mode, so your posts, photos and videos are kept on this phone.'}</small>
      </section>
      <section className="card set-group" aria-label="Videos and mobile data">
        <h4>Videos and mobile data</h4>
        <Toggle on={wifi} onChange={(v) => { setWifi(v); setFlag('fz_wifi_only', v); toast(v ? (tell ? 'On. On mobile data, videos wait until you tap play.' : 'Saved, but this phone cannot tell Wi-Fi from mobile data, so it will have no effect here.') : 'Off. Videos load as usual.'); }} label="Load videos on Wi-Fi only" hint="On mobile data, Reels and videos in posts do not start by themselves. Tap a video to play it." />
        <small className="muted">{now} {tell ? '' : 'The switch is saved, but it cannot work on this phone.'}</small>
        <small className="muted">The Data saver switch (Settings → App preferences) holds videos on every connection.</small>
      </section>
      <section className="card set-group" aria-label="Free up space">
        <h4>Free up space</h4>
        <p className="muted">Removes pictures and files kept for speed, saved video positions, recent searches and World Tour photos. Your account, posts, messages and settings are not touched.</p>
        <button className="btn primary" onClick={clear} disabled={busy}>{busy ? 'Clearing…' : 'Clear cached files'}</button>
      </section>
    </>
  );
}
