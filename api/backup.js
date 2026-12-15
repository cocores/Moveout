import { backupHandlers } from '../server/vault.js';
import { blobConfigured, blobStore } from '../server/blobStore.js';

const remindersConfigured = () => !!((process.env.RESEND_API_KEY && process.env.REMINDER_FROM) || (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM));
const h = backupHandlers(blobStore, blobConfigured, remindersConfigured);
export const GET = h.GET;
export const PUT = h.PUT;
export const POST = h.POST;
export const DELETE = h.DELETE;
