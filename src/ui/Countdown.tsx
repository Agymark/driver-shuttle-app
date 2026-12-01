import type { Assignment } from '../domain/types';
import { BRAND } from '../brand';
import { COPY } from '../content/copy';
import { LATE_AFTER_MIN, breakWindow, leaveByMs, punctuality } from '../domain/punctuality';
import { clockTimeAt, formatMinutes } from '../domain/time';
import { useSecondTick } from '../hooks/useSecondTick';
import { useStore } from '../state/store';
import { CoffeeIcon, PhoneIcon } from './Icons';

const t = COPY.countdown;
const MIN = 60_000;

/** "25 min", "2 h 5 min", "1 min" - never seconds, never a clock-like 24:58. */
const rel = (ms: number): string => formatMinutes(Math.max(1, Math.ceil(ms / MIN)));

/**
 * Answers the driver's one question in plain words: when do I go?
 * The target time is the big number; how long until it is the small line.
 *
 *   not started  -> Leave by 05:05 / in 25 min   (Break · leave by … after a job)
 *   leave time   -> Leave now / Pickup 05:20 · in 10 min
 *   on the way   -> Pickup at 05:20 / in 6 min
 *   at pickup    -> Depart at 05:20 / in 4 min
 *   driving      -> Arrive at 06:16 / in 18 min · 6 min late
 *   behind       -> 20 min late / call dispatch (with a call button)
 */
export function Countdown({ assignment: a }: { assignment: Assignment }) {
  const { state, schedule } = useStore();
  const now = useSecondTick(state.clockSkewMs);
  const hhmm = (ms: number): string => clockTimeAt(new Date(ms).toISOString(), schedule.offset);
  const start = Date.parse(a.start.time);
  const lateAt = start + LATE_AFTER_MIN * MIN;

  if (a.status === 'completed' || a.cancelled) return null;

  let phase: 'wait' | 'break' | 'go' | 'late' | 'drive' = 'wait';
  let label = '';
  let big = '';
  let sub = '';
  let breakGone = 0;

  if (now >= lateAt && a.status !== 'in_progress') {
    phase = 'late';
    big = t.late(formatMinutes(Math.floor((now - start) / MIN)));
    sub = a.status === 'arrived_at_pickup' ? t.boardHint : t.pickupWas(hhmm(start));
  } else if (a.status === 'not_started') {
    const leave = leaveByMs(a, BRAND.departureLeadMin, 0);
    // The time since the last finished job is the driver's break.
    const pause = breakWindow(state.assignments, a, now, BRAND.departureLeadMin);
    const onBreak = pause !== null;
    if (pause) breakGone = (now - pause.from) / (pause.until - pause.from);
    if (now < leave) {
      phase = onBreak ? 'break' : 'wait';
      label = onBreak ? t.breakLeaveBy : t.leaveBy;
      big = hhmm(leave);
      sub = t.in(rel(leave - now));
    } else {
      phase = 'go';
      big = t.leaveNow;
      sub = now < start ? t.pickupIn(hhmm(start), rel(start - now)) : t.pickupIn(hhmm(start), '1 min');
    }
  } else if (a.status === 'on_the_way' || a.status === 'arrived_at_pickup') {
    phase = a.status === 'arrived_at_pickup' ? 'go' : 'wait';
    label = a.status === 'arrived_at_pickup' ? t.departAt : t.pickupAt;
    big = hhmm(start);
    sub = now < start ? t.in(rel(start - now)) : t.in('1 min');
  } else {
    const p = punctuality(a, now);
    const eta = p.etaMs ?? Date.parse(a.end.time);
    phase = p.kind === 'late' ? 'late' : 'drive';
    label = t.arriveAt;
    big = hhmm(eta);
    sub = t.in(rel(eta - now)) + (p.kind === 'late' ? t.lateSuffix(p.minutes) : '');
  }

  // Long sentences (go / late) sit under the headline; short "in 25 min" is a pill on the right.
  const long = phase === 'go' || phase === 'late';

  return (
    <div className="count" data-phase={phase} role="timer" aria-live="off" aria-label={`${label} ${big}, ${sub}`}>
      <div className="count__text">
        {label && (
          <span className="count__label">
            {phase === 'break' && <CoffeeIcon className="count__cup" />}
            {label}
          </span>
        )}
        <span className="count__big">{big}</span>
        {long && <span className="count__sub">{sub}</span>}
      </div>
      {!long && <span className="count__pill">{sub}</span>}
      {phase === 'break' && (
        // The break slowly fills up towards the leave-by time.
        <span className="count__fill" aria-hidden="true">
          <i style={{ width: `${Math.min(100, Math.max(0, breakGone * 100))}%` }} />
        </span>
      )}
      {phase === 'late' && a.status !== 'in_progress' && (
        <a className="count__call" href={`tel:${BRAND.dispatcherPhone.replace(/\s/g, '')}`} aria-label={t.callHint}>
          <PhoneIcon />
        </a>
      )}
    </div>
  );
}
