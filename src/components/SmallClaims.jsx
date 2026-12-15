import { Check, Circle } from 'lucide-react';
import { Field, Group, cx } from './ui';
import { depositInterest } from './InterestCard';
import { landlordStats } from '../lib/store';
import { fmtStamp, money, todayISO } from '../lib/templates';
import { t, tn } from '../lib/i18n';

/** What's on hand for a small-claims case, from what's already in the app. Each: [label, done, detail]. */
function evidenceChecks(role, rec) {
  if (!rec) return [];
  const videos = rec.videos || [];
  const issues = rec.issues || [];
  if (role === 'renter') {
    const photos = rec.rooms.reduce((n, r) => n + r.items.reduce((m, i) => m + i.photos.length + (i.moveOutPhotos?.length || 0), 0), 0);
    const exit = Object.values(rec.moveOut.shots || {}).reduce((n, a) => n + (a?.length || 0), 0);
    return [
      [t('Move-in report'), !!rec.moveIn.completedAt, rec.moveIn.sentAt ? t('sent {when}', { when: fmtStamp(rec.moveIn.sentAt) }) : rec.moveIn.completedAt ? t('done, not marked sent') : t('not done')],
      [t('Move-out report'), !!rec.moveOut.completedAt, rec.moveOut.sentAt ? t('sent {when}', { when: fmtStamp(rec.moveOut.sentAt) }) : rec.moveOut.completedAt ? t('done, not marked sent') : t('not done')],
      [t('Photos'), photos + exit > 0, t('{n} time-stamped', { n: photos + exit })],
      [t('Walkthrough videos'), videos.length > 0, videos.length ? t('{n} saved', { n: videos.length }) : t('optional')],
      [t('Forwarding address given'), !!rec.moveOut.forwardingAddress, rec.moveOut.forwardingAddress || t('add it in Clean exit')],
      [t('Problems reported during the lease'), issues.length > 0, issues.length ? t('{n} logged', { n: issues.length }) : t('optional')],
      [t('Demand letter sent'), !!rec.claim?.demandSentAt, rec.claim?.demandSentAt ? t('on {date}', { date: rec.claim.demandSentAt }) : t('send it first and keep proof')],
    ];
  }
  const ls = landlordStats(rec);
  const receipts = ls.deductions.filter((d) => d.moveOut.receipts?.length).length;
  return [
    [t('Signed lease on file'), !!(rec.lease?.docs?.length || rec.lease?.links?.length), rec.lease?.docs?.length ? tn(rec.lease.docs.length, '{n} file', '{n} files') : rec.lease?.links?.length ? t('linked') : t('add it on the unit page')],
    [t('Move-in inspection signed by tenant'), !!rec.moveInSignoff, rec.moveInSignoff ? t('signed {when}', { when: fmtStamp(rec.moveInSignoff.ts) }) : t('unsigned: weaker evidence')],
    [t('Move-out walkthrough'), !!rec.moveOut.completedAt, rec.moveOut.completedAt ? fmtStamp(rec.moveOut.completedAt) : t('not finished')],
    [t('Receipts or estimates'), !ls.deductions.length || receipts === ls.deductions.length, t('{done} of {total} charges', { done: receipts, total: ls.deductions.length })],
    [t('Itemized statement sent on time'), !!rec.moveOut.packetSentAt, rec.moveOut.packetSentAt ? t('sent {when}', { when: fmtStamp(rec.moveOut.packetSentAt) }) : t('not marked sent')],
    [t('Tenant’s answer'), !!rec.moveOut.tenantReply, rec.moveOut.tenantReply ? tn(rec.moveOut.tenantReply.answers.filter((a) => !a.ok).length, '{n} charge disputed', '{n} charges disputed') : t('optional')],
    [t('Walkthrough videos'), videos.length > 0, videos.length ? t('{n} saved', { n: videos.length }) : t('optional')],
  ];
}

const STEPS = {
  renter: (court, name) => [
    t('Send the demand letter (below) and keep proof you sent it. Give the landlord a deadline, usually 10 to 14 days.'),
    t('File in {court} for the county where the rental is. Most {state} courts take forms online or at the clerk’s window.', { court: court || t('small claims court'), state: name }),
    t('Pay the filing fee. Each court sets its own, often under $100, and you can ask for a fee waiver if you can’t afford it. Add the fee to what you ask for.'),
    t('Have the landlord served with the claim. The clerk will tell you which ways count (certified mail, sheriff or a process server).'),
    t('Print three copies of your reports, photos, letters and receipts: for you, the judge and the landlord.'),
    t('At the hearing, tell it in order: move-in condition, move-out condition, what was withheld and why it’s wrong. Bring your phone with the app for any photo the judge asks about.'),
    t('If you win and aren’t paid, ask the clerk how to collect the judgment.'),
  ],
  landlord: (court) => [
    t('If the tenant owes more than the deposit covered, send a written demand for the balance first.'),
    t('Claims for an unpaid balance, and tenants’ deposit claims, are usually heard in {court}.', { court: court || t('small claims court') }),
    t('Bring the signed move-in inspection, the deduction packet with proof of the date you sent it, and every receipt or estimate.'),
    t('Show each charge as a pair of photos: same spot at move-in and move-out. The packet already lays them out that way.'),
    t('Be ready to explain why each charge is damage rather than normal wear, and how you prorated older items.'),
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
    <Group title={t('Small claims case kit')}>
      <div className="space-y-4 px-4 py-4">
        {rec && role === 'renter' && (
          <div className="grid grid-cols-2 gap-3">
            <Field
              label={t('Returned so far ($)')}
              type="number"
              inputMode="decimal"
              value={rec.claim?.returned ?? ''}
              placeholder="0"
              onChange={(e) => upd((a) => (a.claim = { ...a.claim, returned: e.target.value }))}
            />
            <Field label={t('Demand letter sent')} type="date" value={rec.claim?.demandSentAt || ''} onChange={(e) => upd((a) => (a.claim = { ...a.claim, demandSentAt: e.target.value }))} />
          </div>
        )}
        {claim != null && (
          <div>
            <div className="text-[15px] font-medium tracking-tight">
              {role === 'renter' ? t('You can ask for:') : t('Balance the tenant owes:')} <span className="tabular">{money(claim)}</span>
            </div>
            <p className="text-sm leading-snug text-zinc-500">
              {role === 'renter'
                ? (interest ? t('The deposit not returned plus interest, plus the filing fee.') : t('The deposit not returned, plus the filing fee.')) +
                  (law?.penalty ? ' ' + t('If the landlord acted in bad faith or missed the deadline, {state} allows: {penalty}.', { state: law.name, penalty: law.penalty }) : '')
                : claim
                  ? t('Deductions above the deposit. You can only collect it through a demand or a court claim.')
                  : t('The deposit covers the deductions, so there’s nothing to claim. Keep this evidence in case the tenant files.')}
            </p>
            {max && claim > max && (
              <p className="mt-2 text-sm text-amber-300">
                {t('That’s over the {max} small-claims limit. You’d either ask for {max} and give up the rest, or file in regular civil court.', { max: money(max).replace('.00', '') })}
              </p>
            )}
          </div>
        )}

        {checks.length > 0 && (
          <div>
            <div className="mb-2 text-[13px] font-medium text-zinc-400">{t('Evidence you have')}</div>
            <ul className="space-y-2">
              {checks.map(([label, done, detail]) => (
                <li key={label} className="flex items-start gap-2.5 text-sm">
                  {done ? <Check size={16} className="mt-0.5 shrink-0 text-emerald-400" aria-label={t('Done')} /> : <Circle size={16} className="mt-0.5 shrink-0 text-zinc-600" aria-label={t('Missing')} />}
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
          <div className="mb-2 text-[13px] font-medium text-zinc-400">{role === 'renter' ? t('How to file') : t('If it goes to court')}</div>
          <ol className="space-y-2.5">
            {STEPS[role](court, law?.name || t('state')).map((s, i) => (
              <li key={i} className="flex gap-3 text-sm leading-relaxed text-zinc-300">
                <span className="tabular grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/[0.06] text-xs text-zinc-400">{i + 1}</span>
                <span>{s}</span>
              </li>
            ))}
          </ol>
        </div>
        <p className="text-xs leading-relaxed text-zinc-500">{t('Court rules, fees and deadlines for filing vary by county. Check with the clerk before you file. This isn’t legal advice.')}</p>
      </div>
    </Group>
  );
}
