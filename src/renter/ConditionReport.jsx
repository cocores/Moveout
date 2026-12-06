import { useMemo } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import { renterStats } from '../lib/store';
import { useApt } from './hooks';
import { Btn } from '../components/ui';
import { Fingerprint, Page, ReportPhoto, ReportScreen, SignatureLine, useFingerprint } from '../components/Report';
import { EXIT_SHOTS, fmtDate, fmtStamp, money } from '../lib/templates';

function Info({ rows }) {
  return (
    <table className="w-full text-sm">
      <tbody>
        {rows.map(([k, v]) => (
          <tr key={k} className="border-b border-slate-200">
            <td className="w-44 py-1.5 pr-3 font-semibold text-slate-500">{k}</td>
            <td className="py-1.5 font-medium">{v || '—'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function ConditionReport({ apt, kind }) {
  const upd = useApt(apt.id);
  const st = renterStats(apt);
  const isIn = kind === 'movein';
  const generatedAt = useMemo(() => Date.now(), []);
  const exitShots = EXIT_SHOTS.map((s) => ({ ...s, photos: apt.moveOut.shots?.[s.key] || [] })).filter((s) => s.photos.length);
  const fp = useFingerprint({
    kind,
    address: apt.fullAddress,
    items: apt.rooms.flatMap((r) => r.items.map((i) => [r.name, i.name, i.status, i.tags, i.note, i.photos.map((p) => p.hash)])),
    exit: isIn ? null : exitShots.map((s) => [s.key, s.photos.map((p) => p.hash)]),
  });
  const title = `${isIn ? 'Move-In' : 'Move-Out'} Condition Report — ${apt.fullAddress}`;
  const sentAt = isIn ? apt.moveIn.sentAt : apt.moveOut.sentAt;
  const photoCount = st.issues.reduce((n, i) => n + i.photos.length, 0);

  const emailBody = isIn
    ? `Hello${apt.landlordName ? ' ' + apt.landlordName : ''},

Attached is my time-stamped Move-In Condition Report for ${apt.fullAddress} (lease start ${fmtDate(apt.leaseStart)}).

I documented ${st.issues.length} pre-existing issue(s) with ${photoCount} time-stamped photo(s), including:
${st.issues.map((i) => `• ${i.name}${i.tags.length ? ' (' + i.tags.join(', ') + ')' : ''}`).join('\n')}

Please keep this report with my file. These conditions existed before my tenancy and should not be deducted from my ${money(apt.deposit)} security deposit. Please reply if you have any questions.

Report fingerprint: ${fp.slice(0, 16)}

Thank you,
${apt.tenantName || ''}`
    : `Hello${apt.landlordName ? ' ' + apt.landlordName : ''},

I moved out of ${apt.fullAddress} on ${fmtDate(apt.moveOut.date)}. Attached is my time-stamped Move-Out Exit Report with ${exitShots.reduce((n, s) => n + s.photos.length, 0)} photo(s) showing the unit left clean and intact, plus the pre-existing conditions documented at move-in.

Please return my ${money(apt.deposit)} security deposit${apt.moveOut.forwardingAddress ? ' to: ' + apt.moveOut.forwardingAddress : ''} within the time required by state law, with an itemized statement of any deductions.

Report fingerprint: ${fp.slice(0, 16)}

Thank you,
${apt.tenantName || ''}`;

  return (
    <ReportScreen
      title={title}
      back={`renter/${apt.id}`}
      reportId="renter-report"
      email={apt.landlordEmail}
      emailSubject={`${isIn ? 'Move-In' : 'Move-Out'} Condition Report — ${apt.fullAddress}`}
      emailBody={emailBody}
      extraActions={
        sentAt ? (
          <p className="flex items-center gap-2 font-semibold text-emerald-400">
            <CheckCircle2 size={18} /> Marked as sent {fmtStamp(sentAt)}
          </p>
        ) : (
          <Btn
            variant="good"
            icon={Send}
            className="w-full"
            onClick={() => upd((a) => (isIn ? (a.moveIn.sentAt = Date.now()) : (a.moveOut.sentAt = Date.now())))}
          >
            I sent it to my landlord — log the date
          </Btn>
        )
      }
    >
      <Page>
        <div className="flex items-start justify-between gap-4 border-b-4 border-slate-900 pb-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-slate-500">Deposit Shield · Renter Protection Packet</div>
            <h1 className="text-2xl font-black leading-tight">Time-Stamped Property Condition Report</h1>
            <div className="text-lg font-bold text-slate-700">{isIn ? 'MOVE-IN' : 'MOVE-OUT / EXIT'}</div>
          </div>
          <div className="text-right text-xs text-slate-500">
            Generated
            <br />
            <b className="text-slate-800">{fmtStamp(generatedAt)}</b>
          </div>
        </div>

        <div className="mt-4">
          <Info
            rows={[
              ['Property', apt.fullAddress],
              ['Tenant', apt.tenantName],
              ['Landlord / Manager', [apt.landlordName, apt.landlordEmail].filter(Boolean).join(' · ')],
              ['Lease start', fmtDate(apt.leaseStart)],
              ['Security deposit', money(apt.deposit)],
              ...(isIn
                ? [['Walkthrough completed', apt.moveIn.completedAt ? `${fmtStamp(apt.moveIn.completedAt)}${apt.moveIn.durationSec ? ` (${apt.moveIn.durationSec}s)` : ''}` : 'In progress']]
                : [
                    ['Move-out date', fmtDate(apt.moveOut.date)],
                    ['Forwarding address', apt.moveOut.forwardingAddress],
                    ['Move-in report sent', apt.moveIn.sentAt ? fmtStamp(apt.moveIn.sentAt) : 'Not logged'],
                  ]),
            ]}
          />
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div className="rounded border border-slate-300 p-2">
            <div className="text-2xl font-black">{st.done}</div>
            <div className="text-[11px] text-slate-500">items inspected</div>
          </div>
          <div className="rounded border border-orange-400 bg-orange-50 p-2">
            <div className="text-2xl font-black text-orange-700">{st.issues.length}</div>
            <div className="text-[11px] text-slate-500">pre-existing issues</div>
          </div>
          <div className="rounded border border-slate-300 p-2">
            <div className="text-2xl font-black">{isIn ? photoCount : exitShots.reduce((n, s) => n + s.photos.length, 0)}</div>
            <div className="text-[11px] text-slate-500">{isIn ? 'issue photos' : 'clean-exit photos'}</div>
          </div>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-slate-700">
          {isIn
            ? 'The tenant documented the condition of the premises at the start of the tenancy. Each issue listed below existed before the tenant took possession and is supported by photographs whose date, time and address are permanently stamped into the image. The tenant requests that this report be kept in the tenancy file and that none of these conditions be charged against the security deposit. If the landlord disagrees with any entry, the tenant asks to be notified in writing promptly.'
            : 'The tenant documented the condition of the premises on move-out day. Photographs below show the unit left clean and intact. Items listed as pre-existing were documented and photographed at move-in and are not the result of this tenancy. The tenant requests return of the security deposit, with an itemized statement of any deductions, within the period required by applicable state law.'}
        </p>

        {!isIn && exitShots.length > 0 && (
          <>
            <h2 className="mt-6 border-b-2 border-slate-900 pb-1 text-lg font-black">“Left Clean & Intact” proof</h2>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {exitShots.flatMap((s) => s.photos.map((p) => <ReportPhoto key={p.id} id={p.id} label={s.label} />))}
            </div>
          </>
        )}

        <h2 className="mt-6 border-b-2 border-slate-900 pb-1 text-lg font-black">
          Pre-existing issues {isIn ? '' : `(documented at move-in${apt.moveIn.completedAt ? ', ' + fmtDate(new Date(apt.moveIn.completedAt).toISOString()) : ''})`}
        </h2>
        {st.issues.length === 0 && <p className="mt-2 text-sm text-slate-500">None recorded.</p>}
        <div className="mt-2 space-y-4">
          {apt.rooms.map((r) =>
            r.items
              .filter((i) => i.status === 'issue')
              .map((i) => (
                <div key={i.id} className="avoid-break rounded border border-slate-300 p-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="font-bold">
                      {r.name} — {i.name}
                    </div>
                    <div className="text-xs font-semibold text-orange-700">{i.tags.join(' · ')}</div>
                  </div>
                  {i.note && <p className="mt-1 text-sm text-slate-700">“{i.note}”</p>}
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {i.photos.map((p) => (
                      <ReportPhoto key={p.id} id={p.id} />
                    ))}
                  </div>
                </div>
              ))
          )}
        </div>
      </Page>

      <Page>
        <h2 className="border-b-2 border-slate-900 pb-1 text-lg font-black">Room-by-room checklist (move-in)</h2>
        <div className="mt-2 grid gap-4 sm:grid-cols-2">
          {apt.rooms.map((r) => (
            <table key={r.id} className="avoid-break w-full text-xs">
              <thead>
                <tr>
                  <th colSpan={2} className="bg-slate-900 px-2 py-1 text-left text-white">
                    {r.name}
                  </th>
                </tr>
              </thead>
              <tbody>
                {r.items.map((i) => (
                  <tr key={i.id} className="border-b border-slate-200">
                    <td className="px-2 py-1">{i.name}</td>
                    <td
                      className={`w-28 px-2 py-1 text-right font-bold ${
                        i.status === 'issue' ? 'text-orange-700' : i.status === 'good' ? 'text-emerald-700' : 'text-slate-400'
                      }`}
                    >
                      {i.status === 'issue' ? 'Pre-existing' : i.status === 'good' ? 'Good' : 'Not inspected'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ))}
        </div>

        <div className="mt-8 grid gap-8 sm:grid-cols-2">
          <SignatureLine label="Tenant" name={apt.tenantName} />
          <SignatureLine label="Landlord / Agent acknowledgment" name={apt.landlordName} />
        </div>

        <Fingerprint value={fp} generatedAt={generatedAt} />
      </Page>
    </ReportScreen>
  );
}
