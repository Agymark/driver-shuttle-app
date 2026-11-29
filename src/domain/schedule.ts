import type { Assignment } from './types';
import { isInFlight } from './status';
import {
  DEFAULT_OFFSET_MIN,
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

const byStart = (a: Assignment, b: Assignment): number =>
  Date.parse(a.start.time) - Date.parse(b.start.time) || a.id.localeCompare(b.id);

/**
 * Builds what the "My assignments" screen shows.
 *
 * - Jobs are grouped by the day they START (operator wall-clock date), ordered
 *   by start time.
 * - Jobs from earlier days that are still open (not completed, not cancelled)
 *   are pulled into a "carried over" group at the top, so a job that crossed
 *   midnight, or one the driver never closed, cannot disappear.
 * - Finished jobs from earlier days are dropped.
 */
export function buildSchedule(all: ReadonlyArray<Assignment>, nowMs: number): Schedule {
  const offset = getOperatorOffset(all);
  const todayKey = dateKeyAt(nowMs, offset);
  const sorted = [...all].sort(byStart);

  const carried: Assignment[] = [];
  const byDay = new Map<string, Assignment[]>();
  let completedToday = 0;

  for (const assignment of sorted) {
    const startKey = wallParts(assignment.start.time).date;
    if (startKey < todayKey) {
      if (assignment.status !== 'completed' && !assignment.cancelled) carried.push(assignment);
      continue;
    }
    if (startKey === todayKey && assignment.status === 'completed') completedToday += 1;
    const list = byDay.get(startKey) ?? [];
    list.push(assignment);
    byDay.set(startKey, list);
  }

  const groups: DayGroup[] = [];
  if (carried.length > 0) {
    groups.push({
      key: 'carried',
      kind: 'carried',
      label: 'Still open',
      sublabel: 'Started on an earlier day',
      assignments: carried,
    });
  }
  for (const key of [...byDay.keys()].sort()) {
    groups.push({
      key,
      kind: 'day',
      label: dayLabel(key, todayKey),
      sublabel: dateShort(key),
      assignments: byDay.get(key) ?? [],
    });
  }

  const flat = groups.flatMap((group) => group.assignments);
  const open = flat.filter((a) => a.status !== 'completed' && !a.cancelled);
  const nextUp = open.find((a) => isInFlight(a.status)) ?? open[0] ?? null;

  return { offset, todayKey, groups, nextUp, visibleCount: flat.length, completedToday };
}
