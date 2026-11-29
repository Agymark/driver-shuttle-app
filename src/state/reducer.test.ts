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
    const moved = reducer(acked, { type: 'ADVANCE', id: 'asg-1042', at: AT, from: 'not_started' });
    expect(find(moved, 'asg-1042').status).toBe('on_the_way');
  });

  it('keeps progress when the dispatcher changes a job mid-run', () => {
    let state = reducer(fresh(), { type: 'ADVANCE', id: 'asg-1042', at: AT, from: 'not_started' });
    const incoming = simulateChange(find(state, 'asg-1042'), 1, NOW).assignment;
    state = reducer(state, { type: 'DISPATCHER_UPDATE', incoming });
    expect(find(state, 'asg-1042').status).toBe('on_the_way');
    expect(find(state, 'asg-1042').bus.plate).toBe('DEF-456');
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
