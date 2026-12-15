import { useRef, useState } from 'react';
import { Camera, Check, Plus, X } from 'lucide-react';
import { go, renterStats } from '../lib/store';
import { useApt } from './hooks';
import { Btn, CameraInput, Field, Group, Lightbox, Photo, Progress, Screen, SectionTitle, cx } from '../components/ui';
import { EXIT_SHOTS, fmtDate, fmtStamp, todayISO } from '../lib/templates';
import InterestCard from '../components/InterestCard';
import { lawFor, stateDeadline } from '../lib/stateLaws';
import { stateFromAddress } from '../lib/address';
import { StateRuleCard } from '../components/StateRule';
import { celebrate } from '../lib/celebrate';
import Explain from '../components/Explain';
import AddressField from '../components/AddressField';
import { GoodSampleButton } from '../components/Samples';
import { EXIT_SAMPLES } from '../lib/examples';
import { deletePhoto } from '../lib/photos';
import { t } from '../lib/i18n';

export default function MoveOutMode({ apt }) {
  const upd = useApt(apt.id);
  const camera = useRef(null);
  const slot = useRef(null);
  const [lightbox, setLightbox] = useState(null);
  const { issues } = renterStats(apt);
  const shots = apt.moveOut.shots || {};
  const ack = apt.moveOut.acknowledged || {};
  const doneShots = EXIT_SHOTS.filter((s) => shots[s.key]?.length).length;

  const roomOf = (itemId) => apt.rooms.find((r) => r.items.some((i) => i.id === itemId));

  const snap = (s) => {
    slot.current = s;
    camera.current?.open();
  };

  const finish = () => {
    upd((a) => {
      a.moveOut.completedAt = Date.now();
      if (!a.moveOut.date) a.moveOut.date = new Date().toISOString().slice(0, 10);
    });
    go(`renter/${apt.id}/report/moveout`);
  };

  return (
    <Screen
      title={t('Clean exit')}
      subtitle={t('{done} of {total} proof shots', { done: doneShots, total: EXIT_SHOTS.length })}
      back={`renter/${apt.id}`}
      footer={
        <Btn className="flex-1" onClick={finish} disabled={doneShots === 0}>
          {doneShots === 0 ? t('Take at least one proof photo') : t('Finish and create exit report')}
        </Btn>
      }
    >
      <CameraInput
        ref={camera}
        meta={() => ({ address: apt.fullAddress, label: `Move-out · ${slot.current?.label || ''}` })}
        onCaptured={(photos) => {
          const s = slot.current;
          if (!s) return;
          if (s.itemId)
            return upd((a) => {
              const it = a.rooms.flatMap((r) => r.items).find((i) => i.id === s.itemId);
              it.moveOutPhotos = [...(it.moveOutPhotos || []), ...photos.map(({ id, ts, hash }) => ({ id, ts, hash }))].slice(-3);
            });
          upd((a) => {
            a.moveOut.shots = a.moveOut.shots || {};
            a.moveOut.shots[s.key] = [...(a.moveOut.shots[s.key] || []), ...photos].slice(0, 3);
          });
        }}
      />

      {/* 1. Pre-existing */}
      <section className="mb-10">
        <SectionTitle meta={t('{done}/{total} reviewed', { done: Object.values(ack).filter(Boolean).length, total: issues.length })}>{t('Leave these alone')}</SectionTitle>
        <p className="-mt-1 mb-4 text-sm leading-relaxed text-zinc-400">
          {t('You documented these at move-in. Don’t repair them yourself. Fixing them can erase your proof, and you aren’t responsible for them. Take a move-out photo of each from the same angle, so your report shows them side by side.')}
        </p>
        {issues.length === 0 ? (
          <div className="rounded-2xl px-4 py-6 text-center text-sm text-zinc-500 ring-1 ring-inset ring-white/[0.06]">{t('Nothing was flagged at move-in.')}</div>
        ) : (
          <div className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl bg-zinc-900/70 ring-1 ring-inset ring-white/[0.06]">
            {issues.map((it) => (
              <div key={it.id} className="flex items-center gap-3 p-3">
                {it.photos[0] ? (
                  <Photo id={it.photos[0].id} className="h-16 w-16 shrink-0" onClick={() => setLightbox(it.photos[0].id)} />
                ) : (
                  <div className="h-16 w-16 shrink-0 rounded-xl bg-white/[0.04]" />
                )}
                {it.moveOutPhotos?.length ? (
                  <Photo id={it.moveOutPhotos.at(-1).id} className="h-16 w-16 shrink-0" onClick={() => setLightbox(it.moveOutPhotos.at(-1).id)} />
                ) : (
                  <button
                    onClick={() => snap({ itemId: it.id, label: it.name })}
                    className="press grid h-16 w-16 shrink-0 place-items-center rounded-xl border border-dashed border-white/20 text-zinc-400"
                    aria-label={t('Take a move-out photo of {item}', { item: t(it.name) })}
                  >
                    <Camera size={18} />
                  </button>
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-xs text-zinc-500">{t(roomOf(it.id)?.name || '')}</div>
                  <div className={cx('text-sm font-medium leading-snug', ack[it.id] && 'text-zinc-400')}>{t(it.name)}</div>
                  <div className="mt-0.5 font-mono text-[11px] text-zinc-500">{fmtStamp(it.photos[0]?.ts || it.markedAt)}</div>
                </div>
                <button
                  onClick={() => upd((a) => (a.moveOut.acknowledged = { ...(a.moveOut.acknowledged || {}), [it.id]: !ack[it.id] }))}
                  className={cx(
                    'grid h-12 w-12 shrink-0 place-items-center rounded-full ring-1 ring-inset transition',
                    ack[it.id] ? 'bg-[var(--brand)] text-[var(--brand-ink)] ring-[var(--brand)]' : 'text-zinc-500 ring-white/12'
                  )}
                  aria-label={t('Mark {item} as reviewed', { item: t(it.name) })}
                  aria-pressed={!!ack[it.id]}
                >
                  <Check size={18} strokeWidth={2.5} />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 2. Details */}
      <section className="mb-10 space-y-4">
        <SectionTitle>{t('Move-out details')}</SectionTitle>
        <Field label={t('Move-out date')} type="date" value={apt.moveOut.date || ''} onChange={(e) => upd((a) => (a.moveOut.date = e.target.value))} />
        <AddressField
          label={t('Forwarding address')}
          placeholder={t('Where your deposit should be mailed')}
          value={apt.moveOut.forwardingAddress || ''}
          onChange={(v) => upd((a) => (a.moveOut.forwardingAddress = v))}
        />
        {(() => {
          const code = apt.state || stateFromAddress(apt.address);
          const law = lawFor(code);
          if (!law) return null;
          return (
            <>
              {apt.moveOut.date && (
                <p className="px-1 text-sm text-zinc-300">
                  {t('Deposit or itemized list due by')} <span className="font-semibold text-zinc-50">{fmtDate(stateDeadline(apt.moveOut.date, law))}</span>.
                </p>
              )}
              <StateRuleCard code={code} audience="renter" />
              <InterestCard rec={apt} code={code} start={apt.leaseStart} end={apt.moveOut.date || todayISO()} onChange={(v) => upd((a) => (a.interest = v))} />
              {apt.moveOut.date && (
                <label className="flex min-h-12 items-center gap-3 px-1 text-sm text-zinc-300">
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-emerald-500"
                    checked={!!apt.depositReturnedAt}
                    onChange={(e) => {
                      upd((a) => (a.depositReturnedAt = e.target.checked ? Date.now() : null));
                      if (e.target.checked) celebrate({ big: true });
                    }}
                  />
                  {t('Deposit or itemized list received')}{apt.depositReturnedAt ? ` · ${fmtStamp(apt.depositReturnedAt)}` : ''}
                </label>
              )}
            </>
          );
        })()}
      </section>

      {/* 3. Proof shots */}
      <section>
        <SectionTitle meta={`${doneShots}/${EXIT_SHOTS.length}`}>
          {t('Left clean and intact')} <Explain term="cleanExit" />
        </SectionTitle>
        <Progress className="mb-4" value={(doneShots / EXIT_SHOTS.length) * 100} tone="bg-emerald-400" />
        <Group>
          {EXIT_SHOTS.map((s) => {
            const list = shots[s.key] || [];
            return (
              <div key={s.key} className="p-3 pl-4">
                <div className="flex min-h-12 items-center gap-3">
                  <span className={cx('grid h-5 w-5 shrink-0 place-items-center rounded-full', list.length ? 'bg-emerald-400 text-zinc-950' : 'ring-1 ring-inset ring-white/15')}>
                    {list.length > 0 && <Check size={12} strokeWidth={3} />}
                  </span>
                  <div className={cx('flex-1 text-sm', list.length ? 'text-zinc-300' : 'font-medium text-zinc-100')}>{t(s.label)}</div>
                  <GoodSampleButton kind={EXIT_SAMPLES[s.key]} label={t(s.label)} />
                  {list.length < 3 && (
                    <Btn variant={list.length ? 'ghost' : 'secondary'} className="px-3" onClick={() => snap(s)} aria-label={t('Photo: {label}', { label: t(s.label) })}>
                      {list.length ? <Plus size={18} /> : <Camera size={18} />}
                    </Btn>
                  )}
                </div>
                {list.length > 0 && (
                  <div className="mt-2 flex gap-2 pl-8">
                    {list.map((p) => (
                      <div key={p.id} className="relative">
                        <Photo id={p.id} className="h-16 w-20" onClick={() => setLightbox(p.id)} />
                        {!apt.moveOut.sentAt && (
                          <button
                            onClick={async () => {
                              await deletePhoto(p.id);
                              upd((a) => (a.moveOut.shots[s.key] = a.moveOut.shots[s.key].filter((x) => x.id !== p.id)));
                            }}
                            className="absolute -right-1.5 -top-1.5 grid h-7 w-7 place-items-center rounded-full bg-zinc-800 text-zinc-300 ring-2 ring-zinc-900"
                            aria-label={t('Remove photo')}
                          >
                            <X size={12} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </Group>
      </section>
      <Lightbox id={lightbox} onClose={() => setLightbox(null)} />
    </Screen>
  );
}
