import type { LatLng } from '../../data/places';
import type { RouteStep } from './routing';

/**
 * Turn-by-turn guidance for a bus moving along a known road line.
 * Pure geometry: given the line, the router's manoeuvres, the stops and the
 * bus position (in stop space), say where the bus is, which way it faces,
 * what the next manoeuvre is and how far away the next stop is.
 */
export interface Guidance {
  at: LatLng;
  /** Compass bearing of travel, degrees clockwise from north. */
  heading: number;
  maneuver: RouteStep | null;
  /** Metres to the manoeuvre (null when none comes before the stop). */
  toManeuver: number | null;
  /** Metres to the next stop along the road. */
  toStop: number;
}

const R = 6_371_000;
const rad = (d: number): number => (d * Math.PI) / 180;

export function metres(a: LatLng, b: LatLng): number {
  const dLat = rad(b[0] - a[0]);
  const dLng = rad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function bearing(a: LatLng, b: LatLng): number {
  const y = Math.sin(rad(b[1] - a[1])) * Math.cos(rad(b[0]));
  const x =
    Math.cos(rad(a[0])) * Math.sin(rad(b[0])) - Math.sin(rad(a[0])) * Math.cos(rad(b[0])) * Math.cos(rad(b[1] - a[1]));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

function cumulative(line: LatLng[]): number[] {
  const out = [0];
  for (let i = 1; i < line.length; i += 1) out.push(out[i - 1]! + metres(line[i - 1]!, line[i]!));
  return out;
}

function nearest(line: LatLng[], p: LatLng, from = 0): number {
  let best = from;
  let bestD = Infinity;
  for (let i = from; i < line.length; i += 1) {
    const d = (line[i]![0] - p[0]) ** 2 + (line[i]![1] - p[1]) ** 2;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

/** The point `d` metres along the line. */
function pointAt(line: LatLng[], cum: number[], d: number): LatLng {
  if (d <= 0) return line[0]!;
  for (let i = 1; i < line.length; i += 1) {
    if (cum[i]! >= d) {
      const seg = cum[i]! - cum[i - 1]!;
      const t = seg === 0 ? 0 : (d - cum[i - 1]!) / seg;
      const a = line[i - 1]!;
      const b = line[i]!;
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    }
  }
  return line[line.length - 1]!;
}

export function guide(line: LatLng[], steps: RouteStep[], stops: LatLng[], position: number): Guidance | null {
  if (line.length < 2 || stops.length === 0) return null;
  const cum = cumulative(line);
  // The router starts at the first stop and ends at the last; only the ones in between
  // are searched for (forward), so a route that later passes the pickup again can't confuse it.
  const lastIdx = line.length - 1;
  const stopIdx: number[] = [];
  stops.forEach((s, i) =>
    stopIdx.push(i === 0 ? 0 : i === stops.length - 1 ? lastIdx : nearest(line, s, stopIdx[i - 1]!)),
  );
  const stopD = stopIdx.map((i) => cum[i]!);

  const k = Math.max(0, Math.min(stops.length - 1, Math.floor(position)));
  const f = Math.max(0, position - k);
  const from = stopD[k]!;
  const to = stopD[k + 1] ?? from;
  const d = from + (to - from) * f;

  const at = pointAt(line, cum, d);
  // Heading: look a little ahead along the road (falls back to behind at the very end).
  const total = cum[cum.length - 1]!;
  const ahead = pointAt(line, cum, Math.min(total, d + 40));
  const heading = d + 1 < total ? bearing(at, ahead) : bearing(pointAt(line, cum, Math.max(0, d - 40)), at);

  const nextStopD = stopD.find((x) => x > d + 5) ?? stopD[stopD.length - 1]!;
  let maneuver: RouteStep | null = null;
  let toManeuver: number | null = null;
  let cursor = 0;
  for (const s of steps) {
    if (s.type === 'depart' || s.type === 'arrive') continue;
    cursor = nearest(line, s.at, cursor);
    const sd = cum[cursor]!;
    if (sd > d + 5) {
      if (sd < nextStopD - 5) {
        maneuver = s;
        toManeuver = sd - d;
      }
      break;
    }
  }
  return { at, heading, maneuver, toManeuver, toStop: Math.max(0, nextStopD - d) };
}

/** "250 m", "1.2 km"; rounded the way drivers read it. */
export function formatDistance(m: number): string {
  if (m < 1000) return `${Math.max(10, Math.round(m / 10) * 10)} m`;
  return `${(m / 1000).toFixed(m < 10_000 ? 1 : 0)} km`;
}

/** Arrow rotation for a manoeuvre modifier (0 = straight on). */
export function turnAngle(modifier: string | undefined): number {
  switch (modifier) {
    case 'slight right':
      return 40;
    case 'right':
      return 90;
    case 'sharp right':
      return 135;
    case 'slight left':
      return -40;
    case 'left':
      return -90;
    case 'sharp left':
      return -135;
    case 'uturn':
      return 180;
    default:
      return 0;
  }
}

/** Short, plain instruction for the banner. */
export function instruction(s: RouteStep): string {
  const onto = s.name ? ` onto ${s.name}` : '';
  const dir = s.modifier?.replace('slight ', '') ?? '';
  switch (s.type) {
    case 'roundabout':
    case 'rotary':
    case 'roundabout turn':
      return s.exit ? `At the roundabout, take exit ${s.exit}` : `Enter the roundabout${onto}`;
    case 'fork':
      return `Keep ${dir || 'straight'}${onto}`;
    case 'merge':
      return `Merge${onto}`;
    case 'on ramp':
      return `Take the ramp${onto}`;
    case 'off ramp':
      return `Take the exit${onto}`;
    case 'continue':
    case 'new name':
      return s.modifier === 'uturn' ? 'Make a U-turn' : `Continue${onto}`;
    default:
      if (s.modifier === 'uturn') return 'Make a U-turn';
      if (!s.modifier || s.modifier === 'straight') return `Continue${onto}`;
      return `${s.modifier.startsWith('slight') ? 'Bear' : 'Turn'} ${dir}${onto}`;
  }
}
