import { Check, Circle } from 'lucide-react';
import { Field, Group, cx } from './ui';
import { depositInterest } from './InterestCard';
import { landlordStats } from '../lib/store';
import { fmtStamp, money, todayISO } from '../lib/templates';

/** What's on hand for a small-claims case, from what's already in the app. Each: [label, done, detail]. */
export function evidenceChecks(role, rec) {
  if (!rec) return [];
  const videos = rec.videos || [];
  const issues = rec.issues || [];
  if (role === 'renter') {
    const photos = rec.rooms.reduce((n, r) => n + r.items.reduce((m, i) => m + i.photos.length + (i.moveOutPhotos?.length || 0), 0), 0);
    const exit = Object.values(rec.moveOut.shots || {}).reduce((n, a) => n + (a?.length || 0), 0);
    return [
      ['Move-in report', !!rec.moveIn.completedAt, rec.moveIn.sentAt ? `sent ${fmtStamp(rec.moveIn.sentAt)}` : rec.moveIn.completedAt ? 'done, not marked sent' : 'not done'],
      ['Move-out report', !!rec.moveOut.completedAt, rec.moveOut.sentAt ? `sent ${fmtStamp(rec.moveOut.sentAt)}` : rec.moveOut.completedAt ? 'done, not marked sent' : 'not done'],
      ['Photos', photos + exit > 0, `${photos + exit} time-stamped`],
      ['Walkthrough videos', videos.length > 0, videos.length ? `${videos.length} saved` : 'optional'],
      ['Forwarding address given', !!rec.moveOut.forwardingAddress, rec.moveOut.forwardingAddress || 'add it in Clean exit'],
      ['Problems reported during the lease', issues.length > 0, issues.length ? `${issues.length} logged` : 'optional'],
      ['Demand letter sent', !!rec.claim?.demandSentAt, rec.claim?.demandSentAt ? `on ${rec.claim.demandSentAt}` : 'send it first and keep proof'],
    ];
  }
  const ls = landlordStats(rec);
  const receipts = ls.deductions.filter((d) => d.moveOut.receipts?.length).length;
  return [
    ['Signed lease on file', !!(rec.lease?.docs?.length || rec.lease?.links?.length), rec.lease?.docs?.length ? `${rec.lease.docs.length} file(s)` : rec.lease?.links?.length ? 'linked' : 'add it on the unit page'],
    ['Move-in inspection signed by tenant', !!rec.moveInSignoff, rec.moveInSignoff ? `signed ${fmtStamp(rec.moveInSignoff.ts)}` : 'unsigned: weaker evidence'],
    ['Move-out walkthrough', !!rec.moveOut.completedAt, rec.moveOut.completedAt ? fmtStamp(rec.moveOut.completedAt) : 'not finished'],
    ['Receipts or estimates', !ls.deductions.length || receipts === ls.deductions.length, `${receipts} of ${ls.deductions.length} charges`],
    ['Itemized statement sent on time', !!rec.moveOut.packetSentAt, rec.moveOut.packetSentAt ? `sent ${fmtStamp(rec.moveOut.packetSentAt)}` : 'not marked sent'],
    ['Tenant’s answer', !!rec.moveOut.tenantReply, rec.moveOut.tenantReply ? `${rec.moveOut.tenantReply.answers.filter((a) => !a.ok).length} charges disputed` : 'optional'],
    ['Walkthrough videos', videos.length > 0, videos.length ? `${videos.length} saved` : 'optional'],
  ];
}

const STEPS = {
  renter: (court, name) => [
    'Send the demand letter (below) and keep proof you sent it. Give the landlord a deadline, usually 10 to 14 days.',
    `File in ${court || 'small claims court'} for the county where the rental is. Most ${name} courts take forms online or at the clerk’s window.`,
    'Pay the filing fee. Each court sets its own, often under $100, and you can ask for a fee waiver if you can’t afford it. Add the fee to what you ask for.',
    'Have the landlord served with the claim. The clerk will tell you which ways count (certified mail, sheriff or a process server).',
    'Print three copies of your reports, photos, letters and receipts: for you, the judge and the landlord.',
    'At the hearing, tell it in order: move-in condition, move-out condition, what was withheld and why it’s wrong. Bring your phone with the app for any photo the judge asks about.',
    'If you win and aren’t paid, ask the clerk how to collect the judgment.',
  ],
  landlord: (court) => [
    'If the tenant owes more than the deposit covered, send a written demand for the balance first.',
    `Claims for an unpaid balance, and tenants’ deposit claims, are usually heard in ${court || 'small claims court'}.`,
    'Bring the signed move-in inspection, the deduction packet with proof of the date you sent it, and every receipt or estimate.',
    'Show each charge as a pair of photos: same spot at move-in and move-out. The packet already lays them out that way.',
    'Be ready to explain why each charge is damage rather than normal wear, and how you prorated older items.',
  ],
};

/** Case kit for the Resources page: claim amount against the court limit, evidence on hand, and filing steps. */
export default function SmallClaimsKit({ role, rec, upd, law, res, code }) {
  const checks = evidenceChecks(role, rec);
  const court = res?.claimsCourt;
  const max = res?.smallClaimsMax;

  let claim = null;
  let interest = 0;
  if (rec && role === 'renter') {
    interest = depositInterest(rec, code, rec.leaseStart, rec.moveOut?.date || todayISO()).amount;
    const returned = Number(rec.claim?.returned) || 0;
    claim = Math.max(0, (Number(rec.deposit) || 0) - returned) + interest;
  } else if (rec) {
    const ls = landlordStats(rec);
    claim = Math.max(0, -ls.net);
  }

  return (
    <Group title="Small claims case kit">
      <div className="space-y-4 px-4 py-4">
        {rec && role === 'renter' && (
          <div className="grid grid-cols-2 gap-3">
            <Field
              label="Returned so far ($)"
              type="number"
              inputMode="decimal"
              value={rec.claim?.returned ?? ''}
              placeholder="0"
              onChange={(e) => upd((a) => (a.claim = { ...a.claim, returned: e.target.value }))}
            />
            <Field label="Demand letter sent" type="date" value={rec.claim?.demandSentAt || ''} onChange={(e) => upd((a) => (a.claim = { ...a.claim, demandSentAt: e.target.value }))} />
          </div>
        )}
        {claim != null && (
          <div>
            <div className="text-[15px] font-medium tracking-tight">
              {role === 'renter' ? 'You can ask for' : 'Balance the tenant owes'}: <span className="tabular">{money(claim)}</span>
            </div>
            <p className="text-sm leading-snug text-zinc-500">
              {role === 'renter'
                ? `The deposit not returned${interest ? ' plus interest' : ''}, plus the filing fee.${law?.penalty ? ` If the landlord acted in bad faith or missed the deadline, ${law.name} allows: ${law.penalty}.` : ''}`
                : claim
                  ? 'Deductions above the deposit. You can only collect it through a demand or a court claim.'
                  : 'The deposit covers the deductions, so there’s nothing to claim. Keep this evidence in case the tenant files.'}
            </p>
            {max && claim > max && (
              <p className="mt-2 text-sm text-amber-300">
                That’s over the {money(max).replace('.00', '')} small-claims limit. You’d either ask for {money(max).replace('.00', '')} and give up the rest, or file in regular civil court.
              </p>
            )}
          </div>
        )}

        {checks.length > 0 && (
          <div>
            <div className="mb-2 text-[13px] font-medium text-zinc-400">Evidence you have</div>
            <ul className="space-y-2">
              {checks.map(([label, done, detail]) => (
                <li key={label} className="flex items-start gap-2.5 text-sm">
                  {done ? <Check size={16} className="mt-0.5 shrink-0 text-emerald-400" aria-label="Done" /> : <Circle size={16} className="mt-0.5 shrink-0 text-zinc-600" aria-label="Missing" />}
                  <span className={cx('flex-1', done ? 'text-zinc-200' : 'text-zinc-400')}>
                    {label}
                    <span className="text-zinc-500"> · {detail}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div>
          <div className="mb-2 text-[13px] font-medium text-zinc-400">{role === 'renter' ? 'How to file' : 'If it goes to court'}</div>
          <ol className="space-y-2.5">
            {STEPS[role](court, law?.name || 'state').map((s, i) => (
              <li key={i} className="flex gap-3 text-sm leading-relaxed text-zinc-300">
                <span className="tabular grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/[0.06] text-xs text-zinc-400">{i + 1}</span>
                <span>{s}</span>
              </li>
            ))}
          </ol>
        </div>
        <p className="text-xs leading-relaxed text-zinc-500">Court rules, fees and deadlines for filing vary by county. Check with the clerk before you file. This isn’t legal advice.</p>
      </div>
    </Group>
  );
}
