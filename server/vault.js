// Server side of cloud backup and email/text reminders. The handlers take a `store` so they can be tested without
// Vercel Blob. Backups arrive already encrypted on the phone: the server only ever sees ciphertext and a token hash.
import { createHash, randomBytes } from 'node:crypto';

const PART_MAX = 4 * 1024 * 1024; // under the 4.5 MB request limit of Vercel Functions
const VAULT_MAX = 600 * 1024 * 1024;

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const sha = (s) => createHash('sha256').update(s).digest('hex');

/** The vault a bearer token opens. Tokens are 64 hex characters derived from a key that never leaves the phone. */
function vaultFor(req) {
  const m = (req.headers.get('authorization') || '').match(/^Bearer ([0-9a-f]{64})$/);
  return m ? sha(m[1]).slice(0, 40) : null;
}

export function backupHandlers(store, configured, remindersConfigured = () => false, extraStatus = () => ({})) {
  const manifestPath = (v) => `vaults/${v}/manifest.json`;
  const readManifest = async (v) => {
    const text = await store.getText(manifestPath(v));
    return text ? JSON.parse(text) : null;
  };

  return {
    async GET(req) {
      const url = new URL(req.url);
      if (url.searchParams.has('status')) return json({ configured: configured(), reminders: configured() && remindersConfigured(), ...extraStatus() });
      const v = vaultFor(req);
      if (!v) return json({ error: 'unauthorized' }, 401);
      const gen = url.searchParams.get('gen');
      const part = url.searchParams.get('part');
      if (gen == null) {
        const m = await readManifest(v);
        return m ? json(m) : json({ error: 'not found' }, 404);
      }
      if (!/^\d+$/.test(gen) || !/^\d+$/.test(part || '')) return json({ error: 'bad request' }, 400);
      const stream = await store.getStream(`vaults/${v}/${gen}/part-${part}`);
      return stream ? new Response(stream, { headers: { 'content-type': 'application/octet-stream', 'cache-control': 'no-store' } }) : json({ error: 'not found' }, 404);
    },

    /** Upload one encrypted part of a new backup generation. */
    async PUT(req) {
      const v = vaultFor(req);
      if (!v) return json({ error: 'unauthorized' }, 401);
      const url = new URL(req.url);
      const gen = url.searchParams.get('gen');
      const part = url.searchParams.get('part');
      if (!/^\d{1,16}$/.test(gen || '') || !/^\d{1,4}$/.test(part || '')) return json({ error: 'bad request' }, 400);
      const body = new Uint8Array(await req.arrayBuffer());
      if (!body.length || body.length > PART_MAX) return json({ error: 'part too large' }, 413);
      if ((Number(part) + 1) * PART_MAX > VAULT_MAX) return json({ error: 'backup too large' }, 413);
      await store.put(`vaults/${v}/${gen}/part-${part}`, body);
      return json({ ok: true });
    },

    /** Point the vault at a finished generation, then delete older ones. */
    async POST(req) {
      const v = vaultFor(req);
      if (!v) return json({ error: 'unauthorized' }, 401);
      let m;
      try {
        m = await req.json();
      } catch {
        return json({ error: 'bad request' }, 400);
      }
      if (!/^\d{1,16}$/.test(String(m?.gen)) || !Number.isInteger(m.parts) || m.parts < 1 || m.parts * PART_MAX > VAULT_MAX) return json({ error: 'bad request' }, 400);
      for (let i = 0; i < m.parts; i++) if (!(await store.exists(`vaults/${v}/${m.gen}/part-${i}`))) return json({ error: `part ${i} missing` }, 409);
      const manifest = { gen: String(m.gen), parts: m.parts, bytes: Number(m.bytes) || 0, savedAt: new Date().toISOString() };
      await store.put(manifestPath(v), JSON.stringify(manifest));
      const old = (await store.list(`vaults/${v}/`)).filter((p) => !p.endsWith('manifest.json') && !p.startsWith(`vaults/${v}/${manifest.gen}/`));
      if (old.length) await store.del(old);
      return json(manifest);
    },

    async DELETE(req) {
      const v = vaultFor(req);
      if (!v) return json({ error: 'unauthorized' }, 401);
      const all = await store.list(`vaults/${v}/`);
      if (all.length) await store.del(all);
      return json({ ok: true });
    },
  };
}

// ---------- Reminders ----------

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i;
const PHONE = /^\+[1-9]\d{7,14}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
/** Days before a deadline when a reminder goes out (0 = the day itself). */
const LEAD_DAYS = [7, 1, 0];

function cleanReminders(body) {
  const email = String(body?.email || '').trim();
  const phone = String(body?.phone || '').replace(/[\s()-]/g, '');
  if (email && !EMAIL.test(email)) return { error: 'That email address doesn’t look right.' };
  if (phone && !PHONE.test(phone)) return { error: 'Enter the phone number with its country code, like +1 555 123 4567.' };
  if (!email && !phone) return { error: 'Add an email address or a phone number.' };
  const reminders = (Array.isArray(body.reminders) ? body.reminders : [])
    .filter((r) => r && DATE.test(r.date) && r.title)
    .slice(0, 50)
    .map((r) => ({ id: String(r.id).slice(0, 80), date: r.date, title: String(r.title).slice(0, 140), detail: String(r.detail || '').slice(0, 280) }));
  return { email, phone, reminders, lang: body.lang === 'es' ? 'es' : 'en' };
}

export function reminderHandlers(store, appUrl) {
  return {
    async PUT(req) {
      const v = vaultFor(req);
      if (!v) return json({ error: 'unauthorized' }, 401);
      let body;
      try {
        body = await req.json();
      } catch {
        return json({ error: 'bad request' }, 400);
      }
      const clean = cleanReminders(body);
      if (clean.error) return json(clean, 400);
      const path = `reminders/${v}.json`;
      const prev = JSON.parse((await store.getText(path)) || '{}');
      await store.put(path, JSON.stringify({ ...clean, sent: prev.sent || {}, unsub: prev.unsub || randomBytes(16).toString('hex'), updatedAt: new Date().toISOString(), app: appUrl(req) }));
      return json({ ok: true, count: clean.reminders.length });
    },
    async DELETE(req) {
      const v = vaultFor(req);
      if (!v) return json({ error: 'unauthorized' }, 401);
      await store.del([`reminders/${v}.json`]);
      return json({ ok: true });
    },
    /** One-click unsubscribe from an email link: ?unsubscribe=<id>.<code> */
    async GET(req) {
      const q = new URL(req.url).searchParams.get('unsubscribe') || '';
      const [v, code] = q.split('.');
      if (/^[0-9a-f]{40}$/.test(v || '')) {
        const path = `reminders/${v}.json`;
        const rec = JSON.parse((await store.getText(path)) || 'null');
        if (rec && rec.unsub === code) await store.del([path]);
      }
      return new Response('<!doctype html><meta name=viewport content="width=device-width"><p style="font:16px system-ui;padding:2rem">You won’t get any more Move Proof reminders. / Ya no recibirás más recordatorios de Move Proof.</p>', {
        headers: { 'content-type': 'text/html; charset=utf-8' },
      });
    },
  };
}

const daysBetween = (fromISO, toISO) => Math.round((Date.parse(toISO + 'T12:00:00Z') - Date.parse(fromISO + 'T12:00:00Z')) / 864e5);

/** Which reminders in a record are due today, and the keys to mark them sent. */
export function dueReminders(rec, todayISO) {
  const out = [];
  for (const r of rec.reminders || []) {
    const d = daysBetween(todayISO, r.date);
    if (!LEAD_DAYS.includes(d)) continue;
    const key = `${r.id}:${r.date}:${d}`;
    if (!rec.sent?.[key]) out.push({ ...r, days: d, key });
  }
  return out;
}

const TEXT = {
  en: { in: (d) => (d === 0 ? 'today' : d === 1 ? 'tomorrow' : `in ${d} days`), stop: 'Stop these reminders' },
  es: { in: (d) => (d === 0 ? 'hoy' : d === 1 ? 'mañana' : `en ${d} días`), stop: 'Dejar de recibir estos recordatorios' },
};

export function composeMessage(rec, due, unsubUrl) {
  const L = TEXT[rec.lang] || TEXT.en;
  const lines = due.map((r) => `• ${r.title} — ${L.in(r.days)} (${r.date})${r.detail ? `\n  ${r.detail}` : ''}`);
  const subject = due.length === 1 ? `Move Proof: ${due[0].title} ${L.in(due[0].days)}` : `Move Proof: ${due.length} deadlines coming up`;
  return { subject, text: `${lines.join('\n')}\n\n${rec.app || ''}\n\n${L.stop}: ${unsubUrl}`, sms: `Move Proof: ${due.map((r) => `${r.title} ${L.in(r.days)}`).join('; ')}`.slice(0, 300) };
}

/** Daily job: send what's due and record it, so a repeated run sends nothing twice. */
export async function runReminders(store, send, todayISO, unsubBase) {
  const tally = { checked: 0, sent: 0, failed: 0 };
  for (const path of await store.list('reminders/')) {
    const rec = JSON.parse((await store.getText(path)) || 'null');
    if (!rec) continue;
    tally.checked++;
    const due = dueReminders(rec, todayISO);
    if (!due.length) continue;
    const v = path.slice('reminders/'.length, -'.json'.length);
    const msg = composeMessage(rec, due, `${unsubBase}?unsubscribe=${v}.${rec.unsub}`);
    try {
      if (rec.email) await send.email(rec.email, msg.subject, msg.text);
      if (rec.phone) await send.sms(rec.phone, msg.sms);
      rec.sent = { ...rec.sent, ...Object.fromEntries(due.map((r) => [r.key, todayISO])) };
      // Forget sent markers for deadlines more than 60 days past.
      for (const k of Object.keys(rec.sent)) if (daysBetween(rec.sent[k], todayISO) > 60) delete rec.sent[k];
      await store.put(path, JSON.stringify(rec));
      tally.sent++;
    } catch {
      tally.failed++;
    }
  }
  return tally;
}
