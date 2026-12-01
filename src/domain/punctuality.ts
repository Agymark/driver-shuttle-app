import type { Assignment, AssignmentStatus } from './types';

/** Minutes behind schedule before we call it "late". */
export const LATE_AFTER_MIN = 3;

export interface Punctuality {
  kind: 'upcoming' | 'on_time' | 'late' | 'done';
  /** upcoming: minutes until start. on_time / late: minutes behind schedule. */
  minutes: number;
  /** Estimated drop-off (epoch ms), shifted by the delay so far. */
  etaMs: number | null;
}

function tappedAt(a: Assignment, status: AssignmentStatus): number | null {
  const event = [...(a.statusHistory ?? [])].reverse().find((e) => e.status === status);
  return event ? Date.parse(event.at) : null;
}

/**
 * How the job stands against its schedule, from real data only: the clock and
 * the moments the driver tapped each status. No GPS, no traffic feed.
 */
export function punctuality(a: Assignment, nowMs: number): Punctuality {
  const start = Date.parse(a.start.time);
  const end = Date.parse(a.end.time);
  if (a.cancelled || a.status === 'completed') return { kind: 'done', minutes: 0, etaMs: null };

  let delay = 0;
  switch (a.status) {
    case 'not_started':
      if (nowMs < start) return { kind: 'upcoming', minutes: Math.ceil((start - nowMs) / 60_000), etaMs: end };
      delay = nowMs - start;
      break;
    case 'on_the_way':
      delay = nowMs - start;
      break;
    case 'arrived_at_pickup': {
      const arrived = tappedAt(a, 'arrived_at_pickup');
      delay = Math.max(arrived !== null ? arrived - start : 0, nowMs - start);
      break;
    }
    case 'in_progress': {
      const departed = tappedAt(a, 'in_progress');
      // Late departure, or a trip that runs past its planned end: whichever is worse.
      delay = Math.max(departed !== null ? departed - start : 0, nowMs - end);
      break;
    }
  }

  const minutes = Math.max(0, Math.round(delay / 60_000));
  return { kind: minutes >= LATE_AFTER_MIN ? 'late' : 'on_time', minutes, etaMs: end + Math.max(0, delay) };
}

/** When the driver should set off for the pickup. */
export function leaveByMs(a: Assignment, leadMin: number, trafficMin: number): number {
  return Date.parse(a.start.time) - (leadMin + trafficMin) * 60_000;
}

/** The driver's break: from the last finished trip until it is time to leave for the next one. */
export interface BreakWindow {
  from: number;
  until: number;
}

const MAX_BREAK_MS = 12 * 60 * 60_000;

/**
 * Is the driver on a break before `next`? Yes when a trip was finished earlier today,
 * `next` has not started and its leave-by time is still ahead. A long gap (overnight)
 * is not a break, it is time off.
 */
export function breakWindow(all: Assignment[], next: Assignment, nowMs: number, leadMin: number): BreakWindow | null {
  if (next.status !== 'not_started' || next.cancelled) return null;
  const until = leaveByMs(next, leadMin, 0);
  const from = Math.max(
    0,
    ...all.flatMap((j) => (j.statusHistory ?? []).filter((e) => e.status === 'completed').map((e) => Date.parse(e.at))),
  );
  if (from === 0 || from > nowMs || nowMs >= until || nowMs - from > MAX_BREAK_MS) return null;
  return { from, until };
}

/** A trip can be started at most this long before its pickup time. */
export const START_WINDOW_MIN = 30;

/** When "Drive to pickup" unlocks for a trip. */
export function startOpensAt(a: Assignment): number {
  return Date.parse(a.start.time) - START_WINDOW_MIN * 60_000;
}

/** Is another trip already under way? Only one trip at a time. */
export function activeTrip(all: Assignment[], exceptId?: string): Assignment | undefined {
  return all.find(
    (j) =>
      j.id !== exceptId &&
      !j.cancelled &&
      (j.status === 'on_the_way' || j.status === 'arrived_at_pickup' || j.status === 'in_progress'),
  );
}

/** Why a trip cannot be started yet, or null when it can. Same rule as the reducer. */
export type StartBlock = { kind: 'busy' } | { kind: 'early'; opensAt: number } | null;
export function startBlock(all: Assignment[], a: Assignment, nowMs: number): StartBlock {
  if (a.status !== 'not_started' || a.cancelled) return null;
  if (activeTrip(all, a.id)) return { kind: 'busy' };
  const opensAt = startOpensAt(a);
  return nowMs < opensAt ? { kind: 'early', opensAt } : null;
}
