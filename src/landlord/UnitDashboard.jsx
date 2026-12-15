import { Check, ChevronRight, FileText, LayoutList, Pencil, RotateCcw, Trash2, BookOpen } from 'lucide-react';
import { go, landlordStats, useStore } from '../lib/store';
import { Badge, Group, IconButton, Row, Screen, cx } from '../components/ui';
import { UNIT_TEMPLATES, emptyMoveOut, fmtDate, fmtStamp, money } from '../lib/templates';
import { landlordDeadline } from '../lib/reminders';
import { deletePhoto } from '../lib/photos';
import { stateFromAddress } from '../lib/address';
import { unitStatus, useUnit } from './hooks';
import LeaseSection from './LeaseSection';
import { VideoSection } from '../components/Videos';
import { SaveAllPhotos } from '../components/CameraRoll';
import { IssuesRow } from '../renter/ApartmentDashboard';
import { t, tn } from '../lib/i18n';

function Action({ n, title, desc, done, onClick, meta }) {
  return (
    <Row onClick={onClick} className="py-4">
      <div
        className={cx(
          'grid h-8 w-8 shrink-0 place-items-center rounded-full text-[13px] font-medium tabular ring-1 ring-inset',
          done ? 'bg-[var(--brand)] text-[var(--brand-ink)] ring-[var(--brand)]' : 'text-zinc-400 ring-white/12'
        )}
      >
        {done ? <Check size={15} strokeWidth={2.5} /> : n}
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[15px] font-medium tracking-tight">{title}</div>
        <div className="text-sm leading-snug text-zinc-500">{desc}</div>
      </div>
      {meta}
      <ChevronRight size={18} className="shrink-0 text-zinc-600" />
    </Row>
  );
}

export default function UnitDashboard({ unit }) {
  const { update } = useStore();
  const updUnit = useUnit(unit.id);
  const ls = landlordStats(unit);
  const st = unitStatus(unit);
  const deadline = landlordDeadline(unit); // business days and state rules, as in reminders and the packet

  const allPhotos = () => unit.rooms.flatMap((r) => r.items.flatMap((i) => [...i.moveIn.photos, ...i.moveOut.photos, ...(i.moveOut.receipts || [])]));

  const remove = async () => {
    if (!confirm(t('Delete {name}, its inspection photos and lease files from this device?', { name: unit.name }))) return;
    for (const p of [...allPhotos(), ...(unit.lease?.docs || []), ...(unit.issues || []).flatMap((i) => i.photos), ...(unit.videos || [])]) await deletePhoto(p.id);
    update((s) => (s.landlord.units = s.landlord.units.filter((u) => u.id !== unit.id)));
    go('landlord');
  };

  const resetMoveOut = async () => {
    if (!confirm(t('Clear the move-out inspection for this unit? Move-in baseline is kept.'))) return;
    for (const r of unit.rooms) for (const i of r.items) for (const p of [...i.moveOut.photos, ...(i.moveOut.receipts || [])]) await deletePhoto(p.id);
    updUnit((u) => {
      u.rooms.forEach((r) => {
        r.roomOk = false;
        r.items.forEach((i) => (i.moveOut = emptyMoveOut()));
      });
      Object.assign(u.moveOut, { startedAt: null, completedAt: null, durationSec: null, landlordSignature: null });
    });
  };

  return (
    <Screen
      title={unit.name}
      subtitle={unit.address}
      back="landlord"
      right={
        <IconButton label={t('Edit unit')} onClick={() => go(`landlord/${unit.id}/edit`)}>
          <Pencil size={18} />
        </IconButton>
      }
    >
      <div className="mb-8">
        <div className="flex items-center gap-2">
          <Badge tone={st.tone}>{st.label}</Badge>
          <span className="text-sm text-zinc-500">{t(UNIT_TEMPLATES[unit.template]?.label || '')}</span>
        </div>
        <h2 className="mt-3 text-2xl font-semibold tracking-tight">{unit.tenantName}</h2>
        <div className="text-sm text-zinc-500">
          {fmtDate(unit.leaseStart)} – {fmtDate(unit.leaseEnd)}
        </div>

        <div className="mt-5 grid grid-cols-3 divide-x divide-white/[0.06] rounded-2xl bg-zinc-900/70 py-4 ring-1 ring-inset ring-white/[0.06]">
          <div className="px-4">
            <div className="tabular text-xl font-semibold tracking-tight">{money(unit.deposit).replace('.00', '')}</div>
            <div className="text-xs text-zinc-500">{t('Deposit')}</div>
          </div>
          <div className="px-4">
            <div className={cx('tabular text-xl font-semibold tracking-tight', ls.total > 0 && 'text-red-300')}>{ls.total > 0 ? '−' : ''}{money(ls.total).replace('.00', '')}</div>
            <div className="text-xs text-zinc-500">{tn(ls.deductions.length, '{n} deduction', '{n} deductions')}</div>
          </div>
          <div className="px-4">
            <div className={cx('tabular text-xl font-semibold tracking-tight', ls.net < 0 && 'text-amber-300')}>{money(Math.abs(ls.net)).replace('.00', '')}</div>
            <div className="text-xs text-zinc-500">{ls.net >= 0 ? t('Refund due') : t('Tenant owes')}</div>
          </div>
        </div>
      </div>

      <Group title={t('Inspection')}>
        <Action
          n={1}
          title={t('Move-in baseline')}
          desc={unit.moveInSignoff ? tn(ls.baselinePhotos, '{n} photo · signed {when}', '{n} photos · signed {when}', { when: fmtStamp(unit.moveInSignoff.ts) }) : t('Photograph each room, then get the tenant’s signature')}
          done={!!unit.moveInSignoff}
          onClick={() => go(`landlord/${unit.id}/baseline`)}
        />
        {unit.moveInSignoff && (
          <Row onClick={() => go(`landlord/${unit.id}/report`)} className="py-3 pl-[3.75rem]">
            <FileText size={16} className="shrink-0 text-zinc-400" />
            <div className="min-w-0 flex-1">
              <div className="text-sm">{t('Move-in report')}</div>
              <div className="text-xs text-zinc-500">{unit.moveInReportSentAt ? t('Sent {when}', { when: fmtStamp(unit.moveInReportSentAt) }) : t('Send the tenant a signed copy')}</div>
            </div>
            <ChevronRight size={18} className="shrink-0 text-zinc-600" />
          </Row>
        )}
        <Action
          n={2}
          title={t('Move-out walkthrough')}
          desc={
            unit.moveOut.completedAt
              ? `${unit.moveOut.durationSec ? t('Finished in {n}s', { n: unit.moveOut.durationSec }) : t('Finished')} · ${tn(ls.deductions.length, '{n} deduction', '{n} deductions')}`
              : t('Compare against move-in · {done} of {total} rooms', { done: ls.roomsDone, total: unit.rooms.length })
          }
          done={!!unit.moveOut.completedAt}
          onClick={() => go(`landlord/${unit.id}/moveout`)}
        />
        <Action
          n={3}
          title={t('Deduction packet')}
          desc={deadline ? t('Itemized disposition · due {date}', { date: fmtDate(deadline) }) : t('Itemized disposition of security deposit')}
          onClick={() => go(`landlord/${unit.id}/packet`)}
        />
      </Group>

      <div className="mb-6">
        <IssuesRow issues={unit.issues} onClick={() => go(`landlord/${unit.id}/issues`)} />
      </div>

      <LeaseSection unit={unit} />

      <VideoSection
        videos={unit.videos}
        address={unit.address}
        defaultPhase={!unit.moveInSignoff ? 'movein' : unit.moveOut.startedAt || unit.moveOut.date ? 'moveout' : 'lease'}
        onChange={(v) => updUnit((u) => (u.videos = v))}
      />

      <div className="flex flex-wrap gap-x-6">
        <button onClick={() => go(`landlord/${unit.id}/rooms`)} className="inline-flex min-h-12 items-center gap-2 text-sm text-zinc-400 active:text-zinc-200">
          <LayoutList size={14} /> {t('Edit rooms and items')}
        </button>
        <button
          onClick={() => go(`resources/landlord/${unit.state || stateFromAddress(unit.address) || '_'}/${unit.id}`)}
          className="inline-flex min-h-12 items-center gap-2 text-sm text-zinc-400 active:text-zinc-200"
        >
          <BookOpen size={14} /> {t('Resources')}
        </button>
        <SaveAllPhotos ids={[...unit.rooms.flatMap((r) => r.items.flatMap((i) => [...i.moveIn.photos, ...i.moveOut.photos])), ...(unit.issues || []).flatMap((i) => i.photos)].map((p) => p.id)} />
        {unit.moveOut.startedAt && (
          <button onClick={resetMoveOut} className="inline-flex min-h-12 items-center gap-2 text-sm text-zinc-500 active:text-zinc-300">
            <RotateCcw size={14} /> {t('Reset move-out')}
          </button>
        )}
        <button onClick={remove} className="inline-flex min-h-12 items-center gap-2 text-sm text-zinc-500 active:text-red-400">
          <Trash2 size={14} /> {t('Delete unit')}
        </button>
      </div>
    </Screen>
  );
}
