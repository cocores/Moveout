import { useEffect, useRef, useState } from 'react';
import { Camera, Check, ChevronLeft, ChevronRight, CircleAlert, Plus, X } from 'lucide-react';
import { go } from '../lib/store';
import { useApt } from './hooks';
import { BottomSheet, Btn, CameraInput, Chip, Lightbox, Photo, Progress, Screen, Segmented, Timer, VoiceNote, cx } from '../components/ui';
import { RENTER_TAGS } from '../lib/templates';
import { RENTER_TAG_EXAMPLES, STATUS_EXAMPLES, itemExample, itemSample } from '../lib/examples';
import Explain, { OptionList } from '../components/Explain';
import { deletePhoto } from '../lib/photos';
import RoomIcon, { RoomHeader } from '../components/RoomIcon';
import SampleButton from '../components/Samples';
import { celebrate, useCompletionCheer } from '../lib/celebrate';
import { t, tn } from '../lib/i18n';

const MAX_PHOTOS = 3;

export default function MoveInWalkthrough({ apt }) {
  const upd = useApt(apt.id);
  const scroller = useRef(null);
  const camera = useRef(null);
  const target = useRef(null); // {roomId, itemId, label}
  const [idx, setIdx] = useState(0);
  const [sheet, setSheet] = useState(null); // {roomId, itemId}
  const [lightbox, setLightbox] = useState(null);
  const locked = !!apt.moveIn.sentAt;

  useEffect(() => {
    if (!apt.moveIn.startedAt && !apt.moveIn.completedAt) upd((a) => (a.moveIn.startedAt = Date.now()));
  }, [apt.moveIn.startedAt, apt.moveIn.completedAt, upd]);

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
    // Open the camera immediately (must happen inside the tap handler on mobile browsers).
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

  useCompletionCheer(apt.rooms.filter((r) => r.items.length && r.items.every((i) => i.status)).map((r) => r.id));

  const finish = () => {
    celebrate({ big: true });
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
      title={t('Move-in walkthrough')}
      subtitle={t('{done} of {total} checked', { done, total: allItems.length })}
      back={`renter/${apt.id}`}
      right={<Timer startedAt={apt.moveIn.startedAt} stoppedAt={apt.moveIn.completedAt} />}
      footer={
        <>
          <Btn variant="secondary" className="w-14 shrink-0 px-0" onClick={() => scrollTo(Math.max(0, idx - 1))} disabled={idx === 0} aria-label={t('Previous room')}>
            <ChevronLeft size={20} />
          </Btn>
          {last ? (
            <Btn className="flex-1" onClick={finish}>
              {unchecked ? t('Finish · {n} unchecked', { n: unchecked }) : t('Finish and create report')}
            </Btn>
          ) : (
            <Btn className="flex-1" onClick={() => scrollTo(idx + 1)}>
              {t(apt.rooms[idx + 1]?.name || '')} <ChevronRight size={18} />
            </Btn>
          )}
        </>
      }
    >
      <CameraInput
        ref={camera}
        meta={() => ({ address: apt.fullAddress, label: `Move-in · ${target.current?.label || ''}` })}
        onCaptured={(photos) => {
          const tg = target.current;
          if (!tg) return;
          upd((a) => {
            const it = findItem(a, tg.roomId, tg.itemId);
            it.photos = [...it.photos, ...photos].slice(0, MAX_PHOTOS);
          });
        }}
      />

      {locked && (
        <div className="mb-4 rounded-xl bg-white/[0.04] px-4 py-3 text-sm text-zinc-400 ring-1 ring-inset ring-white/[0.06]">
          {t('This report was sent to your landlord. You can add photos, but existing proof can’t be deleted.')}
        </div>
      )}

      {/* Room tabs */}
      <nav className="no-scrollbar -mx-4 mb-1 flex gap-1 overflow-x-auto px-3" aria-label={t('Rooms')}>
        {apt.rooms.map((r, i) => {
          const d = r.items.filter((x) => x.status).length;
          const iss = r.items.filter((x) => x.status === 'issue').length;
          const complete = d === r.items.length;
          return (
            <button
              id={`tab-${i}`}
              key={r.id}
              onClick={() => scrollTo(i)}
              className={cx(
                'relative flex min-h-12 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm transition-colors',
                i === idx ? 'bg-white/[0.08] font-medium text-zinc-50' : 'text-zinc-500'
              )}
            >
              {complete ? <Check size={14} className="pop-in text-emerald-400" strokeWidth={2.5} /> : <RoomIcon room={r} size={14} className="opacity-70" />}
              {t(r.name)}
              {iss > 0 && <span className="tabular text-xs text-amber-400">{iss}</span>}
            </button>
          );
        })}
      </nav>
      <Progress className="mb-1" value={(done / allItems.length) * 100} />
      <div className="mb-4 flex justify-end">
        <Explain label={t('How to mark items')} title={t('How to mark items')}>
          <OptionList rows={STATUS_EXAMPLES.renter} />
          <p className="mt-5 text-sm leading-relaxed text-zinc-400">{t('Each item shows examples of what to look for. Items marked “Often charged at move-out” are the ones landlords deduct for most.')}</p>
        </Explain>
      </div>

      <div ref={scroller} onScroll={onScroll} className="snap-x-mandatory -mx-4 flex items-start overflow-x-auto">
        {apt.rooms.map((room) => {
          const remaining = room.items.filter((i) => !i.status).length;
          const roomDone = room.items.length - remaining;
          return (
            <section key={room.id} className="w-full shrink-0 snap-center px-4" aria-label={t(room.name)}>
              <RoomHeader room={room} done={roomDone} />

              <div className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl bg-zinc-900/70 ring-1 ring-inset ring-white/[0.06]">
                {room.items.map((item) => (
                  <div key={item.id} className="p-4">
                    <div className="mb-3 flex items-start gap-3">
                      <div className="min-w-0 flex-1">
                      <div className="text-[15px] font-medium leading-snug tracking-tight">{t(item.name)}</div>
                      {itemExample(item.name) && <div className="mt-1 text-[13px] leading-snug text-zinc-500">{t(itemExample(item.name))}</div>}
                      {item.trap && !item.status && (
                        <div className="mt-1 flex items-start gap-1.5 text-[13px] leading-snug text-zinc-500">
                          <CircleAlert size={14} className="mt-[2px] shrink-0 text-amber-400/80" />
                          <span>
                            <span className="text-amber-300/90">{t('Often charged at move-out.')}</span> {t(item.tip || '')}
                            <Explain term="trap" size={14} className="-my-2 ml-0.5 h-7 w-7" />
                          </span>
                        </div>
                      )}
                      </div>
                      <SampleButton kind={itemSample(item.name)} item={item.name} />
                    </div>

                    {item.status === 'issue' ? (
                      <button
                        onClick={() => setSheet({ roomId: room.id, itemId: item.id })}
                        className="flex w-full items-center gap-3 rounded-xl bg-amber-400/[0.07] p-2 pr-3 text-left ring-1 ring-inset ring-amber-400/20 transition active:bg-amber-400/10"
                      >
                        <div className="flex -space-x-3">
                          {item.photos.slice(0, 3).map((p) => (
                            <Photo key={p.id} id={p.id} className="h-12 w-12 ring-2 ring-zinc-900" />
                          ))}
                          {item.photos.length === 0 && (
                            <div className="grid h-12 w-12 place-items-center rounded-xl bg-white/[0.04] text-amber-300/80">
                              <Camera size={18} />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-medium text-amber-200">{t('Pre-existing issue')}</div>
                          <div className="truncate text-xs text-zinc-400">
                            {item.tags.map((tag) => t(tag)).join(', ') || t('Add tags and a note')}
                            {item.photos.length ? ` · ${tn(item.photos.length, '{n} photo', '{n} photos')}` : ''}
                          </div>
                        </div>
                        <ChevronRight size={16} className="text-zinc-500" />
                      </button>
                    ) : (
                      <Segmented
                        value={item.status}
                        onChange={(v) => (v === 'good' ? setGood(room, item) : flagIssue(room, item))}
                        options={[
                          { value: 'good', label: t('Looks good'), icon: Check, tone: 'good' },
                          { value: 'issue', label: t('Pre-existing issue'), icon: Camera, tone: 'issue' },
                        ]}
                      />
                    )}
                  </div>
                ))}
              </div>

              {remaining > 0 && (
                <Btn variant="secondary" className="mt-3 w-full" icon={Check} onClick={() => allGood(room)}>
                  {t('Mark remaining {n} as good', { n: remaining })}
                </Btn>
              )}
            </section>
          );
        })}
      </div>

      <BottomSheet
        open={!!sheetItem}
        onClose={() => setSheet(null)}
        subtitle={sheetRoom ? t(sheetRoom.name) : undefined}
        title={sheetItem ? t(sheetItem.name) : ''}
        footer={
          sheetItem && (
            <Btn className="flex-1" onClick={() => setSheet(null)}>
              {t('Done')}
            </Btn>
          )
        }
      >
        {sheetItem && (
          <div className="space-y-6">
            <div>
              <div className="mb-2 flex items-baseline justify-between">
                <span className="text-[13px] font-medium text-zinc-400">{t('Photos')}</span>
                <span className="tabular text-xs text-zinc-500">
                  {t('{n}/{max} · stamped with date, time and address', { n: sheetItem.photos.length, max: MAX_PHOTOS })}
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
                        className="absolute right-1 top-1 grid h-8 w-8 place-items-center rounded-full bg-black/60 text-[#fff] backdrop-blur"
                        aria-label={t('Remove photo')}
                      >
                        <X size={14} />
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
                    className="grid aspect-square place-items-center rounded-xl text-zinc-400 ring-1 ring-inset ring-white/12 transition active:bg-white/5"
                  >
                    <span className="flex flex-col items-center gap-1.5 text-xs">
                      {sheetItem.photos.length ? <Plus size={20} /> : <Camera size={20} />}
                      {sheetItem.photos.length ? t('Add') : t('Take photo')}
                    </span>
                  </button>
                )}
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <span className="text-[13px] font-medium text-zinc-400">{t('What’s wrong')}</span>
                <Explain label={t('Examples')} title={t('What each tag means')}>
                  <OptionList rows={Object.entries(RENTER_TAG_EXAMPLES)} />
                </Explain>
              </div>
              <div className="flex flex-wrap gap-2">
                {RENTER_TAGS.map((tag) => (
                  <Chip
                    key={tag}
                    tone="issue"
                    active={sheetItem.tags.includes(tag)}
                    onClick={() =>
                      upd((a) => {
                        const it = findItem(a, sheet.roomId, sheet.itemId);
                        it.tags = it.tags.includes(tag) ? it.tags.filter((x) => x !== tag) : [...it.tags, tag];
                      })
                    }
                  >
                    {t(tag)}
                  </Chip>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-2 text-[13px] font-medium text-zinc-400">{t('Note')}</div>
              <VoiceNote
                value={sheetItem.note}
                onChange={(v) => upd((a) => (findItem(a, sheet.roomId, sheet.itemId).note = v))}
                placeholder={t('Tap the mic and describe it')}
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
                className="min-h-12 text-sm text-zinc-500 active:text-zinc-300"
              >
                {t('Never mind, it looks good')}
              </button>
            )}
          </div>
        )}
      </BottomSheet>
      <Lightbox id={lightbox} onClose={() => setLightbox(null)} />
    </Screen>
  );
}
