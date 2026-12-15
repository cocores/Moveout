// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { accountHandlers, unseal } from '../server/account.js';
import { memStore } from './helpers/memStore.js';
import { withCors } from '../server/cors.js';

const KEY = 'a'.repeat(64);
const verify = async (req) => ({ 'Bearer alice-jwt': 'user_alice', 'Bearer bob-jwt': 'user_bob' })[req.headers.get('authorization')] || null;
const req = (method, who, body) =>
  new Request('https://app.test/api/account', { method, body: body && JSON.stringify(body), headers: who ? { authorization: `Bearer ${who}-jwt` } : {} });

describe('account API', () => {
  it('keeps each signed-in user’s keys, sealed, and only gives them to that user', async () => {
    const s = memStore();
    const h = accountHandlers(s, verify, () => 'server-secret');
    expect((await h.GET(req('GET'))).status).toBe(401);
    expect((await h.GET(req('GET', 'mallory'))).status).toBe(401);
    expect(await (await h.GET(req('GET', 'alice'))).json()).toEqual({ keys: null });

    expect((await h.PUT(req('PUT', 'alice', { key: 'not hex' }))).status).toBe(400);
    expect((await h.PUT(req('PUT', 'alice', { key: KEY }))).status).toBe(200);
    expect((await (await h.PUT(req('PUT', 'alice', { remindKey: 'b'.repeat(64) }))).json()).keys).toEqual({ key: KEY, remindKey: 'b'.repeat(64) });

    // Stored sealed: the key never appears in the blob, and the wrong user or secret can't open it.
    const [path, blob] = [...s.m.entries()][0];
    expect(path).toMatch(/^accounts\/[0-9a-f]{40}\.json$/);
    expect(path).not.toContain('alice');
    expect(blob).not.toContain(KEY);
    expect(() => unseal('server-secret', 'user_bob', blob)).toThrow();
    expect(() => unseal('other-secret', 'user_alice', blob)).toThrow();

    expect(await (await h.GET(req('GET', 'bob'))).json()).toEqual({ keys: null });
    expect((await (await h.GET(req('GET', 'alice'))).json()).keys.key).toBe(KEY);

    expect((await (await h.PUT(req('PUT', 'alice', { key: null }))).json()).keys).toEqual({ remindKey: 'b'.repeat(64) });
    await h.DELETE(req('DELETE', 'alice'));
    expect(s.m.size).toBe(0);
  });

  it('is unavailable without a server secret', async () => {
    const h = accountHandlers(memStore(), verify, () => '');
    expect((await h.GET(req('GET', 'alice'))).status).toBe(503);
  });
});

describe('CORS for the iPhone app', () => {
  const h = withCors({ GET: async () => new Response('ok', { headers: { 'cache-control': 'no-store' } }) });
  const req = (origin, method = 'GET') => new Request('https://app.test/api/x', { method, headers: origin ? { origin } : {} });

  it('allows the app origin, with a preflight', async () => {
    const res = await h.GET(req('capacitor://localhost'));
    expect(res.headers.get('access-control-allow-origin')).toBe('capacitor://localhost');
    expect(await res.text()).toBe('ok');
    const pre = await h.OPTIONS(req('capacitor://localhost', 'OPTIONS'));
    expect(pre.status).toBe(204);
    expect(pre.headers.get('access-control-allow-headers')).toContain('authorization');
  });

  it('adds nothing for other sites', async () => {
    const res = await h.GET(req('https://evil.example'));
    expect(res.headers.get('access-control-allow-origin')).toBeNull();
    expect((await h.OPTIONS(req('https://evil.example', 'OPTIONS'))).headers.get('access-control-allow-origin')).toBeNull();
  });
});
