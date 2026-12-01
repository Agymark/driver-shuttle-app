import type { Assignment } from '../domain/types';
import type { BreakWindow } from '../domain/punctuality';
import { clockTimeAt, formatMinutes } from '../domain/time';
import { COPY } from '../content/copy';
import { CoffeeIcon } from './Icons';

const t = COPY.breakTime;

/**
 * Between two trips: a clear "you are on a break" block with the time left, how much of
 * the break has gone, and when to leave for the next trip. During the break the next
 * trip has not started, so the dispatcher can still change it.
 */
export function BreakPanel({
  window: w,
  next,
  now,
  offset,
}: {
  window: BreakWindow;
  next: Assignment;
  now: number;
  offset: number;
}) {
  const left = Math.max(1, Math.ceil((w.until - now) / 60_000));
  const gone = Math.min(1, Math.max(0, (now - w.from) / (w.until - w.from)));
  const leave = clockTimeAt(new Date(w.until).toISOString(), offset);
  return (
    <section className="break enter" aria-label={t.title}>
      <span className="break__icon" aria-hidden="true">
        <CoffeeIcon />
      </span>
      <div className="break__text">
        <span className="break__label">{t.title}</span>
        <strong className="break__big">{t.left(formatMinutes(left))}</strong>
        <span className="break__sub">{t.leaveBy(leave, next.start.place)}</span>
      </div>
      <div
        className="break__bar"
        role="progressbar"
        aria-label={t.title}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(gone * 100)}
      >
        <i style={{ width: `${gone * 100}%` }} />
      </div>
    </section>
  );
}
