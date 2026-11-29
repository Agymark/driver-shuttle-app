import { describe, expect, it } from 'vitest';
import {
  addDaysToKey,
  dateKeyAt,
  dayLabel,
  durationMinutes,
  formatMinutes,
  itineraryDayOffsets,
  parseOffsetMinutes,
  spansMidnight,
  toOffsetIso,
  wallParts,
} from './time';

describe('offsets and wall clock', () => {
  it('reads the offset written in the timestamp', () => {
    expect(parseOffsetMinutes('2026-12-02T05:20:00+01:00')).toBe(60);
    expect(parseOffsetMinutes('2026-12-02T05:20:00Z')).toBe(0);
    expect(parseOffsetMinutes('2026-12-02T05:20:00-05:30')).toBe(-330);
    expect(parseOffsetMinutes('2026-12-02T05:20:00')).toBeNull();
  });

  it('returns the wall clock as written, independent of the device time zone', () => {
    expect(wallParts('2026-12-02T05:20:00+01:00')).toEqual({ date: '2026-12-02', time: '05:20' });
    expect(wallParts('2026-12-03T00:40:00+01:00')).toEqual({ date: '2026-12-03', time: '00:40' });
  });

  it('computes "today" in the operator offset, not in UTC', () => {
    const lateEveningUtc = Date.parse('2026-12-01T23:30:00Z');
    expect(dateKeyAt(lateEveningUtc, 60)).toBe('2026-12-02');
    expect(dateKeyAt(lateEveningUtc, 0)).toBe('2026-12-01');
  });

  it('round-trips an instant through toOffsetIso', () => {
    const iso = '2026-12-02T05:20:00+01:00';
    expect(toOffsetIso(Date.parse(iso), 60)).toBe(iso);
  });
});

describe('dates', () => {
  it('adds days across month and year boundaries', () => {
    expect(addDaysToKey('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysToKey('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('labels days relative to today', () => {
    expect(dayLabel('2026-12-02', '2026-12-02')).toBe('Today');
    expect(dayLabel('2026-12-03', '2026-12-02')).toBe('Tomorrow');
    expect(dayLabel('2026-12-01', '2026-12-02')).toBe('Yesterday');
    expect(dayLabel('2026-12-05', '2026-12-02')).toBe('Saturday');
  });
});

describe('midnight handling', () => {
  it('detects an assignment that ends on the next day', () => {
    expect(spansMidnight('2026-12-03T23:30:00+01:00', '2026-12-04T00:40:00+01:00')).toBe(true);
    expect(spansMidnight('2026-12-02T05:20:00+01:00', '2026-12-02T06:10:00+01:00')).toBe(false);
  });

  it('measures duration across midnight', () => {
    expect(durationMinutes('2026-12-03T23:30:00+01:00', '2026-12-04T00:40:00+01:00')).toBe(70);
  });

  it('rolls itinerary stops past midnight onto the next day', () => {
    expect(itineraryDayOffsets([{ time: '23:30' }, { time: '23:55' }, { time: '00:40' }])).toEqual([
      0, 0, 1,
    ]);
    expect(itineraryDayOffsets([{ time: '05:20' }, { time: '05:35' }, { time: '06:10' }])).toEqual([
      0, 0, 0,
    ]);
  });
});

describe('formatMinutes', () => {
  it('formats short and long durations', () => {
    expect(formatMinutes(45)).toBe('45 min');
    expect(formatMinutes(120)).toBe('2 h');
    expect(formatMinutes(135)).toBe('2 h 15 min');
  });
});
