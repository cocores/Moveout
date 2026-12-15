// Interest on security deposits. Rules differ by state (and by city, building size and lease length), and some
// rates are reset every year, so the rate is the user's to confirm. A rate is suggested only where the state data says it.
import { lawFor } from './stateLaws';

const SUGGESTED = {
  CT: { rate: 0.49, note: 'Connecticut’s rate for 2026, set each year by the Banking Commissioner.' },
  MN: { rate: 1, note: 'Minnesota requires 1% simple interest.' },
  OH: { rate: 5, note: 'Ohio: 5% a year, only on the part of the deposit over $50 or one month’s rent (whichever is more), and only if the tenancy lasted 6 months or more.' },
};

/** What the state says about interest: { required, rate (suggested, or null), note }. */
export function interestRule(code) {
  const law = lawFor(code);
  if (!law) return { required: false, rate: null, note: '' };
  const s = SUGGESTED[code];
  return { required: !!law.interest, rate: s?.rate ?? null, note: s?.note || (law.interest ? law.note : '') };
}

/** Simple interest in dollars, rounded to cents, from start to end (ISO dates). */
export function simpleInterest(principal, ratePct, startISO, endISO) {
  const p = Number(principal) || 0;
  const r = Number(ratePct) || 0;
  if (!p || !r || !startISO || !endISO) return 0;
  const days = (new Date(endISO + 'T12:00:00') - new Date(startISO + 'T12:00:00')) / 864e5;
  if (!(days > 0)) return 0;
  return Math.round(p * (r / 100) * (days / 365) * 100) / 100;
}
