import type { Assignment } from '../domain/types';
import { spansMidnight, wallParts } from '../domain/time';

export const startClock = (a: Assignment): string => wallParts(a.start.time).time;
export const endClock = (a: Assignment): string => wallParts(a.end.time).time;
export const crossesMidnight = (a: Assignment): boolean => spansMidnight(a.start.time, a.end.time);

/** Where the driver needs to go next: pickup until passengers are on board, then the drop-off. */
export function navTarget(a: Assignment): string {
  return a.status === 'in_progress' || a.status === 'completed' ? a.end.place : a.start.place;
}

export function mapsUrl(place: string): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(place)}`;
}

export const typeLabel = (a: Assignment): string => (a.type === 'shuttle' ? 'Shuttle' : 'Coach transfer');
