import { useEffect, useState } from 'react';
import { Download, Mail, Printer, Share2 } from 'lucide-react';
import { Screen, Btn } from './ui';
import { mailto, printReport, shareOrDownload } from '../lib/exporter';
import { sha256, shortHash, usePhoto } from '../lib/photos';
import { fmtStamp } from '../lib/templates';

/** Screen wrapper for printable reports: dark toolbar on screen, white paper pages on print. */
export function ReportScreen({ title, back, reportId, email, emailSubject, emailBody, children, extraActions }) {
  const [msg, setMsg] = useState('');
  const canShareFiles = typeof navigator !== 'undefined' && !!navigator.canShare;
  return (
    <Screen
      title={title}
      back={back}
      wide
      footer={
        <>
          <Btn className="flex-1" icon={Printer} onClick={printReport}>
            PDF / Print
          </Btn>
          <Btn
            variant="ghost"
            className="flex-1"
            icon={canShareFiles ? Share2 : Download}
            onClick={async () => {
              const r = await shareOrDownload(reportId, title);
              setMsg(r === 'downloaded' ? 'Packet downloaded — attach it to your email.' : r === 'shared' ? 'Shared.' : '');
            }}
          >
            {canShareFiles ? 'Share' : 'Download'}
          </Btn>
          {email !== undefined && (
            <a
              href={mailto(email, emailSubject, emailBody)}
              className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl border border-slate-700 bg-slate-800 px-3 font-bold text-slate-100 active:bg-slate-700"
            >
              <Mail size={20} /> Email
            </a>
          )}
        </>
      }
    >
      <div className="no-print mb-4 space-y-2 text-sm text-slate-400">
        <p>
          <b className="text-slate-200">PDF / Print</b> → choose “Save as PDF”. <b className="text-slate-200">Share/Download</b> creates a
          self-contained file (photos included) you can attach to an email or text.
        </p>
        {msg && <p className="font-semibold text-emerald-400">{msg}</p>}
        {extraActions}
      </div>
      <div id={reportId} className="report-root">
        {children}
      </div>
    </Screen>
  );
}

export function Page({ children, className = '' }) {
  return <section className={`report-page mx-auto mb-6 bg-white p-6 text-slate-900 shadow-xl sm:p-10 ${className}`}>{children}</section>;
}

export function ReportPhoto({ id, label, className = '' }) {
  const rec = usePhoto(id);
  return (
    <figure className={`avoid-break ${className}`}>
      {rec ? <img src={rec.dataUrl} alt={label || rec.label} className="block w-full rounded border border-slate-300" /> : <div className="aspect-[4/3] rounded bg-slate-200" />}
      {rec && (
        <figcaption className="mt-1 font-mono text-[9px] leading-snug text-slate-600">
          {label && <div className="font-sans text-[10px] font-bold text-slate-800">{label}</div>}
          {fmtStamp(rec.ts)}
          <br />
          SHA-256 {shortHash(rec.hash)}
        </figcaption>
      )}
    </figure>
  );
}

/** Computes a fingerprint of the report content so later edits are detectable. */
export function useFingerprint(data) {
  const [fp, setFp] = useState('');
  const json = JSON.stringify(data);
  useEffect(() => {
    let live = true;
    sha256(json).then((h) => live && setFp(h));
    return () => {
      live = false;
    };
  }, [json]);
  return fp;
}

export function Fingerprint({ value, generatedAt }) {
  return (
    <div className="avoid-break mt-6 rounded border border-slate-300 bg-slate-50 p-3 font-mono text-[10px] leading-relaxed text-slate-600">
      <div className="font-sans text-xs font-bold text-slate-800">Tamper-evidence record</div>
      Report generated {fmtStamp(generatedAt)} by Deposit Shield. Each photo’s date, time and address are burned into the image pixels
      and its SHA-256 fingerprint is listed beside it. Report fingerprint (SHA-256 of all entries + photo hashes):
      <div className="break-all font-bold text-slate-900">{value || 'computing…'}</div>
    </div>
  );
}

export function SignatureLine({ label, name, image, date }) {
  return (
    <div className="avoid-break">
      <div className="flex h-16 items-end border-b-2 border-slate-800">{image && <img src={image} alt={`${label} signature`} className="h-16" />}</div>
      <div className="mt-1 flex justify-between text-xs text-slate-600">
        <span>
          <b>{label}</b>
          {name ? ` — ${name}` : ''}
        </span>
        <span>Date: {date || '____________'}</span>
      </div>
    </div>
  );
}

export { shortHash };
