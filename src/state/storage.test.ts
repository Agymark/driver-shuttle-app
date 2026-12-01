import { describe, expect, it } from 'vitest';
import { createInitialState } from './reducer';
import { STORAGE_KEY, clearState, loadState, parsePersisted, saveState, type KeyValueStorage } from './storage';

function memoryStorage(initial: Record<string, string> = {}): KeyValueStorage & {
  data: Record<string, string>;
} {
  const data = { ...initial };
  return {
    data,
    getItem: (key) => data[key] ?? null,
    setItem: (key, value) => {
      data[key] = value;
    },
    removeItem: (key) => {
      delete data[key];
    },
  };
}

const NOW = Date.parse('2026-12-02T04:50:00+01:00');

describe('persistence', () => {
  it('round-trips the full state', () => {
    const storage = memoryStorage();
    const state = createInitialState(NOW);
    expect(saveState(state, storage)).toBe(true);
    expect(loadState(storage)).toEqual(state);
  });

  it('returns null when nothing is stored', () => {
    expect(loadState(memoryStorage())).toBeNull();
    expect(loadState(null)).toBeNull();
  });

  it('rejects corrupt JSON', () => {
    expect(loadState(memoryStorage({ [STORAGE_KEY]: '{not json' }))).toBeNull();
  });

  it('rejects another schema version', () => {
    const raw = JSON.stringify({ ...createInitialState(NOW), version: 2 });
    expect(parsePersisted(raw)).toBeNull();
  });

  it('rejects a state with an invalid assignment instead of half-loading it', () => {
    const state = createInitialState(NOW);
    const broken = {
      ...state,
      assignments: state.assignments.map((a, i) => (i === 0 ? { ...a, status: 'flying' } : a)),
    };
    expect(parsePersisted(JSON.stringify(broken))).toBeNull();
  });

  it('survives a failing storage (quota, private mode)', () => {
    const failing: KeyValueStorage = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('quota');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    };
    expect(saveState(createInitialState(NOW), failing)).toBe(false);
    expect(loadState(failing)).toBeNull();
    expect(() => clearState(failing)).not.toThrow();
  });
});

import { migrate } from './storage';
import { createInitialState as freshState } from './reducer';

describe('migrate', () => {
  it('re-seeds old demo data but keeps session and theme', () => {
    const base = freshState(Date.parse('2026-12-02T08:00:00Z'));
    const old = {
      ...base,
      dataVersion: 0,
      theme: 'light' as const,
      session: { identifier: 'x@y.z', driver: { id: 'd', name: 'D' } },
      assignments: base.assignments.slice(0, 1),
    };
    const next = migrate(old);
    expect(next.assignments.length).toBe(base.assignments.length);
    expect(next.theme).toBe('light');
    expect(next.session?.identifier).toBe('x@y.z');
  });

  it("keeps the driver's progress on known jobs from a recent version", () => {
    const base = freshState(Date.parse('2026-12-02T08:00:00Z'));
    const started = base.assignments.map((a) => (a.id === 'job-2001' ? { ...a, status: 'on_the_way' as const } : a));
    // A save one version behind (v4+) keeps progress; older saves start over on the demo day.
    const next = migrate({ ...base, dataVersion: 4.5, assignments: started });
    expect(next.assignments.find((a) => a.id === 'job-2001')?.status).toBe('on_the_way');
  });

  it('opens a fresh install on the demo day at 06:40', () => {
    const now = Date.parse('2026-12-02T12:00:00+01:00');
    const s = freshState(now);
    expect(s.seedKind).toBe('demo');
    expect(new Date(now + s.clockSkewMs).toISOString()).toBe('2026-12-02T05:40:00.000Z');
  });
});
