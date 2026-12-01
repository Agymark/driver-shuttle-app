import type { Assignment } from './types';
import {
  DEFAULT_OFFSET_MIN,
  addDaysToKey,
  formatOffset,
  itineraryDayOffsets,
  makeIso,
  parseOffsetMinutes,
  wallParts,
} from './time';

export interface JourneyProgress {
  /** Position along the itinerary in "stop space": 1.5 = halfway between stop 1 and 2. */
  position: number;
  /** How many stops have been reached. */
  passed: number;
  /** Index of the stop the driver is heading to, or null when finished. */
  nextIndex: number | null;
  total: number;
}

/** Absolute instants (epoch ms) of each itinerary stop, rolling over midnight. */
export function stopInstants(a: Assignment): number[] {
  const offset = formatOffset(parseOffsetMinutes(a.start.time) ?? DEFAULT_OFFSET_MIN);
  const startDate = wallParts(a.start.time).date;
  const days = itineraryDayOffsets(a.itinerary);
  return a.itinerary.map((stop, i) => Date.parse(makeIso(addDaysToKey(startDate, days[i] ?? 0), stop.time, offset)));
}

/**
 * Where the bus is on its route. The driver's status is the truth for the
 * ends of the trip; while passengers are on board the position between stops
 * is estimated from the scheduled stop times (no GPS in this prototype).
 */
export function journeyProgress(a: Assignment, nowMs: number): JourneyProgress {
  const total = a.itinerary.length;
  if (total === 0) return { position: 0, passed: 0, nextIndex: null, total };
  const last = total - 1;

  if (a.status === 'completed') return { position: last, passed: total, nextIndex: null, total };
  if (a.cancelled || a.status === 'not_started' || a.status === 'on_the_way') {
    return { position: 0, passed: 0, nextIndex: 0, total };
  }
  if (a.status === 'arrived_at_pickup' || total === 1) {
    return { position: 0, passed: 1, nextIndex: total > 1 ? 1 : null, total };
  }

  // in_progress: the pickup is done, the drop-off is not until the driver says so.
  const times = stopInstants(a);
  let k = 0;
  for (let i = 0; i < total; i += 1) if ((times[i] ?? Infinity) <= nowMs) k = i;
  if (k >= last) return { position: last - 0.08, passed: last, nextIndex: last, total };

  const from = times[k] ?? nowMs;
  const to = times[k + 1] ?? nowMs;
  const fraction = to > from ? Math.min(1, Math.max(0, (nowMs - from) / (to - from))) : 0;
  return { position: k + fraction, passed: k + 1, nextIndex: k + 1, total };
}

/**
 * Has the bus reached the drop-off? Completing a trip is only allowed then.
 * In this prototype the position is the timetable (no GPS), so "reached" means the
 * scheduled drop-off time has come; with a location feed this becomes
 * "within ~150 m of the drop-off". Keep the rule in this one function.
 */
export function atFinalStop(a: Assignment, nowMs: number): boolean {
  if (a.status !== 'in_progress' || a.itinerary.length === 0) return false;
  const last = stopInstants(a)[a.itinerary.length - 1];
  return last !== undefined && nowMs >= last;
}
