import type { Assignment } from '../domain/types';
import { COPY } from '../content/copy';
import { PlusDay } from './Chip';
import { crossesMidnight, endClock, startClock } from './view';

/** Pickup and drop-off as two plain rows on a vertical line. */
export function Places({ assignment: a, withTimes = false }: { assignment: Assignment; withTimes?: boolean }) {
  return (
    <ol className="places">
      <li className="places__row">
        <span className="places__label">
          {COPY.journey.pickup}
          {withTimes && <span className="places__time mono"> · {startClock(a)}</span>}
        </span>
        <span className="places__name">{a.start.place}</span>
      </li>
      <li className="places__row places__row--end">
        <span className="places__label">
          {COPY.journey.dropoff}
          {withTimes && (
            <span className="places__time mono">
              {' · '}
              {endClock(a)}
              {crossesMidnight(a) && <PlusDay />}
            </span>
          )}
        </span>
        <span className="places__name">{a.end.place}</span>
      </li>
    </ol>
  );
}
