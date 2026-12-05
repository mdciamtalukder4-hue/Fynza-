import { useId } from 'react';

// FYNZA reaction icons: round glossy faces, warm radial gradients, thick features. Original vector art, inline SVG.
const INK = '#4A2A0C';
const S = { fill: 'none', stroke: INK, strokeWidth: 3.6, strokeLinecap: 'round', strokeLinejoin: 'round' };
const Y = ['#FFF08A', '#FFCB2E', '#F29A00'];
const COL = { like: ['#7CC4FF', '#2B86F5', '#1654D6'], love: ['#FF8FAE', '#F0325A', '#C70F3A'], care: Y, haha: Y, wow: Y, sad: ['#FFF08A', '#FFC93A', '#EE9A12'], angry: ['#FF9A4D', '#EE4A22', '#C21F18'] };
const heart = (x, y, k) => <path transform={'translate(' + x + ' ' + y + ') scale(' + k + ')'} d="M0 9C-9 3-11-2-8.500-5.500-6-8.500-1.500-7.500 0-3.500 1.500-7.500 6-8.500 8.500-5.500 11-2 9 3 0 9z" />;
const G = ({ cx, cy, r = 1.300 }) => <circle cx={cx} cy={cy} r={r} fill="#fff" />;
const Cheeks = ({ y = 28, o = .45 }) => <g fill="#FF5C7A" opacity={o}><ellipse cx="8.500" cy={y} rx="4" ry="2.600" /><ellipse cx="39.500" cy={y} rx="4" ry="2.600" /></g>;
const ART = {
  like: <g className="rx-a rx-tilt"><path d="M20.500 24.500l4.600-11.800c3.400 0 4.900 2.600 4.200 5.500L28.200 23H37.500c2.600 0 4.100 2.100 3.600 4.500l-2.100 10c-.4 1.900-1.900 3.100-3.700 3.100H20.500z" fill="#000" opacity=".16" transform="translate(.6 1)" /><path d="M20.500 24.500l4.600-11.800c3.400 0 4.900 2.600 4.200 5.500L28.200 23H37.500c2.600 0 4.100 2.100 3.600 4.500l-2.100 10c-.4 1.900-1.900 3.100-3.700 3.100H20.500z" fill="#fff" /><rect x="8.500" y="23.500" width="9.500" height="16.500" rx="2.200" fill="#DCEBFF" /><path d="M16 25v13" stroke="#8FBBFF" strokeWidth="1.200" strokeLinecap="round" /><path d="M26 15.500q2 .6 2.200 3M22 27h11" stroke="#BFD9FF" strokeWidth="1.600" strokeLinecap="round" fill="none" /></g>,
  love: <g className="rx-a rx-beat"><path d="M24 38.500C10 30 7 21.500 10.500 15.500c3.200-4.700 10-4.200 13.500 1.500 3.500-5.700 10.300-6.200 13.500-1.500 3.500 6-.5 14.500-13.500 23z" fill="#000" opacity=".15" transform="translate(0 1.200)" /><path d="M24 38C10 29.500 7 21 10.500 15c3.200-4.700 10-4.200 13.500 1.500C27.500 10.800 34.300 10.300 37.500 15 41 21 38 29.500 24 38z" fill={'url(#' + 'LH' + ')'} /><path d="M12.500 17.500q2.200-3.600 6.200-2.600" stroke="#fff" strokeWidth="2.600" strokeLinecap="round" fill="none" opacity=".9" /><circle cx="11.800" cy="21.500" r="1.100" fill="#fff" opacity=".8" /></g>,
  care: <><g className="rx-a"><path d="M9.500 19q4.700-7 9.500 0M29 19q4.700-7 9.500 0" {...S} /><path d="M19 24.500q5 4.200 10 0" {...S} strokeWidth="3" /><Cheeks y="25" /></g><g className="rx-a rx-pulse"><path d="M24 47C14 40.500 13 35.500 15.500 33c2.500-2.300 6.500-1.200 8.500 1.800 2-3 6-4.100 8.500-1.800 2.500 2.500 1.500 7.500-8.500 14z" fill="#E8173F" stroke="#fff" strokeWidth="1.400" /><path d="M17.500 35q1-1.800 3-1.400" stroke="#fff" strokeWidth="1.400" strokeLinecap="round" fill="none" opacity=".8" /></g><g fill="#FFC53A" stroke="#D98A00" strokeWidth="1" strokeLinecap="round"><path d="M6 36.500q4-2.500 9 .5-.5 4.500-5 5.500-3.500-.5-4-6z" /><path d="M42 36.500q-4-2.500-9 .5.500 4.500 5 5.500 3.500-.5 4-6z" /></g><path d="M10 38.500q2 .6 3.500 2M38 38.500q-2 .6-3.500 2" stroke="#D98A00" strokeWidth=".9" strokeLinecap="round" fill="none" /></>,
  haha: <g className="rx-a rx-bob"><path d="M9.500 19.500q5-8.500 10 0M28.500 19.500q5-8.500 10 0" {...S} /><Cheeks y="27" /><path d="M8.500 26h31c0 10.500-7 17-15.500 17S8.500 36.500 8.500 26z" fill="#6B1428" stroke={INK} strokeWidth="2" strokeLinejoin="round" /><path d="M11 27.500h26c0 2-1 3-2.500 3h-21c-1.500 0-2.500-1-2.500-3z" fill="#fff" /><path d="M15.500 38.500q8.500-6.500 17 0q-3.500 4-8.500 4t-8.500-4z" fill="#FF7B97" /><path d="M24 33v4" stroke="#E85A7A" strokeWidth="1" /></g>,
  wow: <g className="rx-a"><path d="M8.500 10.500q5.500-4.500 11-1M28.500 9.500q5.500-3.500 11 1" {...S} strokeWidth="3.200" /><g className="rx-eyes"><ellipse cx="16.200" cy="21" rx="6" ry="7" fill="#fff" stroke={INK} strokeWidth="1.800" /><ellipse cx="31.800" cy="21" rx="6" ry="7" fill="#fff" stroke={INK} strokeWidth="1.800" /><ellipse cx="16.200" cy="22" rx="3.300" ry="4" fill={INK} /><ellipse cx="31.800" cy="22" rx="3.300" ry="4" fill={INK} /><G cx="15" cy="20.200" r="1.400" /><G cx="30.600" cy="20.200" r="1.400" /></g><ellipse className="rx-mouth" cx="24" cy="37" rx="4.200" ry="5.200" fill="#6B1428" stroke={INK} strokeWidth="2" /><ellipse cx="24" cy="39.500" rx="2.200" ry="1.600" fill="#FF7B97" /></g>,
  sad: <><g className="rx-a"><path d="M8.500 18.500l10-4.500M39.500 18.500l-10-4.500" {...S} strokeWidth="3.200" /><g fill={INK}><ellipse cx="16" cy="24" rx="3.300" ry="4" /><ellipse cx="32" cy="24" rx="3.300" ry="4" /></g><G cx="15.200" cy="22.500" r="1.200" /><G cx="31.200" cy="22.500" r="1.200" /><path d="M17 38q7-6 14 0" {...S} strokeWidth="3.200" /></g><g className="rx-a rx-tear"><path d="M12 28q-5 6.500 0 9 5-2.500 0-9z" fill="#3FA9FF" stroke="#fff" strokeWidth="1.200" /><path d="M10.200 33q.2 1.800 1.600 2.400" stroke="#fff" strokeWidth="1.300" strokeLinecap="round" fill="none" /></g></>,
  angry: <g className="rx-a"><ellipse className="rx-flush" cx="24" cy="30" rx="18" ry="11" fill="#FF1F1F" opacity=".25" /><path d="M8.500 12.500l12 6.500M39.500 12.500l-12 6.500" {...S} strokeWidth="4.400" /><g fill={INK}><ellipse cx="16" cy="25.500" rx="3.200" ry="3.400" /><ellipse cx="32" cy="25.500" rx="3.200" ry="3.400" /></g><G cx="15" cy="24.300" r="1.100" /><G cx="31" cy="24.300" r="1.100" /><path d="M17.500 39q6.500-5 13 0" {...S} strokeWidth="3.400" /></g>,
};

export function RxIcon({ type = 'like', size = 24, animate = false, className = '' }) {
  const id = 'rg' + useId().replace(/[^a-zA-Z0-9]/g, '');
  if (!ART[type]) type = 'like'; // unknown/old reaction types fall back to Like
  const c = COL[type];
  return (
    <svg className={'rxi rxi-' + type + (animate ? ' rx-on' : '') + (className ? ' ' + className : '')} width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <defs><linearGradient id="LH" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#FFD0DC" /></linearGradient><radialGradient id={id} cx="0.4" cy="0.3" r="0.85"><stop offset="0" stopColor={c[0]} /><stop offset=".55" stopColor={c[1]} /><stop offset="1" stopColor={c[2]} /></radialGradient></defs>
      {type === 'angry' && <circle className="rx-flush" cx="24" cy="24" r="26" fill="#FF3B1F" opacity=".25" />}
      <circle cx="24" cy="24" r="22.500" fill={'url(#' + id + ')'} /><ellipse cx="24" cy="41" rx="15" ry="6" fill={c[2]} opacity=".28" /><circle cx="24" cy="24" r="22" fill="none" stroke="#fff" strokeOpacity=".4" strokeWidth="1" />
      {ART[type]}
      <ellipse cx="24" cy="8.500" rx="13.500" ry="5.500" fill="#fff" opacity=".28" />
    </svg>
  );
}
export default RxIcon;
