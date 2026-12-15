import { backupHandlers } from '../server/vault.js';
import { blobConfigured, blobStore } from '../server/blobStore.js';
import { withCors } from '../server/cors.js';

const remindersConfigured = () => !!((process.env.RESEND_API_KEY && process.env.REMINDER_FROM) || (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM));
// Sign-in is offered when Clerk and ACCOUNT_SECRET are set. The publishable key is public by design.
const clerkKey = () => process.env.CLERK_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || process.env.VITE_CLERK_PUBLISHABLE_KEY || '';
const accountStatus = () => (clerkKey() && process.env.CLERK_SECRET_KEY && process.env.ACCOUNT_SECRET && blobConfigured() ? { clerk: clerkKey() } : {});
const h = withCors(backupHandlers(blobStore, blobConfigured, remindersConfigured, accountStatus));
export const GET = h.GET;
export const PUT = h.PUT;
export const POST = h.POST;
export const DELETE = h.DELETE;
export const OPTIONS = h.OPTIONS;
