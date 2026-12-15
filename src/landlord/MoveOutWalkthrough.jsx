import { useEffect, useRef, useState } from 'react';
import { Camera, Check, ChevronLeft, ChevronRight, Plus, X } from 'lucide-react';
import { go, landlordStats, useStore } from '../lib/store';
import { BottomSheet, Btn, CameraInput, Chip, Lightbox, Photo, Progress, Screen, Segmented, Timer, VoiceNote, cx } from '../components/ui';
import { LANDLORD_TAGS, depreciate, emptyMoveOut, fmtStamp, lifeOf, money } from '../lib/templates';
import { deletePhoto } from '../lib/photos';
import { useUnit } from './hooks';
import { LANDLORD_TAG_EXAMPLES, STATUS_EXAMPLES, itemExample, itemSample } from '../lib/examples';
import Explain, { OptionList } from '../components/Explain';
import RoomIcon, { RoomHeader } from '../components/RoomIcon';
import SampleButton from '../components/Samples';
import Receipts from './Receipts';
import { celebrate, useCompletionCheer } from '../lib/celebrate';
import { t, tn } from '../lib/i18n';


/** Set the charge from a price-book entry, keeping any age already entered, and prorate for depreciation. */
function applyPrice(mo, p) {
  mo.priceId = p ? p.id : null;
  if (p) {
    mo.fullCost = Number(p.cost) || 0;
    mo.life = lifeOf(p);
  }
  recalc(mo);
}
function recalc(mo) {
  const full = mo.fullCost === undefined ? Number(mo.cost) || 0 : mo.fullCost;
  mo.fullCost = full;
  mo.cost = full === '' ? '' : depreciate(Number(full) || 0, mo.life ? mo.age : null, mo.life);
}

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

  useEffect(() => {
    document.getElementById(`tab-${idx}`)?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [idx]);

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
      it.moveOut = { ...emptyMoveOut(), photos: it.moveOut.photos, receipts: it.moveOut.receipts || [], status: 'ok', at: Date.now() };
    });

  const markRoomOk = (room) =>
    upd((u) => {
      const r = u.rooms.find((x) => x.id === room.id);
      r.roomOk = true;
      r.items.forEach((it) => {
        if (!it.moveOut.status) it.moveOut = { ...emptyMoveOut(), status: 'ok', at: Date.now() };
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
        at: Date.now(),
      };
      if (!keepPrice) applyPrice(it.moveOut, p);
      u.rooms.find((r) => r.id === room.id).roomOk = false;
    });
    setBaseIdx(0);
    setSheet({ roomId: room.id, itemId: item.id });
  };

  const toggleTag = (tag) =>
    upd((u) => {
      const it = findItem(u, sheet.roomId, sheet.itemId);
      const has = it.moveOut.tags.includes(tag);
      it.moveOut.tags = has ? it.moveOut.tags.filter((x) => x !== tag) : [...it.moveOut.tags, tag];
      if (!has) {
        // 1-tap tag auto-selects the matching Price Book entry
        const pid = tag === 'Trash/Cleaning Required' ? 'pb_clean' : tag === 'Missing Item' ? it.priceMissing : it.priceDamaged;
        const p = book.find((x) => x.id === pid);
        if (p) applyPrice(it.moveOut, p);
        if (tag === 'Missing Item') it.moveOut.status = 'missing';
      }
    });

  useCompletionCheer(unit.rooms.filter((r) => r.roomOk || (r.items.length && r.items.every((x) => x.moveOut.status))).map((r) => r.id));

  const finish = () => {
    celebrate({ big: true });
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

  const roomsDone = unit.rooms.filter((r) => r.roomOk || r.items.every((x) => x.moveOut.status)).length;

  return (
    <Screen
      title={t('Move-out walkthrough')}
      subtitle={`${tn(ls.deductions.length, '{n} deduction', '{n} deductions')} · ${money(ls.total)}`}
      back={`landlord/${unit.id}`}
      right={<Timer startedAt={unit.moveOut.startedAt} stoppedAt={unit.moveOut.completedAt} />}
      footer={
        <>
          <Btn variant="secondary" className="w-14 shrink-0 px-0" onClick={() => scrollTo(Math.max(0, idx - 1))} disabled={idx === 0} aria-label={t('Previous room')}>
            <ChevronLeft size={20} />
          </Btn>
          {last ? (
            <Btn className="flex-1" onClick={finish}>
              {t('Finish and build packet')}
            </Btn>
          ) : (
            <Btn className="flex-1" onClick={() => scrollTo(idx + 1)}>
              {t(unit.rooms[idx + 1]?.name || '')} <ChevronRight size={18} />
            </Btn>
          )}
        </>
      }
    >
      <CameraInput
        ref={camera}
        meta={() => ({ address: unit.address, label: `Move-out · ${target.current?.label || ''}` })}
        onCaptured={(photos) => {
          const tg = target.current;
          if (tg) upd((u) => findItem(u, tg.roomId, tg.itemId).moveOut.photos.push(...photos));
        }}
      />

      <nav className="no-scrollbar -mx-4 mb-1 flex gap-1 overflow-x-auto px-3" aria-label={t('Rooms')}>
        {unit.rooms.map((r, i) => {
          const done = r.roomOk || r.items.every((x) => x.moveOut.status);
          const n = r.items.filter((x) => x.moveOut.status === 'damaged' || x.moveOut.status === 'missing').length;
          return (
            <button
              id={`tab-${i}`}
              key={r.id}
              onClick={() => scrollTo(i)}
              className={cx(
                'flex min-h-12 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm transition-colors',
                i === idx ? 'bg-white/[0.08] font-medium text-zinc-50' : 'text-zinc-500'
              )}
            >
              {done ? <Check size={14} className="pop-in text-emerald-400" strokeWidth={2.5} /> : <RoomIcon room={r} size={14} className="opacity-70" />}
              {t(r.name)}
              {n > 0 && <span className="tabular text-xs text-red-400">{n}</span>}
            </button>
          );
        })}
      </nav>
      <Progress className="mb-1" value={(roomsDone / unit.rooms.length) * 100} />
      <div className="mb-4 flex justify-end">
        <Explain label={t('OK, damaged or missing?')} title={t('How to mark items')}>
          <OptionList rows={STATUS_EXAMPLES.landlord} />
          <p className="mt-5 text-sm leading-relaxed text-zinc-400">{t('Compare with the move-in photo shown next to each item. Normal wear and tear counts as OK.')}</p>
        </Explain>
      </div>

      <div ref={scroller} onScroll={onScroll} className="snap-x-mandatory -mx-4 flex items-start overflow-x-auto">
        {unit.rooms.map((room) => {
          const allDone = room.roomOk || room.items.every((x) => x.moveOut.status);
          const roomTotal = room.items.reduce((sum, i) => sum + (i.moveOut.status === 'damaged' || i.moveOut.status === 'missing' ? Number(i.moveOut.cost) || 0 : 0), 0);
          return (
            <section key={room.id} className="w-full shrink-0 snap-center px-4" aria-label={t(room.name)}>
              <RoomHeader
                room={room}
                done={room.items.filter((x) => x.moveOut.status).length}
                complete={allDone}
                right={roomTotal > 0 ? <span className="tabular text-sm text-red-300">{money(roomTotal)}</span> : undefined}
              />
              <Btn variant={allDone ? 'good' : 'primary'} className="mb-4 w-full" icon={Check} onClick={() => markRoomOk(room)}>
                {allDone ? t('Room complete') : t('Mark room OK')}
              </Btn>
              <div className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl bg-zinc-900/70 ring-1 ring-inset ring-white/[0.06]">
                {room.items.map((item) => {
                  const s = item.moveOut.status;
                  const flagged = s === 'damaged' || s === 'missing';
                  return (
                    <div key={item.id} className="p-4">
                      <div className="mb-3 flex items-center gap-3">
                        {item.moveIn.photos[0] ? (
                          <Photo id={item.moveIn.photos[0].id} className="h-10 w-10 shrink-0 rounded-lg" />
                        ) : (
                          <div className="h-10 w-10 shrink-0 rounded-lg bg-white/[0.04]" title={t('No move-in photo')} />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-[15px] font-medium leading-snug tracking-tight">{t(item.name)}</div>
                          {itemExample(item.name) && <div className="mt-0.5 text-[13px] leading-snug text-zinc-500">{itemExample(item.name)}</div>}
                        </div>
                        <SampleButton kind={itemSample(item.name)} item={item.name} mode="damage" />
                      </div>
                      <Segmented
                        value={s}
                        onChange={(v) => (v === 'ok' ? markOk(room, item) : flag(room, item, v))}
                        options={[
                          { value: 'ok', label: t('OK'), tone: 'good' },
                          { value: 'damaged', label: t('Damaged'), tone: 'danger' },
                          { value: 'missing', label: t('Missing'), tone: 'issue' },
                        ]}
                      />
                      {flagged && (
                        <button
                          onClick={() => setSheet({ roomId: room.id, itemId: item.id })}
                          className="mt-2 flex min-h-12 w-full items-center gap-3 rounded-xl bg-white/[0.03] px-3 text-left ring-1 ring-inset ring-white/[0.06] active:bg-white/[0.06]"
                        >
                          <div className="min-w-0 flex-1 truncate text-sm text-zinc-400">
                            {item.moveOut.tags.map((tag) => t(tag)).join(', ') || t('No tags')} · {tn(item.moveOut.photos.length, '{n} photo', '{n} photos')}
                          </div>
                          <span className="tabular text-sm font-medium text-zinc-100">{money(item.moveOut.cost)}</span>
                          <ChevronRight size={16} className="text-zinc-600" />
                        </button>
                      )}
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
        subtitle={sRoom ? `${t(sRoom.name)} · ${sItem?.moveOut.status === 'missing' ? t('Missing') : t('Damaged')}` : ''}
        title={sItem ? t(sItem.name) : ''}
        footer={
          sItem && (
            <Btn className="flex-1" onClick={() => setSheet(null)}>
              {t('Save deduction · {amount}', { amount: money(sItem.moveOut.cost) })}
            </Btn>
          )
        }
      >
        {sItem && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-medium text-zinc-300">{t('Move-in')}</span>
                  {basePhotos.length > 1 && (
                    <button className="min-h-8 px-1 text-zinc-500" onClick={() => setBaseIdx((baseIdx + 1) % basePhotos.length)}>
                      {(baseIdx % basePhotos.length) + 1}/{basePhotos.length} →
                    </button>
                  )}
                </div>
                {base ? (
                  <>
                    <Photo id={base.id} className="aspect-[4/3]" onClick={() => setLightbox(base.id)} />
                    <div className="mt-1.5 font-mono text-[10px] text-zinc-500">{fmtStamp(base.ts)}</div>
                  </>
                ) : (
                  <div className="grid aspect-[4/3] place-items-center rounded-xl p-3 text-center text-xs text-zinc-600 ring-1 ring-inset ring-white/[0.06]">
                    {t('No move-in photo')}
                  </div>
                )}
              </div>
              <div>
                <div className="mb-1.5 text-xs font-medium text-zinc-300">{t('Now')}</div>
                {sItem.moveOut.photos.length > 0 ? (
                  <>
                    <Photo id={sItem.moveOut.photos.at(-1).id} className="aspect-[4/3]" onClick={() => setLightbox(sItem.moveOut.photos.at(-1).id)} />
                    <div className="mt-1.5 font-mono text-[10px] text-zinc-500">{fmtStamp(sItem.moveOut.photos.at(-1).ts)}</div>
                  </>
                ) : (
                  <button
                    onClick={() => {
                      target.current = { roomId: sRoom.id, itemId: sItem.id, label: `${sRoom.name} — ${sItem.name}` };
                      camera.current?.open();
                    }}
                    className="grid aspect-[4/3] w-full place-items-center rounded-xl bg-[var(--brand)] text-[var(--brand-ink)] press"
                  >
                    <span className="flex flex-col items-center gap-1.5 text-sm font-medium">
                      <Camera size={22} /> {t('Open camera')}
                    </span>
                  </button>
                )}
              </div>
            </div>
            {sItem.moveOut.photos.length > 0 && (
              <div className="no-scrollbar -mt-3 flex items-center gap-2 overflow-x-auto">
                {sItem.moveOut.photos.map((p) => (
                  <div key={p.id} className="relative shrink-0 pr-1 pt-1">
                    <Photo id={p.id} className="h-14 w-16" onClick={() => setLightbox(p.id)} />
                    <button
                      onClick={async () => {
                        await deletePhoto(p.id);
                        upd((u) => {
                          const it = findItem(u, sRoom.id, sItem.id);
                          it.moveOut.photos = it.moveOut.photos.filter((x) => x.id !== p.id);
                        });
                      }}
                      className="absolute -right-0.5 -top-0.5 grid h-6 w-6 place-items-center rounded-full bg-zinc-700 text-zinc-200 ring-2 ring-zinc-900"
                      aria-label={t('Remove photo')}
                    >
                      <X size={11} />
                    </button>
                  </div>
                ))}
                <button
                  onClick={() => {
                    target.current = { roomId: sRoom.id, itemId: sItem.id, label: `${sRoom.name} — ${sItem.name}` };
                    camera.current?.open();
                  }}
                  className="grid h-14 w-14 shrink-0 place-items-center rounded-xl text-zinc-400 ring-1 ring-inset ring-white/12"
                  aria-label={t('Add photo')}
                >
                  <Plus size={18} />
                </button>
              </div>
            )}

            <div>
              <div className="mb-1 flex items-center justify-between">
                <span className="text-[13px] font-medium text-zinc-400">{t('Finding')}</span>
                <Explain label={t('Examples')} title={t('What each finding means')}>
                  <OptionList rows={Object.entries(LANDLORD_TAG_EXAMPLES)} />
                </Explain>
              </div>
              <div className="flex flex-wrap gap-2">
                {LANDLORD_TAGS.map((tag) => (
                  <Chip key={tag} tone="danger" active={sItem.moveOut.tags.includes(tag)} onClick={() => toggleTag(tag)}>
                    {t(tag)}
                  </Chip>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-2 text-[13px] font-medium text-zinc-400">{t('Charge')}</div>
              <div className="overflow-hidden rounded-xl bg-zinc-950/60 ring-1 ring-inset ring-white/10">
                <select
                  value={sItem.moveOut.priceId || ''}
                  onChange={(e) =>
                    upd((u) => {
                      const it = findItem(u, sRoom.id, sItem.id);
                      const p = priceOf(e.target.value);
                      if (p) applyPrice(it.moveOut, p);
                      else it.moveOut.priceId = null;
                    })
                  }
                  className="h-12 w-full border-b border-white/[0.06] bg-transparent px-3.5 text-[15px] text-zinc-100 focus:outline-none"
                  aria-label={t('Price book item')}
                >
                  <option value="">{t('Custom charge')}</option>
                  {book.map((p) => (
                    <option key={p.id} value={p.id}>
                      {t(p.label)} — {money(p.cost)}
                    </option>
                  ))}
                </select>
                {(() => {
                  const mo = sItem.moveOut;
                  const full = mo.fullCost === undefined ? mo.cost : mo.fullCost;
                  const set = (k, v) =>
                    upd((u) => {
                      const m = findItem(u, sRoom.id, sItem.id).moveOut;
                      if (m.fullCost === undefined) m.fullCost = Number(m.cost) || 0;
                      m[k] = v;
                      recalc(m);
                    });
                  const num = (v) => (v === '' ? '' : Number(v));
                  const depreciated = mo.life && mo.age !== null && mo.age !== '' && mo.age !== undefined;
                  return (
                    <>
                      <label className="flex h-14 items-center border-b border-white/[0.06] px-3.5">
                        <span className="flex-1 text-sm text-zinc-500">{depreciated ? t('Full replacement cost') : t('Amount')}</span>
                        <span className={depreciated ? 'text-zinc-500' : 'text-xl text-zinc-500'}>$</span>
                        <input
                          type="number"
                          inputMode="decimal"
                          min="0"
                          value={full}
                          onChange={(e) => set('fullCost', num(e.target.value))}
                          className={cx(
                            'tabular w-28 bg-transparent text-right tracking-tight focus:outline-none',
                            depreciated ? 'text-[15px] text-zinc-300' : 'text-2xl font-semibold text-zinc-50'
                          )}
                          aria-label={depreciated ? t('Full replacement cost') : t('Deduction amount')}
                        />
                      </label>
                      <div className="grid grid-cols-2 divide-x divide-white/[0.06]">
                        <label className="flex h-12 items-center px-3.5">
                          <span className="flex-1 text-sm text-zinc-500">{t('Age')}</span>
                          <input
                            type="number"
                            inputMode="decimal"
                            min="0"
                            step="0.5"
                            placeholder="—"
                            value={mo.age ?? ''}
                            onChange={(e) => set('age', e.target.value === '' ? null : Number(e.target.value))}
                            className="tabular w-14 bg-transparent text-right text-[15px] text-zinc-100 placeholder:text-zinc-600 focus:outline-none"
                            aria-label={t('Age of the item in years')}
                          />
                          <span className="pl-1 text-xs text-zinc-500">{t('yr')}</span>
                        </label>
                        <label className="flex h-12 items-center px-3.5">
                          <span className="flex flex-1 items-center text-sm text-zinc-500">
                            {t('Useful life')} <Explain term="depreciation" size={14} className="h-7 w-7" />
                          </span>
                          <input
                            type="number"
                            inputMode="numeric"
                            min="1"
                            placeholder="—"
                            value={mo.life ?? ''}
                            onChange={(e) => set('life', e.target.value === '' ? null : Number(e.target.value))}
                            className="tabular w-14 bg-transparent text-right text-[15px] text-zinc-100 placeholder:text-zinc-600 focus:outline-none"
                            aria-label={t('Useful life in years')}
                          />
                          <span className="pl-1 text-xs text-zinc-500">{t('yr')}</span>
                        </label>
                      </div>
                      {depreciated && (
                        <div className="flex h-14 items-center border-t border-white/[0.06] px-3.5">
                          <span className="flex-1 text-sm text-zinc-500">
                            {t('Charged · {pct}% of life left', { pct: Math.max(0, Math.round((1 - mo.age / mo.life) * 100)) })}
                          </span>
                          <span className="tabular text-2xl font-semibold tracking-tight text-zinc-50">{money(mo.cost)}</span>
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            </div>

            {sItem.moveOut.life ? (
              <p className="-mt-3 text-xs leading-relaxed text-zinc-500">
                {t('Enter how old the {item} was. Charging a tenant full price for something near the end of its life is the most common reason deductions are reduced.', { item: t(sItem.name).toLowerCase() })}
              </p>
            ) : null}

            <div>
              <div className="mb-2 text-[13px] font-medium text-zinc-400">{t('Note')}</div>
              <VoiceNote
                value={sItem.moveOut.note}
                onChange={(v) => upd((u) => (findItem(u, sRoom.id, sItem.id).moveOut.note = v))}
                placeholder={t('Tap the mic and describe it')}
              />
            </div>

            <Receipts docs={sItem.moveOut.receipts} onChange={(docs) => upd((u) => (findItem(u, sRoom.id, sItem.id).moveOut.receipts = docs))} />

            <button
              onClick={() => {
                markOk(sRoom, sItem);
                setSheet(null);
              }}
              className="min-h-12 text-sm text-zinc-500 active:text-zinc-300"
            >
              {t('No charge, mark as OK')}
            </button>
          </div>
        )}
      </BottomSheet>
      <Lightbox id={lightbox} onClose={() => setLightbox(null)} />
    </Screen>
  );
}
