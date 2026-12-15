import { Percent } from 'lucide-react';
import { interestRule, simpleInterest } from '../lib/interest';
import { fmtDate, money } from '../lib/templates';
import { t } from '../lib/i18n';

/** The interest a deposit has earned, with the settings saved on the apartment or unit (rec.interest). */
export function depositInterest(rec, code, start, end) {
  const rule = interestRule(code);
  const s = rec.interest || {};
  const on = s.on ?? rule.required;
  const rate = s.rate ?? rule.rate ?? '';
  const base = s.base ?? rec.deposit;
  return { on, rate, base, rule, amount: on ? simpleInterest(base, rate, start, end) : 0 };
}

/** Lets the user confirm the rate and the amount it applies to. start/end are ISO dates. */
export default function InterestCard({ rec, code, start, end, onChange }) {
  const i = depositInterest(rec, code, start, end);
  const set = (k, v) => onChange({ on: i.on, rate: i.rate, base: i.base, [k]: v });
  return (
    <div className="space-y-3 rounded-2xl bg-zinc-900/70 p-4 ring-1 ring-inset ring-white/[0.06]">
      <label className="flex min-h-10 items-center gap-3">
        <Percent size={16} className="shrink-0 text-zinc-400" />
        <span className="flex-1 text-[15px] font-medium tracking-tight">{t('Interest on the deposit')}</span>
        <input type="checkbox" checked={i.on} onChange={(e) => set('on', e.target.checked)} className="h-5 w-5 accent-[var(--brand)]" />
      </label>
      <p className="text-xs leading-relaxed text-zinc-500">
        {i.rule.required ? t('This state requires interest on deposits in some cases.') : t('This state doesn’t generally require interest, but some cities and leases do.')}{' '}
        {i.rule.note && t(i.rule.note)}
      </p>
      {i.on && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1.5 block text-[13px] font-medium text-zinc-400">{t('Rate per year (%)')}</span>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0"
                value={i.rate}
                placeholder={t('Check your state')}
                onChange={(e) => set('rate', e.target.value === '' ? '' : Number(e.target.value))}
                className="h-12 w-full rounded-xl bg-zinc-900 px-3.5 text-base text-zinc-50 ring-1 ring-inset ring-white/10 placeholder:text-zinc-600"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[13px] font-medium text-zinc-400">{t('On amount ($)')}</span>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                value={i.base}
                onChange={(e) => set('base', e.target.value === '' ? '' : Number(e.target.value))}
                className="h-12 w-full rounded-xl bg-zinc-900 px-3.5 text-base text-zinc-50 ring-1 ring-inset ring-white/10"
              />
            </label>
          </div>
          <div className="flex items-baseline justify-between text-sm">
            <span className="text-zinc-500">
              {t('{start} – {end}, simple interest', { start: fmtDate(start), end: fmtDate(end) })}
            </span>
            <span className="tabular text-lg font-semibold text-zinc-50">{money(i.amount)}</span>
          </div>
        </>
      )}
    </div>
  );
}
