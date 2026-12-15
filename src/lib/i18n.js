// English/Spanish for the app's screens. English text is the key: t('Save') looks up the Spanish in src/i18n/es/*.js
// and falls back to the English. Placeholders use {name}: t('Send by {date}', { date }).
// Documents that go to the other side or a court (reports, packets, letters, emails) stay in English.
import { useSyncExternalStore } from 'react';

const KEY = 'move-proof-lang';
const dicts = import.meta.glob('../i18n/es/*.js', { eager: true });
const ES = Object.assign({}, ...Object.values(dicts).map((m) => m.default));

const initial = () => {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'en' || saved === 'es') return saved;
  } catch {
    /* storage blocked */
  }
  return globalThis.navigator?.language?.toLowerCase().startsWith('es') ? 'es' : 'en';
};

let lang = initial();
const listeners = new Set();
if (globalThis.document) document.documentElement.lang = lang;

export const getLang = () => lang;

export function setLang(next) {
  lang = next === 'es' ? 'es' : 'en';
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    /* storage blocked */
  }
  if (globalThis.document) document.documentElement.lang = lang;
  listeners.forEach((fn) => fn());
}

export const useLang = () =>
  useSyncExternalStore(
    (fn) => (listeners.add(fn), () => listeners.delete(fn)),
    () => lang
  );

export function t(s, vars) {
  let out = (lang === 'es' && ES[s]) || s;
  if (vars) out = out.replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m));
  return out;
}

/** Plural helper: tn(n, '{n} photo', '{n} photos'). */
export const tn = (n, one, many, vars) => t(n === 1 ? one : many, { n, ...vars });

/** For tests: every Spanish entry. */
export const SPANISH = ES;
