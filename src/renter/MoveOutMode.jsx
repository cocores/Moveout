import { useRef, useState } from 'react';
import { Ban, Camera, Check, CheckCircle2, FileText, ShieldAlert, X } from 'lucide-react';
import { go, renterStats } from '../lib/store';
import { useApt } from './hooks';
import { Btn, CameraInput, Card, Field, Lightbox, Photo, Progress, Screen, cx } from '../components/ui';
import { EXIT_SHOTS, fmtStamp } from '../lib/templates';
import { deletePhoto } from '../lib/photos';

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
      title="Move-Out: Clean Exit"
      subtitle={apt.fullAddress}
      back={`renter/${apt.id}`}
      footer={
        <Btn big className="flex-1" icon={FileText} onClick={finish} disabled={doneShots === 0}>
          {doneShots === 0 ? 'Snap at least 1 proof photo' : 'Finish & Create Exit Report'}
        </Btn>
      }
    >
      <CameraInput
        ref={camera}
        meta={() => ({ address: apt.fullAddress, label: `MOVE-OUT • ${slot.current?.label || ''}` })}
        onCaptured={(photos) => {
          const s = slot.current;
          if (!s) return;
          upd((a) => {
            a.moveOut.shots = a.moveOut.shots || {};
            a.moveOut.shots[s.key] = [...(a.moveOut.shots[s.key] || []), ...photos].slice(0, 3);
          });
        }}
      />

      {/* Section 1: pre-existing */}
      <section className="mb-6">
        <div className="mb-2 flex items-center gap-2">
          <ShieldAlert className="text-orange-400" />
          <h2 className="text-xl font-black">Don’t fix these. Don’t pay for these.</h2>
        </div>
        <p className="mb-3 text-sm text-slate-400">
          These {issues.length} items were documented as pre-existing on move-in. Repairing them yourself can erase your proof — leave them as-is.
        </p>
        {issues.length === 0 && <Card className="text-sm text-slate-400">No pre-existing issues were flagged at move-in.</Card>}
        <div className="space-y-2">
          {issues.map((it) => (
            <Card key={it.id} className={cx('flex gap-3 p-3', ack[it.id] && 'border-emerald-700')}>
              {it.photos[0] ? (
                <Photo id={it.photos[0].id} className="h-20 w-20 shrink-0" onClick={() => setLightbox(it.photos[0].id)} />
              ) : (
                <div className="grid h-20 w-20 shrink-0 place-items-center rounded-xl bg-slate-800 text-xs text-slate-500">no photo</div>
              )}
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold uppercase text-slate-500">{roomOf(it.id)?.name}</div>
                <div className="font-bold leading-snug">{it.name}</div>
                <div className="text-xs text-orange-300">{it.tags.join(' · ')}</div>
                <div className="font-mono text-[10px] text-slate-500">Proof dated {fmtStamp(it.photos[0]?.ts || it.markedAt)}</div>
              </div>
              <button
                onClick={() => upd((a) => (a.moveOut.acknowledged = { ...(a.moveOut.acknowledged || {}), [it.id]: !ack[it.id] }))}
                className={cx('grid h-12 w-12 shrink-0 place-items-center self-center rounded-xl border-2', ack[it.id] ? 'border-emerald-500 bg-emerald-500 text-slate-950' : 'border-slate-600 text-slate-400')}
                aria-label="Mark as reviewed"
                aria-pressed={!!ack[it.id]}
              >
                {ack[it.id] ? <Check /> : <Ban size={20} />}
              </button>
            </Card>
          ))}
        </div>
      </section>

      {/* Section 2: details */}
      <section className="mb-6 space-y-3">
        <h2 className="text-xl font-black">Move-out details</h2>
        <Field label="Move-out date" type="date" value={apt.moveOut.date || ''} onChange={(e) => upd((a) => (a.moveOut.date = e.target.value))} />
        <Field
          label="Forwarding address (for your deposit check)"
          placeholder="Where should the refund be mailed?"
          value={apt.moveOut.forwardingAddress || ''}
          onChange={(e) => upd((a) => (a.moveOut.forwardingAddress = e.target.value))}
        />
      </section>

      {/* Section 3: proof shots */}
      <section>
        <div className="mb-1 flex items-center gap-2">
          <CheckCircle2 className="text-emerald-400" />
          <h2 className="flex-1 text-xl font-black">“Left Clean & Intact” proof</h2>
          <span className="text-sm font-bold text-slate-400">
            {doneShots}/{EXIT_SHOTS.length}
          </span>
        </div>
        <div className="mb-3">
          <Progress value={(doneShots / EXIT_SHOTS.length) * 100} tone="bg-emerald-500" />
        </div>
        <div className="space-y-2">
          {EXIT_SHOTS.map((s) => {
            const list = shots[s.key] || [];
            return (
              <Card key={s.key} className={cx('p-3', list.length && 'border-emerald-700')}>
                <div className="flex items-center gap-3">
                  <div className={cx('grid h-8 w-8 shrink-0 place-items-center rounded-full', list.length ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-500')}>
                    <Check size={18} />
                  </div>
                  <div className="flex-1 font-bold leading-snug">{s.label}</div>
                  {list.length < 3 && (
                    <Btn variant={list.length ? 'ghost' : 'good'} icon={Camera} onClick={() => snap(s)}>
                      {list.length ? 'More' : 'Snap'}
                    </Btn>
                  )}
                </div>
                {list.length > 0 && (
                  <div className="mt-2 flex gap-2">
                    {list.map((p) => (
                      <div key={p.id} className="relative">
                        <Photo id={p.id} className="h-20 w-24" onClick={() => setLightbox(p.id)} />
                        {!apt.moveOut.sentAt && (
                          <button
                            onClick={async () => {
                              await deletePhoto(p.id);
                              upd((a) => (a.moveOut.shots[s.key] = a.moveOut.shots[s.key].filter((x) => x.id !== p.id)));
                            }}
                            className="absolute right-1 top-1 grid h-8 w-8 place-items-center rounded-full bg-black/70"
                            aria-label="Remove photo"
                          >
                            <X size={16} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      </section>
      <Lightbox id={lightbox} onClose={() => setLightbox(null)} />
    </Screen>
  );
}
