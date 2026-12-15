import { useMemo, useState } from 'react';
import { Check, PenLine } from 'lucide-react';
import { landlordStats, useStore } from '../lib/store';
import { Btn, Dot, Field } from '../components/ui';
import SignaturePad from '../components/SignaturePad';
import { IssueLogSection } from '../components/IssueLog';
import { DocHeader, DocSection, Fingerprint, KV, Page, ReportPhoto, ReportScreen, SignatureLine, useFingerprint } from '../components/Report';
import { addDays, fmtDate, fmtStamp, money, todayISO } from '../lib/templates';
import { useUnit } from './hooks';
import { shareDocs } from '../lib/documents';
import InterestCard, { depositInterest } from '../components/InterestCard';
import { celebrate } from '../lib/celebrate';
import { LAW_DISCLAIMER, lawFor, stateDeadline } from '../lib/stateLaws';
import { stateFromAddress } from '../lib/address';
import AddressField from '../components/AddressField';
import { StateRuleCard } from '../components/StateRule';
import { PacketReplyCard, TenantReplySection } from './TenantReply';
import { ShareVideosBanner, VideoReportSection } from '../components/Videos';
import { t, tn } from '../lib/i18n';

export default function DeductionPacket({ unit }) {
  const { state, update } = useStore();
  const upd = useUnit(unit.id);
  const book = state.landlord.priceBook;
  const company = state.landlord.company;
  const ls = landlordStats(unit);
  const generatedAt = useMemo(() => Date.now(), []);
  const [signing, setSigning] = useState(false);
  const moveOutDate = unit.moveOut.date || todayISO();
  const stateCode = unit.state || stateFromAddress(unit.address);
  const law = lawFor(stateCode);
  const deadline = law ? stateDeadline(moveOutDate, { ...law, days: unit.refundDays || law.days }) : addDays(moveOutDate, unit.refundDays || 30);
  const daysLeft = Math.round((new Date(deadline + 'T12:00:00') - new Date(todayISO() + 'T12:00:00')) / 86400000);
  const deposit = Number(unit.deposit) || 0;
  const interest = depositInterest(unit, stateCode, unit.leaseStart, moveOutDate);
  const net = ls.net + interest.amount;
  const refund = net >= 0;

  const fp = useFingerprint({
    unit: unit.address,
    deposit,
    items: ls.deductions.map((d) => [d.room, d.name, d.moveOut.status, d.moveOut.tags, d.moveOut.cost, d.moveOut.fullCost, d.moveOut.age, d.moveOut.life, d.moveIn.photos.map((p) => p.hash), d.moveOut.photos.map((p) => p.hash), (d.moveOut.receipts || []).map((r) => r.hash)]),
    interest: interest.amount,
    videos: (unit.videos || []).filter((v) => v.phase !== 'lease').map((v) => v.hash),
    reply: unit.moveOut.tenantReply ? [unit.moveOut.tenantReply.fp, unit.moveOut.tenantReply.answers] : null,
    issues: (unit.issues || []).map((i) => [i.title, i.reportedOn, i.fixedOn, i.photos.map((p) => p.hash)]),
  });

  const pdfReceipts = ls.deductions.flatMap((d) => (d.moveOut.receipts || []).filter((r) => r.type === 'application/pdf'));
  const isDepreciated = (mo) => mo.life && mo.age != null && mo.age !== '' && Number(mo.fullCost) !== Number(mo.cost);
  const anyDepreciated = ls.deductions.some((d) => isDepreciated(d.moveOut));
  const label = (d) => book.find((p) => p.id === d.moveOut.priceId)?.label || 'Custom charge';
  const title = `Security Deposit Disposition — ${unit.name}`;

  const emailBody = `Hello ${unit.tenantName},

Attached is the Itemized Disposition of your Security Deposit for ${unit.address} (move-out ${fmtDate(moveOutDate)}).

Original security deposit: ${money(deposit)}
Itemized deductions: ${money(ls.total)}
${ls.deductions.map((d, i) => `  ${i + 1}. ${d.room} — ${d.name}: ${money(d.moveOut.cost)}`).join('\n')}
${refund ? 'Net refund due to you' : 'Balance owed by you'}: ${money(Math.abs(net))}

Time-stamped move-in and move-out photos for each deduction are included in the attached packet.
${refund && unit.moveOut.forwardingAddress ? `Your refund will be sent to: ${unit.moveOut.forwardingAddress}` : ''}

Regards,
${company}`;

  return (
    <ReportScreen
      title={title}
      heading={t('Deduction packet')}
      help="packet"
      subtitle={`${unit.name} · ${unit.tenantName}`}
      back={`landlord/${unit.id}`}
      reportId="deduction-packet"
      email={unit.tenantEmail || ''}
      emailSubject={`Itemized Disposition of Security Deposit — ${unit.address}`}
      emailBody={emailBody}
      extraActions={
        <div className="space-y-5">
          <div className="grid grid-cols-3 divide-x divide-white/[0.06] rounded-2xl bg-zinc-900/70 py-4 ring-1 ring-inset ring-white/[0.06]">
            <div className="px-4">
              <div className="tabular text-xl font-semibold tracking-tight">{money(deposit).replace('.00', '')}</div>
              <div className="text-xs text-zinc-500">{t('Deposit')}</div>
            </div>
            <div className="px-4">
              <div className="tabular text-xl font-semibold tracking-tight text-red-300">−{money(ls.total).replace('.00', '')}</div>
              <div className="text-xs text-zinc-500">{t('Deductions')}</div>
            </div>
            <div className="px-4">
              <div className={`tabular text-xl font-semibold tracking-tight ${refund ? 'text-zinc-50' : 'text-amber-300'}`}>{money(Math.abs(net)).replace('.00', '')}</div>
              <div className="text-xs text-zinc-500">{refund ? t('Refund due') : t('Tenant owes')}</div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 px-1 text-sm">
            <Dot tone={daysLeft < 0 ? 'danger' : daysLeft <= 7 ? 'issue' : 'good'} />
            <span className={daysLeft < 0 ? 'text-red-300' : 'text-zinc-300'}>
              {daysLeft < 0 ? tn(-daysLeft, 'Deadline passed {n} day ago', 'Deadline passed {n} days ago') : t('Send by {date}', { date: fmtDate(deadline) })}
            </span>
            {daysLeft >= 0 && (
              <span className="text-zinc-500">
                · {tn(daysLeft, '{n} day left', '{n} days left')}
              </span>
            )}
          </div>

          <InterestCard rec={unit} code={stateCode} start={unit.leaseStart} end={moveOutDate} onChange={(v) => upd((u) => (u.interest = v))} />

          {pdfReceipts.length > 0 && (
            <div className="flex items-center gap-3 rounded-2xl bg-zinc-900/70 p-3 pl-4 ring-1 ring-inset ring-white/[0.06]">
              <p className="flex-1 text-sm leading-snug text-zinc-400">
                {tn(pdfReceipts.length, '{n} PDF receipt can’t go inside the packet PDF. Send it with it.', '{n} PDF receipts can’t go inside the packet PDF. Send them with it.')}
              </p>
              <Btn variant="secondary" onClick={() => shareDocs(pdfReceipts, `Receipts — ${unit.address}`)}>
                {t('Share')}
              </Btn>
            </div>
          )}

          {unit.moveOut.packetSentAt ? (
            <p className="flex items-center gap-2 px-1 text-sm text-emerald-300">
              <Check size={16} /> {t('Sent to tenant {when}', { when: fmtStamp(unit.moveOut.packetSentAt) })}
              <button className="ml-auto min-h-12 px-2 text-zinc-500" onClick={() => upd((u) => (u.moveOut.packetSentAt = null))}>
                {t('Undo')}
              </button>
            </p>
          ) : (
            <div className="flex items-center gap-3 rounded-2xl bg-zinc-900/70 p-3 pl-4 ring-1 ring-inset ring-white/[0.06]">
              <p className="flex-1 text-sm leading-snug text-zinc-400">{t('Sent it? Log the date as proof you met the deadline.')}</p>
              <Btn variant="secondary" onClick={() => {
                  upd((u) => (u.moveOut.packetSentAt = Date.now()));
                  celebrate({ big: true });
                }}>
                {t('Mark sent')}
              </Btn>
            </div>
          )}

          <ShareVideosBanner videos={unit.videos} phases={['movein', 'moveout']} title={`Walkthrough videos — ${unit.address}`} />

          <PacketReplyCard unit={unit} upd={upd} company={company} interest={interest.amount} />

          {law ? (
            <StateRuleCard code={stateCode} />
          ) : (
            <p className="px-1 text-xs text-zinc-500">{t('Set the unit’s state (edit unit) to use its legal deadline and cite the statute.')}</p>
          )}

          <details className="group rounded-2xl ring-1 ring-inset ring-white/[0.06]">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 text-sm text-zinc-300">
              {t('Packet details and signature')} <span className="inline-block text-lg text-zinc-600 transition group-open:rotate-45">+</span>
            </summary>
            <div className="space-y-4 px-4 pb-4">
              <div className="grid grid-cols-2 gap-3">
                <Field label={t('Move-out date')} type="date" value={unit.moveOut.date || ''} onChange={(e) => upd((u) => (u.moveOut.date = e.target.value))} />
                <Field label={t('Deadline (days)')} type="number" inputMode="numeric" value={unit.refundDays} onChange={(e) => upd((u) => (u.refundDays = e.target.value === '' ? '' : Number(e.target.value)))} />
              </div>
              <AddressField label={t('Tenant forwarding address')} value={unit.moveOut.forwardingAddress || ''} onChange={(v) => upd((u) => (u.moveOut.forwardingAddress = v))} />
              <Field label={t('Company name on packet')} value={company} onChange={(e) => update((s) => (s.landlord.company = e.target.value))} />
              {signing ? (
                <SignaturePad onChange={(sig) => upd((u) => (u.moveOut.landlordSignature = sig ? { image: sig, ts: Date.now() } : null))} />
              ) : (
                <Btn variant="secondary" icon={PenLine} className="w-full" onClick={() => setSigning(true)}>
                  {unit.moveOut.landlordSignature ? t('Sign again') : t('Sign as landlord')}
                </Btn>
              )}
            </div>
          </details>
        </div>
      }
    >
      <Page>
        <DocHeader
          eyebrow={company}
          title="Itemized disposition of security deposit"
          kicker={unit.address}
          meta={
            <>
              Issued
              <br />
              <span className="font-medium text-zinc-800">{fmtDate(todayISO())}</span>
            </>
          }
        />

        <div className="mt-6">
          <KV
            rows={[
              ['Tenant', unit.tenantName],
              ['Lease term', `${fmtDate(unit.leaseStart)} – ${fmtDate(unit.leaseEnd)}`],
              ['Move-out date', fmtDate(moveOutDate)],
              ['Move-in inspection', unit.moveInSignoff ? `Signed ${fmtStamp(unit.moveInSignoff.ts)}` : 'Not signed'],
              ['Move-out inspection', unit.moveOut.completedAt ? fmtStamp(unit.moveOut.completedAt) : 'In progress'],
              ['Forwarding address', unit.moveOut.forwardingAddress],
              ...(law ? [['Governing law', law.statute]] : []),
            ]}
          />
        </div>

        <div className="avoid-break mt-8 text-[14px]">
          <div className="flex justify-between border-b border-zinc-200 py-2.5">
            <span className="text-zinc-600">Original security deposit</span>
            <span className="tabular font-medium">{money(deposit)}</span>
          </div>
          <div className="flex justify-between border-b border-zinc-200 py-2.5">
            <span className="text-zinc-600">Less itemized deductions ({ls.deductions.length})</span>
            <span className="tabular font-medium">−{money(ls.total)}</span>
          </div>
          {interest.amount > 0 && (
            <div className="flex justify-between border-b border-zinc-200 py-2.5">
              <span className="text-zinc-600">
                Plus interest on the deposit ({interest.rate}% a year, {fmtDate(unit.leaseStart)} – {fmtDate(moveOutDate)})
              </span>
              <span className="tabular font-medium">+{money(interest.amount)}</span>
            </div>
          )}
          <div className="flex items-baseline justify-between border-b-2 border-zinc-900 py-3">
            <span className="text-[15px] font-semibold text-zinc-950">{refund ? 'Net refund due to tenant' : 'Balance owed by tenant'}</span>
            <span className="tabular text-2xl font-semibold tracking-tight text-zinc-950">{money(Math.abs(net))}</span>
          </div>
        </div>

        <DocSection title="Itemized deductions">
          <table className="w-full text-[12px]">
            <thead>
              <tr className="border-b border-zinc-900 text-left text-zinc-500">
                <th className="w-6 pb-2 font-medium">#</th>
                <th className="pb-2 pr-3 font-medium">Item</th>
                <th className="pb-2 pr-3 font-medium">Finding</th>
                <th className="pb-2 pr-3 font-medium">Repair</th>
                <th className="pb-2 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody>
              {ls.deductions.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-4 text-center text-zinc-500">
                    No deductions. Full deposit refund due.
                  </td>
                </tr>
              )}
              {ls.deductions.map((d, i) => (
                <tr key={d.id} className="avoid-break border-b border-zinc-200 align-top">
                  <td className="tabular py-2.5 text-zinc-400">{i + 1}</td>
                  <td className="py-2.5 pr-3">
                    <div className="font-medium text-zinc-900">{d.name}</div>
                    <div className="text-zinc-500">{d.room}</div>
                  </td>
                  <td className="py-2.5 pr-3 text-zinc-700">
                    {d.moveOut.status === 'missing' ? 'Missing' : 'Damaged'}
                    {d.moveOut.tags.filter((tag) => tag !== 'Missing Item').length ? ` — ${d.moveOut.tags.filter((tag) => tag !== 'Missing Item').join(', ')}` : ''}
                    {d.moveOut.note && <div className="mt-0.5 text-zinc-500">{d.moveOut.note}</div>}
                  </td>
                  <td className="py-2.5 pr-3 text-zinc-700">
                    {label(d)}
                    {isDepreciated(d.moveOut) && (
                      <div className="mt-0.5 text-zinc-500">
                        {money(d.moveOut.fullCost)} new · {d.moveOut.age} of {d.moveOut.life} yr useful life used
                      </div>
                    )}
                    {d.moveOut.receipts?.length > 0 && <div className="mt-0.5 text-zinc-500">Receipt attached ({d.moveOut.receipts.length})</div>}
                  </td>
                  <td className="tabular py-2.5 text-right font-medium text-zinc-900">{money(d.moveOut.cost)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={4} className="pt-3 pr-4 text-right font-medium text-zinc-600">
                  Total
                </td>
                <td className="tabular pt-3 text-right font-semibold text-zinc-950">{money(ls.total)}</td>
              </tr>
            </tfoot>
          </table>
        </DocSection>

        <p className="mt-8 max-w-[68ch] text-[12px] text-zinc-600">
          Deductions are limited to damage beyond normal wear and tear, missing items, and cleaning needed to return the unit to its move-in condition as recorded in
          the signed move-in inspection.{' '}
          {anyDepreciated && 'Where an item had already been in service, its charge is prorated for the useful life remaining, so the tenant pays only for the value lost. '}
          Time-stamped move-in and move-out photographs for each deduction follow.{' '}
          {refund
            ? `The net refund of ${money(net)} will be ${unit.moveOut.forwardingAddress ? 'mailed to the forwarding address above' : 'sent to the tenant'} on or before ${fmtDate(deadline)}.`
            : `The tenant owes a balance of ${money(-net)}, payable within 30 days.`}
          {law ? ` This statement is provided under ${law.statute}, within the ${law.days}-${law.business ? 'business-' : ''}day period it allows.` : ''}
        </p>

        <VideoReportSection videos={unit.videos} phases={['movein', 'moveout']} />
        <IssueLogSection issues={unit.issues} role="landlord" />
        <TenantReplySection reply={unit.moveOut.tenantReply} deductions={ls.deductions} />

        <div className="mt-14 grid gap-10 sm:grid-cols-2">
          <SignatureLine
            label="Landlord or agent"
            name={company}
            image={unit.moveOut.landlordSignature?.image}
            date={unit.moveOut.landlordSignature ? fmtDate(new Date(unit.moveOut.landlordSignature.ts).toISOString()) : ''}
          />
          <SignatureLine label="Tenant, receipt acknowledged" name={unit.tenantName} />
        </div>
        {law && <p className="mt-4 text-[10px] leading-relaxed text-zinc-400">{LAW_DISCLAIMER}</p>}
        {ls.deductions.length === 0 && <Fingerprint value={fp} generatedAt={generatedAt} />}
      </Page>

      {ls.deductions.length > 0 && (
        <Page>
          <DocSection title="Photo evidence — move-in compared with move-out" className="mt-0">
            <div className="space-y-8">
              {ls.deductions.map((d, i) => (
                <div key={d.id} className="avoid-break">
                  <div className="mb-3 flex items-baseline justify-between gap-4 border-b border-zinc-200 pb-2">
                    <div className="font-medium text-zinc-950">
                      <span className="tabular text-zinc-400">{i + 1}. </span>
                      {d.room} · {d.name}
                    </div>
                    <div className="tabular font-medium text-zinc-950">{money(d.moveOut.cost)}</div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    {[
                      ['Move-in', d.moveIn.photos[0], d.moveIn.note && `Recorded: ${d.moveIn.note}`],
                      ['Move-out', d.moveOut.photos[0], null],
                    ].map(([lbl, ph, sub]) => (
                      <div key={lbl}>
                        <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-zinc-500">{lbl}</div>
                        {ph ? (
                          <ReportPhoto id={ph.id} />
                        ) : (
                          <div className="grid aspect-[4/3] place-items-center rounded-[3px] bg-zinc-50 text-[11px] text-zinc-400">No photo</div>
                        )}
                        {sub && <div className="mt-1 text-[10px] text-zinc-500">{sub}</div>}
                      </div>
                    ))}
                  </div>
                  {d.moveOut.photos.length > 1 && (
                    <div className="mt-3 grid grid-cols-4 gap-3">
                      {d.moveOut.photos.slice(1).map((p) => (
                        <ReportPhoto key={p.id} id={p.id} />
                      ))}
                    </div>
                  )}
                  {d.moveOut.receipts?.length > 0 && (
                    <div className="mt-3">
                      <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-zinc-500">Receipts and estimates</div>
                      <div className="grid grid-cols-2 gap-4">
                        {d.moveOut.receipts.map((r) =>
                          r.type.startsWith('image/') ? (
                            <ReportPhoto key={r.id} id={r.id} label={r.name} />
                          ) : (
                            <div key={r.id} className="rounded-[3px] border border-zinc-200 p-3 text-[11px] text-zinc-600">
                              <div className="font-medium text-zinc-900">{r.name}</div>
                              PDF, sent with this packet · fingerprint <span className="font-mono">{r.hash.slice(0, 16)}</span>
                            </div>
                          )
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </DocSection>
          <Fingerprint value={fp} generatedAt={generatedAt} />
        </Page>
      )}
    </ReportScreen>
  );
}
