import { useCallback } from 'react';
import { useStore } from '../lib/store';

/** updUnit(unit => { ...mutate... }, state) scoped to one landlord unit. */
export function useUnit(unitId) {
  const { update } = useStore();
  return useCallback(
    (fn) =>
      update((s) => {
        const u = s.landlord.units.find((x) => x.id === unitId);
        if (u) fn(u, s);
      }),
    [update, unitId]
  );
}

export function unitStatus(u) {
  if (u.moveOut?.completedAt) return { label: 'Moved out', tone: 'bg-slate-700 text-slate-200' };
  if (u.moveInSignoff) return { label: 'Occupied · ready for move-out', tone: 'bg-sky-500/20 text-sky-300' };
  return { label: 'Awaiting move-in baseline', tone: 'bg-yellow-400/20 text-yellow-300' };
}
