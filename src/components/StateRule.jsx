import { Scale } from 'lucide-react';
import { LAW_DISCLAIMER, STATE_LAWS, lawFor } from '../lib/stateLaws';

export function StateSelect({ value, onChange, hint }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-medium text-zinc-400">State</span>
      <select
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        className="h-12 w-full rounded-xl bg-zinc-900 px-3 text-base text-zinc-50 ring-1 ring-inset ring-white/10 focus:outline-none focus:ring-2 focus:ring-zinc-400"
      >
        <option value="">Choose a state</option>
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
  return (
    <div className="rounded-2xl bg-zinc-900/70 p-4 ring-1 ring-inset ring-white/[0.06]">
      <div className="flex items-center gap-2 text-[13px] font-medium text-zinc-400">
        <Scale size={14} /> {law.name} deposit law
      </div>
      <ul className="mt-2 space-y-1 text-sm leading-snug text-zinc-200">
        <li>
          {audience === 'renter' ? 'Your landlord has' : 'You have'} <span className="font-semibold">{law.days} {law.business ? 'business ' : ''}days</span> after move-out to return
          the deposit{law.itemized ? ' with an itemized list of deductions' : ''}.
        </li>
        <li>If wrongfully withheld: {law.penalty}.</li>
        {law.interest && <li>Interest on the deposit may be owed.</li>}
        {law.note && <li className="text-zinc-400">{law.note}</li>}
      </ul>
      <p className="mt-2 text-xs leading-relaxed text-zinc-500">
        {law.statute}. {law.verify ? 'Sources disagree for this state, so check the statute. ' : ''}
        {LAW_DISCLAIMER}
      </p>
    </div>
  );
}
