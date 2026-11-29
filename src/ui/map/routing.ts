import type { LatLng } from '../../data/places';

/**
 * Road geometry for a list of stops, from the public OSRM demo router.
 * Results are cached in memory and localStorage; if the router cannot be
 * reached (offline, rate limit) the caller falls back to straight lines.
 */
const CACHE_KEY = 'waybill-routes/v1';
const memory = new Map<string, LatLng[]>();

function readCache(): Record<string, LatLng[]> {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) ?? '{}') as Record<string, LatLng[]>;
  } catch {
    return {};
  }
}

function keyOf(points: LatLng[]): string {
  return points.map(([lat, lng]) => `${lat.toFixed(4)},${lng.toFixed(4)}`).join(';');
}

export function cachedRoute(points: LatLng[]): LatLng[] | null {
  const key = keyOf(points);
  return memory.get(key) ?? readCache()[key] ?? null;
}

export async function fetchRoute(points: LatLng[], signal?: AbortSignal): Promise<LatLng[] | null> {
  if (points.length < 2) return null;
  const hit = cachedRoute(points);
  if (hit) return hit;
  const coords = points.map(([lat, lng]) => `${lng},${lat}`).join(';');
  try {
    const res = await fetch(
      `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`,
      signal ? { signal } : {},
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { routes?: { geometry: { coordinates: [number, number][] } }[] };
    const line = data.routes?.[0]?.geometry.coordinates.map(([lng, lat]): LatLng => [lat, lng]);
    if (!line || line.length < 2) return null;
    const key = keyOf(points);
    memory.set(key, line);
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ ...readCache(), [key]: line }));
    } catch {
      /* storage full: memory cache is enough */
    }
    return line;
  } catch {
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
