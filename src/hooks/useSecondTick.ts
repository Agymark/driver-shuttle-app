import { useEffect, useState } from 'react';

/** "Now" (with demo clock skew) re-evaluated every second, for countdowns only. */
export function useSecondTick(skewMs: number): number {
  const [real, setReal] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setReal(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return real + skewMs;
}
