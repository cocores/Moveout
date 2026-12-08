import { describe, expect, it } from 'vitest';
import { checkAddress, formatPhoton, localMatches, parseAddress, shortStreet, stateForZip, tidyAddress } from '../src/lib/address';

describe('parseAddress', () => {
  it('splits a full address', () => {
    expect(parseAddress('2200 Willow Ct, Unit 12, Austin, TX 78704')).toEqual({ number: '2200', street: 'Willow Ct', unit: 'Unit 12', city: 'Austin', state: 'TX', zip: '78704' });
  });
  it('handles state names, missing commas before the state, inline units and ZIP+4', () => {
    expect(parseAddress('418 Linden Ave, Portland, Oregon').state).toBe('OR');
    expect(parseAddress('418 Linden Ave, Portland OR 97214')).toMatchObject({ city: 'Portland', state: 'OR', zip: '97214' });
    expect(parseAddress('55 Main St Apt 4, Boston, MA 02108-1234')).toMatchObject({ street: 'Main St', unit: 'Apt 4', zip: '02108-1234' });
  });
});

describe('stateForZip', () => {
  it.each([
    ['97214', 'OR'], ['78704', 'TX'], ['02108', 'MA'], ['06103', 'CT'], ['10001', 'NY'], ['20001', 'DC'], ['20148', 'VA'],
    ['21201', 'MD'], ['05401', 'VT'], ['03101', 'NH'], ['04101', 'ME'], ['88510', 'TX'], ['89101', 'NV'], ['99501', 'AK'], ['96813', 'HI'],
  ])('%s is in %s', (zip, st) => expect(stateForZip(zip)).toBe(st));
  it('returns empty for territories', () => expect(stateForZip('00901')).toBe(''));
});

describe('checkAddress', () => {
  it('accepts a complete address', () => {
    const r = checkAddress('418 Linden Ave, Portland, OR 97214');
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
  });
  it('flags a missing number, a bad ZIP and an unknown state', () => {
    expect(checkAddress('Linden Ave, Portland, OR 97214').errors[0]).toMatch(/building number/);
    expect(checkAddress('418 Linden Ave, Portland, OR 9721').errors[0]).toMatch(/5 digits/);
    expect(checkAddress('418 Linden Ave, Portland, XX 97214').errors[0]).toMatch(/isn’t a US state/);
  });
  it('warns when the ZIP and state disagree, or the address is incomplete', () => {
    expect(checkAddress('418 Linden Ave, Portland, TX 97214').warnings[0]).toMatch(/in Oregon, not Texas/);
    expect(checkAddress('418 Linden Ave').warnings[0]).toMatch(/city and state/);
    expect(checkAddress('418 Linden Ave, Portland, OR').warnings[0]).toMatch(/ZIP/);
    expect(checkAddress('418 Linden Ave, Portland, OR 97214', { expectState: 'WA' }).warnings[0]).toMatch(/set to Washington/);
  });
  it('says nothing about an empty field', () => expect(checkAddress('')).toMatchObject({ errors: [], warnings: [] }));
});

describe('suggestions', () => {
  it('shortens street names', () => expect(shortStreet('Southeast Linden Avenue')).toBe('SE Linden Ave'));
  it('formats a Photon house result', () => {
    const f = { properties: { countrycode: 'US', housenumber: '2200', street: 'Willow Street', city: 'Austin', state: 'Texas', postcode: '78702', type: 'house' } };
    expect(formatPhoton(f)).toMatchObject({ address: '2200 Willow St, Austin, TX 78702', state: 'TX', exact: true });
  });
  it('keeps the typed number on a street-only result and skips non-US results', () => {
    const street = { properties: { countrycode: 'US', name: 'Linden Avenue', type: 'street', city: 'Portland', state: 'Oregon', postcode: '97214' } };
    expect(formatPhoton(street, '418')).toMatchObject({ address: '418 Linden Ave, Portland, OR 97214', exact: false });
    expect(formatPhoton({ properties: { countrycode: 'CA', street: 'Main', state: 'Ontario' } })).toBeNull();
  });
  it('matches saved addresses', () => {
    const state = { landlord: { units: [{ address: '2200 Willow Ct, Austin, TX 78704', moveOut: {} }] }, renter: { apartments: [] } };
    expect(localMatches(state, 'willow')[0]).toMatchObject({ address: '2200 Willow Ct, Austin, TX 78704', state: 'TX', source: 'saved' });
  });
});

describe('formatting', () => {
  it('uses the borough as the city in New York City', () => {
    const f = { properties: { countrycode: 'US', housenumber: '627', street: 'Gates Avenue', locality: 'Bedford-Stuyvesant', district: 'Brooklyn', city: 'New York', state: 'New York', postcode: '11221', type: 'house' } };
    expect(formatPhoton(f).address).toBe('627 Gates Ave, Brooklyn, NY 11221');
    const q = { properties: { ...f.properties, district: 'Queens', locality: 'Astoria', postcode: '11102' } };
    expect(formatPhoton(q).address).toBe('627 Gates Ave, Astoria, NY 11102');
    const m = { properties: { ...f.properties, district: 'Manhattan', postcode: '10001' } };
    expect(formatPhoton(m).address).toBe('627 Gates Ave, New York, NY 10001');
  });
  it.each([
    ['627 gates ave', '627 Gates Ave'],
    ['627 gates avenue, brooklyn, ny 11221', '627 Gates Ave, Brooklyn, NY 11221'],
    ['627 gates ave brooklyn ny 11221', '627 Gates Ave Brooklyn NY 11221'],
    ['418 se linden ave apt 4,portland , or', '418 SE Linden Ave Apt 4, Portland, OR'],
    ['12 w 5th st, new york, ny', '12 W 5th St, New York, NY'],
    ['9 McDonald Ave, Brooklyn, NY 11218', '9 McDonald Ave, Brooklyn, NY 11218'],
    ['5 main st, st louis, mo 63101', '5 Main St, St Louis, MO 63101'],
    ['100 indiana ave, gary, in 46402', '100 Indiana Ave, Gary, IN 46402'],
  ])('tidies %s', (a, b) => expect(tidyAddress(a)).toBe(b));
});

describe('QA regressions', () => {
  it('reads a half address number', () => expect(parseAddress('12 1/2 Main St, Austin, TX 78704').number).toBe('12 1/2'));
  it('keeps a street named for a direction', () => {
    expect(tidyAddress('12 north st, austin, tx 78704')).toMatch(/^12 North St, Austin, TX 78704$/);
    expect(shortStreet('South Street')).toBe('South St');
  });
  it('knows Austin ZIPs starting 733', () => expect(stateForZip('73301')).toBe('TX'));
});
