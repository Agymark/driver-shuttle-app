import { useCallback, useState } from 'react';
import { BRIEF_SAMPLE_DAY } from '../data/seed';
import { makeLateNightJob, simulateCancel, simulateChange } from '../data/simulate';
import { addDaysToKey, dateKeyAt, formatOffset } from '../domain/time';
import type { ThemePreference } from '../domain/types';
import { COPY } from '../content/copy';
import { navigate } from '../hooks/useRoute';
import { useStore } from '../state/store';
import { Button, IconButton } from './Button';
import { MenuIcon } from './Icons';
import { Sheet } from './Sheet';
import { useToast } from './Toast';

const THEMES: ReadonlyArray<ThemePreference> = ['dark', 'light', 'system'];

export function MenuButton() {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <IconButton label={COPY.menu.title} onClick={() => setOpen(true)}>
        <MenuIcon />
      </IconButton>
      {open && <MenuSheet onClose={close} />}
    </>
  );
}

function MenuSheet({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useStore();

  return (
    <Sheet title={COPY.menu.title} onClose={onClose}>
      <div className="stack">
        <span className="eyebrow">{COPY.menu.theme}</span>
        <div className="seg" role="group" aria-label={COPY.menu.theme}>
          {THEMES.map((t) => (
            <button key={t} type="button" aria-pressed={state.theme === t} onClick={() => dispatch({ type: 'SET_THEME', theme: t })}>
              {COPY.menu.themes[t]}
            </button>
          ))}
        </div>
      </div>

      <div className="grid-2">
        <Button
          onClick={() => {
            onClose();
            navigate({ name: 'styleguide' });
          }}
        >
          {COPY.menu.styleguide}
        </Button>
        <Button
          onClick={() => {
            dispatch({ type: 'LOGOUT' });
            onClose();
            navigate({ name: 'login' });
          }}
        >
          {COPY.menu.signOut}
        </Button>
      </div>

      <DemoControls onDone={onClose} />
    </Sheet>
  );
}

/** Stand-in for the dispatcher backend. Remove this block in production. */
function DemoControls({ onDone }: { onDone: () => void }) {
  const { state, dispatch, now, schedule } = useStore();
  const toast = useToast();
  const target = schedule.nextUp ?? state.assignments.find((a) => !a.cancelled) ?? null;
  const offsetStr = formatOffset(schedule.offset);

  const act = (message: string, fn: () => void): void => {
    fn();
    toast.show({ message, durationMs: 3500 });
    onDone();
  };

  const clockAt = (day: string, hhmm: string): number => Date.parse(`${day}T${hhmm}:00${offsetStr}`) - Date.now();
  const setClock = (day: string, hhmm: string): void =>
    act(`Demo clock · ${day} ${hhmm}`, () => dispatch({ type: 'SET_CLOCK_SKEW', clockSkewMs: clockAt(day, hhmm) }));

  return (
    <section className="demo" aria-label={COPY.menu.demoTitle}>
      <h3 className="eyebrow mono">{COPY.menu.demoTitle}</h3>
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
            target && act('Dispatcher cancelled a job', () => dispatch({ type: 'DISPATCHER_UPDATE', incoming: simulateCancel(target, now) }))
          }
        >
          Cancel next job
        </Button>
        <Button
          onClick={() =>
            act('New late-night job added', () => {
              const serial = state.assignments.filter((a) => a.id.startsWith('asg-night-')).length + 1;
              dispatch({ type: 'DISPATCHER_UPDATE', incoming: makeLateNightJob(schedule.todayKey, schedule.offset, now, serial) });
            })
          }
        >
          Add job past midnight
        </Button>
        <Button onClick={() => act('All assignments removed', () => dispatch({ type: 'CLEAR_ASSIGNMENTS' }))}>Empty state</Button>
        <Button
          onClick={() =>
            act('Brief sample loaded · 2 Dec 04:50', () =>
              dispatch({ type: 'RESET_DEMO', seedAnchor: BRIEF_SAMPLE_DAY, clockSkewMs: clockAt(BRIEF_SAMPLE_DAY, '04:50') }),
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
      <span className="eyebrow">{COPY.menu.demoClock}</span>
      <div className="grid-2">
        <Button onClick={() => setClock(state.seedAnchor, '04:30')}>04:30</Button>
        <Button onClick={() => setClock(state.seedAnchor, '12:00')}>12:00</Button>
        <Button onClick={() => setClock(state.seedAnchor, '23:50')}>23:50</Button>
        <Button onClick={() => setClock(addDaysToKey(state.seedAnchor, 1), '00:10')}>00:10 +1 day</Button>
      </div>
      <Button variant="ghost" block onClick={() => act('Real time', () => dispatch({ type: 'SET_CLOCK_SKEW', clockSkewMs: 0 }))}>
        {COPY.menu.realTime}
      </Button>
      <p className="demo__foot">
        Operator time {offsetStr} · clock {state.clockSkewMs === 0 ? 'real' : 'simulated'}
      </p>
    </section>
  );
}
