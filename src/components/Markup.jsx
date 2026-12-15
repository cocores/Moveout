// Photo markup: circles, arrows and freehand drawn on top of a photo.
// Stored as a separate vector layer on the photo record, so the original pixels and their SHA-256
// fingerprint (and timestamp proof) are never changed.
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Circle, PenLine, Undo2 } from 'lucide-react';
import { patchPhoto, usePhoto } from '../lib/photos';
import { t } from '../lib/i18n';

const cx = (...c) => c.filter(Boolean).join(' ');

const COLOR = '#ff3b30';

function arrowHead(a, b, size) {
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const p = (d) => [b[0] - size * Math.cos(ang + d), b[1] - size * Math.sin(ang + d)];
  const [l, r] = [p(0.45), p(-0.45)];
  return `M${l[0]},${l[1]} L${b[0]},${b[1]} L${r[0]},${r[1]}`;
}

function Shape({ s, sw }) {
  const common = { fill: 'none', stroke: COLOR, strokeWidth: sw, strokeLinecap: 'round', strokeLinejoin: 'round' };
  if (s.t === 'circle') {
    const cxp = (s.a[0] + s.b[0]) / 2;
    const cyp = (s.a[1] + s.b[1]) / 2;
    return <ellipse cx={cxp} cy={cyp} rx={Math.abs(s.b[0] - s.a[0]) / 2} ry={Math.abs(s.b[1] - s.a[1]) / 2} {...common} />;
  }
  if (s.t === 'arrow')
    return (
      <g {...common}>
        <path d={`M${s.a[0]},${s.a[1]} L${s.b[0]},${s.b[1]}`} />
        <path d={arrowHead(s.a, s.b, sw * 4.5)} />
      </g>
    );
  if (s.t === 'pen') return <polyline points={s.pts.map((p) => p.join(',')).join(' ')} {...common} />;
  return null;
}

const strokeFor = (w, h) => Math.max(3, Math.round(Math.max(w, h) * 0.007));

/** Read-only overlay. fit="slice" matches object-cover thumbnails, "meet" matches contained images. */
export function MarkupOverlay({ markup, fit = 'slice' }) {
  if (!markup?.shapes?.length) return null;
  const { w, h, shapes } = markup;
  return (
    <svg
      className="pointer-events-none absolute inset-0 h-full w-full"
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio={`xMidYMid ${fit}`}
      aria-hidden="true"
    >
      {shapes.map((s, i) => (
        <Shape key={i} s={s} sw={strokeFor(w, h)} />
      ))}
    </svg>
  );
}

const TOOLS = [
  { key: 'circle', label: 'Circle', icon: Circle },
  { key: 'arrow', label: 'Arrow', icon: ArrowUpRight },
  { key: 'pen', label: 'Draw', icon: PenLine },
];

export function MarkupEditor({ id, onClose }) {
  const rec = usePhoto(id);
  const svg = useRef(null);
  const [size, setSize] = useState(null);
  const [shapes, setShapes] = useState(null);
  const [draft, setDraft] = useState(null);
  const [tool, setTool] = useState('circle');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!rec) return;
    const img = new Image();
    img.onload = () => setSize({ w: img.naturalWidth, h: img.naturalHeight });
    img.src = rec.dataUrl;
    setShapes((prev) => prev ?? rec.markup?.shapes ?? []);
  }, [rec]);

  const pt = (e) => {
    const el = svg.current;
    const p = el.createSVGPoint();
    p.x = e.clientX;
    p.y = e.clientY;
    const q = p.matrixTransform(el.getScreenCTM().inverse());
    return [Math.round(Math.max(0, Math.min(size.w, q.x))), Math.round(Math.max(0, Math.min(size.h, q.y)))];
  };

  const down = (e) => {
    e.preventDefault();
    svg.current.setPointerCapture(e.pointerId);
    const p = pt(e);
    setDraft(tool === 'pen' ? { t: 'pen', pts: [p] } : { t: tool, a: p, b: p });
  };
  const move = (e) => {
    if (!draft) return;
    const p = pt(e);
    setDraft((d) => (d.t === 'pen' ? { ...d, pts: [...d.pts, p] } : { ...d, b: p }));
  };
  const up = () => {
    if (!draft) return;
    const tiny = draft.t === 'pen' ? draft.pts.length < 2 : Math.hypot(draft.b[0] - draft.a[0], draft.b[1] - draft.a[1]) < 8;
    if (!tiny) setShapes((s) => [...s, draft]);
    setDraft(null);
  };

  const save = async () => {
    setSaving(true);
    await patchPhoto(id, { markup: shapes.length ? { w: size.w, h: size.h, shapes, updatedAt: Date.now() } : null });
    onClose();
  };

  return (
    <div className="theme-dark fade-in fixed inset-0 z-[80] flex flex-col bg-black text-zinc-100 no-print" role="dialog" aria-label={t('Mark up photo')}>
      <div className="flex items-center justify-between px-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <button onClick={onClose} className="min-h-12 px-3 text-[15px] text-zinc-300">
          {t('Cancel')}
        </button>
        <span className="text-[15px] font-semibold tracking-tight">{t('Mark up')}</span>
        <button onClick={save} disabled={!size || saving} className="min-h-12 px-3 text-[15px] font-semibold text-zinc-50 disabled:opacity-40">
          {t('Save')}
        </button>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center p-3">
        {rec && size && (
          <div className="relative max-h-full max-w-full" style={{ aspectRatio: `${size.w} / ${size.h}`, height: '100%' }}>
            <img src={rec.dataUrl} alt="" className="absolute inset-0 h-full w-full rounded-lg object-contain" draggable={false} />
            <svg
              ref={svg}
              className="absolute inset-0 h-full w-full touch-none"
              viewBox={`0 0 ${size.w} ${size.h}`}
              preserveAspectRatio="xMidYMid meet"
              onPointerDown={down}
              onPointerMove={move}
              onPointerUp={up}
              onPointerCancel={up}
            >
              {[...(shapes || []), ...(draft ? [draft] : [])].map((s, i) => (
                <Shape key={i} s={s} sw={strokeFor(size.w, size.h)} />
              ))}
            </svg>
          </div>
        )}
      </div>

      <p className="px-5 pb-2 text-center text-xs text-zinc-500">{t('Markup is saved as a separate layer. The original photo and its fingerprint don’t change.')}</p>
      <div className="flex items-center gap-2 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-1">
        <div className="grid flex-1 grid-cols-3 gap-1 rounded-xl bg-zinc-900 p-1 ring-1 ring-inset ring-white/[0.08]">
          {TOOLS.map((tl) => (
            <button
              key={tl.key}
              onClick={() => setTool(tl.key)}
              aria-pressed={tool === tl.key}
              className={cx('flex min-h-12 items-center justify-center gap-1.5 rounded-lg text-sm font-medium', tool === tl.key ? 'bg-zinc-700 text-zinc-50' : 'text-zinc-400')}
            >
              <tl.icon size={16} /> {t(tl.label)}
            </button>
          ))}
        </div>
        <button
          onClick={() => setShapes((s) => s.slice(0, -1))}
          disabled={!shapes?.length}
          className="grid h-14 w-14 place-items-center rounded-xl bg-zinc-900 text-zinc-200 ring-1 ring-inset ring-white/[0.08] disabled:opacity-30"
          aria-label={t('Undo')}
        >
          <Undo2 size={18} />
        </button>
      </div>
    </div>
  );
}
