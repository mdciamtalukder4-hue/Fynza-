import { useId } from 'react';

// FYNZA original reaction art: squircle-blob faces, two-tone gradients, gloss, thick features. Pure inline SVG.
const SQ = 'M24 2.5C39 2.5 45.5 9 45.5 24S39 45.5 24 45.5 2.5 39 2.5 24 9 2.5 24 2.5z';
const COL = {
  like: ['#6FB1FF', '#1F4FE0'], love: ['#FF86A6', '#E0183F'], care: ['#FFE98A', '#FFA62B'], haha: ['#FFE98A', '#FF9F2B'],
  wow: ['#FFE98A', '#FFA62B'], sad: ['#FFEBA8', '#F2AD45'], angry: ['#FF9A63', '#E02E2A'],
  spark: ['#B79BFF', '#6D28D9'], respect: ['#6FF0DA', '#0B8F83'], rocket: ['#7A6BFF', '#2A1F7A'],
};
const INK = '#3B2410';
const S = { fill: 'none', stroke: INK, strokeWidth: 3.4, strokeLinecap: 'round', strokeLinejoin: 'round' };
const Eyes = ({ y = 20 }) => <g fill={INK}><ellipse cx="16.5" cy={y} rx="3" ry="3.6" /><ellipse cx="31.5" cy={y} rx="3" ry="3.6" /></g>;
const Blush = () => <g fill="#FF5E7E" opacity=".35"><ellipse cx="10.5" cy="29" rx="4" ry="2.6" /><ellipse cx="37.5" cy="29" rx="4" ry="2.6" /></g>;

const ART = {
  like: <g className="rx-a rx-tilt"><path d="M9 24h7.5v15H9z" fill="#fff" opacity=".85" /><path d="M19 24l5-12c3.2 0 4.6 2.4 4 5.2L27 22h9.5c2.4 0 3.8 2 3.3 4.2l-2.2 10c-.4 1.8-1.8 3-3.6 3H19z" fill="#fff" /></g>,
  love: null,
  care: <><g className="rx-a"><Eyes y={17} /></g><Blush /><path d="M16 26q8 6 16 0" {...S} /><g className="rx-a rx-beat"><path d="M24 44.5c-9-6-10.5-10.5-8.6-13.6 1.8-2.8 6-2.4 8.6.8 2.6-3.2 6.8-3.6 8.6-.8 1.9 3.1.4 7.6-8.6 13.6z" fill="#FF4F7B" stroke="#fff" strokeWidth="1.6" /></g><ellipse cx="9.5" cy="36" rx="4.4" ry="3" fill="#FFB84A" transform="rotate(-30 9.5 36)" /><ellipse cx="38.5" cy="36" rx="4.4" ry="3" fill="#FFB84A" transform="rotate(30 38.5 36)" /></>,
  haha: <g className="rx-a rx-bob"><path d="M10.5 20q4.5-6 9 0M28.5 20q4.5-6 9 0" {...S} /><path d="M10.5 27h27q-.5 13-13.5 13T10.5 27z" fill="#5A1A28" stroke={INK} strokeWidth="2" strokeLinejoin="round" /><path d="M16 36q8-5 16 0q-3 4-8 4t-8-4z" fill="#FF7C95" /><path d="M12 27h24v3.5H12z" fill="#fff" /><g fill="#5DB8FF"><path d="M5.5 22q-2 3 0 4.6 2-1.6 0-4.6zM42.5 22q-2 3 0 4.6 2-1.6 0-4.6z" /></g></g>,
  wow: <g className="rx-a"><path d="M9.5 11q4-3 8-.5M30.5 10.5q4-2.5 8 .5" {...S} strokeWidth="3" /><g className="rx-eyes"><ellipse cx="16.5" cy="20" rx="5" ry="5.8" fill="#fff" stroke={INK} strokeWidth="1.8" /><ellipse cx="31.5" cy="20" rx="5" ry="5.8" fill="#fff" stroke={INK} strokeWidth="1.8" /><circle cx="16.5" cy="21" r="2.6" fill={INK} /><circle cx="31.5" cy="21" r="2.6" fill={INK} /></g><ellipse className="rx-mouth" cx="24" cy="34.5" rx="5" ry="6.4" fill="#5A1A28" stroke={INK} strokeWidth="2" /></g>,
  sad: <><g className="rx-a"><path d="M9.5 14.5q5 1.5 9-2.5M38.5 14.5q-5 1.5-9-2.5" {...S} strokeWidth="3" /><Eyes y={21} /><path d="M16 35q8-6 16 0" {...S} /></g><path className="rx-a rx-tear" d="M33.5 25q-4 5.2 0 7.2 4-2 0-7.2z" fill="#5DB8FF" stroke="#fff" strokeWidth="1.2" /></>,
  angry: <g className="rx-a"><circle className="rx-flush" cx="24" cy="26" r="19" fill="#FF2B2B" opacity=".25" /><path d="M9.5 13.5l11 4.6M38.5 13.5l-11 4.6" {...S} strokeWidth="4" /><g fill={INK}><ellipse cx="16.5" cy="23" rx="3" ry="3.2" /><ellipse cx="31.5" cy="23" rx="3" ry="3.2" /></g><path d="M16 38q8-7 16 0" {...S} /></g>,
  spark: <g className="rx-a rx-twinkle"><path d="M24 6l5 13 13 5-13 5-5 13-5-13-13-5 13-5z" fill="#FFD84D" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" /><g fill={INK}><ellipse cx="20.5" cy="23" rx="1.8" ry="2.3" /><ellipse cx="27.5" cy="23" rx="1.8" ry="2.3" /></g><path d="M21 28q3 2.4 6 0" {...S} strokeWidth="2" /><path d="M38 7v6M35 10h6" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" /></g>,
  respect: <g className="rx-a"><g className="rx-hl"><rect x="11" y="13" width="12" height="25" rx="6" fill="#FFCB9A" stroke="#fff" strokeWidth="1.6" transform="rotate(-16 17 25)" /></g><g className="rx-hr"><rect x="25" y="13" width="12" height="25" rx="6" fill="#FFD9B0" stroke="#fff" strokeWidth="1.6" transform="rotate(16 31 25)" /></g><path d="M7 11l3 3M41 11l-3 3M24 5v4" stroke="#FFF4B0" strokeWidth="2.6" strokeLinecap="round" /></g>,
  rocket: <g className="rx-a rx-lift"><path className="rx-flame" d="M19.5 33q4.5 12 9 0z" fill="#FFB020" stroke="#FF5A1F" strokeWidth="1.6" /><path d="M17 31q-7 2-7 8 5-1 8-4zM31 31q7 2 7 8-5-1-8-4z" fill="#FF4F4F" /><path d="M24 5.5c6.5 5 8.5 13 7 26H17c-1.500-13 .5-21 7-26z" fill="#fff" stroke="#D9DEF5" strokeWidth="1.2" /><circle cx="24" cy="18" r="3.6" fill="#38BDF8" stroke="#2A1F7A" strokeWidth="1.8" /><path d="M17.5 27h13" stroke="#FF4F4F" strokeWidth="2.6" /></g>,
};

export function RxIcon({ type = 'like', size = 24, animate = false, className = '' }) {
  const id = 'rg' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const c = COL[type] || COL.like;
  const heart = type === 'love';
  return (
    <svg className={'rxi rxi-' + type + (animate ? ' rx-on' : '') + (className ? ' ' + className : '')} width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <defs><linearGradient id={id} x1="0.2" y1="0" x2="0.8" y2="1"><stop offset="0" stopColor={c[0]} /><stop offset="1" stopColor={c[1]} /></linearGradient></defs>
      {heart
        ? <g className="rx-a rx-beat"><path d="M24 44C6 32 2.500 21 6.500 13.500c4-7 13-6 17.500 1 4.500-7 13.500-8 17.500-1 4 7.500.5 18.500-17.500 30.500z" fill={'url(#' + id + ')'} /><path d="M11 15c1.500-3.500 6-4.500 9-2" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" fill="none" opacity=".55" /></g>
        : <><path d={SQ} fill={'url(#' + id + ')'} />{ART[type] || ART.like}<ellipse cx="17" cy="10" rx="10" ry="4.6" fill="#fff" opacity=".32" transform="rotate(-18 17 10)" /></>}
    </svg>
  );
}
export default RxIcon;
