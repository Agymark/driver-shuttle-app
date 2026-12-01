import { describe, expect, it } from 'vitest';
import { buildSeed } from '../data/seed';
import { simulateCancel, simulateChange } from '../data/simulate';
import { diffFields, dispatcherFields, getPendingChange, mergeDispatcherUpdate } from './changes';
import type { Assignment } from './types';

const NOW = Date.parse('2026-12-02T04:50:00+01:00');

function first(): Assignment {
  const a = buildSeed('2026-12-02').assignments[0];
  if (!a) throw new Error('seed is empty');
  return a;
}

describe('diffFields', () => {
  it('reports nothing when nothing changed', () => {
    const f = dispatcherFields(first());
    expect(diffFields(f, f)).toEqual([]);
  });

  it('describes a moved and delayed pickup', () => {
    const a = first();
    const { assignment } = simulateChange(a, 0, NOW);
    const changes = diffFields(dispatcherFields(a), dispatcherFields(assignment));
    const byField = Object.fromEntries(changes.map((c) => [c.field, c]));
    expect(byField['startTime']).toMatchObject({ from: '05:20', to: '05:40' });
    expect(byField['startPlace']?.to).toBe('Central Bus Station, Bay 7');
    expect(byField['endTime']).toMatchObject({ from: '06:10', to: '06:30' });
  });

  it('describes a bus swap and a passenger change', () => {
    const a = first();
    const { assignment } = simulateChange(a, 1, NOW);
    const fields = diffFields(dispatcherFields(a), dispatcherFields(assignment)).map((c) => c.field);
    expect(fields).toEqual(expect.arrayContaining(['busPlate', 'busSeats', 'passengers', 'notes']));
  });

  it('describes an added stop', () => {
    const a = first();
    const { assignment } = simulateChange(a, 2, NOW);
    const itinerary = diffFields(dispatcherFields(a), dispatcherFields(assignment)).find(
      (c) => c.field === 'itinerary',
    );
    expect(itinerary?.from).toMatch(/· 3 stops$/);
    expect(itinerary?.to).toMatch(/· 4 stops$/);
    expect(itinerary?.detail).toContain('Kálvin tér');
  });
});

describe('getPendingChange', () => {
  it('is null for an acknowledged, unchanged assignment', () => {
    const a = first();
    expect(getPendingChange(a, dispatcherFields(a))).toBeNull();
  });

  it('flags a dispatcher update until it is acknowledged', () => {
    const a = first();
    const acked = dispatcherFields(a);
    const { assignment } = simulateChange(a, 0, NOW);
    expect(getPendingChange(assignment, acked)?.kind).toBe('changed');
    expect(getPendingChange(assignment, dispatcherFields(assignment))).toBeNull();
  });

  it('flags a cancellation as its own kind', () => {
    const a = first();
    const cancelled = simulateCancel(a, NOW);
    expect(getPendingChange(cancelled, dispatcherFields(a))?.kind).toBe('cancelled');
  });

  it('flags an assignment that was never acknowledged as new', () => {
    expect(getPendingChange(first(), undefined)).toEqual({ kind: 'new' });
  });

  it('collapses two updates between acknowledgements into one before/after', () => {
    const a = first();
    const acked = dispatcherFields(a);
    const once = simulateChange(a, 0, NOW).assignment;
    const twice = simulateChange(once, 1, NOW + 60_000).assignment;
    const pending = getPendingChange(twice, acked);
    expect(pending?.kind).toBe('changed');
    const fields = pending && 'changes' in pending ? pending.changes.map((c) => c.field) : [];
    expect(fields).toEqual(expect.arrayContaining(['startTime', 'busPlate']));
  });
});

describe('mergeDispatcherUpdate', () => {
  it('ignores dispatcher changes once the driver has started the trip', () => {
    const local: Assignment = {
      ...first(),
      status: 'in_progress',
      statusHistory: [{ status: 'in_progress', at: '2026-12-02T04:10:00.000Z' }],
    };
    const incoming = { ...simulateChange(local, 1, NOW).assignment, status: 'not_started' as const };
    expect(mergeDispatcherUpdate(local, incoming)).toBeNull();
  });

  it('applies dispatcher changes to a trip that has not started', () => {
    const local = first();
    const merged = mergeDispatcherUpdate(local, simulateChange(local, 1, NOW).assignment);
    expect(merged?.status).toBe('not_started');
    expect(merged?.bus.plate).toBe('DEF-456');
  });

  it('ignores stale and duplicate deliveries', () => {
    const local = first();
    expect(mergeDispatcherUpdate(local, { ...local })).toBeNull();
    expect(mergeDispatcherUpdate(local, { ...local, updatedAt: '2026-01-01T00:00:00+01:00' })).toBeNull();
  });

  it('accepts a brand new assignment as not started', () => {
    const merged = mergeDispatcherUpdate(undefined, { ...first(), status: 'completed' });
    expect(merged?.status).toBe('not_started');
    expect(merged?.statusHistory).toEqual([]);
  });
});
