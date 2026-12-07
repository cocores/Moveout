import { describe, expect, it } from 'vitest';
import { STATE_RESOURCES, resourcesFor } from '../src/lib/stateResources';
import { STATE_LAWS } from '../src/lib/stateLaws';

describe('state resources', () => {
  it('has an entry for every state in the law table', () => {
    expect(Object.keys(STATE_RESOURCES).sort()).toEqual(STATE_LAWS.map((s) => s.code).sort());
  });
  it('gives every state a small-claims limit and court name', () => {
    for (const [code, r] of Object.entries(STATE_RESOURCES)) {
      expect(r.smallClaimsMax, code).toBeGreaterThanOrEqual(2500);
      expect(r.claimsCourt, code).toBeTruthy();
    }
  });
  it('only links to https URLs', () => {
    for (const [code, r] of Object.entries(STATE_RESOURCES))
      for (const [k, v] of Object.entries(r)) if (/Url$|Unverified$/.test(k)) expect(v, `${code}.${k}`).toMatch(/^https:\/\/[^\s]+$/);
  });
  it('returns null for unknown states', () => {
    expect(resourcesFor('ZZ')).toBe(null);
    expect(resourcesFor('TX').claimsCourt).toMatch(/Justice Court/);
  });
});
