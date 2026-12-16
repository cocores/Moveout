import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, FileCheck2, Loader2, Mic, PenLine, Square, X } from 'lucide-react';
import { useStore } from '../lib/store';
import { captureFromFile, usePhoto } from '../lib/photos';
import { offerToRoll, recordFile, saveFilesToRoll } from '../lib/cameraRoll';
import { otsFile } from '../lib/ots';
import { proofStatus } from '../lib/proof';
import { downloadFile } from '../lib/exporter';
import { inspectCapture } from '../lib/exif';
import { fmtStamp } from '../lib/templates';
import { MarkupEditor, MarkupOverlay } from './Markup';
import { getLang, t } from '../lib/i18n';

export const cx = (...c) => c.filter(Boolean).join(' ');

/* ------------------------------------------------------------------ */
/* Brand                                                               */
/* ------------------------------------------------------------------ */

/** Move Proof mark: stacked moving boxes with a check badge in the brand accent. */
function Logo({ size = 28, accent = true }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3.5" y="16" width="21" height="12" rx="2.5" />
      <path d="M3.5 20.5h21M14 16v4.5" />
      <path d="M19 16V9.5A2.5 2.5 0 0 0 16.5 7h-6A2.5 2.5 0 0 0 8 9.5V16" />
      <path d="M13.5 7v3.5" />
      <circle cx="24.5" cy="8.5" r="5.5" fill={accent ? 'var(--brand)' : 'currentColor'} stroke="none" />
      <path d="M22 8.6l1.7 1.7 3.2-3.4" stroke={accent ? 'var(--brand-ink)' : 'var(--color-zinc-950)'} strokeWidth="2" />
    </svg>
  );
}

export function Wordmark({ size = 24 }) {
  return (
    <span className="inline-flex items-center gap-2">
      <Logo size={size} />
      <span className="text-[17px] font-semibold tracking-[-0.03em]">Move Proof</span>
    </span>
  );
}

export function SaveBadge() {
  const { savedAt, saveError } = useStore();
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(navigator.onLine);
    window.addEventListener('online', on);
    window.addEventListener('offline', on);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', on);
    };
  }, []);
  if (saveError) return <span className="text-xs text-red-400">{t('Couldn’t save — {error}', { error: saveError })}</span>;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-zinc-500" aria-live="polite">
      <span className={cx('h-1.5 w-1.5 rounded-full', online ? 'bg-emerald-400' : 'bg-amber-400')} />
      {online ? t('Saved on device') : t('Offline — saved on device')}
      {savedAt ? <span className="tabular text-zinc-600">· {new Date(savedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span> : null}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Layout                                                              */
/* ------------------------------------------------------------------ */

export function Screen({ title, subtitle, back, right, children, footer, wide }) {
  const width = wide ? 'max-w-4xl' : 'max-w-xl';
  return (
    <div className="min-h-dvh bg-zinc-950 text-zinc-100">
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-zinc-950/80 pt-[env(safe-area-inset-top)] backdrop-blur-xl no-print">
        <div className={cx('mx-auto flex h-14 items-center gap-1 px-2', width)}>
          {back !== undefined && (
            <button
              onClick={() => (typeof back === 'function' ? back() : (location.hash = '#/' + back))}
              className="press grid h-12 w-12 shrink-0 place-items-center rounded-full text-zinc-300 active:bg-white/10"
              aria-label={t('Back')}
            >
              <ChevronLeft size={24} strokeWidth={2} />
            </button>
          )}
          <div className={cx('min-w-0 flex-1', back === undefined && 'pl-3')}>
            <h1 className="truncate text-[15px] font-semibold leading-tight tracking-tight">{title}</h1>
            <div className="truncate text-xs leading-tight text-zinc-500">{subtitle ?? <SaveBadge />}</div>
          </div>
          {right && <div className="flex shrink-0 items-center pr-1">{right}</div>}
        </div>
      </header>
      <main className={cx('screen-in mx-auto px-4 pb-36 pt-5', width)}>{children}</main>
      {footer && (
        <section aria-label={t('Actions')} className="fixed inset-x-0 bottom-0 z-30 border-t border-white/[0.06] bg-zinc-950/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl no-print">
          <div className={cx('mx-auto flex gap-2 px-4 py-3', width)}>{footer}</div>
        </section>
      )}
    </div>
  );
}

export function IconButton({ label, children, className, ...p }) {
  return (
    <button {...p} aria-label={label} className={cx('press grid h-12 w-12 place-items-center rounded-full text-zinc-300 active:bg-white/10', className)}>
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Controls                                                            */
/* ------------------------------------------------------------------ */

const VARIANTS = {
  primary: 'bg-[var(--brand)] text-[var(--brand-ink)] brand-glow active:brightness-95 font-semibold',
  secondary: 'bg-zinc-900 text-zinc-100 ring-1 ring-inset ring-white/10 active:bg-zinc-800',
  ghost: 'text-zinc-300 active:bg-white/10',
  good: 'bg-emerald-400/10 text-emerald-300 ring-1 ring-inset ring-emerald-400/30',
  issue: 'bg-amber-400/10 text-amber-300 ring-1 ring-inset ring-amber-400/30',
  danger: 'bg-red-400/10 text-red-300 ring-1 ring-inset ring-red-400/30',
  outline: 'text-zinc-200 ring-1 ring-inset ring-white/12 active:bg-white/5',
};

export function Btn({ variant = 'primary', className, icon: Icon, children, big, ...p }) {
  return (
    <button
      {...p}
      className={cx(
        'press inline-flex min-h-12 select-none items-center justify-center gap-2 rounded-2xl px-4 text-[15px] font-medium tracking-tight disabled:pointer-events-none disabled:opacity-35 disabled:shadow-none',
        big && 'min-h-13',
        VARIANTS[variant],
        className
      )}
    >
      {Icon && <Icon size={18} strokeWidth={2} />}
      {children}
    </button>
  );
}

/** Two-or-three option segmented control (each segment ≥48px tall). */
export function Segmented({ options, value, onChange, className }) {
  return (
    <div className={cx('grid gap-1 rounded-xl bg-zinc-900 p-1 ring-1 ring-inset ring-white/[0.06]', className)} style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0,1fr))` }}>
      {options.map((o) => {
        const active = value === o.value;
        const tone = {
          good: 'bg-emerald-400/15 text-emerald-300',
          issue: 'bg-amber-400/15 text-amber-300',
          danger: 'bg-red-400/15 text-red-300',
          neutral: 'bg-zinc-700 text-zinc-50 shadow-sm',
        }[o.tone || 'neutral'];
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            aria-pressed={active}
            className={cx(
              'press flex min-h-12 items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-medium',
              active ? tone : 'text-zinc-400 active:bg-white/5'
            )}
          >
            {o.icon && <o.icon size={16} strokeWidth={2} />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** iOS-style grouped list. */
export function Group({ title, action, children, className }) {
  return (
    <section className={cx('mb-6', className)}>
      {(title || action) && (
        <div className="mb-2 flex items-end justify-between px-1">
          {title && <h2 className="text-[13px] font-medium text-zinc-500">{title}</h2>}
          {action}
        </div>
      )}
      <div className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl bg-zinc-900/70 ring-1 ring-inset ring-white/[0.06]">{children}</div>
    </section>
  );
}

export function Row({ onClick, children, className, ...p }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag {...p} onClick={onClick} className={cx('flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left', onClick && 'transition-colors active:bg-white/[0.05] active:scale-[0.99] duration-150', className)}>
      {children}
    </Tag>
  );
}

/** A row in a list of actions: icon tile, label, optional one-line description, chevron. `danger` for destructive ones. */
export function ActionRow({ icon: Icon, label, sub, onClick, danger, disabled, spin }) {
  return (
    <Row onClick={onClick} disabled={disabled} className="disabled:opacity-50">
      <span className={cx('grid size-9 shrink-0 place-items-center rounded-xl', danger ? 'bg-red-500/10 text-red-400' : 'bg-white/[0.06] text-zinc-300')}>
        <Icon size={18} className={spin ? 'animate-spin' : undefined} />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cx('block text-[15px] font-medium tracking-tight', danger ? 'text-red-400' : 'text-zinc-100')}>{label}</span>
        {sub && <span className="mt-0.5 block text-[13px] leading-snug text-zinc-500">{sub}</span>}
      </span>
      {!danger && <ChevronRight size={18} className="shrink-0 text-zinc-600" />}
    </Row>
  );
}

export function SectionTitle({ children, meta }) {
  return (
    <div className="mb-3 flex items-baseline justify-between">
      <h2 className="text-lg font-semibold tracking-tight">{children}</h2>
      {meta && <span className="tabular text-sm text-zinc-500">{meta}</span>}
    </div>
  );
}

export function Field({ label, hint, ...p }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-medium text-zinc-400">{label}</span>
      <input
        {...p}
        className="h-12 w-full rounded-xl bg-zinc-900 px-3.5 text-base text-zinc-50 ring-1 ring-inset ring-white/10 transition placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-zinc-400"
      />
      {hint && <span className="mt-1.5 block text-xs text-zinc-500">{hint}</span>}
    </label>
  );
}

export function Chip({ active, onClick, children, tone = 'neutral' }) {
  const on = {
    neutral: 'bg-[var(--brand)] text-[var(--brand-ink)] ring-[var(--brand)]',
    issue: 'bg-amber-400/15 text-amber-200 ring-amber-400/40',
    danger: 'bg-red-400/15 text-red-200 ring-red-400/40',
  }[tone];
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={!!active}
      className={cx(
        'min-h-11 rounded-full px-4 text-sm font-medium ring-1 ring-inset transition-colors',
        active ? on : 'text-zinc-300 ring-white/12 active:bg-white/5'
      )}
    >
      {children}
    </button>
  );
}

export function Progress({ value, tone = 'bg-[var(--brand)]', className }) {
  return (
    <div className={cx('h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]', className)}>
      <div className={cx('h-full rounded-full transition-[width] duration-700 ease-[cubic-bezier(0.34,1.4,0.64,1)]', tone)} style={{ width: `${Math.min(100, value)}%` }} />
    </div>
  );
}

export function Dot({ tone }) {
  const c = { good: 'bg-emerald-400', issue: 'bg-amber-400', danger: 'bg-red-400', info: 'bg-sky-400', idle: 'bg-zinc-600' }[tone] || 'bg-zinc-600';
  return <span className={cx('inline-block h-1.5 w-1.5 shrink-0 rounded-full', c)} />;
}

export function Badge({ tone = 'idle', children }) {
  const c = {
    good: 'text-emerald-300 bg-emerald-400/10',
    issue: 'text-amber-300 bg-amber-400/10',
    danger: 'text-red-300 bg-red-400/10',
    info: 'text-sky-300 bg-sky-400/10',
    idle: 'text-zinc-300 bg-white/[0.06]',
  }[tone];
  return <span className={cx('inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium', c)}>{children}</span>;
}

export function Timer({ startedAt, stoppedAt }) {
  const [, force] = useState(0);
  useEffect(() => {
    if (!startedAt || stoppedAt) return;
    const id = setInterval(() => force((n) => n + 1), 500);
    return () => clearInterval(id);
  }, [startedAt, stoppedAt]);
  if (!startedAt) return null;
  const s = Math.max(0, Math.floor(((stoppedAt || Date.now()) - startedAt) / 1000));
  return (
    <span className={cx('rounded-full px-2.5 py-1 font-mono text-xs tabular', s > 60 ? 'bg-white/[0.06] text-zinc-400' : 'bg-emerald-400/10 text-emerald-300')} title={t('Walkthrough timer')}>
      {Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Overlays                                                            */
/* ------------------------------------------------------------------ */

// Open overlays, newest last: Escape closes only the top one.
const layers = [];

/** Modal behavior for an overlay: Escape closes the top layer, focus moves in and returns when it closes. */
function useLayer(open, onClose, ref) {
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!open) return;
    const token = {};
    layers.push(token);
    const prevFocus = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.focus({ preventScroll: true });
    const onKey = (e) => {
      if (e.key === 'Escape' && layers[layers.length - 1] === token) close.current?.();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      layers.splice(layers.indexOf(token), 1);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
      prevFocus?.focus?.({ preventScroll: true });
    };
  }, [open, ref]);
}

export function BottomSheet({ open, onClose, title, subtitle, children, footer }) {
  const ref = useRef(null);
  useLayer(open, onClose, ref);
  if (!open) return null;
  return (
    <div ref={ref} tabIndex={-1} className="fixed inset-0 z-50 no-print outline-none" role="dialog" aria-modal="true" aria-label={title}>
      <div className="fade-in absolute inset-0 bg-black/60 backdrop-blur-[2px]" onClick={onClose} />
      <div className="sheet-in absolute inset-x-0 bottom-0 mx-auto flex max-h-[92dvh] max-w-xl flex-col rounded-t-[28px] bg-zinc-900 ring-1 ring-white/10">
        <div className="mx-auto mt-2.5 h-1 w-9 rounded-full bg-white/20" />
        <div className="flex items-start gap-2 px-5 pb-3 pt-3">
          <div className="min-w-0 flex-1">
            {subtitle && <div className="text-xs text-zinc-500">{subtitle}</div>}
            <h2 className="text-[17px] font-semibold leading-snug tracking-tight">{title}</h2>
          </div>
          <IconButton label={t('Close')} onClick={onClose} className="-mr-2 -mt-2 bg-white/[0.06]">
            <X size={18} />
          </IconButton>
        </div>
        <div className="flex-1 overflow-y-auto px-5 pb-5">{children}</div>
        {footer && <div className="flex gap-2 border-t border-white/[0.06] px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{footer}</div>}
      </div>
    </div>
  );
}

/** Photo thumbnail rendered from IndexedDB. */
export function Photo({ id, className, onClick, imgClass }) {
  const rec = usePhoto(id);
  return (
    <figure
      className={cx('overflow-hidden rounded-xl bg-zinc-800 ring-1 ring-inset ring-white/[0.06]', onClick && 'cursor-zoom-in', className)}
      onClick={onClick}
      {...(onClick && {
        role: 'button',
        tabIndex: 0,
        'aria-label': rec?.label ? t('Open photo: {label}', { label: rec.label }) : t('Open photo'),
        onKeyDown: (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onClick()),
      })}
    >
      {rec ? (
        <div className="relative h-full w-full">
          <img src={rec.dataUrl} alt={rec.label || t('Inspection photo')} className={cx('block h-full w-full object-cover', imgClass)} />
          <MarkupOverlay markup={rec.markup} fit="slice" />
        </div>
      ) : (
        <div className="grid h-full min-h-12 w-full place-items-center text-zinc-600">
          <Loader2 size={16} className="animate-spin" />
        </div>
      )}
    </figure>
  );
}

export function Lightbox({ id, onClose }) {
  const rec = usePhoto(id);
  const [editing, setEditing] = useState(false);
  const ref = useRef(null);
  useLayer(!!id && !editing, onClose, ref);
  if (!id) return null;
  if (editing) return <MarkupEditor id={id} onClose={() => setEditing(false)} />;
  const st = proofStatus(rec, t);
  const savePhoto = () => saveFilesToRoll([recordFile(rec)]);
  const saveProof = () => downloadFile(new File([otsFile(rec.ots)], `${recordFile(rec).name}.ots`, { type: 'application/octet-stream' }));
  return (
    <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t('Photo')} className="theme-dark fade-in fixed inset-0 z-[60] flex flex-col bg-black no-print outline-none" onClick={onClose}>
      <div className="flex justify-end p-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <IconButton label={t('Close photo')} className="bg-white/10 text-[#fff]">
          <X size={20} />
        </IconButton>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center p-2">{rec && (
          <div className="relative max-h-full max-w-full">
            <img src={rec.dataUrl} alt="" className="block max-h-[calc(100dvh-260px)] max-w-full rounded-lg" />
            <MarkupOverlay markup={rec.markup} fit="meet" />
          </div>
        )}
      </div>
      {rec && (
        <div className="space-y-3 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]" onClick={(e) => e.stopPropagation()}>
          <div className="space-y-1 text-[13px]">
            <div className="flex items-center gap-2 text-zinc-200">
              <Dot tone={st.imported ? 'issue' : 'good'} />
              {st.source || t('Photo')} · {fmtStamp(rec.ts)}
            </div>
            <div className="flex items-center gap-2 text-zinc-400">
              <Dot tone={st.anchor.tone} />
              {st.anchor.long}
            </div>
            <div className="break-all pl-3.5 font-mono text-[11px] text-zinc-500">sha256 {rec.hashOf === 'jpeg' ? rec.hash : rec.fileHash || rec.hash}</div>
          </div>
          <div className="flex gap-2">
            <Btn variant="secondary" className="flex-1" icon={PenLine} onClick={() => setEditing(true)}>
              {rec.markup?.shapes?.length ? t('Edit markup') : t('Mark up')}
            </Btn>
            <Btn variant="secondary" className="flex-1" icon={Download} onClick={savePhoto}>
              {t('Save photo')}
            </Btn>
            <Btn variant="secondary" className="flex-1" icon={FileCheck2} onClick={saveProof} disabled={!rec.ots}>
              {t('Proof')}
            </Btn>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Hidden camera input. Call ref.current.open() from a tap handler to launch the rear camera
 * immediately (mobile) or a file picker (desktop).
 */
export const CameraInput = forwardRef(function CameraInput({ meta, onCaptured, multiple = false }, ref) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  useImperativeHandle(ref, () => ({ open: () => input.current?.click(), busy }));
  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture="environment"
        multiple={multiple}
        className="hidden"
        onChange={async (e) => {
          const files = [...(e.target.files || [])];
          e.target.value = '';
          if (!files.length) return;
          setBusy(true);
          try {
            const out = [];
            const m = typeof meta === 'function' ? meta() : meta;
            for (const f of files) {
              const info = await inspectCapture(f);
              if (info.origin === 'imported') {
                const when = new Date(info.takenAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
                const ok = confirm(
                  t('This photo was taken {when}, not just now.\n\nIt will be stamped and labeled as an imported photo, which carries less weight as proof. For the strongest evidence, take a new photo with the camera.\n\nAdd it anyway?', { when })
                );
                if (!ok) continue;
              }
              out.push(await captureFromFile(f, { ...m, ts: Date.now(), origin: info.origin, takenAt: info.takenAt }));
            }
            if (out.length) {
              onCaptured(out);
              offerToRoll(out.filter((o) => o.origin !== 'imported').map((o) => o.id));
            }
          } catch (err) {
            alert(t('Could not read that photo: {error}', { error: err?.message || err }));
          } finally {
            setBusy(false);
          }
        }}
      />
      {busy && (
        <div className="fade-in fixed inset-0 z-[70] grid place-items-center bg-black/50 backdrop-blur-sm no-print">
          <div className="flex items-center gap-3 rounded-2xl bg-zinc-900 px-5 py-4 text-sm font-medium ring-1 ring-white/10">
            <Loader2 size={18} className="animate-spin text-zinc-400" /> {t('Time-stamping photo…')}
          </div>
        </div>
      )}
    </>
  );
});

/** Voice-to-text dictation via the Web Speech API, with graceful fallback to typing. */
export function VoiceNote({ value, onChange, placeholder = t('Add a note') }) {
  const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
  const [listening, setListening] = useState(false);
  const recRef = useRef(null);
  const baseRef = useRef('');

  const toggle = () => {
    if (!SR) return;
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const rec = new SR();
    rec.lang = getLang() === 'es' ? 'es-US' : 'en-US';
    rec.interimResults = true;
    rec.continuous = false;
    baseRef.current = value ? value.trim() + ' ' : '';
    rec.onresult = (e) => onChange(baseRef.current + [...e.results].map((r) => r[0].transcript).join(''));
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    rec.start();
  };

  return (
    <div className="relative">
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={3}
        className="block w-full resize-none rounded-xl bg-zinc-950/60 px-3.5 py-3 pr-16 text-base text-zinc-50 ring-1 ring-inset ring-white/10 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-zinc-400"
      />
      {SR && (
        <button
          type="button"
          onClick={toggle}
          className={cx(
            'absolute bottom-2 right-2 grid h-12 w-12 place-items-center rounded-full transition',
            listening ? 'bg-red-500 text-[#fff]' : 'bg-white/[0.08] text-zinc-200 active:bg-white/15'
          )}
          aria-label={listening ? t('Stop dictation') : t('Dictate note')}
        >
          {listening ? <Square size={16} fill="currentColor" /> : <Mic size={20} />}
          {listening && <span className="absolute inset-0 animate-ping rounded-full ring-2 ring-red-500/60" />}
        </button>
      )}
    </div>
  );
}

export function Empty({ icon: Icon, title, children }) {
  return (
    <div className="rounded-3xl border border-dashed border-white/[0.12] px-6 py-12 text-center">
      {Icon && (
        <span className="pop-in mx-auto mb-4 grid h-16 w-16 rotate-[-6deg] place-items-center rounded-2xl bg-[color-mix(in_oklab,var(--brand)_16%,transparent)] text-[var(--brand)]">
          <Icon size={30} strokeWidth={1.75} />
        </span>
      )}
      <div className="text-lg font-semibold tracking-tight">{title}</div>
      <div className="mx-auto mt-1 max-w-xs text-sm text-zinc-500">{children}</div>
    </div>
  );
}

