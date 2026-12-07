import { describe, expect, it } from 'vitest';
import { decodePayload, encodePayload, moveInSummary, summaryFingerprint, verifyReply } from '../src/lib/remoteSign';
import { buildLandlordRooms } from '../src/lib/templates';

const unit = () => {
  const rooms = buildLandlordRooms('studio');
  rooms[0].items[0].moveIn = { photos: [{ id: 'ph1', hash: 'abc', ts: 1 }], note: 'Good condition.' };
  return { id: 'u1', name: 'Harbor #3', address: '75 Harbor St', tenantName: 'Sam', rooms };
};

async function requested(u) {
  const requestedAt = 1000;
  const fp = await summaryFingerprint(moveInSummary(u, 'Co', requestedAt));
  u.signRequest = { fp, requestedAt };
  return fp;
}

describe('remote signing', () => {
  it('round-trips payloads through a link-safe encoding', async () => {
    const obj = { a: 'é ✓', n: [1, 2, 3], long: 'x'.repeat(5000) };
    const s = await encodePayload(obj);
    expect(s).toMatch(/^[zj][A-Za-z0-9_-]+$/);
    expect(s.length).toBeLessThan(200); // compressed
    expect(await decodePayload(s)).toEqual(obj);
  });

  it('accepts a reply for the unchanged inspection', async () => {
    const u = unit();
    const fp = await requested(u);
    expect(await verifyReply({ kind: 'movein-signed', fp }, u, 'Co')).toEqual({ ok: true });
  });

  it('rejects a reply after a note or photo changed', async () => {
    const u = unit();
    const fp = await requested(u);
    u.rooms[0].items[0].moveIn.note = 'Worn — noted at move-in.';
    expect((await verifyReply({ kind: 'movein-signed', fp }, u, 'Co')).ok).toBe(false);
    const v = unit();
    await requested(v);
    v.rooms[1].items[0].moveIn.photos.push({ id: 'ph2', hash: 'def', ts: 2 });
    expect((await verifyReply({ kind: 'movein-signed', fp }, v, 'Co')).ok).toBe(false);
  });

  it('rejects a reply to an older request', async () => {
    const u = unit();
    await requested(u);
    const r = await verifyReply({ kind: 'movein-signed', fp: 'stale' }, u, 'Co');
    expect(r).toMatchObject({ ok: false, reason: expect.stringMatching(/older version/) });
  });
});
