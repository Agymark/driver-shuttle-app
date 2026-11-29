import { useState } from 'react';
import { BRIEF_SAMPLE_DAY } from '../data/seed';
import { makeLateNightJob, simulateCancel, simulateChange } from '../data/simulate';
import { formatOffset } from '../domain/time';
import type { ThemePreference } from '../domain/types';
import { dateKeyAt } from '../domain/time';
import { navigate } from '../hooks/useRoute';
import { useStore } from '../state/store';
import { CloseIcon, MenuIcon } from './Icons';
import { useToast } from './Toast';

const THEMES: ReadonlyArray<{ value: ThemePreference; label: string }> = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
  { value: 'system', label: 'System' },
];

export function MenuButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="icon-btn" aria-label="Menu" onClick={() => setOpen(true)}>
        <MenuIcon />
      </button>
      {open && <MenuSheet onClose={() => setOpen(false)} />}
    </>
  );
}

function MenuSheet({ onClose }: { onClose: () => void }) {
  const { state, dispatch, now, schedule } = useStore();
  const toast = useToast();
  const target = schedule.nextUp ?? state.assignments.find((a) => !a.cancelled) ?? null;
  const offsetStr = formatOffset(schedule.offset);

  const act = (message: string, fn: () => void): void => {
    fn();
    toast.show({ message, durationMs: 3500 });
    onClose();
  };

  const setClock = (day: string, hhmm: string): void => {
    const ms = Date.parse(`${day}T${hhmm}:00${offsetStr}`) - Date.now();
    dispatch({ type: 'SET_CLOCK_SKEW', clockSkewMs: ms });
    toast.show({ message: `Demo clock: ${day} ${hhmm}`, durationMs: 3000 });
    onClose();
  };

  const nextDay = new Date(Date.parse(`${state.seedAnchor}T00:00:00Z`) + 86_400_000)
    .toISOString()
    .slice(0, 10);

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label="Menu" onClick={(e) => e.stopPropagation()}>
        <div className="sheet__head">
          <h2 className="section-title">Menu</h2>
          <button type="button" className="icon-btn" aria-label="Close menu" onClick={onClose}>
            <CloseIcon />
          </button>
        </div>

        <div>
          <p className="field__label">Theme</p>
          <div className="seg" role="group" aria-label="Theme">
            {THEMES.map((t) => (
              <button
                key={t.value}
                type="button"
                aria-pressed={state.theme === t.value}
                onClick={() => dispatch({ type: 'SET_THEME', theme: t.value })}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <section className="demo" aria-label="Demo controls">
          <h3 className="demo__title">Demo - dispatcher simulator</h3>
          <div className="demo__grid">
            <button
              type="button"
              className="btn"
              disabled={!target}
              onClick={() =>
                target &&
                act('Dispatcher sent a change', () => {
                  const sim = simulateChange(target, state.simStep, now);
                  dispatch({ type: 'DISPATCHER_UPDATE', incoming: sim.assignment });
                  dispatch({ type: 'BUMP_SIM' });
                })
              }
            >
              Change next job
            </button>
            <button
              type="button"
              className="btn"
              disabled={!target}
              onClick={() =>
                target &&
                act('Dispatcher cancelled a job', () =>
                  dispatch({ type: 'DISPATCHER_UPDATE', incoming: simulateCancel(target, now) }),
                )
              }
            >
              Cancel next job
            </button>
            <button
              type="button"
              className="btn"
              onClick={() =>
                act('New late-night job added', () => {
                  const serial = state.assignments.filter((a) => a.id.startsWith('asg-night-')).length + 1;
                  dispatch({
                    type: 'DISPATCHER_UPDATE',
                    incoming: makeLateNightJob(schedule.todayKey, schedule.offset, now, serial),
                  });
                })
              }
            >
              Add job past midnight
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => act('All assignments removed', () => dispatch({ type: 'CLEAR_ASSIGNMENTS' }))}
            >
              Clear all (empty state)
            </button>
            <button
              type="button"
              className="btn"
              onClick={() =>
                act('Brief sample loaded (2 Dec, 04:50)', () =>
                  dispatch({
                    type: 'RESET_DEMO',
                    seedAnchor: BRIEF_SAMPLE_DAY,
                    clockSkewMs: Date.parse(`${BRIEF_SAMPLE_DAY}T04:50:00${offsetStr}`) - Date.now(),
                  }),
                )
              }
            >
              Load brief sample
            </button>
            <button
              type="button"
              className="btn"
              onClick={() =>
                act('Demo data reset', () =>
                  dispatch({
                    type: 'RESET_DEMO',
                    seedAnchor: dateKeyAt(Date.now(), schedule.offset),
                    clockSkewMs: 0,
                  }),
                )
              }
            >
              Reset demo data
            </button>
          </div>
          <p className="field__label">Demo clock</p>
          <div className="demo__grid">
            <button type="button" className="btn" onClick={() => setClock(state.seedAnchor, '04:30')}>04:30</button>
            <button type="button" className="btn" onClick={() => setClock(state.seedAnchor, '12:00')}>12:00</button>
            <button type="button" className="btn" onClick={() => setClock(state.seedAnchor, '23:50')}>23:50</button>
            <button type="button" className="btn" onClick={() => setClock(nextDay, '00:10')}>00:10 next day</button>
          </div>
          <button
            type="button"
            className="btn btn--ghost btn--block"
            onClick={() => {
              dispatch({ type: 'SET_CLOCK_SKEW', clockSkewMs: 0 });
              onClose();
            }}
          >
            Use real time
          </button>
          <p className="demo__clock">
            Operator time {offsetStr} · clock {state.clockSkewMs === 0 ? 'real' : 'simulated'}
          </p>
        </section>

        <button
          type="button"
          className="btn btn--block"
          onClick={() => {
            dispatch({ type: 'LOGOUT' });
            onClose();
            navigate({ name: 'login' });
          }}
        >
          Sign out
        </button>
      </div>
    </div>
  );
}
