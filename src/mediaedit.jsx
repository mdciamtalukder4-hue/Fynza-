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

const VFILTERS = [['None', ''], ['Warm', 'sepia(.35) saturate(1.3)'], ['Cool', 'hue-rotate(185deg) saturate(1.1)'], ['B&W', 'grayscale(1)'], ['Vivid', 'saturate(1.7) contrast(1.1)']];

/** Re-records the chosen part of a video in real time (trim, speed, filter, text, mute). The original file is never changed. */
export function renderVideo(file, o, onProgress) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement('video'); v.src = url; v.playsInline = true; v.preload = 'auto';
    const fail = (m) => { URL.revokeObjectURL(url); reject(new Error(m)); };
    v.onerror = () => fail('This video cannot be edited on this phone.');
    v.onloadedmetadata = () => {
      if (!window.MediaRecorder) return fail('Video editing is not supported on this phone.');
      const scale = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight));
      const c = document.createElement('canvas'); c.width = Math.round(v.videoWidth * scale / 2) * 2 || 2; c.height = Math.round(v.videoHeight * scale / 2) * 2 || 2;
      const g = c.getContext('2d');
      const stream = c.captureStream(30);
      let ac = null;
      if (!o.mute) {
        try { ac = new (window.AudioContext || window.webkitAudioContext)(); const src = ac.createMediaElementSource(v); const dest = ac.createMediaStreamDestination(); src.connect(dest); dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t)); } catch (e) { ac = null; }
      }
      const mime = ['video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9,opus', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m));
      if (!mime) return fail('Video editing is not supported on this phone.');
      const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2000000, audioBitsPerSecond: 96000 });
      const chunks = []; rec.ondataavailable = (e) => e.data && e.data.size && chunks.push(e.data);
      let raf = 0; let done = false;
      const finish = () => { if (done) return; done = true; cancelAnimationFrame(raf); v.pause(); try { rec.state !== 'inactive' && rec.stop(); } catch (e) { /* ignore */ } };
      rec.onstop = () => { URL.revokeObjectURL(url); if (ac) ac.close().catch(() => {}); const blob = new Blob(chunks, { type: 'video/webm' }); if (blob.size < 1000) return reject(new Error('Editing failed. Try a shorter video.')); resolve(new File([blob], 'edited.webm', { type: 'video/webm' })); };
      const tick = () => {
        g.filter = o.filter || 'none'; g.drawImage(v, 0, 0, c.width, c.height); g.filter = 'none';
        if (o.text) { const fs = c.height * 0.07; g.font = `800 ${fs}px sans-serif`; g.textAlign = 'center'; g.lineWidth = fs / 8; g.strokeStyle = 'rgba(0,0,0,.6)'; g.fillStyle = '#fff'; g.strokeText(o.text, c.width / 2, c.height * 0.88); g.fillText(o.text, c.width / 2, c.height * 0.88); }
        onProgress && onProgress(Math.min(100, Math.round(((v.currentTime - o.start) / Math.max(0.1, o.end - o.start)) * 100)));
        if (v.currentTime >= o.end - 0.05 || v.ended) return finish();
        raf = requestAnimationFrame(tick);
      };
      v.currentTime = o.start;
      v.onseeked = () => { v.onseeked = null; v.playbackRate = o.speed; v.muted = !!o.mute; rec.start(500); v.play().then(() => { raf = requestAnimationFrame(tick); }).catch(() => fail('Could not play the video to edit it.')); };
    };
  });
}

/** Video editor: trim, speed, filter, text, mute. */
export function VideoEditor({ file, onDone, onClose }) {
  const ref = useRef(); const [url] = useState(() => URL.createObjectURL(file));
  const [dur, setDur] = useState(0); const [o, setO] = useState({ start: 0, end: 0, speed: 1, filter: '', text: '', mute: false });
  const [pct, setPct] = useState(-1);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  const set = (k, v) => setO((p) => ({ ...p, [k]: v }));
  const meta = () => { const d = ref.current.duration; if (Number.isFinite(d)) { setDur(d); setO((p) => ({ ...p, end: Math.min(d, 180) })); } };
  const len = Math.max(0, o.end - o.start); const secs = Math.round(len / o.speed);
  const go = async () => { try { setPct(0); const f = await renderVideo(file, o, setPct); setPct(-1); onDone(f); } catch (e) { setPct(-1); toast(e.message); } };
  return (
    <Sheet title="Edit video" onClose={pct >= 0 ? () => {} : onClose}>
      <video ref={ref} src={url} className="pe-canvas" controls playsInline onLoadedMetadata={meta} style={{ filter: o.filter || 'none' }} />
      {dur > 0 && (
        <div className="pe-tools">
          <label className="pe-row"><span>Start {o.start.toFixed(1)}s</span><input type="range" min={0} max={dur} step={0.1} value={o.start} onChange={(e) => { const v = +e.target.value; set('start', Math.min(v, o.end - 0.5)); if (ref.current) ref.current.currentTime = v; }} /></label>
          <label className="pe-row"><span>End {o.end.toFixed(1)}s</span><input type="range" min={0} max={dur} step={0.1} value={o.end} onChange={(e) => { const v = +e.target.value; set('end', Math.max(v, o.start + 0.5)); if (ref.current) ref.current.currentTime = v; }} /></label>
          <div className="chips">{[0.5, 1, 1.5, 2].map((x) => <button key={x} className={'chip' + (o.speed === x ? ' on' : '')} onClick={() => set('speed', x)}>{x}x speed</button>)}<button className={'chip' + (o.mute ? ' on' : '')} onClick={() => set('mute', !o.mute)}>{o.mute ? 'Muted' : 'Mute'}</button></div>
          <div className="chips">{VFILTERS.map(([l, f]) => <button key={l} className={'chip' + (o.filter === f ? ' on' : '')} onClick={() => set('filter', f)}>{l}</button>)}</div>
          <input className="input" maxLength={60} placeholder="Add text on the video" value={o.text} onChange={(e) => set('text', e.target.value)} />
          <small className="muted">Editing plays the clip once to create the new video, so it takes about {secs}s. Keep this screen open. Your original video is not changed. The result is a WebM video (up to 3 minutes).</small>
        </div>
      )}
      {pct >= 0 && <div className="vprog"><i style={{ width: pct + '%' }} /><span>Creating video… {pct}%</span></div>}
      <div className="row gap"><button className="btn ghost grow" disabled={pct >= 0} onClick={onClose}>Cancel</button><button className="btn primary grow" disabled={pct >= 0 || !len || len > 180} onClick={go}>Create edited video</button></div>
    </Sheet>
  );
}
