// Small visual pieces shared by the Owner Command pages. Only drawing - no data and no rules live here.

/** A round progress ring. `value` out of `max`; the text in the middle is `children`. */
export function Ring({ value, max, size = 72, stroke = 7, tone = 'ok', children, label }) {
  const r = (size - stroke) / 2; const c = 2 * Math.PI * r;
  const f = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  return (
    <div className={'oc-ring ' + tone} style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} viewBox={'0 0 ' + size + ' ' + size} aria-hidden="true">
        <circle className="oc-ring-bg" cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} fill="none" />
        <circle className="oc-ring-fg" cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - f)} transform={'rotate(-90 ' + size / 2 + ' ' + size / 2 + ')'} />
      </svg>
      <span className="oc-ring-t">{children}</span>
    </div>
  );
}
