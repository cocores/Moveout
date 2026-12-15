import { useEffect, useRef, useState } from 'react';
import { Circle, Film, Loader2, Paperclip, Share, Square, Trash2, Video, X } from 'lucide-react';
import { BottomSheet, Btn, Chip, Field, Group, IconButton, Row } from './ui';
import { DocSection } from './Report';
import { offerToRoll } from '../lib/cameraRoll';
import { addDocFile, fmtBytes, openDoc, removeDocFile, shareDoc, shareDocs } from '../lib/documents';
import { fmtStamp } from '../lib/templates';
import { t, tn } from '../lib/i18n';

const PHASES = { movein: 'Move-in', lease: 'During the lease', moveout: 'Move-out' };
const fmtDur = (s) => (s ? `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}` : '');

function videoDuration(file) {
  return new Promise((resolve) => {
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.onloadedmetadata = () => {
      URL.revokeObjectURL(v.src);
      resolve(Number.isFinite(v.duration) ? Math.round(v.duration) : null);
    };
    v.onerror = () => resolve(null);
    v.src = URL.createObjectURL(file);
  });
}

const pickType = () => ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find((ty) => globalThis.MediaRecorder?.isTypeSupported?.(ty)) || '';

/**
 * Full-screen camera that records a walkthrough with the date, time and address burned into every frame
 * (camera drawn to a canvas, the canvas recorded). Falls back to recording the camera directly where canvases can't be recorded.
 */
function Recorder({ address, onDone, onClose }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const rec = useRef(null);
  const [stream, setStream] = useState(null);
  const [err, setErr] = useState('');
  const [startedAt, setStartedAt] = useState(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    let s;
    let raf;
    let alive = true;
    (async () => {
      try {
        s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: true });
        if (!alive) return s.getTracks().forEach((tr) => tr.stop());
        setStream(s);
        const v = videoRef.current;
        v.srcObject = s;
        await v.play();
        const c = canvasRef.current;
        const ctx = c.getContext('2d');
        const draw = () => {
          if (v.videoWidth && c.width !== v.videoWidth) Object.assign(c, { width: v.videoWidth, height: v.videoHeight });
          ctx.drawImage(v, 0, 0, c.width, c.height);
          const fs = Math.max(14, Math.round(c.width / 48));
          const d = new Date();
          const lines = [`${d.toLocaleDateString('en-US', { weekday: 'short', year: 'numeric', month: 'short', day: '2-digit' })}  ${d.toLocaleTimeString('en-US', { timeZoneName: 'short' })}`, address || ''].filter(Boolean);
          ctx.fillStyle = 'rgba(0,0,0,0.55)';
          ctx.fillRect(0, c.height - lines.length * fs * 1.4 - fs, c.width, lines.length * fs * 1.4 + fs);
          ctx.textBaseline = 'top';
          lines.forEach((l, i) => {
            ctx.font = `${i ? 400 : 600} ${fs}px ui-monospace, Menlo, monospace`;
            ctx.fillStyle = i ? 'rgba(255,255,255,0.8)' : '#fff';
            ctx.fillText(l, fs * 0.8, c.height - lines.length * fs * 1.4 - fs * 0.5 + i * fs * 1.4, c.width - fs * 1.6);
          });
          raf = requestAnimationFrame(draw);
        };
        draw();
      } catch (e) {
        setErr(e?.name === 'NotAllowedError' ? t('Camera access was blocked. Allow it in your browser settings, or add a video you already took.') : t('The camera couldn’t start on this device. Add a video you already took instead.'));
      }
    })();
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      s?.getTracks().forEach((tr) => tr.stop());
    };
  }, [address]);

  useEffect(() => {
    if (!startedAt) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [startedAt]);

  const start = () => {
    const canvas = canvasRef.current;
    const stamped = typeof canvas.captureStream === 'function';
    const src = stamped ? new MediaStream([...canvas.captureStream(30).getVideoTracks(), ...stream.getAudioTracks()]) : stream;
    const type = pickType();
    const r = new MediaRecorder(src, { ...(type && { mimeType: type }), videoBitsPerSecond: 2_000_000 });
    const chunks = [];
    const began = Date.now();
    r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    r.onstop = () => {
      const mime = (r.mimeType || type || 'video/webm').split(';')[0];
      const name = `Walkthrough ${new Date(began).toISOString().slice(0, 16).replace('T', ' ').replace(':', '.')}.${mime.includes('mp4') ? 'mp4' : 'webm'}`;
      onDone(new File([new Blob(chunks, { type: mime })], name, { type: mime }), { recordedAt: began, stamped, duration: Math.round((Date.now() - began) / 1000) });
    };
    r.start(1000);
    rec.current = r;
    setStartedAt(began);
    setNow(began);
  };

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-black" role="dialog" aria-modal="true" aria-label={t('Record a walkthrough')}>
      <video ref={videoRef} muted playsInline className="hidden" />
      <canvas ref={canvasRef} className="min-h-0 w-full flex-1 object-contain" aria-label={t('Camera preview')} />
      {err && <p className="absolute inset-x-6 top-1/3 text-center text-sm text-zinc-200">{err}</p>}
      <IconButton label={t('Close camera')} onClick={() => (rec.current?.state === 'recording' ? null : onClose())} className="absolute right-4 top-[max(1rem,env(safe-area-inset-top))] bg-black/50 text-white">
        <X size={20} />
      </IconButton>
      {startedAt && <div className="tabular absolute left-4 top-[max(1.25rem,env(safe-area-inset-top))] rounded-full bg-red-600 px-3 py-1 text-sm font-medium text-white">● {fmtDur((now - startedAt) / 1000) || '0:00'}</div>}
      <div className="flex justify-center py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        {startedAt ? (
          <button aria-label={t('Stop recording')} onClick={() => rec.current.stop()} className="grid h-18 w-18 place-items-center rounded-full ring-4 ring-white">
            <Square size={28} className="fill-red-500 text-red-500" />
          </button>
        ) : (
          <button aria-label={t('Start recording')} disabled={!stream} onClick={start} className="grid h-18 w-18 place-items-center rounded-full ring-4 ring-white disabled:opacity-40">
            <Circle size={52} className="fill-red-500 text-red-500" />
          </button>
        )}
      </div>
    </div>
  );
}

/** Walkthrough videos kept with an apartment or unit. */
export function VideoSection({ videos = [], onChange, address, defaultPhase = 'movein' }) {
  const fileInput = useRef(null);
  const [recording, setRecording] = useState(false);
  const [pending, setPending] = useState(null); // {file, meta}
  const [phase, setPhase] = useState(defaultPhase);
  const [room, setRoom] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const review = (file, meta) => {
    setRecording(false);
    setPhase(defaultPhase);
    setRoom('');
    setError('');
    setPending({ file, meta });
  };

  const save = async () => {
    setBusy(true);
    try {
      const { file, meta } = pending;
      const duration = meta.duration ?? (await videoDuration(file));
      const v = await addDocFile(file, 'video', { phase, room: room.trim(), duration, recordedAt: meta.recordedAt || file.lastModified || null, stamped: !!meta.stamped });
      onChange([...videos, v]);
      setPending(null);
      if (meta.stamped) offerToRoll([file]);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (v) => {
    if (!confirm(t('Delete “{name}” from this device?', { name: v.name }))) return;
    await removeDocFile(v.id);
    onChange(videos.filter((x) => x.id !== v.id));
  };

  const canRecord = !!(navigator.mediaDevices?.getUserMedia && globalThis.MediaRecorder);
  return (
    <Group title={t('Walkthrough videos')}>
      {!videos.length && (
        <div className="px-4 py-3.5 text-sm leading-snug text-zinc-500">
          {t('Walk each room slowly with the camera running. Videos recorded here have the date, time and address on every frame, and each gets a fingerprint.')}
        </div>
      )}
      {videos.map((v) => (
        <div key={v.id} className="flex items-center">
          <Row onClick={() => openDoc(v)} className="min-w-0 flex-1 pr-1">
            <Film size={18} className="shrink-0 text-zinc-400" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[15px]">
                {PHASES[v.phase] ? t(PHASES[v.phase]) : t('Video')}
                {v.room ? ` · ${t(v.room)}` : ''}
                {v.duration ? ` · ${fmtDur(v.duration)}` : ''}
              </div>
              <div className="text-xs text-zinc-500">
                {v.recordedAt ? fmtStamp(v.recordedAt) : t('added {when}', { when: fmtStamp(v.addedAt) })} · {fmtBytes(v.size)} · {v.stamped ? t('time-stamped') : t('imported')} · {t('fingerprint')}{' '}
                <span className="font-mono">{v.hash.slice(0, 8)}</span>
              </div>
            </div>
          </Row>
          <IconButton label={t('Share {name}', { name: v.name })} className="h-11 w-11 text-zinc-400" onClick={() => shareDoc(v)}>
            <Share size={16} />
          </IconButton>
          <IconButton label={t('Delete {name}', { name: v.name })} className="mr-1 h-11 w-11 text-zinc-500" onClick={() => remove(v)}>
            <Trash2 size={16} />
          </IconButton>
        </div>
      ))}
      <div className="flex divide-x divide-white/[0.06]">
        {canRecord && (
          <button onClick={() => setRecording(true)} className="press flex min-h-12 flex-1 items-center justify-center gap-2 text-sm font-medium text-[var(--brand)]">
            <Video size={16} /> {t('Record walkthrough')}
          </button>
        )}
        <button onClick={() => fileInput.current?.click()} className="press flex min-h-12 flex-1 items-center justify-center gap-2 text-sm font-medium text-[var(--brand)]">
          <Paperclip size={16} /> {t('Add a video')}
        </button>
      </div>
      <input
        ref={fileInput}
        type="file"
        accept="video/*"
        hidden
        aria-label={t('Video file')}
        onChange={(e) => {
          const f = e.target.files[0];
          e.target.value = '';
          if (f) review(f, { stamped: false });
        }}
      />
      {recording && <Recorder address={address} onDone={review} onClose={() => setRecording(false)} />}
      <BottomSheet
        open={!!pending}
        onClose={() => setPending(null)}
        title={t('Save video')}
        subtitle={pending ? `${pending.file.name} · ${fmtBytes(pending.file.size)}` : ''}
        footer={
          <Btn className="flex-1" onClick={save} disabled={busy} icon={busy ? Loader2 : undefined}>
            {t('Save video')}
          </Btn>
        }
      >
        <div className="space-y-4">
          <div>
            <div className="mb-1.5 text-[13px] font-medium text-zinc-400">{t('Which walkthrough?')}</div>
            <div className="flex flex-wrap gap-2">
              {Object.entries(PHASES).map(([k, l]) => (
                <Chip key={k} active={phase === k} onClick={() => setPhase(k)}>
                  {t(l)}
                </Chip>
              ))}
            </div>
          </div>
          <Field label={t('Room (optional)')} placeholder={t('Whole apartment')} value={room} onChange={(e) => setRoom(e.target.value)} />
          {pending && !pending.meta.stamped && (
            <p className="text-xs leading-relaxed text-zinc-500">
              {t('Imported videos don’t have the time stamped on them. Their fingerprint proves they haven’t changed since today, and the file’s own date is kept.')}
            </p>
          )}
          {error && <p className="text-sm text-red-300">{error}</p>}
        </div>
      </BottomSheet>
    </Group>
  );
}

/** Report section listing walkthrough videos with their fingerprints (videos can't go inside a PDF). */
export function VideoReportSection({ videos = [], phases }) {
  const list = videos.filter((v) => !phases || phases.includes(v.phase));
  if (!list.length) return null;
  return (
    <DocSection title="Walkthrough videos">
      <p className="mb-2 text-[12px] text-zinc-600">Sent with this report as separate files. Each file’s SHA-256 fingerprint is listed so anyone can check it hasn’t been changed.</p>
      <table className="w-full text-[12px]">
        <tbody>
          {list.map((v) => (
            <tr key={v.id} className="avoid-break border-b border-zinc-200 align-top">
              <td className="py-2 pr-3 text-zinc-900">
                {PHASES[v.phase]}
                {v.room ? ` · ${v.room}` : ''}
                <div className="text-zinc-500">{v.name}</div>
              </td>
              <td className="py-2 pr-3 text-zinc-600">
                {v.recordedAt ? fmtStamp(v.recordedAt) : '—'}
                {v.duration ? ` · ${fmtDur(v.duration)}` : ''}
                <div className="text-zinc-500">{v.stamped ? 'Recorded in app, time-stamped' : 'Imported'}</div>
              </td>
              <td className="break-all py-2 font-mono text-[10px] text-zinc-500">{v.hash}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </DocSection>
  );
}

/** Banner for report screens: videos have to be sent alongside the PDF. */
export function ShareVideosBanner({ videos = [], phases, title }) {
  const list = videos.filter((v) => !phases || phases.includes(v.phase));
  if (!list.length) return null;
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-zinc-900/70 p-3 pl-4 ring-1 ring-inset ring-white/[0.06]">
      <p className="flex-1 text-sm leading-snug text-zinc-400">
        {tn(list.length, '{n} walkthrough video can’t go inside the PDF. Send it with it.', '{n} walkthrough videos can’t go inside the PDF. Send them with it.')}
      </p>
      <Btn variant="secondary" onClick={() => shareDocs(list, title)}>
        {t('Share')}
      </Btn>
    </div>
  );
}
