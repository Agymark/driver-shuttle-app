/**
 * Time helpers.
 *
 * Decision: every time in the app is shown in the OPERATOR's wall-clock time,
 * i.e. the UTC offset written in the assignment's own timestamp (+01:00 in the
 * brief). A driver's roster must not shift because a phone or a reviewer's
 * laptop is set to another time zone. "Today" is the current day in that same
 * offset. Nothing here depends on the device's time zone.
 */

const ISO_RE =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:\d{2})?$/;

export const DEFAULT_OFFSET_MIN = 60;

const pad = (n: number): string => String(n).padStart(2, '0');

export function isIsoTimestamp(value: unknown): value is string {
  return typeof value === 'string' && ISO_RE.test(value) && !Number.isNaN(Date.parse(value));
}

/** UTC offset in minutes written in the timestamp, or null if it has none. */
export function parseOffsetMinutes(iso: string): number | null {
  const tz = ISO_RE.exec(iso)?.[6];
  if (!tz) return null;
  if (tz === 'Z') return 0;
  const sign = tz.startsWith('-') ? -1 : 1;
  return sign * (Number(tz.slice(1, 3)) * 60 + Number(tz.slice(4, 6)));
}

/** The date and HH:mm exactly as written in the timestamp (operator wall clock). */
export function wallParts(iso: string): { date: string; time: string } {
  const m = ISO_RE.exec(iso);
  if (!m) throw new Error(`Invalid ISO timestamp: ${iso}`);
  return { date: `${m[1]}-${m[2]}-${m[3]}`, time: `${m[4]}:${m[5]}` };
}

export function formatOffset(offsetMin: number): string {
  const sign = offsetMin < 0 ? '-' : '+';
  const abs = Math.abs(offsetMin);
  return `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

/** Epoch ms -> ISO string written in the given offset. */
export function toOffsetIso(ms: number, offsetMin: number): string {
  const wall = new Date(ms + offsetMin * 60_000).toISOString().slice(0, 19);
  return `${wall}${formatOffset(offsetMin)}`;
}

/** YYYY-MM-DD of an instant as seen in the given offset. */
export function dateKeyAt(ms: number, offsetMin: number): string {
  return new Date(ms + offsetMin * 60_000).toISOString().slice(0, 10);
}

export function addDaysToKey(key: string, days: number): string {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(fromKey: string, toKey: string): number {
  return Math.round((Date.parse(`${toKey}T00:00:00Z`) - Date.parse(`${fromKey}T00:00:00Z`)) / 86_400_000);
}

export function makeIso(dateKey: string, hhmm: string, offset: string): string {
  return `${dateKey}T${hhmm}:00${offset}`;
}

const SHORT_DATE = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const LONG_WEEKDAY = new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: 'UTC' });

/** "Wed 2 Dec" */
export function dateShort(key: string): string {
  return SHORT_DATE.format(new Date(`${key}T00:00:00Z`)).replace(',', '');
}

/** "Today", "Tomorrow", "Yesterday" or the weekday name. */
export function dayLabel(key: string, todayKey: string): string {
  const diff = daysBetween(todayKey, key);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return LONG_WEEKDAY.format(new Date(`${key}T00:00:00Z`));
}

/** True when the end falls on a later calendar day than the start. */
export function spansMidnight(startIso: string, endIso: string): boolean {
  return wallParts(endIso).date > wallParts(startIso).date;
}

export function durationMinutes(startIso: string, endIso: string): number {
  return Math.round((Date.parse(endIso) - Date.parse(startIso)) / 60_000);
}

/** 135 -> "2 h 15 min" */
export function formatMinutes(minutes: number): string {
  const total = Math.abs(Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} h`;
  return `${h} h ${m} min`;
}

export function hhmmToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':');
  return Number(h) * 60 + Number(m);
}

export function minutesToHhmm(total: number): string {
  const wrapped = ((total % 1440) + 1440) % 1440;
  return `${pad(Math.floor(wrapped / 60))}:${pad(wrapped % 60)}`;
}

/**
 * Itinerary stops only carry HH:mm. A stop earlier than the previous one has
 * rolled past midnight. Returns the day offset (0, 1, ...) of every stop.
 */
export function itineraryDayOffsets(stops: ReadonlyArray<{ time: string }>): number[] {
  let day = 0;
  let previous = -1;
  return stops.map((stop) => {
    const minutes = hhmmToMinutes(stop.time);
    if (previous !== -1 && minutes < previous) day += 1;
    previous = minutes;
    return day;
  });
}

/** HH:mm of an instant as seen in the given offset. */
export function clockTimeAt(iso: string, offsetMin: number): string {
  return wallParts(toOffsetIso(Date.parse(iso), offsetMin)).time;
}

/** "2 Dec 05:20" style: time only when the date matches `referenceDate`. */
export function formatMoment(iso: string, referenceDate?: string): string {
  const { date, time } = wallParts(iso);
  if (referenceDate && referenceDate !== date) return `${dateShort(date)} ${time}`;
  return time;
}
