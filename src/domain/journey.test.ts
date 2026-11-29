import { describe, expect, it } from 'vitest';
import type { Assignment } from './types';
import { journeyProgress, stopInstants } from './journey';

const base: Assignment = {
  id: 'asg-1',
  type: 'shuttle',
  client: 'C',
  bus: { plate: 'ABC-123', seats: 49 },
  start: { time: '2026-12-02T23:00:00+01:00', place: 'A' },
  end: { time: '2026-12-03T00:40:00+01:00', place: 'C' },
  passengers: 10,
  itinerary: [
    { time: '23:00', stop: 'A' },
    { time: '23:40', stop: 'B' },
    { time: '00:40', stop: 'C' },
  ],
  status: 'in_progress',
  updatedAt: '2026-12-01T10:00:00Z',
};
const at = (iso: string): number => Date.parse(iso);

describe('stopInstants', () => {
  it('rolls stops after midnight into the next day', () => {
    expect(stopInstants(base)[2]).toBe(at('2026-12-03T00:40:00+01:00'));
  });
});

describe('journeyProgress', () => {
  it('stays at the pickup before passengers are on board', () => {
    expect(journeyProgress({ ...base, status: 'on_the_way' }, at('2026-12-02T23:30:00+01:00'))).toMatchObject({
      position: 0,
      passed: 0,
      nextIndex: 0,
    });
    expect(journeyProgress({ ...base, status: 'arrived_at_pickup' }, 0)).toMatchObject({ passed: 1, nextIndex: 1 });
  });

  it('interpolates between stops while in progress, across midnight', () => {
    const p = journeyProgress(base, at('2026-12-03T00:10:00+01:00'));
    expect(p.passed).toBe(2);
    expect(p.nextIndex).toBe(2);
    expect(p.position).toBeCloseTo(1.5, 5);
  });

  it('never claims the drop-off before the driver completes', () => {
    const p = journeyProgress(base, at('2026-12-03T02:00:00+01:00'));
    expect(p.nextIndex).toBe(2);
    expect(p.position).toBeLessThan(2);
  });

  it('is complete only when the status says so', () => {
    expect(journeyProgress({ ...base, status: 'completed' }, 0)).toMatchObject({
      position: 2,
      passed: 3,
      nextIndex: null,
    });
  });
});
