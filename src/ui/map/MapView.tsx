import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import L from 'leaflet';
import { maplibreGL } from '@maplibre/maplibre-gl-leaflet';
import 'leaflet/dist/leaflet.css';
import 'maplibre-gl/dist/maplibre-gl.css';
import { setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

// Vite bundles MapLibre's web worker as a separate module; tell MapLibre where it is.
setWorkerUrl(workerUrl);
import type { ItineraryStop } from '../../domain/types';
import { NETWORK, locate, type LatLng } from '../../data/places';
import { cachedRoute, fetchRoute, pointOnRoute, toPlacedPosition, type RoadRoute } from './routing';
import { guide, type Guidance } from './guidance';

/**
 * Real map (OpenStreetMap data, OpenFreeMap vector basemap, no API key) with the job's route on real
 * roads, its stops, the operator's other stops and the bus.
 *
 * - `hero`: static overview on the home card.
 * - `fill`: full-screen, pannable trip map with a recenter button.
 * - `nav`: driving view; follows the bus (an arrow facing the direction of travel) and
 *   reports turn-by-turn guidance through `onGuide`.
 * `padTop` / `padBottom` keep the route clear of the panels drawn over it.
 */
interface Props {
  stops: ItineraryStop[];
  position: number;
  nextIndex: number | null;
  passed: number;
  mode: 'hero' | 'fill' | 'card' | 'nav';
  padTop?: number;
  padBottom?: number;
  onGuide?: (g: Guidance | null) => void;
  children?: ReactNode;
}

/** OpenFreeMap styles: free, no key. Raster OSM tiles are the fallback without WebGL. */
const STYLES = {
  light: 'https://tiles.openfreemap.org/styles/positron',
  dark: 'https://tiles.openfreemap.org/styles/fiord',
};
const OSM_RASTER = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION =
  '<a href="https://openfreemap.org">OpenFreeMap</a> &copy; <a href="https://www.openmaptiles.org/">OpenMapTiles</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return !!(canvas.getContext('webgl2') ?? canvas.getContext('webgl'));
  } catch {
    return false;
  }
}
const ARROW_SVG =
  '<i class="lm-beam"></i><svg viewBox="0 0 24 24"><path d="M12 2 18.5 20.5 12 16.5 5.5 20.5z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg>';
const BUS_SVG =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3.5" width="18" height="14" rx="3"/><path d="M3 11h18M7 17.5V20M17 17.5V20"/></svg>';

const CITY_CENTER: LatLng = [47.4979, 19.0402];

const themeOf = (): 'light' | 'dark' => (document.documentElement.dataset['theme'] === 'dark' ? 'dark' : 'light');

export function MapView({
  stops,
  position,
  nextIndex,
  passed,
  mode,
  padTop = 0,
  padBottom = 0,
  onGuide,
  children,
}: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const routeLayer = useRef<L.LayerGroup | null>(null);
  const bus = useRef<L.Marker | null>(null);
  const refit = useRef<(animate: boolean) => void>(() => undefined);
  /** Once the driver pans or zooms, stop auto-fitting until they tap recenter. */
  const userMoved = useRef(false);
  const interactive = mode === 'fill' || mode === 'nav';
  const nav = mode === 'nav';
  const turned = useRef(0);

  // Stops that we can place; unknown names are simply not drawn.
  const placed = useMemo(
    () =>
      stops
        .map((s, i) => ({ i, name: s.stop, at: locate(s.stop) }))
        .filter((p): p is { i: number; name: string; at: LatLng } => p.at !== null),
    [stops],
  );
  const points = useMemo(() => placed.map((p) => p.at), [placed]);
  const pointsKey = points.map((p) => p.join(',')).join(';');
  // Road geometry; straight lines until (or unless) the router answers.
  const [road, setRoad] = useState<{ key: string; route: RoadRoute } | null>(null);
  const route = useMemo<RoadRoute>(
    () => (road?.key === pointsKey ? road.route : (cachedRoute(points) ?? { line: points, steps: [] })),
    [road, pointsKey, points],
  );
  const line = route.line;
  useEffect(() => {
    const ctrl = new AbortController();
    void fetchRoute(points, ctrl.signal).then((r) => {
      if (r) setRoad({ key: pointsKey, route: r });
    });
    return () => ctrl.abort();
  }, [points, pointsKey]);

  // Map, tiles (follow the theme), network stops.
  useEffect(() => {
    if (!el.current) return undefined;
    const m = L.map(el.current, {
      zoomControl: false,
      dragging: interactive,
      scrollWheelZoom: interactive,
      doubleClickZoom: interactive,
      touchZoom: interactive,
      keyboard: interactive,
      boxZoom: false,
      zoomSnap: 0.25,
      attributionControl: true,
    });
    m.attributionControl.setPrefix(false);
    m.setView(CITY_CENTER, 12);
    map.current = m;
    const markMoved = (): void => {
      userMoved.current = true;
    };
    m.on('dragstart', markMoved);
    m.getContainer().addEventListener('wheel', markMoved, { passive: true });
    m.getContainer().addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length > 1) markMoved();
      },
      { passive: true },
    );

    const webgl = hasWebGL();
    let base: L.Layer | null = null;
    const applyTheme = (): void => {
      base?.remove();
      base = webgl
        ? maplibreGL({ style: STYLES[themeOf()], attributionControl: false }).addTo(m)
        : L.tileLayer(OSM_RASTER, { maxZoom: 19 }).addTo(m);
    };
    m.attributionControl.addAttribution(ATTRIBUTION);
    applyTheme();
    const watcher = new MutationObserver(applyTheme);
    watcher.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    const network = L.layerGroup().addTo(m);
    for (const s of NETWORK) {
      const marker = L.circleMarker(s.at, { radius: 3.5, className: 'lm-net', interactive });
      if (interactive) marker.bindTooltip(s.name, { direction: 'right', offset: [6, 0], className: 'lm-net-label' });
      marker.addTo(network);
    }
    routeLayer.current = L.layerGroup().addTo(m);

    // The map is created during a page transition; re-measure when the box settles.
    const resize = new ResizeObserver(() => {
      m.invalidateSize({ animate: false });
      refit.current(false);
    });
    resize.observe(el.current);

    return () => {
      resize.disconnect();
      watcher.disconnect();
      m.remove();
      map.current = null;
      bus.current = null;
    };
  }, [interactive]);

  const fit = useCallback(
    (animate: boolean): void => {
      const m = map.current;
      if (!m || line.length === 0 || userMoved.current || nav) return;
      m.fitBounds(L.latLngBounds(line), {
        paddingTopLeft: [20, padTop + 16],
        paddingBottomRight: [20, padBottom + 16],
        animate,
        maxZoom: 16,
      });
    },
    [line, padTop, padBottom, nav],
  );

  // Fit the route whenever its geometry or the free space changes.
  useEffect(() => {
    fit(false);
  }, [fit]);

  // Route and stops.
  useEffect(() => {
    const group = routeLayer.current;
    if (!group) return;
    group.clearLayers();
    if (line.length > 1) {
      L.polyline(line, { className: 'lm-route-casing', weight: 10, interactive: false }).addTo(group);
      L.polyline(line, { className: 'lm-route', weight: 5.5, interactive: false }).addTo(group);
    }
    const last = stops.length - 1;
    for (const p of placed) {
      const state = p.i < passed ? 'done' : p.i === nextIndex ? 'next' : 'todo';
      if (state === 'next') L.circleMarker(p.at, { radius: 9, className: 'lm-pulse', interactive: false }).addTo(group);
      const marker = L.circleMarker(p.at, {
        radius: p.i === 0 || p.i === last ? 8 : 6.5,
        className: `lm-stop lm-stop--${state}`,
        interactive: false,
      });
      if (p.i === 0 || p.i === last || state === 'next') {
        marker.bindTooltip(p.name, {
          permanent: true,
          direction: 'top',
          offset: [0, -10],
          className: `lm-label${state === 'next' ? ' lm-label--next' : ''}`,
        });
      }
      marker.addTo(group);
    }
  }, [line, placed, passed, nextIndex, stops.length]);

  const placedPos = toPlacedPosition(
    position,
    placed.map((p) => p.i),
  );
  const guidance = useMemo(
    () => (nav ? guide(line, route.steps, points, placedPos) : null),
    [nav, line, route.steps, points, placedPos],
  );
  useEffect(() => {
    onGuide?.(guidance);
  }, [guidance, onGuide]);

  /** Driving view: keep the bus in the lower part of the free area, like a sat-nav. */
  const follow = useCallback(
    (at: LatLng, animate: boolean): void => {
      const m = map.current;
      if (!m || userMoved.current) return;
      const zoom = 16.5;
      const h = m.getSize().y;
      const target = padTop + (h - padTop - padBottom) * 0.62;
      const center = m.unproject(m.project(at, zoom).add(L.point(0, h / 2 - target)), zoom);
      m.setView(center, zoom, { animate, duration: 0.8 });
    },
    [padTop, padBottom],
  );

  // Bus marker glides along the road; in the driving view it is an arrow facing the travel direction.
  useEffect(() => {
    const m = map.current;
    if (!m || points.length === 0) return;
    const at = guidance?.at ?? pointOnRoute(line, points, placedPos);
    if (!bus.current) {
      bus.current = L.marker(at, {
        icon: L.divIcon({
          className: nav ? 'lm-arrow' : 'lm-bus',
          html: `<span>${nav ? ARROW_SVG : BUS_SVG}</span>`,
          iconSize: nav ? [44, 44] : [36, 36],
        }),
        interactive: false,
        keyboard: false,
        zIndexOffset: 1000,
      }).addTo(m);
    } else {
      bus.current.setLatLng(at);
    }
    if (nav) {
      const inner = bus.current.getElement()?.querySelector('span');
      if (inner) {
        // Turn the short way round (350° -> 10° is +20°, not -340°).
        const target = guidance?.heading ?? 0;
        const prev = turned.current;
        const delta = ((((target - prev) % 360) + 540) % 360) - 180;
        turned.current = prev + delta;
        inner.style.transform = `rotate(${turned.current}deg)`;
      }
      follow(at, true);
    }
  }, [line, points, placedPos, guidance, nav, follow]);

  useEffect(() => {
    refit.current = nav
      ? () => {
          if (guidance) follow(guidance.at, false);
        }
      : fit;
  }, [nav, guidance, follow, fit]);

  const style = { '--map-pad-bottom': `${padBottom}px`, '--map-pad-top': `${padTop}px` } as CSSProperties;

  return (
    <div className={`lmap lmap--${mode}`} style={style}>
      <div
        ref={el}
        className="lmap__canvas"
        role={interactive ? 'application' : 'img'}
        aria-label={`Map of the route with ${stops.length} stops`}
      />
      {interactive && (
        <button
          type="button"
          className="lmap__recenter"
          onClick={() => {
            userMoved.current = false;
            if (nav && guidance) follow(guidance.at, true);
            else fit(true);
          }}
          aria-label={nav ? 'Follow the bus' : 'Show the whole route'}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="3.5" />
            <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
          </svg>
        </button>
      )}
      {children}
    </div>
  );
}
