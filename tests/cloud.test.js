import { describe, expect, it } from 'vitest';
import { decodeRecovery, decrypt, encodeRecovery, encrypt } from '../src/lib/cloud';

describe('cloud backup crypto', () => {
  const key = Uint8Array.from({ length: 32 }, (_, i) => i * 7);
  const hex = [...key].map((b) => b.toString(16).padStart(2, '0')).join('');

  it('round-trips the recovery code, forgiving case and look-alike letters', () => {
    const code = encodeRecovery(key);
    expect(code.replace(/-/g, '')).toHaveLength(52);
    expect([...decodeRecovery(code.toLowerCase())]).toEqual([...key]);
    expect(decodeRecovery('nope')).toBeNull();
  });

  it('encrypts and decrypts, and refuses the wrong key', async () => {
    const data = new TextEncoder().encode('hello deposit');
    const sealed = await encrypt(hex, data);
    expect(new TextDecoder().decode(await decrypt(hex, sealed))).toBe('hello deposit');
    await expect(decrypt('00'.repeat(32), sealed)).rejects.toThrow('recovery code');
  });
});
