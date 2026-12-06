import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { ArrowLeft, Camera, CloudOff, Loader2, Mic, MicOff, Save, X } from 'lucide-react';
import { useStore } from '../lib/store';
import { captureFromFile, shortHash, usePhoto } from '../lib/photos';
import { fmtStamp } from '../lib/templates';

export const cx = (...c) => c.filter(Boolean).join(' ');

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
  if (saveError)
    return <span className="text-xs font-semibold text-red-400">Save failed: {saveError}</span>;
  return (
    <span className="flex items-center gap-1 text-[11px] font-medium text-slate-400" aria-live="polite">
      {online ? <Save size={12} /> : <CloudOff size={12} className="text-amber-400" />}
      {online ? 'Autosaved' : 'Offline · saved on device'}
      {savedAt ? ` ${new Date(savedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : ''}
    </span>
  );
}

export function Screen({ title, subtitle, back, right, children, footer, wide }) {
  return (
    <div className="min-h-dvh bg-slate-950 text-slate-50">
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950/95 backdrop-blur no-print">
        <div className={cx('mx-auto flex items-center gap-2 px-3 py-2', wide ? 'max-w-4xl' : 'max-w-xl')}>
          {back && (
            <button
              onClick={() => (typeof back === 'function' ? back() : (location.hash = '#/' + back))}
              className="grid h-12 w-12 shrink-0 place-items-center rounded-xl text-slate-200 active:bg-slate-800"
              aria-label="Back"
            >
              <ArrowLeft size={26} />
            </button>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-extrabold leading-tight">{title}</h1>
            {subtitle ? <div className="truncate text-xs text-slate-400">{subtitle}</div> : <SaveBadge />}
          </div>
          {right}
        </div>
      </header>
      <main className={cx('mx-auto px-4 pb-40 pt-4', wide ? 'max-w-4xl' : 'max-w-xl')}>{children}</main>
      {footer && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-800 bg-slate-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur no-print">
          <div className={cx('mx-auto flex gap-2 p-3', wide ? 'max-w-4xl' : 'max-w-xl')}>{footer}</div>
        </div>
      )}
    </div>
  );
}

const VARIANTS = {
  primary: 'bg-yellow-400 text-slate-950 active:bg-yellow-300',
  good: 'bg-emerald-500 text-slate-950 active:bg-emerald-400',
  danger: 'bg-red-500 text-white active:bg-red-400',
  warn: 'bg-orange-500 text-slate-950 active:bg-orange-400',
  ghost: 'bg-slate-800 text-slate-100 active:bg-slate-700 border border-slate-700',
  outline: 'border-2 border-slate-600 text-slate-100 active:bg-slate-800',
};

export function Btn({ variant = 'primary', className, icon: Icon, children, big, ...p }) {
  return (
    <button
      {...p}
      className={cx(
        'inline-flex min-h-12 select-none items-center justify-center gap-2 rounded-2xl px-4 font-bold transition disabled:opacity-40',
        big ? 'min-h-14 text-lg' : 'text-base',
        VARIANTS[variant],
        className
      )}
    >
      {Icon && <Icon size={big ? 24 : 20} strokeWidth={2.5} />}
      {children}
    </button>
  );
}

export function Card({ className, children, ...p }) {
  return (
    <div {...p} className={cx('rounded-2xl border border-slate-800 bg-slate-900 p-4', className)}>
      {children}
    </div>
  );
}

export function Field({ label, hint, ...p }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-slate-300">{label}</span>
      <input
        {...p}
        className="h-14 w-full rounded-xl border-2 border-slate-700 bg-slate-900 px-4 text-lg text-white placeholder:text-slate-500 focus:border-yellow-400 focus:outline-none"
      />
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

export function Chip({ active, onClick, children, tone = 'yellow' }) {
  const on = { yellow: 'border-yellow-400 bg-yellow-400 text-slate-950', red: 'border-red-500 bg-red-500 text-white', orange: 'border-orange-500 bg-orange-500 text-slate-950' }[tone];
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={!!active}
      className={cx(
        'min-h-12 rounded-full border-2 px-4 text-sm font-bold',
        active ? on : 'border-slate-600 bg-slate-900 text-slate-200 active:bg-slate-800'
      )}
    >
      {children}
    </button>
  );
}

export function Progress({ value, tone = 'bg-yellow-400' }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
      <div className={cx('h-full rounded-full transition-all', tone)} style={{ width: `${Math.min(100, value)}%` }} />
    </div>
  );
}

export function Timer({ startedAt, stoppedAt }) {
  const [, force] = useState(0);
  useEffect(() => {
    if (!startedAt || stoppedAt) return;
    const t = setInterval(() => force((n) => n + 1), 500);
    return () => clearInterval(t);
  }, [startedAt, stoppedAt]);
  if (!startedAt) return null;
  const s = Math.max(0, Math.floor(((stoppedAt || Date.now()) - startedAt) / 1000));
  const over = s > 60;
  return (
    <span
      className={cx(
        'rounded-full px-3 py-1 font-mono text-sm font-bold tabular-nums',
        over ? 'bg-slate-800 text-slate-300' : 'bg-emerald-500/15 text-emerald-300'
      )}
      title="Walkthrough timer"
    >
      {String(Math.floor(s / 60)).padStart(1, '0')}:{String(s % 60).padStart(2, '0')}
    </span>
  );
}

export function BottomSheet({ open, onClose, title, children, footer }) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 no-print" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-black/70" onClick={onClose} />
      <div className="sheet-in absolute inset-x-0 bottom-0 mx-auto flex max-h-[92dvh] max-w-xl flex-col rounded-t-3xl border-t-2 border-slate-700 bg-slate-900">
        <div className="mx-auto mt-2 h-1.5 w-12 rounded-full bg-slate-600" />
        <div className="flex items-center gap-2 px-4 pb-2 pt-2">
          <h2 className="flex-1 text-lg font-extrabold leading-tight">{title}</h2>
          <button onClick={onClose} className="grid h-12 w-12 place-items-center rounded-xl active:bg-slate-800" aria-label="Close">
            <X size={24} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 pb-4">{children}</div>
        {footer && <div className="flex gap-2 border-t border-slate-800 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{footer}</div>}
      </div>
    </div>
  );
}

/** Photo thumbnail rendered from IndexedDB. */
export function Photo({ id, className, showMeta = false, onClick, imgClass }) {
  const rec = usePhoto(id);
  return (
    <figure className={cx('overflow-hidden rounded-xl bg-slate-800', className)} onClick={onClick}>
      {rec ? (
        <img src={rec.dataUrl} alt={rec.label || 'Inspection photo'} className={cx('block h-full w-full object-cover', imgClass)} />
      ) : (
        <div className="grid h-full min-h-20 w-full place-items-center text-slate-500">
          <Loader2 className="animate-spin" />
        </div>
      )}
      {showMeta && rec && (
        <figcaption className="px-2 py-1 font-mono text-[10px] leading-tight text-slate-400">
          {fmtStamp(rec.ts)} · SHA-256 {shortHash(rec.hash)}
        </figcaption>
      )}
    </figure>
  );
}

export function Lightbox({ id, onClose }) {
  const rec = usePhoto(id);
  if (!id) return null;
  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-black/95 no-print" onClick={onClose}>
      <div className="flex justify-end p-2">
        <button className="grid h-12 w-12 place-items-center text-white" aria-label="Close photo">
          <X size={28} />
        </button>
      </div>
      <div className="flex flex-1 items-center justify-center p-2">{rec && <img src={rec.dataUrl} alt="" className="max-h-full max-w-full" />}</div>
      {rec && (
        <div className="p-4 font-mono text-xs text-slate-300">
          <div>Captured: {fmtStamp(rec.ts)}</div>
          <div className="break-all">SHA-256: {rec.hash}</div>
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
            for (const f of files) out.push(await captureFromFile(f, { ...m, ts: Date.now() }));
            onCaptured(out);
          } catch (err) {
            alert('Could not read that photo: ' + (err?.message || err));
          } finally {
            setBusy(false);
          }
        }}
      />
      {busy && (
        <div className="fixed inset-0 z-[70] grid place-items-center bg-black/60 no-print">
          <div className="flex items-center gap-3 rounded-2xl bg-slate-900 px-5 py-4 font-bold">
            <Loader2 className="animate-spin text-yellow-400" /> Stamping photo…
          </div>
        </div>
      )}
    </>
  );
});

export function CameraButton({ meta, onCaptured, label = 'Take Photo', variant = 'ghost', className, disabled, big }) {
  const ref = useRef(null);
  return (
    <>
      <CameraInput ref={ref} meta={meta} onCaptured={onCaptured} />
      <Btn variant={variant} icon={Camera} className={className} onClick={() => ref.current.open()} disabled={disabled} big={big}>
        {label}
      </Btn>
    </>
  );
}

/** Voice-to-text dictation via the Web Speech API, with graceful fallback to typing. */
export function VoiceNote({ value, onChange, placeholder = 'Quick note (optional)' }) {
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
    rec.lang = 'en-US';
    rec.interimResults = true;
    rec.continuous = false;
    baseRef.current = value ? value.trim() + ' ' : '';
    rec.onresult = (e) => {
      const text = [...e.results].map((r) => r[0].transcript).join('');
      onChange(baseRef.current + text);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    rec.start();
  };

  return (
    <div className="flex gap-2">
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={2}
        className="min-h-14 flex-1 rounded-xl border-2 border-slate-700 bg-slate-950 px-3 py-2 text-base text-white placeholder:text-slate-500 focus:border-yellow-400 focus:outline-none"
      />
      {SR && (
        <button
          type="button"
          onClick={toggle}
          className={cx(
            'grid w-14 shrink-0 place-items-center rounded-xl border-2',
            listening ? 'animate-pulse border-red-500 bg-red-500 text-white' : 'border-slate-600 bg-slate-800 text-slate-100'
          )}
          aria-label={listening ? 'Stop dictation' : 'Dictate note'}
        >
          {listening ? <MicOff /> : <Mic />}
        </button>
      )}
    </div>
  );
}

export function Empty({ icon: Icon, title, children }) {
  return (
    <div className="rounded-2xl border-2 border-dashed border-slate-700 p-6 text-center">
      {Icon && <Icon className="mx-auto mb-2 text-slate-500" size={32} />}
      <div className="font-bold">{title}</div>
      <div className="mt-1 text-sm text-slate-400">{children}</div>
    </div>
  );
}
