import { useEffect, useState } from 'react';
import { COPY } from '../content/copy';

const KEY = 'waybill/just-completed';

/** Called right after a trip is completed, so Today can confirm it once. */
export function markDone(plate: string): void {
  try {
    sessionStorage.setItem(KEY, plate);
  } catch {
    /* no confirmation then; the trip is still completed */
  }
}

/** A short "Trip completed" with a check that draws itself; shown once, then gone. */
export function DoneFlash() {
  const [plate] = useState(() => {
    try {
      const v = sessionStorage.getItem(KEY);
      sessionStorage.removeItem(KEY);
      return v;
    } catch {
      return null;
    }
  });
  const [visible, setVisible] = useState(plate !== null);
  useEffect(() => {
    if (!visible) return;
    const id = window.setTimeout(() => setVisible(false), 2200);
    return () => window.clearTimeout(id);
  }, [visible]);
  if (!visible) return null;
  return (
    <div className="done-flash" role="status">
      <svg viewBox="0 0 52 52" aria-hidden="true">
        <circle cx="26" cy="26" r="24" />
        <path d="M15 27l7 7 15-16" />
      </svg>
      <span>
        <strong>{COPY.done.title}</strong>
        {plate}
      </span>
    </div>
  );
}
