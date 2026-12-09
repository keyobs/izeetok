import { useEffect, useState } from 'react';

/**
 * `active`, held true for at least `minDurationMs` from the moment it turns
 * on, so a short-lived state (a fast computation) stays visible long enough
 * to be noticed. Turning on again restarts the minimum.
 */
export const useMinimumDuration = (active: boolean, minDurationMs: number): boolean => {
  const [wasActive, setWasActive] = useState(active);
  // Each activation gets a key; the hold ends once its timer releases it.
  const [holdKey, setHoldKey] = useState(0);
  const [releasedKey, setReleasedKey] = useState(0);

  if (active !== wasActive) {
    setWasActive(active);
    if (active) setHoldKey((key) => key + 1);
  }

  useEffect(() => {
    if (holdKey === 0) return;
    const timer = setTimeout(() => setReleasedKey(holdKey), minDurationMs);
    return () => clearTimeout(timer);
  }, [holdKey, minDurationMs]);

  return active || holdKey !== releasedKey;
};
