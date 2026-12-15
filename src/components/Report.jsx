import { useEffect, useState } from 'react';
import { BadgeCheck, Check, Clock, FileDown, Loader2, Mail, Printer, Share } from 'lucide-react';
import { Screen, Btn, cx } from './ui';
import { mailto, printReport, shareOrDownloadFile, slug } from '../lib/exporter';
import { sha256, shortHash, usePhoto } from '../lib/photos';
import { fmtStamp } from '../lib/templates';
import { proofStatus } from '../lib/proof';
import Explain from './Explain';
import { MarkupOverlay } from './Markup';
import { t } from '../lib/i18n';

/** Screen wrapper for reports: real PDF export (share sheet or download), print, and an email draft. */
export function ReportScreen({ title, heading, subtitle, back, reportId, email, emailSubject, emailBody, children, extraActions, help }) {
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const canShareFiles = typeof navigator !== 'undefined' && !!navigator.canShare;

  const exportPdf = async () => {
    setBusy(true);
    setMsg('');
    try {
      const { buildPdf } = await import('../lib/pdf');
      const blob = await buildPdf(reportId, { title });
      const file = new File([blob], `${slug(title)}.pdf`, { type: 'application/pdf' });
      const r = await shareOrDownloadFile(file, title);
      setMsg(r === 'downloaded' ? t('PDF saved ({kb} KB). Attach it to your email.', { kb: Math.max(1, Math.round(file.size / 1024)) }) : r === 'shared' ? t('PDF shared.') : '');
    } catch (e) {
      setMsg(t('Couldn’t build the PDF: {error}. Try Print → Save as PDF instead.', { error: e?.message || e }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      title={heading || title}
      subtitle={subtitle}
      back={back}
      right={help ? <Explain term={help} size={20} className="h-12 w-12" /> : undefined}
      wide
      footer={
        <>
          <Btn className="flex-1" icon={busy ? Loader2 : canShareFiles ? Share : FileDown} onClick={exportPdf} disabled={busy} aria-busy={busy}>
            {busy ? t('Building PDF…') : canShareFiles ? t('Share PDF') : t('Download PDF')}
          </Btn>
          <Btn variant="secondary" className="w-14 shrink-0 px-0" onClick={printReport} aria-label={t('Print')}>
            <Printer size={18} />
          </Btn>
          {email !== undefined && (
            <a
              href={mailto(email, emailSubject, emailBody)}
              aria-label={t('Email draft')}
              className="inline-flex min-h-12 w-14 shrink-0 items-center justify-center rounded-xl bg-zinc-900 text-zinc-100 ring-1 ring-inset ring-white/10 active:bg-zinc-800"
            >
              <Mail size={18} />
            </a>
          )}
        </>
      }
    >
      <div className="no-print mb-6 space-y-3">
        {extraActions}
        {msg && (
          <p className="flex items-start gap-2 text-sm text-emerald-300" role="status">
            <Check size={16} className="mt-0.5 shrink-0" /> {msg}
          </p>
        )}
        <p className="text-xs leading-relaxed text-zinc-500">
          {canShareFiles
            ? t('Share PDF opens your share sheet — pick Mail to send it as an attachment. The email button opens a pre-written message.')
            : t('Download the PDF, then attach it to the email draft. The email button opens a pre-written message.')}
        </p>
      </div>
      <div id={reportId} className="report-root">
        {children}
      </div>
    </Screen>
  );
}

export function Page({ children, className = '' }) {
  return (
    <section className={cx('report-page mx-auto mb-6 rounded-sm bg-white p-7 text-[13px] leading-relaxed text-zinc-900 shadow-2xl shadow-black/50 sm:p-12', className)}>
      {children}
    </section>
  );
}

export function DocHeader({ eyebrow, title, kicker, meta }) {
  return (
    <header className="flex items-start justify-between gap-6 border-b border-zinc-900 pb-5">
      <div>
        <div className="flex items-center gap-2 text-[11px] font-medium text-zinc-500">
          <svg width="14" height="14" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3.5" y="16" width="21" height="12" rx="2.5" />
            <path d="M3.5 20.5h21M14 16v4.5" />
            <path d="M19 16V9.5A2.5 2.5 0 0 0 16.5 7h-6A2.5 2.5 0 0 0 8 9.5V16" />
            <path d="M13.5 7v3.5" />
            <circle cx="24.5" cy="8.5" r="5.5" fill="currentColor" stroke="none" />
          </svg>
          {eyebrow}
        </div>
        <h1 className="mt-2 text-[26px] font-semibold leading-[1.1] tracking-tight text-zinc-950">{title}</h1>
        {kicker && <div className="mt-1 text-sm text-zinc-500">{kicker}</div>}
      </div>
      {meta && <div className="shrink-0 text-right text-[11px] leading-snug text-zinc-500">{meta}</div>}
    </header>
  );
}

export function DocSection({ title, children, className = '' }) {
  return (
    <section className={cx('mt-8', className)}>
      <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-500">{title}</h2>
      {children}
    </section>
  );
}

export function KV({ rows }) {
  return (
    <dl className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
      {rows.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4 border-b border-zinc-200 py-2">
          <dt className="text-zinc-500">{k}</dt>
          <dd className="text-right font-medium text-zinc-900">{v || '—'}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ReportPhoto({ id, label, className = '' }) {
  const rec = usePhoto(id);
  const st = proofStatus(rec);
  return (
    <figure className={cx('avoid-break', className)}>
      {rec ? (
        <div className="relative">
          <img src={rec.dataUrl} alt={label || rec.label} className="block w-full rounded-[3px]" />
          <MarkupOverlay markup={rec.markup} fit="meet" />
        </div>
      ) : (
        <div className="aspect-[4/3] rounded-[3px] bg-zinc-100" />
      )}
      {rec && (
        <figcaption className="mt-1.5 text-[10px] leading-snug text-zinc-500">
          {label && <div className="font-medium text-zinc-800">{label}</div>}
          <span className="font-mono">{fmtStamp(rec.ts)}</span>
          <span className="font-mono text-zinc-400"> · {shortHash(rec.hash)}</span>
          {st?.imported && <div className="font-medium text-amber-700">{st.source}</div>}
          {rec.markup?.shapes?.length > 0 && <div className="text-zinc-500">Red markup added afterwards; fingerprint is of the unmarked original.</div>}
          {st && (
            <div className={cx('flex items-center gap-1', st.anchor.tone === 'good' ? 'text-emerald-700' : 'text-zinc-400')}>
              {st.anchor.tone === 'good' ? <BadgeCheck size={10} /> : <Clock size={10} />}
              {st.anchor.short}
            </div>
          )}
        </figcaption>
      )}
    </figure>
  );
}

/** Computes a fingerprint of the report content so later edits are detectable. */
/** The same thing at move-in and at move-out, side by side. */
export function BeforeAfter({ before, after, beforeLabel = 'Move-in', afterLabel = 'Move-out' }) {
  return (
    <div className="grid grid-cols-2 gap-4">
      {[
        [beforeLabel, before],
        [afterLabel, after],
      ].map(([lbl, ph]) => (
        <div key={lbl}>
          <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-zinc-500">{lbl}</div>
          {ph ? <ReportPhoto id={ph.id} /> : <div className="grid aspect-[4/3] place-items-center rounded-[3px] bg-zinc-50 text-[11px] text-zinc-400">No photo</div>}
        </div>
      ))}
    </div>
  );
}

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
    <footer className="avoid-break mt-10 border-t border-zinc-200 pt-4 text-[10px] leading-relaxed text-zinc-500">
      <div className="mb-1 font-medium text-zinc-700">Integrity record</div>
      Generated {fmtStamp(generatedAt)} with Move Proof. Each photo’s date, time and address are written into the image itself, and the short code beside
      each photo is the start of the SHA-256 fingerprint of the image file, which changes if the image is edited. Each fingerprint is also independently
      timestamped through the public OpenTimestamps service and anchored in the Bitcoin blockchain, which proves the photo existed no later than that time
      without relying on this phone’s clock. Original photos and their .ots proof files are available on request and can be checked with the free
      OpenTimestamps verifier. Photos marked “imported” were chosen from the photo library rather than taken live. Report fingerprint:
      <div className="mt-1 break-all font-mono text-zinc-800">{value || 'computing…'}</div>
    </footer>
  );
}

export function SignatureLine({ label, name, image, date }) {
  return (
    <div className="avoid-break">
      <div className="flex h-14 items-end border-b border-zinc-900">{image && <img src={image} alt={`${label} signature`} className="h-14" />}</div>
      <div className="mt-1.5 flex justify-between gap-4 text-[11px] text-zinc-500">
        <span>
          <span className="font-medium text-zinc-800">{label}</span>
          {name ? ` · ${name}` : ''}
        </span>
        <span>Date {date || '__________'}</span>
      </div>
    </div>
  );
}

