// Makes demo content obvious: a banner over lists and dashboards that show sample records, and a "Sample" tag.
import { FlaskConical, Plus, Trash2 } from 'lucide-react';
import { go, useStore } from '../lib/store';
import { removeSamples } from '../lib/samples';
import { Btn } from './ui';
import { t } from '../lib/i18n';

export function SampleTag() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-violet-400/15 px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-violet-300">
      <FlaskConical size={11} /> {t('Sample')}
    </span>
  );
}

/** role: 'renter' | 'landlord'. With `record`, it's about that one sample on its dashboard. */
export default function SampleBanner({ role, record }) {
  const { state, update } = useStore();
  const list = role === 'renter' ? state.renter.apartments : state.landlord.units;
  if (record ? !record.sample : !list.some((x) => x.sample)) return null;
  const remove = async () => {
    if (!confirm(t('Remove the sample apartment and units, and their photos? Your own places stay.'))) return;
    await removeSamples(state, update);
    go(role);
  };
  return (
    <section className="mb-4 rounded-2xl bg-violet-400/10 p-4 ring-1 ring-inset ring-violet-400/30" aria-label={t('Sample content')}>
      <div className="flex items-start gap-3">
        <FlaskConical size={18} className="mt-0.5 shrink-0 text-violet-300" />
        <div className="min-w-0">
          <div className="text-[15px] font-semibold tracking-tight text-violet-100">{record ? t('This is a sample') : t('You’re looking at sample content')}</div>
          <p className="mt-1 text-sm leading-relaxed text-zinc-300">
            {record
              ? t('Made-up example data, including the photos, to show how Move Proof works. It isn’t a real place.')
              : role === 'renter'
                ? t('Places marked Sample are made-up examples to show how Move Proof works. Add your own apartment to get started.')
                : t('Units marked Sample are made-up examples to show how Move Proof works. Add your own unit to get started.')}
          </p>
        </div>
      </div>
      {/* Stacked, full width: side by side, each label got half the row and wrapped onto two lines. */}
      <div className="mt-3 grid gap-2">
        {!record && (
          <Btn className="w-full whitespace-nowrap" icon={Plus} onClick={() => go(`${role}/new`)}>
            {role === 'renter' ? t('Add my apartment') : t('Add my unit')}
          </Btn>
        )}
        <Btn variant="secondary" className="w-full whitespace-nowrap" icon={Trash2} onClick={remove}>
          {t('Remove samples')}
        </Btn>
      </div>
    </section>
  );
}
