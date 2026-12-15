import { reminderHandlers } from '../server/vault.js';
import { blobStore } from '../server/blobStore.js';

const appUrl = (req) => process.env.APP_URL || new URL(req.url).origin;
const h = reminderHandlers(blobStore, appUrl);
export const GET = h.GET;
export const PUT = h.PUT;
export const DELETE = h.DELETE;
