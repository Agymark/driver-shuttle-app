import { useMemo, type ReactNode } from 'react';
import type { ItineraryStop } from '../domain/types';
import { BusIcon } from './Icons';

/**
 * Simplified "Google Maps"-style city map, drawn locally as SVG: street grid,
 * avenues with names, a ring road, parks, a river and a lake, other bus stops,
 * and the job's route snapped to the streets. No tiles, no network, works
 * offline and in both themes (colours come from --map-* tokens).
 *
 * The layout is deterministic per job (seed), so the same job always draws
 * the same city. A real map SDK can replace this; the props stay the same.
 */
interface Props {
  seed: string;
  stops: ItineraryStop[];
  /** Position in stop space, see journeyProgress(). */
  position: number;
  nextIndex: number | null;
  /** How many stops are reached (filled dots). */
  passed?: number;
  /** Fill the parent (full-screen trip view) instead of a 240px card. */
  fill?: boolean;
  /** Route overview on the home card: route sits in the top part, text fades over the bottom. */
  hero?: boolean;
  children?: ReactNode;
}

type Pt = [number, number];

const W = 360;
const S = 34; // block size
const AVENUES_V = ['Monroe St', 'Oak Ave', 'Jasper St', 'King Ave', 'Fairview Ave'];
const AVENUES_H = ['Grand Ave', 'Main St', 'Eldorado St', 'Garfield Ave', 'Cantrell St', 'Prairie Ave'];
const PARKS = ['Fairview Park', 'Lincoln Park', 'Garman Park', 'Nelson Park'];
const BUS_STOPS = ['Library', 'City Hall', 'Mill Ln', 'West Gate', 'Elm St', 'Harbour Rd', 'Museum'];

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

const short = (name: string, max = 18): string => (name.length > max ? `${name.slice(0, max - 1)}…` : name);

interface Variant {
  H: number;
  band: [number, number];
  margin: number;
  parks: number;
  river: number;
  lake: number;
  ring: number;
  ambient: [number, number, number];
  labelPad: number;
}

const VARIANTS: Record<'card' | 'hero' | 'fill', Variant> = {
  card: { H: 240, band: [40, 200], margin: 30, parks: 2, river: 30, lake: 200, ring: 180, ambient: [3, 10, 230], labelPad: 6 },
  hero: { H: 300, band: [52, 122], margin: 44, parks: 3, river: 18, lake: 210, ring: 195, ambient: [5, 20, 175], labelPad: 10 },
  fill: { H: 680, band: [235, 450], margin: 60, parks: 4, river: 140, lake: 500, ring: 430, ambient: [7, 210, 480], labelPad: 34 },
};

export function RouteMap({ seed, stops, position, nextIndex, passed = 0, fill = false, hero = false, children }: Props) {
  const variant = fill ? 'fill' : hero ? 'hero' : 'card';
  const V = VARIANTS[variant];
  const H = V.H;

  const city = useMemo(() => {
    const rand = rng(hash(seed));
    const cols = Math.ceil(W / S) + 1;
    const rows = Math.ceil(H / S) + 1;
    const ox = Math.round(rand() * (S - 8)) - S; // grid offset so cities differ
    const oy = Math.round(rand() * (S - 8)) - S;
    const gx = (c: number): number => ox + c * S;
    const gy = (r: number): number => oy + r * S;
    const majorEvery = 3;
    const majorV = Array.from({ length: cols }, (_, c) => c).filter((c) => (c + 1) % majorEvery === 0);
    const majorH = Array.from({ length: rows }, (_, r) => r).filter((r) => (r + 2) % majorEvery === 0);

    // Parks: whole blocks, 2x2 or 3x2.
    const parks: { x: number; y: number; w: number; h: number; name: string }[] = [];
    for (let i = 0; i < 12 && parks.length < V.parks; i += 1) {
      const w = 2 + Math.round(rand());
      const c = 1 + Math.floor(rand() * (cols - w - 2));
      const r = 1 + Math.floor(rand() * (rows - 4));
      const park = { x: gx(c) + 4, y: gy(r) + 4, w: w * S - 8, h: 2 * S - 8, name: PARKS[parks.length % PARKS.length]! };
      // Skip parks that would overlap another one (keeps names readable).
      const clash = parks.some((q) => park.x < q.x + q.w + S && q.x < park.x + park.w + S && park.y < q.y + q.h + S && q.y < park.y + park.h + S);
      if (!clash) parks.push(park);
    }

    // Water: a lake in one corner and a river crossing the map.
    const lakeY = V.lake - rand() * 40;
    const lake = `M${W + 20} ${lakeY} C ${W - 90} ${lakeY + 10}, ${W - 150} ${lakeY + 70}, ${W - 120} ${lakeY + 130} S ${W - 20} ${H + 40}, ${W + 20} ${H + 40} Z`;
    const ry = V.river + rand() * 30;
    const river = `M -20 ${ry} C 80 ${ry + 60}, 140 ${ry - 40}, 220 ${ry + 20} S ${W - 40} ${ry + 80}, ${W + 20} ${ry + 40}`;

    // Ring road: a smooth curve with a highway look.
    const ringY = V.ring - rand() * 30;
    const ring = `M -20 ${ringY} C 90 ${ringY - 40}, 200 ${ringY + 50}, ${W + 20} ${ringY - 30}`;

    // Route snapped to grid intersections inside the visible band.
    const n = Math.max(stops.length, 2);
    const [bandTop, bandBottom] = V.band;
    const rowsInBand = Array.from({ length: rows }, (_, r) => r).filter((r) => gy(r) >= bandTop && gy(r) <= bandBottom);
    const colsInView = Array.from({ length: cols }, (_, c) => c).filter((c) => gx(c) >= V.margin && gx(c) <= W - V.margin);
    const pickCol = (t: number): number => colsInView[Math.round(t * (colsInView.length - 1))] ?? 1;
    const points: Pt[] = Array.from({ length: n }, (_, i) => {
      const t = i / (n - 1);
      const base = Math.round((1 - t) * (rowsInBand.length - 1));
      // Swing intermediate stops above/below the diagonal so the route uses the whole band.
      const jitter = i === 0 || i === n - 1 ? 0 : (i % 2 === 0 ? -1 : 1) * (1 + Math.round(rand()));
      const r = rowsInBand[Math.min(rowsInBand.length - 1, Math.max(0, base + jitter))] ?? 1;
      return [gx(pickCol(t)), gy(r)];
    });
    const legs: Pt[][] = points.slice(1).map((p, i) => {
      const a = points[i]!;
      // Along the street first, then turn: the route never doubles back on itself.
      const corner: Pt = [p[0], a[1]];
      return [a, corner, p];
    });
    const route = legs
      .map((leg, i) => (i === 0 ? `M${leg[0]![0]} ${leg[0]![1]}` : '') + leg.slice(1).map((q) => `L${q[0]} ${q[1]}`).join(''))
      .join('');

    // Other bus stops on the network (context, not part of this job).
    const used = new Set(points.map(([x, y]) => `${x},${y}`));
    const ambient = Array.from({ length: V.ambient[0] }, (_, i) => {
      const c = 1 + Math.floor(rand() * (cols - 2));
      const r = 1 + Math.floor(rand() * (rows - 2));
      return { x: gx(c), y: gy(r), name: BUS_STOPS[i % BUS_STOPS.length]! };
    }).filter((p) => !used.has(`${p.x},${p.y}`) && p.y > V.ambient[1] && p.y < V.ambient[2]);

    const vNames = majorV.map((c, i) => ({ x: gx(c), name: AVENUES_V[i % AVENUES_V.length]! }));
    const hNames = majorH.map((r, i) => ({ y: gy(r), name: AVENUES_H[i % AVENUES_H.length]! }));

    return { cols, rows, gx, gy, majorV, majorH, parks, lake, river, ring, points, legs, route, ambient, vNames, hNames };
  }, [seed, stops.length, V, H]);

  const bus = pointAt(city.legs, city.points, position);
  const last = city.points.length - 1;

  return (
    <div className={`map map--${variant}`}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" role="img" aria-label={`Route with ${stops.length} stops`}>
        <rect className="map__bg" width={W} height={H} />

        {/* Water */}
        <path className="map__water" d={city.lake} />
        <path className="map__river" d={city.river} />

        {/* Parks */}
        {city.parks.map((p, i) => (
          <rect key={`p${i}`} className="map__park" x={p.x} y={p.y} width={p.w} height={p.h} rx={6} />
        ))}

        {/* Minor streets */}
        {Array.from({ length: city.cols }, (_, c) => (
          <line key={`v${c}`} className="map__street" x1={city.gx(c)} x2={city.gx(c)} y1={0} y2={H} />
        ))}
        {Array.from({ length: city.rows }, (_, r) => (
          <line key={`h${r}`} className="map__street" y1={city.gy(r)} y2={city.gy(r)} x1={0} x2={W} />
        ))}

        {/* Avenues (casing + fill) */}
        {city.majorV.map((c) => (
          <g key={`mv${c}`}>
            <line className="map__avenue-casing" x1={city.gx(c)} x2={city.gx(c)} y1={0} y2={H} />
            <line className="map__avenue" x1={city.gx(c)} x2={city.gx(c)} y1={0} y2={H} />
          </g>
        ))}
        {city.majorH.map((r) => (
          <g key={`mh${r}`}>
            <line className="map__avenue-casing" y1={city.gy(r)} y2={city.gy(r)} x1={0} x2={W} />
            <line className="map__avenue" y1={city.gy(r)} y2={city.gy(r)} x1={0} x2={W} />
          </g>
        ))}

        {/* Ring road */}
        <path className="map__highway-casing" d={city.ring} />
        <path className="map__highway" d={city.ring} />

        {/* Labels: streets, parks, water */}
        {city.vNames.map((v, i) => (
          <text key={`vn${i}`} className="map__street-label" transform={`translate(${v.x - 3} ${fill ? 200 + (i % 2) * 300 : 150}) rotate(-90)`}>
            {v.name}
          </text>
        ))}
        {city.hNames.map((h, i) => (
          <text key={`hn${i}`} className="map__street-label" x={fill ? 14 + (i % 2) * 200 : 12} y={h.y - 4}>
            {h.name}
          </text>
        ))}
        {city.parks.map((p, i) => (
          <text key={`pn${i}`} className="map__park-label" x={p.x + p.w / 2} y={p.y + p.h / 2 + 3} textAnchor="middle">
            {p.name}
          </text>
        ))}

        {/* Other bus stops */}
        {city.ambient.map((s, i) => (
          <g key={`a${i}`} transform={`translate(${s.x} ${s.y})`}>
            <rect className="map__busstop" x={-6} y={-6} width={12} height={12} rx={3} />
            <text className="map__busstop-label" x={9} y={3}>{s.name}</text>
          </g>
        ))}

        {/* Route */}
        <path className="map__route-casing" d={city.route} pathLength={1} />
        <path className="map__route" d={city.route} pathLength={1} />

        {/* Stops on the route */}
        {city.points.map(([x, y], i) => {
          const state = i < passed ? 'done' : i === nextIndex ? 'next' : 'todo';
          const end = i === 0 || i === last;
          return (
            <g key={`s${i}`}>
              {state === 'next' && <circle className="map__pulse" cx={x} cy={y} r={8} />}
              <circle className="map__stop" data-state={state} cx={x} cy={y} r={end ? 7.5 : 6} />
            </g>
          );
        })}
        {city.points.map(([x, y], i) => {
          // Like a real map: label only where you start, where you end and where you go next.
          if (i !== 0 && i !== last && i !== nextIndex) return null;
          const name = short(stops[i]?.stop ?? '');
          if (!name) return null;
          const width = name.length * 6 + 16;
          const above = y > (V.band[0] + V.band[1]) / 2;
          const tx = Math.min(W - width - V.labelPad, Math.max(V.labelPad, x - width / 2));
          const ty = above ? y - 32 : y + 12;
          return (
            <g key={`l${i}`} transform={`translate(${tx} ${ty})`}>
              <rect className="map__label" data-next={i === nextIndex} width={width} height={20} rx={10} />
              <text className="map__label-text" x={8} y={14}>{name}</text>
            </g>
          );
        })}

        {/* Bus */}
        <g className="map__bus-g" style={{ transform: `translate(${bus[0] - 16}px, ${bus[1] - 16}px)` }}>
          <circle className="map__bus-halo" cx={16} cy={16} r={22} />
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
