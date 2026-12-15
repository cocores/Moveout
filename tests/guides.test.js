import { describe, expect, it } from 'vitest';
import { demandLetter, landlordGuides, renterGuides, walkthroughNotice } from '../src/lib/guides';
import { lawFor } from '../src/lib/stateLaws';

describe('guides', () => {
  it('uses the state deadline in the step-by-step guides', () => {
    expect(renterGuides(lawFor('AZ'))[0].steps.join(' ')).toContain('14 business days');
    expect(landlordGuides(lawFor('CA'))[0].steps.join(' ')).toContain('21 days');
    expect(renterGuides(null)[0].steps.join(' ')).toContain('usually 14–30 days');
  });

  it('fills the demand letter with the apartment and the state statute', () => {
    const text = demandLetter({
      law: lawFor('TX'),
      amount: '$1,650.00',
      apt: { fullAddress: '1 Main St, Austin, TX', tenantName: 'Alex', dueDate: 'Jan 6, 2027' },
    });
    expect(text).toContain('Texas law requires');
    expect(text).toContain('within 30 days after the tenancy ends by Jan 6, 2027');
    expect(text).toContain('Tex. Prop. Code §§ 92.103-.109');
    expect(text).toContain('the penalty for wrongfully withholding a deposit is: $100 + 3×');
    expect(text).toContain('Please return $1,650.00');
    expect(text.trim().endsWith('Alex')).toBe(true);
  });

  it('leaves placeholders when there is no apartment or state', () => {
    const text = demandLetter({ law: null });
    expect(text).toContain('[Rental address]');
    expect(text).toContain('my state’s security deposit law');
  });

  it('mentions the state deadline in the walkthrough invite', () => {
    expect(walkthroughNotice({ law: lawFor('WA'), company: 'Acme' })).toMatch(/within 30 days, as Washington law requires[\s\S]*Acme$/);
  });
});

describe('demand letter with interest', () => {
  it('mentions interest owed when there is some', async () => {
    const { demandLetter } = await import('../src/lib/guides');
    const text = demandLetter({ law: null, amount: '$1,520.00', interest: '$20.00', apt: { deposit: '$1,500.00' } });
    expect(text).toContain('My security deposit was $1,500.00, and it has earned $20.00 in interest');
    expect(text).toContain('Please return $1,520.00');
  });
});
