import { useEffect, useRef, useState } from 'react';
import { Bath, BedDouble, Blinds, CookingPot, DoorOpen, Home as HomeIcon, Sofa } from 'lucide-react';
import { AlertTriangle, Camera, Check, ChevronLeft, ChevronRight, FileText, Sparkles, Trash2, X } from 'lucide-react';
import { go } from '../lib/store';
import { useApt } from './hooks';
import { BottomSheet, Btn, CameraInput, Chip, Lightbox, Photo, Screen, Timer, VoiceNote, cx } from '../components/ui';
import { RENTER_TAGS } from '../lib/templates';
import { deletePhoto } from '../lib/photos';

const MAX_PHOTOS = 3;
const ROOM_ICONS = { DoorOpen, Sofa, CookingPot, BedDouble, Bath, Blinds };

export default function MoveInWalkthrough({ apt }) {
  const upd = useApt(apt.id);
  const scroller = useRef(null);
  const camera = useRef(null);
  const target = useRef(null); // {roomId, itemId}
  const [idx, setIdx] = useState(0);
  const [sheet, setSheet] = useState(null); // {roomId, itemId}
  const [lightbox, setLightbox] = useState(null);
  const locked = !!apt.moveIn.sentAt;

  useEffect(() => {
    if (!apt.moveIn.startedAt && !apt.moveIn.completedAt) upd((a) => (a.moveIn.startedAt = Date.now()));
  }, [apt.moveIn.startedAt, apt.moveIn.completedAt, upd]);

  const scrollTo = (i) => {
    const el = scroller.current;
    el?.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' });
    setIdx(i);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const onScroll = () => {
    const el = scroller.current;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (i !== idx) setIdx(i);
  };

  const findItem = (a, roomId, itemId) => a.rooms.find((r) => r.id === roomId).items.find((i) => i.id === itemId);

  const setGood = (room, item) =>
    upd((a) => {
      const it = findItem(a, room.id, item.id);
      it.status = 'good';
      it.markedAt = Date.now();
    });

  const flagIssue = (room, item) => {
    upd((a) => {
      const it = findItem(a, room.id, item.id);
      it.status = 'issue';
      it.markedAt = Date.now();
    });
    target.current = { roomId: room.id, itemId: item.id, label: `${room.name} — ${item.name}` };
    setSheet({ roomId: room.id, itemId: item.id });
    // Open the camera immediately (must be inside the tap handler for mobile browsers).
    if (item.photos.length < MAX_PHOTOS) camera.current?.open();
  };

  const allGood = (room) =>
    upd((a) => {
      a.rooms
        .find((r) => r.id === room.id)
        .items.forEach((it) => {
          if (!it.status) {
            it.status = 'good';
            it.markedAt = Date.now();
          }
        });
    });

  const finish = () => {
    upd((a) => {
      a.moveIn.completedAt = Date.now();
      if (a.moveIn.startedAt) a.moveIn.durationSec = Math.round((a.moveIn.completedAt - a.moveIn.startedAt) / 1000);
    });
    go(`renter/${apt.id}/report/movein`);
  };

  const allItems = apt.rooms.flatMap((r) => r.items);
  const done = allItems.filter((i) => i.status).length;
  const unchecked = allItems.length - done;
  const last = idx === apt.rooms.length - 1;

  const sheetRoom = sheet && apt.rooms.find((r) => r.id === sheet.roomId);
  const sheetItem = sheetRoom && sheetRoom.items.find((i) => i.id === sheet.itemId);

  return (
    <Screen
      title="Move-In Walkthrough"
      subtitle={`${apt.fullAddress} · ${done}/${allItems.length} checked`}
      back={`renter/${apt.id}`}
      right={<Timer startedAt={apt.moveIn.startedAt} stoppedAt={apt.moveIn.completedAt} />}
      footer={
        <>
          <Btn variant="ghost" className="w-16" onClick={() => scrollTo(Math.max(0, idx - 1))} disabled={idx === 0} aria-label="Previous room">
            <ChevronLeft size={28} />
          </Btn>
          {last ? (
            <Btn big className="flex-1" icon={FileText} onClick={finish}>
              {unchecked ? `Finish (${unchecked} unchecked)` : 'Finish & Create Report'}
            </Btn>
          ) : (
            <Btn big className="flex-1" onClick={() => scrollTo(idx + 1)}>
              Next: {apt.rooms[idx + 1]?.name} <ChevronRight />
            </Btn>
          )}
        </>
      }
    >
      <CameraInput
        ref={camera}
        meta={() => ({ address: apt.fullAddress, label: `MOVE-IN • ${target.current?.label || ''}` })}
        onCaptured={(photos) => {
          const t = target.current;
          if (!t) return;
          upd((a) => {
            const it = findItem(a, t.roomId, t.itemId);
            it.photos = [...it.photos, ...photos].slice(0, MAX_PHOTOS);
          });
        }}
      />

      {locked && (
        <div className="mb-3 rounded-xl border border-emerald-700 bg-emerald-900/30 p-3 text-sm text-emerald-200">
          This report was already sent to your landlord. New photos are still time-stamped, but existing proof can’t be deleted.
        </div>
      )}

      {/* Room tabs */}
      <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 snap-x-mandatory">
        {apt.rooms.map((r, i) => {
          const d = r.items.filter((x) => x.status).length;
          const iss = r.items.filter((x) => x.status === 'issue').length;
          const complete = d === r.items.length;
          return (
            <button
              key={r.id}
              onClick={() => scrollTo(i)}
              className={cx(
                'flex min-h-12 shrink-0 items-center gap-2 rounded-full border-2 px-4 text-sm font-bold',
                i === idx ? 'border-yellow-400 bg-yellow-400 text-slate-950' : 'border-slate-700 text-slate-200'
              )}
            >
              {complete && <Check size={16} className={i === idx ? '' : 'text-emerald-400'} />}
              {r.name}
              {iss > 0 && <span className={cx('rounded-full px-1.5 text-xs', i === idx ? 'bg-slate-950 text-orange-300' : 'bg-orange-500 text-slate-950')}>{iss}</span>}
            </button>
          );
        })}
      </div>

      <div ref={scroller} onScroll={onScroll} className="-mx-4 flex items-start overflow-x-auto snap-x-mandatory">
        {apt.rooms.map((room) => {
          const Icon = ROOM_ICONS[room.icon] || HomeIcon;
          const remaining = room.items.filter((i) => !i.status).length;
          return (
            <section key={room.id} className="w-full shrink-0 snap-center px-4" aria-label={room.name}>
              <div className="mb-3 flex items-center gap-3">
                <Icon className="text-yellow-400" size={30} />
                <h2 className="flex-1 text-2xl font-black">{room.name}</h2>
              </div>
              <div className="space-y-3">
                {room.items.map((item) => (
                  <div
                    key={item.id}
                    className={cx(
                      'rounded-2xl border-2 p-3',
                      item.status === 'good' && 'border-emerald-600/60 bg-emerald-950/30',
                      item.status === 'issue' && 'border-orange-500 bg-orange-950/30',
                      !item.status && 'border-slate-700 bg-slate-900'
                    )}
                  >
                    <div className="mb-2 flex items-start gap-2">
                      <div className="flex-1">
                        <div className="text-base font-bold leading-snug">{item.name}</div>
                        {item.trap && (
                          <div className="mt-1 inline-flex items-center gap-1 rounded-md bg-red-500/15 px-2 py-0.5 text-[11px] font-black uppercase tracking-wide text-red-300">
                            <AlertTriangle size={12} /> Landlord Trap
                          </div>
                        )}
                        {item.tip && !item.status && <div className="mt-1 text-xs text-slate-400">{item.tip}</div>}
                      </div>
                    </div>
                    {item.status === 'issue' ? (
                      <button onClick={() => setSheet({ roomId: room.id, itemId: item.id })} className="flex w-full items-center gap-2 rounded-xl bg-slate-950/60 p-2 text-left">
                        <div className="flex gap-1">
                          {item.photos.slice(0, 3).map((p) => (
                            <Photo key={p.id} id={p.id} className="h-14 w-14" />
                          ))}
                          {item.photos.length === 0 && (
                            <div className="grid h-14 w-14 place-items-center rounded-xl border-2 border-dashed border-orange-400 text-orange-300">
                              <Camera size={20} />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1 text-sm">
                          <div className="font-bold text-orange-300">Pre-existing issue</div>
                          <div className="truncate text-slate-300">{item.tags.join(', ') || 'Tap to add tags & note'}</div>
                        </div>
                        <ChevronRight className="text-slate-500" />
                      </button>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        <Btn variant={item.status === 'good' ? 'good' : 'outline'} icon={Check} onClick={() => setGood(room, item)} aria-pressed={item.status === 'good'}>
                          Looks Good
                        </Btn>
                        <Btn variant="outline" className="border-orange-500 text-orange-200" icon={Camera} onClick={() => flagIssue(room, item)}>
                          Pre-Existing Issue
                        </Btn>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              {remaining > 0 && (
                <Btn variant="good" big className="mt-4 w-full" icon={Sparkles} onClick={() => allGood(room)}>
                  Everything else looks good ({remaining})
                </Btn>
              )}
            </section>
          );
        })}
      </div>

      <BottomSheet
        open={!!sheetItem}
        onClose={() => setSheet(null)}
        title={sheetItem ? `${sheetRoom.name}: ${sheetItem.name}` : ''}
        footer={
          sheetItem && (
            <Btn big className="flex-1" icon={Check} onClick={() => setSheet(null)}>
              Save Issue
            </Btn>
          )
        }
      >
        {sheetItem && (
          <div className="space-y-5">
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-bold text-slate-300">
                  Photos ({sheetItem.photos.length}/{MAX_PHOTOS}) · stamped with date, time & address
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {sheetItem.photos.map((p) => (
                  <div key={p.id} className="relative">
                    <Photo id={p.id} className="aspect-square" onClick={() => setLightbox(p.id)} />
                    {!locked && (
                      <button
                        onClick={async () => {
                          await deletePhoto(p.id);
                          upd((a) => {
                            const it = findItem(a, sheet.roomId, sheet.itemId);
                            it.photos = it.photos.filter((x) => x.id !== p.id);
                          });
                        }}
                        className="absolute right-1 top-1 grid h-9 w-9 place-items-center rounded-full bg-black/70 text-white"
                        aria-label="Remove photo"
                      >
                        <X size={18} />
                      </button>
                    )}
                  </div>
                ))}
                {sheetItem.photos.length < MAX_PHOTOS && (
                  <button
                    onClick={() => {
                      target.current = { roomId: sheet.roomId, itemId: sheet.itemId, label: `${sheetRoom.name} — ${sheetItem.name}` };
                      camera.current?.open();
                    }}
                    className="grid aspect-square place-items-center rounded-xl border-2 border-dashed border-yellow-400 text-yellow-300 active:bg-slate-800"
                  >
                    <span className="flex flex-col items-center gap-1 text-sm font-bold">
                      <Camera size={28} /> Snap
                    </span>
                  </button>
                )}
              </div>
            </div>

            <div>
              <div className="mb-2 text-sm font-bold text-slate-300">What’s wrong? (tap all that apply)</div>
              <div className="flex flex-wrap gap-2">
                {RENTER_TAGS.map((t) => (
                  <Chip
                    key={t}
                    tone="orange"
                    active={sheetItem.tags.includes(t)}
                    onClick={() =>
                      upd((a) => {
                        const it = findItem(a, sheet.roomId, sheet.itemId);
                        it.tags = it.tags.includes(t) ? it.tags.filter((x) => x !== t) : [...it.tags, t];
                      })
                    }
                  >
                    {t}
                  </Chip>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-2 text-sm font-bold text-slate-300">Note — tap the mic to dictate</div>
              <VoiceNote
                value={sheetItem.note}
                onChange={(v) => upd((a) => (findItem(a, sheet.roomId, sheet.itemId).note = v))}
                placeholder="e.g. 3 nail holes above the window"
              />
            </div>

            {!locked && (
              <button
                onClick={async () => {
                  for (const p of sheetItem.photos) await deletePhoto(p.id);
                  upd((a) => {
                    const it = findItem(a, sheet.roomId, sheet.itemId);
                    Object.assign(it, { status: 'good', tags: [], note: '', photos: [], markedAt: Date.now() });
                  });
                  setSheet(null);
                }}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl px-2 text-sm font-semibold text-slate-400 active:bg-slate-800"
              >
                <Trash2 size={16} /> Never mind — it actually looks good
              </button>
            )}
          </div>
        )}
      </BottomSheet>
      <Lightbox id={lightbox} onClose={() => setLightbox(null)} />
    </Screen>
  );
}
