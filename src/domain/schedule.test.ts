import { describe, expect, it } from 'vitest';
import { buildSeed } from '../data/seed';
import { buildSchedule } from './schedule';
import type { Assignment } from './types';

const iso = (s: string): number => Date.parse(s);

function seed(): Assignment[] {
  return buildSeed('2026-12-02').assignments;
}

describe('buildSchedule', () => {
  it('groups by start day and orders by start time', () => {
    const schedule = buildSchedule(seed(), iso('2026-12-02T04:50:00+01:00'));
    expect(schedule.todayKey).toBe('2026-12-02');
    expect(schedule.groups.map((g) => g.label)).toEqual(['Today', 'Tomorrow', 'Friday']);
    expect(schedule.groups.map((g) => g.tentative)).toEqual([false, true, true]);
    const today = schedule.groups[0];
    expect(today?.assignments.map((a) => a.id)).toEqual(['asg-1042', 'asg-1043', 'asg-1044']);
    const tomorrow = schedule.groups[1];
    expect(tomorrow?.assignments.map((a) => a.id)).toEqual(['asg-1052', 'asg-1051', 'asg-1053']);
    expect(schedule.nextUp?.id).toBe('asg-1042');
  });

  it('keeps a job that crossed midnight visible while the driver is on it', () => {
    const all = seed().map((a): Assignment =>
      a.id === 'asg-1053' ? { ...a, status: 'in_progress' } : { ...a, status: 'completed' },
    );
    // 00:20 on 4 Dec: asg-1053 started 3 Dec at 23:30 and ends at 00:40.
    const schedule = buildSchedule(all, iso('2026-12-04T00:20:00+01:00'));
    expect(schedule.todayKey).toBe('2026-12-04');
    expect(schedule.groups[0]?.kind).toBe('carried');
    expect(schedule.groups[0]?.assignments.map((a) => a.id)).toEqual(['asg-1053']);
    expect(schedule.nextUp?.id).toBe('asg-1053');
  });

  it('keeps a not-yet-started job that crosses midnight until it ends', () => {
    const schedule = buildSchedule(seed(), iso('2026-12-04T00:05:00+01:00'));
    expect(schedule.groups[0]?.assignments.map((a) => a.id)).toContain('asg-1053');
    expect(schedule.nextUp?.id).toBe('asg-1053');
  });

  it('skips a missed job when choosing the next one', () => {
    const schedule = buildSchedule(seed(), iso('2026-12-02T16:00:00+01:00'));
    expect(schedule.nextUp?.id).toBe('asg-1044');
  });

  it('drops untouched jobs from earlier days (dispatcher cleans those up)', () => {
    const schedule = buildSchedule(seed(), iso('2026-12-03T09:00:00+01:00'));
    expect(schedule.groups.some((g) => g.kind === 'carried')).toBe(false);
    expect(schedule.nextUp?.id).not.toBe('asg-1042');
  });

  it('drops finished jobs from earlier days', () => {
    const all = seed().map((a): Assignment => ({ ...a, status: 'completed' }));
    const schedule = buildSchedule(all, iso('2026-12-04T09:00:00+01:00'));
    expect(schedule.groups.some((g) => g.kind === 'carried')).toBe(false);
    expect(schedule.groups.map((g) => g.key)).toEqual(['2026-12-04', '2026-12-05']);
  });

  it('prefers a job already in flight over an earlier unstarted one', () => {
    const all = seed().map((a): Assignment => (a.id === 'asg-1044' ? { ...a, status: 'in_progress' } : a));
    const schedule = buildSchedule(all, iso('2026-12-02T19:45:00+01:00'));
    expect(schedule.nextUp?.id).toBe('asg-1044');
  });

  it('skips cancelled jobs when choosing the next one', () => {
    const all = seed().map((a): Assignment => (a.id === 'asg-1042' ? { ...a, cancelled: true } : a));
    const schedule = buildSchedule(all, iso('2026-12-02T04:50:00+01:00'));
    expect(schedule.nextUp?.id).toBe('asg-1043');
  });

  it('handles an empty roster', () => {
    const schedule = buildSchedule([], iso('2026-12-02T04:50:00+01:00'));
    expect(schedule.groups).toEqual([]);
    expect(schedule.nextUp).toBeNull();
    expect(schedule.visibleCount).toBe(0);
  });

  it('counts jobs completed today for the "all done" state', () => {
    const all = seed().map((a): Assignment =>
      a.start.time.startsWith('2026-12-02') ? { ...a, status: 'completed' } : a,
    );
    const schedule = buildSchedule(all, iso('2026-12-02T21:00:00+01:00'));
    expect(schedule.completedToday).toBe(3);
  });
});
