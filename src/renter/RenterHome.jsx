import { ChevronRight, Home, Plus, BookOpen } from 'lucide-react';
import { stateFromAddress } from '../lib/address';
import { go, renterStats, useStore } from '../lib/store';
import { Badge, Btn, Empty, Group, IconButton, Progress, Row, Screen } from '../components/ui';
import { fmtDate, money } from '../lib/templates';
import { t } from '../lib/i18n';
import SampleBanner, { SampleTag } from '../components/SampleBanner';

export default function RenterHome() {
  const { state } = useStore();
  const apts = state.renter.apartments;
  return (
    <Screen
      title={t('Apartments')}
      back=""
      right={
        <IconButton label={t('Add apartment')} onClick={() => go('renter/new')}>
          <Plus size={22} />
        </IconButton>
      }
    >
      <SampleBanner role="renter" />
      {apts.length === 0 ? (
        <>
          <Empty icon={Home} title={t('Let’s protect that deposit')}>
            {t('Add your place and do a quick move-in walkthrough. It takes about a minute per room.')}
          </Empty>
          <Btn className="mt-4 w-full" icon={Plus} onClick={() => go('renter/new')}>
            {t('Add apartment')}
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
                    {a.sample && <SampleTag />}
                  </div>
                  <div className="truncate text-sm text-zinc-500">{a.fullAddress}</div>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Badge tone={phase[1]}>{t(phase[0])}</Badge>
                    {st.issues.length > 0 && <Badge tone="issue">{t('{n} pre-existing', { n: st.issues.length })}</Badge>}
                    <span className="text-xs text-zinc-500">
                      {money(a.deposit)} · {fmtDate(a.leaseStart)}
                    </span>
                  </div>
                  <div className="mt-3 flex items-center gap-3">
                    <Progress value={st.pct} tone={st.pct === 100 ? 'bg-emerald-400' : undefined} />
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
      <Group title={t('Know your rights')}>
        <Row onClick={() => go(apts.length ? `resources/renter/${apts[0].state || stateFromAddress(apts[0].address) || ''}` : 'resources/renter')}>
          <div className="grid h-9 w-9 place-items-center rounded-lg bg-white/[0.06] text-zinc-300">
            <BookOpen size={16} />
          </div>
          <div className="flex-1">
            <div className="text-[15px] font-medium tracking-tight">{t('Resources')}</div>
            <div className="text-sm text-zinc-500">{t('Your state’s deposit law, guides and a demand letter')}</div>
          </div>
          <ChevronRight size={18} className="text-zinc-600" />
        </Row>
      </Group>
    </Screen>
  );
}
