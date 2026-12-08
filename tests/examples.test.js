import { describe, expect, it } from 'vitest';
import { itemExample, itemSample, RENTER_TAG_EXAMPLES, LANDLORD_TAG_EXAMPLES } from '../src/lib/examples';
import { RENTER_ROOMS, RENTER_EXTRA_ROOMS, RENTER_TAGS, LANDLORD_TAGS, LL_ROOMS } from '../src/lib/templates';

describe('item examples', () => {
  it('covers every built-in checklist item', () => {
    const names = [...RENTER_ROOMS, ...RENTER_EXTRA_ROOMS].flatMap((r) => r.items.map((i) => i.name));
    names.push(...Object.values(LL_ROOMS).flatMap((r) => r.items.map(([n]) => n)));
    for (const n of names) expect(itemExample(n), n).not.toBe('');
  });
  it('picks the specific rule over a general one', () => {
    expect(itemExample('Dishwasher')).toMatch(/rack rusted/);
    expect(itemExample('Window locks & latches')).toMatch(/latch/);
    expect(itemExample('Dryer vent & lint trap')).toMatch(/lint/);
    expect(itemExample('Garage Door & Remote')).toMatch(/dented panel/);
    expect(itemExample('Decking or concrete stains')).toMatch(/planters/);
    expect(itemExample('Towel Bars & Fixtures')).toMatch(/towel bar/);
    expect(itemExample('Mirror / Medicine Cabinet')).toMatch(/mirror/);
    expect(itemExample('Floor (oil stains)')).toMatch(/oil spots/);
  });
  it('returns nothing for unknown items', () => expect(itemExample('Sauna')).toBe(''));
  it('explains every tag', () => {
    for (const t of RENTER_TAGS) expect(RENTER_TAG_EXAMPLES[t], t).toBeTruthy();
    for (const t of LANDLORD_TAGS) expect(LANDLORD_TAG_EXAMPLES[t], t).toBeTruthy();
  });
});

describe('example pictures', async () => {
  const { itemSample, EXIT_SAMPLES } = await import('../src/lib/examples');
  const { SAMPLE_KINDS, SAMPLE_CAPTIONS } = await import('../src/components/SampleArt.jsx');
  it('every built-in item has a picture that exists', () => {
    const names = [...RENTER_ROOMS, ...RENTER_EXTRA_ROOMS].flatMap((r) => r.items.map((i) => i.name));
    names.push(...Object.values(LL_ROOMS).flatMap((r) => r.items.map(([n]) => n)));
    for (const n of names) expect(SAMPLE_KINDS, n).toContain(itemSample(n));
    for (const k of Object.values(EXIT_SAMPLES)) expect(SAMPLE_KINDS).toContain(k);
  });
  it('picks the right picture', () => {
    expect(itemSample('Carpet / floor stains')).toBe('carpet');
    expect(itemSample('Flooring')).toBe('wood');
    expect(itemSample('Floor (oil stains)')).toBe('oil');
    expect(itemSample('Stove drip pans / burner grates')).toBe('stove');
    expect(itemSample('Sauna')).toBe('');
  });
  it('every picture has two captions', () => {
    for (const k of SAMPLE_KINDS) expect(SAMPLE_CAPTIONS[k]).toHaveLength(2);
  });
});

it('every picture has a gallery title', async () => {
  const { SAMPLE_KINDS, SAMPLE_TITLES } = await import('../src/components/SampleArt.jsx');
  for (const k of SAMPLE_KINDS) expect(SAMPLE_TITLES[k], k).toBeTruthy();
});

describe('item matching edge cases', () => {
  it('does not read "toilet" as oil', () => expect(itemSample('Toilet')).toBe('toilet'));
  it('does not read "cracks" as oven racks', () => expect(itemSample('Shower grout & caulk (mold/cracks)')).toBe('grout'));
});

describe('example photos', () => {
  it('every photo file is credited and every credit has its file, in good/bad pairs', async () => {
    const { readdirSync } = await import('node:fs');
    const { SAMPLE_CREDITS } = await import('../src/lib/sampleCredits');
    const { SAMPLE_KINDS } = await import('../src/components/SampleArt');
    const files = readdirSync('public/samples').map((f) => f.replace(/\.webp$/, '')).sort();
    expect(files).toEqual(Object.keys(SAMPLE_CREDITS).sort());
    for (const slot of files) {
      const [kind, side] = slot.split('-');
      expect(SAMPLE_KINDS).toContain(kind);
      expect(files).toContain(`${kind}-${side === 'good' ? 'bad' : 'good'}`);
      expect(SAMPLE_CREDITS[slot].every(Boolean)).toBe(true);
    }
  });
});
