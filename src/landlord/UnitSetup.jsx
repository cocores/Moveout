import { useState } from 'react';
import { ArrowRight, Save } from 'lucide-react';
import { go, useStore } from '../lib/store';
import { Btn, Field, Screen, cx } from '../components/ui';
import { UNIT_TEMPLATES, buildLandlordRooms, todayISO, uid } from '../lib/templates';
import { lawFor } from '../lib/stateLaws';
import { stateFromAddress } from '../lib/address';
import { StateRuleCard, StateSelect } from '../components/StateRule';
import AddressField from '../components/AddressField';
import { checkAddress } from '../lib/address';
import { t, tn } from '../lib/i18n';

export default function UnitSetup({ unit }) {
  const { update } = useStore();
  const [f, setF] = useState(
    unit
      ? { name: unit.name, address: unit.address, tenantName: unit.tenantName, tenantEmail: unit.tenantEmail || '', leaseStart: unit.leaseStart, leaseEnd: unit.leaseEnd || '', deposit: String(unit.deposit), refundDays: String(unit.refundDays || 30), template: unit.template, state: unit.state || stateFromAddress(unit.address) }
      : { name: '', address: '', tenantName: '', tenantEmail: '', leaseStart: todayISO(), leaseEnd: '', deposit: '', refundDays: '30', template: '1br1ba', state: '' }
  );
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const setState = (code) => {
    const law = lawFor(code);
    setF((x) => ({ ...x, state: code, refundDays: law ? String(law.days) : x.refundDays }));
  };
  const valid = f.name.trim() && !checkAddress(f.address).errors.length && f.tenantName.trim() && f.leaseStart && f.deposit !== '';
  const templateLocked = unit && unit.rooms.some((r) => r.items.some((i) => i.moveIn.photos.length || i.moveOut.status));

  const save = () => {
    const fields = {
      name: f.name.trim(),
      address: f.address.trim() || f.name.trim(),
      tenantName: f.tenantName.trim(),
      tenantEmail: f.tenantEmail.trim(),
      leaseStart: f.leaseStart,
      leaseEnd: f.leaseEnd,
      deposit: Number(f.deposit) || 0,
      refundDays: Number(f.refundDays) || 30,
      state: f.state,
    };
    if (unit) {
      update((s) => {
        const u = s.landlord.units.find((x) => x.id === unit.id);
        Object.assign(u, fields);
        if (!templateLocked && f.template !== u.template) {
          u.template = f.template;
          u.rooms = buildLandlordRooms(f.template);
        }
      });
      go(`landlord/${unit.id}`);
      return;
    }
    const id = uid('unit');
    update((s) =>
      s.landlord.units.unshift({
        id,
        ...fields,
        template: f.template,
        rooms: buildLandlordRooms(f.template),
        moveInSignoff: null,
        moveOut: { date: '', startedAt: null, completedAt: null, durationSec: null, forwardingAddress: '', landlordSignature: null },
        createdAt: Date.now(),
      })
    );
    go(`landlord/${id}/baseline`);
  };

  return (
    <Screen
      title={unit ? t('Edit unit') : t('New unit')}
      back={unit ? `landlord/${unit.id}` : 'landlord'}
      footer={
        <Btn big className="flex-1" disabled={!valid} onClick={save} icon={unit ? Save : ArrowRight}>
          {unit ? t('Save changes') : t('Start move-in baseline')}
        </Btn>
      }
    >
      <form className="space-y-5" onSubmit={(e) => (e.preventDefault(), valid && save())}>
        <Field label={t('Unit name')} placeholder="Willow Court #12" value={f.name} onChange={set('name')} required />
        <AddressField
          label={t('Full address')}
          placeholder="2200 Willow Ct, Unit 12, Austin, TX 78704"
          value={f.address}
          expectState={f.state}
          onPick={(s) => s.state && setState(s.state)}
          onChange={(address) => {
            const guess = !f.state && stateFromAddress(address);
            setF((x) => ({ ...x, address, ...(guess ? { state: guess, refundDays: String(lawFor(guess).days) } : {}) }));
          }}
          hint={t('Start typing for suggestions. Written into every photo stamp.')}
        />
        <StateSelect value={f.state} onChange={setState} hint={t('Sets the refund deadline and the rules cited in your packet.')} />
        <StateRuleCard code={f.state} />
        <Field label={t('Tenant name')} value={f.tenantName} onChange={set('tenantName')} required />
        <Field label={t('Tenant email')} type="email" inputMode="email" value={f.tenantEmail} onChange={set('tenantEmail')} />
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('Lease start')} type="date" value={f.leaseStart} onChange={set('leaseStart')} required />
          <Field label={t('Lease end')} type="date" value={f.leaseEnd} onChange={set('leaseEnd')} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('Deposit ($)')} type="number" inputMode="decimal" min="0" value={f.deposit} onChange={set('deposit')} required />
          <Field label={t('Refund deadline (days)')} type="number" inputMode="numeric" min="1" value={f.refundDays} onChange={set('refundDays')} hint={f.state ? t('{state} default. Shorten it if your lease or city requires.', { state: lawFor(f.state)?.name }) : t('Pick a state to fill this in.')} />
        </div>
        <div>
          <span className="mb-1.5 block text-[13px] font-medium text-zinc-400">{t('Room template')}</span>
          <div className="grid grid-cols-3 gap-2">
            {Object.entries(UNIT_TEMPLATES).map(([k, tpl]) => (
              <button
                type="button"
                key={k}
                disabled={templateLocked}
                onClick={() => setF({ ...f, template: k })}
                className={cx(
                  'min-h-16 rounded-xl px-2 text-left text-[15px] font-medium tracking-tight ring-1 ring-inset transition disabled:opacity-40',
                  f.template === k ? 'bg-[var(--brand)] text-[var(--brand-ink)] ring-[var(--brand)]' : 'bg-zinc-900 text-zinc-200 ring-white/10'
                )}
              >
                <span className="block pl-1.5">{t(tpl.label)}</span>
                <span className={cx('block pl-1.5 text-xs font-normal', f.template === k ? 'text-zinc-500' : 'text-zinc-500')}>{tn(tpl.rooms.length, '{n} room', '{n} rooms')}</span>
              </button>
            ))}
          </div>
          {templateLocked && <p className="mt-1.5 text-xs text-zinc-500">{t('Template locked — this unit already has inspection data.')}</p>}
        </div>
      </form>
    </Screen>
  );
}
