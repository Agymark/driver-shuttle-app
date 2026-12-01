import { useState } from 'react';
import { BRIEF_SAMPLE_DAY } from '../data/seed';
import { makeLateNightJob, simulateCancel, simulateChange } from '../data/simulate';
import { addDaysToKey, dateKeyAt, formatOffset } from '../domain/time';
import type { ThemePreference } from '../domain/types';
import { COPY } from '../content/copy';
import { useStore } from '../state/store';
import { Button } from './Button';
import { useToast } from './Toast';

const THEMES: ReadonlyArray<ThemePreference> = ['light', 'dark', 'system'];

export function ThemePicker() {
  const { state, dispatch } = useStore();
  return (
    <div className="seg" role="group" aria-label={COPY.profile.theme}>
      {THEMES.map((t) => (
        <button
          key={t}
          type="button"
          aria-pressed={state.theme === t}
          onClick={() => dispatch({ type: 'SET_THEME', theme: t })}
        >
          {COPY.profile.themes[t]}
        </button>
      ))}
    </div>
  );
}

const TEXT_KEY = 'waybill-driver-app/text-size';
type TextSize = 'normal' | 'large';

/** Applies the saved text size before first paint (called from main.tsx). */
export function applySavedTextSize(): void {
  try {
    if (localStorage.getItem(TEXT_KEY) === 'large') document.documentElement.dataset.text = 'large';
  } catch {
    /* storage blocked: stay at normal size */
  }
}

/** Larger text for drivers who read the phone from the cradle at arm's length. */
export function TextSizePicker() {
  const [size, setSize] = useState<TextSize>(() =>
    document.documentElement.dataset.text === 'large' ? 'large' : 'normal',
  );
  const pick = (next: TextSize): void => {
    setSize(next);
    if (next === 'large') document.documentElement.dataset.text = 'large';
    else delete document.documentElement.dataset.text;
    try {
      localStorage.setItem(TEXT_KEY, next);
    } catch {
      /* not saved, still applied for this session */
    }
  };
  return (
    <div className="seg" role="group" aria-label={COPY.profile.textSize}>
      {(['normal', 'large'] as const).map((s) => (
        <button key={s} type="button" aria-pressed={size === s} onClick={() => pick(s)}>
          {COPY.profile.textSizes[s]}
        </button>
      ))}
    </div>
  );
}

/** Stand-in for the dispatcher backend. Remove this block in production. */
export function DemoControls() {
  const { state, dispatch, now, schedule } = useStore();
  const toast = useToast();
  // The dispatcher can only touch trips that have not started.
  const target =
    schedule.groups.flatMap((g) => g.assignments).find((a) => a.status === 'not_started' && !a.cancelled) ?? null;
  const offsetStr = formatOffset(schedule.offset);

  const act = (message: string, fn: () => void): void => {
    fn();
    toast.show({ message, durationMs: 3500 });
  };

  const clockAt = (day: string, hhmm: string): number => Date.parse(`${day}T${hhmm}:00${offsetStr}`) - Date.now();
  const setClock = (day: string, hhmm: string): void =>
    act(`Demo clock · ${day} ${hhmm}`, () => dispatch({ type: 'SET_CLOCK_SKEW', clockSkewMs: clockAt(day, hhmm) }));

  return (
    <section className="demo" aria-label={COPY.profile.demoTitle}>
      <h3 className="eyebrow mono">{COPY.profile.demoTitle}</h3>
      <div className="grid-2">
        <Button
          disabled={!target}
          onClick={() =>
            target &&
            act('Dispatcher sent a change', () => {
              dispatch({ type: 'DISPATCHER_UPDATE', incoming: simulateChange(target, state.simStep, now).assignment });
              dispatch({ type: 'BUMP_SIM' });
            })
          }
        >
          Change next job
        </Button>
        <Button
          disabled={!target}
          onClick={() =>
            target &&
            act('Dispatcher cancelled a job', () =>
              dispatch({ type: 'DISPATCHER_UPDATE', incoming: simulateCancel(target, now) }),
            )
          }
        >
          Cancel next job
        </Button>
        <Button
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
        </Button>
        <Button onClick={() => act('All assignments removed', () => dispatch({ type: 'CLEAR_ASSIGNMENTS' }))}>
          Empty state
        </Button>
        <Button
          onClick={() =>
            act('Brief sample loaded · 2 Dec 04:50', () =>
              dispatch({
                type: 'RESET_DEMO',
                seedAnchor: BRIEF_SAMPLE_DAY,
                clockSkewMs: clockAt(BRIEF_SAMPLE_DAY, '04:50'),
              }),
            )
          }
        >
          Load brief sample
        </Button>
        <Button
          onClick={() =>
            act('Demo data reset', () =>
              dispatch({ type: 'RESET_DEMO', seedAnchor: dateKeyAt(Date.now(), schedule.offset), clockSkewMs: 0 }),
            )
          }
        >
          Reset demo
        </Button>
      </div>
      <span className="eyebrow">{COPY.profile.demoClock}</span>
      <div className="grid-2">
        <Button onClick={() => setClock(state.seedAnchor, '04:30')}>04:30</Button>
        <Button onClick={() => setClock(state.seedAnchor, '12:00')}>12:00</Button>
        <Button onClick={() => setClock(state.seedAnchor, '23:50')}>23:50</Button>
        <Button onClick={() => setClock(addDaysToKey(state.seedAnchor, 1), '00:10')}>00:10 +1 day</Button>
      </div>
      <Button
        variant="ghost"
        block
        onClick={() => act('Real time', () => dispatch({ type: 'SET_CLOCK_SKEW', clockSkewMs: 0 }))}
      >
        {COPY.profile.realTime}
      </Button>
      <p className="demo__foot">
        Operator time {offsetStr} · clock {state.clockSkewMs === 0 ? 'real' : 'simulated'}
      </p>
    </section>
  );
}
