// Automatic cloud backup, encrypted on this phone before upload, and email/text deadline reminders.
// A random 256-bit key is made on the phone. It encrypts backups (AES-GCM) and derives the tokens the server uses to
// find them, so the server holds only ciphertext. The key is shown as a recovery code: without it a backup can't be
// opened, by us or anyone.
import { buildBackup, readBackup } from './backup';
import { buildReminders } from './reminders';
import { getAllPhotos } from './photos';
import { getLang, t } from './i18n';
import { storageSuffix } from './session';
import { apiBase } from './platform';

const KEY = 'move-proof-cloud' + storageSuffix(); // per account (see session.js)
const PART = 4_000_000; // stays under the server's 4 MiB part limit
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // Crockford base32: no I, L, O, U
const AUTO_EVERY_MS = 6 * 60 * 60 * 1000;

const load = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
};
const save = (patch) => {
  const next = { ...load(), ...patch };
  localStorage.setItem(KEY, JSON.stringify(next));
  window.dispatchEvent(new Event('ds:cloud'));
  return next;
};
export const cloudSettings = load;

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const unhex = (s) => Uint8Array.from(s.match(/../g), (h) => parseInt(h, 16));

export function encodeRecovery(bytes) {
  let bits = '';
  for (const b of bytes) bits += b.toString(2).padStart(8, '0');
  let out = '';
  for (let i = 0; i < bits.length; i += 5) out += ALPHABET[parseInt(bits.slice(i, i + 5).padEnd(5, '0'), 2)];
  return out.match(/.{1,4}/g).join('-');
}

export function decodeRecovery(code) {
  const clean = code.toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  if (clean.length !== 52 || [...clean].some((c) => !ALPHABET.includes(c))) return null;
  const bits = [...clean].map((c) => ALPHABET.indexOf(c).toString(2).padStart(5, '0')).join('');
  return Uint8Array.from({ length: 32 }, (_, i) => parseInt(bits.slice(i * 8, i * 8 + 8), 2));
}

async function token(keyHex, purpose) {
  return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`move-proof:${purpose}:${keyHex}`)));
}

const aes = (keyHex) => crypto.subtle.importKey('raw', unhex(keyHex), 'AES-GCM', false, ['encrypt', 'decrypt']);

export async function encrypt(keyHex, bytes) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aes(keyHex), bytes));
  const out = new Uint8Array(4 + 12 + ct.length);
  out.set(new TextEncoder().encode('MPB1'));
  out.set(iv, 4);
  out.set(ct, 16);
  return out;
}

export async function decrypt(keyHex, bytes) {
  if (new TextDecoder().decode(bytes.slice(0, 4)) !== 'MPB1') throw new Error('Not a Move Proof cloud backup.');
  try {
    return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(4, 16) }, await aes(keyHex), bytes.slice(16)));
  } catch {
    throw new Error(t('That recovery code doesn’t open this backup.'));
  }
}

async function api(path, { method = 'GET', body, tok, type } = {}) {
  const res = await fetch(`${apiBase()}/api/${path}`, { method, body, headers: { ...(tok && { authorization: `Bearer ${tok}` }), ...(type && { 'content-type': type }) } });
  if (!res.ok) {
    let msg = `Server error ${res.status}`;
    try {
      msg = (await res.json()).error || msg;
    } catch {
      /* not JSON */
    }
    throw Object.assign(new Error(msg), { status: res.status });
  }
  return res;
}

// The server's answer is kept for the session, but a failed check isn't: a dropped connection at startup would
// otherwise hide sign-in and cloud backup until the app is reloaded. A failed check is retried once.
let status = null;
const fetchStatus = () => api('backup?status').then((r) => r.json());
const serverStatus = () =>
  (status ??= fetchStatus()
    .catch(() => new Promise((r) => setTimeout(r, 1500)).then(fetchStatus))
    .catch(() => {
      status = null;
      return { unreachable: true };
    }));

/** Whether this deployment has cloud storage set up. */
export const cloudAvailable = async () => (await serverStatus()).configured === true;

/** Whether this deployment can send reminder emails or texts. */
export const remindersAvailable = async () => (await serverStatus()).reminders === true;

/** Clerk's publishable key when this deployment offers sign-in, else ''. */
export const accountsKey = async () => (await serverStatus()).clerk || '';

/** Sign-in for the login screen: { key } when offered, { key: '' } when not set up, { unreachable } when unknown. */
export const accountsStatus = async () => {
  const s = await serverStatus();
  return s.unreachable ? { unreachable: true } : { key: s.clerk || '' };
};

/** Turns cloud backup on with a new key (or an existing one from a recovery code). Returns the recovery code. */
export function enableCloud(keyBytes = crypto.getRandomValues(new Uint8Array(32))) {
  save({ key: hex(keyBytes), enabled: true, error: '' });
  saveToAccount().catch(() => {});
  return encodeRecovery(keyBytes);
}

// ---------- Account (optional sign-in) ----------
// While signed in, the backup and reminder keys are also kept with the account, so a new phone can sign in to restore.

let accountToken = null; // async () => Clerk session token, while signed in

export function setAccountSession(getToken) {
  accountToken = getToken;
}

/** The keys saved with the signed-in account: { key?, remindKey? }. */
export async function accountKeys() {
  if (!accountToken) return {};
  return (await (await api('account', { tok: await accountToken() })).json()).keys || {};
}

/** Saves this phone's keys to the signed-in account. Pass fields to save (null clears); default is this phone's. */
export async function saveToAccount(keys) {
  if (!accountToken) return;
  const s = load();
  const body = keys || { ...(s.key && { key: s.key }), ...(s.remindKey && { remindKey: s.remindKey }) };
  if (!Object.keys(body).length) return;
  await api('account', { method: 'PUT', tok: await accountToken(), type: 'application/json', body: JSON.stringify(body) });
}

/** Uses the reminder key saved with the account, so this phone updates the same reminders. */
export const adoptReminderKey = (remindKey) => save({ remindKey });

export const recoveryCode = () => (load().key ? encodeRecovery(unhex(load().key)) : '');

export async function disableCloud({ deleteRemote }) {
  const s = load();
  if (deleteRemote && s.key) {
    await api('backup', { method: 'DELETE', tok: await token(s.key, 'backup') });
    if (accountToken && (await accountKeys()).key === s.key) await saveToAccount({ key: null });
  }
  save({ enabled: false, ...(deleteRemote && { key: '', lastAt: null, lastSig: '' }) });
}

async function signature(state) {
  const photos = await getAllPhotos();
  const ids = photos.map((p) => `${p.id}:${p.ots?.status || ''}`).sort().join();
  return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(state) + ids)));
}

let running = null;

/** Encrypts and uploads a full backup. */
export function backupNow(state, { onProgress } = {}) {
  if (running) return running;
  running = (async () => {
    const s = load();
    if (!s.key) throw new Error('Cloud backup is off.');
    try {
      const sig = await signature(state);
      const { file } = await buildBackup(state);
      const sealed = await encrypt(s.key, new Uint8Array(await file.arrayBuffer()));
      const tok = await token(s.key, 'backup');
      const gen = Date.now();
      const parts = Math.ceil(sealed.length / PART);
      for (let i = 0; i < parts; i++) {
        await api(`backup?gen=${gen}&part=${i}`, { method: 'PUT', body: sealed.slice(i * PART, (i + 1) * PART), tok, type: 'application/octet-stream' });
        onProgress?.((i + 1) / parts);
      }
      await api('backup', { method: 'POST', body: JSON.stringify({ gen, parts, bytes: sealed.length }), tok, type: 'application/json' });
      return save({ lastAt: Date.now(), lastBytes: sealed.length, lastSig: sig, error: '' });
    } catch (e) {
      save({ error: e.message });
      throw e;
    }
  })().finally(() => {
    running = null;
  });
  return running;
}

/** Backs up if it's on, online, and something changed since the last backup (checked at most every few hours). */
export async function autoBackup(state) {
  const s = load();
  if (!s.enabled || !s.key || !navigator.onLine || running) return;
  if (s.lastAt && Date.now() - s.lastAt < AUTO_EVERY_MS) return;
  if (s.lastSig && s.lastSig === (await signature(state))) return save({ lastAt: Date.now() });
  await backupNow(state).catch(() => {});
}

/** Downloads and decrypts the backup a recovery code (or a key saved with the account) opens. Returns readBackup's result, plus savedAt. */
export async function fetchCloudBackup(code, { keyHex: given } = {}) {
  const bytes = given ? unhex(given) : decodeRecovery(code);
  if (!bytes) throw new Error(t('That isn’t a valid recovery code. It has 52 letters and numbers.'));
  const keyHex = hex(bytes);
  const tok = await token(keyHex, 'backup');
  let manifest;
  try {
    manifest = await (await api('backup', { tok })).json();
  } catch (e) {
    throw e.status === 404 ? new Error(t('No cloud backup was found for that recovery code.')) : e;
  }
  const chunks = [];
  for (let i = 0; i < manifest.parts; i++) chunks.push(new Uint8Array(await (await api(`backup?gen=${manifest.gen}&part=${i}`, { tok })).arrayBuffer()));
  const sealed = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
  chunks.reduce((at, c) => (sealed.set(c, at), at + c.length), 0);
  const plain = await decrypt(keyHex, sealed);
  const data = await readBackup(new File([plain], 'cloud-backup.json', { type: 'application/json' }));
  return { ...data, savedAt: manifest.savedAt, keyBytes: bytes };
}

// ---------- Reminders ----------

/** Email/text reminders use their own key, so they work with or without cloud backup. */
function reminderKey() {
  const s = load();
  if (s.remindKey) return s.remindKey;
  const { remindKey } = save({ remindKey: hex(crypto.getRandomValues(new Uint8Array(32))) });
  saveToAccount({ remindKey }).catch(() => {});
  return remindKey;
}

export async function syncReminders(state, contact = load().remind) {
  if (!contact?.on) return;
  const reminders = buildReminders(state)
    .filter((r) => r.date && r.id !== 'backup')
    .map(({ id, date, title, detail }) => ({ id, date, title, detail }));
  const sig = JSON.stringify([contact.email, contact.phone, reminders, getLang()]);
  if (sig === load().remindSig) return;
  await api('reminders', {
    method: 'PUT',
    tok: await token(reminderKey(), 'reminders'),
    type: 'application/json',
    body: JSON.stringify({ email: contact.email, phone: contact.phone, reminders, lang: getLang() }),
  });
  save({ remindSig: sig, remindAt: Date.now() });
}

export async function setReminderContact(state, contact) {
  save({ remind: contact, remindSig: '' });
  if (contact.on) await syncReminders(state, contact);
  else await api('reminders', { method: 'DELETE', tok: await token(reminderKey(), 'reminders') });
}
