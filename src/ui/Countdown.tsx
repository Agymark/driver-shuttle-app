import type { Assignment } from '../domain/types';
import { BRAND } from '../brand';
import { COPY } from '../content/copy';
import { LATE_AFTER_MIN, leaveByMs, punctuality } from '../domain/punctuality';
import { clockTimeAt, formatMinutes } from '../domain/time';
import { useSecondTick } from '../hooks/useSecondTick';
import { useStore } from '../state/store';
import { PhoneIcon } from './Icons';

const t = COPY.countdown;
const WINDOW_MS = 60 * 60_000; // the ring shows the last hour before leaving

function clock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Live countdown for the next job: time until the driver must leave
 * (lead time + traffic), then "time to leave", then how far behind schedule.
 * While driving it counts down to the drop-off.
 */
export function Countdown({ assignment: a }: { assignment: Assignment }) {
  const { state, schedule } = useStore();
  const now = useSecondTick(state.clockSkewMs);
  const hhmm = (ms: number): string => clockTimeAt(new Date(ms).toISOString(), schedule.offset);
  const start = Date.parse(a.start.time);

  let phase: 'wait' | 'break' | 'go' | 'late' | 'drive' = 'wait';
  let big = '';
  let label = '';
  let sub = '';
  let ring = 0;

  if (a.status === 'not_started') {
    const leave = leaveByMs(a, BRAND.departureLeadMin, 0);
    const lateAt = start + LATE_AFTER_MIN * 60_000;
    // Most recent finished job: the time since then is the driver's break.
    const lastDone = Math.max(
      0,
      ...state.assignments.flatMap((j) =>
        (j.statusHistory ?? []).filter((e) => e.status === 'completed').map((e) => Date.parse(e.at)),
      ),
    );
    const onBreak = lastDone > 0 && lastDone <= now && now - lastDone < 12 * 60 * 60_000 && lastDone < leave;
    if (now < leave && onBreak) {
      phase = 'break';
      label = t.breakLabel;
      big = clock(leave - now);
      sub = t.breakSub(hhmm(start), a.start.place);
      ring = Math.min(1, (now - lastDone) / (leave - lastDone));
    } else if (now < leave) {
      phase = 'wait';
      label = t.leaveIn;
      big = clock(leave - now);
      sub = t.leaveAt(hhmm(leave));
      ring = 1 - Math.min(1, (leave - now) / WINDOW_MS);
    } else if (now < lateAt) {
      phase = 'go';
      label = t.leaveNow;
      big = now < start ? clock(start - now) : '';
      sub = now < start ? t.pickupIn(formatMinutes(Math.ceil((start - now) / 60_000))) : t.pickupAt(hhmm(start));
      ring = 1;
    } else {
      phase = 'late';
      label = t.late(formatMinutes(Math.floor((now - start) / 60_000)));
      big = '';
      sub = t.callHint;
      ring = 1;
    }
  } else if (a.status === 'completed') {
    return null;
  } else if (a.status === 'on_the_way' || a.status === 'arrived_at_pickup') {
    // Before departure the only deadline that matters is the pickup time.
    const waiting = a.status === 'arrived_at_pickup';
    if (now < start) {
      phase = waiting ? 'go' : 'wait';
      label = waiting ? t.departIn : t.pickupCountdown;
      big = clock(start - now);
      sub = t.pickupAt(hhmm(start));
      ring = 1 - Math.min(1, (start - now) / WINDOW_MS);
    } else {
      phase = 'late';
      label = t.late(formatMinutes(Math.floor((now - start) / 60_000)));
      sub = waiting ? t.boardHint : t.callHint;
      ring = 1;
    }
  } else {
    const p = punctuality(a, now);
    const eta = p.etaMs ?? Date.parse(a.end.time);
    phase = p.kind === 'late' ? 'late' : 'drive';
    label = t.arriveIn;
    big = clock(eta - now);
    sub = t.arriveAt(hhmm(eta));
    const total = eta - start;
    ring = total > 0 ? Math.min(1, Math.max(0, (now - start) / total)) : 0;
  }

  const R = 22;
  const C = 2 * Math.PI * R;

  return (
    <div className="count" data-phase={phase} role="timer" aria-live="off" aria-label={`${label} ${big} ${sub}`}>
      <svg className="count__ring" viewBox="0 0 56 56" aria-hidden="true">
        <circle className="count__track" cx="28" cy="28" r={R} />
        <circle className="count__fill" cx="28" cy="28" r={R} strokeDasharray={C} strokeDashoffset={C * (1 - ring)} />
      </svg>
      <div className="count__text">
        <span className="count__label">{label}</span>
        {big && <span className="count__big mono">{big}</span>}
        <span className="count__sub">{sub}</span>
      </div>
      {phase === 'late' && (
        <a className="count__call" href={`tel:${BRAND.dispatcherPhone.replace(/\s/g, '')}`} aria-label={t.callHint}>
          <PhoneIcon />
        </a>
      )}
    </div>
  );
}
