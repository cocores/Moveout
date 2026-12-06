import { BookOpen, Building2, ChevronRight, Plus } from 'lucide-react';
import { go, landlordStats, useStore } from '../lib/store';
import { Btn, Card, Empty, Screen } from '../components/ui';
import { UNIT_TEMPLATES, fmtDate, money } from '../lib/templates';
import { unitStatus } from './hooks';

export default function LandlordHome() {
  const { state } = useStore();
  const units = state.landlord.units;
  return (
    <Screen
      title="My Units"
      back=""
      right={
        <button onClick={() => go('landlord/pricebook')} className="flex h-12 items-center gap-1 rounded-xl px-3 text-sm font-bold text-sky-300 active:bg-slate-800">
          <BookOpen size={20} /> Price Book
        </button>
      }
      footer={
        <Btn big className="flex-1" icon={Plus} onClick={() => go('landlord/new')}>
          Add Unit / New Tenant
        </Btn>
      }
    >
      {units.length === 0 && (
        <Empty icon={Building2} title="No units yet">
          Add a unit, enter the tenant and lease dates, and pick a room template.
        </Empty>
      )}
      <div className="space-y-3">
        {units.map((u) => {
          const st = unitStatus(u);
          const ls = landlordStats(u);
          return (
            <button key={u.id} onClick={() => go(`landlord/${u.id}`)} className="block w-full text-left">
              <Card className="active:bg-slate-800">
                <div className="flex items-start gap-3">
                  <div className="flex-1">
                    <div className="text-lg font-extrabold">{u.name}</div>
                    <div className="text-sm text-slate-400">{u.address}</div>
                    <div className="mt-1 text-sm">
                      {u.tenantName || 'No tenant'} · {UNIT_TEMPLATES[u.template]?.label}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2 text-xs font-semibold">
                      <span className={`rounded-full px-2 py-1 ${st.tone}`}>{st.label}</span>
                      <span className="rounded-full bg-slate-800 px-2 py-1">Deposit {money(u.deposit)}</span>
                      <span className="rounded-full bg-slate-800 px-2 py-1">
                        {fmtDate(u.leaseStart)} → {fmtDate(u.leaseEnd)}
                      </span>
                      {ls.deductions.length > 0 && (
                        <span className="rounded-full bg-red-500/20 px-2 py-1 text-red-300">
                          {ls.deductions.length} deductions · {money(ls.total)}
                        </span>
                      )}
                    </div>
                  </div>
                  <ChevronRight className="mt-1 text-slate-500" />
                </div>
              </Card>
            </button>
          );
        })}
      </div>
    </Screen>
  );
}
