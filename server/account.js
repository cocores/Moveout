// Accounts (Clerk sign-in). A signed-in phone stores its cloud backup key here, so a new phone only has to sign in to
// restore. Backups stay encrypted with that key; the key itself is stored sealed with a server secret
// (ACCOUNT_SECRET) and a per-user subkey, apart from the backups, and is only handed to that signed-in user.
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from 'node:crypto';

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const HEX64 = /^[0-9a-f]{64}$/;

const userKey = (secret, userId) => createHmac('sha256', secret).update(`move-proof:account:${userId}`).digest();
const pathFor = (userId) => `accounts/${createHash('sha256').update(userId).digest('hex').slice(0, 40)}.json`;

function seal(secret, userId, obj) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', userKey(secret, userId), iv);
  const ct = Buffer.concat([c.update(JSON.stringify(obj)), c.final()]);
  return JSON.stringify({ v: 1, iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), ct: ct.toString('base64') });
}

export function unseal(secret, userId, text) {
  const { iv, tag, ct } = JSON.parse(text);
  const d = createDecipheriv('aes-256-gcm', userKey(secret, userId), Buffer.from(iv, 'base64'));
  d.setAuthTag(Buffer.from(tag, 'base64'));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(ct, 'base64')), d.final()]).toString());
}

/**
 * @param store   same interface as server/vault.js uses
 * @param verify  async (req) => Clerk user id, or null when the request isn't signed in
 * @param secret  () => ACCOUNT_SECRET, or '' when accounts aren't set up
 */
export function accountHandlers(store, verify, secret) {
  const authed = async (req) => {
    if (!secret()) return { error: json({ error: 'accounts are not set up' }, 503) };
    const userId = await verify(req).catch(() => null);
    return userId ? { userId } : { error: json({ error: 'unauthorized' }, 401) };
  };
  const read = async (userId) => {
    const text = await store.getText(pathFor(userId));
    return text ? unseal(secret(), userId, text) : null;
  };

  return {
    /** The keys saved for this account, or null. */
    async GET(req) {
      const { userId, error } = await authed(req);
      if (error) return error;
      return json({ keys: await read(userId) });
    },

    /** Save this phone's keys to the account (fields left out are kept). */
    async PUT(req) {
      const { userId, error } = await authed(req);
      if (error) return error;
      let body;
      try {
        body = await req.json();
      } catch {
        return json({ error: 'bad request' }, 400);
      }
      const next = { ...(await read(userId)) };
      for (const k of ['key', 'remindKey']) {
        if (body?.[k] === undefined) continue;
        if (body[k] !== null && !HEX64.test(body[k])) return json({ error: 'bad request' }, 400);
        if (body[k] === null) delete next[k];
        else next[k] = body[k];
      }
      await store.put(pathFor(userId), seal(secret(), userId, next));
      return json({ keys: next });
    },

    /** Forget the keys saved for this account. Backups themselves are deleted from cloud backup settings. */
    async DELETE(req) {
      const { userId, error } = await authed(req);
      if (error) return error;
      await store.del([pathFor(userId)]);
      return json({ ok: true });
    },
  };
}
