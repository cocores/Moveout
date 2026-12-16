import { Plus, RotateCcw, X } from 'lucide-react';
import { useStore } from '../lib/store';
import { IconButton, Screen } from '../components/ui';
import { DEFAULT_PRICE_BOOK, lifeOf, uid } from '../lib/templates';

import Explain, { Example } from '../components/Explain';
import { t, tn } from '../lib/i18n';

export default function PriceBook() {
  const { state, update } = useStore();
  const book = state.landlord.priceBook;
  const edit = (id, k, v) => update((s) => (s.landlord.priceBook.find((p) => p.id === id)[k] = v));

  return (
    <Screen
      title={t('Price book')}
      subtitle={tn(book.length, '{n} repair price', '{n} repair prices')}
      back="landlord"
      right={
        <IconButton
          label={t('Add price')}
          onClick={() => {
            update((s) => s.landlord.priceBook.push({ id: uid('pb'), label: 'New repair item', cost: 0, life: null }));
            setTimeout(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }), 50);
          }}
        >
          <Plus size={22} />
        </IconButton>
      }
    >
      <p className="mb-6 text-sm leading-relaxed text-zinc-400">
        {t('Marking an item damaged or missing during move-out fills in its cost from this list. Changes apply to new deductions only. “Life” is the useful life in years: a charge is reduced for the age of what was damaged, as most courts expect. Leave it blank for keys, cleaning and other non-wearing charges.')}{' '}
        <Explain term="depreciation" label={t('How life works')} className="-my-2" />
      </p>
      <Example className="mb-6">{t('A tenant left a hole in the wall. “Wall Patch & Paint” costs $150 and paint lasts 4 years. The walls were painted 1 year ago, so 75% of the life is left and the charge is $112.50.')}</Example>
      <div className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl bg-zinc-900/70 ring-1 ring-inset ring-white/[0.06]">
        {book.map((p) => (
          // On narrow phones the price and life wrap under the name instead of squeezing it.
          <div key={p.id} className="flex flex-wrap items-center gap-x-1 py-1 pl-2 pr-1">
            <input
              value={p.label}
              onChange={(e) => edit(p.id, 'label', e.target.value)}
              className="h-12 min-w-[10rem] flex-1 rounded-lg bg-transparent px-2 text-[15px] text-zinc-100 focus:bg-white/[0.04] focus:outline-none"
              aria-label={t('Repair item name')}
            />
            <div className="ml-auto flex shrink-0 items-center gap-1">
            <div className="flex h-12 w-24 items-center rounded-lg px-2 focus-within:bg-white/[0.04]">
              <span className="text-zinc-500">$</span>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                value={p.cost}
                onChange={(e) => edit(p.id, 'cost', e.target.value === '' ? '' : Number(e.target.value))}
                className="tabular h-full w-full bg-transparent px-1 text-right text-[15px] font-medium text-zinc-50 focus:outline-none"
                aria-label={t('{label} cost', { label: t(p.label) })}
              />
            </div>
            <div className="flex h-12 w-[4.5rem] items-center rounded-lg px-1 focus-within:bg-white/[0.04]">
              <input
                type="number"
                inputMode="numeric"
                min="1"
                placeholder="—"
                value={lifeOf(p) ?? ''}
                onChange={(e) => edit(p.id, 'life', e.target.value === '' ? null : Number(e.target.value))}
                className="tabular h-full w-full bg-transparent text-right text-[15px] text-zinc-300 placeholder:text-zinc-600 focus:outline-none"
                aria-label={t('{label} useful life in years', { label: t(p.label) })}
              />
              <span className="pl-1 text-xs text-zinc-500">{t('yr')}</span>
            </div>
            <IconButton label={t('Delete {label}', { label: t(p.label) })} className="text-zinc-600" onClick={() => update((s) => (s.landlord.priceBook = s.landlord.priceBook.filter((x) => x.id !== p.id)))}>
              <X size={16} />
            </IconButton>
            </div>
          </div>
        ))}
      </div>
      <button
        onClick={() => confirm(t('Restore the default price book? Custom items will be removed.')) && update((s) => (s.landlord.priceBook = structuredClone(DEFAULT_PRICE_BOOK)))}
        className="mt-6 inline-flex min-h-12 items-center gap-2 text-sm text-zinc-500 active:text-zinc-300"
      >
        <RotateCcw size={14} /> {t('Restore defaults')}
      </button>
    </Screen>
  );
}
