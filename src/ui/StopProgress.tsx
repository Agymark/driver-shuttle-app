import type { ItineraryStop } from '../domain/types';
import type { JourneyProgress } from '../domain/journey';
import { BusIcon } from './Icons';

/** Horizontal route bar: one dot per stop, the bus moving along it. */
export function StopProgress({ stops, progress }: { stops: ItineraryStop[]; progress: JourneyProgress }) {
  const last = Math.max(stops.length - 1, 1);
  const pct = (progress.position / last) * 100;
  const showAllTimes = stops.length <= 5;
  return (
    <div className="sprog" role="img" aria-label={`${progress.passed} of ${stops.length} stops reached`}>
      <div className="sprog__track">
        <span className="sprog__fill" style={{ width: `${pct}%` }} />
        {stops.map((stop, i) => {
          const state = i < progress.passed ? 'done' : i === progress.nextIndex ? 'next' : 'todo';
          return (
            <span
              key={`${stop.stop}-${i}`}
              className="sprog__dot"
              data-state={state}
              style={{ left: `${(i / last) * 100}%` }}
            >
              {(showAllTimes || i === 0 || i === stops.length - 1) && <span className="sprog__time">{stop.time}</span>}
            </span>
          );
        })}
        <span className="sprog__bus" style={{ left: `${pct}%` }}>
          <BusIcon />
        </span>
      </div>
    </div>
  );
}
