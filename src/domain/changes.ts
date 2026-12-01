import type { Assignment, DispatcherFields, ItineraryStop } from './types';
import { dateShort, wallParts } from './time';

/**
 * Dispatcher changes.
 *
 * The driver owns `status` and `statusHistory`; the dispatcher owns everything
 * else. When the dispatcher sends a new version we keep the driver's progress,
 * take the new dispatcher fields, and compare them with the last snapshot the
 * driver ACKNOWLEDGED. That comparison is derived (not a stored flag), so a
 * pending change survives restarts and several updates between two
 * acknowledgements collapse into one clear before/after list.
 */

export interface FieldChange {
  field: string;
  label: string;
  from: string;
  to: string;
  detail?: string;
}

export type PendingChange =
  { kind: 'new' } | { kind: 'changed'; changes: FieldChange[] } | { kind: 'cancelled'; changes: FieldChange[] };

export function dispatcherFields(a: Assignment): DispatcherFields {
  return {
    type: a.type,
    client: a.client,
    busPlate: a.bus.plate,
    busSeats: a.bus.seats,
    startTime: a.start.time,
    startPlace: a.start.place,
    endTime: a.end.time,
    endPlace: a.end.place,
    passengers: a.passengers,
    itinerary: a.itinerary.map((stop) => ({ ...stop })),
    notes: a.notes ?? '',
    cancelled: a.cancelled === true,
  };
}

const TYPE_LABEL: Record<string, string> = {
  shuttle: 'Shuttle',
  coach_transfer: 'Coach transfer',
};

function sameInstant(a: string, b: string): boolean {
  return Date.parse(a) === Date.parse(b);
}

function withDate(iso: string): string {
  const { date, time } = wallParts(iso);
  return `${dateShort(date)} ${time}`;
}

/** Times only if both are on the same day, otherwise include the dates. */
function momentPair(from: string, to: string): [string, string] {
  const a = wallParts(from);
  const b = wallParts(to);
  return a.date === b.date ? [a.time, b.time] : [withDate(from), withDate(to)];
}

/** "05:20-06:10 · 3 stops" - readable even when only the times moved. */
function summariseStops(stops: ItineraryStop[]): string {
  const first = stops[0];
  const last = stops[stops.length - 1];
  const count = `${stops.length} stop${stops.length === 1 ? '' : 's'}`;
  if (!first || !last) return count;
  return `${first.time}-${last.time} · ${count}`;
}

function describeItinerary(
  from: ItineraryStop[],
  to: ItineraryStop[],
): { from: string; to: string; detail: string } | null {
  const identical =
    from.length === to.length && from.every((stop, i) => stop.time === to[i]?.time && stop.stop === to[i]?.stop);
  if (identical) return null;

  const fromNames = new Set(from.map((s) => s.stop));
  const toNames = new Set(to.map((s) => s.stop));
  const added = to.filter((s) => !fromNames.has(s.stop));
  const removed = from.filter((s) => !toNames.has(s.stop));
  const retimed = to.some((s) => {
    const before = from.find((f) => f.stop === s.stop);
    return before !== undefined && before.time !== s.time;
  });

  const parts: string[] = [];
  if (added.length > 0) parts.push(`Added: ${added.map((s) => `${s.stop} ${s.time}`).join(', ')}`);
  if (removed.length > 0) parts.push(`Removed: ${removed.map((s) => s.stop).join(', ')}`);
  if (retimed) parts.push('Stop times changed');
  return {
    from: summariseStops(from),
    to: summariseStops(to),
    detail: parts.join(' / '),
  };
}

/** Field-by-field difference between what was acknowledged and what is current. */
export function diffFields(base: DispatcherFields, current: DispatcherFields): FieldChange[] {
  const out: FieldChange[] = [];
  const push = (field: string, label: string, from: string, to: string, detail?: string): void => {
    out.push(detail ? { field, label, from, to, detail } : { field, label, from, to });
  };

  if (base.cancelled !== current.cancelled) {
    push(
      'cancelled',
      'Assignment',
      base.cancelled ? 'Cancelled' : 'Active',
      current.cancelled ? 'Cancelled' : 'Active',
    );
  }
  if (!sameInstant(base.startTime, current.startTime)) {
    const [from, to] = momentPair(base.startTime, current.startTime);
    push('startTime', 'Start time', from, to);
  }
  if (base.startPlace !== current.startPlace) {
    push('startPlace', 'Pickup place', base.startPlace, current.startPlace);
  }
  if (!sameInstant(base.endTime, current.endTime)) {
    const [from, to] = momentPair(base.endTime, current.endTime);
    push('endTime', 'End time', from, to);
  }
  if (base.endPlace !== current.endPlace) {
    push('endPlace', 'Drop-off place', base.endPlace, current.endPlace);
  }
  if (base.busPlate !== current.busPlate) {
    push('busPlate', 'Bus', base.busPlate, current.busPlate);
  }
  if (base.busSeats !== current.busSeats) {
    push('busSeats', 'Bus seats', String(base.busSeats), String(current.busSeats));
  }
  if (base.passengers !== current.passengers) {
    push('passengers', 'Passengers', String(base.passengers), String(current.passengers));
  }
  if (base.client !== current.client) {
    push('client', 'Client', base.client, current.client);
  }
  if (base.type !== current.type) {
    push('type', 'Type', TYPE_LABEL[base.type] ?? base.type, TYPE_LABEL[current.type] ?? current.type);
  }
  if (base.notes !== current.notes) {
    push('notes', 'Dispatcher note', base.notes || 'none', current.notes || 'none');
  }
  const itinerary = describeItinerary(base.itinerary, current.itinerary);
  if (itinerary) push('itinerary', 'Itinerary', itinerary.from, itinerary.to, itinerary.detail);

  return out;
}

/** What (if anything) the driver still has to acknowledge on this assignment. */
export function getPendingChange(
  assignment: Assignment,
  acknowledged: DispatcherFields | undefined,
): PendingChange | null {
  if (!acknowledged) return { kind: 'new' };
  const changes = diffFields(acknowledged, dispatcherFields(assignment));
  if (changes.length === 0) return null;
  if (assignment.cancelled === true && !acknowledged.cancelled) {
    return { kind: 'cancelled', changes };
  }
  return { kind: 'changed', changes };
}

/**
 * Applies a dispatcher update to the local copy.
 * - Unknown id: a new assignment, starting as `not_started`.
 * - Older or equal `updatedAt`: ignored (stale or duplicate delivery).
 * - Otherwise the dispatcher's fields win; the driver's progress is kept.
 * Returns null when nothing should change.
 */
export function mergeDispatcherUpdate(local: Assignment | undefined, incoming: Assignment): Assignment | null {
  if (!local) return { ...incoming, status: 'not_started', statusHistory: [] };
  // Once the driver has started a trip, the bus and the route are committed: the
  // dispatcher can only change trips that have not started yet.
  if (local.status !== 'not_started') return null;
  if (Date.parse(incoming.updatedAt) <= Date.parse(local.updatedAt)) return null;
  return {
    ...incoming,
    status: local.status,
    statusHistory: local.statusHistory ?? [],
  };
}
