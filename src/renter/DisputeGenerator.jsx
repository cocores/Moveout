import { useMemo } from 'react';
import { ChevronRight, Gavel } from 'lucide-react';
import { go } from '../lib/store';
import { useApt } from './hooks';
import { Card, Empty, Field, Photo, Screen } from '../components/ui';
import { Fingerprint, Page, ReportPhoto, ReportScreen, SignatureLine, useFingerprint } from '../components/Report';
import { EXIT_SHOTS, fmtDate, fmtStamp, money, todayISO, uid } from '../lib/templates';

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
    <Screen title="Dispute a Deduction" back={`renter/${apt.id}`}>
      <div className="mb-4 flex items-start gap-3 rounded-2xl border border-red-800 bg-red-950/30 p-4">
        <Gavel className="shrink-0 text-red-400" />
        <p className="text-sm text-slate-200">
          Select the item your landlord charged you for. You’ll get a 1-page rebuttal with your original time-stamped move-in photo proving it was
          already there.
        </p>
      </div>
      {issues.length === 0 && (
        <Empty title="No pre-existing issues documented">Only items flagged as “Pre-Existing Issue” during move-in can be disputed with photo proof.</Empty>
      )}
      <div className="space-y-2">
        {issues.map((i) => {
          const d = apt.disputes.find((x) => x.itemId === i.id);
          return (
            <button key={i.id} onClick={() => go(`renter/${apt.id}/dispute/${i.id}`)} className="block w-full text-left">
              <Card className="flex items-center gap-3 p-3 active:bg-slate-800">
                {i.photos[0] ? <Photo id={i.photos[0].id} className="h-16 w-16 shrink-0" /> : <div className="h-16 w-16 rounded-xl bg-slate-800" />}
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold uppercase text-slate-500">{i.room}</div>
                  <div className="font-bold leading-snug">{i.name}</div>
                  <div className="text-xs text-slate-400">Documented {fmtStamp(i.photos[0]?.ts || i.markedAt)}</div>
                  {d && <div className="text-xs font-bold text-red-300">Rebuttal drafted · {money(d.amount)}</div>}
                </div>
                <ChevronRight className="text-slate-500" />
              </Card>
            </button>
          );
        })}
      </div>
    </Screen>
  );
}

export default function DisputeGenerator({ apt, itemId }) {
  const upd = useApt(apt.id);
  const room = itemId && apt.rooms.find((r) => r.items.some((i) => i.id === itemId));
  const item = room?.items.find((i) => i.id === itemId);
  const dispute = apt.disputes.find((d) => d.itemId === itemId) || { amount: '', claim: '', noticeDate: '' };
  const generatedAt = useMemo(() => Date.now(), []);
  const fp = useFingerprint({ itemId, amount: dispute.amount, claim: dispute.claim, photos: item?.photos.map((p) => p.hash) });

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

  return (
    <ReportScreen
      title={`Deduction Rebuttal — ${item.name}`}
      back={`renter/${apt.id}/dispute`}
      reportId="rebuttal"
      email={apt.landlordEmail}
      emailSubject={`Dispute of deposit deduction: ${item.name} — ${apt.fullAddress}`}
      emailBody={`Hello${apt.landlordName ? ' ' + apt.landlordName : ''},

I dispute the ${amount ? money(amount) + ' ' : ''}deduction from my security deposit for "${dispute.claim || item.name}".

This condition was documented as pre-existing at move-in on ${fmtStamp(firstTs)} with time-stamped photos (attached). ${apt.moveIn.sentAt ? `My move-in report was sent to you on ${fmtStamp(apt.moveIn.sentAt)}. ` : ''}

Please refund ${amount ? money(amount) : 'this amount'} within 14 days.

Thank you,
${apt.tenantName || ''}`}
      extraActions={
        <Card className="space-y-3">
          <div className="font-bold text-slate-100">What did your landlord charge?</div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Amount deducted ($)" type="number" inputMode="decimal" value={dispute.amount} onChange={set('amount')} placeholder="150" />
            <Field label="Date of their notice" type="date" value={dispute.noticeDate} onChange={set('noticeDate')} />
          </div>
          <Field label="Their description of the charge" value={dispute.claim} onChange={set('claim')} placeholder={`e.g. “${item.name} repair”`} />
        </Card>
      }
    >
      <Page>
        <div className="border-b-4 border-slate-900 pb-2">
          <div className="text-xs font-bold uppercase tracking-widest text-slate-500">Deposit Shield · Rebuttal of Security Deposit Deduction</div>
          <h1 className="text-2xl font-black leading-tight">Disputed Deduction: Pre-Existing Condition</h1>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
          <div>
            <b>Date:</b> {fmtDate(todayISO())}
          </div>
          <div>
            <b>Property:</b> {apt.fullAddress}
          </div>
          <div>
            <b>To:</b> {[apt.landlordName, apt.landlordEmail].filter(Boolean).join(' · ') || '________________'}
          </div>
          <div>
            <b>From:</b> {apt.tenantName || '________________'}
          </div>
          <div>
            <b>Lease start:</b> {fmtDate(apt.leaseStart)}
          </div>
          <div>
            <b>Deposit:</b> {money(apt.deposit)}
          </div>
        </div>

        <div className="mt-4 rounded border-2 border-red-600 bg-red-50 p-3">
          <div className="text-sm font-bold uppercase tracking-wide text-red-700">Disputed charge</div>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="text-lg font-black">{dispute.claim || `${room.name} — ${item.name}`}</div>
            <div className="text-2xl font-black text-red-700">{amount ? money(amount) : '$______'}</div>
          </div>
          {dispute.noticeDate && <div className="text-xs text-slate-600">Per deduction notice dated {fmtDate(dispute.noticeDate)}</div>}
        </div>

        <p className="mt-4 text-sm leading-relaxed">
          I dispute this deduction. The condition — <b>{room.name}: {item.name}</b>
          {item.tags.length ? ` (${item.tags.join(', ')})` : ''} — existed <b>before my tenancy began</b>. I documented it during my move-in walkthrough on{' '}
          <b>{fmtStamp(firstTs)}</b>
          {apt.moveIn.sentAt ? (
            <>
              {' '}
              and delivered the move-in condition report to you on <b>{fmtStamp(apt.moveIn.sentAt)}</b>
            </>
          ) : null}
          . The photograph{item.photos.length > 1 ? 's' : ''} below carr{item.photos.length > 1 ? 'y' : 'ies'} the date, exact time and unit address permanently
          stamped into the image, with a SHA-256 fingerprint that changes if the image is altered.
        </p>
        {item.note && <p className="mt-2 text-sm italic text-slate-700">Move-in note: “{item.note}”</p>}

        <h2 className="mt-4 text-sm font-black uppercase tracking-wide">Exhibit A — Move-in photo proof</h2>
        <div className={`mt-2 grid gap-3 ${item.photos.length > 1 ? 'grid-cols-2' : 'grid-cols-1 sm:w-3/4'}`}>
          {item.photos.slice(0, 2).map((p) => (
            <ReportPhoto key={p.id} id={p.id} label={`MOVE-IN · ${fmtStamp(p.ts)}`} />
          ))}
        </div>

        {exitPhotos.length > 0 && (
          <>
            <h2 className="mt-4 text-sm font-black uppercase tracking-wide">Exhibit B — Move-out condition of the same room</h2>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {exitPhotos.slice(0, 3).map((p) => (
                <ReportPhoto key={p.id} id={p.id} label={p.label} />
              ))}
            </div>
          </>
        )}

        <p className="mt-4 text-sm leading-relaxed">
          A landlord may only deduct for damage caused during the tenancy beyond normal wear and tear. Because this condition was pre-existing, I request that{' '}
          <b>{amount ? money(amount) : 'the full amount deducted'}</b> be refunded to me within <b>14 days</b> of this letter. If it is not, I am prepared to
          present this evidence in small claims court under my state’s security deposit law.
        </p>

        <div className="mt-6 grid grid-cols-2 gap-8">
          <SignatureLine label="Tenant" name={apt.tenantName} />
          <div className="text-xs text-slate-600">
            Forwarding address:
            <div className="mt-1 font-semibold text-slate-900">{apt.moveOut.forwardingAddress || '________________________'}</div>
          </div>
        </div>
        <Fingerprint value={fp} generatedAt={generatedAt} />
      </Page>
    </ReportScreen>
  );
}
