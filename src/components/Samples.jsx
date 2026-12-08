import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, CircleAlert, Images } from 'lucide-react';
import SampleArt, { SAMPLE_CAPTIONS } from './SampleArt';
import { BottomSheet, cx } from './ui';
import { itemExample } from '../lib/examples';

/** Side-by-side "looks fine" and "problem" pictures with captions. */
export function SamplePair({ kind, goodLabel = 'Looks fine', badLabel = 'Problem' }) {
  const [good, bad] = SAMPLE_CAPTIONS[kind] || ['', ''];
  return (
    <div className="grid grid-cols-2 gap-3">
      {[
        [false, goodLabel, good, Check, 'text-emerald-300'],
        [true, badLabel, bad, CircleAlert, 'text-red-300'],
      ].map(([isBad, label, caption, Icon, tone]) => (
        <figure key={label}>
          <SampleArt kind={kind} bad={isBad} className="aspect-[4/3] w-full overflow-hidden rounded-xl ring-1 ring-inset ring-white/10" />
          <figcaption className="mt-2">
            <span className={cx('flex items-center gap-1 text-[13px] font-semibold', tone)}>
              <Icon size={14} strokeWidth={2.5} /> {label}
            </span>
            <span className="mt-0.5 block text-xs leading-snug text-zinc-400">{caption}</span>
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

/**
 * A small picture that opens example photos for a checklist item.
 * mode 'issue' (move-in: already there) or 'damage' (move-out: caused by the tenant) changes the wording.
 */
export default function SampleButton({ kind, item, mode = 'issue', className }) {
  const [open, setOpen] = useState(false);
  if (!kind) return null;
  const badLabel = { damage: 'Damaged', baseline: 'Worn or damaged' }[mode] || 'Pre-existing issue';
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`See example pictures for ${item}`}
        className={cx('press group relative shrink-0 overflow-hidden rounded-lg ring-1 ring-inset ring-white/10', className || 'h-12 w-16')}
      >
        <SampleArt kind={kind} bad className="h-full w-full" title="" />
        <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-0.5 bg-black/55 py-0.5 text-[10px] font-medium text-white">
          <Images size={10} /> Examples
        </span>
      </button>
      {open &&
        createPortal(
          <BottomSheet open onClose={() => setOpen(false)} subtitle="What to look for" title={item}>
            <SamplePair kind={kind} badLabel={badLabel} />
            {itemExample(item) && <p className="mt-5 text-sm leading-relaxed text-zinc-300">{itemExample(item)}</p>}
            <p className="mt-3 text-sm leading-relaxed text-zinc-500">
              {mode === 'damage'
                ? 'Compare with the move-in photo. Only charge for what’s worse than at move-in and beyond normal wear.'
                : mode === 'baseline'
                ? 'If it looks like the problem picture, photograph it close up and pick Worn or Fair, so it’s on record before the tenant moves in.'
                : 'If yours looks like the problem picture, tap Pre-existing issue and take a wide photo, then a close-up. Open the photo and tap Mark up to circle it, like these.'}
            </p>
          </BottomSheet>,
          document.body
        )}
    </>
  );
}

/** For move-out proof shots: what a finished photo should show (the "looks fine" picture only). */
export function GoodSampleButton({ kind, label }) {
  const [open, setOpen] = useState(false);
  if (!kind) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`See an example of: ${label}`}
        className="press relative h-10 w-12 shrink-0 overflow-hidden rounded-lg ring-1 ring-inset ring-white/10"
      >
        <SampleArt kind={kind} className="h-full w-full" title="" />
      </button>
      {open &&
        createPortal(
          <BottomSheet open onClose={() => setOpen(false)} subtitle="What this photo should show" title={label}>
            <SampleArt kind={kind} className="aspect-[4/3] w-full overflow-hidden rounded-2xl ring-1 ring-inset ring-white/10" />
            <p className="mt-4 text-sm leading-relaxed text-zinc-300">
              Clean, empty and undamaged, with the whole area in frame. Take it in good light, standing back far enough that the room or appliance is recognizable.
            </p>
          </BottomSheet>,
          document.body
        )}
    </>
  );
}
