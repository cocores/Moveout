import { useEffect, useRef, useState } from 'react';
import { Camera, Check, CheckCircle2, ChevronLeft, ChevronRight, FileText, PackageX, Trash2, Wrench } from 'lucide-react';
import { go, landlordStats, useStore } from '../lib/store';
import { BottomSheet, Btn, CameraInput, Chip, Lightbox, Photo, Screen, Timer, VoiceNote, cx } from '../components/ui';
import { LANDLORD_TAGS, fmtStamp, money } from '../lib/templates';
import { deletePhoto } from '../lib/photos';
import { useUnit } from './hooks';

const EMPTY_OUT = { status: null, tags: [], photos: [], note: '', priceId: null, cost: 0, at: null };

export default function MoveOutWalkthrough({ unit }) {
  const { state } = useStore();
  const book = state.landlord.priceBook;
  const upd = useUnit(unit.id);
  const scroller = useRef(null);
  const camera = useRef(null);
  const target = useRef(null);
  const [idx, setIdx] = useState(0);
  const [sheet, setSheet] = useState(null);
  const [lightbox, setLightbox] = useState(null);
  const [baseIdx, setBaseIdx] = useState(0);
  const ls = landlordStats(unit);

  useEffect(() => {
    if (!unit.moveOut.startedAt && !unit.moveOut.completedAt) upd((u) => (u.moveOut.startedAt = Date.now()));
  }, [unit.moveOut.startedAt, unit.moveOut.completedAt, upd]);

  const findItem = (u, roomId, itemId) => u.rooms.find((r) => r.id === roomId).items.find((i) => i.id === itemId);
  const priceOf = (id) => book.find((p) => p.id === id);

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

  const markOk = (room, item) =>
    upd((u) => {
      const it = findItem(u, room.id, item.id);
      it.moveOut = { ...EMPTY_OUT, photos: it.moveOut.photos, status: 'ok', at: Date.now() };
    });

  const markRoomOk = (room) =>
    upd((u) => {
      const r = u.rooms.find((x) => x.id === room.id);
      r.roomOk = true;
      r.items.forEach((it) => {
        if (!it.moveOut.status) it.moveOut = { ...EMPTY_OUT, status: 'ok', at: Date.now() };
      });
    });

  const flag = (room, item, status) => {
    upd((u) => {
      const it = findItem(u, room.id, item.id);
      const priceId = status === 'missing' ? it.priceMissing : it.priceDamaged;
      const p = book.find((x) => x.id === priceId);
      const keepPrice = it.moveOut.status === status && it.moveOut.priceId;
      it.moveOut = {
        ...it.moveOut,
        status,
        tags: it.moveOut.status === status ? it.moveOut.tags : status === 'missing' ? ['Missing Item'] : [],
        priceId: keepPrice ? it.moveOut.priceId : priceId,
        cost: keepPrice ? it.moveOut.cost : p ? Number(p.cost) || 0 : 0,
        at: Date.now(),
      };
      u.rooms.find((r) => r.id === room.id).roomOk = false;
    });
    setBaseIdx(0);
    setSheet({ roomId: room.id, itemId: item.id });
  };

  const toggleTag = (t) =>
    upd((u) => {
      const it = findItem(u, sheet.roomId, sheet.itemId);
      const has = it.moveOut.tags.includes(t);
      it.moveOut.tags = has ? it.moveOut.tags.filter((x) => x !== t) : [...it.moveOut.tags, t];
      if (!has) {
        // 1-tap tag auto-selects the matching Price Book entry
        const pid = t === 'Trash/Cleaning Required' ? 'pb_clean' : t === 'Missing Item' ? it.priceMissing : it.priceDamaged;
        const p = book.find((x) => x.id === pid);
        if (p) {
          it.moveOut.priceId = p.id;
          it.moveOut.cost = Number(p.cost) || 0;
        }
        if (t === 'Missing Item') it.moveOut.status = 'missing';
      }
    });

  const finish = () => {
    upd((u) => {
      u.moveOut.completedAt = Date.now();
      if (!u.moveOut.date) u.moveOut.date = new Date().toISOString().slice(0, 10);
      if (u.moveOut.startedAt) u.moveOut.durationSec = Math.round((u.moveOut.completedAt - u.moveOut.startedAt) / 1000);
    });
    go(`landlord/${unit.id}/packet`);
  };

  const last = idx === unit.rooms.length - 1;
  const sRoom = sheet && unit.rooms.find((r) => r.id === sheet.roomId);
  const sItem = sRoom && sRoom.items.find((i) => i.id === sheet.itemId);
  const basePhotos = sItem?.moveIn.photos || [];
  const base = basePhotos[Math.min(baseIdx, basePhotos.length - 1)];

  return (
    <Screen
      title="Move-Out Walkthrough"
      subtitle={`${unit.name} · ${ls.deductions.length} deductions · ${money(ls.total)}`}
      back={`landlord/${unit.id}`}
      right={<Timer startedAt={unit.moveOut.startedAt} stoppedAt={unit.moveOut.completedAt} />}
      footer={
        <>
          <Btn variant="ghost" className="w-16" onClick={() => scrollTo(Math.max(0, idx - 1))} disabled={idx === 0} aria-label="Previous room">
            <ChevronLeft size={28} />
          </Btn>
          {last ? (
            <Btn big className="flex-1" icon={FileText} onClick={finish}>
              Finish → Deduction Packet
            </Btn>
          ) : (
            <Btn big className="flex-1" onClick={() => scrollTo(idx + 1)}>
              Next: {unit.rooms[idx + 1]?.name} <ChevronRight />
            </Btn>
          )}
        </>
      }
    >
      <CameraInput
        ref={camera}
        meta={() => ({ address: unit.address, label: `MOVE-OUT • ${target.current?.label || ''}` })}
        onCaptured={(photos) => {
          const t = target.current;
          if (t) upd((u) => findItem(u, t.roomId, t.itemId).moveOut.photos.push(...photos));
        }}
      />

      <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 snap-x-mandatory">
        {unit.rooms.map((r, i) => {
          const done = r.roomOk || r.items.every((x) => x.moveOut.status);
          const n = r.items.filter((x) => x.moveOut.status === 'damaged' || x.moveOut.status === 'missing').length;
          return (
            <button
              key={r.id}
              onClick={() => scrollTo(i)}
              className={cx(
                'flex min-h-12 shrink-0 items-center gap-2 rounded-full border-2 px-4 text-sm font-bold',
                i === idx ? 'border-sky-400 bg-sky-400 text-slate-950' : 'border-slate-700 text-slate-200'
              )}
            >
              {done && <Check size={16} className={i === idx ? '' : 'text-emerald-400'} />}
              {r.name}
              {n > 0 && <span className="rounded-full bg-red-500 px-1.5 text-xs text-white">{n}</span>}
            </button>
          );
        })}
      </div>

      <div ref={scroller} onScroll={onScroll} className="-mx-4 flex items-start overflow-x-auto snap-x-mandatory">
        {unit.rooms.map((room) => {
          const allDone = room.roomOk || room.items.every((x) => x.moveOut.status);
          return (
            <section key={room.id} className="w-full shrink-0 snap-center px-4" aria-label={room.name}>
              <h2 className="mb-3 text-2xl font-black">{room.name}</h2>
              <Btn
                variant={allDone ? 'ghost' : 'good'}
                big
                className="mb-4 w-full"
                icon={CheckCircle2}
                onClick={() => markRoomOk(room)}
                disabled={allDone}
              >
                {allDone ? 'Room Complete' : 'Mark Room OK'}
              </Btn>
              <div className="space-y-3">
                {room.items.map((item) => {
                  const s = item.moveOut.status;
                  const flagged = s === 'damaged' || s === 'missing';
                  return (
                    <div
                      key={item.id}
                      className={cx(
                        'rounded-2xl border-2 p-3',
                        s === 'ok' && 'border-emerald-700/60 bg-emerald-950/30',
                        flagged && 'border-red-500 bg-red-950/30',
                        !s && 'border-slate-700 bg-slate-900'
                      )}
                    >
                      <div className="mb-2 flex items-center gap-3">
                        {item.moveIn.photos[0] ? (
                          <Photo id={item.moveIn.photos[0].id} className="h-12 w-12 shrink-0" />
                        ) : (
                          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-slate-800 text-[9px] text-slate-500">no base</div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="font-bold leading-snug">{item.name}</div>
                          {flagged && (
                            <button onClick={() => setSheet({ roomId: room.id, itemId: item.id })} className="text-left text-sm font-semibold text-red-300 underline">
                              {s === 'missing' ? 'Missing' : 'Damaged'} · {money(item.moveOut.cost)} · {item.moveOut.photos.length} photo
                              {item.moveOut.photos.length === 1 ? '' : 's'}
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <Btn variant={s === 'ok' ? 'good' : 'outline'} className="px-2" onClick={() => markOk(room, item)}>
                          OK
                        </Btn>
                        <Btn variant={s === 'damaged' ? 'danger' : 'outline'} className="px-2" icon={Wrench} onClick={() => flag(room, item, 'damaged')}>
                          Damaged
                        </Btn>
                        <Btn variant={s === 'missing' ? 'warn' : 'outline'} className="px-2" icon={PackageX} onClick={() => flag(room, item, 'missing')}>
                          Missing
                        </Btn>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      <BottomSheet
        open={!!sItem}
        onClose={() => setSheet(null)}
        title={sItem ? `${sRoom.name}: ${sItem.name}` : ''}
        footer={
          sItem && (
            <Btn big className="flex-1" icon={Check} onClick={() => setSheet(null)}>
              Save · {money(sItem.moveOut.cost)}
            </Btn>
          )
        }
      >
        {sItem && (
          <div className="space-y-5">
            {/* Side-by-side */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <div className="mb-1 text-xs font-black uppercase tracking-wide text-sky-300">Move-In</div>
                {base ? (
                  <>
                    <Photo id={base.id} className="aspect-[4/3]" onClick={() => setLightbox(base.id)} />
                    <div className="mt-1 font-mono text-[10px] text-slate-400">{fmtStamp(base.ts)}</div>
                    {basePhotos.length > 1 && (
                      <button className="mt-1 min-h-10 text-xs font-bold text-sky-300" onClick={() => setBaseIdx((baseIdx + 1) % basePhotos.length)}>
                        Next baseline ({(baseIdx % basePhotos.length) + 1}/{basePhotos.length}) →
                      </button>
                    )}
                  </>
                ) : (
                  <div className="grid aspect-[4/3] place-items-center rounded-xl border-2 border-dashed border-slate-700 p-2 text-center text-xs text-slate-500">
                    No move-in photo for this item
                  </div>
                )}
              </div>
              <div>
                <div className="mb-1 text-xs font-black uppercase tracking-wide text-red-300">Now</div>
                {sItem.moveOut.photos.length > 0 ? (
                  <>
                    <Photo id={sItem.moveOut.photos.at(-1).id} className="aspect-[4/3]" onClick={() => setLightbox(sItem.moveOut.photos.at(-1).id)} />
                    <div className="mt-1 font-mono text-[10px] text-slate-400">{fmtStamp(sItem.moveOut.photos.at(-1).ts)}</div>
                  </>
                ) : (
                  <button
                    onClick={() => {
                      target.current = { roomId: sRoom.id, itemId: sItem.id, label: `${sRoom.name} — ${sItem.name}` };
                      camera.current?.open();
                    }}
                    className="grid aspect-[4/3] w-full place-items-center rounded-xl border-2 border-dashed border-red-400 bg-red-500/10 text-red-200 active:bg-red-500/20"
                  >
                    <span className="flex flex-col items-center gap-1 font-bold">
                      <Camera size={34} /> Live Camera
                    </span>
                  </button>
                )}
              </div>
            </div>
            {sItem.moveOut.photos.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto">
                {sItem.moveOut.photos.map((p) => (
                  <div key={p.id} className="relative shrink-0">
                    <Photo id={p.id} className="h-16 w-20" onClick={() => setLightbox(p.id)} />
                    <button
                      onClick={async () => {
                        await deletePhoto(p.id);
                        upd((u) => {
                          const it = findItem(u, sRoom.id, sItem.id);
                          it.moveOut.photos = it.moveOut.photos.filter((x) => x.id !== p.id);
                        });
                      }}
                      className="absolute right-0.5 top-0.5 grid h-7 w-7 place-items-center rounded-full bg-black/70"
                      aria-label="Remove photo"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
                <Btn
                  variant="ghost"
                  icon={Camera}
                  className="shrink-0"
                  onClick={() => {
                    target.current = { roomId: sRoom.id, itemId: sItem.id, label: `${sRoom.name} — ${sItem.name}` };
                    camera.current?.open();
                  }}
                >
                  Add
                </Btn>
              </div>
            )}

            <div>
              <div className="mb-2 text-sm font-bold text-slate-300">Damage tags</div>
              <div className="flex flex-wrap gap-2">
                {LANDLORD_TAGS.map((t) => (
                  <Chip key={t} tone="red" active={sItem.moveOut.tags.includes(t)} onClick={() => toggleTag(t)}>
                    {t}
                  </Chip>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-2 text-sm font-bold text-slate-300">Repair / replacement cost (from Price Book)</div>
              <div className="flex gap-2">
                <select
                  value={sItem.moveOut.priceId || ''}
                  onChange={(e) =>
                    upd((u) => {
                      const it = findItem(u, sRoom.id, sItem.id);
                      it.moveOut.priceId = e.target.value || null;
                      const p = priceOf(e.target.value);
                      if (p) it.moveOut.cost = Number(p.cost) || 0;
                    })
                  }
                  className="h-14 min-w-0 flex-1 rounded-xl border-2 border-slate-700 bg-slate-950 px-2 text-base text-white focus:border-sky-400 focus:outline-none"
                >
                  <option value="">Custom charge</option>
                  {book.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label} — {money(p.cost)}
                    </option>
                  ))}
                </select>
                <div className="flex h-14 w-32 items-center rounded-xl border-2 border-slate-700 bg-slate-950 px-2 focus-within:border-sky-400">
                  <span className="text-slate-400">$</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    value={sItem.moveOut.cost}
                    onChange={(e) => upd((u) => (findItem(u, sRoom.id, sItem.id).moveOut.cost = e.target.value === '' ? '' : Number(e.target.value)))}
                    className="w-full bg-transparent px-1 text-right text-xl font-black text-white focus:outline-none"
                    aria-label="Deduction amount"
                  />
                </div>
              </div>
            </div>

            <div>
              <div className="mb-2 text-sm font-bold text-slate-300">Note</div>
              <VoiceNote
                value={sItem.moveOut.note}
                onChange={(v) => upd((u) => (findItem(u, sRoom.id, sItem.id).moveOut.note = v))}
                placeholder="e.g. 3 large holes behind bedroom door"
              />
            </div>

            <button
              onClick={() => {
                markOk(sRoom, sItem);
                setSheet(null);
              }}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl px-2 text-sm font-semibold text-slate-400 active:bg-slate-800"
            >
              <Check size={16} /> No charge — mark item OK
            </button>
          </div>
        )}
      </BottomSheet>
      <Lightbox id={lightbox} onClose={() => setLightbox(null)} />
    </Screen>
  );
}
