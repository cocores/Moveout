// Add, rename, reorder and remove rooms and checklist items, for both renter apartments and landlord units.
import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2, TriangleAlert, X } from 'lucide-react';
import { BottomSheet, Btn, IconButton, Screen, cx } from './ui';
import { deletePhoto } from '../lib/photos';
import {
  LL_ROOMS,
  RENTER_EXTRA_ROOMS,
  RENTER_ROOMS,
  landlordRoomFromPreset,
  newLandlordItem,
  newRenterItem,
  renterRoomFromPreset,
} from '../lib/templates';
import { t, tn } from '../lib/i18n';

const itemPhotos = (mode, it) => (mode === 'renter' ? [...it.photos, ...(it.moveOutPhotos || [])] : [...it.moveIn.photos, ...it.moveOut.photos, ...(it.moveOut.receipts || [])]);
const LOCKED_MSG = 'This has photos in a signed or sent move-in record, so it can’t be deleted. Existing proof stays as it was.';
const roomPhotos = (mode, r) => r.items.flatMap((it) => itemPhotos(mode, it));

async function removePhotos(list) {
  for (const p of list) await deletePhoto(p.id);
}

function NameInput({ value, onChange, className, label }) {
  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      className={cx('h-12 min-w-0 flex-1 rounded-lg bg-transparent px-2 text-zinc-100 focus:bg-white/[0.04] focus:outline-none', className)}
    />
  );
}

/**
 * mode: 'renter' | 'landlord'. rooms: the current rooms. updRooms(fn): mutate the rooms array in a draft.
 * book: landlord price book (for the default charge of each item).
 */
// locked: the move-in record was sent or signed, so rooms and items with photos can't be deleted.
export default function RoomEditor({ mode, title, back, rooms, updRooms, book = [], locked = false }) {
  const [adding, setAdding] = useState(false);
  const [customName, setCustomName] = useState('');

  const presets =
    mode === 'renter'
      ? [...RENTER_ROOMS, ...RENTER_EXTRA_ROOMS].map((r) => ({ key: r.key, name: r.name, count: r.items.length }))
      : Object.entries(LL_ROOMS).map(([key, r]) => ({ key, name: r.name, count: r.items.length }));

  const uniqueName = (name) => {
    const names = new Set(rooms.map((r) => r.name));
    if (!names.has(name)) return name;
    for (let n = 2; ; n++) if (!names.has(`${name} ${n}`)) return `${name} ${n}`;
  };

  const addRoom = (key, name) => {
    const room = mode === 'renter' ? renterRoomFromPreset(key, uniqueName(name)) : landlordRoomFromPreset(key, uniqueName(name));
    if (!key) room.items.push(mode === 'renter' ? newRenterItem('General condition') : newLandlordItem('General condition', 'pb_wall', 'pb_wall'));
    updRooms((rs) => rs.push(room));
    setAdding(false);
    setCustomName('');
    setTimeout(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }), 60);
  };

  const removeRoom = async (room) => {
    const ph = roomPhotos(mode, room);
    if (locked && ph.length) return alert(t(LOCKED_MSG));
    const msg = ph.length
      ? tn(ph.length, 'Delete “{name}”? Its {n} photo will be deleted from this device too.', 'Delete “{name}”? Its {n} photos will be deleted from this device too.', { name: t(room.name) })
      : t('Delete “{name}”?', { name: t(room.name) });
    if (!confirm(msg)) return;
    await removePhotos(ph);
    updRooms((rs) => rs.splice(rs.findIndex((r) => r.id === room.id), 1));
  };

  const removeItem = async (room, it) => {
    const ph = itemPhotos(mode, it);
    if (locked && ph.length) return alert(t(LOCKED_MSG));
    if (ph.length && !confirm(tn(ph.length, 'Delete “{name}” and its {n} photo?', 'Delete “{name}” and its {n} photos?', { name: t(it.name) }))) return;
    await removePhotos(ph);
    updRooms((rs) => {
      const r = rs.find((x) => x.id === room.id);
      r.items = r.items.filter((x) => x.id !== it.id);
    });
  };

  const move = (idx, dir) =>
    updRooms((rs) => {
      const j = idx + dir;
      if (j < 0 || j >= rs.length) return;
      [rs[idx], rs[j]] = [rs[j], rs[idx]];
    });

  const editRoom = (roomId, fn) => updRooms((rs) => fn(rs.find((r) => r.id === roomId)));
  const editItem = (roomId, itemId, fn) => editRoom(roomId, (r) => fn(r.items.find((i) => i.id === itemId)));

  return (
    <Screen
      title={title}
      subtitle={`${tn(rooms.length, '{n} room', '{n} rooms')} · ${tn(rooms.reduce((n, r) => n + r.items.length, 0), '{n} item', '{n} items')}`}
      back={back}
      footer={
        <Btn className="flex-1" icon={Plus} onClick={() => setAdding(true)}>
          {t('Add room')}
        </Btn>
      }
    >
      <p className="mb-6 text-sm leading-relaxed text-zinc-400">
        {t('Match the checklist to the actual place. Tap a name to rename it.')}{' '}
        {mode === 'renter' ? t('Flag an item as a trap to get a reminder to photograph it closely.') : t('Each item’s default charge fills in when you mark it damaged.')}
      </p>

      {rooms.map((room, idx) => (
        <section key={room.id} className="mb-6">
          <div className="mb-1 flex items-center gap-1 pr-1">
            <NameInput
              value={room.name}
              label={t('Room name')}
              className="text-[15px] font-semibold tracking-tight"
              onChange={(v) => editRoom(room.id, (r) => (r.name = v))}
            />
            <IconButton label={t('Move {name} up', { name: t(room.name) })} className="text-zinc-500 disabled:opacity-30" onClick={() => move(idx, -1)} disabled={idx === 0}>
              <ArrowUp size={16} />
            </IconButton>
            <IconButton label={t('Move {name} down', { name: t(room.name) })} className="text-zinc-500 disabled:opacity-30" onClick={() => move(idx, 1)} disabled={idx === rooms.length - 1}>
              <ArrowDown size={16} />
            </IconButton>
            <IconButton label={t('Delete {name}', { name: t(room.name) })} className="text-zinc-500 active:text-red-400" onClick={() => removeRoom(room)}>
              <Trash2 size={16} />
            </IconButton>
          </div>

          <div className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl bg-zinc-900/70 ring-1 ring-inset ring-white/[0.06]">
            {room.items.map((it) => {
              const n = itemPhotos(mode, it).length;
              return (
                // On narrow phones the controls wrap under the name instead of squeezing it to a few letters.
                <div key={it.id} className="flex flex-wrap items-center gap-x-1 py-1 pl-2 pr-1">
                  <NameInput value={it.name} label={t('Item name')} className="min-w-[10rem] text-[15px]" onChange={(v) => editItem(room.id, it.id, (x) => (x.name = v))} />
                  <div className="ml-auto flex shrink-0 items-center gap-1">
                  {n > 0 && <span className="tabular shrink-0 px-1 text-xs text-zinc-500">{tn(n, '{n} photo', '{n} photos')}</span>}
                  {mode === 'renter' ? (
                    <button
                      onClick={() => editItem(room.id, it.id, (x) => (x.trap = !x.trap))}
                      aria-pressed={it.trap}
                      aria-label={t('{name}: landlord trap', { name: t(it.name) })}
                      className={cx(
                        'inline-flex h-9 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-medium ring-1 ring-inset',
                        it.trap ? 'bg-amber-400/15 text-amber-200 ring-amber-400/40' : 'text-zinc-500 ring-white/10'
                      )}
                    >
                      <TriangleAlert size={12} /> {t('Trap')}
                    </button>
                  ) : (
                    <select
                      value={it.priceDamaged || ''}
                      onChange={(e) => editItem(room.id, it.id, (x) => (x.priceDamaged = e.target.value || null))}
                      aria-label={t('{name}: default charge', { name: t(it.name) })}
                      className="h-10 w-32 shrink-0 truncate rounded-lg bg-white/[0.04] px-2 text-xs text-zinc-300 focus:outline-none"
                    >
                      <option value="">{t('No default')}</option>
                      {book.map((p) => (
                        <option key={p.id} value={p.id}>
                          {t(p.label)}
                        </option>
                      ))}
                    </select>
                  )}
                  <IconButton label={t('Delete {name}', { name: t(it.name) })} className="text-zinc-600" onClick={() => removeItem(room, it)}>
                    <X size={16} />
                  </IconButton>
                  </div>
                </div>
              );
            })}
            <button
              onClick={() =>
                editRoom(room.id, (r) => r.items.push(mode === 'renter' ? newRenterItem('New item') : newLandlordItem('New item', 'pb_wall', 'pb_wall')))
              }
              className="flex min-h-12 w-full items-center gap-2 px-4 text-sm text-zinc-400 active:bg-white/[0.04]"
            >
              <Plus size={15} /> {t('Add item')}
            </button>
          </div>
        </section>
      ))}

      <BottomSheet open={adding} onClose={() => setAdding(false)} title={t('Add a room')} subtitle={t('Starts with a checklist you can edit.')}>
        <div className="grid grid-cols-2 gap-2">
          {presets.map((p) => (
            <button
              key={p.key}
              onClick={() => addRoom(p.key, p.name)}
              className="flex min-h-14 flex-col items-start justify-center rounded-xl bg-white/[0.04] px-3.5 py-2 text-left ring-1 ring-inset ring-white/[0.06] active:bg-white/[0.08]"
            >
              <span className="text-[15px] font-medium tracking-tight text-zinc-100">{t(p.name)}</span>
              <span className="text-xs text-zinc-500">{tn(p.count, '{n} item', '{n} items')}</span>
            </button>
          ))}
        </div>
        <form
          className="mt-4 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (customName.trim()) addRoom(null, customName.trim());
          }}
        >
          <input
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            placeholder={t('Or name your own room')}
            aria-label={t('Custom room name')}
            className="h-12 min-w-0 flex-1 rounded-xl bg-zinc-950/60 px-3.5 text-base text-zinc-50 ring-1 ring-inset ring-white/10 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-zinc-400"
          />
          <Btn type="submit" disabled={!customName.trim()}>
            {t('Add')}
          </Btn>
        </form>
      </BottomSheet>
    </Screen>
  );
}
