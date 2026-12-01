import { describe, expect, it } from 'vitest';
import type { Assignment } from './types';
import { breakWindow, leaveByMs, punctuality } from './punctuality';

const job: Assignment = {
  id: 'asg-1',
  type: 'shuttle',
  client: 'C',
  bus: { plate: 'ABC-123', seats: 49 },
  start: { time: '2026-12-02T05:20:00+01:00', place: 'A' },
  end: { time: '2026-12-02T06:10:00+01:00', place: 'B' },
  passengers: 10,
  itinerary: [],
  status: 'not_started',
  updatedAt: '2026-12-01T10:00:00Z',
};
const at = (hhmm: string): number => Date.parse(`2026-12-02T${hhmm}:00+01:00`);
const tap = (status: Assignment['status'], hhmm: string) => ({ status, at: new Date(at(hhmm)).toISOString() });

describe('punctuality', () => {
  it('counts down before the start', () => {
    expect(punctuality(job, at('04:50'))).toMatchObject({ kind: 'upcoming', minutes: 30 });
  });

  it('is late when the start passed and the driver has not left', () => {
    expect(punctuality(job, at('05:30'))).toMatchObject({ kind: 'late', minutes: 10 });
  });

  it('tolerates a couple of minutes', () => {
    expect(punctuality({ ...job, status: 'on_the_way' }, at('05:22')).kind).toBe('on_time');
  });

  it('uses the departure tap once passengers are on board and shifts the ETA', () => {
    const a: Assignment = {
      ...job,
      status: 'in_progress',
      statusHistory: [tap('on_the_way', '05:00'), tap('arrived_at_pickup', '05:15'), tap('in_progress', '05:26')],
    };
    const p = punctuality(a, at('05:40'));
    expect(p).toMatchObject({ kind: 'late', minutes: 6 });
    expect(p.etaMs).toBe(at('06:16'));
  });

  it('turns late when a trip overruns its planned end', () => {
    const a: Assignment = { ...job, status: 'in_progress', statusHistory: [tap('in_progress', '05:20')] };
    const p = punctuality(a, at('07:00'));
    expect(p.kind).toBe('late');
    expect(p.minutes).toBe(50);
    expect(p.etaMs).toBeGreaterThan(at('06:59'));
  });

  it('is done for completed or cancelled jobs', () => {
    expect(punctuality({ ...job, status: 'completed' }, at('07:00')).kind).toBe('done');
    expect(punctuality({ ...job, cancelled: true }, at('05:00')).kind).toBe('done');
  });
});

describe('leaveByMs', () => {
  it('subtracts lead time and traffic from the start', () => {
    expect(leaveByMs(job, 15, 5)).toBe(at('05:00'));
  });
});

describe('breakWindow', () => {
  const done = (at: string) => ({ status: 'completed' as const, at });
  const next = (start: string) =>
    ({ status: 'not_started', cancelled: false, start: { time: start }, statusHistory: [] }) as unknown as Parameters<
      typeof breakWindow
    >[1];
  const prev = { statusHistory: [done('2026-12-02T06:12:00+01:00')] } as unknown as Parameters<
    typeof breakWindow
  >[0][0];
  const t = (s: string) => Date.parse(s);

  it('runs from the last finished trip to the next leave-by time', () => {
    const w = breakWindow([prev], next('2026-12-02T14:05:00+01:00'), t('2026-12-02T10:00:00+01:00'), 15);
    expect(w).toEqual({ from: t('2026-12-02T06:12:00+01:00'), until: t('2026-12-02T13:50:00+01:00') });
  });
  it('ends when it is time to leave', () => {
    expect(breakWindow([prev], next('2026-12-02T14:05:00+01:00'), t('2026-12-02T13:51:00+01:00'), 15)).toBeNull();
  });
  it('is not a break before any trip is done', () => {
    expect(breakWindow([], next('2026-12-02T14:05:00+01:00'), t('2026-12-02T10:00:00+01:00'), 15)).toBeNull();
  });
});
