import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore, me, addPost, addPostOnline } from './store.js';
import { Empty, go, toast } from './ui.jsx';

// =====================================================================
// Knowledge labs. Science Lab uses real formulas (no fake data), the studios work on your phone only
// (nothing is uploaded unless you choose "Post to feed"), World Timeline is a small hand-checked list of well known events.
// =====================================================================
const Head = ({ title, back = '#/learn' }) => <div className="page-head"><button className="icon-btn" aria-label="Back" onClick={() => go(back)}>←</button><h1>{title}</h1><div /></div>;
const uid = () => Math.random().toString(36).slice(2, 10);
const fmt = (n, d = 2) => (Number.isFinite(n) ? Number(n.toFixed(d)).toString() : '—');
const Slider = ({ label, unit = '', min, max, step = 1, value, onChange }) => (
  <label className="lab-slider"><span><b>{label}</b><em>{fmt(value, step < 1 ? 2 : 0)} {unit}</em></span>
    <input type="range" min={min} max={max} step={step} value={value} aria-label={label} onChange={(e) => onChange(Number(e.target.value))} /></label>
);
const Choice = ({ label, value, options, onChange }) => (
  <div className="lab-choice" role="group" aria-label={label}><b>{label}</b><div className="row gap" style={{ flexWrap: 'wrap' }}>{options.map(([k, name]) => <button key={k} type="button" className={'lab-chip' + (value === k ? ' on' : '')} aria-pressed={value === k} onClick={() => onChange(k)}>{name}</button>)}</div></div>
);
const PLANETS = [['earth', 'Earth', 9.81], ['moon', 'Moon', 1.62], ['mars', 'Mars', 3.71], ['jupiter', 'Jupiter', 24.79]];
const gOf = (k) => PLANETS.find((p) => p[0] === k)[2];
const planetOpts = PLANETS.map(([k, n, g]) => [k, n + ' (' + g + ')']);

/** Runs draw(ctx, w, h, t) every frame while `run` is true; also draws once when deps change. */
function useCanvas(draw, run, deps) {
  const ref = useRef(null); const t0 = useRef(0); const raf = useRef(0); const fn = useRef(draw); fn.current = draw;
  useEffect(() => {
    const c = ref.current; if (!c) return undefined; const x = c.getContext('2d'); t0.current = performance.now();
    const frame = (now) => { x.clearRect(0, 0, c.width, c.height); fn.current(x, c.width, c.height, (now - t0.current) / 1000); if (run) raf.current = requestAnimationFrame(frame); };
    frame(performance.now());
    return () => cancelAnimationFrame(raf.current);
  }, [run, ...deps]); // eslint-disable-line
  return ref;
}
const Cv = ({ cref, h = 300, label }) => <canvas ref={cref} width={640} height={h} role="img" aria-label={label} className="lab-canvas" />;

// ---------- 1. Projectile ----------
function Projectile() {
  const [angle, setAngle] = useState(45); const [speed, setSpeed] = useState(22); const [pl, setPl] = useState('earth'); const [shot, setShot] = useState(0);
  const g = gOf(pl); const a = angle * Math.PI / 180;
  const T = 2 * speed * Math.sin(a) / g; const R = speed * speed * Math.sin(2 * a) / g; const H = (speed * Math.sin(a)) ** 2 / (2 * g);
  const ref = useCanvas((x, w, h, t) => {
    const pad = 30; const sx = (w - 2 * pad) / Math.max(R, 1); const sy = (h - 2 * pad) / Math.max(H * 1.15, 1); const s = Math.min(sx, sy);
    x.fillStyle = '#e8f1ff'; x.fillRect(0, 0, w, h); x.fillStyle = '#7bbf6a'; x.fillRect(0, h - pad, w, pad);
    x.strokeStyle = '#2563eb'; x.setLineDash([6, 6]); x.lineWidth = 2; x.beginPath();
    for (let i = 0; i <= 80; i++) { const tt = T * i / 80; const px = pad + speed * Math.cos(a) * tt * s; const py = h - pad - (speed * Math.sin(a) * tt - 0.5 * g * tt * tt) * s; if (i) x.lineTo(px, py); else x.moveTo(px, py); }
    x.stroke(); x.setLineDash([]);
    const tt = shot ? Math.min(t, T) : 0; const bx = pad + speed * Math.cos(a) * tt * s; const by = h - pad - Math.max(0, speed * Math.sin(a) * tt - 0.5 * g * tt * tt) * s;
    x.fillStyle = '#e11d48'; x.beginPath(); x.arc(bx, by, 9, 0, 7); x.fill();
    x.fillStyle = '#0f172a'; x.font = '14px sans-serif'; x.fillText(shot ? 't = ' + fmt(tt) + ' s' : 'Tap Launch', 10, 20);
  }, !!shot, [angle, speed, pl, shot]);
  return (
    <div className="stack">
      <Cv cref={ref} label="Projectile path" />
      <Slider label="Launch angle" unit="°" min={5} max={85} value={angle} onChange={(v) => { setAngle(v); setShot(0); }} />
      <Slider label="Launch speed" unit="m/s" min={5} max={50} value={speed} onChange={(v) => { setSpeed(v); setShot(0); }} />
      <Choice label="Gravity (m/s²)" value={pl} options={planetOpts} onChange={(v) => { setPl(v); setShot(0); }} />
      <button className="btn primary" onClick={() => setShot(Date.now())}>Launch</button>
      <div className="lab-out"><div><small>Time in the air</small><b>{fmt(T)} s</b></div><div><small>Range</small><b>{fmt(R)} m</b></div><div><small>Highest point</small><b>{fmt(H)} m</b></div></div>
      <p className="muted">Formulas: time = 2·v·sin θ / g, range = v²·sin 2θ / g, height = (v·sin θ)² / 2g. There is no air resistance here, so a real ball would fly a shorter distance. Try 45° for the longest range, and compare the Moon with Jupiter.</p>
    </div>
  );
}

// ---------- 2. Pendulum (real motion, not only the formula) ----------
function Pendulum() {
  const [L, setL] = useState(1); const [amp, setAmp] = useState(30); const [pl, setPl] = useState('earth'); const [reset, setReset] = useState(0);
  const g = gOf(pl); const small = 2 * Math.PI * Math.sqrt(L / g);
  const sim = useRef({ th: 0, w: 0, t: 0, last: -1, per: 0, ups: [] });
  useEffect(() => { sim.current = { th: amp * Math.PI / 180, w: 0, t: 0, last: 0, per: 0, ups: [] }; }, [L, amp, pl, reset]);
  const [per, setPer] = useState(0);
  const ref = useCanvas((x, w, h) => {
    const s = sim.current; const now = performance.now() / 1000; const dt0 = Math.min(0.05, s.last > 0 ? now - s.last : 0); s.last = now;
    const n = Math.max(1, Math.ceil(dt0 / 0.002)); const dt = dt0 / n;
    for (let i = 0; i < n; i++) { const prev = s.th; s.w += -(g / L) * Math.sin(s.th) * dt; s.th += s.w * dt; s.t += dt; if (prev < 0 && s.th >= 0) { s.ups.push(s.t); if (s.ups.length > 1) { s.per = s.ups[s.ups.length - 1] - s.ups[s.ups.length - 2]; } } }
    if (s.per && Math.abs(s.per - per) > 0.002) setPer(s.per);
    x.fillStyle = '#f1f5ff'; x.fillRect(0, 0, w, h); const px = w / 2; const py = 30; const len = Math.min(h - 70, 60 + L * 70);
    const bx = px + Math.sin(s.th) * len; const by = py + Math.cos(s.th) * len;
    x.strokeStyle = '#475569'; x.lineWidth = 3; x.beginPath(); x.moveTo(px, py); x.lineTo(bx, by); x.stroke();
    x.fillStyle = '#0757f5'; x.beginPath(); x.arc(bx, by, 16, 0, 7); x.fill(); x.fillStyle = '#334155'; x.fillRect(px - 40, py - 8, 80, 8);
    x.fillStyle = '#0f172a'; x.font = '14px sans-serif'; x.fillText('time ' + fmt(s.t, 1) + ' s', 10, 20);
  }, true, [L, amp, pl, reset]);
  return (
    <div className="stack">
      <Cv cref={ref} h={320} label="Pendulum swinging" />
      <Slider label="String length" unit="m" min={0.2} max={3} step={0.1} value={L} onChange={setL} />
      <Slider label="Starting angle" unit="°" min={5} max={80} value={amp} onChange={setAmp} />
      <Choice label="Gravity (m/s²)" value={pl} options={planetOpts} onChange={setPl} />
      <button className="btn ghost" onClick={() => setReset(Date.now())}>Restart swing</button>
      <div className="lab-out"><div><small>Small-swing formula</small><b>{fmt(small)} s</b></div><div><small>Measured in this swing</small><b>{per ? fmt(per) + ' s' : 'measuring…'}</b></div></div>
      <p className="muted">Formula: T = 2π·√(L / g). It works well for small angles. The measured value comes from the real swing and gets longer when you start from a big angle. The weight of the ball does not change the period.</p>
    </div>
  );
}

// ---------- 3. Circuit ----------
function Circuit() {
  const [V, setV] = useState(9); const [r1, setR1] = useState(100); const [r2, setR2] = useState(220); const [mode, setMode] = useState('series');
  const ser = mode === 'series'; const Rt = ser ? r1 + r2 : (r1 * r2) / (r1 + r2); const I = V / Rt;
  const v1 = ser ? I * r1 : V; const v2 = ser ? I * r2 : V; const i1 = v1 / r1; const i2 = v2 / r2;
  return (
    <div className="stack">
      <svg viewBox="0 0 320 150" className="lab-canvas" role="img" aria-label={'Circuit with a battery and two resistors in ' + mode}>
        <rect width="320" height="150" fill="#f1f5ff" rx="12" />
        <g stroke="#334155" strokeWidth="3" fill="none">
          {ser ? <path d="M40 40H110M110 40 L120 30 L135 50 L150 30 L165 50 L180 30 L190 40H210 L220 30 L235 50 L250 30 L265 50 L280 40V110H40V40" /> : <>
            <path d="M40 40H100V30M100 30H240M100 30V50M240 30V50M40 110H100M100 110V90M240 110V90M240 110H280V40H240" /><path d="M100 50L90 58 100 66 110 74 100 82V90M240 50L230 58 240 66 250 74 240 82V90" /></>}
          <path d="M40 60V90" strokeWidth="6" /><path d="M30 70V82" strokeWidth="3" />
        </g>
        <g fontSize="13" fill="#0f172a" fontFamily="sans-serif"><text x="48" y="80">{fmt(V, 0)} V</text><text x={ser ? 130 : 112} y={ser ? 22 : 62}>R1 {r1} Ω</text><text x={ser ? 220 : 252} y={ser ? 22 : 62}>R2 {r2} Ω</text></g>
      </svg>
      <Choice label="Wiring" value={mode} options={[['series', 'In series (one after the other)'], ['parallel', 'In parallel (side by side)']]} onChange={setMode} />
      <Slider label="Battery voltage" unit="V" min={1} max={24} value={V} onChange={setV} />
      <Slider label="Resistor R1" unit="Ω" min={10} max={1000} step={10} value={r1} onChange={setR1} />
      <Slider label="Resistor R2" unit="Ω" min={10} max={1000} step={10} value={r2} onChange={setR2} />
      <div className="lab-out"><div><small>Total resistance</small><b>{fmt(Rt, 1)} Ω</b></div><div><small>Current from battery</small><b>{fmt(I * 1000, 1)} mA</b></div><div><small>Total power</small><b>{fmt(V * I * 1000, 1)} mW</b></div></div>
      <div className="lab-out"><div><small>R1: voltage / current</small><b>{fmt(v1)} V · {fmt(i1 * 1000, 1)} mA</b></div><div><small>R2: voltage / current</small><b>{fmt(v2)} V · {fmt(i2 * 1000, 1)} mA</b></div></div>
      <p className="muted">Ohm's law: V = I × R, power P = V × I. In series the same current flows through both resistors and the voltages add up to the battery voltage. In parallel both get the full battery voltage and the currents add up. Ideal parts, no battery resistance.</p>
    </div>
  );
}

// ---------- 4. Waves and sound ----------
function Waves() {
  const [f, setF] = useState(440); const [amp, setAmp] = useState(0.8); const [med, setMed] = useState('air');
  const SPEED = { air: 343, water: 1480, steel: 5960 }; const v = SPEED[med]; const lam = v / f;
  const ref = useCanvas((x, w, h) => {
    x.fillStyle = '#f1f5ff'; x.fillRect(0, 0, w, h); x.strokeStyle = '#cbd5e1'; x.beginPath(); x.moveTo(0, h / 2); x.lineTo(w, h / 2); x.stroke();
    const win = Math.min(0.02, 4 / f); x.strokeStyle = '#7c3aed'; x.lineWidth = 3; x.beginPath();
    for (let i = 0; i <= w; i++) { const tt = (i / w) * win; const y = h / 2 - Math.sin(2 * Math.PI * f * tt) * amp * (h / 2 - 20); if (i) x.lineTo(i, y); else x.moveTo(i, y); }
    x.stroke(); x.fillStyle = '#0f172a'; x.font = '13px sans-serif'; x.fillText('shows ' + fmt(win * 1000, 1) + ' milliseconds of the wave', 10, 18);
  }, false, [f, amp]);
  const play = () => {
    try {
      const A = window.AudioContext || window.webkitAudioContext; const ctx = new A(); const o = ctx.createOscillator(); const gn = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f; gn.gain.value = 0.0001; o.connect(gn); gn.connect(ctx.destination); o.start();
      gn.gain.exponentialRampToValueAtTime(Math.max(0.001, amp * 0.25), ctx.currentTime + 0.05); gn.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.3); o.stop(ctx.currentTime + 1.4); setTimeout(() => ctx.close(), 1700);
    } catch (e) { toast('Sound is not available on this device.'); }
  };
  return (
    <div className="stack">
      <Cv cref={ref} h={240} label="Sound wave" />
      <Slider label="Frequency" unit="Hz" min={50} max={2000} step={10} value={f} onChange={setF} />
      <Slider label="Loudness (amplitude)" min={0.1} max={1} step={0.1} value={amp} onChange={setAmp} />
      <Choice label="Travels through" value={med} options={[['air', 'Air 343 m/s'], ['water', 'Water 1480 m/s'], ['steel', 'Steel 5960 m/s']]} onChange={setMed} />
      <button className="btn primary" onClick={play}>▶ Play this tone</button>
      <div className="lab-out"><div><small>One wave takes</small><b>{fmt(1000 / f, 2)} ms</b></div><div><small>Wavelength</small><b>{fmt(lam, 2)} m</b></div></div>
      <p className="muted">Formula: wavelength = speed ÷ frequency. A higher frequency means a higher pitch and a shorter wave. People hear roughly 20 Hz to 20,000 Hz. Keep the phone volume low before you play a tone.</p>
    </div>
  );
}

// ---------- 5. Gas law ----------
function Gas() {
  const [n, setN] = useState(1); const [Tc, setTc] = useState(25); const [Vl, setVl] = useState(24);
  const K = Tc + 273.15; const P = (n * 8.314 * K) / (Vl / 1000); const kPa = P / 1000;
  const parts = useRef([]); const count = Math.round(n * 24);
  useEffect(() => { parts.current = Array.from({ length: count }, () => ({ x: Math.random(), y: Math.random(), a: Math.random() * 6.283 })); }, [count]);
  const ref = useCanvas((x, w, h) => {
    x.fillStyle = '#f1f5ff'; x.fillRect(0, 0, w, h); const bw = w * (0.25 + 0.7 * (Vl - 5) / 45); x.strokeStyle = '#0757f5'; x.lineWidth = 4; x.strokeRect(8, 8, bw, h - 16);
    const sp = 0.0035 * Math.sqrt(K / 300); x.fillStyle = '#e11d48';
    parts.current.forEach((p) => { p.x += Math.cos(p.a) * sp; p.y += Math.sin(p.a) * sp * (w / h) * 0.6; if (p.x < 0 || p.x > 1) { p.a = Math.PI - p.a; p.x = Math.min(1, Math.max(0, p.x)); } if (p.y < 0 || p.y > 1) { p.a = -p.a; p.y = Math.min(1, Math.max(0, p.y)); } x.beginPath(); x.arc(14 + p.x * (bw - 12), 14 + p.y * (h - 28), 4, 0, 7); x.fill(); });
  }, true, [K, Vl, n]);
  return (
    <div className="stack">
      <Cv cref={ref} h={260} label="Gas particles in a box" />
      <Slider label="Amount of gas" unit="mol" min={0.5} max={3} step={0.5} value={n} onChange={setN} />
      <Slider label="Temperature" unit="°C" min={-50} max={200} step={5} value={Tc} onChange={setTc} />
      <Slider label="Volume" unit="L" min={5} max={50} value={Vl} onChange={setVl} />
      <div className="lab-out"><div><small>Pressure</small><b>{fmt(kPa, 1)} kPa</b></div><div><small>In atmospheres</small><b>{fmt(P / 101325, 2)} atm</b></div><div><small>Temperature</small><b>{fmt(K, 1)} K</b></div></div>
      <p className="muted">Ideal gas law: P × V = n × R × T (R = 8.314 J/mol·K, temperature in kelvin). Heat the gas and the particles move faster, so the pressure rises. Make the box smaller and the pressure rises too. Real gases only follow this approximately. The dots are a picture, not a count of real molecules.</p>
    </div>
  );
}

// ---------- 6. pH scale ----------
const PH_EXAMPLES = [[1, 'Battery acid'], [2, 'Lemon juice'], [3, 'Vinegar'], [5, 'Black coffee'], [7, 'Pure water (25 °C)'], [8, 'Sea water'], [9, 'Baking soda solution'], [11, 'Household ammonia'], [13, 'Bleach']];
function PH() {
  const [ph, setPh] = useState(7);
  const H = 10 ** -ph; const OH = 10 ** -(14 - ph); const kind = ph < 6.95 ? 'acidic' : ph > 7.05 ? 'basic (alkaline)' : 'neutral';
  const near = PH_EXAMPLES.slice().sort((a, b) => Math.abs(a[0] - ph) - Math.abs(b[0] - ph)).slice(0, 2);
  const col = `hsl(${Math.round(ph / 14 * 270)},75%,52%)`;
  return (
    <div className="stack">
      <div className="lab-ph" style={{ background: 'linear-gradient(90deg,hsl(0,75%,52%),hsl(60,75%,52%),hsl(120,75%,45%),hsl(200,75%,50%),hsl(270,75%,52%))' }}><i style={{ left: (ph / 14 * 100) + '%', background: col }} /></div>
      <Slider label="pH" min={0} max={14} step={0.5} value={ph} onChange={setPh} />
      <div className="lab-out"><div><small>This solution is</small><b>{kind}</b></div><div><small>[H⁺]</small><b>{H.toExponential(1)} mol/L</b></div><div><small>[OH⁻]</small><b>{OH.toExponential(1)} mol/L</b></div></div>
      <p><b>Close to:</b> {near.map((x) => x[1] + ' (about ' + x[0] + ')').join(' and ')}</p>
      <p className="muted">pH = −log₁₀[H⁺]. Each step down is ten times more acidic. The examples are typical values; real products vary. Never taste or mix household chemicals to test this.</p>
    </div>
  );
}

const SIMS = [
  ['projectile', 'Projectile motion', 'Throw a ball: angle, speed and gravity', Projectile], ['pendulum', 'Pendulum', 'Real swing, period measured live', Pendulum],
  ['circuit', 'Electric circuit', 'Ohm\'s law, series and parallel', Circuit], ['waves', 'Sound waves', 'Frequency, wavelength, play the tone', Waves],
  ['gas', 'Gas law', 'Pressure, temperature and volume', Gas], ['ph', 'Acids and bases', 'The pH scale', PH],
];
function Science({ sub }) {
  const cur = SIMS.find((x) => x[0] === sub);
  if (cur) { const C = cur[3]; return <div className="stack"><Head title={cur[1]} back="#/lab/science" /><C /></div>; }
  return (
    <div className="stack"><Head title="Interactive Science Lab" />
      <p className="muted">Six experiments with real formulas. Move the sliders and watch what changes. Results are calculated on your phone; nothing is uploaded.</p>
      <div className="lab-grid">{SIMS.map(([k, n, d]) => <a key={k} className="card pad lab-card" href={'#/lab/science/' + k}><b>{n}</b><small className="muted">{d}</small></a>)}</div>
    </div>
  );
}

export function Labs({ arg }) {
  const [a, b] = String(arg || '').split('/');
  if (a === 'science') return <Science sub={b} />;
  if (a === 'slides') return <Slides />;
  if (a === 'infographic') return <Infographic />;
  if (a === 'timeline') return <WorldTimeline />;
  return <div className="stack"><Head title="Labs" /><Empty title="Pick a lab" text="Open Knowledge hub and choose a lab." /></div>;
}

// =====================================================================
// Shared helpers for the studios (drawing text on a canvas, saving files)
// =====================================================================
const wrap = (x, text, maxW) => {
  const out = [];
  String(text || '').split('\n').forEach((para) => {
    const words = para.split(/\s+/).filter(Boolean); let line = '';
    if (!words.length) { out.push(''); return; }
    words.forEach((w) => { const t = line ? line + ' ' + w : w; if (x.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; });
    out.push(line);
  });
  return out;
};
const saveBlob = (blob, name) => { const a = document.createElement('a'); const url = URL.createObjectURL(blob); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 8000); };
const canvasBlob = (c, type = 'image/png', q) => new Promise((r) => c.toBlob(r, type, q));
const THEMES = {
  ocean: { n: 'Ocean', a: '#0757f5', b: '#0ea5e9', fg: '#ffffff', soft: 'rgba(255,255,255,.82)' },
  sunset: { n: 'Sunset', a: '#e11d48', b: '#f59e0b', fg: '#ffffff', soft: 'rgba(255,255,255,.86)' },
  forest: { n: 'Forest', a: '#166534', b: '#22c55e', fg: '#ffffff', soft: 'rgba(255,255,255,.86)' },
  midnight: { n: 'Midnight', a: '#0f172a', b: '#4338ca', fg: '#ffffff', soft: 'rgba(255,255,255,.8)' },
  berry: { n: 'Berry', a: '#7c3aed', b: '#db2777', fg: '#ffffff', soft: 'rgba(255,255,255,.86)' },
  paper: { n: 'Paper', a: '#fffdf7', b: '#f1ebdd', fg: '#1f2937', soft: '#4b5563' },
};
const themeOpts = Object.entries(THEMES).map(([k, v]) => [k, v.n]);
const bg = (x, w, h, th) => { const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, th.a); g.addColorStop(1, th.b); x.fillStyle = g; x.fillRect(0, 0, w, h); };

// =====================================================================
// Presentation Studio
// =====================================================================
const LAYOUTS = [['title', 'Title slide'], ['bullets', 'Title + points'], ['statement', 'Big statement'], ['two', 'Two columns']];
const SW = 1280; const SH = 720;
function drawSlide(x, s, deck, i, total) {
  const th = THEMES[s.theme || deck.theme || 'ocean']; bg(x, SW, SH, th); x.textBaseline = 'top'; x.fillStyle = th.fg;
  const title = (s.title || '').slice(0, 120); const body = s.body || '';
  if (s.layout === 'title') {
    x.font = '700 84px sans-serif'; const L = wrap(x, title, SW - 200); L.slice(0, 3).forEach((l, k) => x.fillText(l, 100, 200 + k * 100));
    x.font = '400 38px sans-serif'; x.fillStyle = th.soft; wrap(x, body, SW - 200).slice(0, 4).forEach((l, k) => x.fillText(l, 100, 200 + Math.min(L.length, 3) * 100 + 30 + k * 52));
  } else if (s.layout === 'statement') {
    x.font = '700 74px sans-serif'; x.textAlign = 'center'; const L = wrap(x, title || body, SW - 240).slice(0, 5); const top = (SH - L.length * 92) / 2; L.forEach((l, k) => x.fillText(l, SW / 2, top + k * 92)); x.textAlign = 'left';
  } else if (s.layout === 'two') {
    x.font = '700 58px sans-serif'; wrap(x, title, SW - 160).slice(0, 2).forEach((l, k) => x.fillText(l, 80, 60 + k * 70));
    const [c1, c2] = String(body).split(/\n---\n|\n-{3,}\n/); x.font = '400 34px sans-serif'; x.fillStyle = th.soft;
    [[c1, 80], [c2, SW / 2 + 20]].forEach(([t, px]) => wrap(x, t || '', SW / 2 - 120).slice(0, 10).forEach((l, k) => x.fillText(l, px, 220 + k * 46)));
  } else {
    x.font = '700 60px sans-serif'; const T = wrap(x, title, SW - 160).slice(0, 2); T.forEach((l, k) => x.fillText(l, 80, 60 + k * 72));
    x.font = '400 38px sans-serif'; x.fillStyle = th.soft; let y = 70 + T.length * 72 + 50;
    String(body).split('\n').filter((l) => l.trim()).slice(0, 9).forEach((p) => { const L = wrap(x, p.trim(), SW - 220).slice(0, 2); x.fillText('•', 80, y); L.forEach((l) => { x.fillText(l, 130, y); y += 52; }); y += 12; });
  }
  x.font = '400 22px sans-serif'; x.fillStyle = th.soft; x.fillText((deck.name || '').slice(0, 40), 60, SH - 46); x.textAlign = 'right'; x.fillText((i + 1) + ' / ' + total, SW - 60, SH - 46); x.textAlign = 'left';
}
const b64 = (u) => { const s = atob(u.split(',')[1]); const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; };
/** A small PDF writer: one JPEG picture per page. No library, no network. */
export function makePdf(jpegs, pw, ph, iw, ih) {
  const enc = (s) => new TextEncoder().encode(s); const parts = []; const offs = []; let len = 0;
  const push = (b) => { parts.push(b); len += b.length; };
  const obj = (id, body) => { offs[id] = len; push(enc(id + ' 0 obj\n' + body + '\nendobj\n')); };
  push(enc('%PDF-1.4\n'));
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [' + jpegs.map((_, i) => (3 + i * 3) + ' 0 R').join(' ') + '] /Count ' + jpegs.length + ' >>');
  jpegs.forEach((jp, i) => {
    const p = 3 + i * 3; const content = 'q ' + pw + ' 0 0 ' + ph + ' 0 0 cm /Im0 Do Q';
    obj(p, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + pw + ' ' + ph + '] /Resources << /XObject << /Im0 ' + (p + 2) + ' 0 R >> >> /Contents ' + (p + 1) + ' 0 R >>');
    obj(p + 1, '<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream');
    offs[p + 2] = len; push(enc((p + 2) + ' 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + iw + ' /Height ' + ih + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jp.length + ' >>\nstream\n')); push(jp); push(enc('\nendstream\nendobj\n'));
  });
  const total = 3 + jpegs.length * 3; const at = len; let xr = 'xref\n0 ' + total + '\n0000000000 65535 f \n';
  for (let i = 1; i < total; i++) xr += String(offs[i]).padStart(10, '0') + ' 00000 n \n';
  push(enc(xr + 'trailer\n<< /Size ' + total + ' /Root 1 0 R >>\nstartxref\n' + at + '\n%%EOF'));
  return new Blob(parts, { type: 'application/pdf' });
}
const DK = 'fz_decks';
const loadDecks = () => { try { const d = JSON.parse(localStorage.getItem(DK) || '[]'); return Array.isArray(d) ? d : []; } catch (e) { return []; } };
const saveDecks = (d) => { try { localStorage.setItem(DK, JSON.stringify(d)); return true; } catch (e) { toast('Could not save on this phone (storage is full).'); return false; } };
const newSlide = (layout = 'bullets') => ({ id: uid(), layout, title: '', body: '' });

function Slides() {
  const [decks, setDecks] = useState(loadDecks); const [openId, setOpenId] = useState(''); const [idx, setIdx] = useState(0); const [present, setPresent] = useState(false); const [busy, setBusy] = useState(false);
  const deck = decks.find((d) => d.id === openId); const slide = deck && deck.slides[Math.min(idx, deck.slides.length - 1)];
  const commit = (next) => { setDecks(next); saveDecks(next); };
  const patchDeck = (fn) => commit(decks.map((d) => (d.id === openId ? fn(d) : d)));
  const patchSlide = (p) => patchDeck((d) => ({ ...d, slides: d.slides.map((s, i) => (i === idx ? { ...s, ...p } : s)) }));
  const ref = useRef(null);
  useEffect(() => { if (!ref.current || !deck || !slide) return; drawSlide(ref.current.getContext('2d'), slide, deck, idx, deck.slides.length); });
  useEffect(() => {
    if (!present) return undefined; const k = (e) => { if (e.key === 'Escape') setPresent(false); if (e.key === 'ArrowRight') setIdx((i) => Math.min(i + 1, deck.slides.length - 1)); if (e.key === 'ArrowLeft') setIdx((i) => Math.max(i - 1, 0)); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [present, deck]);
  const make = () => { const n = prompt('Name of your presentation', 'My presentation'); if (!n || !n.trim()) return; const d = { id: uid(), name: n.trim().slice(0, 60), theme: 'ocean', slides: [{ ...newSlide('title'), title: n.trim().slice(0, 60), body: 'Made with FYNZA' }, newSlide('bullets')] }; commit([d, ...decks]); setOpenId(d.id); setIdx(0); };
  const render = async (s, i, total, type = 'image/png', q) => { const c = document.createElement('canvas'); c.width = SW; c.height = SH; drawSlide(c.getContext('2d'), s, deck, i, total); return type === 'image/jpeg' ? c.toDataURL('image/jpeg', q) : c; };
  const exportPdf = async () => { setBusy(true); try { const jp = []; for (let i = 0; i < deck.slides.length; i++) jp.push(b64(await render(deck.slides[i], i, deck.slides.length, 'image/jpeg', 0.92))); saveBlob(makePdf(jp, 960, 540, SW, SH), (deck.name || 'presentation').replace(/[^\w-]+/g, '_') + '.pdf'); toast('PDF saved: ' + deck.slides.length + ' slide(s).'); } catch (e) { toast('Could not make the PDF: ' + e.message); } setBusy(false); };
  const exportPng = async () => { const c = await render(slide, idx, deck.slides.length); saveBlob(await canvasBlob(c), 'slide-' + (idx + 1) + '.png'); };
  if (!deck) {
    return (
      <div className="stack"><Head title="Presentation Studio" />
        <p className="muted">Make slides on your phone, present them full screen, and save them as a PDF. Your presentations are stored on this phone only.</p>
        <button className="btn primary" onClick={make}>+ New presentation</button>
        {!decks.length && <Empty title="No presentations yet" text="Tap New presentation to start." />}
        {decks.map((d) => <div key={d.id} className="card pad row gap"><button className="grow lab-open" onClick={() => { setOpenId(d.id); setIdx(0); }}><b>{d.name}</b><small className="muted"> · {d.slides.length} slide{d.slides.length === 1 ? '' : 's'}</small></button><button className="btn ghost sm" onClick={() => { if (window.confirm('Delete "' + d.name + '" from this phone?')) commit(decks.filter((x) => x.id !== d.id)); }}>Delete</button></div>)}
      </div>
    );
  }
  const n = deck.slides.length; const cur = Math.min(idx, n - 1);
  if (present) {
    return (
      <div className="lab-present" role="dialog" aria-label="Presenting"><canvas ref={ref} width={SW} height={SH} aria-label={'Slide ' + (cur + 1)} />
        <div className="lab-present-bar"><button className="btn ghost" disabled={cur === 0} onClick={() => setIdx(cur - 1)}>◀ Back</button><span>{cur + 1} / {n}</span><button className="btn ghost" disabled={cur === n - 1} onClick={() => setIdx(cur + 1)}>Next ▶</button><button className="btn primary" onClick={() => setPresent(false)}>Exit</button></div></div>
    );
  }
  return (
    <div className="stack"><Head title={deck.name} back="#/lab/slides" />
      <button className="btn ghost sm" style={{ alignSelf: 'flex-start' }} onClick={() => setOpenId('')}>← All presentations</button>
      <canvas ref={ref} width={SW} height={SH} className="lab-canvas" role="img" aria-label={'Slide ' + (cur + 1) + ' preview'} />
      <div className="lab-thumbs" role="tablist" aria-label="Slides">{deck.slides.map((s, i) => <button key={s.id} role="tab" aria-selected={i === cur} className={'lab-chip' + (i === cur ? ' on' : '')} onClick={() => setIdx(i)}>{i + 1}</button>)}<button className="lab-chip" onClick={() => { patchDeck((d) => ({ ...d, slides: [...d.slides, newSlide()] })); setIdx(n); }}>+ Slide</button></div>
      {slide && <section className="card pad stack">
        <Choice label="Layout" value={slide.layout} options={LAYOUTS} onChange={(v) => patchSlide({ layout: v })} />
        <input className="input" aria-label="Slide title" placeholder="Slide title" maxLength={120} value={slide.title} onChange={(e) => patchSlide({ title: e.target.value })} />
        <textarea className="input" aria-label="Slide text" rows={5} maxLength={900} placeholder={slide.layout === 'two' ? 'Left column text\n---\nRight column text' : slide.layout === 'title' ? 'Subtitle' : 'One point per line'} value={slide.body} onChange={(e) => patchSlide({ body: e.target.value })} />
        <Choice label="Colours (whole presentation)" value={deck.theme || 'ocean'} options={themeOpts} onChange={(v) => patchDeck((d) => ({ ...d, theme: v }))} />
        <div className="row gap" style={{ flexWrap: 'wrap' }}>
          <button className="btn ghost sm" disabled={cur === 0} onClick={() => { patchDeck((d) => { const a = d.slides.slice(); [a[cur - 1], a[cur]] = [a[cur], a[cur - 1]]; return { ...d, slides: a }; }); setIdx(cur - 1); }}>◀ Move earlier</button>
          <button className="btn ghost sm" disabled={cur === n - 1} onClick={() => { patchDeck((d) => { const a = d.slides.slice(); [a[cur + 1], a[cur]] = [a[cur], a[cur + 1]]; return { ...d, slides: a }; }); setIdx(cur + 1); }}>Move later ▶</button>
          <button className="btn ghost sm" onClick={() => { patchDeck((d) => { const a = d.slides.slice(); a.splice(cur + 1, 0, { ...slide, id: uid() }); return { ...d, slides: a }; }); setIdx(cur + 1); }}>Duplicate</button>
          <button className="btn ghost sm danger" disabled={n < 2} onClick={() => { patchDeck((d) => ({ ...d, slides: d.slides.filter((_, i) => i !== cur) })); setIdx(Math.max(0, cur - 1)); }}>Delete slide</button>
        </div>
      </section>}
      <div className="row gap" style={{ flexWrap: 'wrap' }}><button className="btn primary grow" onClick={() => setPresent(true)}>▶ Present</button><button className="btn ghost grow" disabled={busy} onClick={exportPdf}>{busy ? 'Making PDF…' : 'Save as PDF'}</button><button className="btn ghost grow" onClick={exportPng}>This slide as picture</button></div>
    </div>
  );
}

// =====================================================================
// Infographic Studio
// =====================================================================
const IW = 1080; const IH = 1350;
function drawInfo(x, d) {
  const th = THEMES[d.theme] || THEMES.ocean; const dark = d.theme !== 'paper'; x.fillStyle = dark ? '#ffffff' : '#fffdf7'; x.fillRect(0, 0, IW, IH);
  const g = x.createLinearGradient(0, 0, IW, 360); g.addColorStop(0, th.a); g.addColorStop(1, th.b); x.fillStyle = g; x.fillRect(0, 0, IW, 360);
  x.textBaseline = 'top'; x.fillStyle = dark ? '#fff' : '#1f2937'; x.font = '700 64px sans-serif'; const T = wrap(x, d.title || 'Your title', IW - 120).slice(0, 3); T.forEach((l, k) => x.fillText(l, 60, 60 + k * 76));
  x.font = '400 32px sans-serif'; x.fillStyle = dark ? 'rgba(255,255,255,.88)' : '#4b5563'; wrap(x, d.subtitle || '', IW - 120).slice(0, 2).forEach((l, k) => x.fillText(l, 60, 60 + T.length * 76 + 10 + k * 40));
  const rows = d.rows.filter((r) => String(r.label).trim()); const top = 420; const ink = '#0f172a'; const cols = [th.a, th.b, '#16a34a', '#f59e0b', '#e11d48', '#7c3aed', '#0891b2', '#475569'];
  if (d.kind === 'bars') {
    const max = Math.max(...rows.map((r) => Math.abs(Number(r.value) || 0)), 1); const rh = Math.min(150, 800 / Math.max(rows.length, 1));
    rows.forEach((r, i) => { const y = top + i * rh; const v = Number(r.value) || 0; x.fillStyle = ink; x.font = '600 30px sans-serif'; x.fillText(String(r.label).slice(0, 34), 60, y); x.fillStyle = '#e5e7eb'; x.fillRect(60, y + 42, IW - 120, 28); x.fillStyle = cols[i % cols.length]; x.fillRect(60, y + 42, Math.max(4, (IW - 120) * Math.abs(v) / max), 28); x.fillStyle = ink; x.font = '700 28px sans-serif'; x.textAlign = 'right'; x.fillText(String(v), IW - 60, y); x.textAlign = 'left'; });
  } else if (d.kind === 'pie') {
    const vals = rows.map((r) => Math.max(0, Number(r.value) || 0)); const sum = vals.reduce((a, b) => a + b, 0) || 1; let a0 = -Math.PI / 2; const cx = IW / 2; const cy = top + 270; const R = 250;
    vals.forEach((v, i) => { const a1 = a0 + (v / sum) * Math.PI * 2; x.fillStyle = cols[i % cols.length]; x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, R, a0, a1); x.closePath(); x.fill(); a0 = a1; });
    x.fillStyle = dark ? '#fff' : '#fffdf7'; x.beginPath(); x.arc(cx, cy, 120, 0, 7); x.fill();
    rows.forEach((r, i) => { const y = top + 570 + i * 44; x.fillStyle = cols[i % cols.length]; x.fillRect(80, y + 4, 28, 28); x.fillStyle = ink; x.font = '600 28px sans-serif'; x.fillText(String(r.label).slice(0, 30), 124, y); x.textAlign = 'right'; x.fillText(Math.round(vals[i] / sum * 100) + '%  (' + vals[i] + ')', IW - 80, y); x.textAlign = 'left'; });
  } else if (d.kind === 'numbers') {
    const per = rows.length > 4 ? 2 : 1; rows.slice(0, 8).forEach((r, i) => { const w = (IW - 120 - (per - 1) * 30) / per; const h = 170; const cx = 60 + (i % per) * (w + 30); const cy = top + Math.floor(i / per) * (h + 24); x.fillStyle = '#f1f5ff'; x.fillRect(cx, cy, w, h); x.fillStyle = cols[i % cols.length]; x.fillRect(cx, cy, 10, h); x.fillStyle = cols[i % cols.length]; x.font = '800 72px sans-serif'; x.fillText(String(r.value).slice(0, 12), cx + 36, cy + 20); x.fillStyle = ink; x.font = '500 28px sans-serif'; wrap(x, String(r.label), w - 60).slice(0, 2).forEach((l, k) => x.fillText(l, cx + 36, cy + 106 + k * 32)); });
  } else {
    rows.slice(0, 7).forEach((r, i) => { const y = top + i * 120; x.fillStyle = cols[i % cols.length]; x.beginPath(); x.arc(100, y + 44, 38, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = '800 40px sans-serif'; x.textAlign = 'center'; x.fillText(String(i + 1), 100, y + 24); x.textAlign = 'left'; x.fillStyle = ink; x.font = '700 32px sans-serif'; x.fillText(String(r.label).slice(0, 40), 170, y + 8); x.font = '400 26px sans-serif'; x.fillStyle = '#475569'; wrap(x, String(r.value || ''), IW - 240).slice(0, 2).forEach((l, k) => x.fillText(l, 170, y + 50 + k * 30)); });
  }
  x.fillStyle = '#64748b'; x.font = '400 24px sans-serif'; if (d.source) wrap(x, 'Source: ' + d.source, IW - 120).slice(0, 2).forEach((l, k) => x.fillText(l, 60, IH - 90 + k * 28)); x.textAlign = 'right'; x.fillText('Made with FYNZA', IW - 60, IH - 50); x.textAlign = 'left';
}
const KINDS = [['bars', 'Bar chart'], ['pie', 'Pie chart'], ['numbers', 'Big numbers'], ['steps', 'Steps']];
function Infographic() {
  const s = useStore(); const user = me(s);
  const [d, setD] = useState({ kind: 'bars', theme: 'ocean', title: 'My title', subtitle: 'What this picture shows', source: '', rows: [{ label: 'First', value: '40' }, { label: 'Second', value: '25' }, { label: 'Third', value: '15' }] });
  const ref = useRef(null); const [busy, setBusy] = useState(false);
  useEffect(() => { if (ref.current) drawInfo(ref.current.getContext('2d'), d); });
  const numeric = d.kind === 'bars' || d.kind === 'pie'; const bad = numeric && d.rows.some((r) => String(r.label).trim() && !Number.isFinite(Number(r.value)));
  const setRow = (i, p) => setD({ ...d, rows: d.rows.map((r, k) => (k === i ? { ...r, ...p } : r)) });
  const save = async () => { if (bad) return toast('Values must be numbers.'); saveBlob(await canvasBlob(ref.current), 'fynza-infographic.png'); };
  const post = async () => {
    if (bad) return toast('Values must be numbers.'); setBusy(true);
    const dataUrl = ref.current.toDataURL('image/jpeg', 0.9); const text = d.title + (d.source ? '\nSource: ' + d.source : '');
    try { if (user?.cloud) { const e = await addPostOnline({ text, imgDataUrl: dataUrl, alt: d.title + '. ' + d.rows.map((r) => r.label + ' ' + r.value).join(', ') }); if (e) toast(e); else { toast('Posted to your feed.'); go('#/feed'); } } else { addPost({ text, img: dataUrl }); toast('Saved to your feed on this phone.'); go('#/feed'); } } catch (e) { toast('Could not post: ' + e.message); }
    setBusy(false);
  };
  return (
    <div className="stack"><Head title="Infographic Studio" />
      <p className="muted">Turn your own numbers into a clean picture. FYNZA does not invent data: type the facts you have and the source, so people can check them.</p>
      <canvas ref={ref} width={IW} height={IH} className="lab-canvas" style={{ maxHeight: 520, objectFit: 'contain' }} role="img" aria-label="Infographic preview" />
      <section className="card pad stack">
        <Choice label="Style" value={d.kind} options={KINDS} onChange={(v) => setD({ ...d, kind: v })} />
        <input className="input" aria-label="Title" placeholder="Title" maxLength={90} value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} />
        <input className="input" aria-label="Subtitle" placeholder="Subtitle (optional)" maxLength={120} value={d.subtitle} onChange={(e) => setD({ ...d, subtitle: e.target.value })} />
        <b>{d.kind === 'steps' ? 'Steps (title, then a short detail)' : d.kind === 'numbers' ? 'Numbers (number, then what it means)' : 'Items (name and number)'}</b>
        {d.rows.map((r, i) => (
          <div key={i} className="row gap">
            {d.kind === 'numbers' ? <><input className="input" style={{ width: 110 }} aria-label={'Number ' + (i + 1)} placeholder="12M" maxLength={12} value={r.value} onChange={(e) => setRow(i, { value: e.target.value })} /><input className="input grow" aria-label={'Meaning ' + (i + 1)} placeholder="What it means" maxLength={50} value={r.label} onChange={(e) => setRow(i, { label: e.target.value })} /></>
              : <><input className="input grow" aria-label={'Name ' + (i + 1)} placeholder={d.kind === 'steps' ? 'Step title' : 'Name'} maxLength={40} value={r.label} onChange={(e) => setRow(i, { label: e.target.value })} /><input className="input" style={{ width: d.kind === 'steps' ? '45%' : 90 }} inputMode={numeric ? 'decimal' : 'text'} aria-label={'Value ' + (i + 1)} placeholder={d.kind === 'steps' ? 'Detail' : '0'} maxLength={d.kind === 'steps' ? 80 : 12} value={r.value} onChange={(e) => setRow(i, { value: e.target.value })} /></>}
            <button className="icon-btn" aria-label={'Remove row ' + (i + 1)} disabled={d.rows.length < 2} onClick={() => setD({ ...d, rows: d.rows.filter((_, k) => k !== i) })}>✕</button>
          </div>
        ))}
        {bad && <p className="muted" style={{ color: '#e11d48' }}>Bar and pie values must be numbers.</p>}
        <button className="btn ghost sm" style={{ alignSelf: 'flex-start' }} disabled={d.rows.length >= 8} onClick={() => setD({ ...d, rows: [...d.rows, { label: '', value: '' }] })}>+ Add row</button>
        <input className="input" aria-label="Source" placeholder="Source of your facts (recommended)" maxLength={120} value={d.source} onChange={(e) => setD({ ...d, source: e.target.value })} />
        <Choice label="Colours" value={d.theme} options={themeOpts} onChange={(v) => setD({ ...d, theme: v })} />
      </section>
      <div className="row gap"><button className="btn ghost grow" onClick={save}>Save picture</button><button className="btn primary grow" disabled={busy} onClick={post}>{busy ? 'Posting…' : 'Post to my feed'}</button></div>
    </div>
  );
}

// =====================================================================
// World Timeline: a small, hand-checked list of widely documented events. Years before 0 are BCE; "c." means about.
// It is not a full history. Each card has a search link so you can read more and check the dates yourself.
// =====================================================================
const EVENTS = [
  [-3200, 'Writing begins in Sumer', 'Early cuneiform writing is used in Mesopotamia to record goods and accounts.', 'Culture', 1],
  [-2560, 'Great Pyramid of Giza finished', 'The largest pyramid of ancient Egypt is completed for King Khufu.', 'Culture', 1],
  [-776, 'First recorded ancient Olympic Games', 'Games held at Olympia in Greece, the earliest ones with written records.', 'Culture', 0],
  [-509, 'Roman Republic begins', 'Rome replaces its kings with elected officials (traditional date).', 'Politics', 1],
  [-221, 'China is unified', 'Qin Shi Huang joins the warring states and becomes the first emperor of China.', 'Politics', 0],
  [-44, 'Julius Caesar is assassinated', 'The Roman leader is killed in the Senate on the Ides of March.', 'Politics', 0],
  [476, 'End of the Western Roman Empire', 'The last western emperor is removed, the usual date for the end of ancient Rome.', 'Politics', 0],
  [1040, 'Movable type in China', 'Bi Sheng invents printing with separate clay letters.', 'Tech', 1],
  [1215, 'Magna Carta', 'English barons make King John accept limits on royal power.', 'Politics', 0],
  [1347, 'Black Death reaches Europe', 'Plague spreads across Europe and kills a large share of the population.', 'Nature', 0],
  [1440, 'Gutenberg\'s printing press', 'Johannes Gutenberg builds a press with movable metal type in Mainz.', 'Tech', 1],
  [1453, 'Fall of Constantinople', 'The Ottoman army takes the capital of the Byzantine Empire.', 'Politics', 0],
  [1492, 'Columbus reaches the Americas', 'Voyage from Spain that began lasting contact between Europe and the Americas.', 'Exploration', 0],
  [1522, 'First voyage around the world', 'The expedition begun by Magellan returns to Spain after sailing around the globe.', 'Exploration', 0],
  [1543, 'Copernicus: the Sun at the centre', 'De revolutionibus is published, setting out a Sun-centred model of the planets.', 'Science', 0],
  [1609, 'Galileo uses a telescope', 'Galileo begins astronomical observations, later seeing the moons of Jupiter.', 'Science', 0],
  [1687, 'Newton\'s Principia', 'Isaac Newton publishes the laws of motion and universal gravitation.', 'Science', 0],
  [1760, 'Industrial Revolution begins', 'Machines and factories spread, starting in Britain (about 1760 to 1840).', 'Tech', 1],
  [1776, 'US Declaration of Independence', 'Thirteen colonies declare independence from Britain.', 'Politics', 0],
  [1789, 'French Revolution begins', 'The Bastille is stormed and the old order in France is challenged.', 'Politics', 0],
  [1796, 'First smallpox vaccine', 'Edward Jenner shows that cowpox protects against smallpox.', 'Science', 0],
  [1804, 'Haiti becomes independent', 'The first nation founded by formerly enslaved people declares independence.', 'Politics', 0],
  [1859, 'Darwin\'s On the Origin of Species', 'Charles Darwin publishes his theory of evolution by natural selection.', 'Science', 0],
  [1869, 'Suez Canal opens; periodic table', 'The canal links the Mediterranean and Red Seas. Mendeleev publishes the periodic table.', 'Tech', 0],
  [1876, 'First telephone patent', 'Alexander Graham Bell is granted a patent for the telephone.', 'Tech', 0],
  [1879, 'Practical electric light bulb', 'Thomas Edison demonstrates a long-lasting incandescent lamp.', 'Tech', 0],
  [1895, 'X-rays discovered', 'Wilhelm Röntgen discovers X-rays.', 'Science', 0],
  [1896, 'First modern Olympic Games', 'The Games are revived in Athens.', 'Culture', 0],
  [1903, 'First powered aeroplane flight', 'The Wright brothers fly at Kitty Hawk, USA.', 'Tech', 0],
  [1905, 'Einstein\'s special relativity', 'Albert Einstein publishes the theory of special relativity and the E = mc² idea.', 'Science', 0],
  [1912, 'The Titanic sinks', 'The liner hits an iceberg on its first voyage in the North Atlantic.', 'Culture', 0],
  [1914, 'First World War begins', 'War spreads across Europe and beyond, lasting until 1918.', 'Politics', 0],
  [1918, 'Influenza pandemic', 'A flu pandemic (1918 to 1919) infects a large part of the world.', 'Nature', 0],
  [1928, 'Penicillin discovered', 'Alexander Fleming notices mould that kills bacteria.', 'Science', 0],
  [1939, 'Second World War begins', 'The war lasts until 1945.', 'Politics', 0],
  [1945, 'United Nations founded', 'The UN begins after the Second World War ends.', 'Politics', 0],
  [1947, 'India and Pakistan independence', 'British rule in South Asia ends and two new countries are created.', 'Politics', 0],
  [1948, 'Universal Declaration of Human Rights', 'The UN General Assembly adopts it on 10 December.', 'Politics', 0],
  [1953, 'Structure of DNA published', 'Watson and Crick describe the double helix.', 'Science', 0],
  [1957, 'Sputnik 1', 'The first artificial satellite is launched by the Soviet Union.', 'Tech', 0],
  [1961, 'First human in space', 'Yuri Gagarin orbits the Earth.', 'Exploration', 0],
  [1963, '"I Have a Dream" speech', 'Martin Luther King Jr. speaks at the March on Washington.', 'Culture', 0],
  [1969, 'Humans land on the Moon', 'Apollo 11 astronauts Neil Armstrong and Buzz Aldrin walk on the Moon.', 'Exploration', 0],
  [1971, 'Bangladesh independence', 'Bangladesh becomes independent on 16 December after the Liberation War.', 'Politics', 0],
  [1971, 'First network email', 'Ray Tomlinson sends a message between computers on ARPANET.', 'Tech', 0],
  [1989, 'Berlin Wall falls; the Web is proposed', 'Border crossings open in Berlin. Tim Berners-Lee proposes the World Wide Web.', 'Politics', 0],
  [1990, 'Hubble Space Telescope launched', 'A large telescope is placed in orbit around the Earth.', 'Exploration', 0],
  [1991, 'Soviet Union dissolves', 'Fifteen new countries emerge.', 'Politics', 0],
  [1994, 'End of apartheid in South Africa', 'First multiracial elections; Nelson Mandela becomes president.', 'Politics', 0],
  [2001, 'Wikipedia launched', 'The free online encyclopedia begins on 15 January.', 'Tech', 0],
  [2003, 'Human genome sequenced', 'The Human Genome Project announces a complete reading of human DNA.', 'Science', 0],
  [2007, 'First iPhone', 'Smartphones with touch screens become widespread after this launch.', 'Tech', 0],
  [2008, 'Global financial crisis', 'Banking failures start a worldwide recession.', 'Politics', 0],
  [2012, 'Higgs boson announced', 'CERN scientists announce the discovery of a particle that fits the Higgs boson.', 'Science', 0],
  [2015, 'Paris climate agreement', 'Nearly all countries agree to limit global warming.', 'Politics', 0],
  [2016, 'Gravitational waves announced', 'LIGO announces the first direct detection (seen in 2015).', 'Science', 0],
  [2020, 'COVID-19 declared a pandemic', 'The WHO declares a pandemic on 11 March. The first vaccines are approved by the end of the year.', 'Nature', 0],
];
const TAGS = ['All', 'Science', 'Tech', 'Politics', 'Culture', 'Exploration', 'Nature'];
const yr = (y, ap) => (y < 0 ? Math.abs(y) + ' BCE' : String(y)) + '';
function WorldTimeline() {
  const [tag, setTag] = useState('All'); const [q, setQ] = useState('');
  const list = useMemo(() => EVENTS.filter((e) => (tag === 'All' || e[3] === tag) && (!q.trim() || (e[1] + ' ' + e[2]).toLowerCase().includes(q.trim().toLowerCase()))), [tag, q]);
  return (
    <div className="stack"><Head title="World Timeline" />
      <p className="muted">{EVENTS.length} well-known events, oldest first. It is a small starting list picked by FYNZA, not a full history. Tap Read more to search for the event and check the date yourself. Dates marked "c." are approximate.</p>
      <input className="input" type="search" aria-label="Search events" placeholder="Search events, for example moon or printing" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="row gap" style={{ flexWrap: 'wrap' }}>{TAGS.map((t) => <button key={t} className={'lab-chip' + (tag === t ? ' on' : '')} aria-pressed={tag === t} onClick={() => setTag(t)}>{t}</button>)}</div>
      {!list.length && <Empty title="No events found" text="Try another word or choose All." />}
      <ol className="lab-tl">{list.map((e, i) => <li key={e[0] + e[1]}><span className="lab-year">{e[4] ? 'c. ' : ''}{yr(e[0])}</span><div className="card pad"><b>{e[1]}</b><p>{e[2]}</p><div className="row gap"><small className="muted">{e[3]}</small><a className="btn ghost sm" href={'https://en.wikipedia.org/wiki/Special:Search?search=' + encodeURIComponent(e[1].replace(/;.*$/, ''))} target="_blank" rel="noreferrer">Read more ↗</a></div></div></li>)}</ol>
    </div>
  );
}
