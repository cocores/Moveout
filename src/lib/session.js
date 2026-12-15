// Small local flags for the login screen: whether it was shown, the last role picked, and who is signed in (so the
// home screen can show it without loading Clerk). Also which account's space this phone is showing: each account
// keeps its own places, photos and backup settings, apart from other accounts and from use without an account.
import { useSyncExternalStore } from 'react';

const KEY = 'move-proof-session';
const read = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
};
let snap = read();

export const session = () => snap;

export function setSession(patch) {
  snap = { ...read(), ...patch };
  localStorage.setItem(KEY, JSON.stringify(snap));
  window.dispatchEvent(new Event('ds:session'));
}

const sub = (fn) => {
  const on = () => ((snap = read()), fn());
  window.addEventListener('ds:session', on);
  window.addEventListener('storage', on);
  return () => {
    window.removeEventListener('ds:session', on);
    window.removeEventListener('storage', on);
  };
};
export const useSession = () => useSyncExternalStore(sub, () => snap);

/**
 * Suffix for this space's storage keys. `space` is the signed-in Clerk user id, or 'guest'. Data saved before
 * accounts existed has no suffix; it belongs to `owner` (the guest, until the first account on this phone keeps it).
 */
export function storageSuffix({ space = 'guest', owner = 'guest' } = read()) {
  return space === owner ? '' : `:${space.replace(/[^\w-]/g, '')}`;
}
