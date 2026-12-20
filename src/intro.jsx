import { useEffect, useRef, useState } from 'react';
import { IoVolumeHigh, IoVolumeMute } from 'react-icons/io5';

// The opening video (public/intro.mp4, ~14 s, with a soft FYNZA sound: the company picture, logo reveal, name and welcome). Plays the first time FYNZA is opened on a phone, or at every start if the person
// turned that on in Settings. Skip is always there, and if the video cannot play the app simply goes on without it.
// SEEN: bump the number when the video changes, so everyone sees the new one once.
const SEEN = 'fz_intro2'; const ALWAYS = 'fz_intro_always'; const MUTE = 'fz_intro_mute';
const get = (k) => { try { return localStorage.getItem(k) === '1'; } catch (e) { return false; } };
const put = (k, v) => { try { localStorage.setItem(k, v ? '1' : '0'); } catch (e) { /* ignore */ } };
export const introAlways = () => get(ALWAYS);
export const setIntroAlways = (v) => put(ALWAYS, v);
export const introMuted = () => get(MUTE);
export const setIntroMuted = (v) => put(MUTE, v);
export const playIntro = () => window.dispatchEvent(new Event('fz-intro'));

export function IntroVideo() {
  const [on, setOn] = useState(() => {
    let calm = false; try { calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* ignore */ }
    if (calm) { put(SEEN, true); return false; }
    return !get(SEEN) || get(ALWAYS);
  });
  const ref = useRef(null);
  const [muted, setMuted] = useState(true); const [blocked, setBlocked] = useState(false); // blocked: the phone did not allow sound without a tap
  const [out, setOut] = useState(false); // short fade-out so the app appears softly
  const closing = useRef(false);
  const close = () => {
    put(SEEN, true);
    if (closing.current) return; closing.current = true; setOut(true);
    setTimeout(() => { closing.current = false; setOut(false); setOn(false); }, 320);
  };
  useEffect(() => { const h = () => setOn(true); window.addEventListener('fz-intro', h); return () => window.removeEventListener('fz-intro', h); }, []);
  useEffect(() => {
    if (!on) return undefined;
    const t = setTimeout(close, 20000); // safety: never keep the app waiting
    return () => clearTimeout(t);
  }, [on]); // eslint-disable-line
  // Try with sound first (unless the person turned it off in Settings). If the phone refuses sound before a tap, play silently and offer "Tap for sound".
  useEffect(() => {
    if (!on || !ref.current) return;
    const v = ref.current; const quiet = introMuted();
    v.muted = quiet; setMuted(quiet); setBlocked(false);
    const p = v.play();
    if (p && p.catch) p.catch(() => {
      v.muted = true; setMuted(true); setBlocked(!quiet);
      const q = v.play(); if (q && q.catch) q.catch(() => close());
    });
  }, [on]); // eslint-disable-line
  const toggleSound = () => { const v = ref.current; if (!v) return; v.muted = !v.muted; setMuted(v.muted); setBlocked(false); if (v.paused) { const p = v.play(); if (p && p.catch) p.catch(() => { /* ignore */ }); } };
  if (!on) return null;
  return (
    <div className={'intro-root' + (out ? ' out' : '')} role="dialog" aria-label="FYNZA opening video">
      <video ref={ref} className="intro-video" src="/intro.mp4" playsInline preload="auto" onEnded={close} onError={close} />
      <button className={'intro-sound' + (blocked ? ' tap' : '')} onClick={toggleSound} aria-label={muted ? 'Turn the sound on' : 'Turn the sound off'}>
        {muted ? <IoVolumeMute size={18} /> : <IoVolumeHigh size={18} />}<span>{blocked ? 'Tap for sound' : muted ? 'Sound off' : 'Sound on'}</span>
      </button>
      <button className="intro-skip" onClick={close}>Skip</button>
    </div>
  );
}
