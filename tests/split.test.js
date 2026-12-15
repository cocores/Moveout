import { describe, expect, it } from 'vitest';
import { settleUp, splitDeposit } from '../src/lib/split';

const people = [
  { id: 'a', name: 'Ana', paid: 1000 },
  { id: 'b', name: 'Ben', paid: 1000 },
  { id: 'c', name: 'Cy', paid: 500 },
];

describe('splitDeposit', () => {
  it('returns each deposit when nothing was deducted', () => {
    const r = splitDeposit({ people, received: 2500 });
    expect(r.rows.map((x) => x.gets)).toEqual([1000, 1000, 500]);
  });

  it('charges personal deductions to one person and shares the rest by what each paid', () => {
    const r = splitDeposit({ people, received: 2000, charges: [{ amount: 200, who: 'b' }, { amount: 300, who: 'shared' }] });
    expect(r.rows.map((x) => x.gets)).toEqual([880, 680, 440]);
    expect(r.rows.reduce((s, x) => s + x.gets, 0)).toBe(2000);
  });

  it('treats unexplained deductions as shared, and can share equally', () => {
    const r = splitDeposit({ people, received: 2200, sharedBy: 'equal' });
    expect(r.unexplained).toBe(300);
    expect(r.rows.map((x) => x.gets)).toEqual([900, 900, 400]);
  });

  it('keeps totals exact to the cent', () => {
    const r = splitDeposit({ people: people.map((p) => ({ ...p, paid: 1000 })), received: 2900, sharedBy: 'equal' });
    expect(r.rows.map((x) => x.gets)).toEqual([966.66, 966.67, 966.67]);
    expect(Math.round(r.rows.reduce((s, x) => s + x.gets, 0) * 100)).toBe(290000);
  });

  it('adds interest the landlord paid back in proportion', () => {
    const r = splitDeposit({ people, received: 2525 });
    expect(r.rows.reduce((s, x) => s + x.gets, 0)).toBeCloseTo(2525);
    expect(r.rows[0].gets).toBe(1010);
  });
});

describe('settleUp', () => {
  it('says who sends money to whom', () => {
    const { rows } = splitDeposit({ people, received: 2000, charges: [{ amount: 200, who: 'b' }, { amount: 300, who: 'shared' }] });
    expect(settleUp(rows, 'a')).toEqual([
      { from: 'Ana', to: 'Ben', amount: 680 },
      { from: 'Ana', to: 'Cy', amount: 440 },
    ]);
  });
});
