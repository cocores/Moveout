import { useRef, useState } from 'react';
import { Check, ChevronRight, LayoutList, Pencil, Trash2, BookOpen, ScanText, Users, Wrench } from 'lucide-react';
import LeaseTermsSheet from '../components/LeaseTerms';
import { go, renterStats, useStore } from '../lib/store';
import { IconButton, Progress, Screen, cx } from '../components/ui';
import { fmtDate, fmtStamp, money } from '../lib/templates';
import { deletePhoto } from '../lib/photos';
import { stateFromAddress } from '../lib/address';
import { useApt } from './hooks';
import { VideoSection } from '../components/Videos';

function Step({ n, title, desc, done, active, onClick, children, last }) {
  return (
    <button onClick={onClick} className="group relative flex w-full gap-4 text-left">
      <div className="flex flex-col items-center">
        <div
          className={cx(
            'z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full text-[13px] font-medium tabular ring-1 ring-inset',
            done ? 'bg-[var(--brand)] text-[var(--brand-ink)] ring-[var(--brand)]' : active ? 'bg-zinc-950 text-zinc-50 ring-zinc-400' : 'bg-zinc-950 text-zinc-500 ring-white/10'
          )}
        >
          {done ? <Check size={15} strokeWidth={2.5} /> : n}
        </div>
        {!last && <div className={cx('w-px flex-1', done ? 'bg-zinc-600' : 'bg-white/[0.08]')} />}
      </div>
      <div className="-mt-0.5 flex min-h-12 flex-1 items-start gap-3 pb-7">
        <div className="min-w-0 flex-1">
          <div className={cx('text-[15px] font-medium tracking-tight', !done && !active && 'text-zinc-300')}>{title}</div>
          <div className="mt-0.5 text-sm leading-snug text-zinc-500">{desc}</div>
          {children}
        </div>
        <ChevronRight size={18} className="mt-0.5 shrink-0 text-zinc-600 transition group-active:translate-x-0.5" />
      </div>
    </button>
  );
}

/** Link to the problem log, with how many are still open. */
export function IssuesRow({ issues = [], onClick }) {
  const open = issues.filter((i) => !i.fixedOn).length;
  return (
    <button onClick={onClick} className="press flex min-h-14 w-full items-center gap-3 rounded-2xl bg-zinc-900/70 px-4 py-3 text-left ring-1 ring-inset ring-white/[0.06]">
      <Wrench size={18} className="shrink-0 text-zinc-400" />
      <div className="min-w-0 flex-1">
        <div className="text-[15px] font-medium tracking-tight">Problems during the lease</div>
        <div className="text-sm text-zinc-500">{issues.length ? `${open} open · ${issues.length - open} fixed` : 'Log repairs and when they were reported'}</div>
      </div>
      <ChevronRight size={18} className="shrink-0 text-zinc-600" />
    </button>
  );
}

export default function ApartmentDashboard({ apt }) {
  const { update } = useStore();
  const upd = useApt(apt.id);
  const leaseInput = useRef(null);
  const [lease, setLease] = useState(null);
  const st = renterStats(apt);
  const exitShots = Object.values(apt.moveOut.shots || {}).filter((v) => v?.length).length;
  const photos = st.issues.reduce((n, i) => n + i.photos.length, 0);

  const remove = async () => {
    if (!confirm(`Delete ${apt.nickname} and all of its photos from this device?`)) return;
    for (const r of apt.rooms) for (const i of r.items) for (const p of [...i.photos, ...(i.moveOutPhotos || [])]) await deletePhoto(p.id);
    for (const arr of Object.values(apt.moveOut.shots || {})) for (const p of arr) await deletePhoto(p.id);
    for (const i of apt.issues || []) for (const p of i.photos) await deletePhoto(p.id);
    for (const v of apt.videos || []) await deletePhoto(v.id);
    update((s) => (s.renter.apartments = s.renter.apartments.filter((a) => a.id !== apt.id)));
    go('renter');
  };

  const steps = [
    {
      title: 'Move-in walkthrough',
      desc: apt.moveIn.completedAt
        ? `Finished${apt.moveIn.durationSec ? ` in ${apt.moveIn.durationSec}s` : ''} · ${fmtStamp(apt.moveIn.completedAt)}`
        : `${st.done} of ${st.total} items checked`,
      done: !!apt.moveIn.completedAt,
      to: 'movein',
      progress: !apt.moveIn.completedAt ? st.pct : null,
    },
    {
      title: 'Send move-in report',
      desc: apt.moveIn.sentAt ? `Sent ${fmtStamp(apt.moveIn.sentAt)}` : 'Email it on day one to start a dated paper trail.',
      done: !!apt.moveIn.sentAt,
      to: 'report/movein',
    },
    {
      title: 'Clean exit',
      desc: apt.moveOut.completedAt ? `Finished ${fmtStamp(apt.moveOut.completedAt)}` : `Review pre-existing items, then capture proof · ${exitShots} of 10 shots`,
      done: !!apt.moveOut.completedAt,
      to: 'moveout',
    },
    {
      title: 'Send move-out report',
      desc: apt.moveOut.sentAt ? `Sent ${fmtStamp(apt.moveOut.sentAt)}` : 'Before-and-after packet for your landlord.',
      done: !!apt.moveOut.sentAt,
      to: 'report/moveout',
    },
    {
      title: 'Dispute a deduction',
      desc: apt.disputes.length ? `${apt.disputes.length} rebuttal${apt.disputes.length > 1 ? 's' : ''} drafted` : 'Charged for something that was already there? Generate a one-page rebuttal.',
      done: false,
      to: 'dispute',
    },
  ];
  const activeIdx = steps.findIndex((s) => !s.done);

  return (
    <Screen
      title={apt.nickname}
      back="renter"
      right={
        <IconButton label="Edit apartment" onClick={() => go(`renter/${apt.id}/edit`)}>
          <Pencil size={18} />
        </IconButton>
      }
    >
      <div className="mb-8">
        <div className="text-sm text-zinc-400">{apt.fullAddress}</div>
        <div className="mt-5 grid grid-cols-3 divide-x divide-white/[0.06] rounded-2xl bg-zinc-900/70 py-4 ring-1 ring-inset ring-white/[0.06]">
          {[
            [money(apt.deposit).replace('.00', ''), 'Deposit'],
            [st.issues.length, 'Pre-existing'],
            [photos, 'Proof photos'],
          ].map(([v, l]) => (
            <div key={l} className="px-4">
              <div className="tabular text-xl font-semibold tracking-tight">{v}</div>
              <div className="text-xs text-zinc-500">{l}</div>
            </div>
          ))}
        </div>
        <div className="mt-3 text-xs text-zinc-500">
          Lease started {fmtDate(apt.leaseStart)} · {apt.landlordEmail || 'No landlord email'}
        </div>
      </div>

      <div>
        {steps.map((s, i) => (
          <Step key={s.to} n={i + 1} {...s} active={i === activeIdx} last={i === steps.length - 1} onClick={() => go(`renter/${apt.id}/${s.to}`)}>
            {s.progress != null && <Progress className="mt-3 max-w-56" value={s.progress} />}
          </Step>
        ))}
      </div>

      <IssuesRow issues={apt.issues} onClick={() => go(`renter/${apt.id}/issues`)} />

      <div className="mt-6">
        <VideoSection
          videos={apt.videos}
          address={apt.fullAddress}
          defaultPhase={!apt.moveIn.completedAt ? 'movein' : apt.moveOut.date || apt.moveOut.completedAt ? 'moveout' : 'lease'}
          onChange={(v) => upd((a) => (a.videos = v))}
        />
      </div>

      <div className="mt-6 flex flex-wrap gap-x-6">
        <button onClick={() => go(`renter/${apt.id}/rooms`)} className="inline-flex min-h-12 items-center gap-2 text-sm text-zinc-400 active:text-zinc-200">
          <LayoutList size={15} /> Edit rooms and items
        </button>
        <button
          onClick={() => go(`resources/renter/${apt.state || stateFromAddress(apt.address) || '_'}/${apt.id}`)}
          className="inline-flex min-h-12 items-center gap-2 text-sm text-zinc-400 active:text-zinc-200"
        >
          <BookOpen size={15} /> Resources
        </button>
        <button onClick={() => go(`renter/${apt.id}/split`)} className="inline-flex min-h-12 items-center gap-2 text-sm text-zinc-400 active:text-zinc-200">
          <Users size={15} /> Split with roommates
        </button>
        <button onClick={() => leaseInput.current?.click()} className="inline-flex min-h-12 items-center gap-2 text-sm text-zinc-400 active:text-zinc-200">
          <ScanText size={15} /> Read my lease
        </button>
        <input
          ref={leaseInput}
          type="file"
          accept="application/pdf"
          hidden
          aria-label="Lease PDF"
          onChange={(e) => {
            const f = e.target.files[0];
            e.target.value = '';
            if (f) setLease(f);
          }}
        />
        <LeaseTermsSheet
          blob={lease}
          name={lease?.name}
          onClose={() => setLease(null)}
          fields={{ deposit: apt.deposit, leaseStart: apt.leaseStart }}
          onApply={(f) => {
            upd((a) => Object.assign(a, f));
            setLease(null);
          }}
        />
      <button onClick={remove} className="inline-flex min-h-12 items-center gap-2 text-sm text-zinc-500 active:text-red-400">
        <Trash2 size={15} /> Delete apartment
      </button>
      </div>
    </Screen>
  );
}
