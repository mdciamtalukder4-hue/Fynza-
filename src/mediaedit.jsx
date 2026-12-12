import { useEffect, useRef, useState } from 'react';
import { Sheet, toast } from './ui.jsx';

const FILTERS = [['None', ''], ['Warm', 'sepia(.35) saturate(1.3)'], ['Cool', 'hue-rotate(185deg) saturate(1.1)'], ['B&W', 'grayscale(1)'], ['Vivid', 'saturate(1.7) contrast(1.1)'], ['Fade', 'contrast(.85) brightness(1.12) saturate(.8)']];
const RATIOS = [['Original', 0], ['1:1', 1], ['4:5', 0.8], ['16:9', 16 / 9], ['9:16', 9 / 16]];
const STICKERS = ['😀', '😍', '🔥', '❤️', '🎉', '👍', '😂', '✨', '🌈', '💯'];

function draw(canvas, img, o, maxW) {
  const rot = o.rot % 360; const swap = rot === 90 || rot === 270;
  const sw = swap ? img.height : img.width; const sh = swap ? img.width : img.height;
  let cw = sw; let ch = sh;
  if (o.ratio) { if (sw / sh > o.ratio) cw = Math.round(sh * o.ratio); else ch = Math.round(sw / o.ratio); }
  cw = Math.round(cw / o.zoom); ch = Math.round(ch / o.zoom);
  const ox = Math.round((sw - cw) * o.px); const oy = Math.round((sh - ch) * o.py);
  const scale = Math.min(1, maxW / cw);
  canvas.width = Math.max(1, Math.round(cw * scale)); canvas.height = Math.max(1, Math.round(ch * scale));
  const g = canvas.getContext('2d');
  g.save(); g.scale(scale, scale);
  g.filter = `brightness(${o.br}%) contrast(${o.ct}%) saturate(${o.sat}%) ${o.filter}`;
  g.translate(-ox, -oy);
  g.translate(sw / 2, sh / 2); g.rotate((rot * Math.PI) / 180); g.drawImage(img, -img.width / 2, -img.height / 2);
  g.restore();
  g.filter = 'none';
  const fs = canvas.height * 0.09 * o.tsize;
  if (o.text) { g.font = `800 ${fs}px sans-serif`; g.textAlign = 'center'; g.lineWidth = fs / 8; g.strokeStyle = 'rgba(0,0,0,.6)'; g.fillStyle = o.tcolor; const x = canvas.width * o.tx; const y = canvas.height * o.ty; g.strokeText(o.text, x, y); g.fillText(o.text, x, y); }
  if (o.sticker) { g.font = `${canvas.height * 0.18}px serif`; g.textAlign = 'center'; g.fillText(o.sticker, canvas.width * o.sx, canvas.height * o.sy); }
}

/** Photo editor: crop (ratio, zoom, position), rotate, brightness/contrast/colour, filters, text and sticker. The original is never changed; "Done" returns a new picture. */
export function PhotoEditor({ src, onDone, onClose }) {
  const ref = useRef(); const imgRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [o, setO] = useState({ rot: 0, ratio: 0, zoom: 1, px: 0.5, py: 0.5, br: 100, ct: 100, sat: 100, filter: '', text: '', tcolor: '#ffffff', tsize: 1, tx: 0.5, ty: 0.85, sticker: '', sx: 0.5, sy: 0.5 });
  const set = (k, v) => setO((p) => ({ ...p, [k]: v }));
  useEffect(() => { const im = new Image(); im.onload = () => { imgRef.current = im; setReady(true); }; im.src = src; }, [src]);
  useEffect(() => { if (ready && ref.current) draw(ref.current, imgRef.current, o, 720); }, [ready, o]);
  const done = () => { try { const c = document.createElement('canvas'); draw(c, imgRef.current, o, 1600); onDone(c.toDataURL('image/jpeg', 0.88)); } catch (e) { toast('Could not edit this picture.'); } };
  const Range = ({ k, label, min, max, step = 1 }) => <label className="pe-row"><span>{label}</span><input type="range" min={min} max={max} step={step} value={o[k]} onChange={(e) => set(k, +e.target.value)} aria-label={label} /></label>;
  return (
    <Sheet title="Edit photo" onClose={onClose}>
      <canvas ref={ref} className="pe-canvas" aria-label="Photo preview" />
      <div className="pe-tools">
        <div className="chips">{RATIOS.map(([l, r]) => <button key={l} className={'chip' + (o.ratio === r ? ' on' : '')} onClick={() => set('ratio', r)}>{l}</button>)}<button className="chip" onClick={() => set('rot', (o.rot + 90) % 360)}>⟳ Rotate</button></div>
        <Range k="zoom" label="Zoom" min={1} max={3} step={0.05} /><Range k="px" label="Move ↔" min={0} max={1} step={0.01} /><Range k="py" label="Move ↕" min={0} max={1} step={0.01} />
        <Range k="br" label="Brightness" min={50} max={150} /><Range k="ct" label="Contrast" min={50} max={150} /><Range k="sat" label="Colour" min={0} max={200} />
        <div className="chips">{FILTERS.map(([l, f]) => <button key={l} className={'chip' + (o.filter === f ? ' on' : '')} onClick={() => set('filter', f)}>{l}</button>)}</div>
        <input className="input" maxLength={60} placeholder="Add text on the photo" value={o.text} onChange={(e) => set('text', e.target.value)} />
        {o.text && <><Range k="tsize" label="Text size" min={0.5} max={2.5} step={0.1} /><Range k="tx" label="Text ↔" min={0.05} max={0.95} step={0.01} /><Range k="ty" label="Text ↕" min={0.08} max={0.95} step={0.01} /><div className="chips">{['#ffffff', '#facc15', '#f43f5e', '#22d3ee', '#111111'].map((c) => <button key={c} className="chip" style={{ background: c, outline: o.tcolor === c ? '3px solid #0757F5' : 'none', width: 30, height: 30, padding: 0 }} aria-label={'Text colour ' + c} onClick={() => set('tcolor', c)} />)}</div></>}
        <div className="chips"><button className={'chip' + (!o.sticker ? ' on' : '')} onClick={() => set('sticker', '')}>No sticker</button>{STICKERS.map((s) => <button key={s} className={'chip' + (o.sticker === s ? ' on' : '')} onClick={() => set('sticker', s)}>{s}</button>)}</div>
        {o.sticker && <><Range k="sx" label="Sticker ↔" min={0.05} max={0.95} step={0.01} /><Range k="sy" label="Sticker ↕" min={0.1} max={0.95} step={0.01} /></>}
      </div>
      <div className="row gap"><button className="btn ghost grow" onClick={onClose}>Cancel</button><button className="btn primary grow" onClick={done}>Done</button></div>
    </Sheet>
  );
}
