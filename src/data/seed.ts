import type { Assignment, AssignmentType, DispatcherFields, Driver } from '../domain/types';
import { addDaysToKey, makeIso } from '../domain/time';
import { dispatcherFields } from '../domain/changes';

export const DRIVER: Driver = { id: 'drv-014', name: 'Test Driver' };

/** Operator's UTC offset as written in the brief's sample data. */
export const OPERATOR_OFFSET = '+01:00';

/** The brief's sample day. "Load brief sample" in the demo controls anchors here. */
export const BRIEF_SAMPLE_DAY = '2026-12-02';

/** Bump when the demo data changes, so saved demos pick up the new jobs. */
export const DATA_VERSION = 2;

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

const SPECS: ReadonlyArray<JobSpec> = [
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
      ['14:15', 'Market Square'],
      ['14:25', 'Riverside Park'],
      ['14:35', 'Oak Avenue'],
      ['14:45', 'Grand Avenue'],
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
      ['19:46', 'Ring Road service area (comfort stop)'],
      ['20:02', 'Library Square'],
      ['20:18', 'Elm Street'],
      ['20:34', 'Harbour Road'],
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
      ['05:30', 'Market Square'],
      ['05:40', 'City Hall'],
      ['05:50', 'West Gate'],
      ['06:00', 'Mill Lane'],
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
      ['08:08', 'Station Road'],
      ['08:16', 'Riverside Park'],
      ['08:24', 'Oak Avenue'],
      ['08:32', 'Grand Avenue'],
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
      ['23:44', 'Lakeside Grand Hotel'],
      ['23:58', 'Grand Avenue'],
      ['00:12', 'Library Square'],
      ['00:26', 'Elm Street'],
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
      ['05:30', 'Market Square'],
      ['05:40', 'Harbour Road'],
      ['05:50', 'City Hall'],
      ['06:00', 'West Gate'],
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
      ['14:15', 'Market Square'],
      ['14:25', 'Mill Lane'],
      ['14:35', 'Station Road'],
      ['14:45', 'Riverside Park'],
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
      ['05:30', 'Market Square'],
      ['05:40', 'Oak Avenue'],
      ['05:50', 'Grand Avenue'],
      ['06:00', 'Library Square'],
      ['06:10', 'Northfield Plant'],
    ],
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
 * Demo roster anchored on a given day, so "today" always has work in it.
 * Everything starts acknowledged (nothing pending).
 */
export function buildSeed(anchorDay: string): {
  assignments: Assignment[];
  acknowledged: Record<string, DispatcherFields>;
} {
  const assignments = SPECS.map((spec) => build(anchorDay, spec));
  const acknowledged: Record<string, DispatcherFields> = {};
  for (const assignment of assignments) acknowledged[assignment.id] = dispatcherFields(assignment);
  return { assignments, acknowledged };
}
