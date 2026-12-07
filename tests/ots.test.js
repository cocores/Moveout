import { afterEach, describe, expect, it, vi } from 'vitest';
import { describe as describeProof, fromHex, otsFile, stamp, toHex, upgrade } from '../src/lib/ots';

// A real response from a.pool.opentimestamps.org/digest: ops leading to a pending attestation at alice.btc.calendar.
const CALENDAR_REPLY =
  'f0087ba4ac84f67a960008f0208ab543c89f46efd5748baaef5d8200f6f0e695a0854d452617f8b8921ea0fbdb08f0106e11fd78e9f49ec8ab0a1699d7dd397908f120f841d8b4d492c4cda2097a20bc635bc0dabee20e6b717c23e3f059c23e0799f108f1046b15fa8cf008d929bce2520a39f40083dfe30d2ef90c8e2e2d68747470733a2f2f616c6963652e6274632e63616c656e6461722e6f70656e74696d657374616d70732e6f7267';
// Bitcoin attestation for block 925000: 0x00, tag, varbytes(varuint(height)).
const BITCOIN_REPLY = '000588960d73d71901' + '03' + 'c8ba38';

const respond = (hex, status = 200) => Promise.resolve(new Response(hex ? fromHex(hex) : null, { status }));
afterEach(() => vi.unstubAllGlobals());

describe('OpenTimestamps', () => {
  it('round-trips hex', () => {
    expect(toHex(fromHex('00ff10'))).toBe('00ff10');
  });

  it('stamps a digest and records the pending calendar', async () => {
    vi.stubGlobal('fetch', vi.fn((url) => (String(url).includes('a.pool') ? respond(CALENDAR_REPLY) : respond(null, 503))));
    const digest = new Uint8Array(32).fill(7);
    const proof = await stamp(digest);
    expect(proof).toMatchObject({ v: 1, status: 'pending', digest: toHex(digest) });
    const info = await describeProof(proof);
    expect(info.pending).toEqual(['https://alice.btc.calendar.opentimestamps.org']);
    expect(info.bitcoin).toEqual([]);
  });

  it('fails when no calendar is reachable', async () => {
    vi.stubGlobal('fetch', vi.fn(() => respond(null, 503)));
    await expect(stamp(new Uint8Array(32))).rejects.toThrow('No calendar reachable');
  });

  it('stays pending while the calendar answers 404, then confirms with a Bitcoin attestation', async () => {
    vi.stubGlobal('fetch', vi.fn(() => respond(CALENDAR_REPLY)));
    const proof = await stamp(new Uint8Array(32).fill(1));

    vi.stubGlobal('fetch', vi.fn(() => respond(null, 404)));
    const still = await upgrade(proof);
    expect(still.status).toBe('pending');
    expect(still.tree).toBe(proof.tree);

    const calls = [];
    vi.stubGlobal('fetch', vi.fn((url) => (calls.push(String(url)), respond(BITCOIN_REPLY))));
    const done = await upgrade(proof);
    expect(calls[0]).toMatch(/^https:\/\/alice\.btc\.calendar\.opentimestamps\.org\/timestamp\/[0-9a-f]+$/);
    // The calendar's commitment includes its own prefix and suffix, so it isn't a bare 32-byte hash.
    expect(calls[0]).toContain('6b15fa8c');
    expect(done).toMatchObject({ status: 'confirmed', bitcoinHeight: 925000 });
  });

  it('writes the standard .ots file header', async () => {
    vi.stubGlobal('fetch', vi.fn(() => respond(CALENDAR_REPLY)));
    const proof = await stamp(new Uint8Array(32).fill(2));
    const bytes = new Uint8Array(await otsFile(proof).arrayBuffer());
    expect(toHex(bytes.slice(0, 31))).toBe('004f70656e54696d657374616d7073000050726f6f6600bf89e2e884e89294');
    expect(bytes[31]).toBe(1); // version
    expect(bytes[32]).toBe(0x08); // sha256
    expect(toHex(bytes.slice(33, 65))).toBe(proof.digest);
  });
});
