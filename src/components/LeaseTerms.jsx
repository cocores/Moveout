import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { BottomSheet, Btn } from './ui';
import { TERM_LABELS, extractPdfText, findLeaseTerms } from '../lib/leaseTerms';
import { fmtDate, money } from '../lib/templates';
import { t, tn } from '../lib/i18n';

const show = (k, v) => (k === 'start' || k === 'end' ? fmtDate(v) : k === 'notice' ? tn(v, '{n} day', '{n} days') : money(v));

/**
 * Reads a lease PDF on this device and shows the key terms with the sentence each came from.
 * fields: which record fields can be filled, e.g. {deposit: current, leaseStart: current, leaseEnd: current}.
 */
export default function LeaseTermsSheet({ blob, name, onClose, fields = {}, onApply }) {
  const [res, setRes] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!blob) return;
    let live = true;
    setRes(null);
    setErr('');
    extractPdfText(blob)
      .then((text) => live && setRes(findLeaseTerms(text)))
      .catch(() => live && setErr(t('This PDF couldn’t be read.')));
    return () => {
      live = false;
    };
  }, [blob]);

  const terms = res?.terms || {};
  const fill = Object.fromEntries(
    [
      ['deposit', terms.deposit?.value],
      ['leaseStart', terms.start?.value],
      ['leaseEnd', terms.end?.value],
    ].filter(([k, v]) => k in fields && v != null && String(v) !== String(fields[k] ?? ''))
  );

  return (
    <BottomSheet
      open={!!blob}
      onClose={onClose}
      title={t('Key terms')}
      subtitle={name}
      footer={
        Object.keys(fill).length > 0 && (
          <Btn className="flex-1" onClick={() => onApply(fill)}>
            {t('Use {fields}', { fields: Object.keys(fill).map((k) => ({ deposit: t('deposit'), leaseStart: t('start date'), leaseEnd: t('end date') })[k]).join(', ') })}
          </Btn>
        )
      }
    >
      {err ? (
        <p className="text-sm text-red-300">{err}</p>
      ) : !res ? (
        <p className="flex items-center gap-2 text-sm text-zinc-400">
          <Loader2 size={16} className="animate-spin" /> {t('Reading the lease on this device…')}
        </p>
      ) : res.chars < 200 ? (
        <p className="text-sm leading-relaxed text-zinc-400">{t('There’s almost no text in this PDF. It’s probably a scan (pictures of pages), which can’t be read here.')}</p>
      ) : (
        <div className="space-y-5">
          {Object.keys(terms).length ? (
            <dl className="divide-y divide-white/[0.06] rounded-2xl bg-white/[0.03]">
              {Object.entries(TERM_LABELS)
                .filter(([k]) => terms[k])
                .map(([k, label]) => (
                  <div key={k} className="px-4 py-3">
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="text-sm text-zinc-400">{t(label)}</dt>
                      <dd className="tabular text-[15px] font-medium">{show(k, terms[k].value)}</dd>
                    </div>
                    <p className="mt-1 text-xs italic leading-snug text-zinc-500">“{terms[k].quote}”</p>
                  </div>
                ))}
            </dl>
          ) : (
            <p className="text-sm text-zinc-400">{t('No rent, deposit or dates were recognized. Read the lease itself to check.')}</p>
          )}
          {res.clauses.length > 0 && (
            <div>
              <div className="mb-2 text-[13px] font-medium text-zinc-400">{t('Clauses worth reading before move-out')}</div>
              <ul className="space-y-3">
                {res.clauses.map((c) => (
                  <li key={c.label} className="text-sm">
                    <div className="font-medium text-zinc-200">{t(c.label)}</div>
                    <p className="text-xs italic leading-snug text-zinc-500">“{c.quote}”</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-xs leading-relaxed text-zinc-500">
            {t('Found by matching common lease wording, on this device. Check each against the lease. A clause that conflicts with state law (like a non-refundable deposit in many states) may not be enforceable.')}
          </p>
        </div>
      )}
    </BottomSheet>
  );
}
