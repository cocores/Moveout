import { useRef, useState } from 'react';
import { Camera, CheckCircle2, Lock, PenLine } from 'lucide-react';
import { go, landlordStats } from '../lib/store';
import { Btn, CameraInput, Card, Chip, Field, Lightbox, Photo, Screen, cx } from '../components/ui';
import SignaturePad from '../components/SignaturePad';
import { fmtStamp } from '../lib/templates';
import { useUnit } from './hooks';

const CONDITIONS = ['Good condition.', 'Fair — minor wear.', 'Worn — noted at move-in.', 'New / just replaced.'];

export default function MoveInBaseline({ unit }) {
  const upd = useUnit(unit.id);
  const camera = useRef(null);
  const target = useRef(null);
  const [lightbox, setLightbox] = useState(null);
  const [sig, setSig] = useState(null);
  const [name, setName] = useState(unit.tenantName || '');
  const [agree, setAgree] = useState(false);
  const signed = !!unit.moveInSignoff;
  const ls = landlordStats(unit);

  const findItem = (u, roomId, itemId) => u.rooms.find((r) => r.id === roomId).items.find((i) => i.id === itemId);

  const snap = (room, item) => {
    target.current = { roomId: room.id, itemId: item.id, label: `${room.name} — ${item.name}` };
    camera.current?.open();
  };

  return (
    <Screen
      title="Move-In Baseline"
      subtitle={`${unit.name} · ${ls.baselinePhotos} photos`}
      back={`landlord/${unit.id}`}
      footer={
        signed ? (
          <Btn big className="flex-1" onClick={() => go(`landlord/${unit.id}`)}>
            Done
          </Btn>
        ) : (
          <Btn big className="flex-1" icon={PenLine} onClick={() => document.getElementById('signoff')?.scrollIntoView({ behavior: 'smooth' })}>
            Go to Tenant Sign-Off
          </Btn>
        )
      }
    >
      <CameraInput
        ref={camera}
        meta={() => ({ address: unit.address, label: `MOVE-IN • ${target.current?.label || ''}` })}
        onCaptured={(photos) => {
          const t = target.current;
          if (t) upd((u) => findItem(u, t.roomId, t.itemId).moveIn.photos.push(...photos));
        }}
      />

      {signed && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-700 bg-emerald-900/30 p-3 text-sm text-emerald-200">
          <Lock size={18} /> Baseline signed by {unit.moveInSignoff.name} on {fmtStamp(unit.moveInSignoff.ts)}. You can still add photos.
        </div>
      )}

      <div className="space-y-5">
        {unit.rooms.map((room) => (
          <section key={room.id}>
            <h2 className="mb-2 text-xl font-black">{room.name}</h2>
            <div className="space-y-2">
              {room.items.map((item) => (
                <Card key={item.id} className={cx('p-3', item.moveIn.photos.length && 'border-sky-800')}>
                  <div className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="font-bold">{item.name}</div>
                      <div className="text-xs text-slate-400">{item.moveIn.note || 'No condition noted'}</div>
                    </div>
                    <Btn variant={item.moveIn.photos.length ? 'ghost' : 'primary'} icon={Camera} onClick={() => snap(room, item)}>
                      {item.moveIn.photos.length ? '+' : 'Snap'}
                    </Btn>
                  </div>
                  {item.moveIn.photos.length > 0 && (
                    <div className="mt-2 flex gap-2 overflow-x-auto">
                      {item.moveIn.photos.map((p) => (
                        <Photo key={p.id} id={p.id} className="h-20 w-24 shrink-0" onClick={() => setLightbox(p.id)} />
                      ))}
                    </div>
                  )}
                  <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
                    {CONDITIONS.map((c) => (
                      <button
                        key={c}
                        onClick={() => upd((u) => (findItem(u, room.id, item.id).moveIn.note = c))}
                        className={cx(
                          'min-h-10 shrink-0 rounded-full border px-3 text-xs font-semibold',
                          item.moveIn.note === c ? 'border-sky-400 bg-sky-400 text-slate-950' : 'border-slate-700 text-slate-300'
                        )}
                      >
                        {c.replace('.', '')}
                      </button>
                    ))}
                  </div>
                </Card>
              ))}
            </div>
          </section>
        ))}
      </div>

      <section id="signoff" className="mt-8 scroll-mt-20">
        <h2 className="mb-2 text-xl font-black">Tenant Sign-Off</h2>
        {signed ? (
          <Card>
            <img src={unit.moveInSignoff.signature} alt="Tenant signature" className="h-24 rounded-xl bg-white" />
            <div className="mt-2 text-sm">
              <b>{unit.moveInSignoff.name}</b> · {fmtStamp(unit.moveInSignoff.ts)}
            </div>
          </Card>
        ) : (
          <Card className="space-y-4">
            <p className="text-sm text-slate-300">Hand the phone to the tenant to review the baseline above and sign.</p>
            <Field label="Tenant name" value={name} onChange={(e) => setName(e.target.value)} />
            <SignaturePad onChange={setSig} />
            <button type="button" onClick={() => setAgree(!agree)} className="flex min-h-12 w-full items-center gap-3 text-left text-sm">
              <span className={cx('grid h-8 w-8 shrink-0 place-items-center rounded-lg border-2', agree ? 'border-emerald-500 bg-emerald-500 text-slate-950' : 'border-slate-500')}>
                {agree && <CheckCircle2 size={20} />}
              </span>
              I confirm these photos and notes accurately show the unit’s condition at move-in.
            </button>
            <Btn
              variant="good"
              big
              className="w-full"
              icon={Lock}
              disabled={!sig || !agree || !name.trim()}
              onClick={() => upd((u) => (u.moveInSignoff = { name: name.trim(), signature: sig, ts: Date.now() }))}
            >
              Sign & Lock Baseline
            </Btn>
          </Card>
        )}
      </section>
      <Lightbox id={lightbox} onClose={() => setLightbox(null)} />
    </Screen>
  );
}
