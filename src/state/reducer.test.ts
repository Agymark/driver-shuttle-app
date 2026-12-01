import { describe, expect, it } from 'vitest';
import { simulateCancel, simulateChange } from '../data/simulate';
import { createInitialState, reducer } from './reducer';
import type { Assignment, PersistedState } from '../domain/types';

const NOW = Date.parse('2026-12-02T04:50:00+01:00');
const AT = '2026-12-02T03:55:00.000Z';

function find(state: PersistedState, id: string): Assignment {
  const found = state.assignments.find((a) => a.id === id);
  if (!found) throw new Error(`missing ${id}`);
  return found;
}

function fresh(): PersistedState {
  return reducer(createInitialState(NOW), { type: 'RESET_DEMO', seedAnchor: '2026-12-02', clockSkewMs: 0 });
}

describe('reducer', () => {
  it('advances and undoes a status', () => {
    const moved = reducer(fresh(), { type: 'ADVANCE', id: 'asg-1042', at: AT, from: 'not_started' });
    expect(find(moved, 'asg-1042').status).toBe('on_the_way');
    const undone = reducer(moved, { type: 'REVERT', id: 'asg-1042', from: 'on_the_way' });
    expect(find(undone, 'asg-1042').status).toBe('not_started');
  });

  it('applies a dispatcher change but blocks status updates until it is acknowledged', () => {
    let state = fresh();
    const incoming = simulateChange(find(state, 'asg-1042'), 0, NOW).assignment;
    state = reducer(state, { type: 'DISPATCHER_UPDATE', incoming });
    expect(find(state, 'asg-1042').start.place).toBe('Central Bus Station, Bay 7');

    const blocked = reducer(state, { type: 'ADVANCE', id: 'asg-1042', at: AT, from: 'not_started' });
    expect(find(blocked, 'asg-1042').status).toBe('not_started');

    const acked = reducer(state, {
      type: 'ACKNOWLEDGE',
      id: 'asg-1042',
      updatedAt: state.assignments.find((a) => a.id === 'asg-1042')!.updatedAt,
    });
    // The change moved pickup to 05:35, so the trip unlocks at 05:05.
    const moved = reducer(acked, {
      type: 'ADVANCE',
      id: 'asg-1042',
      at: '2026-12-02T05:10:00+01:00',
      from: 'not_started',
    });
    expect(find(moved, 'asg-1042').status).toBe('on_the_way');
  });

  it('does not start a trip before its start window or while another trip runs', () => {
    const early = reducer(fresh(), {
      type: 'ADVANCE',
      id: 'asg-1043',
      at: '2026-12-02T13:00:00+01:00',
      from: 'not_started',
    });
    expect(find(early, 'asg-1043').status).toBe('not_started');
    const first = reducer(fresh(), { type: 'ADVANCE', id: 'asg-1042', at: AT, from: 'not_started' });
    const second = reducer(first, {
      type: 'ADVANCE',
      id: 'asg-1043',
      at: '2026-12-02T13:50:00+01:00',
      from: 'not_started',
    });
    expect(find(second, 'asg-1043').status).toBe('not_started');
  });

  it('locks a started trip against dispatcher changes', () => {
    let state = reducer(fresh(), { type: 'ADVANCE', id: 'asg-1042', at: AT, from: 'not_started' });
    const before = find(state, 'asg-1042');
    const incoming = simulateChange(before, 1, NOW).assignment;
    state = reducer(state, { type: 'DISPATCHER_UPDATE', incoming });
    expect(find(state, 'asg-1042')).toEqual(before);
  });

  it('completes a trip only at the drop-off', () => {
    let state = fresh();
    for (const [from, at] of [
      ['not_started', '2026-12-02T05:05:00+01:00'],
      ['on_the_way', '2026-12-02T05:15:00+01:00'],
      ['arrived_at_pickup', '2026-12-02T05:21:00+01:00'],
    ] as const)
      state = reducer(state, { type: 'ADVANCE', id: 'asg-1042', at, from });
    const early = reducer(state, {
      type: 'ADVANCE',
      id: 'asg-1042',
      at: '2026-12-02T05:50:00+01:00',
      from: 'in_progress',
    });
    expect(find(early, 'asg-1042').status).toBe('in_progress');
    const done = reducer(state, {
      type: 'ADVANCE',
      id: 'asg-1042',
      at: '2026-12-02T06:10:00+01:00',
      from: 'in_progress',
    });
    expect(find(done, 'asg-1042').status).toBe('completed');
  });

  it('refuses status changes on a cancelled job even after acknowledgement', () => {
    let state = fresh();
    const cancelled = simulateCancel(find(state, 'asg-1042'), NOW);
    state = reducer(state, { type: 'DISPATCHER_UPDATE', incoming: cancelled });
    state = reducer(state, {
      type: 'ACKNOWLEDGE',
      id: 'asg-1042',
      updatedAt: state.assignments.find((a) => a.id === 'asg-1042')!.updatedAt,
    });
    const attempt = reducer(state, { type: 'ADVANCE', id: 'asg-1042', at: AT, from: 'not_started' });
    expect(find(attempt, 'asg-1042').status).toBe('not_started');
  });

  it('ignores a stale dispatcher delivery', () => {
    const state = fresh();
    const stale = { ...find(state, 'asg-1042'), passengers: 1 };
    expect(reducer(state, { type: 'DISPATCHER_UPDATE', incoming: stale })).toBe(state);
  });

  it('clears the roster and can reset the demo', () => {
    const cleared = reducer(fresh(), { type: 'CLEAR_ASSIGNMENTS' });
    expect(cleared.assignments).toEqual([]);
    const reset = reducer(cleared, { type: 'RESET_DEMO', seedAnchor: '2026-12-02', clockSkewMs: 123 });
    expect(reset.assignments.length).toBeGreaterThan(0);
    expect(reset.clockSkewMs).toBe(123);
  });

  it('keeps the session and theme across a demo reset', () => {
    let state = fresh();
    state = reducer(state, {
      type: 'LOGIN',
      session: { identifier: 'a@b.co', driver: { id: 'drv-014', name: 'Test Driver' } },
    });
    state = reducer(state, { type: 'SET_THEME', theme: 'light' });
    const reset = reducer(state, { type: 'RESET_DEMO', seedAnchor: '2026-12-02', clockSkewMs: 0 });
    expect(reset.session?.identifier).toBe('a@b.co');
    expect(reset.theme).toBe('light');
  });
});
