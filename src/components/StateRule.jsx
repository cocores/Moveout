import { Scale } from 'lucide-react';
import { LAW_DISCLAIMER, STATE_LAWS, lawFor } from '../lib/stateLaws';
import { t, tn } from '../lib/i18n';

export function StateSelect({ value, onChange, hint }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-medium text-zinc-400">{t('State')}</span>
      <select
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        className="h-12 w-full rounded-xl bg-zinc-900 px-3 text-base text-zinc-50 ring-1 ring-inset ring-white/10 focus:outline-none focus:ring-2 focus:ring-zinc-400"
      >
        <option value="">{t('Choose a state')}</option>
        {STATE_LAWS.map((s) => (
          <option key={s.code} value={s.code}>
            {s.name}
          </option>
        ))}
      </select>
      {hint && <span className="mt-1.5 block text-xs text-zinc-500">{hint}</span>}
    </label>
  );
}

/** Plain-language summary of a state's deposit rule, for app screens (not the printed documents). */
export function StateRuleCard({ code, audience }) {
  const law = lawFor(code);
  if (!law) return null;
  const rule = (
    audience === 'renter'
      ? law.itemized
        ? t('Your landlord has {days} after move-out to return the deposit with an itemized list of deductions.')
        : t('Your landlord has {days} after move-out to return the deposit.')
      : law.itemized
        ? t('You have {days} after move-out to return the deposit with an itemized list of deductions.')
        : t('You have {days} after move-out to return the deposit.')
  ).split('{days}');
  return (
    <div className="rounded-2xl bg-zinc-900/70 p-4 ring-1 ring-inset ring-white/[0.06]">
      <div className="flex items-center gap-2 text-[13px] font-medium text-zinc-400">
        <Scale size={14} /> {t('{state} deposit law', { state: law.name })}
      </div>
      <ul className="mt-2 space-y-1 text-sm leading-snug text-zinc-200">
        <li>
          {rule[0]}<span className="font-semibold">{law.business ? tn(law.days, '{n} business day', '{n} business days') : tn(law.days, '{n} day', '{n} days')}</span>{rule[1]}
        </li>
        <li>{t('If wrongfully withheld: {penalty}.', { penalty: law.penalty })}</li>
        {law.interest && <li>{t('Interest on the deposit may be owed.')}</li>}
        {law.note && <li className="text-zinc-400">{law.note}</li>}
      </ul>
      <p className="mt-2 text-xs leading-relaxed text-zinc-500">
        {law.statute}. {law.verify ? t('Sources disagree for this state, so check the statute.') + ' ' : ''}
        {t(LAW_DISCLAIMER)}
      </p>
    </div>
  );
}
