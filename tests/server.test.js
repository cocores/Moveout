// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { backupHandlers, composeMessage, dueReminders, reminderHandlers, runReminders } from '../server/vault.js';

function memStore() {
  const m = new Map();
  return {
    m,
    put: async (p, b) => void m.set(p, typeof b === 'string' ? b : new Uint8Array(b)),
    getText: async (p) => (m.has(p) ? (typeof m.get(p) === 'string' ? m.get(p) : new TextDecoder().decode(m.get(p))) : null),
    getStream: async (p) => (m.has(p) ? new Response(m.get(p)).body : null),
    exists: async (p) => m.has(p),
    list: async (prefix) => [...m.keys()].filter((k) => k.startsWith(prefix)),
    del: async (ps) => ps.forEach((p) => m.delete(p)),
  };
}
const TOKEN = 'a'.repeat(64);
const req = (method, path, body, token = TOKEN) =>
  new Request(`https://app.test${path}`, { method, body, headers: token ? { authorization: `Bearer ${token}` } : {} });

describe('backup API', () => {
  it('stores parts, commits a manifest, serves it back and drops old generations', async () => {
    const s = memStore();
    const h = backupHandlers(s, () => true);
    expect((await h.GET(req('GET', '/api/backup?status', null, null))).status).toBe(200);
    expect((await h.GET(req('GET', '/api/backup', null, null))).status).toBe(401);
    expect((await h.PUT(req('PUT', '/api/backup?gen=1&part=0', new Uint8Array([1, 2, 3])))).status).toBe(200);
    expect((await h.POST(req('POST', '/api/backup', JSON.stringify({ gen: 1, parts: 2 })))).status).toBe(409);
    expect((await h.POST(req('POST', '/api/backup', JSON.stringify({ gen: 1, parts: 1, bytes: 3 })))).status).toBe(200);
    const m = await (await h.GET(req('GET', '/api/backup'))).json();
    expect(m).toMatchObject({ gen: '1', parts: 1, bytes: 3 });
    const part = new Uint8Array(await (await h.GET(req('GET', '/api/backup?gen=1&part=0'))).arrayBuffer());
    expect([...part]).toEqual([1, 2, 3]);
    await h.PUT(req('PUT', '/api/backup?gen=2&part=0', new Uint8Array([9])));
    await h.POST(req('POST', '/api/backup', JSON.stringify({ gen: 2, parts: 1 })));
    expect([...s.m.keys()].some((k) => k.includes('/1/'))).toBe(false);
    // A different token sees a different (empty) vault.
    expect((await h.GET(req('GET', '/api/backup', null, 'b'.repeat(64)))).status).toBe(404);
  });
});

describe('reminders', () => {
  it('validates contact details', async () => {
    const h = reminderHandlers(memStore(), () => 'https://app.test');
    const bad = await h.PUT(req('PUT', '/api/reminders', JSON.stringify({ email: 'nope', reminders: [] })));
    expect(bad.status).toBe(400);
  });

  it('sends each lead-time reminder once and unsubscribes', async () => {
    const s = memStore();
    const h = reminderHandlers(s, () => 'https://app.test');
    const body = { email: 'a@b.co', reminders: [{ id: 'r1', date: '2026-12-22', title: 'Refund due', detail: 'Unit 3' }], lang: 'es' };
    expect((await h.PUT(req('PUT', '/api/reminders', JSON.stringify(body)))).status).toBe(200);
    const sent = [];
    const send = { email: async (to, subject, text) => sent.push({ to, subject, text }), sms: async () => {} };
    await runReminders(s, send, '2026-12-15', 'https://app.test/api/reminders');
    await runReminders(s, send, '2026-12-15', 'https://app.test/api/reminders');
    await runReminders(s, send, '2026-12-16', 'https://app.test/api/reminders');
    expect(sent).toHaveLength(1);
    expect(sent[0].subject).toBe('Move Proof: Refund due en 7 días');
    const link = sent[0].text.match(/unsubscribe=(\S+)/)[1];
    await h.GET(new Request(`https://app.test/api/reminders?unsubscribe=${link}`));
    expect(await s.list('reminders/')).toEqual([]);
  });

  it('works out what is due', () => {
    const rec = { reminders: [{ id: 'x', date: '2026-12-16', title: 'T' }], sent: {} };
    expect(dueReminders(rec, '2026-12-15').map((r) => r.days)).toEqual([1]);
    expect(dueReminders(rec, '2026-12-10')).toEqual([]);
    expect(composeMessage({ lang: 'en' }, dueReminders(rec, '2026-12-15'), 'u').subject).toBe('Move Proof: T tomorrow');
  });
});
