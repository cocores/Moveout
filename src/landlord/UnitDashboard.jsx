import { Camera, CheckCircle2, ChevronRight, ClipboardList, FileText, Pencil, RotateCcw, Trash2 } from 'lucide-react';
import { go, landlordStats, useStore } from '../lib/store';
import { Card, Screen, cx } from '../components/ui';
import { UNIT_TEMPLATES, addDays, fmtDate, fmtStamp, money } from '../lib/templates';
import { deletePhoto } from '../lib/photos';
import { unitStatus, useUnit } from './hooks';

function Action({ icon: Icon, title, desc, done, onClick, disabled }) {
  return (
    <button onClick={onClick} disabled={disabled} className="block w-full text-left disabled:opacity-40">
      <Card className="flex items-center gap-4 active:bg-slate-800">
        <div className={cx('grid h-12 w-12 shrink-0 place-items-center rounded-2xl', done ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-sky-400')}>
          {done ? <CheckCircle2 size={26} /> : <Icon size={24} />}
        </div>
        <div className="flex-1">
          <div className="font-extrabold">{title}</div>
          <div className="text-sm text-slate-400">{desc}</div>
        </div>
        <ChevronRight className="text-slate-500" />
      </Card>
    </button>
  );
}

export default function UnitDashboard({ unit }) {
  const { update } = useStore();
  const updUnit = useUnit(unit.id);
  const ls = landlordStats(unit);
  const st = unitStatus(unit);
  const deadline = unit.moveOut.date ? addDays(unit.moveOut.date, unit.refundDays || 30) : null;

  const allPhotos = () => unit.rooms.flatMap((r) => r.items.flatMap((i) => [...i.moveIn.photos, ...i.moveOut.photos]));

  const remove = async () => {
    if (!confirm(`Delete ${unit.name} and all its inspection photos from this device?`)) return;
    for (const p of allPhotos()) await deletePhoto(p.id);
    update((s) => (s.landlord.units = s.landlord.units.filter((u) => u.id !== unit.id)));
    go('landlord');
  };

  const resetMoveOut = async () => {
    if (!confirm('Clear the move-out inspection for this unit? Move-in baseline is kept.')) return;
    for (const r of unit.rooms) for (const i of r.items) for (const p of i.moveOut.photos) await deletePhoto(p.id);
    updUnit((u) => {
      u.rooms.forEach((r) => {
        r.roomOk = false;
        r.items.forEach((i) => (i.moveOut = { status: null, tags: [], photos: [], note: '', priceId: null, cost: 0, at: null }));
      });
      Object.assign(u.moveOut, { startedAt: null, completedAt: null, durationSec: null, landlordSignature: null });
    });
  };

  return (
    <Screen
      title={unit.name}
      back="landlord"
      right={
        <button onClick={() => go(`landlord/${unit.id}/edit`)} className="grid h-12 w-12 place-items-center rounded-xl active:bg-slate-800" aria-label="Edit unit">
          <Pencil size={20} />
        </button>
      }
    >
      <Card className="mb-4 space-y-2">
        <div className="text-sm text-slate-400">{unit.address}</div>
        <div className={`inline-block rounded-full px-2 py-1 text-xs font-bold ${st.tone}`}>{st.label}</div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
          <span className="text-slate-400">Tenant</span>
          <span className="font-semibold">{unit.tenantName}</span>
          <span className="text-slate-400">Lease</span>
          <span className="font-semibold">
            {fmtDate(unit.leaseStart)} → {fmtDate(unit.leaseEnd)}
          </span>
          <span className="text-slate-400">Template</span>
          <span className="font-semibold">{UNIT_TEMPLATES[unit.template]?.label}</span>
          <span className="text-slate-400">Deposit</span>
          <span className="font-semibold">{money(unit.deposit)}</span>
          <span className="text-slate-400">Baseline photos</span>
          <span className="font-semibold">{ls.baselinePhotos}</span>
          {unit.moveInSignoff && (
            <>
              <span className="text-slate-400">Tenant signed</span>
              <span className="font-semibold">{fmtStamp(unit.moveInSignoff.ts)}</span>
            </>
          )}
        </div>
      </Card>

      {(ls.deductions.length > 0 || unit.moveOut.startedAt) && (
        <Card className="mb-4 grid grid-cols-3 gap-2 text-center">
          <div>
            <div className="text-lg font-black">{money(unit.deposit).replace('.00', '')}</div>
            <div className="text-[11px] text-slate-400">Deposit</div>
          </div>
          <div>
            <div className="text-lg font-black text-red-400">−{money(ls.total).replace('.00', '')}</div>
            <div className="text-[11px] text-slate-400">{ls.deductions.length} deductions</div>
          </div>
          <div>
            <div className={cx('text-lg font-black', ls.net >= 0 ? 'text-emerald-400' : 'text-orange-400')}>{money(Math.abs(ls.net)).replace('.00', '')}</div>
            <div className="text-[11px] text-slate-400">{ls.net >= 0 ? 'Refund due' : 'Balance owed'}</div>
          </div>
        </Card>
      )}

      <div className="space-y-3">
        <Action
          icon={Camera}
          title="1. Move-In Baseline"
          desc={unit.moveInSignoff ? `Signed by ${unit.moveInSignoff.name} · ${ls.baselinePhotos} photos` : 'Snap baseline photos and get tenant sign-off'}
          done={!!unit.moveInSignoff}
          onClick={() => go(`landlord/${unit.id}/baseline`)}
        />
        <Action
          icon={ClipboardList}
          title="2. Move-Out Walkthrough"
          desc={
            unit.moveOut.completedAt
              ? `Done${unit.moveOut.durationSec ? ` in ${unit.moveOut.durationSec}s` : ''} · ${ls.deductions.length} deductions`
              : `Side-by-side with move-in photos · ${ls.roomsDone}/${unit.rooms.length} rooms`
          }
          done={!!unit.moveOut.completedAt}
          onClick={() => go(`landlord/${unit.id}/moveout`)}
        />
        <Action
          icon={FileText}
          title="3. Deposit Deduction Packet"
          desc={deadline ? `Itemized disposition · send by ${fmtDate(deadline)}` : 'Itemized Disposition of Security Deposit'}
          onClick={() => go(`landlord/${unit.id}/packet`)}
        />
      </div>

      <div className="mt-8 flex flex-wrap gap-2">
        {unit.moveOut.startedAt && (
          <button onClick={resetMoveOut} className="inline-flex min-h-12 items-center gap-2 rounded-xl px-3 font-semibold text-slate-400 active:bg-slate-900">
            <RotateCcw size={18} /> Reset move-out
          </button>
        )}
        <button onClick={remove} className="inline-flex min-h-12 items-center gap-2 rounded-xl px-3 font-semibold text-red-400 active:bg-slate-900">
          <Trash2 size={18} /> Delete unit
        </button>
      </div>
    </Screen>
  );
}
