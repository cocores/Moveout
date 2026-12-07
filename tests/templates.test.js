import { describe, expect, it } from 'vitest';
import { DEFAULT_PRICE_BOOK, addDays, buildLandlordRooms, buildRenterRooms, depreciate, landlordRoomFromPreset, lifeOf, renterRoomFromPreset } from '../src/lib/templates';

describe('depreciation', () => {
  it('prorates by remaining useful life', () => {
    expect(depreciate(150, 3, 4)).toBe(37.5);
    expect(depreciate(650, 4, 8)).toBe(325);
  });
  it('never goes below zero once the item is past its life', () => {
    expect(depreciate(650, 12, 8)).toBe(0);
  });
  it('charges full cost when age or life is unknown', () => {
    expect(depreciate(85, null, null)).toBe(85);
    expect(depreciate(150, '', 4)).toBe(150);
    expect(depreciate(150, 2, null)).toBe(150);
  });
  it('fills in useful life for price books saved before depreciation existed', () => {
    expect(lifeOf({ id: 'pb_carpet_replace', cost: 650 })).toBe(8);
    expect(lifeOf({ id: 'pb_clean', cost: 85 })).toBe(null);
    expect(lifeOf({ id: 'pb_custom', cost: 10, life: 3 })).toBe(3);
    expect(lifeOf(null)).toBe(null);
  });
  it('gives keys, cleaning and trash no depreciation', () => {
    const none = DEFAULT_PRICE_BOOK.filter((p) => p.life === null).map((p) => p.id);
    expect(none).toEqual(expect.arrayContaining(['pb_fob', 'pb_key', 'pb_clean', 'pb_trash']));
  });
});

describe('room templates', () => {
  it('builds renter rooms with fresh, unique ids', () => {
    const a = buildRenterRooms();
    const ids = a.flatMap((r) => [r.id, ...r.items.map((i) => i.id)]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(a[0].items[0]).toMatchObject({ status: null, photos: [], tags: [] });
  });
  it('builds landlord rooms from a template with price mappings', () => {
    const rooms = buildLandlordRooms('2br2ba');
    expect(rooms.map((r) => r.name)).toContain('Bedroom 2');
    expect(rooms[0].items[0].moveOut.status).toBe(null);
    for (const r of rooms) for (const i of r.items) expect(DEFAULT_PRICE_BOOK.some((p) => p.id === i.priceDamaged)).toBe(true);
  });
  it('creates preset and custom rooms', () => {
    expect(renterRoomFromPreset('laundry').items.length).toBeGreaterThan(0);
    expect(landlordRoomFromPreset('patio').name).toBe('Patio / Balcony');
    const custom = renterRoomFromPreset(null, 'Sunroom');
    expect(custom).toMatchObject({ key: 'custom', name: 'Sunroom', items: [] });
  });
});

it('adds calendar days across month ends', () => {
  expect(addDays('2026-12-15', 30)).toBe('2027-01-14');
});
