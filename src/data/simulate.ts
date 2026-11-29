import type { Assignment } from '../domain/types';
import {
  addDaysToKey,
  formatOffset,
  hhmmToMinutes,
  makeIso,
  minutesToHhmm,
  parseOffsetMinutes,
  toOffsetIso,
} from '../domain/time';

/**
 * Pure helpers behind the demo controls. They return the assignment exactly as
 * a dispatcher backend would send it: same id, newer `updatedAt`.
 */

function shiftIso(iso: string, minutes: number): string {
  const offset = parseOffsetMinutes(iso) ?? 0;
  return toOffsetIso(Date.parse(iso) + minutes * 60_000, offset);
}

function shiftHhmm(hhmm: string, minutes: number): string {
  return minutesToHhmm(hhmmToMinutes(hhmm) + minutes);
}

/** A strictly newer updatedAt than `previous`, even when the clock is skewed. */
function freshUpdatedAt(previous: string, nowMs: number): string {
  const offset = parseOffsetMinutes(previous) ?? 0;
  return toOffsetIso(Math.max(nowMs, Date.parse(previous) + 1000), offset);
}

export interface SimulatedChange {
  assignment: Assignment;
  title: string;
}

/** Cycles through three realistic changes. */
export function simulateChange(target: Assignment, step: number, nowMs: number): SimulatedChange {
  const updatedAt = freshUpdatedAt(target.updatedAt, nowMs);
  const variant = ((step % 3) + 3) % 3;

  if (variant === 0) {
    // Pickup moved to another bay and 20 minutes later.
    const shift = 20;
    const site = target.start.place.split(',')[0] ?? target.start.place;
    const bay = target.start.place.endsWith('Bay 7') ? 'Bay 9' : 'Bay 7';
    return {
      title: `Pickup moved to ${bay}, 20 min later`,
      assignment: {
        ...target,
        updatedAt,
        start: { time: shiftIso(target.start.time, shift), place: `${site}, ${bay}` },
        end: { ...target.end, time: shiftIso(target.end.time, shift) },
        itinerary: target.itinerary.map((stop) => ({
          ...stop,
          time: shiftHhmm(stop.time, shift),
        })),
      },
    };
  }

  if (variant === 1) {
    // Bigger bus and more passengers.
    return {
      title: 'Bus swapped, more passengers',
      assignment: {
        ...target,
        updatedAt,
        bus: { plate: 'DEF-456', seats: 55 },
        passengers: target.passengers + 6,
        notes: 'Bigger bus assigned. Collect the keys at the depot office.',
      },
    };
  }

  // Extra stop inserted before the last one; arrival moves 10 min.
  const stops = [...target.itinerary];
  const last = stops.pop();
  const previous = stops[stops.length - 1];
  if (last && previous) {
    stops.push({ time: shiftHhmm(previous.time, 10), stop: 'Riverside Depot' });
    stops.push({ ...last, time: shiftHhmm(last.time, 10) });
  } else if (last) {
    stops.push(last);
  }
  return {
    title: 'Extra stop added at Riverside Depot',
    assignment: {
      ...target,
      updatedAt,
      end: { ...target.end, time: shiftIso(target.end.time, 10) },
      itinerary: stops,
    },
  };
}

export function simulateCancel(target: Assignment, nowMs: number): Assignment {
  return { ...target, updatedAt: freshUpdatedAt(target.updatedAt, nowMs), cancelled: true };
}

/** A new job that starts tonight at 23:30 and ends after midnight. */
export function makeLateNightJob(
  todayKey: string,
  offsetMin: number,
  nowMs: number,
  serial: number,
): Assignment {
  const offset = formatOffset(offsetMin);
  const tomorrow = addDaysToKey(todayKey, 1);
  return {
    id: `asg-night-${serial}`,
    type: 'coach_transfer',
    client: 'Alpine Tours GmbH',
    bus: { plate: 'XYZ-789', seats: 53 },
    start: { time: makeIso(todayKey, '23:30', offset), place: 'Old Town Castle, Coach Park' },
    end: { time: makeIso(tomorrow, '00:40', offset), place: 'Airport T2, Departures' },
    passengers: 31,
    itinerary: [
      { time: '23:30', stop: 'Old Town Castle' },
      { time: '23:55', stop: 'Lakeside Grand Hotel' },
      { time: '00:40', stop: 'Airport T2 Departures' },
    ],
    status: 'not_started',
    updatedAt: toOffsetIso(nowMs, offsetMin),
    notes: 'Added by dispatcher: late transfer, ends after midnight.',
    statusHistory: [],
  };
}
