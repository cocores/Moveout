import { Building2, ChevronRight, KeyRound, Loader2, RotateCcw, ShieldCheck } from 'lucide-react';
import { useStore, useRoute, go } from './lib/store';
import { SaveBadge } from './components/ui';
import RenterHome from './renter/RenterHome';
import ApartmentSetup from './renter/ApartmentSetup';
import ApartmentDashboard from './renter/ApartmentDashboard';
import MoveInWalkthrough from './renter/MoveInWalkthrough';
import MoveOutMode from './renter/MoveOutMode';
import ConditionReport from './renter/ConditionReport';
import DisputeGenerator from './renter/DisputeGenerator';
import LandlordHome from './landlord/LandlordHome';
import UnitSetup from './landlord/UnitSetup';
import PriceBook from './landlord/PriceBook';
import UnitDashboard from './landlord/UnitDashboard';
import MoveInBaseline from './landlord/MoveInBaseline';
import MoveOutWalkthrough from './landlord/MoveOutWalkthrough';
import DeductionPacket from './landlord/DeductionPacket';

function NotFound() {
  return (
    <div className="grid min-h-dvh place-items-center bg-slate-950 p-6 text-center text-white">
      <div>
        <p className="mb-4 text-lg font-bold">That page doesn’t exist (it may have been deleted).</p>
        <button className="min-h-12 rounded-2xl bg-yellow-400 px-6 font-bold text-slate-950" onClick={() => go('')}>
          Go home
        </button>
      </div>
    </div>
  );
}

function Home() {
  const { state, resetDemo } = useStore();
  const apt = state.renter.apartments.length;
  const units = state.landlord.units.length;
  return (
    <div className="min-h-dvh bg-slate-950 px-4 pb-12 pt-[max(2rem,env(safe-area-inset-top))] text-white">
      <div className="mx-auto max-w-xl">
        <div className="mb-8 flex items-center gap-3">
          <div className="grid h-14 w-14 place-items-center rounded-2xl bg-yellow-400 text-slate-950">
            <ShieldCheck size={34} strokeWidth={2.5} />
          </div>
          <div>
            <h1 className="text-3xl font-black tracking-tight">Deposit Shield</h1>
            <p className="text-sm text-slate-400">Time-stamped move-in / move-out proof in under 60 seconds.</p>
          </div>
        </div>

        <p className="mb-3 text-sm font-bold uppercase tracking-wider text-slate-400">I am a…</p>
        <div className="space-y-3">
          <button
            onClick={() => go('renter')}
            className="flex w-full items-center gap-4 rounded-3xl border-2 border-yellow-400 bg-yellow-400/10 p-5 text-left active:bg-yellow-400/20"
          >
            <KeyRound className="shrink-0 text-yellow-400" size={40} />
            <div className="flex-1">
              <div className="text-xl font-extrabold">Renter / Tenant</div>
              <div className="text-sm text-slate-300">Prove damage was already there. Protect your deposit.</div>
              <div className="mt-1 text-xs font-semibold text-yellow-300">{apt} apartment{apt === 1 ? '' : 's'} saved</div>
            </div>
            <ChevronRight className="text-slate-400" />
          </button>
          <button
            onClick={() => go('landlord')}
            className="flex w-full items-center gap-4 rounded-3xl border-2 border-sky-400 bg-sky-400/10 p-5 text-left active:bg-sky-400/20"
          >
            <Building2 className="shrink-0 text-sky-400" size={40} />
            <div className="flex-1">
              <div className="text-xl font-extrabold">Landlord / Property Manager</div>
              <div className="text-sm text-slate-300">Side-by-side inspections + automatic deduction packet.</div>
              <div className="mt-1 text-xs font-semibold text-sky-300">{units} unit{units === 1 ? '' : 's'} saved</div>
            </div>
            <ChevronRight className="text-slate-400" />
          </button>
        </div>

        <div className="mt-10 space-y-3 rounded-2xl border border-slate-800 p-4 text-sm text-slate-400">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-300">Works offline</span>
            <SaveBadge />
          </div>
          <p>Everything — including photos — is saved on this device only. Nothing is uploaded until you choose to share a packet.</p>
          <button
            onClick={() => {
              if (confirm('Erase ALL data on this device and reload the sample apartments?')) resetDemo();
            }}
            className="inline-flex min-h-12 items-center gap-2 rounded-xl px-2 font-semibold text-slate-300 active:bg-slate-800"
          >
            <RotateCcw size={18} /> Reset to sample data
          </button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const { state } = useStore();
  const r = useRoute();

  if (!state)
    return (
      <div className="grid min-h-dvh place-items-center bg-slate-950 text-white">
        <div className="flex items-center gap-3 font-bold">
          <Loader2 className="animate-spin text-yellow-400" /> Preparing sample apartments…
        </div>
      </div>
    );

  const [mode, a, b, c] = r;
  if (!mode) return <Home />;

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
  }

  return <NotFound />;
}
