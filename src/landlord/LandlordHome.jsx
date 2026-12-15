import { Building2, ChevronRight, Plus, Tag, BookOpen } from 'lucide-react';
import { go, landlordStats, useStore } from '../lib/store';
import { Badge, Btn, Empty, Group, IconButton, Row, Screen } from '../components/ui';
import { UNIT_TEMPLATES, fmtDate, money } from '../lib/templates';
import { unitStatus } from './hooks';
import { t, tn } from '../lib/i18n';
import SampleBanner, { SampleTag } from '../components/SampleBanner';

export default function LandlordHome() {
  const { state } = useStore();
  const units = state.landlord.units;
  const book = state.landlord.priceBook;
  return (
    <Screen
      title={t('Units')}
      subtitle={state.landlord.company}
      back=""
      right={
        <IconButton label={t('Add unit')} onClick={() => go('landlord/new')}>
          <Plus size={22} />
        </IconButton>
      }
    >
      <SampleBanner role="landlord" />
      {units.length === 0 ? (
        <>
          <Empty icon={Building2} title={t('Your first unit goes here')}>
            {t('Add the tenant and lease dates, pick a layout, and you’re ready to walk through.')}
          </Empty>
          <Btn className="mt-4 w-full" icon={Plus} onClick={() => go('landlord/new')}>
            {t('Add unit')}
          </Btn>
        </>
      ) : (
        <Group>
          {units.map((u) => {
            const st = unitStatus(u);
            const ls = landlordStats(u);
            return (
              <Row key={u.id} onClick={() => go(`landlord/${u.id}`)} className="items-start py-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="truncate text-[15px] font-medium tracking-tight">{u.name}</span>
                      {u.sample && <SampleTag />}
                    </span>
                    <span className="tabular shrink-0 text-sm text-zinc-400">{money(u.deposit).replace('.00', '')}</span>
                  </div>
                  <div className="truncate text-sm text-zinc-500">
                    {u.tenantName || t('No tenant')} · {t(UNIT_TEMPLATES[u.template]?.label || '')}
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Badge tone={st.tone}>{st.label}</Badge>
                    {ls.deductions.length > 0 && (
                      <Badge tone="danger">
                        {tn(ls.deductions.length, '{n} deduction', '{n} deductions')} · {money(ls.total).replace('.00', '')}
                      </Badge>
                    )}
                    <span className="text-xs text-zinc-500">
                      {fmtDate(u.leaseStart)} – {fmtDate(u.leaseEnd)}
                    </span>
                  </div>
                </div>
                <ChevronRight size={18} className="mt-0.5 shrink-0 text-zinc-600" />
              </Row>
            );
          })}
        </Group>
      )}

      <Group title={t('Settings')}>
        <Row onClick={() => go('landlord/pricebook')}>
          <div className="grid h-9 w-9 place-items-center rounded-lg bg-white/[0.06] text-zinc-300">
            <Tag size={16} />
          </div>
          <div className="flex-1">
            <div className="text-[15px] font-medium tracking-tight">{t('Repair price book')}</div>
            <div className="text-sm text-zinc-500">{tn(book.length, '{n} price · fills in deduction costs', '{n} prices · fills in deduction costs')}</div>
          </div>
          <ChevronRight size={18} className="text-zinc-600" />
        </Row>
        <Row onClick={() => go('resources/landlord')}>
          <div className="grid h-9 w-9 place-items-center rounded-lg bg-white/[0.06] text-zinc-300">
            <BookOpen size={16} />
          </div>
          <div className="flex-1">
            <div className="text-[15px] font-medium tracking-tight">{t('Resources')}</div>
            <div className="text-sm text-zinc-500">{t('Deposit law by state, guides, letter templates')}</div>
          </div>
          <ChevronRight size={18} className="text-zinc-600" />
        </Row>
      </Group>
    </Screen>
  );
}
