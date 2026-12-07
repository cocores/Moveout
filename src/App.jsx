import { useEffect, useRef } from 'react';
import { buildReminders, notifyDue } from './lib/reminders';
import { fmtDate } from './lib/templates';
import { BookOpen, Building2, ChevronRight, KeyRound, Loader2, ShieldCheck } from 'lucide-react';
import { useStore, useRoute, go } from './lib/store';
import { Badge, Btn, Dot, Logo, SaveBadge } from './components/ui';
import Settings from './Settings';
import Resources from './Resources';
import { setTimestampingEnabled, startAnchoring } from './lib/anchor';
import RenterHome from './renter/RenterHome';
import ApartmentSetup from './renter/ApartmentSetup';
import ApartmentDashboard from './renter/ApartmentDashboard';
import MoveInWalkthrough from './renter/MoveInWalkthrough';
import MoveOutMode from './renter/MoveOutMode';
import ConditionReport from './renter/ConditionReport';
import DisputeGenerator from './renter/DisputeGenerator';
import RenterRooms from './renter/RoomsEditor';
import LandlordHome from './landlord/LandlordHome';
import UnitSetup from './landlord/UnitSetup';
import PriceBook from './landlord/PriceBook';
import UnitDashboard from './landlord/UnitDashboard';
import MoveInBaseline from './landlord/MoveInBaseline';
import MoveOutWalkthrough from './landlord/MoveOutWalkthrough';
import DeductionPacket from './landlord/DeductionPacket';
import LandlordRooms from './landlord/RoomsEditor';
import { SignRequestScreen, SignedReplyScreen } from './landlord/RemoteSign';
import MoveInReport from './landlord/MoveInReport';

function NotFound() {
  return (
    <div className="grid min-h-dvh place-items-center bg-zinc-950 p-6 text-center text-zinc-100">
      <div>
        <p className="mb-5 text-zinc-400">This page doesn’t exist. It may have been deleted.</p>
        <Btn onClick={() => go('')}>Go home</Btn>
      </div>
    </div>
  );
}

function ModeRow({ icon: Icon, title, desc, meta, onClick }) {
  return (
    <button onClick={onClick} className="group flex w-full items-center gap-4 px-4 py-4 text-left transition active:bg-white/[0.04]">
      <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/[0.06] text-zinc-200 ring-1 ring-inset ring-white/[0.06]">
        <Icon size={20} strokeWidth={1.75} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[15px] font-medium tracking-tight">{title}</div>
        <div className="text-sm leading-snug text-zinc-500">{desc}</div>
      </div>
      <div className="flex items-center gap-2 text-sm text-zinc-500">
        <span className="tabular">{meta}</span>
        <ChevronRight size={18} className="text-zinc-600" />
      </div>
    </button>
  );
}

function ComingUp({ state }) {
  const items = buildReminders(state).filter((r) => r.id !== 'backup').slice(0, 4);
  if (!items.length) return null;
  return (
    <div className="mb-8">
      <div className="mb-2 px-1 text-[13px] font-medium text-zinc-500">Coming up</div>
      <div className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl bg-zinc-900/70 ring-1 ring-inset ring-white/[0.06]">
        {items.map((r) => (
          <button key={r.id} onClick={() => go(r.to)} className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left transition active:bg-white/[0.04]">
            <Dot tone={r.tone} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-[15px] font-medium tracking-tight">{r.title}</div>
              <div className="truncate text-sm text-zinc-500">{r.detail}</div>
            </div>
            {r.days != null && (
              <span className={`tabular shrink-0 text-sm ${r.days < 0 ? 'text-red-300' : r.days <= 7 ? 'text-amber-300' : 'text-zinc-500'}`}>
                {r.days < 0 ? `${-r.days}d late` : r.days === 0 ? 'Today' : r.days <= 60 ? `${r.days}d` : fmtDate(r.date)}
              </span>
            )}
            <ChevronRight size={18} className="shrink-0 text-zinc-600" />
          </button>
        ))}
      </div>
    </div>
  );
}

function Home() {
  const { state } = useStore();
  const lastBackup = state.settings?.lastBackupAt;
  const backupDue = !lastBackup || Date.now() - lastBackup > 7 * 864e5;
  const apt = state.renter.apartments.length;
  const units = state.landlord.units.length;
  return (
    <div className="min-h-dvh bg-zinc-950 px-5 pb-12 pt-[max(1.25rem,env(safe-area-inset-top))] text-zinc-100">
      <div className="mx-auto max-w-xl">
        <div className="flex h-12 items-center gap-2.5">
          <Logo size={24} />
          <span className="text-[15px] font-semibold tracking-tight">Deposit Shield</span>
        </div>

        <div className="pb-10 pt-14">
          <h1 className="text-[34px] font-semibold leading-[1.08] tracking-[-0.03em]">
            Proof of condition,
            <br />
            <span className="text-zinc-500">in under a minute.</span>
          </h1>
          <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-zinc-400">
            Time-stamped move-in and move-out inspections that hold up when a security deposit is on the line.
          </p>
        </div>

        <ComingUp state={state} />

        <div className="mb-2 px-1 text-[13px] font-medium text-zinc-500">Continue as</div>
        <div className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl bg-zinc-900/70 ring-1 ring-inset ring-white/[0.06]">
          <ModeRow icon={KeyRound} title="Renter" desc="Document what was already there." meta={apt} onClick={() => go('renter')} />
          <ModeRow icon={Building2} title="Landlord" desc="Inspect units and itemize deductions." meta={units} onClick={() => go('landlord')} />
        </div>

        <dl className="mt-10 grid grid-cols-3 gap-4 border-t border-white/[0.06] pt-6 text-sm">
          <div>
            <dt className="text-zinc-500">Stamped</dt>
            <dd className="mt-0.5 text-zinc-200">Date, time, address</dd>
          </div>
          <div>
            <dt className="text-zinc-500">Fingerprinted</dt>
            <dd className="mt-0.5 text-zinc-200">SHA-256 per photo</dd>
          </div>
          <div>
            <dt className="text-zinc-500">Anchored</dt>
            <dd className="mt-0.5 text-zinc-200">Bitcoin timestamp</dd>
          </div>
        </dl>

        <div className="mt-8 divide-y divide-white/[0.06] overflow-hidden rounded-2xl bg-zinc-900/70 ring-1 ring-inset ring-white/[0.06]">
          <ModeRow icon={BookOpen} title="Resources" desc="Deposit law by state, guides and letters." meta="" onClick={() => go('resources/renter')} />
          <ModeRow
            icon={ShieldCheck}
            title="Settings"
            desc={lastBackup ? 'Backup, timestamps, appearance.' : 'Photos live only on this phone. Save a backup.'}
            meta={backupDue ? <Badge tone="issue">Backup due</Badge> : ''}
            onClick={() => go('settings')}
          />
        </div>

        <div className="mt-6 px-1">
          <SaveBadge />
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const { state } = useStore();
  const r = useRoute();
  const ready = !!state;
  const stateRef = useRef(state);
  stateRef.current = state;
  const timestamping = state?.settings?.timestamping !== false;

  useEffect(() => {
    setTimestampingEnabled(timestamping);
  }, [timestamping]);

  useEffect(() => {
    if (!ready) return;
    const stop = startAnchoring();
    notifyDue(stateRef.current).catch(() => {});
    // Ask the browser not to evict photos once the user has started capturing evidence.
    const protect = () => navigator.storage?.persist?.().catch(() => {});
    window.addEventListener('ds:photo-added', protect, { once: true });
    return () => {
      stop();
      window.removeEventListener('ds:photo-added', protect);
    };
  }, [ready]);

  if (!state)
    return (
      <div className="grid min-h-dvh place-items-center bg-zinc-950 text-zinc-400">
        <div className="flex items-center gap-3 text-sm">
          <Loader2 size={16} className="animate-spin" /> Preparing sample data…
        </div>
      </div>
    );

  const [mode, a, b, c] = r;
  if (!mode) return <Home />;
  if (mode === 'settings') return <Settings />;
  if (mode === 'resources') return <Resources key={c || 'general'} role={a} stateParam={b} contextId={c} />;
  if (mode === 'sign' && a) return <SignRequestScreen data={a} />;
  if (mode === 'signed' && a) return <SignedReplyScreen data={a} />;

  if (mode === 'renter') {
    if (!a) return <RenterHome />;
    if (a === 'new') return <ApartmentSetup />;
    const apt = state.renter.apartments.find((x) => x.id === a);
    if (!apt) return <NotFound />;
    if (!b) return <ApartmentDashboard apt={apt} />;
    if (b === 'edit') return <ApartmentSetup apt={apt} />;
    if (b === 'movein') return <MoveInWalkthrough apt={apt} />;
    if (b === 'moveout') return <MoveOutMode apt={apt} />;
    if (b === 'report') return <ConditionReport apt={apt} kind={c === 'moveout' ? 'moveout' : 'movein'} />;
    if (b === 'rooms') return <RenterRooms apt={apt} />;
    if (b === 'dispute') return <DisputeGenerator apt={apt} itemId={c} />;
  }

  if (mode === 'landlord') {
    if (!a) return <LandlordHome />;
    if (a === 'new') return <UnitSetup />;
    if (a === 'pricebook') return <PriceBook />;
    const unit = state.landlord.units.find((x) => x.id === a);
    if (!unit) return <NotFound />;
    if (!b) return <UnitDashboard unit={unit} />;
    if (b === 'edit') return <UnitSetup unit={unit} />;
    if (b === 'baseline') return <MoveInBaseline unit={unit} />;
    if (b === 'moveout') return <MoveOutWalkthrough unit={unit} />;
    if (b === 'packet') return <DeductionPacket unit={unit} />;
    if (b === 'rooms') return <LandlordRooms unit={unit} />;
    if (b === 'report') return <MoveInReport unit={unit} />;
  }

  return <NotFound />;
}
