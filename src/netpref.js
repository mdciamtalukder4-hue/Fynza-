// Small helpers for "load videos only on Wi-Fi" and data saver. Nothing is sent anywhere; the choice stays on this phone.
export const flag = (k) => { try { return localStorage.getItem(k) === '1'; } catch (e) { return false; } };
export const setFlag = (k, v) => { try { localStorage.setItem(k, v ? '1' : '0'); } catch (e) { /* storage blocked */ } };
const conn = () => (typeof navigator !== 'undefined' && (navigator.connection || navigator.mozConnection || navigator.webkitConnection)) || null;
// 'wifi' | 'cellular' | 'ethernet' | 'none' | ... ; '' when this phone/browser does not say
export const connType = () => { const c = conn(); const t = c && typeof c.type === 'string' ? c.type : ''; return t === 'unknown' ? '' : t; };
export const canTellWifi = () => connType() !== '';
export const onMobileData = () => connType() === 'cellular';
// true when videos must wait for a tap: data saver is on, or "Wi-Fi only" is on and the phone is on mobile data
export const holdVideos = () => flag('fz_datasaver') || (flag('fz_wifi_only') && onMobileData());
