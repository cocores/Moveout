import { describe, expect, it } from 'vitest';
import { findLeaseTerms, parseDate } from '../src/lib/leaseTerms';

const LEASE = `RESIDENTIAL LEASE AGREEMENT. 1. TERM. The lease shall commence on March 1, 2026 and end on February 28, 2027.
2. RENT. Tenant agrees to pay monthly rent of $1,850.00 due on the first day of each month. A late fee of $75 applies after the 5th.
3. SECURITY DEPOSIT. Tenant shall pay a security deposit in the amount of $1,850.00 upon signing.
4. PETS. A non-refundable pet fee of $300 is due for each pet.
5. MOVE-OUT. Tenant shall give sixty (60) days' written notice before vacating. Carpets must be professionally cleaned at move-out.`;

describe('findLeaseTerms', () => {
  const { terms, clauses } = findLeaseTerms(LEASE);
  it('reads amounts', () => {
    expect(terms.deposit.value).toBe(1850);
    expect(terms.rent.value).toBe(1850);
    expect(terms.lateFee.value).toBe(75);
    expect(terms.petDeposit.value).toBe(300);
  });
  it('reads dates and notice', () => {
    expect(terms.start.value).toBe('2026-03-01');
    expect(terms.end.value).toBe('2027-02-28');
    expect(terms.notice.value).toBe(60);
  });
  it('keeps the sentence each term came from', () => {
    expect(terms.deposit.quote).toMatch(/SECURITY DEPOSIT/);
  });
  it('flags clauses worth reading', () => {
    expect(clauses.map((c) => c.label)).toEqual(expect.arrayContaining(['Non-refundable fees', 'Carpet cleaning']));
  });
  it('returns nothing for text without terms', () => {
    expect(findLeaseTerms('Hello world.').terms).toEqual({});
  });
});

describe('parseDate', () => {
  it('handles common formats', () => {
    expect(parseDate('Jan. 5th, 2026')).toBe('2026-01-05');
    expect(parseDate('3/1/26')).toBe('2026-03-01');
    expect(parseDate('2026-03-01')).toBe('2026-03-01');
  });
});
