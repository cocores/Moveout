import { useState } from 'react';
import { ArrowRight, Save } from 'lucide-react';
import { go, useStore } from '../lib/store';
import { Btn, Field, Screen, cx } from '../components/ui';
import { UNIT_TEMPLATES, buildLandlordRooms, todayISO, uid } from '../lib/templates';

export default function UnitSetup({ unit }) {
  const { update } = useStore();
  const [f, setF] = useState(
    unit
      ? { name: unit.name, address: unit.address, tenantName: unit.tenantName, tenantEmail: unit.tenantEmail || '', leaseStart: unit.leaseStart, leaseEnd: unit.leaseEnd || '', deposit: String(unit.deposit), refundDays: String(unit.refundDays || 30), template: unit.template }
      : { name: '', address: '', tenantName: '', tenantEmail: '', leaseStart: todayISO(), leaseEnd: '', deposit: '', refundDays: '30', template: '1br1ba' }
  );
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const valid = f.name.trim() && f.tenantName.trim() && f.leaseStart && f.deposit !== '';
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
      title={unit ? 'Edit Unit' : 'Property Setup'}
      back={unit ? `landlord/${unit.id}` : 'landlord'}
      footer={
        <Btn big className="flex-1" disabled={!valid} onClick={save} icon={unit ? Save : ArrowRight}>
          {unit ? 'Save' : 'Start Move-In Baseline'}
        </Btn>
      }
    >
      <form className="space-y-4" onSubmit={(e) => (e.preventDefault(), valid && save())}>
        <Field label="Unit name" placeholder="Willow Court #12" value={f.name} onChange={set('name')} required />
        <Field label="Full address" placeholder="2200 Willow Ct, Unit 12, Austin, TX" value={f.address} onChange={set('address')} hint="Burned into every photo stamp." />
        <Field label="Tenant name" value={f.tenantName} onChange={set('tenantName')} required />
        <Field label="Tenant email" type="email" inputMode="email" value={f.tenantEmail} onChange={set('tenantEmail')} />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Lease start" type="date" value={f.leaseStart} onChange={set('leaseStart')} required />
          <Field label="Lease end" type="date" value={f.leaseEnd} onChange={set('leaseEnd')} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Security deposit ($)" type="number" inputMode="decimal" min="0" value={f.deposit} onChange={set('deposit')} required />
          <Field label="Refund deadline (days)" type="number" inputMode="numeric" min="1" value={f.refundDays} onChange={set('refundDays')} hint="Check your state’s law (often 14–30)." />
        </div>
        <div>
          <span className="mb-2 block text-sm font-semibold text-slate-300">Room template</span>
          <div className="grid grid-cols-3 gap-2">
            {Object.entries(UNIT_TEMPLATES).map(([k, t]) => (
              <button
                type="button"
                key={k}
                disabled={templateLocked}
                onClick={() => setF({ ...f, template: k })}
                className={cx(
                  'min-h-16 rounded-2xl border-2 px-2 font-extrabold disabled:opacity-50',
                  f.template === k ? 'border-sky-400 bg-sky-400 text-slate-950' : 'border-slate-700 text-slate-200'
                )}
              >
                {t.label}
                <div className="text-[11px] font-semibold opacity-80">{t.rooms.length} rooms</div>
              </button>
            ))}
          </div>
          {templateLocked && <p className="mt-1 text-xs text-slate-500">Template locked — this unit already has inspection data.</p>}
        </div>
      </form>
    </Screen>
  );
}
