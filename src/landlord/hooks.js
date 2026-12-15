import { useCallback } from 'react';
import { useStore } from '../lib/store';
import { t } from '../lib/i18n';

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
  if (u.moveOut?.completedAt) return { label: t('Moved out'), tone: 'idle' };
  if (u.moveInSignoff) return { label: t('Occupied'), tone: 'good' };
  return { label: t('Needs move-in baseline'), tone: 'info' };
}
