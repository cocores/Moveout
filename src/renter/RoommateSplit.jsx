import { Copy, Plus, Share, Trash2, Users } from 'lucide-react';
import { useState } from 'react';
import { Btn, Chip, Field, Group, IconButton, Screen, Segmented } from '../components/ui';
import { money, uid } from '../lib/templates';
import { settleUp, splitDeposit } from '../lib/split';
import { useApt } from './hooks';

const inputCls =
  'h-11 min-w-0 rounded-xl bg-zinc-900 px-3 text-[15px] text-zinc-50 ring-1 ring-inset ring-white/10 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-zinc-400';

/** Route renter/:id/split — divide the returned deposit among roommates. */
export default function RoommateSplit({ apt }) {
  const upd = useApt(apt.id);
  const [copied, setCopied] = useState(false);
  const deposit = Number(apt.deposit) || 0;
  const sp = apt.split || {
    people: [
      { id: 'me', name: apt.tenantName || 'Me', paid: deposit / 2 },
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

  const people = sp.people.map((p, i) => ({ ...p, name: p.name.trim() || `Roommate ${i + 1}` }));
  const result = splitDeposit({ people, received: sp.received, charges: sp.charges, sharedBy: sp.sharedBy });
  const payments = settleUp(result.rows, sp.receiver);
  const paidOff = Math.abs(result.deposit - deposit) >= 0.01;

  const summary = [
    `Deposit split for ${apt.fullAddress}`,
    `Deposit ${money(result.deposit)} · returned ${money(Number(sp.received) || 0)} · deducted ${money(result.totalCharges)}`,
    ...sp.charges.filter((c) => Number(c.amount)).map((c) => `  ${c.label || 'Charge'}: ${money(c.amount)} (${c.who === 'shared' ? 'shared' : people.find((p) => p.id === c.who)?.name})`),
    result.unexplained > 0.004 ? `  Not itemized, shared: ${money(result.unexplained)}` : '',
    '',
    ...result.rows.map((r) => `${r.name}: paid ${money(r.paid)}, gets back ${money(r.gets)}`),
    payments.length ? '' : null,
    ...payments.map((p) => `${p.from} sends ${p.to} ${money(p.amount)}`),
  ]
    .filter((l) => l != null)
    .join('\n');

  const share = async () => {
    if (navigator.share) {
      try {
        return await navigator.share({ title: 'Deposit split', text: summary });
      } catch (e) {
        if (e?.name === 'AbortError') return;
      }
    }
    await navigator.clipboard?.writeText(summary);
    setCopied(true);
  };

  return (
    <Screen
      title="Split with roommates"
      subtitle={apt.fullAddress}
      back={`renter/${apt.id}`}
      footer={
        <>
          <Btn variant="secondary" className="flex-1" icon={Copy} onClick={() => navigator.clipboard?.writeText(summary).then(() => setCopied(true))}>
            {copied ? 'Copied' : 'Copy'}
          </Btn>
          <Btn className="flex-1" icon={Share} onClick={share}>
            Share split
          </Btn>
        </>
      }
    >
      <Group title="Who paid the deposit">
        <div className="space-y-2 p-3">
          {sp.people.map((p, i) => (
            <div key={p.id} className="flex items-center gap-2">
              <input
                className={`${inputCls} flex-1`}
                value={p.name}
                placeholder={`Roommate ${i + 1}`}
                aria-label={`Name of roommate ${i + 1}`}
                onChange={(e) => set((s) => (s.people[i].name = e.target.value))}
              />
              <input
                className={`${inputCls} tabular w-28 text-right`}
                type="number"
                inputMode="decimal"
                value={p.paid}
                aria-label={`What ${p.name || `roommate ${i + 1}`} paid`}
                onChange={(e) => set((s) => (s.people[i].paid = e.target.value))}
              />
              <IconButton
                label={`Remove ${p.name || `roommate ${i + 1}`}`}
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
              <Plus size={16} /> Add roommate
            </button>
            <button
              onClick={() => set((s) => s.people.forEach((x) => (x.paid = Math.round((deposit / s.people.length) * 100) / 100)))}
              className="min-h-11 text-sm text-zinc-400"
            >
              Split {money(deposit).replace('.00', '')} evenly
            </button>
          </div>
          {paidOff && <p className="text-xs text-amber-300">These add up to {money(result.deposit)}, but the deposit is {money(deposit)}.</p>}
        </div>
      </Group>

      <div className="mb-6">
        <Field
          label="Total the landlord returned ($)"
          hint="Include any interest the landlord paid."
          type="number"
          inputMode="decimal"
          value={sp.received}
          placeholder="0"
          onChange={(e) => set((s) => (s.received = e.target.value))}
        />
      </div>

      <Group title="Deductions">
        <div className="space-y-3 p-3">
          {sp.charges.length === 0 && <p className="px-1 text-sm text-zinc-500">Add each deduction from the landlord’s list and who caused it. Anything not listed is shared.</p>}
          {sp.charges.map((c, i) => (
            <div key={c.id} className="space-y-2 rounded-xl bg-white/[0.03] p-2.5">
              <div className="flex items-center gap-2">
                <input className={`${inputCls} flex-1`} value={c.label} placeholder="e.g. Carpet cleaning" aria-label={`Deduction ${i + 1}`} onChange={(e) => set((s) => (s.charges[i].label = e.target.value))} />
                <input
                  className={`${inputCls} tabular w-24 text-right`}
                  type="number"
                  inputMode="decimal"
                  value={c.amount}
                  placeholder="0"
                  aria-label={`Amount of deduction ${i + 1}`}
                  onChange={(e) => set((s) => (s.charges[i].amount = e.target.value))}
                />
                <IconButton label={`Remove deduction ${i + 1}`} className="h-11 w-11 text-zinc-500" onClick={() => set((s) => s.charges.splice(i, 1))}>
                  <Trash2 size={16} />
                </IconButton>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[{ id: 'shared', name: 'Shared' }, ...people].map((p) => (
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
            <Plus size={16} /> Add deduction
          </button>
          <div>
            <div className="mb-1.5 text-[13px] font-medium text-zinc-400">Split shared deductions</div>
            <Segmented
              value={sp.sharedBy}
              onChange={(v) => set((s) => (s.sharedBy = v))}
              options={[
                { value: 'paid', label: 'By what each paid' },
                { value: 'equal', label: 'Equally' },
              ]}
            />
          </div>
        </div>
      </Group>

      <Group title="Result">
        <div className="divide-y divide-white/[0.06]">
          {result.rows.map((r) => (
            <div key={r.id} className="flex items-baseline gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-medium">{r.name}</div>
                <div className="text-xs text-zinc-500">
                  Paid {money(r.paid)}
                  {r.own ? ` · own deductions −${money(r.own)}` : ''}
                  {r.sharedPart ? ` · shared ${r.sharedPart > 0 ? '−' : '+'}${money(Math.abs(r.sharedPart))}` : ''}
                </div>
              </div>
              <div className={`tabular text-lg font-semibold ${r.gets < 0 ? 'text-amber-300' : ''}`}>{r.gets < 0 ? `owes ${money(-r.gets)}` : money(r.gets)}</div>
            </div>
          ))}
          {result.unexplained > 0.004 && (
            <p className="px-4 py-3 text-xs text-zinc-500">{money(result.unexplained)} of the deductions isn’t itemized above, so it’s shared.</p>
          )}
          {result.unexplained < -0.004 && (
            <p className="px-4 py-3 text-xs text-amber-300">The deductions listed add up to more than was kept. Check the amounts.</p>
          )}
        </div>
      </Group>

      <Group title="Settle up">
        <div className="space-y-3 p-3">
          <div>
            <div className="mb-1.5 px-1 text-[13px] font-medium text-zinc-400">Who got the refund?</div>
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
                    {p.from} sends {p.to}
                  </span>
                  <span className="tabular font-medium">{money(p.amount)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-1 text-sm text-zinc-500">Nothing to send.</p>
          )}
        </div>
      </Group>
    </Screen>
  );
}
