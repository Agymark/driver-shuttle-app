import { DATA_VERSION, buildSeed } from '../data/seed';
import { createInitialState } from './reducer';
import {
  ASSIGNMENT_TYPES,
  STATUSES,
  type Assignment,
  type DispatcherFields,
  type PersistedState,
  type Session,
  type ThemePreference,
} from '../domain/types';
import { isIsoTimestamp } from '../domain/time';

/**
 * Persistence: one JSON blob in localStorage.
 *
 * Reads are defensive. Anything that is missing, corrupt or from another
 * version is rejected as a whole and the app falls back to fresh demo data
 * instead of crashing on a half-valid state.
 */

export const STORAGE_KEY = 'waybill-driver-app/v1';

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function browserStorage(): KeyValueStorage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    // Access can throw (private mode, blocked cookies). Run without persistence.
    return null;
  }
}

type Json = Record<string, unknown>;

const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
const isString = (v: unknown): v is string => typeof v === 'string';
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function isStop(v: unknown): boolean {
  return isObject(v) && isString(v['time']) && isString(v['stop']);
}

function isEndpoint(v: unknown): boolean {
  return isObject(v) && isIsoTimestamp(v['time']) && isString(v['place']);
}

export function isAssignment(v: unknown): v is Assignment {
  if (!isObject(v)) return false;
  const bus = v['bus'];
  const history = v['statusHistory'];
  return (
    isString(v['id']) &&
    (ASSIGNMENT_TYPES as readonly unknown[]).includes(v['type']) &&
    isString(v['client']) &&
    isObject(bus) &&
    isString(bus['plate']) &&
    isNumber(bus['seats']) &&
    isEndpoint(v['start']) &&
    isEndpoint(v['end']) &&
    isNumber(v['passengers']) &&
    Array.isArray(v['itinerary']) &&
    v['itinerary'].every(isStop) &&
    (STATUSES as readonly unknown[]).includes(v['status']) &&
    isIsoTimestamp(v['updatedAt']) &&
    (v['notes'] === undefined || isString(v['notes'])) &&
    (v['cancelled'] === undefined || typeof v['cancelled'] === 'boolean') &&
    (history === undefined ||
      (Array.isArray(history) &&
        history.every(
          (e) => isObject(e) && (STATUSES as readonly unknown[]).includes(e['status']) && isString(e['at']),
        )))
  );
}

function isDispatcherFields(v: unknown): v is DispatcherFields {
  return (
    isObject(v) &&
    isString(v['type']) &&
    isString(v['client']) &&
    isString(v['busPlate']) &&
    isNumber(v['busSeats']) &&
    isIsoTimestamp(v['startTime']) &&
    isString(v['startPlace']) &&
    isIsoTimestamp(v['endTime']) &&
    isString(v['endPlace']) &&
    isNumber(v['passengers']) &&
    Array.isArray(v['itinerary']) &&
    v['itinerary'].every(isStop) &&
    isString(v['notes']) &&
    typeof v['cancelled'] === 'boolean'
  );
}

function isSession(v: unknown): v is Session {
  if (!isObject(v)) return false;
  const driver = v['driver'];
  return isString(v['identifier']) && isObject(driver) && isString(driver['id']) && isString(driver['name']);
}

const THEMES: readonly ThemePreference[] = ['dark', 'light', 'system'];

/** Parses and validates the persisted JSON. Returns null when anything is off. */
export function parsePersisted(raw: string | null): PersistedState | null {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isObject(data) || data['version'] !== 1) return null;

  const { session, assignments, acknowledged, theme, clockSkewMs, simStep, seedAnchor } = data;
  if (session !== null && !isSession(session)) return null;
  if (!Array.isArray(assignments) || !assignments.every(isAssignment)) return null;
  if (!isObject(acknowledged) || !Object.values(acknowledged).every(isDispatcherFields)) return null;
  if (!THEMES.includes(theme as ThemePreference)) return null;
  if (!isNumber(clockSkewMs) || !isNumber(simStep) || !isString(seedAnchor)) return null;

  return {
    version: 1,
    session: session as Session | null,
    assignments: assignments as Assignment[],
    acknowledged: acknowledged as Record<string, DispatcherFields>,
    theme: theme as ThemePreference,
    clockSkewMs,
    simStep,
    seedAnchor,
    dataVersion: isNumber(data['dataVersion']) ? data['dataVersion'] : 0,
    ...(data['seedKind'] === 'demo' || data['seedKind'] === 'brief' ? { seedKind: data['seedKind'] } : {}),
  };
}

/**
 * Saved state from an older demo-data version keeps the driver's session,
 * theme and clock but gets the current demo jobs (same anchor day).
 */
export function migrate(state: PersistedState, nowMs = Date.now()): PersistedState {
  if (state.dataVersion === DATA_VERSION) return state;
  // Saves from before the scripted demo day (v4) start over on it: same session and theme,
  // today's demo roster, clock at 06:40.
  if ((state.dataVersion ?? 0) < 4) {
    const fresh = createInitialState(nowMs);
    return { ...fresh, session: state.session, theme: state.theme };
  }
  const seed = buildSeed(state.seedAnchor, state.seedKind ?? 'brief');
  const old = new Map(state.assignments.map((a) => [a.id, a]));
  const seedIds = new Set(seed.assignments.map((a) => a.id));
  // New demo content, but the driver's own progress on known jobs is kept,
  // and jobs the dispatcher added later (not in the seed) survive.
  const assignments = [
    ...seed.assignments.map((a) => {
      const prev = old.get(a.id);
      return prev ? { ...a, status: prev.status, statusHistory: prev.statusHistory ?? [] } : a;
    }),
    ...state.assignments.filter((a) => !seedIds.has(a.id)),
  ];
  const acknowledged = { ...seed.acknowledged };
  for (const a of state.assignments)
    if (!seedIds.has(a.id) && state.acknowledged[a.id]) acknowledged[a.id] = state.acknowledged[a.id]!;
  return { ...state, assignments, acknowledged, simStep: 0, dataVersion: DATA_VERSION };
}

export function loadState(storage: KeyValueStorage | null = browserStorage()): PersistedState | null {
  if (!storage) return null;
  try {
    const parsed = parsePersisted(storage.getItem(STORAGE_KEY));
    return parsed ? migrate(parsed) : null;
  } catch {
    return null;
  }
}

/** Returns false if the write failed (quota, private mode). The app keeps working in memory. */
export function saveState(state: PersistedState, storage: KeyValueStorage | null = browserStorage()): boolean {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clearState(storage: KeyValueStorage | null = browserStorage()): void {
  try {
    storage?.removeItem(STORAGE_KEY);
  } catch {
    /* nothing to do */
  }
}
