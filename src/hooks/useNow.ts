import { useEffect, useState } from 'react';

/**
 * Current time in epoch ms, re-evaluated every `tickMs` and whenever the tab
 * becomes visible again. `skewMs` is the demo clock offset (0 = real time).
 */
export function useNow(skewMs: number, tickMs = 15_000): number {
  const [real, setReal] = useState(() => Date.now());

  useEffect(() => {
    const refresh = (): void => setReal(Date.now());
    const id = window.setInterval(refresh, tickMs);
    const onVisible = (): void => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [tickMs]);

  return real + skewMs;
}
