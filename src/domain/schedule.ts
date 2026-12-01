import type { Assignment } from './types';
import { isInFlight } from './status';
import {
  DEFAULT_OFFSET_MIN,
  addDaysToKey,
  dateKeyAt,
  dateShort,
  dayLabel,
  parseOffsetMinutes,
  wallParts,
} from './time';

export interface DayGroup {
  key: string;
  /** `carried` = started on an earlier day and still open (e.g. crossed midnight). */
  kind: 'carried' | 'day';
  label: string;
  sublabel: string;
  /** Tomorrow's plan: likely, but the dispatcher may still change it. */
  tentative: boolean;
  assignments: Assignment[];
}

export interface Schedule {
  /** Operator UTC offset in minutes, taken from the data. */
  offset: number;
  todayKey: string;
  groups: DayGroup[];
  /** The job the driver should look at / act on next. */
  nextUp: Assignment | null;
  visibleCount: number;
  completedToday: number;
}

/** The operator's UTC offset, read from the first assignment that carries one. */
export function getOperatorOffset(assignments: ReadonlyArray<Assignment>): number {
  for (const assignment of assignments) {
    const offset = parseOffsetMinutes(assignment.start.time);
    if (offset !== null) return offset;
  }
  return DEFAULT_OFFSET_MIN;
}

/**
 * Rosters change during the day, so the driver sees today and a provisional
 * tomorrow only. Anything further out is planning, which is the dispatcher's job.
 */
export const HORIZON_DAYS = 2;

export function isMissed(a: Assignment, nowMs: number): boolean {
  return a.status === 'not_started' && Date.parse(a.end.time) < nowMs;
}

const byStart = (a: Assignment, b: Assignment): number =>
  Date.parse(a.start.time) - Date.parse(b.start.time) || a.id.localeCompare(b.id);

/**
 * Builds what the "My assignments" screen shows.
 *
 * - Jobs are grouped by the day they START (operator wall-clock date), ordered
 *   by start time.
 * - Today and the next two days are shown; the coming days are marked tentative.
 * - A job from an earlier day stays only while the driver is on it (crossed
 *   midnight); everything else from earlier days is dropped.
 */
export function buildSchedule(all: ReadonlyArray<Assignment>, nowMs: number): Schedule {
  const offset = getOperatorOffset(all);
  const todayKey = dateKeyAt(nowMs, offset);
  const sorted = [...all].sort(byStart);

  const horizon = addDaysToKey(todayKey, HORIZON_DAYS);
  const carried: Assignment[] = [];
  const byDay = new Map<string, Assignment[]>();
  let completedToday = 0;

  for (const assignment of sorted) {
    const startKey = wallParts(assignment.start.time).date;
    if (startKey < todayKey) {
      // A job from yesterday stays while the driver is on it or it has not ended yet
      // (23:30 -> 00:40). Older leftovers are the dispatcher's to clean up.
      const stillRelevant =
        isInFlight(assignment.status) ||
        (assignment.status === 'not_started' && Date.parse(assignment.end.time) > nowMs);
      if (stillRelevant && !assignment.cancelled) carried.push(assignment);
      continue;
    }
    if (startKey > horizon) continue;
    if (startKey === todayKey && assignment.status === 'completed' && !assignment.cancelled) completedToday += 1;
    const list = byDay.get(startKey) ?? [];
    list.push(assignment);
    byDay.set(startKey, list);
  }

  const groups: DayGroup[] = [];
  if (carried.length > 0) {
    groups.push({
      key: 'carried',
      kind: 'carried',
      label: 'Carried over',
      sublabel: 'From yesterday',
      tentative: false,
      assignments: carried,
    });
  }
  for (const key of [...byDay.keys()].sort()) {
    groups.push({
      key,
      kind: 'day',
      label: dayLabel(key, todayKey),
      sublabel: dateShort(key),
      tentative: key > todayKey,
      assignments: byDay.get(key) ?? [],
    });
  }

  const flat = groups.flatMap((group) => group.assignments);
  // A job whose end time passed without being started was missed: it stays in
  // the list (marked) but must not block the next real job.
  const open = flat.filter((a) => a.status !== 'completed' && !a.cancelled && !isMissed(a, nowMs));
  const nextUp = open.find((a) => isInFlight(a.status)) ?? open[0] ?? null;

  return { offset, todayKey, groups, nextUp, visibleCount: flat.length, completedToday };
}
