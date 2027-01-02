import { useEffect, useState } from 'react';
import { loadStates, statesAreLoaded } from './states';

/** Load state boundary data only when a panel needs it. */
export function useStatesReady(active: boolean): boolean {
  const [ready, setReady] = useState(statesAreLoaded);

  useEffect(() => {
    if (!active || ready) return undefined;
    let cancelled = false;
    loadStates()
      .then(() => {
        if (!cancelled) setReady(true);
      })
      .catch(() => {
        // Keep the previous state if the boundary data cannot load.
      });
    return () => {
      cancelled = true;
    };
  }, [active, ready]);

  return ready;
}
