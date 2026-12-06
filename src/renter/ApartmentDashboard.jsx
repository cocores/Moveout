import { CheckCircle2, ChevronRight, ClipboardCheck, FileText, Gavel, LogOut, Pencil, Send, Trash2 } from 'lucide-react';
import { go, renterStats, useStore } from '../lib/store';
import { Card, Progress, Screen, cx } from '../components/ui';
import { fmtDate, fmtStamp, money } from '../lib/templates';
import { deletePhoto } from '../lib/photos';

function Step({ n, title, desc, done, onClick, icon: Icon, accent = 'text-yellow-400', children }) {
  return (
    <button onClick={onClick} className="block w-full text-left">
      <Card className="flex items-center gap-4 active:bg-slate-800">
        <div className={cx('grid h-12 w-12 shrink-0 place-items-center rounded-2xl', done ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 ' + accent)}>
          {done ? <CheckCircle2 size={26} /> : <Icon size={24} />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">Step {n}</div>
          <div className="text-base font-extrabold">{title}</div>
          <div className="text-sm text-slate-400">{desc}</div>
          {children}
        </div>
        <ChevronRight className="shrink-0 text-slate-500" />
      </Card>
    </button>
  );
}

export default function ApartmentDashboard({ apt }) {
  const { update } = useStore();
  const st = renterStats(apt);
  const exitShots = Object.values(apt.moveOut.shots || {}).filter((v) => v?.length).length;

  const remove = async () => {
    if (!confirm(`Delete ${apt.nickname} and all of its photos from this device?`)) return;
    for (const r of apt.rooms) for (const i of r.items) for (const p of i.photos) await deletePhoto(p.id);
    for (const arr of Object.values(apt.moveOut.shots || {})) for (const p of arr) await deletePhoto(p.id);
    update((s) => (s.renter.apartments = s.renter.apartments.filter((a) => a.id !== apt.id)));
    go('renter');
  };

  return (
    <Screen
      title={apt.nickname}
      back="renter"
      right={
        <button onClick={() => go(`renter/${apt.id}/edit`)} className="grid h-12 w-12 place-items-center rounded-xl active:bg-slate-800" aria-label="Edit apartment">
          <Pencil size={20} />
        </button>
      }
    >
      <Card className="mb-4">
        <div className="text-sm text-slate-400">{apt.fullAddress}</div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-slate-800 p-2">
            <div className="text-lg font-black text-yellow-400">{money(apt.deposit).replace('.00', '')}</div>
            <div className="text-[11px] text-slate-400">Deposit</div>
          </div>
          <div className="rounded-xl bg-slate-800 p-2">
            <div className="text-lg font-black text-orange-400">{st.issues.length}</div>
            <div className="text-[11px] text-slate-400">Pre-existing</div>
          </div>
          <div className="rounded-xl bg-slate-800 p-2">
            <div className="text-lg font-black">{st.issues.reduce((n, i) => n + i.photos.length, 0)}</div>
            <div className="text-[11px] text-slate-400">Proof photos</div>
          </div>
        </div>
        <div className="mt-3 text-xs text-slate-500">
          Lease start {fmtDate(apt.leaseStart)} · Landlord {apt.landlordEmail || '(no email)'}
        </div>
      </Card>

      <div className="space-y-3">
        <Step
          n={1}
          icon={ClipboardCheck}
          title="Move-In Walkthrough"
          desc={apt.moveIn.completedAt ? `Done${apt.moveIn.durationSec ? ` in ${apt.moveIn.durationSec}s` : ''} · ${fmtStamp(apt.moveIn.completedAt)}` : `“Cover Your Assets” mode · ${st.done}/${st.total} checked`}
          done={!!apt.moveIn.completedAt}
          onClick={() => go(`renter/${apt.id}/movein`)}
        >
          {!apt.moveIn.completedAt && (
            <div className="mt-2">
              <Progress value={st.pct} />
            </div>
          )}
        </Step>
        <Step
          n={2}
          icon={Send}
          title="Send Move-In Condition Report"
          desc={apt.moveIn.sentAt ? `Sent ${fmtStamp(apt.moveIn.sentAt)}` : 'Email it to your landlord on Day 1 to create a dated paper trail.'}
          done={!!apt.moveIn.sentAt}
          onClick={() => go(`renter/${apt.id}/report/movein`)}
        />
        <Step
          n={3}
          icon={LogOut}
          accent="text-sky-400"
          title="Move-Out “Clean Exit”"
          desc={apt.moveOut.completedAt ? `Done · ${fmtStamp(apt.moveOut.completedAt)}` : `Review pre-existing issues and snap “left clean” proof · ${exitShots} shots`}
          done={!!apt.moveOut.completedAt}
          onClick={() => go(`renter/${apt.id}/moveout`)}
        />
        <Step
          n={4}
          icon={FileText}
          accent="text-sky-400"
          title="Move-Out Exit Report"
          desc={apt.moveOut.sentAt ? `Sent ${fmtStamp(apt.moveOut.sentAt)}` : 'Before/after packet for your landlord on move-out day.'}
          done={!!apt.moveOut.sentAt}
          onClick={() => go(`renter/${apt.id}/report/moveout`)}
        />
        <Step
          n={5}
          icon={Gavel}
          accent="text-red-400"
          title="Dispute a Deduction"
          desc={apt.disputes.length ? `${apt.disputes.length} rebuttal${apt.disputes.length > 1 ? 's' : ''} created` : 'Landlord charged you for something that was already there? Generate a 1-page rebuttal.'}
          onClick={() => go(`renter/${apt.id}/dispute`)}
        />
      </div>

      <button onClick={remove} className="mt-8 inline-flex min-h-12 items-center gap-2 rounded-xl px-3 font-semibold text-red-400 active:bg-slate-900">
        <Trash2 size={18} /> Delete apartment
      </button>
    </Screen>
  );
}
