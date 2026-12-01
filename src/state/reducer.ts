import { atFinalStop } from '../domain/journey';
import { activeTrip, startOpensAt } from '../domain/punctuality';
import type { Assignment, PersistedState, Session, ThemePreference } from '../domain/types';
import { advance, revert } from '../domain/status';
import { dispatcherFields, getPendingChange, mergeDispatcherUpdate } from '../domain/changes';
import { DATA_VERSION, buildSeed, demoClockSkew, type SeedKind } from '../data/seed';
import { BRAND } from '../brand';
import { DEFAULT_OFFSET_MIN, dateKeyAt } from '../domain/time';

export type Action =
  | { type: 'LOGIN'; session: Session }
  | { type: 'LOGOUT' }
  /** `from`: the status the driver saw. A stale or doubled tap is ignored. */
  | { type: 'ADVANCE'; id: string; at: string; from: Assignment['status'] }
  | { type: 'REVERT'; id: string; from: Assignment['status'] }
  /** `updatedAt`: the dispatcher version the driver saw; a newer one must be seen first. */
  | { type: 'ACKNOWLEDGE'; id: string; updatedAt: string }
  | { type: 'DISPATCHER_UPDATE'; incoming: Assignment }
  | { type: 'CLEAR_ASSIGNMENTS' }
  | { type: 'RESET_DEMO'; seedAnchor: string; clockSkewMs: number; kind?: SeedKind }
  | { type: 'SET_CLOCK_SKEW'; clockSkewMs: number }
  | { type: 'SET_THEME'; theme: ThemePreference }
  | { type: 'BUMP_SIM' };

export function createInitialState(nowMs: number): PersistedState {
  // A fresh install opens the scripted demo day at 06:40 operator time.
  const seedAnchor = dateKeyAt(nowMs, DEFAULT_OFFSET_MIN);
  const seed = buildSeed(seedAnchor, 'demo');
  return {
    version: 1,
    session: null,
    assignments: seed.assignments,
    acknowledged: seed.acknowledged,
    theme: BRAND.defaultTheme,
    clockSkewMs: demoClockSkew(seedAnchor, nowMs),
    simStep: 0,
    seedAnchor,
    dataVersion: DATA_VERSION,
    seedKind: 'demo',
  };
}

function replace(list: Assignment[], next: Assignment): Assignment[] {
  return list.map((item) => (item.id === next.id ? next : item));
}

/**
 * Status changes are refused for cancelled jobs and for jobs with an
 * unacknowledged dispatcher change. The UI disables the button, but the rule
 * lives here so no code path can skip it.
 */
function canChangeStatus(state: PersistedState, assignment: Assignment): boolean {
  if (assignment.cancelled) return false;
  // Once passengers are on board, finishing the trip must never be blocked; the
  // change stays flagged until acknowledged.
  if (assignment.status === 'in_progress') return true;
  return getPendingChange(assignment, state.acknowledged[assignment.id]) === null;
}

export function reducer(state: PersistedState, action: Action): PersistedState {
  switch (action.type) {
    case 'LOGIN':
      return { ...state, session: action.session };

    case 'LOGOUT':
      return { ...state, session: null };

    case 'ADVANCE': {
      const target = state.assignments.find((a) => a.id === action.id);
      if (!target || target.status !== action.from || !canChangeStatus(state, target)) return state;
      // A trip starts no earlier than its start window, and only one trip runs at a time.
      if (
        target.status === 'not_started' &&
        (Date.parse(action.at) < startOpensAt(target) || activeTrip(state.assignments, target.id))
      )
        return state;
      // A trip can only be completed at the drop-off.
      if (target.status === 'in_progress' && !atFinalStop(target, Date.parse(action.at))) return state;
      const next = advance(target, action.at);
      return next === target ? state : { ...state, assignments: replace(state.assignments, next) };
    }

    case 'REVERT': {
      const target = state.assignments.find((a) => a.id === action.id);
      if (!target || target.status !== action.from || !canChangeStatus(state, target)) return state;
      const next = revert(target);
      return next === target ? state : { ...state, assignments: replace(state.assignments, next) };
    }

    case 'ACKNOWLEDGE': {
      const target = state.assignments.find((a) => a.id === action.id);
      if (!target || target.updatedAt !== action.updatedAt) return state;
      return {
        ...state,
        acknowledged: { ...state.acknowledged, [target.id]: dispatcherFields(target) },
      };
    }

    case 'DISPATCHER_UPDATE': {
      const existing = state.assignments.find((a) => a.id === action.incoming.id);
      const merged = mergeDispatcherUpdate(existing, action.incoming);
      if (!merged) return state;
      return {
        ...state,
        assignments: existing ? replace(state.assignments, merged) : [...state.assignments, merged],
      };
    }

    case 'CLEAR_ASSIGNMENTS':
      return { ...state, assignments: [], acknowledged: {} };

    case 'RESET_DEMO': {
      const kind = action.kind ?? 'brief';
      const seed = buildSeed(action.seedAnchor, kind);
      return {
        ...state,
        assignments: seed.assignments,
        acknowledged: seed.acknowledged,
        dataVersion: DATA_VERSION,
        seedAnchor: action.seedAnchor,
        clockSkewMs: action.clockSkewMs,
        simStep: 0,
        seedKind: kind,
      };
    }

    case 'SET_CLOCK_SKEW':
      return { ...state, clockSkewMs: action.clockSkewMs };

    case 'SET_THEME':
      return { ...state, theme: action.theme };

    case 'BUMP_SIM':
      return { ...state, simStep: state.simStep + 1 };
  }
}
