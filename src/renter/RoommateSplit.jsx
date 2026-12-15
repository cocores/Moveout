import { Copy, Plus, Share, Trash2, Users } from 'lucide-react';
import { useState } from 'react';
import { Btn, Chip, Field, Group, IconButton, Screen, Segmented } from '../components/ui';
import { money, uid } from '../lib/templates';
import { settleUp, splitDeposit } from '../lib/split';
import { useApt } from './hooks';
import { t } from '../lib/i18n';

const inputCls =
  'h-11 min-w-0 rounded-xl bg-zinc-900 px-3 text-[15px] text-zinc-50 ring-1 ring-inset ring-white/10 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-zinc-400';

/** Route renter/:id/split — divide the returned deposit among roommates. */
export default function RoommateSplit({ apt }) {
  const upd = useApt(apt.id);
  const [copied, setCopied] = useState(false);
  const deposit = Number(apt.deposit) || 0;
  const sp = apt.split || {
    people: [
      { id: 'me', name: apt.tenantName || t('Me'), paid: deposit / 2 },
      { id: uid('rm'), name: '', paid: deposit / 2 },
    ],
    received: apt.claim?.returned ?? '',
    charges: [],
    sharedBy: 'paid',
    receiver: 'me',
  };
  const set = (fn) =>
    upd((a) => {
      a.split = structuredClone(a.split || sp);
      fn(a.split);
    });

  const people = sp.people.map((p, i) => ({ ...p, name: p.name.trim() || t('Roommate {n}', { n: i + 1 }) }));
  const result = splitDeposit({ people, received: sp.received, charges: sp.charges, sharedBy: sp.sharedBy });
  const payments = settleUp(result.rows, sp.receiver);
  const paidOff = Math.abs(result.deposit - deposit) >= 0.01;

  const summary = [
    t('Deposit split for {address}', { address: apt.fullAddress }),
    t('Deposit {deposit} · returned {returned} · deducted {deducted}', { deposit: money(result.deposit), returned: money(Number(sp.received) || 0), deducted: money(result.totalCharges) }),
    ...sp.charges.filter((c) => Number(c.amount)).map((c) => `  ${c.label || t('Charge')}: ${money(c.amount)} (${c.who === 'shared' ? t('shared') : people.find((p) => p.id === c.who)?.name})`),
    result.unexplained > 0.004 ? `  ${t('Not itemized, shared: {amount}', { amount: money(result.unexplained) })}` : '',
    '',
    ...result.rows.map((r) => t('{name}: paid {paid}, gets back {gets}', { name: r.name, paid: money(r.paid), gets: money(r.gets) })),
    payments.length ? '' : null,
    ...payments.map((p) => t('{from} sends {to} {amount}', { from: p.from, to: p.to, amount: money(p.amount) })),
  ]
    .filter((l) => l != null)
    .join('\n');

  const share = async () => {
    if (navigator.share) {
      try {
        return await navigator.share({ title: t('Deposit split'), text: summary });
      } catch (e) {
        if (e?.name === 'AbortError') return;
      }
    }
    await navigator.clipboard?.writeText(summary);
    setCopied(true);
  };

  return (
    <Screen
      title={t('Split with roommates')}
      subtitle={apt.fullAddress}
      back={`renter/${apt.id}`}
      footer={
        <>
          <Btn variant="secondary" className="flex-1" icon={Copy} onClick={() => navigator.clipboard?.writeText(summary).then(() => setCopied(true))}>
            {copied ? t('Copied') : t('Copy')}
          </Btn>
          <Btn className="flex-1" icon={Share} onClick={share}>
            {t('Share split')}
          </Btn>
        </>
      }
    >
      <Group title={t('Who paid the deposit')}>
        <div className="space-y-2 p-3">
          {sp.people.map((p, i) => (
            <div key={p.id} className="flex items-center gap-2">
              <input
                className={`${inputCls} flex-1`}
                value={p.name}
                placeholder={t('Roommate {n}', { n: i + 1 })}
                aria-label={t('Name of roommate {n}', { n: i + 1 })}
                onChange={(e) => set((s) => (s.people[i].name = e.target.value))}
              />
              <input
                className={`${inputCls} tabular w-28 text-right`}
                type="number"
                inputMode="decimal"
                value={p.paid}
                aria-label={p.name ? t('What {name} paid', { name: p.name }) : t('What roommate {n} paid', { n: i + 1 })}
                onChange={(e) => set((s) => (s.people[i].paid = e.target.value))}
              />
              <IconButton
                label={p.name ? t('Remove {name}', { name: p.name }) : t('Remove roommate {n}', { n: i + 1 })}
                className="h-11 w-11 text-zinc-500"
                disabled={sp.people.length <= 2}
                onClick={() =>
                  set((s) => {
                    s.people.splice(i, 1);
                    s.charges.forEach((c) => c.who === p.id && (c.who = 'shared'));
                    if (s.receiver === p.id) s.receiver = s.people[0].id;
                  })
                }
              >
                <Trash2 size={16} />
              </IconButton>
            </div>
          ))}
          <div className="flex items-center justify-between gap-2">
            <button onClick={() => set((s) => s.people.push({ id: uid('rm'), name: '', paid: 0 }))} className="press inline-flex min-h-11 items-center gap-2 text-sm font-medium text-[var(--brand)]">
              <Plus size={16} /> {t('Add roommate')}
            </button>
            <button
              onClick={() => set((s) => s.people.forEach((x) => (x.paid = Math.round((deposit / s.people.length) * 100) / 100)))}
              className="min-h-11 text-sm text-zinc-400"
            >
              {t('Split {amount} evenly', { amount: money(deposit).replace('.00', '') })}
            </button>
          </div>
          {paidOff && <p className="text-xs text-amber-300">{t('These add up to {total}, but the deposit is {deposit}.', { total: money(result.deposit), deposit: money(deposit) })}</p>}
        </div>
      </Group>

      <div className="mb-6">
        <Field
          label={t('Total the landlord returned ($)')}
          hint={t('Include any interest the landlord paid.')}
          type="number"
          inputMode="decimal"
          value={sp.received}
          placeholder="0"
          onChange={(e) => set((s) => (s.received = e.target.value))}
        />
      </div>

      <Group title={t('Deductions')}>
        <div className="space-y-3 p-3">
          {sp.charges.length === 0 && <p className="px-1 text-sm text-zinc-500">{t('Add each deduction from the landlord’s list and who caused it. Anything not listed is shared.')}</p>}
          {sp.charges.map((c, i) => (
            <div key={c.id} className="space-y-2 rounded-xl bg-white/[0.03] p-2.5">
              <div className="flex items-center gap-2">
                <input className={`${inputCls} flex-1`} value={c.label} placeholder={t('e.g. Carpet cleaning')} aria-label={t('Deduction {n}', { n: i + 1 })} onChange={(e) => set((s) => (s.charges[i].label = e.target.value))} />
                <input
                  className={`${inputCls} tabular w-24 text-right`}
                  type="number"
                  inputMode="decimal"
                  value={c.amount}
                  placeholder="0"
                  aria-label={t('Amount of deduction {n}', { n: i + 1 })}
                  onChange={(e) => set((s) => (s.charges[i].amount = e.target.value))}
                />
                <IconButton label={t('Remove deduction {n}', { n: i + 1 })} className="h-11 w-11 text-zinc-500" onClick={() => set((s) => s.charges.splice(i, 1))}>
                  <Trash2 size={16} />
                </IconButton>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[{ id: 'shared', name: t('Shared') }, ...people].map((p) => (
                  <Chip key={p.id} active={c.who === p.id} onClick={() => set((s) => (s.charges[i].who = p.id))}>
                    {p.name}
                  </Chip>
                ))}
              </div>
            </div>
          ))}
          <button
            onClick={() => set((s) => s.charges.push({ id: uid('ch'), label: '', amount: '', who: 'shared' }))}
            className="press inline-flex min-h-11 items-center gap-2 text-sm font-medium text-[var(--brand)]"
          >
            <Plus size={16} /> {t('Add deduction')}
          </button>
          <div>
            <div className="mb-1.5 text-[13px] font-medium text-zinc-400">{t('Split shared deductions')}</div>
            <Segmented
              value={sp.sharedBy}
              onChange={(v) => set((s) => (s.sharedBy = v))}
              options={[
                { value: 'paid', label: t('By what each paid') },
                { value: 'equal', label: t('Equally') },
              ]}
            />
          </div>
        </div>
      </Group>

      <Group title={t('Result')}>
        <div className="divide-y divide-white/[0.06]">
          {result.rows.map((r) => (
            <div key={r.id} className="flex items-baseline gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-medium">{r.name}</div>
                <div className="text-xs text-zinc-500">
                  {t('Paid {amount}', { amount: money(r.paid) })}
                  {r.own ? ` · ${t('own deductions −{amount}', { amount: money(r.own) })}` : ''}
                  {r.sharedPart ? ` · ${t('shared {amount}', { amount: `${r.sharedPart > 0 ? '−' : '+'}${money(Math.abs(r.sharedPart))}` })}` : ''}
                </div>
              </div>
              <div className={`tabular text-lg font-semibold ${r.gets < 0 ? 'text-amber-300' : ''}`}>{r.gets < 0 ? t('owes {amount}', { amount: money(-r.gets) }) : money(r.gets)}</div>
            </div>
          ))}
          {result.unexplained > 0.004 && (
            <p className="px-4 py-3 text-xs text-zinc-500">{t('{amount} of the deductions isn’t itemized above, so it’s shared.', { amount: money(result.unexplained) })}</p>
          )}
          {result.unexplained < -0.004 && (
            <p className="px-4 py-3 text-xs text-amber-300">{t('The deductions listed add up to more than was kept. Check the amounts.')}</p>
          )}
        </div>
      </Group>

      <Group title={t('Settle up')}>
        <div className="space-y-3 p-3">
          <div>
            <div className="mb-1.5 px-1 text-[13px] font-medium text-zinc-400">{t('Who got the refund?')}</div>
            <div className="flex flex-wrap gap-1.5">
              {people.map((p) => (
                <Chip key={p.id} active={sp.receiver === p.id} onClick={() => set((s) => (s.receiver = p.id))}>
                  {p.name}
                </Chip>
              ))}
            </div>
          </div>
          {payments.length ? (
            <ul className="space-y-2 px-1">
              {payments.map((p, i) => (
                <li key={i} className="flex items-center gap-2 text-[15px]">
                  <Users size={15} className="shrink-0 text-zinc-500" />
                  <span className="flex-1">
                    {t('{from} sends {to}', { from: p.from, to: p.to })}
                  </span>
                  <span className="tabular font-medium">{money(p.amount)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-1 text-sm text-zinc-500">{t('Nothing to send.')}</p>
          )}
        </div>
      </Group>
    </Screen>
  );
}
