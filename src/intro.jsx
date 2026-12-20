import { useEffect, useRef, useState } from 'react';

// The opening video (public/intro.mp4, ~14 s, silent: the FYNZA company picture, logo reveal, name and welcome). Plays the first time FYNZA is opened on a phone, or at every start if the person
// turned that on in Settings. Skip is always there, and if the video cannot play the app simply goes on without it.
const SEEN = 'fz_intro'; const ALWAYS = 'fz_intro_always';
const get = (k) => { try { return localStorage.getItem(k) === '1'; } catch (e) { return false; } };
const put = (k, v) => { try { localStorage.setItem(k, v ? '1' : '0'); } catch (e) { /* ignore */ } };
export const introAlways = () => get(ALWAYS);
export const setIntroAlways = (v) => put(ALWAYS, v);
export const playIntro = () => window.dispatchEvent(new Event('fz-intro'));

export function IntroVideo() {
  const [on, setOn] = useState(() => {
    let calm = false; try { calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* ignore */ }
    if (calm) { put(SEEN, true); return false; }
    return !get(SEEN) || get(ALWAYS);
  });
  const ref = useRef(null);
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
  useEffect(() => { if (on && ref.current) { const p = ref.current.play(); if (p && p.catch) p.catch(() => close()); } }, [on]); // eslint-disable-line
  if (!on) return null;
  return (
    <div className={'intro-root' + (out ? ' out' : '')} role="dialog" aria-label="FYNZA opening video">
      <video ref={ref} className="intro-video" src="/intro.mp4" muted autoPlay playsInline preload="auto" onEnded={close} onError={close} />
      <button className="intro-skip" onClick={close}>Skip</button>
    </div>
  );
}
