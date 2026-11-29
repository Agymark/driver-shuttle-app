import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  type Dispatch,
  type ReactNode,
} from 'react';
import type { PersistedState } from '../domain/types';
import { getPendingChange, type PendingChange } from '../domain/changes';
import { buildSchedule, type Schedule } from '../domain/schedule';
import { useNow } from '../hooks/useNow';
import { BRAND } from '../brand';
import { createInitialState, reducer, type Action } from './reducer';
import { loadState, saveState } from './storage';

interface StoreValue {
  state: PersistedState;
  dispatch: Dispatch<Action>;
  /** Demo-clock aware "now" in epoch ms. */
  now: number;
  schedule: Schedule;
  /** Assignments with an unacknowledged dispatcher change, by id. */
  pending: ReadonlyMap<string, PendingChange>;
}

const StoreContext = createContext<StoreValue | null>(null);

const LIGHT_QUERY = '(prefers-color-scheme: light)';

/**
 * Single source of truth for the theme: "system" is resolved here to dark or
 * light, so the CSS only ever needs [data-theme='dark' | 'light'].
 */
function applyTheme(theme: PersistedState['theme']): void {
  const resolved = theme === 'system' ? (window.matchMedia(LIGHT_QUERY).matches ? 'light' : 'dark') : theme;
  document.documentElement.dataset['theme'] = resolved;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BRAND.themeColor[resolved]);
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(
    reducer,
    undefined,
    () => loadState() ?? createInitialState(Date.now()),
  );
  const now = useNow(state.clockSkewMs);

  // Every state change is written straight away so a closed tab or a killed
  // browser never loses a status tap or an acknowledgement.
  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    applyTheme(state.theme);
    if (state.theme !== 'system') return undefined;
    const media = window.matchMedia(LIGHT_QUERY);
    const onChange = (): void => applyTheme('system');
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [state.theme]);

  const schedule = useMemo(() => buildSchedule(state.assignments, now), [state.assignments, now]);

  const pending = useMemo(() => {
    const map = new Map<string, PendingChange>();
    for (const assignment of state.assignments) {
      const change = getPendingChange(assignment, state.acknowledged[assignment.id]);
      if (change) map.set(assignment.id, change);
    }
    return map;
  }, [state.assignments, state.acknowledged]);

  const value = useMemo<StoreValue>(
    () => ({ state, dispatch, now, schedule, pending }),
    [state, now, schedule, pending],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const value = useContext(StoreContext);
  if (!value) throw new Error('useStore must be used inside <StoreProvider>');
  return value;
}
