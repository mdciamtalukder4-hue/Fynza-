import { useState, useSyncExternalStore } from 'react';
import { IoCheckmark, IoChevronDown, IoOpenOutline, IoCopyOutline, IoInformationCircle } from 'react-icons/io5';
import { toast } from './ui.jsx';
import { openExternal } from './linksafe.js';
import { L, useLang } from './ownerBn.js';
import { Ring } from './ownerUi.jsx';
import { ITEMS, SECTIONS, LINKS, STATE_LABEL, MUST, getTicks, subscribeTicks, setTick, isDone, guideLeft } from './ownerGuideData.js';

// Owner Command → গাইড. Everything that only the owner can do (or decide), as simple steps.
// The only thing this page can really detect is the AI key (from the server). Every other tick is the owner's own word and is saved on this phone only.

export const useTicks = () => useSyncExternalStore(subscribeTicks, getTicks, getTicks);
export { guideLeft };

const copy = async (text) => {
  try { await navigator.clipboard.writeText(text); toast(L('Copied.', 'কপি হয়েছে।')); } catch (e) { toast(L('Could not copy. Press and hold the text to copy it.', 'কপি করা যায়নি। লেখাটা চেপে ধরে কপি করুন।')); }
};

export function GuideTab({ ai }) {
  useLang();
  const ticks = useTicks();
  const doneN = MUST.filter((x) => isDone(x, ai, ticks)).length;
  const next = MUST.find((x) => !isDone(x, ai, ticks));
  const [open, setOpen] = useState(() => (next ? next.id : ''));
  const allDone = doneN === MUST.length;
  const en = L('en', 'bn') === 'en';
  let n = 0;

  return (
    <>
      <section className={'card pad oc-gd-hero' + (allDone ? ' ok' : '')}>
        <Ring value={doneN} max={MUST.length} size={84} stroke={8} tone={allDone ? 'ok' : 'blue'} label={doneN + ' / ' + MUST.length}>
          <b>{doneN}/{MUST.length}</b>
        </Ring>
        <div className="grow">
          <b className="oc-tl-h">{allDone ? L('All your tasks are done', 'আপনার সব কাজ শেষ') : L(MUST.length - doneN + ' task(s) left for you', 'আপনার ' + (MUST.length - doneN) + 'টি কাজ বাকি')}</b>
          <small className="muted" style={{ display: 'block' }}>{next ? L('Next: ', 'পরের কাজ: ') + (en ? next.te : next.t) : L('The rest is on my side. Tell me when you want “Later” things to start.', 'বাকিটা আমার দিকে। "পরে" অংশের কিছু শুরু করতে চাইলে আমাকে বলুন।')}</small>
        </div>
      </section>
      <p className="muted tiny oc-gd-hint">{L('Everything below is written in simple Bangla. Tap a card to see the steps. Only the AI key is detected by itself; the other ticks are your own word and are saved on this phone only.', 'নিচের সবকিছু সহজ বাংলায় লেখা। ধাপ দেখতে কার্ডে চাপুন। শুধু AI key নিজে নিজে ধরা পড়ে; বাকি টিক আপনার নিজের কথা, শুধু এই ফোনে সেভ থাকে।')}</p>

      {SECTIONS.map((sec) => {
        const items = ITEMS.filter((x) => x.sec === sec.key);
        return (
          <div key={sec.key} className="oc-gd-sec">
            <h3 className="oc-sec">{en ? sec.te : sec.t}</h3>
            <small className="muted oc-gd-sub">{sec.sub}</small>
            {items.map((it) => {
              if (it.kind !== 'info') n += 1;
              const num = n;
              const done = it.kind === 'you' && isDone(it, ai, ticks);
              const isOpen = open === it.id;
              const st = STATE_LABEL[it.state] || STATE_LABEL.info;
              const auto = it.auto === 'ai' && ai === 'ready';
              const isNext = next && next.id === it.id && !done;
              return (
                <section key={it.id} id={'gd-' + it.id} className={'card oc-gd' + (isOpen ? ' open' : '') + (done ? ' done' : '') + (isNext ? ' next' : '') + ' k-' + it.kind}>
                  <button className="oc-gd-h" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? '' : it.id)}>
                    <span className="oc-gd-n">{done ? <IoCheckmark size={18} /> : it.kind === 'info' ? <IoInformationCircle size={20} /> : num}</span>
                    <span className="grow">
                      {!done && <em className={'oc-chip ' + (isNext ? 'next' : st[2])}>{isNext ? L('Do this now', 'এখন এটা করুন') : en ? st[1] : st[0]}</em>}
                      <b>{en ? it.te : it.t}</b>
                      <small>{done ? (auto ? L('Done — found by itself', 'হয়ে গেছে — নিজে নিজে ধরা পড়েছে') : L('Done (your tick)', 'হয়ে গেছে (আপনার টিক)')) : it.short}</small>
                    </span>
                    <IoChevronDown className="oc-gd-c" size={18} aria-hidden="true" />
                  </button>
                  {isOpen && (
                    <div className="oc-gd-b">
                      <p className="oc-gd-why">{it.why}</p>
                      {it.steps.length > 0 && (it.list === 'ul'
                        ? <ul className="oc-gd-steps">{it.steps.map((x, i) => <li key={i}>{x}</li>)}</ul>
                        : <ol className="oc-gd-steps">{it.steps.map((x, i) => <li key={i}>{x}</li>)}</ol>)}
                      {it.links && <div className="oc-gd-links">{it.links.map(([label, key]) => <button key={key + label} className="btn ghost sm" onClick={() => openExternal(LINKS[key])}><IoOpenOutline size={15} /> {label}</button>)}</div>}
                      {it.say && (
                        <div className="oc-say">
                          <small className="muted">{L('Copy this and send it in the chat with Claude:', 'এটা কপি করে Claude-এর সাথে চ্যাটে পাঠান:')}</small>
                          <div className="row gap"><code className="grow">{it.say}</code><button className="btn ghost sm" onClick={() => copy(it.say)}><IoCopyOutline size={15} /> {L('Copy', 'কপি')}</button></div>
                        </div>
                      )}
                      {it.note && <p className="oc-note-box">{it.note}</p>}
                      {it.kind === 'you' && (auto
                        ? <p className="oc-gd-auto"><IoCheckmark size={16} /> {L('The AI is on. This was found by itself.', 'AI চালু আছে। এটা নিজে নিজে ধরা পড়েছে।')}</p>
                        : <button className={'btn grow ' + (done ? 'ghost' : 'primary')} onClick={() => setTick(it.id, !done)}>{done ? L('Remove my tick', 'টিক তুলে নিন') : L('I have done this', 'আমি এটা করে ফেলেছি')}</button>)}
                      {it.id === 'gemini' && ai === 'checking' && <small className="muted">{L('Checking the AI…', 'AI দেখা হচ্ছে…')}</small>}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        );
      })}
    </>
  );
}
