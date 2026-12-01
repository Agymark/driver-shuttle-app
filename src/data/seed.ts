import type { Assignment, AssignmentType, DispatcherFields, Driver } from '../domain/types';
import { addDaysToKey, makeIso } from '../domain/time';
import { dispatcherFields } from '../domain/changes';

export const DRIVER: Driver = { id: 'drv-014', name: 'Test Driver' };

/** Operator's UTC offset as written in the brief's sample data. */
export const OPERATOR_OFFSET = '+01:00';

/** The brief's sample day. "Load brief sample" in the demo controls anchors here. */
export const BRIEF_SAMPLE_DAY = '2026-12-02';

/** Bump when the demo data changes, so saved demos pick up the new jobs. */
export const DATA_VERSION = 4;

/** The demo build always opens at this operator time, so every reviewer sees the same day. */
export const DEMO_START = '06:40';

/** Which roster to load: the brief's exact sample, or the scripted demo day. */
export type SeedKind = 'demo' | 'brief';

interface JobSpec {
  id: string;
  /** Days after the anchor day the job starts. */
  day: number;
  type: AssignmentType;
  client: string;
  plate: string;
  seats: number;
  startTime: string;
  startPlace: string;
  endTime: string;
  endPlace: string;
  /** 1 when the job ends after midnight. */
  endDayOffset?: number;
  passengers: number;
  stops: ReadonlyArray<readonly [string, string]>;
  notes?: string;
}

const NORTHFIELD = 'Northfield Manufacturing';
const ALPINE = 'Alpine Tours GmbH';

const BRIEF_SPECS: ReadonlyArray<JobSpec> = [
  // Day 0 - the first job is the sample from the brief (asg-1042).
  {
    id: 'asg-1042',
    day: 0,
    type: 'shuttle',
    client: NORTHFIELD,
    plate: 'ABC-123',
    seats: 49,
    startTime: '05:20',
    startPlace: 'Central Bus Station, Bay 4',
    endTime: '06:10',
    endPlace: 'Northfield Plant, Gate 2',
    passengers: 42,
    stops: [
      ['05:20', 'Central Bus Station'],
      ['05:35', 'Market Square'],
      ['06:10', 'Northfield Plant'],
    ],
  },
  {
    id: 'asg-1043',
    day: 0,
    type: 'shuttle',
    client: NORTHFIELD,
    plate: 'ABC-123',
    seats: 49,
    startTime: '14:05',
    startPlace: 'Northfield Plant, Gate 2',
    endTime: '14:55',
    endPlace: 'Central Bus Station, Bay 4',
    passengers: 38,
    stops: [
      ['14:05', 'Northfield Plant'],
      ['14:15', 'Közvágóhíd'],
      ['14:25', 'Boráros tér'],
      ['14:33', 'Market Square'],
      ['14:43', 'Corvin-negyed'],
      ['14:55', 'Central Bus Station'],
    ],
  },
  {
    id: 'asg-1044',
    day: 0,
    type: 'coach_transfer',
    client: ALPINE,
    plate: 'XYZ-789',
    seats: 53,
    startTime: '19:30',
    startPlace: 'Airport T2, Arrivals',
    endTime: '20:50',
    endPlace: 'Lakeside Grand Hotel, Main Entrance',
    passengers: 31,
    stops: [
      ['19:30', 'Airport T2 Arrivals'],
      ['19:46', 'Kőbánya-Kispest (comfort stop)'],
      ['20:02', 'Örs vezér tere'],
      ['20:18', 'Keleti Railway Station'],
      ['20:34', "Heroes' Square"],
      ['20:50', 'Lakeside Grand Hotel'],
    ],
    notes: 'Group leader meets you at Arrivals. Luggage trailer is attached to the coach.',
  },
  // Day 1
  {
    id: 'asg-1052',
    day: 1,
    type: 'shuttle',
    client: NORTHFIELD,
    plate: 'ABC-123',
    seats: 49,
    startTime: '05:20',
    startPlace: 'Central Bus Station, Bay 4',
    endTime: '06:10',
    endPlace: 'Northfield Plant, Gate 2',
    passengers: 40,
    stops: [
      ['05:20', 'Central Bus Station'],
      ['05:30', 'Nagyvárad tér'],
      ['05:38', 'Corvin-negyed'],
      ['05:46', 'Market Square'],
      ['05:56', 'Közvágóhíd'],
      ['06:10', 'Northfield Plant'],
    ],
  },
  {
    id: 'asg-1051',
    day: 1,
    type: 'coach_transfer',
    client: ALPINE,
    plate: 'XYZ-789',
    seats: 53,
    startTime: '08:00',
    startPlace: 'Lakeside Grand Hotel, Main Entrance',
    endTime: '08:40',
    endPlace: 'Old Town Castle, Coach Park',
    passengers: 31,
    stops: [
      ['08:00', 'Lakeside Grand Hotel'],
      ['08:08', "Heroes' Square"],
      ['08:16', 'Oktogon'],
      ['08:24', 'Deák Ferenc tér'],
      ['08:32', 'Clark Ádám tér'],
      ['08:40', 'Old Town Castle'],
    ],
  },
  {
    id: 'asg-1053',
    day: 1,
    type: 'coach_transfer',
    client: ALPINE,
    plate: 'XYZ-789',
    seats: 53,
    startTime: '23:30',
    startPlace: 'Old Town Castle, Coach Park',
    endTime: '00:40',
    endDayOffset: 1,
    endPlace: 'Airport T2, Departures',
    passengers: 31,
    stops: [
      ['23:30', 'Old Town Castle'],
      ['23:40', 'Clark Ádám tér'],
      ['23:50', 'Astoria'],
      ['00:02', 'Nagyvárad tér'],
      ['00:16', 'Kőbánya-Kispest'],
      ['00:40', 'Airport T2 Departures'],
    ],
    notes: 'Late departure. Ends after midnight - the flight check-in closes at 01:30.',
  },
  // Day 2
  {
    id: 'asg-1061',
    day: 2,
    type: 'shuttle',
    client: NORTHFIELD,
    plate: 'ABC-123',
    seats: 49,
    startTime: '05:20',
    startPlace: 'Central Bus Station, Bay 4',
    endTime: '06:10',
    endPlace: 'Northfield Plant, Gate 2',
    passengers: 41,
    stops: [
      ['05:20', 'Central Bus Station'],
      ['05:30', 'Corvin-negyed'],
      ['05:38', 'Kálvin tér'],
      ['05:46', 'Market Square'],
      ['05:56', 'Boráros tér'],
      ['06:10', 'Northfield Plant'],
    ],
  },
  {
    id: 'asg-1062',
    day: 2,
    type: 'shuttle',
    client: NORTHFIELD,
    plate: 'ABC-123',
    seats: 49,
    startTime: '14:05',
    startPlace: 'Northfield Plant, Gate 2',
    endTime: '14:55',
    endPlace: 'Central Bus Station, Bay 4',
    passengers: 36,
    stops: [
      ['14:05', 'Northfield Plant'],
      ['14:17', 'Közvágóhíd'],
      ['14:27', 'Boráros tér'],
      ['14:37', 'Corvin-negyed'],
      ['14:45', 'Nagyvárad tér'],
      ['14:55', 'Central Bus Station'],
    ],
  },
  // Day 3
  {
    id: 'asg-1071',
    day: 3,
    type: 'shuttle',
    client: NORTHFIELD,
    plate: 'ABC-123',
    seats: 49,
    startTime: '05:20',
    startPlace: 'Central Bus Station, Bay 4',
    endTime: '06:10',
    endPlace: 'Northfield Plant, Gate 2',
    passengers: 44,
    stops: [
      ['05:20', 'Central Bus Station'],
      ['05:30', 'Nagyvárad tér'],
      ['05:40', 'Boráros tér'],
      ['05:48', 'Market Square'],
      ['05:58', 'Közvágóhíd'],
      ['06:10', 'Northfield Plant'],
    ],
  },
];

/**
 * The demo day: one driver, one bus (ABC-123), a day that reads like a story.
 * 06:40 at the depot -> staff shuttle to the plant -> straight on to the airport with
 * the plant's managers (no empty run back) -> break -> tour group from the airport to
 * the hotel -> city tour to the castle -> group back to the hotel -> back to the depot.
 * Tomorrow and the day after are tentative; the last job crosses midnight.
 * All names are invented; the places are real Budapest locations.
 */
const DEMO_SPECS: ReadonlyArray<JobSpec> = [
  {
    id: 'job-2001',
    day: 0,
    type: 'shuttle',
    client: NORTHFIELD,
    plate: 'ABC-123',
    seats: 49,
    startTime: '07:00',
    startPlace: 'Central Bus Station, Bay 4',
    endTime: '07:50',
    endPlace: 'Northfield Plant, Gate 2',
    passengers: 42,
    stops: [
      ['07:00', 'Central Bus Station'],
      ['07:10', 'Nagyvárad tér'],
      ['07:22', 'Boráros tér'],
      ['07:32', 'Közvágóhíd'],
      ['07:50', 'Northfield Plant'],
    ],
    notes: 'Morning shift change. Workers board at Bay 4; the plant gate opens at 07:45.',
  },
  {
    id: 'job-2002',
    day: 0,
    type: 'shuttle',
    client: NORTHFIELD,
    plate: 'ABC-123',
    seats: 49,
    startTime: '08:20',
    startPlace: 'Northfield Plant, Gate 2',
    endTime: '09:10',
    endPlace: 'Airport T2, Departures',
    passengers: 6,
    stops: [
      ['08:20', 'Northfield Plant'],
      ['08:48', 'Kőbánya-Kispest'],
      ['09:10', 'Airport T2 Departures'],
    ],
    notes: 'Plant managers to their flight. Picked up right where the shuttle ends, so no empty run to the depot.',
  },
  {
    id: 'job-2003',
    day: 0,
    type: 'coach_transfer',
    client: ALPINE,
    plate: 'ABC-123',
    seats: 49,
    startTime: '11:30',
    startPlace: 'Airport T2, Arrivals',
    endTime: '12:30',
    endPlace: 'Lakeside Grand Hotel, Main Entrance',
    passengers: 31,
    stops: [
      ['11:30', 'Airport T2 Arrivals'],
      ['11:48', 'Kőbánya-Kispest (comfort stop)'],
      ['12:02', 'Örs vezér tere'],
      ['12:16', 'Keleti Railway Station'],
      ['12:30', 'Lakeside Grand Hotel'],
    ],
    notes: 'Group leader meets you at Arrivals with a blue Alpine Tours sign.',
  },
  {
    id: 'job-2004',
    day: 0,
    type: 'coach_transfer',
    client: ALPINE,
    plate: 'ABC-123',
    seats: 49,
    startTime: '14:00',
    startPlace: 'Lakeside Grand Hotel, Main Entrance',
    endTime: '14:40',
    endPlace: 'Old Town Castle, Coach Park',
    passengers: 31,
    stops: [
      ['14:00', 'Lakeside Grand Hotel'],
      ['14:08', "Heroes' Square"],
      ['14:16', 'Oktogon'],
      ['14:26', 'Deák Ferenc tér'],
      ['14:32', 'Clark Ádám tér'],
      ['14:40', 'Old Town Castle'],
    ],
    notes: 'City tour. The guide is on board; wait at the coach park until 17:30.',
  },
  {
    id: 'job-2005',
    day: 0,
    type: 'coach_transfer',
    client: ALPINE,
    plate: 'ABC-123',
    seats: 49,
    startTime: '17:30',
    startPlace: 'Old Town Castle, Coach Park',
    endTime: '18:10',
    endPlace: 'Lakeside Grand Hotel, Main Entrance',
    passengers: 31,
    stops: [
      ['17:30', 'Old Town Castle'],
      ['17:38', 'Clark Ádám tér'],
      ['17:48', 'Astoria'],
      ['17:58', 'Keleti Railway Station'],
      ['18:10', 'Lakeside Grand Hotel'],
    ],
    notes: 'Last job today. Afterwards take the bus back to the depot.',
  },
  {
    id: 'job-2101',
    day: 1,
    type: 'shuttle',
    client: NORTHFIELD,
    plate: 'ABC-123',
    seats: 49,
    startTime: '07:00',
    startPlace: 'Central Bus Station, Bay 4',
    endTime: '07:50',
    endPlace: 'Northfield Plant, Gate 2',
    passengers: 40,
    stops: [
      ['07:00', 'Central Bus Station'],
      ['07:10', 'Nagyvárad tér'],
      ['07:22', 'Boráros tér'],
      ['07:32', 'Közvágóhíd'],
      ['07:50', 'Northfield Plant'],
    ],
  },
  {
    id: 'job-2102',
    day: 1,
    type: 'shuttle',
    client: NORTHFIELD,
    plate: 'ABC-123',
    seats: 49,
    startTime: '15:10',
    startPlace: 'Northfield Plant, Gate 2',
    endTime: '16:00',
    endPlace: 'Central Bus Station, Bay 4',
    passengers: 38,
    stops: [
      ['15:10', 'Northfield Plant'],
      ['15:22', 'Közvágóhíd'],
      ['15:32', 'Boráros tér'],
      ['15:44', 'Nagyvárad tér'],
      ['16:00', 'Central Bus Station'],
    ],
  },
  {
    id: 'job-2201',
    day: 2,
    type: 'coach_transfer',
    client: ALPINE,
    plate: 'ABC-123',
    seats: 49,
    startTime: '23:30',
    startPlace: 'Lakeside Grand Hotel, Main Entrance',
    endTime: '00:30',
    endDayOffset: 1,
    endPlace: 'Airport T2, Departures',
    passengers: 31,
    stops: [
      ['23:30', 'Lakeside Grand Hotel'],
      ['23:42', 'Keleti Railway Station'],
      ['23:56', 'Örs vezér tere'],
      ['00:10', 'Kőbánya-Kispest'],
      ['00:30', 'Airport T2 Departures'],
    ],
    notes: 'Late departure for the tour group. Ends after midnight.',
  },
];

function build(anchor: string, spec: JobSpec): Assignment {
  const startDay = addDaysToKey(anchor, spec.day);
  const endDay = addDaysToKey(startDay, spec.endDayOffset ?? 0);
  return {
    id: spec.id,
    type: spec.type,
    client: spec.client,
    bus: { plate: spec.plate, seats: spec.seats },
    start: { time: makeIso(startDay, spec.startTime, OPERATOR_OFFSET), place: spec.startPlace },
    end: { time: makeIso(endDay, spec.endTime, OPERATOR_OFFSET), place: spec.endPlace },
    passengers: spec.passengers,
    itinerary: spec.stops.map(([time, stop]) => ({ time, stop })),
    status: 'not_started',
    updatedAt: makeIso(addDaysToKey(startDay, -1), '18:00', OPERATOR_OFFSET),
    ...(spec.notes ? { notes: spec.notes } : {}),
    statusHistory: [],
  };
}

/**
 * Roster anchored on a given day, so "today" always has work in it.
 * `brief` is the brief's own sample (2 Dec, from 05:20); `demo` is the scripted demo day.
 * Everything starts acknowledged (nothing pending).
 */
export function buildSeed(
  anchorDay: string,
  kind: SeedKind = 'brief',
): {
  assignments: Assignment[];
  acknowledged: Record<string, DispatcherFields>;
} {
  const assignments = (kind === 'demo' ? DEMO_SPECS : BRIEF_SPECS).map((spec) => build(anchorDay, spec));
  const acknowledged: Record<string, DispatcherFields> = {};
  for (const assignment of assignments) acknowledged[assignment.id] = dispatcherFields(assignment);
  return { assignments, acknowledged };
}

/** Clock skew that puts the app at DEMO_START on the given operator day. */
export function demoClockSkew(anchorDay: string, nowMs: number): number {
  return makeIsoMs(anchorDay, DEMO_START) - nowMs;
}

function makeIsoMs(day: string, hhmm: string): number {
  return Date.parse(makeIso(day, hhmm, OPERATOR_OFFSET));
}
