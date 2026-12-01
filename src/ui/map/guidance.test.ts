import { describe, expect, it } from 'vitest';
import { formatDistance, guide, instruction, turnAngle } from './guidance';
import type { LatLng } from '../../data/places';

// An L-shaped road: 0.01° north (~1.1 km), then 0.01° east.
const line: LatLng[] = [
  [47.5, 19.0],
  [47.505, 19.0],
  [47.51, 19.0],
  [47.51, 19.01],
];
const stops: LatLng[] = [
  [47.5, 19.0],
  [47.51, 19.01],
];
const steps = [
  { at: [47.5, 19.0] as LatLng, type: 'depart', name: 'Fő utca' },
  { at: [47.51, 19.0] as LatLng, type: 'turn', modifier: 'right', name: 'Kossuth utca' },
  { at: [47.51, 19.01] as LatLng, type: 'arrive', name: '' },
];

describe('guide', () => {
  it('heads north and announces the right turn ahead', () => {
    const g = guide(line, steps, stops, 0.25)!;
    expect(Math.round(g.heading)).toBe(0);
    expect(g.maneuver?.modifier).toBe('right');
    expect(g.toManeuver).toBeGreaterThan(500);
    expect(g.toStop).toBeGreaterThan(g.toManeuver!);
  });
  it('after the turn: heading east, no manoeuvre before the stop', () => {
    const g = guide(line, steps, stops, 0.8)!;
    expect(Math.round(g.heading)).toBe(90);
    expect(g.maneuver).toBeNull();
    expect(g.toStop).toBeLessThan(400);
  });
});

describe('a route that comes back past the pickup', () => {
  // Out north, then back south past the start, then east: the pickup must stay at the start.
  const loop: LatLng[] = [
    [47.5, 19.0],
    [47.51, 19.0],
    [47.51, 19.001],
    [47.5001, 19.001],
    [47.5001, 19.02],
  ];
  it('keeps heading north at the start of the trip', () => {
    // The booked pickup point lies nearer the return leg than the snapped route start.
    const pickup: LatLng = [47.5001, 19.0008];
    const g = guide(loop, [], [pickup, loop[4]!], 0.1)!;
    expect(Math.round(g.heading)).toBe(0);
  });
});

describe('wording', () => {
  it('reads like a driver would say it', () => {
    expect(instruction({ at: [0, 0], type: 'turn', modifier: 'right', name: 'Kossuth utca' })).toBe(
      'Turn right onto Kossuth utca',
    );
    expect(instruction({ at: [0, 0], type: 'roundabout', exit: 2, name: '' })).toBe('At the roundabout, take exit 2');
    expect(formatDistance(243)).toBe('240 m');
    expect(formatDistance(1260)).toBe('1.3 km');
    expect(turnAngle('left')).toBe(-90);
  });
});
