import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BRIEF_SAMPLE_DAY } from '../data/seed';
import { makeLateNightJob, simulateChange } from '../data/simulate';
import { COPY } from '../content/copy';
import { navigate } from '../hooks/useRoute';
import { useStore } from '../state/store';

/** Event name used by the Profile button to start the scripted demo. */
export const AUTOPLAY_EVENT = 'waybill:autoplay';

const ID = 'asg-1042';
const NEXT = 'asg-1043'; // six stops, used to show a longer route after the break
const at = (hhmm: string): number => Date.parse(`${BRIEF_SAMPLE_DAY}T${hhmm}:00+01:00`);

/**
 * Scripted walkthrough for the screen recording: loads the brief sample and
 * plays start -> arrive -> dispatcher change -> acknowledge -> drive ->
 * complete -> late-night job, with the demo clock moving forward.
 * Lives at app level so it survives screen changes. Stop at any time.
 */
export function DemoAutoplay() {
  const { state, dispatch } = useStore();
  const stateRef = useRef(state);
  useLayoutEffect(() => {
    stateRef.current = state;
  }, [state]);
  const timers = useRef<number[]>([]);
  const [running, setRunning] = useState(false);

  const stop = useCallback(() => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
    setRunning(false);
  }, []);

  const start = useCallback(() => {
    stop();
    setRunning(true);
    const skewTo = (hhmm: string): void => dispatch({ type: 'SET_CLOCK_SKEW', clockSkewMs: at(hhmm) - Date.now() });
    const advanceAt = (hhmm: string, id = ID): void => {
      skewTo(hhmm);
      const current = stateRef.current.assignments.find((a) => a.id === id);
      if (current) dispatch({ type: 'ADVANCE', id, at: new Date(at(hhmm)).toISOString(), from: current.status });
    };
    const target = () => stateRef.current.assignments.find((a) => a.id === ID);

    const steps: Array<[number, () => void]> = [
      [
        0,
        () => {
          dispatch({ type: 'RESET_DEMO', seedAnchor: BRIEF_SAMPLE_DAY, clockSkewMs: at('04:50') - Date.now() });
          navigate({ name: 'list' });
        },
      ],
      [3500, () => skewTo('05:02')],
      [
        3500,
        () => {
          const a = target();
          if (a) dispatch({ type: 'DISPATCHER_UPDATE', incoming: simulateChange(a, 1, at('05:03')).assignment });
        },
      ],
      [
        5000,
        () => {
          const a = target();
          if (a) dispatch({ type: 'ACKNOWLEDGE', id: ID, updatedAt: a.updatedAt });
        },
      ],
      [2500, () => skewTo('05:04')],
      [
        3000,
        () => {
          advanceAt('05:05');
          navigate({ name: 'detail', id: ID });
        },
      ],
      [4000, () => advanceAt('05:18')],
      [2500, () => advanceAt('05:24')],
      [3500, () => skewTo('05:38')],
      [3500, () => skewTo('05:58')],
      [3500, () => advanceAt('06:10')],
      // Break: the trip screen shows the next job and a countdown.
      [4500, () => skewTo('13:28')],
      [3500, () => navigate({ name: 'list' })],
      [4500, () => skewTo('13:41')],
      [
        3500,
        () => {
          advanceAt('13:42', NEXT);
          navigate({ name: 'detail', id: NEXT });
        },
      ],
      [3500, () => advanceAt('14:03', NEXT)],
      [3000, () => advanceAt('14:07', NEXT)],
      [3500, () => skewTo('14:24')],
      [3500, () => skewTo('14:41')],
      [
        3500,
        () => {
          navigate({ name: 'list' });
          dispatch({ type: 'DISPATCHER_UPDATE', incoming: makeLateNightJob(BRIEF_SAMPLE_DAY, 60, at('14:42'), 99) });
        },
      ],
      [4000, () => setRunning(false)],
    ];

    let t = 0;
    for (const [delay, run] of steps) {
      t += delay;
      timers.current.push(window.setTimeout(run, t));
    }
  }, [dispatch, stop]);

  useEffect(() => {
    window.addEventListener(AUTOPLAY_EVENT, start);
    return () => {
      window.removeEventListener(AUTOPLAY_EVENT, start);
      stop();
    };
  }, [start, stop]);

  if (!running) return null;
  return (
    <div className="autoplay" role="status" aria-label={COPY.profile.autoplayRunning}>
      <span className="autoplay__dot" aria-hidden="true" />
      <button type="button" onClick={stop}>
        {COPY.profile.autoplayStop}
      </button>
    </div>
  );
}
