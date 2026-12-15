import { describe, expect, it } from 'vitest';
import { STATE_LAWS, lawFor, stateDeadline } from '../src/lib/stateLaws';
import { stateFromAddress } from '../src/lib/address';
import { localISO } from '../src/lib/templates';

describe('state law table', () => {
  it('covers all 50 states and DC exactly once', () => {
    expect(STATE_LAWS).toHaveLength(51);
    expect(new Set(STATE_LAWS.map((s) => s.code)).size).toBe(51);
  });
  it('has a deadline, penalty and statute for every state', () => {
    for (const s of STATE_LAWS) {
      expect(s.days, s.code).toBeGreaterThan(0);
      expect(s.penalty, s.code).toBeTruthy();
      expect(s.statute, s.code).toBeTruthy();
    }
  });
  it('flags states where sources disagreed', () => {
    expect(lawFor('KY').verify).toBe(true);
    expect(lawFor('CA').verify).toBe(false);
  });
});

describe('stateFromAddress', () => {
  it.each([
    ['2200 Willow Ct, Unit 12, Austin, TX 78704', 'TX'],
    ['418 Linden Ave, Portland, OR', 'OR'],
    ['1 Main St, Washington, DC 20001', 'DC'],
    ['12 Elm St, Springfield', ''],
    ['5 Oak Rd, Somewhere, ZZ 12345', ''],
    ['2200 Willow Ct, Austin, Texas 78704', 'TX'],
    ['2200 Willow Ct, Austin, tx 78704', 'TX'],
    ['12 Bay St, Mi', ''], // still typing "Miami"
  ])('%s → %s', (addr, code) => expect(stateFromAddress(addr)).toBe(code));
});

describe('localISO', () => {
  it('uses the local calendar date, not UTC', () => {
    expect(localISO(new Date(2026, 0, 1, 0, 30))).toBe('2026-01-01');
  });
});

describe('stateDeadline', () => {
  it('counts calendar days', () => {
    expect(stateDeadline('2026-12-01', lawFor('TX'))).toBe('2026-12-31');
    expect(stateDeadline('2026-12-01', lawFor('CA'))).toBe('2026-12-22');
  });
  it('counts business days where the statute does (Arizona)', () => {
    // Friday Dec 4 2026 + 14 business days = Thursday Dec 24
    expect(stateDeadline('2026-12-04', lawFor('AZ'))).toBe('2026-12-24');
  });
  it('falls back to 30 days without a state', () => {
    expect(stateDeadline('2026-12-01', null)).toBe('2026-12-31');
  });
});

describe('deposit interest', async () => {
  const { interestRule, simpleInterest } = await import('../src/lib/interest');
  it('computes simple interest by days', () => {
    expect(simpleInterest(2000, 1, '2025-01-01', '2026-01-01')).toBe(20);
    expect(simpleInterest(1500, 0.49, '2025-12-01', '2026-11-30')).toBe(7.33);
  });
  it('is zero without a rate, dates or time passed', () => {
    expect(simpleInterest(2000, 0, '2025-01-01', '2026-01-01')).toBe(0);
    expect(simpleInterest(2000, 1, '', '2026-01-01')).toBe(0);
    expect(simpleInterest(2000, 1, '2026-01-01', '2025-01-01')).toBe(0);
  });
  it('suggests a rate only where the state data gives one', () => {
    expect(interestRule('CT')).toMatchObject({ required: true, rate: 0.49 });
    expect(interestRule('MA')).toMatchObject({ required: true, rate: null });
    expect(interestRule('TX')).toMatchObject({ required: false, rate: null });
  });
});
