import { useMemo } from 'react';
import { ChevronRight } from 'lucide-react';
import { go } from '../lib/store';
import { useApt } from './hooks';
import { Badge, Empty, Field, Group, Photo, Row, Screen } from '../components/ui';
import { BeforeAfter, DocHeader, DocSection, Fingerprint, Page, ReportPhoto, ReportScreen, SignatureLine, useFingerprint } from '../components/Report';
import { EXIT_SHOTS, fmtDate, fmtStamp, money, todayISO, uid } from '../lib/templates';
import { LAW_DISCLAIMER, lawFor, stateDeadline } from '../lib/stateLaws';
import { stateFromAddress } from '../lib/address';
import { t } from '../lib/i18n';

// Which move-out proof shots are relevant to each renter room
const EXIT_FOR_ROOM = {
  door: ['door', 'keys'],
  living: ['living'],
  kitchen: ['kitchen', 'oven', 'fridge'],
  bedroom: ['bedroom', 'closets'],
  bathroom: ['bathroom'],
  windows: ['windows'],
};

function Picker({ apt }) {
  const issues = apt.rooms.flatMap((r) => r.items.filter((i) => i.status === 'issue').map((i) => ({ ...i, room: r.name })));
  return (
    <Screen title={t('Dispute a deduction')} back={`renter/${apt.id}`}>
      <h2 className="text-2xl font-semibold tracking-tight">{t('What were you charged for?')}</h2>
      <p className="mb-6 mt-2 text-sm leading-relaxed text-zinc-400">
        {t('Pick the item. You’ll get a one-page rebuttal built around your original time-stamped move-in photo.')}
      </p>
      {issues.length === 0 ? (
        <Empty title={t('No pre-existing issues on file')}>{t('Only items flagged as pre-existing during move-in can be disputed with photo proof.')}</Empty>
      ) : (
        <Group>
          {issues.map((i) => {
            const d = apt.disputes.find((x) => x.itemId === i.id);
            return (
              <Row key={i.id} onClick={() => go(`renter/${apt.id}/dispute/${i.id}`)}>
                {i.photos[0] ? <Photo id={i.photos[0].id} className="h-14 w-14 shrink-0" /> : <div className="h-14 w-14 shrink-0 rounded-xl bg-white/[0.04]" />}
                <div className="min-w-0 flex-1">
                  <div className="text-xs text-zinc-500">{t(i.room)}</div>
                  <div className="text-sm font-medium leading-snug">{t(i.name)}</div>
                  <div className="mt-0.5 font-mono text-[11px] text-zinc-500">{fmtStamp(i.photos[0]?.ts || i.markedAt)}</div>
                </div>
                {d && <Badge tone="danger">{d.amount ? money(d.amount) : t('Draft')}</Badge>}
                <ChevronRight size={18} className="shrink-0 text-zinc-600" />
              </Row>
            );
          })}
        </Group>
      )}
    </Screen>
  );
}

export default function DisputeGenerator({ apt, itemId }) {
  const upd = useApt(apt.id);
  const room = itemId && apt.rooms.find((r) => r.items.some((i) => i.id === itemId));
  const item = room?.items.find((i) => i.id === itemId);
  const dispute = apt.disputes.find((d) => d.itemId === itemId) || { amount: '', claim: '', noticeDate: '' };
  const generatedAt = useMemo(() => Date.now(), [itemId]); // eslint-disable-line react-hooks/exhaustive-deps
  const fp = useFingerprint({ itemId, amount: dispute.amount, claim: dispute.claim, photos: item?.photos.map((p) => p.hash), after: item?.moveOutPhotos?.map((p) => p.hash) });

  if (!item) return <Picker apt={apt} />;

  const set = (k) => (e) =>
    upd((a) => {
      let d = a.disputes.find((x) => x.itemId === itemId);
      if (!d) {
        d = { id: uid('dsp'), itemId, amount: '', claim: '', noticeDate: '', createdAt: Date.now() };
        a.disputes.push(d);
      }
      d[k] = e.target.value;
    });

  const exitPhotos = (EXIT_FOR_ROOM[room.key] || []).flatMap((k) =>
    (apt.moveOut.shots?.[k] || []).map((p) => ({ ...p, label: EXIT_SHOTS.find((s) => s.key === k)?.label }))
  );
  const amount = Number(dispute.amount) || 0;
  const firstTs = item.photos[0]?.ts || item.markedAt;
  const law = lawFor(apt.state || stateFromAddress(apt.address));
  const legalDeadline = law && apt.moveOut.date ? stateDeadline(apt.moveOut.date, law) : null;
  const late = legalDeadline && dispute.noticeDate && dispute.noticeDate > legalDeadline;
  const lawSentence = law
    ? `Under ${law.statute}, a landlord must return the deposit or send an itemized statement within ${law.days} ${law.business ? 'business ' : ''}days of move-out${
        legalDeadline ? ` (here, by ${fmtDate(legalDeadline)})` : ''
      }. In ${law.name}, the penalty for wrongfully withholding a deposit is: ${law.penalty}.${
        late ? ` Your deduction notice is dated ${fmtDate(dispute.noticeDate)}, after that deadline.` : ''
      }`
    : '';

  return (
    <ReportScreen
      title={`Deduction rebuttal — ${item.name}`}
      heading={t('Rebuttal')}
      help="dispute"
      subtitle={t(item.name)}
      back={`renter/${apt.id}/dispute`}
      reportId="rebuttal"
      email={apt.landlordEmail}
      emailSubject={`Dispute of deposit deduction: ${item.name} — ${apt.fullAddress}`}
      emailBody={`Hello${apt.landlordName ? ' ' + apt.landlordName : ''},

I dispute the ${amount ? money(amount) + ' ' : ''}deduction from my security deposit for "${dispute.claim || item.name}".

This condition was documented as pre-existing at move-in on ${fmtStamp(firstTs)} with time-stamped photos (attached). ${apt.moveIn.sentAt ? `My move-in report was sent to you on ${fmtStamp(apt.moveIn.sentAt)}. ` : ''}

Please refund ${amount ? money(amount) : 'this amount'} within 14 days.${lawSentence ? ' ' + lawSentence : ''}

Thank you,
${apt.tenantName || ''}`}
      extraActions={
        <div className="space-y-4 rounded-2xl bg-zinc-900/70 p-4 ring-1 ring-inset ring-white/[0.06]">
          <div className="text-[15px] font-medium tracking-tight">{t('What did your landlord charge?')}</div>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('Amount ($)')} type="number" inputMode="decimal" value={dispute.amount} onChange={set('amount')} placeholder="150" />
            <Field label={t('Notice date')} type="date" value={dispute.noticeDate} onChange={set('noticeDate')} />
          </div>
          <Field label={t('How they described it')} value={dispute.claim} onChange={set('claim')} placeholder={t('{item} repair', { item: t(item.name) })} />
        </div>
      }
    >
      <Page>
        <DocHeader
          eyebrow="Move Proof · Security deposit dispute"
          title="Dispute of deduction for a pre-existing condition"
          meta={
            <>
              Date
              <br />
              <span className="font-medium text-zinc-800">{fmtDate(todayISO())}</span>
            </>
          }
        />

        <dl className="mt-5 grid grid-cols-2 gap-x-8 gap-y-1 text-[12px]">
          {[
            ['To', [apt.landlordName, apt.landlordEmail].filter(Boolean).join(' · ')],
            ['From', apt.tenantName],
            ['Property', apt.fullAddress],
            ['Lease start', fmtDate(apt.leaseStart)],
          ].map(([k, v]) => (
            <div key={k} className="flex gap-3">
              <dt className="w-16 shrink-0 text-zinc-500">{k}</dt>
              <dd className="font-medium text-zinc-900">{v || '________________'}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-6 flex items-end justify-between gap-6 border-y border-zinc-900 py-4">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-zinc-500">Disputed charge</div>
            <div className="mt-1 text-lg font-semibold leading-snug tracking-tight text-zinc-950">{dispute.claim || `${room.name} — ${item.name}`}</div>
            {dispute.noticeDate && <div className="text-[11px] text-zinc-500">Per deduction notice dated {fmtDate(dispute.noticeDate)}</div>}
          </div>
          <div className="tabular shrink-0 text-3xl font-semibold tracking-tight text-zinc-950">{amount ? money(amount) : '$ ______'}</div>
        </div>

        <p className="mt-6 max-w-[64ch] text-zinc-800">
          I dispute this deduction. The condition, <span className="font-medium">{room.name.toLowerCase()}: {item.name.toLowerCase()}</span>
          {item.tags.length ? ` (${item.tags.join(', ').toLowerCase()})` : ''}, existed before my tenancy began. I documented it during my move-in walkthrough on{' '}
          <span className="font-medium">{fmtStamp(firstTs)}</span>
          {apt.moveIn.sentAt ? (
            <>
              {' '}
              and sent you the move-in condition report on <span className="font-medium">{fmtStamp(apt.moveIn.sentAt)}</span>
            </>
          ) : null}
          . The date, time and unit address are written into each photograph below, and each carries a SHA-256 fingerprint that changes if the image is altered.
        </p>
        {item.note && <p className="mt-3 border-l-2 border-zinc-300 pl-3 text-zinc-600">Move-in note: {item.note}</p>}

        {item.moveOutPhotos?.length ? (
          <DocSection title="Exhibit A — The same spot at move-in and at move-out">
            <BeforeAfter before={item.photos[0]} after={item.moveOutPhotos.at(-1)} />
            <p className="mt-2 text-[11px] text-zinc-500">The condition is unchanged: it was there on the first day of the tenancy.</p>
          </DocSection>
        ) : (
          <DocSection title="Exhibit A — Move-in photo">
            <div className={`grid gap-4 ${item.photos.length > 1 ? 'grid-cols-2' : 'grid-cols-1 sm:w-2/3'}`}>
              {item.photos.slice(0, 2).map((p) => (
                <ReportPhoto key={p.id} id={p.id} />
              ))}
            </div>
          </DocSection>
        )}

        {exitPhotos.length > 0 && (
          <DocSection title="Exhibit B — Same room at move-out">
            <div className="grid grid-cols-3 gap-3">
              {exitPhotos.slice(0, 3).map((p) => (
                <ReportPhoto key={p.id} id={p.id} label={p.label} />
              ))}
            </div>
          </DocSection>
        )}

        <p className="mt-6 max-w-[64ch] text-zinc-800">
          A landlord may deduct only for damage caused during the tenancy beyond normal wear and tear. Because this condition was already there, I request that{' '}
          <span className="font-medium">{amount ? money(amount) : 'the full amount deducted'}</span> be refunded within 14 days of this letter. If it is not, I am
          prepared to present this evidence in small claims court{law ? '' : ' under my state’s security deposit law'}.
        </p>
        {law && <p className="mt-3 max-w-[64ch] text-zinc-800">{lawSentence}</p>}

        <div className="mt-12 grid grid-cols-2 gap-10">
          <SignatureLine label="Tenant" name={apt.tenantName} />
          <div className="text-[11px] text-zinc-500">
            Forwarding address
            <div className="mt-1 font-medium text-zinc-900">{apt.moveOut.forwardingAddress || '________________________'}</div>
          </div>
        </div>
        {law && <p className="mt-4 text-[10px] leading-relaxed text-zinc-400">{LAW_DISCLAIMER}</p>}
        <Fingerprint value={fp} generatedAt={generatedAt} />
      </Page>
    </ReportScreen>
  );
}
