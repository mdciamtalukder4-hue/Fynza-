import { useId } from 'react';

// FYNZA reaction icons: round glossy faces, warm radial gradients, thick features. Original vector art, inline SVG.
const INK = '#4A2A0C';
const S = { fill: 'none', stroke: INK, strokeWidth: 3.6, strokeLinecap: 'round', strokeLinejoin: 'round' };
const Y = ['#FFF08A', '#FFCB2E', '#F29A00'];
const COL = { like: ['#7CC4FF', '#2B86F5', '#1654D6'], love: ['#FF8FAE', '#F0325A', '#C70F3A'], care: Y, haha: Y, wow: Y, sad: ['#FFF08A', '#FFC93A', '#EE9A12'], angry: ['#FF9A4D', '#EE4A22', '#C21F18'] };
const heart = (x, y, k) => <path transform={'translate(' + x + ' ' + y + ') scale(' + k + ')'} d="M0 9C-9 3-11-2-8.500-5.500-6-8.500-1.500-7.500 0-3.500 1.500-7.500 6-8.500 8.500-5.500 11-2 9 3 0 9z" />;
const ART = {
  like: <g className="rx-a rx-tilt"><path d="M9.500 23h7v15h-7z" fill="#fff" /><path d="M19.500 23l4.800-11.500c3.300 0 4.700 2.500 4.100 5.300L27.500 22H37c2.500 0 4 2 3.500 4.300l-2.300 10.200c-.4 1.800-1.800 3-3.600 3H19.500z" fill="#fff" /></g>,
  love: <g className="rx-a rx-beat" fill="#fff"><path d="M24 36C11 28 9 20 12 15.500c3-4 9-3.500 12 1.500 3-5 9-5.500 12-1.500 3 4.500 1 12.500-12 20.500z" /></g>,
  care: <><g className="rx-a"><path d="M10 19q4.500-6.500 9 0M29 19q4.500-6.500 9 0" {...S} /><path d="M18 24q6 4.500 12 0" {...S} strokeWidth="3" /><g fill="#FF6A6A" opacity=".4"><ellipse cx="9.500" cy="26" rx="3.500" ry="2.400" /><ellipse cx="38.500" cy="26" rx="3.500" ry="2.400" /></g></g><g className="rx-a rx-pulse"><g fill="#E8173F" stroke="#fff" strokeWidth="1.500">{heart(24, 38.500, 1.200)}</g></g><ellipse cx="14.500" cy="37.500" rx="4.200" ry="3.200" fill="#FFC53A" stroke="#E69500" strokeWidth="1" transform="rotate(25 14.500 37.500)" /><ellipse cx="33.500" cy="37.500" rx="4.200" ry="3.200" fill="#FFC53A" stroke="#E69500" strokeWidth="1" transform="rotate(-25 33.500 37.500)" /></>,
  haha: <g className="rx-a rx-bob"><path d="M9.500 19.500q5-8 10 0M28.500 19.500q5-8 10 0" {...S} /><path d="M8.500 26h31c0 10.500-7 17-15.500 17S8.500 36.500 8.500 26z" fill="#6B1428" stroke={INK} strokeWidth="2" strokeLinejoin="round" /><path d="M11 27.500h26c0 2-1 3-2.500 3h-21c-1.500 0-2.500-1-2.500-3z" fill="#fff" /><path d="M15.500 38.500q8.500-6.500 17 0q-3.500 4-8.500 4t-8.500-4z" fill="#FF7B97" /></g>,
  wow: <g className="rx-a"><path d="M9 11.500q5-4 10-1M29 10.500q5-3 10 1" {...S} strokeWidth="3.200" /><g className="rx-eyes"><ellipse cx="16.500" cy="21" rx="5.200" ry="6" fill="#fff" stroke={INK} strokeWidth="1.800" /><ellipse cx="31.500" cy="21" rx="5.200" ry="6" fill="#fff" stroke={INK} strokeWidth="1.800" /><ellipse cx="16.500" cy="22" rx="2.800" ry="3.300" fill={INK} /><ellipse cx="31.500" cy="22" rx="2.800" ry="3.300" fill={INK} /></g><ellipse className="rx-mouth" cx="24" cy="36" rx="4.200" ry="5.200" fill="#6B1428" stroke={INK} strokeWidth="2" /></g>,
  sad: <><g className="rx-a"><path d="M8.500 18.500l10-4.500M39.500 18.500l-10-4.500" {...S} strokeWidth="3.200" /><g fill={INK}><ellipse cx="16" cy="24" rx="3.100" ry="3.700" /><ellipse cx="32" cy="24" rx="3.100" ry="3.700" /></g><path d="M17 37.500q7-5.500 14 0" {...S} strokeWidth="3.200" /></g><path className="rx-a rx-tear" d="M12.500 29q-4.200 5.400 0 7.600 4.200-2.200 0-7.600z" fill="#4FB4FF" stroke="#fff" strokeWidth="1.200" /></>,
  angry: <g className="rx-a"><ellipse className="rx-flush" cx="24" cy="30" rx="17" ry="11" fill="#FF1F1F" opacity=".25" /><path d="M8.500 12.500l12 6M39.500 12.500l-12 6" {...S} strokeWidth="4.200" /><g fill={INK}><ellipse cx="16" cy="25" rx="3.100" ry="3.300" /><ellipse cx="32" cy="25" rx="3.100" ry="3.300" /></g><path d="M18 38.500q6-4.500 12 0" {...S} strokeWidth="3.200" /></g>,
};

export function RxIcon({ type = 'like', size = 24, animate = false, className = '' }) {
  const id = 'rg' + useId().replace(/[^a-zA-Z0-9]/g, '');
  if (!ART[type]) type = 'like'; // unknown/old reaction types fall back to Like
  const c = COL[type];
  return (
    <svg className={'rxi rxi-' + type + (animate ? ' rx-on' : '') + (className ? ' ' + className : '')} width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <defs><radialGradient id={id} cx="0.4" cy="0.3" r="0.85"><stop offset="0" stopColor={c[0]} /><stop offset=".55" stopColor={c[1]} /><stop offset="1" stopColor={c[2]} /></radialGradient></defs>
      <circle cx="24" cy="24" r="22.500" fill={'url(#' + id + ')'} />
      {ART[type]}
      <ellipse cx="24" cy="8.500" rx="13.500" ry="5.500" fill="#fff" opacity=".28" />
    </svg>
  );
}
export default RxIcon;
