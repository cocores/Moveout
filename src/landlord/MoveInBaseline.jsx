import { useRef, useState } from 'react';
import { Camera, Check, Lock, Plus } from 'lucide-react';
import { go, landlordStats, useStore } from '../lib/store';
import { SendForSignature } from './RemoteSign';
import { shortHash } from '../lib/photos';
import { Btn, CameraInput, Field, Lightbox, Photo, Screen, SectionTitle, cx } from '../components/ui';
import SignaturePad from '../components/SignaturePad';
import { fmtStamp } from '../lib/templates';
import { useUnit } from './hooks';
import { RoomHeader } from '../components/RoomIcon';
import { celebrate } from '../lib/celebrate';
import { CONDITION_EXAMPLES, itemExample, itemSample } from '../lib/examples';
import SampleButton from '../components/Samples';
import Explain, { OptionList } from '../components/Explain';
import { t, tn } from '../lib/i18n';

const CONDITIONS = ['New / just replaced.', 'Good condition.', 'Fair — minor wear.', 'Worn — noted at move-in.'];

export default function MoveInBaseline({ unit }) {
  const upd = useUnit(unit.id);
  const camera = useRef(null);
  const target = useRef(null);
  const [lightbox, setLightbox] = useState(null);
  const [sig, setSig] = useState(null);
  const [name, setName] = useState(unit.tenantName || '');
  const [agree, setAgree] = useState(false);
  const { state } = useStore();
  const company = state.landlord.company;
  const signed = !!unit.moveInSignoff;
  const ls = landlordStats(unit);

  const findItem = (u, roomId, itemId) => u.rooms.find((r) => r.id === roomId).items.find((i) => i.id === itemId);

  const snap = (room, item) => {
    target.current = { roomId: room.id, itemId: item.id, label: `${room.name} — ${item.name}` };
    camera.current?.open();
  };

  return (
    <Screen
      title={t('Move-in baseline')}
      subtitle={`${tn(ls.baselinePhotos, '{n} photo', '{n} photos')} · ${unit.name}`}
      back={`landlord/${unit.id}`}
      footer={
        signed ? (
          <Btn className="flex-1" onClick={() => go(`landlord/${unit.id}`)}>
            {t('Done')}
          </Btn>
        ) : (
          <Btn className="flex-1" onClick={() => document.getElementById('signoff')?.scrollIntoView({ behavior: 'smooth' })}>
            {t('Continue to tenant sign-off')}
          </Btn>
        )
      }
    >
      <CameraInput
        ref={camera}
        meta={() => ({ address: unit.address, label: `Move-in · ${target.current?.label || ''}` })}
        onCaptured={(photos) => {
          const tg = target.current;
          if (tg) upd((u) => findItem(u, tg.roomId, tg.itemId).moveIn.photos.push(...photos));
        }}
      />

      {signed && (
        <div className="mb-6 flex items-center gap-2.5 rounded-xl bg-white/[0.04] px-4 py-3 text-sm text-zinc-400 ring-1 ring-inset ring-white/[0.06]">
          <Lock size={15} className="shrink-0" /> {t('Signed by {name}, {when}. You can still add photos.', { name: unit.moveInSignoff.name, when: fmtStamp(unit.moveInSignoff.ts) })}
        </div>
      )}

      <div className="mb-6 flex items-start gap-2 text-sm leading-relaxed text-zinc-400">
        <p className="flex-1">{t('Photograph each item and pick its condition. This is what move-out gets compared with.')}</p>
        <Explain label={t('Conditions')} title={t('What each condition means')}>
          <OptionList rows={Object.entries(CONDITION_EXAMPLES)} />
          <p className="mt-5 text-sm leading-relaxed text-zinc-400">{t('Record existing wear now. Anything marked Worn at move-in can’t fairly be charged at move-out.')}</p>
        </Explain>
      </div>

      {unit.rooms.map((room) => (
        <section key={room.id} className="mb-8">
          <RoomHeader room={room} done={room.items.filter((i) => i.moveIn.photos.length).length} />
          <div className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl bg-zinc-900/70 ring-1 ring-inset ring-white/[0.06]">
            {room.items.map((item) => (
              <div key={item.id} className="p-4">
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] font-medium tracking-tight">{t(item.name)}</div>
                    <div className="text-sm text-zinc-500">{item.moveIn.note ? t(item.moveIn.note).replace(/\.$/, '') : t('No condition noted')}</div>
                    {itemExample(item.name) && <div className="mt-1 text-[13px] leading-snug text-zinc-600">{itemExample(item.name)}</div>}
                  </div>
                  <SampleButton kind={itemSample(item.name)} item={item.name} mode="baseline" className="h-11 w-14" />
                  <Btn
                    variant={item.moveIn.photos.length ? 'ghost' : 'secondary'}
                    className="px-3"
                    onClick={() => snap(room, item)}
                    aria-label={t('Photograph {item}', { item: t(item.name) })}
                  >
                    {item.moveIn.photos.length ? <Plus size={18} /> : <Camera size={18} />}
                  </Btn>
                </div>
                {item.moveIn.photos.length > 0 && (
                  <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
                    {item.moveIn.photos.map((p) => (
                      <Photo key={p.id} id={p.id} className="h-16 w-20 shrink-0" onClick={() => setLightbox(p.id)} />
                    ))}
                  </div>
                )}
                <div className="no-scrollbar -mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4">
                  {CONDITIONS.map((c) => (
                    <button
                      key={c}
                      disabled={signed}
                      onClick={() => upd((u) => (findItem(u, room.id, item.id).moveIn.note = c))}
                      className={cx(
                        'min-h-10 shrink-0 rounded-full px-3 text-[13px] ring-1 ring-inset transition disabled:opacity-60',
                        item.moveIn.note === c ? 'bg-[var(--brand)] text-[var(--brand-ink)] ring-[var(--brand)]' : 'text-zinc-400 ring-white/10'
                      )}
                    >
                      {t(c.split(/[ .—]/)[0] === 'New' ? 'New' : c.split(/[.—]/)[0].trim())}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}

      <section id="signoff" className="scroll-mt-20 pt-2">
        <SectionTitle meta={<Explain term="signingLink" />}>{t('Tenant sign-off')}</SectionTitle>
        {signed ? (
          <div className="rounded-2xl bg-zinc-900/70 p-4 ring-1 ring-inset ring-white/[0.06]">
            <img src={unit.moveInSignoff.signature} alt={t('Tenant signature')} className="h-24 w-full rounded-xl bg-[#fafafa] object-contain" />
            <div className="mt-3 text-sm text-zinc-400">
              <span className="font-medium text-zinc-100">{unit.moveInSignoff.name}</span> · {fmtStamp(unit.moveInSignoff.ts)}
              {unit.moveInSignoff.remote && <> · {t('signed remotely, fingerprint')} <span className="font-mono">{shortHash(unit.moveInSignoff.fp)}</span></>}
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <p className="text-sm leading-relaxed text-zinc-400">{t('Hand the phone to the tenant to review the photos above and sign.')}</p>
            <Field label={t('Tenant name')} value={name} onChange={(e) => setName(e.target.value)} />
            <SignaturePad onChange={setSig} />
            <button type="button" onClick={() => setAgree(!agree)} className="flex min-h-12 w-full items-start gap-3 text-left text-sm leading-snug text-zinc-300">
              <span
                className={cx(
                  'mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md ring-1 ring-inset transition',
                  agree ? 'bg-[var(--brand)] text-[var(--brand-ink)] ring-[var(--brand)]' : 'ring-white/25'
                )}
              >
                {agree && <Check size={13} strokeWidth={3} />}
              </span>
              {t('I confirm these photos and notes accurately show the unit’s condition at move-in.')}
            </button>
            <Btn
              className="w-full"
              icon={Lock}
              disabled={!sig || !agree || !name.trim()}
              onClick={() => {
                upd((u) => (u.moveInSignoff = { name: name.trim(), signature: sig, ts: Date.now() }));
                celebrate({ big: true });
              }}
            >
              {t('Sign and lock baseline')}
            </Btn>
            <SendForSignature unit={unit} upd={upd} company={company} />
          </div>
        )}
      </section>
      <Lightbox id={lightbox} onClose={() => setLightbox(null)} />
    </Screen>
  );
}
