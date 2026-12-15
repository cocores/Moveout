// Daily scheduled job (see vercel.json "schedules"): emails and texts deadlines that are 7 days, 1 day or 0 days away.
import { handleSchedule } from '@vercel/schedules';
import { runReminders } from '../server/vault.js';
import { blobStore } from '../server/blobStore.js';

async function email(to, subject, text) {
  if (!process.env.RESEND_API_KEY) return;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: process.env.REMINDER_FROM, to: [to], subject, text }),
  });
  if (!res.ok) throw new Error(`email ${res.status}`);
}

async function sms(to, body) {
  const { TWILIO_ACCOUNT_SID: sid, TWILIO_AUTH_TOKEN: tok, TWILIO_FROM: from } = process.env;
  if (!sid || !tok || !from) return;
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: 'POST',
    headers: { authorization: `Basic ${Buffer.from(`${sid}:${tok}`).toString('base64')}`, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ To: to, From: from, Body: body }),
  });
  if (!res.ok) throw new Error(`sms ${res.status}`);
}

export const POST = handleSchedule(async (meta) => {
  const today = new Date(meta.scheduledAt).toISOString().slice(0, 10);
  const base = `${process.env.APP_URL || ''}/api/reminders`;
  const tally = await runReminders(blobStore, { email, sms }, today, base);
  console.log(`reminders ${today}`, tally);
});
