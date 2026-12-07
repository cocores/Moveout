import { cx } from './ui';
import { Check, Armchair, Bath, BedDouble, Car, CookingPot, DoorOpen, Footprints, AppWindow, Sofa, Trees, UtensilsCrossed, WashingMachine, LayoutGrid } from 'lucide-react';

const ICONS = {
  door: DoorOpen,
  entry: DoorOpen,
  living: Sofa,
  studio: Armchair,
  kitchen: CookingPot,
  bedroom: BedDouble,
  bathroom: Bath,
  windows: AppWindow,
  dining: UtensilsCrossed,
  hall: Footprints,
  laundry: WashingMachine,
  patio: Trees,
  garage: Car,
};

/** Guess from the name when a room has no preset key (older data, custom rooms). */
function guess(name = '') {
  const n = name.toLowerCase();
  if (/bed/.test(n)) return BedDouble;
  if (/bath|toilet|shower/.test(n)) return Bath;
  if (/kitchen/.test(n)) return CookingPot;
  if (/living|lounge|family/.test(n)) return Sofa;
  if (/dining/.test(n)) return UtensilsCrossed;
  if (/entry|door|foyer/.test(n)) return DoorOpen;
  if (/hall|stair/.test(n)) return Footprints;
  if (/laundry|utility/.test(n)) return WashingMachine;
  if (/patio|balcony|yard|deck|garden/.test(n)) return Trees;
  if (/garage|parking/.test(n)) return Car;
  if (/window/.test(n)) return AppWindow;
  return LayoutGrid;
}

export const roomIcon = (room) => ICONS[room?.key] || guess(room?.name);

export default function RoomIcon({ room, size = 16, className }) {
  const I = roomIcon(room);
  return <I size={size} strokeWidth={2} className={className} aria-hidden="true" />;
}

export function RoomHeader({ room, done, total = room.items.length, complete = total > 0 && done >= total, right }) {
  return (
    <div className="mb-4 flex items-center gap-3">
      <span
        className={cx(
          'grid h-11 w-11 shrink-0 place-items-center rounded-2xl transition-colors duration-300',
          complete ? 'bg-emerald-400/15 text-emerald-300' : 'bg-[color-mix(in_oklab,var(--brand)_16%,transparent)] text-[var(--brand)]'
        )}
      >
        {complete ? <Check key="done" size={20} strokeWidth={2.5} className="pop-in" /> : <RoomIcon room={room} size={20} />}
      </span>
      <h2 className="min-w-0 flex-1 truncate text-2xl font-semibold tracking-tight">{room.name}</h2>
      {right ?? <span className={cx('tabular text-sm', complete ? 'font-medium text-emerald-300' : 'text-zinc-500')}>{complete ? 'Done!' : `${done}/${total}`}</span>}
    </div>
  );
}
