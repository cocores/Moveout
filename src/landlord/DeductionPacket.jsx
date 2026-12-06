import { useMemo, useState } from 'react';
import { CalendarClock, PenLine } from 'lucide-react';
import { landlordStats, useStore } from '../lib/store';
import { Btn, Card, Field } from '../components/ui';
import SignaturePad from '../components/SignaturePad';
import { Fingerprint, Page, ReportPhoto, ReportScreen, SignatureLine, useFingerprint } from '../components/Report';
import { addDays, fmtDate, fmtStamp, money, todayISO } from '../lib/templates';
import { useUnit } from './hooks';

export default function DeductionPacket({ unit }) {
  const { state, update } = useStore();
  const upd = useUnit(unit.id);
  const book = state.landlord.priceBook;
  const company = state.landlord.company;
  const ls = landlordStats(unit);
  const generatedAt = useMemo(() => Date.now(), []);
  const [signing, setSigning] = useState(false);
  const moveOutDate = unit.moveOut.date || todayISO();
  const deadline = addDays(moveOutDate, unit.refundDays || 30);
  const daysLeft = Math.ceil((new Date(deadline + 'T23:59:59') - Date.now()) / 86400000);
  const deposit = Number(unit.deposit) || 0;
  const refund = ls.net >= 0;

  const fp = useFingerprint({
    unit: unit.address,
    deposit,
    items: ls.deductions.map((d) => [d.room, d.name, d.moveOut.status, d.moveOut.tags, d.moveOut.cost, d.moveIn.photos.map((p) => p.hash), d.moveOut.photos.map((p) => p.hash)]),
  });

  const label = (d) => book.find((p) => p.id === d.moveOut.priceId)?.label || 'Custom charge';
  const title = `Security Deposit Disposition — ${unit.name}`;

  const emailBody = `Hello ${unit.tenantName},

Attached is the Itemized Disposition of your Security Deposit for ${unit.address} (move-out ${fmtDate(moveOutDate)}).

Original security deposit: ${money(deposit)}
Itemized deductions: ${money(ls.total)}
${ls.deductions.map((d, i) => `  ${i + 1}. ${d.room} — ${d.name}: ${money(d.moveOut.cost)}`).join('\n')}
${refund ? 'Net refund due to you' : 'Balance owed by you'}: ${money(Math.abs(ls.net))}

Time-stamped move-in and move-out photos for each deduction are included in the attached packet.
${refund && unit.moveOut.forwardingAddress ? `Your refund will be sent to: ${unit.moveOut.forwardingAddress}` : ''}

Regards,
${company}`;

  return (
    <ReportScreen
      title={title}
      back={`landlord/${unit.id}`}
      reportId="deduction-packet"
      email={unit.tenantEmail || ''}
      emailSubject={`Itemized Disposition of Security Deposit — ${unit.address}`}
      emailBody={emailBody}
      extraActions={
        <Card className="space-y-3">
          <div
            className={`flex items-center gap-2 rounded-xl p-3 font-bold ${
              daysLeft < 0 ? 'bg-red-500/20 text-red-300' : daysLeft <= 7 ? 'bg-orange-500/20 text-orange-300' : 'bg-emerald-500/15 text-emerald-300'
            }`}
          >
            <CalendarClock size={20} />
            {daysLeft < 0 ? `Deadline passed ${-daysLeft} days ago (${fmtDate(deadline)})` : `Send by ${fmtDate(deadline)} — ${daysLeft} day${daysLeft === 1 ? '' : 's'} left`}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Move-out date" type="date" value={unit.moveOut.date || ''} onChange={(e) => upd((u) => (u.moveOut.date = e.target.value))} />
            <Field
              label="Deadline (days)"
              type="number"
              inputMode="numeric"
              value={unit.refundDays}
              onChange={(e) => upd((u) => (u.refundDays = Number(e.target.value) || 0))}
            />
          </div>
          <Field label="Tenant forwarding address" value={unit.moveOut.forwardingAddress || ''} onChange={(e) => upd((u) => (u.moveOut.forwardingAddress = e.target.value))} />
          <Field label="Your company / name (on report)" value={company} onChange={(e) => update((s) => (s.landlord.company = e.target.value))} />
          {signing ? (
            <SignaturePad
              onChange={(sig) => {
                upd((u) => (u.moveOut.landlordSignature = sig ? { image: sig, ts: Date.now() } : null));
              }}
            />
          ) : (
            <Btn variant="ghost" icon={PenLine} className="w-full" onClick={() => setSigning(true)}>
              {unit.moveOut.landlordSignature ? 'Re-sign as landlord' : 'Sign as landlord'}
            </Btn>
          )}
        </Card>
      }
    >
      <Page>
        <div className="flex items-start justify-between gap-4 border-b-4 border-slate-900 pb-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-slate-500">{company}</div>
            <h1 className="text-2xl font-black leading-tight">Itemized Disposition of Security Deposit</h1>
          </div>
          <div className="text-right text-xs text-slate-500">
            Date issued
            <br />
            <b className="text-slate-800">{fmtDate(todayISO())}</b>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          <div>
            <b>Tenant:</b> {unit.tenantName}
          </div>
          <div>
            <b>Property:</b> {unit.address}
          </div>
          <div>
            <b>Lease term:</b> {fmtDate(unit.leaseStart)} – {fmtDate(unit.leaseEnd)}
          </div>
          <div>
            <b>Move-out date:</b> {fmtDate(moveOutDate)}
          </div>
          <div>
            <b>Move-in inspection signed:</b> {unit.moveInSignoff ? `${unit.moveInSignoff.name}, ${fmtStamp(unit.moveInSignoff.ts)}` : 'Not signed'}
          </div>
          <div>
            <b>Move-out inspection:</b> {unit.moveOut.completedAt ? fmtStamp(unit.moveOut.completedAt) : 'In progress'}
          </div>
          <div className="sm:col-span-2">
            <b>Forwarding address:</b> {unit.moveOut.forwardingAddress || '—'}
          </div>
        </div>

        {/* Calculation */}
        <div className="avoid-break mt-5 overflow-hidden rounded border-2 border-slate-900">
          <div className="flex justify-between border-b border-slate-300 px-4 py-2 text-base">
            <span>Original Security Deposit</span>
            <b>{money(deposit)}</b>
          </div>
          <div className="flex justify-between border-b border-slate-300 px-4 py-2 text-base text-red-700">
            <span>Less: Itemized Deductions ({ls.deductions.length})</span>
            <b>− {money(ls.total)}</b>
          </div>
          <div className={`flex justify-between px-4 py-3 text-xl font-black ${refund ? 'bg-emerald-100 text-emerald-900' : 'bg-orange-100 text-orange-900'}`}>
            <span>{refund ? 'Net Refund Due to Tenant' : 'Balance Owed by Tenant'}</span>
            <span>{money(Math.abs(ls.net))}</span>
          </div>
        </div>

        <h2 className="mt-6 border-b-2 border-slate-900 pb-1 text-lg font-black">Itemized Deductions</h2>
        <table className="mt-2 w-full text-sm">
          <thead>
            <tr className="border-b-2 border-slate-400 text-left text-xs uppercase text-slate-500">
              <th className="py-1 pr-2">#</th>
              <th className="py-1 pr-2">Room / Item</th>
              <th className="py-1 pr-2">Finding</th>
              <th className="py-1 pr-2">Repair / Replacement</th>
              <th className="py-1 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {ls.deductions.length === 0 && (
              <tr>
                <td colSpan={5} className="py-3 text-center text-slate-500">
                  No deductions — full deposit refund due.
                </td>
              </tr>
            )}
            {ls.deductions.map((d, i) => (
              <tr key={d.id} className="avoid-break border-b border-slate-200 align-top">
                <td className="py-1.5 pr-2 font-bold">{i + 1}</td>
                <td className="py-1.5 pr-2">
                  <b>{d.room}</b> — {d.name}
                </td>
                <td className="py-1.5 pr-2">
                  <span className="font-semibold">{d.moveOut.status === 'missing' ? 'Missing' : 'Damaged'}</span>
                  {d.moveOut.tags.length ? `: ${d.moveOut.tags.join(', ')}` : ''}
                  {d.moveOut.note && <div className="text-xs italic text-slate-600">{d.moveOut.note}</div>}
                </td>
                <td className="py-1.5 pr-2">{label(d)}</td>
                <td className="py-1.5 text-right font-bold">{money(d.moveOut.cost)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-slate-900">
              <td colSpan={4} className="py-2 pr-4 text-right font-black">
                Total deductions
              </td>
              <td className="py-2 text-right font-black">{money(ls.total)}</td>
            </tr>
          </tfoot>
        </table>

        <p className="mt-4 text-xs leading-relaxed text-slate-600">
          Deductions are limited to damage beyond normal wear and tear, missing items and cleaning required to return the unit to its move-in condition, as documented
          in the signed move-in inspection. Each deduction is supported by time-stamped move-in and move-out photographs on the following page(s).{' '}
          {refund
            ? `The net refund of ${money(ls.net)} will be ${unit.moveOut.forwardingAddress ? 'mailed to the forwarding address above' : 'sent to the tenant'} on or before ${fmtDate(deadline)}.`
            : `The tenant owes a balance of ${money(-ls.net)}. Please remit payment within 30 days.`}
        </p>

        <div className="mt-8 grid gap-8 sm:grid-cols-2">
          <SignatureLine
            label="Landlord / Agent"
            name={company}
            image={unit.moveOut.landlordSignature?.image}
            date={unit.moveOut.landlordSignature ? fmtDate(new Date(unit.moveOut.landlordSignature.ts).toISOString()) : ''}
          />
          <SignatureLine label="Tenant (receipt acknowledged)" name={unit.tenantName} />
        </div>
      </Page>

      {ls.deductions.length > 0 && (
        <Page>
          <h2 className="border-b-2 border-slate-900 pb-1 text-lg font-black">Photo Evidence — Move-In vs. Move-Out</h2>
          <div className="mt-3 space-y-5">
            {ls.deductions.map((d, i) => (
              <div key={d.id} className="avoid-break rounded border border-slate-300 p-3">
                <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                  <div className="font-bold">
                    {i + 1}. {d.room} — {d.name}
                  </div>
                  <div className="font-black text-red-700">{money(d.moveOut.cost)}</div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="mb-1 text-[10px] font-black uppercase tracking-wider text-sky-700">Move-In (baseline)</div>
                    {d.moveIn.photos[0] ? (
                      <ReportPhoto id={d.moveIn.photos[0].id} />
                    ) : (
                      <div className="grid aspect-[4/3] place-items-center rounded border border-dashed border-slate-300 text-xs text-slate-400">No baseline photo</div>
                    )}
                    {d.moveIn.note && <div className="mt-1 text-[11px] text-slate-600">Noted: {d.moveIn.note}</div>}
                  </div>
                  <div>
                    <div className="mb-1 text-[10px] font-black uppercase tracking-wider text-red-700">Move-Out</div>
                    {d.moveOut.photos[0] ? (
                      <ReportPhoto id={d.moveOut.photos[0].id} />
                    ) : (
                      <div className="grid aspect-[4/3] place-items-center rounded border border-dashed border-slate-300 text-xs text-slate-400">No move-out photo</div>
                    )}
                  </div>
                </div>
                {d.moveOut.photos.length > 1 && (
                  <div className="mt-2 grid grid-cols-4 gap-2">
                    {d.moveOut.photos.slice(1).map((p) => (
                      <ReportPhoto key={p.id} id={p.id} />
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
          <Fingerprint value={fp} generatedAt={generatedAt} />
        </Page>
      )}
    </ReportScreen>
  );
}
