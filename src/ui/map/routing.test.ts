import { describe, expect, it } from 'vitest';
import { pointOnRoute, toPlacedPosition } from './routing';

describe('toPlacedPosition', () => {
  it('skips stops that could not be placed', () => {
    // stops 0 and 2 are placed, stop 1 is unknown: halfway between 1 and 2 = 3/4 of the placed leg
    expect(toPlacedPosition(1.5, [0, 2])).toBeCloseTo(0.75);
    expect(toPlacedPosition(2, [0, 2])).toBe(1);
  });
  it('is identity when every stop is placed', () => {
    expect(toPlacedPosition(1.25, [0, 1, 2])).toBeCloseTo(1.25);
  });
});

describe('pointOnRoute', () => {
  it('interpolates along the road between two stops', () => {
    const line: [number, number][] = [
      [0, 0],
      [0, 1],
      [0, 2],
    ];
    const stops: [number, number][] = [
      [0, 0],
      [0, 2],
    ];
    expect(pointOnRoute(line, stops, 0.5)).toEqual([0, 1]);
  });
});
