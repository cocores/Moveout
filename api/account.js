import { verifyToken } from '@clerk/backend';
import { accountHandlers } from '../server/account.js';
import { blobStore } from '../server/blobStore.js';
import { withCors } from '../server/cors.js';

const claims = (jwt) => {
  try {
    return JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString());
  } catch {
    return {};
  }
};

async function verify(req) {
  const m = (req.headers.get('authorization') || '').match(/^Bearer (\S+)$/);
  if (!m || !process.env.CLERK_SECRET_KEY) return null;
  const parties = [new URL(req.url).origin, process.env.APP_URL].filter(Boolean);
  // Browser tokens name the site they were issued to (azp), which must be ours. Session tokens from the iPhone app
  // (Clerk's native mode, as in its mobile SDKs) have no site and no azp; the signature and expiry are still checked.
  // Only session tokens (they carry a session id, sid) may skip it, not other tokens the instance can mint.
  const c = claims(m[1]);
  if (!c.azp && !c.sid) return null;
  const native = !c.azp;
  const payload = await verifyToken(m[1], { secretKey: process.env.CLERK_SECRET_KEY, authorizedParties: native ? undefined : parties });
  return payload.sub || null;
}

const h = withCors(accountHandlers(blobStore, verify, () => process.env.ACCOUNT_SECRET || ''));
export const GET = h.GET;
export const PUT = h.PUT;
export const DELETE = h.DELETE;
export const OPTIONS = h.OPTIONS;
