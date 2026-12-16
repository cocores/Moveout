// App state: a single JSON document autosaved to localStorage (photos live in IndexedDB).
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { buildSeed } from './seed';
import { clearPhotos } from './photos';
import { storageSuffix } from './session';
import { markSamples } from './samples';

const KEY = 'deposit-shield-state-v1' + storageSuffix(); // per account (see session.js)
const Ctx = createContext(null);

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? markSamples(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function StoreProvider({ children }) {
  const [state, setState] = useState(load);
  const [savedAt, setSavedAt] = useState(null);
  const [saveError, setSaveError] = useState(null);
  const seeding = useRef(false);

  useEffect(() => {
    if (state || seeding.current) return;
    seeding.current = true;
    buildSeed().then((s) => setState(s));
  }, [state]);

  useEffect(() => {
    if (!state) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      setSavedAt(Date.now());
      setSaveError(null);
    } catch (e) {
      setSaveError(e.message || 'Storage full');
    }
  }, [state]);

  // update(draft => { ...mutate draft... })
  const update = useCallback((fn) => {
    setState((prev) => {
      const draft = structuredClone(prev);
      fn(draft);
      return draft;
    });
  }, []);

  const resetDemo = useCallback(async () => {
    await clearPhotos();
    localStorage.removeItem(KEY);
    seeding.current = true;
    const s = await buildSeed();
    setState(s);
  }, []);

  const replaceState = useCallback((next) => {
    seeding.current = true;
    setState(markSamples(next)); // a backup from before samples were flagged still shows them as samples
  }, []);

  return <Ctx.Provider value={{ state, update, savedAt, saveError, resetDemo, replaceState }}>{children}</Ctx.Provider>;
}

export const useStore = () => useContext(Ctx);

// Simple hash router: #/a/b/c
export function useRoute() {
  const get = () => (location.hash.replace(/^#\/?/, '') || '').split('/').filter(Boolean);
  const [parts, setParts] = useState(get);
  useEffect(() => {
    const on = () => {
      setParts(get());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return parts;
}

export const go = (path) => {
  location.hash = '#/' + path.replace(/^\//, '');
};

/* Derived helpers */
export function renterStats(apt) {
  const items = apt.rooms.flatMap((r) => r.items);
  const done = items.filter((i) => i.status).length;
  const issues = items.filter((i) => i.status === 'issue');
  return { total: items.length, done, issues, pct: items.length ? Math.round((done / items.length) * 100) : 0 };
}

export function landlordStats(unit) {
  const items = unit.rooms.flatMap((r) => r.items.map((i) => ({ ...i, room: r.name, roomId: r.id })));
  const deductions = items.filter((i) => i.moveOut.status === 'damaged' || i.moveOut.status === 'missing');
  const total = deductions.reduce((s, i) => s + (Number(i.moveOut.cost) || 0), 0);
  const baselinePhotos = items.reduce((s, i) => s + i.moveIn.photos.length, 0);
  const roomsDone = unit.rooms.filter((r) => r.roomOk || r.items.every((i) => i.moveOut.status)).length;
  return { items, deductions, total, net: (Number(unit.deposit) || 0) - total, baselinePhotos, roomsDone };
}
