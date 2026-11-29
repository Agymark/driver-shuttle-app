import { describe, expect, it } from 'vitest';
import { buildSeed } from '../data/seed';
import { advance, nextStatus, previousStatus, revert } from './status';
import type { Assignment } from './types';

function sample(): Assignment {
  const first = buildSeed('2026-12-02').assignments[0];
  if (!first) throw new Error('seed is empty');
  return first;
}

describe('status chain', () => {
  it('walks Not started -> On the way -> Arrived -> In progress -> Completed', () => {
    let a = sample();
    const seen = [a.status];
    for (let i = 0; i < 4; i += 1) {
      a = advance(a, `2026-12-02T05:${10 + i}:00.000Z`);
      seen.push(a.status);
    }
    expect(seen).toEqual([
      'not_started',
      'on_the_way',
      'arrived_at_pickup',
      'in_progress',
      'completed',
    ]);
    expect(a.statusHistory).toHaveLength(4);
  });

  it('does nothing once completed', () => {
    const done: Assignment = { ...sample(), status: 'completed' };
    expect(advance(done, '2026-12-02T06:00:00.000Z')).toBe(done);
    expect(nextStatus('completed')).toBeNull();
  });

  it('undoes the last step and removes its history entry', () => {
    const moved = advance(sample(), '2026-12-02T05:00:00.000Z');
    const undone = revert(moved);
    expect(undone.status).toBe('not_started');
    expect(undone.statusHistory).toEqual([]);
    expect(previousStatus('not_started')).toBeNull();
    expect(revert(undone)).toBe(undone);
  });

  it('does not touch the dispatcher-owned updatedAt', () => {
    const a = sample();
    expect(advance(a, '2026-12-02T05:00:00.000Z').updatedAt).toBe(a.updatedAt);
  });
});
