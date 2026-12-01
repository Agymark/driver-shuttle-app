import { useState } from 'react';
import { BRIEF_SAMPLE_DAY, DEMO_START, demoClockSkew } from '../data/seed';
import { activeTrip, startOpensAt } from '../domain/punctuality';
import { startClock } from './view';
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
  const running = activeTrip(state.assignments);
  // Jump ahead to the next moment worth seeing: drop-off of the running trip, the pickup
  // after "Drive to pickup", or the start window of the next trip.
  const jump: { label: string; to: number } | null = running
    ? running.status === 'in_progress'
      ? { label: 'Jump to drop-off time', to: Date.parse(running.end.time) }
      : { label: 'Jump to pickup time', to: Date.parse(running.start.time) }
    : schedule.nextUp && schedule.nextUp.status === 'not_started'
      ? { label: 'Jump to start window', to: Math.max(now, startOpensAt(schedule.nextUp)) }
      : null;

  const act = (message: string, fn: () => void): void => {
    fn();
    toast.show({ message, durationMs: message.length > 40 ? 6000 : 3500 });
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
            act(
              running
                ? `Your ${startClock(running)} trip is running, so it is locked. Dispatch changed the ${startClock(target)} trip instead.`
                : `Dispatch changed your ${startClock(target)} trip`,
              () => {
                dispatch({
                  type: 'DISPATCHER_UPDATE',
                  incoming: simulateChange(target, state.simStep, now).assignment,
                });
                dispatch({ type: 'BUMP_SIM' });
              },
            )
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
            act(`Demo day reset · ${DEMO_START}`, () => {
              const day = dateKeyAt(Date.now(), schedule.offset);
              dispatch({
                type: 'RESET_DEMO',
                seedAnchor: day,
                clockSkewMs: demoClockSkew(day, Date.now()),
                kind: 'demo',
              });
            })
          }
        >
          Reset demo day
        </Button>
      </div>
      {jump && (
        <Button
          variant="primary"
          onClick={() =>
            act(jump.label, () => dispatch({ type: 'SET_CLOCK_SKEW', clockSkewMs: jump.to + 60_000 - Date.now() }))
          }
        >
          {jump.label}
        </Button>
      )}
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
