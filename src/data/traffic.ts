import type { Assignment } from '../domain/types';
import { wallParts } from '../domain/time';

/**
 * PLACEHOLDER traffic estimate. There is no traffic feed in this prototype,
 * so the level is derived from the start hour (rush hours are busier) plus a
 * stable per-job variation. It is shown as information only and is NOT used
 * for the leave-by time. Replace `trafficFor` with a real API call; the
 * rest of the app only reads { level, extraMin }.
 */
export type TrafficLevel = 'light' | 'moderate' | 'heavy';

export interface TrafficEstimate {
  level: TrafficLevel;
  extraMin: number;
}

const EXTRA: Record<TrafficLevel, number> = { light: 0, moderate: 5, heavy: 12 };

function hash(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i += 1) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return h;
}

export function trafficFor(a: Assignment): TrafficEstimate {
  const hour = Number(wallParts(a.start.time).time.slice(0, 2));
  const rush = (hour >= 6 && hour < 9) || (hour >= 16 && hour < 19);
  const night = hour >= 22 || hour < 5;
  const roll = hash(a.id) % 3;
  const level: TrafficLevel = night
    ? 'light'
    : rush
      ? roll === 0
        ? 'moderate'
        : 'heavy'
      : roll === 2
        ? 'moderate'
        : 'light';
  return { level, extraMin: EXTRA[level] };
}
