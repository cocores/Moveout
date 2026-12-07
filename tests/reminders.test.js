import { describe, expect, it, vi } from 'vitest';
import { buildIcs, buildReminders, landlordDeadline } from '../src/lib/reminders';

const base = () => ({
  settings: { lastBackupAt: Date.now() },
  landlord: {
    units: [
      { id: 'u1', name: 'Willow #12', tenantName: 'Jordan', address: 'x, Austin, TX 78704', state: 'TX', refundDays: 30, leaseStart: '2025-12-01', leaseEnd: '2026-11-30', moveInSignoff: { ts: 1 }, moveOut: { date: '2026-12-01' } },
    ],
  },
  renter: { apartments: [] },
});

describe('reminders', () => {
  it('uses the state rule for the landlord deadline', () => {
    expect(landlordDeadline(base().landlord.units[0])).toBe('2026-12-31');
  });
  it('lists the refund deadline until the packet is marked sent', () => {
    vi.setSystemTime(new Date('2026-12-20T12:00:00'));
    const s = base();
    const r = buildReminders(s).find((x) => x.id === 'll-refund-u1');
    expect(r).toMatchObject({ date: '2026-12-31', days: 11, tone: 'good', to: 'landlord/u1/packet' });
    s.landlord.units[0].moveOut.packetSentAt = Date.now();
    expect(buildReminders(s).some((x) => x.id === 'll-refund-u1')).toBe(false);
    vi.useRealTimers();
  });
  it('marks overdue items as danger and sorts them first', () => {
    vi.setSystemTime(new Date('2027-01-05T12:00:00'));
    const s = base();
    s.settings.lastBackupAt = null;
    const rs = buildReminders(s);
    expect(rs[0]).toMatchObject({ id: 'll-refund-u1', tone: 'danger' });
    expect(rs.at(-1).id).toBe('backup');
    vi.useRealTimers();
  });
  it('writes a valid all-day calendar event with an alarm', () => {
    const ics = buildIcs([{ id: 'a', title: 'Send packet; Willow, #12', detail: 'Due', date: '2026-12-31', calendar: true, to: 'landlord/u1' }], 'https://app.example/');
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('DTSTART;VALUE=DATE:20261231');
    expect(ics).toContain('DTEND;VALUE=DATE:20270101');
    expect(ics).toContain(String.raw`SUMMARY:Send packet\; Willow\, #12`);
    expect(ics).toContain('TRIGGER:-P3D');
    expect(ics.split('\r\n').every((l) => !l.includes('\n'))).toBe(true);
  });
});
