import { backupHandlers } from '../server/vault.js';
import { blobConfigured, blobStore } from '../server/blobStore.js';

const h = backupHandlers(blobStore, blobConfigured);
export const GET = h.GET;
export const PUT = h.PUT;
export const POST = h.POST;
export const DELETE = h.DELETE;
