import { useMemo } from 'react';
import { Check } from 'lucide-react';
import { useStore } from '../lib/store';
import { Btn } from '../components/ui';
import { DocHeader, DocSection, Fingerprint, KV, Page, ReportPhoto, ReportScreen, SignatureLine, useFingerprint } from '../components/Report';
import { UNIT_TEMPLATES, fmtDate, fmtStamp, money } from '../lib/templates';
import { useUnit } from './hooks';
import { celebrate } from '../lib/celebrate';
import { ShareVideosBanner, VideoReportSection } from '../components/Videos';
import { t } from '../lib/i18n';

/** Landlord's signed move-in inspection, sent to the tenant so both sides hold the same baseline. */
export default function MoveInReport({ unit }) {
  const { state } = useStore();
  const upd = useUnit(unit.id);
  const company = state.landlord.company;
  const generatedAt = useMemo(() => Date.now(), []);
  const signoff = unit.moveInSignoff;
  const photoCount = unit.rooms.reduce((n, r) => n + r.items.reduce((m, i) => m + i.moveIn.photos.length, 0), 0);
  const noted = unit.rooms.flatMap((r) => r.items.filter((i) => i.moveIn.note && !/^(New|Good)/.test(i.moveIn.note)).map((i) => ({ ...i, room: r.name })));

  const fp = useFingerprint({
    unit: unit.address,
    tenant: unit.tenantName,
    signed: signoff?.ts,
    items: unit.rooms.flatMap((r) => r.items.map((i) => [r.name, i.name, i.moveIn.note, i.moveIn.photos.map((p) => p.hash)])),
    videos: (unit.videos || []).filter((v) => v.phase === 'movein').map((v) => v.hash),
  });

  const title = `Move-In Inspection — ${unit.name}`;
  const emailBody = `Hello ${unit.tenantName},

Attached is a copy of the move-in inspection for ${unit.address}${signoff ? `, which you signed on ${fmtStamp(signoff.ts)}` : ''}.

It records the condition of ${unit.rooms.length} rooms with ${photoCount} time-stamped photos. ${
    noted.length ? `Existing wear noted at move-in:\n${noted.map((i) => `• ${i.room}, ${i.name}: ${i.moveIn.note}`).join('\n')}\n\n` : ''
  }Please keep it for your records. We will use the same report to compare against at move-out. If anything looks wrong, reply within 7 days and we will add it.

Report fingerprint: ${fp.slice(0, 16)}

Regards,
${company}`;

  return (
    <ReportScreen
      title={title}
      heading={t('Move-in report')}
      help="moveInReport"
      subtitle={`${unit.name} · ${unit.tenantName}`}
      back={`landlord/${unit.id}`}
      reportId="landlord-movein"
      email={unit.tenantEmail || ''}
      emailSubject={`Move-in inspection — ${unit.address}`}
      emailBody={emailBody}
      extraActions={
        <div className="space-y-4">
          <ShareVideosBanner videos={unit.videos} phases={['movein']} title={title} />
          {unit.moveInReportSentAt ? (
            <p className="flex items-center gap-2 text-sm text-emerald-300">
              <Check size={16} /> {t('Sent to tenant {when}', { when: fmtStamp(unit.moveInReportSentAt) })}
            </p>
          ) : (
            <div className="flex items-center gap-3 rounded-2xl bg-zinc-900/70 p-3 pl-4 ring-1 ring-inset ring-white/[0.06]">
              <p className="flex-1 text-sm leading-snug text-zinc-400">{t('Many states require giving the tenant a copy. Log when you sent it.')}</p>
              <Btn
                variant="secondary"
                onClick={() => {
                  upd((u) => (u.moveInReportSentAt = Date.now()));
                  celebrate();
                }}
              >
                {t('Mark sent')}
              </Btn>
            </div>
          )}
        </div>
      }
    >
      <Page>
        <DocHeader
          eyebrow={company}
          title="Move-in inspection report"
          kicker={unit.address}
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
              ['Tenant', unit.tenantName],
              ['Unit type', UNIT_TEMPLATES[unit.template]?.label || `${unit.rooms.length} rooms`],
              ['Lease term', `${fmtDate(unit.leaseStart)} – ${fmtDate(unit.leaseEnd)}`],
              ['Security deposit', money(unit.deposit)],
              ['Photos', String(photoCount)],
              ['Tenant signed', signoff ? `${fmtStamp(signoff.ts)}${signoff.remote ? ' (remotely)' : ''}` : 'Not signed'],
            ]}
          />
        </div>

        {unit.rooms.map((room) => (
          <DocSection key={room.id} title={room.name}>
            <table className="w-full text-[12px]">
              <tbody>
                {room.items.map((it) => (
                  <tr key={it.id} className="avoid-break border-b border-zinc-200 align-top">
                    <td className="w-1/2 py-2 pr-3 font-medium text-zinc-900">{it.name}</td>
                    <td className="py-2 pr-3 text-zinc-700">{it.moveIn.note || '—'}</td>
                    <td className="tabular w-16 py-2 text-right text-zinc-500">
                      {it.moveIn.photos.length ? `${it.moveIn.photos.length} photo${it.moveIn.photos.length > 1 ? 's' : ''}` : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {room.items.some((i) => i.moveIn.photos.length) && (
              <div className="mt-4 grid grid-cols-3 gap-3">
                {room.items.flatMap((it) => it.moveIn.photos.map((p) => <ReportPhoto key={p.id} id={p.id} label={it.name} />))}
              </div>
            )}
          </DocSection>
        ))}

        <VideoReportSection videos={unit.videos} phases={['movein']} />

        <p className="avoid-break mt-8 max-w-[68ch] text-[12px] text-zinc-600">
          By signing, the tenant agreed that these photos and notes accurately show the unit’s condition at the start of the tenancy. At move-out the unit will
          be compared against this report, and normal wear and tear will not be charged.
        </p>

        <div className="mt-10 grid gap-10 sm:grid-cols-2">
          <SignatureLine
            label="Tenant"
            name={signoff?.name || unit.tenantName}
            image={signoff?.signature}
            date={signoff ? fmtDate(new Date(signoff.ts).toISOString()) : ''}
          />
          <SignatureLine label="Landlord or agent" name={company} />
        </div>
        <Fingerprint value={fp} generatedAt={generatedAt} />
      </Page>
    </ReportScreen>
  );
}
