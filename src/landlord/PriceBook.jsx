import { Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useStore } from '../lib/store';
import { Btn, Screen } from '../components/ui';
import { DEFAULT_PRICE_BOOK, uid } from '../lib/templates';

export default function PriceBook() {
  const { state, update } = useStore();
  const book = state.landlord.priceBook;
  const edit = (id, k, v) => update((s) => (s.landlord.priceBook.find((p) => p.id === id)[k] = v));

  return (
    <Screen
      title="Repair Price Book"
      back="landlord"
      footer={
        <Btn
          big
          className="flex-1"
          icon={Plus}
          onClick={() => {
            update((s) => s.landlord.priceBook.push({ id: uid('pb'), label: 'New repair item', cost: 0 }));
            setTimeout(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }), 50);
          }}
        >
          Add Price
        </Btn>
      }
    >
      <p className="mb-4 text-sm text-slate-400">
        Tapping <b className="text-slate-200">Damaged</b> or <b className="text-slate-200">Missing</b> during a move-out walkthrough auto-fills the cost from
        this list. Edits apply to future inspections; items already priced keep their amount.
      </p>
      <div className="space-y-2">
        {book.map((p) => (
          <div key={p.id} className="flex items-center gap-2 rounded-2xl border border-slate-800 bg-slate-900 p-2">
            <input
              value={p.label}
              onChange={(e) => edit(p.id, 'label', e.target.value)}
              className="h-12 min-w-0 flex-1 rounded-xl bg-transparent px-2 font-semibold text-white focus:bg-slate-950 focus:outline-none"
              aria-label="Repair item name"
            />
            <div className="flex h-12 w-28 items-center rounded-xl border-2 border-slate-700 bg-slate-950 px-2 focus-within:border-sky-400">
              <span className="text-slate-400">$</span>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                value={p.cost}
                onChange={(e) => edit(p.id, 'cost', e.target.value === '' ? '' : Number(e.target.value))}
                className="w-full bg-transparent px-1 text-right text-lg font-bold text-white focus:outline-none"
                aria-label={`${p.label} cost`}
              />
            </div>
            <button
              onClick={() => update((s) => (s.landlord.priceBook = s.landlord.priceBook.filter((x) => x.id !== p.id)))}
              className="grid h-12 w-12 place-items-center rounded-xl text-slate-500 active:bg-slate-800"
              aria-label={`Delete ${p.label}`}
            >
              <Trash2 size={20} />
            </button>
          </div>
        ))}
      </div>
      <button
        onClick={() => confirm('Restore the default price book? Custom items will be removed.') && update((s) => (s.landlord.priceBook = structuredClone(DEFAULT_PRICE_BOOK)))}
        className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-xl px-2 font-semibold text-slate-400 active:bg-slate-800"
      >
        <RotateCcw size={18} /> Restore defaults
      </button>
    </Screen>
  );
}
