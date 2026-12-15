import { verifyToken } from '@clerk/backend';
import { accountHandlers } from '../server/account.js';
import { blobStore } from '../server/blobStore.js';
import { NATIVE_ORIGINS, withCors } from '../server/cors.js';

async function verify(req) {
  const m = (req.headers.get('authorization') || '').match(/^Bearer (\S+)$/);
  if (!m || !process.env.CLERK_SECRET_KEY) return null;
  // Tokens from the iPhone app name its own origin as the authorized party.
  const parties = [new URL(req.url).origin, process.env.APP_URL, ...NATIVE_ORIGINS].filter(Boolean);
  const payload = await verifyToken(m[1], { secretKey: process.env.CLERK_SECRET_KEY, authorizedParties: parties });
  return payload.sub || null;
}

const h = withCors(accountHandlers(blobStore, verify, () => process.env.ACCOUNT_SECRET || ''));
export const GET = h.GET;
export const PUT = h.PUT;
export const DELETE = h.DELETE;
export const OPTIONS = h.OPTIONS;
