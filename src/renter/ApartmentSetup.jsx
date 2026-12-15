import { useState } from 'react';
import { ArrowRight, Save } from 'lucide-react';
import { go, useStore } from '../lib/store';
import { Btn, Field, Screen } from '../components/ui';
import { buildRenterRooms, todayISO, uid } from '../lib/templates';
import { stateFromAddress } from '../lib/address';
import { StateRuleCard, StateSelect } from '../components/StateRule';
import AddressField from '../components/AddressField';
import { checkAddress } from '../lib/address';
import { t } from '../lib/i18n';

export default function ApartmentSetup({ apt }) {
  const { update } = useStore();
  const [f, setF] = useState(
    apt
      ? { address: apt.address, unit: apt.unit, landlordEmail: apt.landlordEmail, leaseStart: apt.leaseStart, deposit: String(apt.deposit), tenantName: apt.tenantName || '', landlordName: apt.landlordName || '', state: apt.state || stateFromAddress(apt.address) }
      : { address: '', unit: '', landlordEmail: '', leaseStart: todayISO(), deposit: '', tenantName: '', landlordName: '', state: '' }
  );
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const valid = f.address.trim() && !checkAddress(f.address).errors.length && f.unit.trim() && f.leaseStart && f.deposit !== '';

  const save = () => {
    const fullAddress = `${f.address.trim().split(',')[0]}, Apt ${f.unit.trim()}${f.address.includes(',') ? ',' + f.address.split(',').slice(1).join(',') : ''}`;
    const fields = {
      address: f.address.trim(),
      unit: f.unit.trim(),
      fullAddress,
      landlordEmail: f.landlordEmail.trim(),
      landlordName: f.landlordName.trim(),
      tenantName: f.tenantName.trim(),
      leaseStart: f.leaseStart,
      deposit: Number(f.deposit) || 0,
      state: f.state,
    };
    if (apt) {
      update((s) => Object.assign(s.renter.apartments.find((a) => a.id === apt.id), fields));
      go(`renter/${apt.id}`);
      return;
    }
    const id = uid('apt');
    update((s) =>
      s.renter.apartments.unshift({
        id,
        nickname: `Apt ${fields.unit} - Move-In Day`,
        ...fields,
        createdAt: Date.now(),
        rooms: buildRenterRooms(),
        moveIn: { completedAt: null, sentAt: null, durationSec: null },
        moveOut: { date: '', forwardingAddress: '', shots: {}, completedAt: null, sentAt: null, acknowledged: {} },
        disputes: [],
      })
    );
    go(`renter/${id}/movein`);
  };

  return (
    <Screen
      title={apt ? t('Edit apartment') : t('New apartment')}
      back={apt ? `renter/${apt.id}` : 'renter'}
      footer={
        <Btn big className="flex-1" disabled={!valid} onClick={save} icon={apt ? Save : ArrowRight}>
          {apt ? t('Save changes') : t('Start walkthrough')}
        </Btn>
      }
    >
      {!apt && (
        <p className="mb-6 text-sm leading-relaxed text-zinc-400">{t('Five fields, then you’re walking the rooms. Everything stays on this phone.')}</p>
      )}
      <form className="space-y-5" onSubmit={(e) => (e.preventDefault(), valid && save())}>
        <AddressField
          label={t('Street address')}
          placeholder="418 Linden Ave, Portland, OR 97214"
          value={f.address}
          expectState={f.state}
          onChange={(address) => {
            const guess = !f.state && stateFromAddress(address);
            setF((x) => ({ ...x, address, ...(guess ? { state: guess } : {}) }));
          }}
          onPick={(s) => s.state && setF((x) => ({ ...x, state: s.state }))}
          hint={t('Start typing for suggestions. Put the apartment number in Unit # below.')}
          required
        />
        <StateSelect value={f.state} onChange={(state) => setF((x) => ({ ...x, state }))} hint={t('So your reports can cite your state’s deposit law.')} />
        <StateRuleCard code={f.state} audience="renter" />
        <Field label={t('Unit #')} placeholder="4B" value={f.unit} onChange={set('unit')} required />
        <Field label={t('Landlord or manager email')} type="email" inputMode="email" placeholder="leasing@example.com" value={f.landlordEmail} onChange={set('landlordEmail')} hint={t('Your move-in report goes here, creating a dated paper trail.')} />
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('Lease start date')} type="date" value={f.leaseStart} onChange={set('leaseStart')} required />
          <Field label={t('Deposit ($)')} type="number" inputMode="decimal" min="0" placeholder="1500" value={f.deposit} onChange={set('deposit')} required />
        </div>
        <details className="group rounded-2xl ring-1 ring-inset ring-white/[0.06]">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 text-sm text-zinc-400">
            {t('Names on the report')} <span className="inline-block text-lg text-zinc-600 transition group-open:rotate-45">+</span>
          </summary>
          <div className="space-y-4 px-4 pb-4">
            <Field label={t('Your name')} value={f.tenantName} onChange={set('tenantName')} autoComplete="name" />
            <Field label={t('Landlord / company name')} value={f.landlordName} onChange={set('landlordName')} />
          </div>
        </details>
      </form>
    </Screen>
  );
}
