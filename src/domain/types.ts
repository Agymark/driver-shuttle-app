/**
 * Domain model.
 *
 * The assignment shape follows the brief. Extensions (documented in the README):
 *  - `notes`            dispatcher note shown to the driver
 *  - `cancelled`        dispatcher cancelled the job
 *  - `statusHistory`    client-side log of the driver's status steps
 */

export const STATUSES = ['not_started', 'on_the_way', 'arrived_at_pickup', 'in_progress', 'completed'] as const;

export type AssignmentStatus = (typeof STATUSES)[number];

export const ASSIGNMENT_TYPES = ['shuttle', 'coach_transfer'] as const;
export type AssignmentType = (typeof ASSIGNMENT_TYPES)[number];

export interface Driver {
  id: string;
  name: string;
}

export interface Bus {
  plate: string;
  seats: number;
}

/** `time` is an ISO-8601 timestamp WITH offset, e.g. 2026-12-02T05:20:00+01:00. */
export interface Endpoint {
  time: string;
  place: string;
}

/** `time` is the operator's wall-clock time as HH:mm. */
export interface ItineraryStop {
  time: string;
  stop: string;
}

export interface StatusEvent {
  status: AssignmentStatus;
  /** UTC ISO timestamp of when the driver tapped. */
  at: string;
}

export interface Assignment {
  id: string;
  type: AssignmentType;
  client: string;
  bus: Bus;
  start: Endpoint;
  end: Endpoint;
  passengers: number;
  itinerary: ItineraryStop[];
  status: AssignmentStatus;
  updatedAt: string;
  notes?: string;
  cancelled?: boolean;
  statusHistory?: StatusEvent[];
}

/**
 * The fields owned by the dispatcher (everything except the driver's own
 * progress). A flat snapshot of these is what the driver acknowledges.
 */
export interface DispatcherFields {
  type: AssignmentType;
  client: string;
  busPlate: string;
  busSeats: number;
  startTime: string;
  startPlace: string;
  endTime: string;
  endPlace: string;
  passengers: number;
  itinerary: ItineraryStop[];
  notes: string;
  cancelled: boolean;
}

export interface Session {
  identifier: string;
  driver: Driver;
}

export type ThemePreference = 'dark' | 'light' | 'system';

/** Everything that is written to localStorage. */
export interface PersistedState {
  version: 1;
  session: Session | null;
  assignments: Assignment[];
  /** Last dispatcher snapshot the driver has acknowledged, per assignment id. */
  acknowledged: Record<string, DispatcherFields>;
  theme: ThemePreference;
  /** Demo clock: added to Date.now(). 0 = real time. */
  clockSkewMs: number;
  /** Cycles through the simulated dispatcher changes. */
  simStep: number;
  /** Date key (YYYY-MM-DD) the demo data was generated for. */
  seedAnchor: string;
  /** Version of the demo data; older saved data is re-seeded on load. */
  dataVersion?: number;
  /** Which demo roster is loaded (absent = brief sample, for older saves). */
  seedKind?: 'demo' | 'brief';
}
