import { useMemo, type ReactNode } from 'react';
import type { ItineraryStop } from '../domain/types';
import { BusIcon } from './Icons';

/**
 * Schematic route map, drawn locally as SVG (no tiles, no network, works
 * offline). Stops are laid out deterministically from the assignment id so
 * the same job always looks the same. Swap for a real map SDK later; the
 * props (stops + position) stay the same.
 */
interface Props {
  seed: string;
  stops: ItineraryStop[];
  /** Position in stop space, see journeyProgress(). */
  position: number;
  nextIndex: number | null;
  /** Fill the parent (full-screen trip view) instead of a 230px card. */
  fill?: boolean;
  children?: ReactNode;
}

const W = 360;

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

function rng(seed: number): () => number {
  let s = seed || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 10000) / 10000;
  };
}

type Pt = [number, number];

export function RouteMap({ seed, stops, position, nextIndex, fill = false, children }: Props) {
  const H = fill ? 680 : 230;
  const geo = useMemo(() => {
    const rand = rng(hash(seed));
    const n = Math.max(stops.length, 2);
    const points: Pt[] = Array.from({ length: n }, (_, i) => {
      const t = i / (n - 1);
      // Full view crops the sides on narrow phones, so keep a wider margin.
      const margin = fill ? 78 : 46;
      const x = margin + t * (W - margin * 2) + (rand() - 0.5) * 24;
      // Full view: keep the route in the band between the top panel and the sheet.
      const [lo, hi] = fill ? [250, 420] : [44, 190];
      const y = hi - 12 - t * (hi - lo - 24) + (rand() - 0.5) * 34;
      return [Math.round(x), Math.round(Math.min(hi, Math.max(lo, y)))];
    });
    // Street-like legs: horizontal, then vertical, between consecutive stops.
    const legs: Pt[][] = points.slice(1).map((p, i) => {
      const a = points[i]!;
      return [a, [p[0], a[1]], p];
    });
    const path = legs.map((leg, i) => (i === 0 ? `M${leg[0]![0]} ${leg[0]![1]}` : '') + leg.slice(1).map((q) => `L${q[0]} ${q[1]}`).join('')).join('');
    const roads = Array.from({ length: fill ? 13 : 7 }, (_, i) => ({ vertical: i % 2 === 0, at: 20 + rand() * (i % 2 === 0 ? W - 40 : H - 40), w: 6 + rand() * 8 }));
    const park = { cx: 40 + rand() * 120, cy: (fill ? 230 : 40) + rand() * 60, rx: 50 + rand() * 30, ry: 26 + rand() * 18 };
    const water = { cx: W - 40 - rand() * 60, cy: (fill ? 470 : H - 30) - rand() * 30, rx: 90, ry: 40 };
    const blocks = fill ? Array.from({ length: 18 }, () => ({ x: rand() * W, y: rand() * H, w: 30 + rand() * 50, h: 22 + rand() * 40 })) : [];
    return { points, legs, path, roads, park, water, blocks };
  }, [seed, stops.length, fill, H]);

  const bus = pointAt(geo.legs, geo.points, position);
  const label = (i: number): string => {
    const name = stops[i]?.stop ?? '';
    return name.length > 20 ? `${name.slice(0, 19)}…` : name;
  };
  const labelled = new Set([0, geo.points.length - 1, ...(nextIndex !== null ? [nextIndex] : [])]);

  return (
    <div className={fill ? 'map map--fill' : 'map'}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" role="img" aria-label={`Route with ${stops.length} stops`}>
        <rect className="map__bg" width={W} height={H} />
        {geo.blocks.map((b, i) => (
          <rect key={`b${i}`} className="map__block" x={b.x} y={b.y} width={b.w} height={b.h} rx={6} />
        ))}
        <ellipse className="map__park" {...geo.park} />
        <ellipse className="map__water" {...geo.water} />
        {geo.roads.map((r, i) =>
          r.vertical ? (
            <rect key={i} className="map__road" x={r.at} y={0} width={r.w} height={H} />
          ) : (
            <rect key={i} className="map__road" x={0} y={r.at} width={W} height={r.w} />
          ),
        )}
        <path className="map__route-casing" d={geo.path} />
        <path className="map__route" d={geo.path} />
        {geo.points.map(([x, y], i) => (
          <circle key={i} className={i === nextIndex ? 'map__stop map__stop--next' : 'map__stop'} cx={x} cy={y} r={i === 0 || i === geo.points.length - 1 ? 7 : 5.5} />
        ))}
        {geo.points.map(([x, y], i) =>
          labelled.has(i) ? (
            <g key={`l${i}`} transform={`translate(${Math.min(W - (fill ? 160 : 128), Math.max(fill ? 34 : 6, x - 60))} ${y > 60 ? y - 34 : y + 14})`}>
              <rect className="map__label" width={label(i).length * 6.4 + 16} height={22} rx={8} />
              <text className="map__label-text" x={8} y={15}>{label(i)}</text>
            </g>
          ) : null,
        )}
        <g transform={`translate(${bus[0] - 16} ${bus[1] - 16})`}>
          <rect className="map__bus" width={32} height={32} rx={10} />
          <BusIcon className="map__bus-icon" x={6} y={6} width={20} height={20} />
        </g>
      </svg>
      {children && <div className="map__overlay">{children}</div>}
    </div>
  );
}

function pointAt(legs: Pt[][], points: Pt[], position: number): Pt {
  const k = Math.floor(position);
  const f = position - k;
  const leg = legs[k];
  if (!leg) return points[Math.min(points.length - 1, Math.max(0, k))] ?? [0, 0];
  const [a, b, c] = leg as [Pt, Pt, Pt];
  const l1 = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]);
  const l2 = Math.abs(c[0] - b[0]) + Math.abs(c[1] - b[1]);
  const d = f * (l1 + l2);
  if (d <= l1 || l2 === 0) {
    const t = l1 === 0 ? 0 : d / l1;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  }
  const t = (d - l1) / l2;
  return [b[0] + (c[0] - b[0]) * t, b[1] + (c[1] - b[1]) * t];
}
