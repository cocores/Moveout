import { useCallback } from 'react';
import { useStore } from '../lib/store';

/** Returns an updater scoped to one renter apartment: updApt(apt => { ...mutate... }) */
export function useApt(aptId) {
  const { update } = useStore();
  return useCallback(
    (fn) =>
      update((s) => {
        const a = s.renter.apartments.find((x) => x.id === aptId);
        if (a) fn(a, s);
      }),
    [update, aptId]
  );
}
