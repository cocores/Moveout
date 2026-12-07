import { ChevronRight, Home, Plus } from 'lucide-react';
import { go, renterStats, useStore } from '../lib/store';
import { Badge, Btn, Empty, Group, IconButton, Progress, Row, Screen } from '../components/ui';
import { fmtDate, money } from '../lib/templates';

export default function RenterHome() {
  const { state } = useStore();
  const apts = state.renter.apartments;
  return (
    <Screen
      title="Apartments"
      back=""
      right={
        <IconButton label="Add apartment" onClick={() => go('renter/new')}>
          <Plus size={22} />
        </IconButton>
      }
    >
      {apts.length === 0 ? (
        <>
          <Empty icon={Home} title="No apartments yet">
            Add your apartment to start a 60-second move-in walkthrough.
          </Empty>
          <Btn className="mt-4 w-full" icon={Plus} onClick={() => go('renter/new')}>
            Add apartment
          </Btn>
        </>
      ) : (
        <Group>
          {apts.map((a) => {
            const st = renterStats(a);
            const phase = a.moveOut.completedAt ? ['Moved out', 'idle'] : a.moveIn.completedAt ? ['Living here', 'good'] : ['Move-in in progress', 'info'];
            return (
              <Row key={a.id} onClick={() => go(`renter/${a.id}`)} className="items-start py-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-[15px] font-medium tracking-tight">{a.nickname}</span>
                  </div>
                  <div className="truncate text-sm text-zinc-500">{a.fullAddress}</div>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Badge tone={phase[1]}>{phase[0]}</Badge>
                    {st.issues.length > 0 && <Badge tone="issue">{st.issues.length} pre-existing</Badge>}
                    <span className="text-xs text-zinc-500">
                      {money(a.deposit)} · {fmtDate(a.leaseStart)}
                    </span>
                  </div>
                  <div className="mt-3 flex items-center gap-3">
                    <Progress value={st.pct} tone={st.pct === 100 ? 'bg-emerald-400' : 'bg-zinc-200'} />
                    <span className="tabular shrink-0 text-xs text-zinc-500">
                      {st.done}/{st.total}
                    </span>
                  </div>
                </div>
                <ChevronRight size={18} className="mt-0.5 shrink-0 text-zinc-600" />
              </Row>
            );
          })}
        </Group>
      )}
    </Screen>
  );
}
