import { useMemo } from 'react';
import { Check } from 'lucide-react';
import { renterStats } from '../lib/store';
import { useApt } from './hooks';
import { Btn } from '../components/ui';
import { BeforeAfter, DocHeader, DocSection, Fingerprint, KV, Page, ReportPhoto, ReportScreen, SignatureLine, useFingerprint } from '../components/Report';
import { EXIT_SHOTS, fmtDate, fmtStamp, money } from '../lib/templates';
import { lawFor, stateDeadline } from '../lib/stateLaws';
import { stateFromAddress } from '../lib/address';
import { IssueLogSection } from '../components/IssueLog';
import { ShareVideosBanner, VideoReportSection } from '../components/Videos';
import { t } from '../lib/i18n';

export default function ConditionReport({ apt, kind }) {
  const upd = useApt(apt.id);
  const st = renterStats(apt);
  const isIn = kind === 'movein';
  const generatedAt = useMemo(() => Date.now(), []);
  const exitShots = EXIT_SHOTS.map((s) => ({
    ...s,
    photos: apt.moveOut.shots?.[s.key] || [],
  })).filter((s) => s.photos.length);
  const fp = useFingerprint({
    kind,
    address: apt.fullAddress,
    items: apt.rooms.flatMap((r) =>
      r.items.map((i) => [r.name, i.name, i.status, i.tags, i.note, i.photos.map((p) => p.hash), isIn ? null : (i.moveOutPhotos || []).map((p) => p.hash)]),
    ),
    exit: isIn ? null : exitShots.map((s) => [s.key, s.photos.map((p) => p.hash)]),
    videos: (apt.videos || []).filter((v) => v.phase === kind).map((v) => v.hash),
    issues: isIn ? null : (apt.issues || []).map((i) => [i.title, i.reportedOn, i.fixedOn, i.photos.map((p) => p.hash)]),
  });
  const title = `${isIn ? 'Move-In' : 'Move-Out'} Condition Report — ${apt.fullAddress}`;
  const law = lawFor(apt.state || stateFromAddress(apt.address));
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

Please return my ${money(apt.deposit)} security deposit${apt.moveOut.forwardingAddress ? ' to: ' + apt.moveOut.forwardingAddress : ''} ${law && apt.moveOut.date ? `by ${fmtDate(stateDeadline(apt.moveOut.date, law))}, as ${law.statute} requires (${law.days} ${law.business ? 'business ' : ''}days after move-out),` : 'within the time required by state law,'} with an itemized statement of any deductions.

Report fingerprint: ${fp.slice(0, 16)}

Thank you,
${apt.tenantName || ''}`;

  return (
    <ReportScreen
      title={title}
      help="moveInReport"
      back={`renter/${apt.id}`}
      reportId="renter-report"
      email={apt.landlordEmail}
      emailSubject={`${isIn ? 'Move-In' : 'Move-Out'} Condition Report — ${apt.fullAddress}`}
      emailBody={emailBody}
      heading={isIn ? t('Move-in report') : t('Move-out report')}
      subtitle={apt.fullAddress}
      extraActions={
        <div className="space-y-4">
          <ShareVideosBanner videos={apt.videos} phases={[kind]} title={title} />
          {sentAt ? (
            <p className="flex items-center gap-2 text-sm text-emerald-300">
              <Check size={16} /> {t('Sent to landlord {when}', { when: fmtStamp(sentAt) })}
            </p>
          ) : (
            <div className="flex items-center gap-3 rounded-2xl bg-zinc-900/70 p-3 pl-4 ring-1 ring-inset ring-white/[0.06]">
              <p className="flex-1 text-sm leading-snug text-zinc-400">{t('Emailed it? Log the date to strengthen your paper trail.')}</p>
              <Btn variant="secondary" onClick={() => upd((a) => (isIn ? (a.moveIn.sentAt = Date.now()) : (a.moveOut.sentAt = Date.now())))}>
                {t('Mark sent')}
              </Btn>
            </div>
          )}
        </div>
      }
    >
      <Page>
        <DocHeader
          eyebrow="Move Proof · Renter condition report"
          title={isIn ? 'Move-in condition report' : 'Move-out condition report'}
          kicker={apt.fullAddress}
          meta={
            <>
              Generated
              <br />
              <span className="font-medium text-zinc-800">{fmtStamp(generatedAt)}</span>
            </>
          }
        />

        <div className="mt-6">
          <KV
            rows={[
              ['Tenant', apt.tenantName],
              ['Landlord', apt.landlordName || apt.landlordEmail],
              ['Lease start', fmtDate(apt.leaseStart)],
              ['Security deposit', money(apt.deposit)],
              ...(isIn
                ? [
                    ['Walkthrough', apt.moveIn.completedAt ? fmtStamp(apt.moveIn.completedAt) : 'In progress'],
                    ['Duration', apt.moveIn.durationSec ? `${apt.moveIn.durationSec} seconds` : '—'],
                  ]
                : [
                    ['Move-out date', fmtDate(apt.moveOut.date)],
                    ['Move-in report sent', apt.moveIn.sentAt ? fmtStamp(apt.moveIn.sentAt) : 'Not logged'],
                    ['Forwarding address', apt.moveOut.forwardingAddress],
                  ]),
            ]}
          />
        </div>

        <div className="mt-6 grid grid-cols-3 border-y border-zinc-200">
          {[
            [st.done, 'Items inspected'],
            [st.issues.length, 'Pre-existing issues'],
            [isIn ? photoCount : exitShots.reduce((n, s) => n + s.photos.length, 0), isIn ? 'Issue photos' : 'Clean-exit photos'],
          ].map(([v, l], i) => (
            <div key={l} className={`py-4 ${i ? 'border-l border-zinc-200 pl-5' : ''}`}>
              <div className="tabular text-2xl font-semibold tracking-tight text-zinc-950">{v}</div>
              <div className="text-[11px] text-zinc-500">{l}</div>
            </div>
          ))}
        </div>

        <p className="mt-6 max-w-[62ch] text-zinc-700">
          {isIn
            ? 'This report records the condition of the unit at the start of the tenancy. Each issue below existed before the tenant moved in and is supported by photographs with the date, time and address written into the image. The tenant asks that this report be kept on file and that none of these conditions be charged against the security deposit. If the landlord disagrees with any entry, please reply in writing.'
            : 'This report records the condition of the unit on move-out day. The photographs show the unit left clean and intact. Items listed as pre-existing were documented at move-in and were not caused by this tenancy. The tenant asks for the security deposit to be returned, with an itemized statement of any deductions, within the period required by state law.'}
        </p>

        {!isIn && exitShots.length > 0 && (
          <DocSection title="Left clean and intact">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {exitShots.flatMap((s) => s.photos.map((p) => <ReportPhoto key={p.id} id={p.id} label={s.label} />))}
            </div>
          </DocSection>
        )}

        <DocSection title={isIn ? 'Pre-existing issues' : `Pre-existing issues, documented at move-in`}>
          {st.issues.length === 0 && <p className="text-zinc-500">None recorded.</p>}
          <div className="space-y-6">
            {apt.rooms.map((r) =>
              r.items
                .filter((i) => i.status === 'issue')
                .map((i) => (
                  <div key={i.id} className="avoid-break border-t border-zinc-200 pt-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                      <div className="font-medium text-zinc-950">
                        <span className="text-zinc-400">{r.name} · </span>
                        {i.name}
                      </div>
                      <div className="text-[11px] text-zinc-500">{i.tags.join(' · ')}</div>
                    </div>
                    {i.note && <p className="mt-1 text-zinc-600">{i.note}</p>}
                    {!isIn && i.moveOutPhotos?.length ? (
                      <div className="mt-3">
                        <BeforeAfter before={i.photos[0]} after={i.moveOutPhotos.at(-1)} />
                      </div>
                    ) : (
                      <div className="mt-3 grid grid-cols-3 gap-3">
                        {i.photos.map((p) => (
                          <ReportPhoto key={p.id} id={p.id} />
                        ))}
                      </div>
                    )}
                  </div>
                )),
            )}
          </div>
        </DocSection>
        <VideoReportSection videos={apt.videos} phases={[kind]} />
        {!isIn && <IssueLogSection issues={apt.issues} role="renter" />}
      </Page>

      <Page>
        <DocSection title="Room-by-room checklist" className="mt-0">
          <div className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
            {apt.rooms.map((r) => (
              <table key={r.id} className="avoid-break w-full text-[12px]">
                <thead>
                  <tr className="border-b border-zinc-900">
                    <th colSpan={2} className="pb-1.5 text-left font-semibold text-zinc-950">
                      {r.name}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {r.items.map((i) => (
                    <tr key={i.id} className="border-b border-zinc-100">
                      <td className="py-1.5 pr-3 text-zinc-700">{i.name}</td>
                      <td className="w-24 py-1.5 text-right">
                        <span
                          className={`inline-flex items-center gap-1.5 ${i.status === 'issue' ? 'text-amber-700' : i.status === 'good' ? 'text-zinc-700' : 'text-zinc-400'}`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${i.status === 'issue' ? 'bg-amber-500' : i.status === 'good' ? 'bg-emerald-500' : 'bg-zinc-300'}`}
                          />
                          {i.status === 'issue' ? 'Pre-existing' : i.status === 'good' ? 'Good' : 'Not checked'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ))}
          </div>
        </DocSection>

        <div className="mt-14 grid gap-10 sm:grid-cols-2">
          <SignatureLine label="Tenant" name={apt.tenantName} />
          <SignatureLine label="Landlord acknowledgment" name={apt.landlordName} />
        </div>

        <Fingerprint value={fp} generatedAt={generatedAt} />
      </Page>
    </ReportScreen>
  );
}
