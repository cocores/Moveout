import { AlertTriangle, ChevronRight, Home, Plus } from 'lucide-react';
import { go, renterStats, useStore } from '../lib/store';
import { Btn, Card, Empty, Progress, Screen } from '../components/ui';
import { fmtDate, money } from '../lib/templates';

export default function RenterHome() {
  const { state } = useStore();
  const apts = state.renter.apartments;
  return (
    <Screen
      title="My Apartments"
      back=""
      footer={
        <Btn big className="flex-1" icon={Plus} onClick={() => go('renter/new')}>
          Add Apartment
        </Btn>
      }
    >
      {apts.length === 0 && (
        <Empty icon={Home} title="No apartments yet">
          Add your apartment to start a 60-second move-in walkthrough.
        </Empty>
      )}
      <div className="space-y-3">
        {apts.map((a) => {
          const st = renterStats(a);
          const phase = a.moveOut.completedAt ? 'Moved out' : a.moveIn.completedAt ? 'Living here' : 'Move-in in progress';
          return (
            <button key={a.id} onClick={() => go(`renter/${a.id}`)} className="block w-full text-left">
              <Card className="active:bg-slate-800">
                <div className="flex items-start gap-3">
                  <div className="flex-1">
                    <div className="text-lg font-extrabold">{a.nickname}</div>
                    <div className="text-sm text-slate-400">{a.fullAddress}</div>
                    <div className="mt-2 flex flex-wrap gap-2 text-xs font-semibold">
                      <span className="rounded-full bg-slate-800 px-2 py-1">{phase}</span>
                      <span className="rounded-full bg-slate-800 px-2 py-1">Deposit {money(a.deposit)}</span>
                      <span className="rounded-full bg-slate-800 px-2 py-1">Lease {fmtDate(a.leaseStart)}</span>
                      {st.issues.length > 0 && (
                        <span className="flex items-center gap-1 rounded-full bg-orange-500/20 px-2 py-1 text-orange-300">
                          <AlertTriangle size={12} /> {st.issues.length} pre-existing
                        </span>
                      )}
                    </div>
                  </div>
                  <ChevronRight className="mt-1 text-slate-500" />
                </div>
                <div className="mt-3">
                  <Progress value={st.pct} tone={st.pct === 100 ? 'bg-emerald-500' : 'bg-yellow-400'} />
                  <div className="mt-1 text-xs text-slate-400">
                    {st.done}/{st.total} items checked
                  </div>
                </div>
              </Card>
            </button>
          );
        })}
      </div>
    </Screen>
  );
}
