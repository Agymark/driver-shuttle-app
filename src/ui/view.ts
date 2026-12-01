import type { Assignment } from '../domain/types';
import { spansMidnight, wallParts } from '../domain/time';
import { COPY } from '../content/copy';

export const startClock = (a: Assignment): string => wallParts(a.start.time).time;
export const endClock = (a: Assignment): string => wallParts(a.end.time).time;
export const crossesMidnight = (a: Assignment): boolean => spansMidnight(a.start.time, a.end.time);
export const typeLabel = (a: Assignment): string => COPY.types[a.type];

/** "asg-1042" -> "ASG-1042", the way drivers read it on paper. */
export const formatId = (id: string): string => id.toUpperCase();

/** Where the driver needs to go next: pickup until passengers are on board, then drop-off. */
export function navTarget(a: Assignment): string {
  return a.status === 'in_progress' || a.status === 'completed' ? a.end.place : a.start.place;
}

export function mapsUrl(place: string): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(place)}`;
}

/** Short glanceable "in 25 min" / "in 3 h" / "Due now" for a job that has not started. */
export function relativeStart(a: Assignment, nowMs: number): string {
  if (Date.parse(a.end.time) < nowMs) return COPY.relative.missed;
  const minutes = Math.round((Date.parse(a.start.time) - nowMs) / 60_000);
  if (minutes <= 0 && minutes > -5) return COPY.relative.now;
  if (minutes <= -5) return COPY.relative.late(compact(-minutes));
  return COPY.relative.in(compact(minutes));
}

export function compact(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 48 * 60) return `${Math.round(minutes / 60)} h`;
  return `${Math.round(minutes / 1440)} d`;
}
