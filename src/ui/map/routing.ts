import type { LatLng } from '../../data/places';

/** One manoeuvre from the router: where it happens and what to do there. */
export interface RouteStep {
  at: LatLng;
  type: string;
  modifier?: string;
  name: string;
  exit?: number;
}
export interface RoadRoute {
  line: LatLng[];
  steps: RouteStep[];
}

/**
 * Road geometry for a list of stops, from the public OSRM demo router.
 * Results are cached in memory and localStorage; if the router cannot be
 * reached (offline, rate limit) the caller falls back to straight lines.
 */
const CACHE_KEY = 'waybill-routes/v2';
const memory = new Map<string, RoadRoute>();
/** Recent failures: don't hammer the router while offline or rate-limited. */
const failedAt = new Map<string, number>();
const RETRY_MS = 60_000;
const MAX_CACHED = 30;

function readCache(): Record<string, RoadRoute> {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) ?? '{}') as Record<string, RoadRoute>;
  } catch {
    return {};
  }
}

interface OsrmRoute {
  geometry: { coordinates: [number, number][] };
  legs: {
    steps: {
      name: string;
      maneuver: { type: string; modifier?: string; exit?: number; location: [number, number] };
    }[];
  }[];
}

function keyOf(points: LatLng[]): string {
  return points.map(([lat, lng]) => `${lat.toFixed(4)},${lng.toFixed(4)}`).join(';');
}

export function cachedRoute(points: LatLng[]): RoadRoute | null {
  const key = keyOf(points);
  return memory.get(key) ?? readCache()[key] ?? null;
}

export async function fetchRoute(points: LatLng[], signal?: AbortSignal): Promise<RoadRoute | null> {
  if (points.length < 2) return null;
  const hit = cachedRoute(points);
  if (hit) return hit;
  const key = keyOf(points);
  if (Date.now() - (failedAt.get(key) ?? 0) < RETRY_MS) return null;
  const coords = points.map(([lat, lng]) => `${lng},${lat}`).join(';');
  try {
    const res = await fetch(
      `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=true`,
      signal ? { signal } : {},
    );
    if (!res.ok) {
      failedAt.set(key, Date.now());
      return null;
    }
    const data = (await res.json()) as { routes?: OsrmRoute[] };
    const route = data.routes?.[0];
    const line = route?.geometry.coordinates.map(([lng, lat]): LatLng => [lat, lng]);
    if (!route || !line || line.length < 2) return null;
    const steps: RouteStep[] = route.legs.flatMap((leg) =>
      leg.steps.map(({ maneuver: m, name }) => ({
        at: [m.location[1], m.location[0]] as LatLng,
        type: m.type,
        name,
        ...(m.modifier ? { modifier: m.modifier } : {}),
        ...(m.exit ? { exit: m.exit } : {}),
      })),
    );
    const result = { line, steps };
    memory.set(key, result);
    try {
      const entries = Object.entries({ ...readCache(), [key]: result }).slice(-MAX_CACHED);
      localStorage.setItem(CACHE_KEY, JSON.stringify(Object.fromEntries(entries)));
    } catch {
      /* storage full: memory cache is enough */
    }
    return result;
  } catch (error) {
    if (!(error instanceof DOMException && error.name === 'AbortError')) failedAt.set(key, Date.now());
    return null;
  }
}

/**
 * A point along the route for a position in stop space (1.5 = halfway from
 * stop 1 to stop 2). Each stop is matched to its nearest vertex on the line.
 */
export function pointOnRoute(line: LatLng[], stops: LatLng[], position: number): LatLng {
  if (line.length === 0) return stops[0] ?? [0, 0];
  const nearest = (p: LatLng, from: number): number => {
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
  };
  const idx: number[] = [];
  stops.forEach((s, i) => idx.push(nearest(s, i === 0 ? 0 : idx[i - 1]!)));

  const k = Math.max(0, Math.min(stops.length - 1, Math.floor(position)));
  const f = position - k;
  const a = idx[k] ?? 0;
  const b = idx[k + 1] ?? a;
  if (b <= a || f <= 0) return line[a]!;

  const seg = line.slice(a, b + 1);
  const lens = seg.slice(1).map((p, i) => Math.hypot(p[0] - seg[i]![0], p[1] - seg[i]![1]));
  let target = lens.reduce((x, y) => x + y, 0) * f;
  for (let i = 0; i < lens.length; i += 1) {
    if (target <= lens[i]!) {
      const t = lens[i] === 0 ? 0 : target / lens[i]!;
      return [seg[i]![0] + (seg[i + 1]![0] - seg[i]![0]) * t, seg[i]![1] + (seg[i + 1]![1] - seg[i]![1]) * t];
    }
    target -= lens[i]!;
  }
  return line[b]!;
}

/**
 * Maps a position over all itinerary stops onto the stops we could place
 * (unknown names are skipped), interpolating between placed neighbours.
 */
export function toPlacedPosition(position: number, placedIdx: number[]): number {
  if (placedIdx.length === 0) return 0;
  for (let j = 0; j < placedIdx.length - 1; j += 1) {
    const a = placedIdx[j]!;
    const b = placedIdx[j + 1]!;
    if (position <= b) return j + Math.max(0, Math.min(1, (position - a) / (b - a)));
  }
  return placedIdx.length - 1;
}
