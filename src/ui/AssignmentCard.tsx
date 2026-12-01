import type { Assignment } from '../domain/types';
import type { PendingChange } from '../domain/changes';
import { STATUS_SHORT } from '../domain/status';
import { COPY } from '../content/copy';
import { routeHref } from '../hooks/useRoute';
import { PlusDay } from './Chip';
import { crossesMidnight, endClock, formatId, relativeStart, startClock } from './view';

interface Props {
  assignment: Assignment;
  pending?: PendingChange | undefined;
  now: number;
  /** Small accent label for the trip the driver is on or heading to ("Current trip"). */
  flag?: string;
}

function cardState(a: Assignment, pending: PendingChange | undefined, now: number) {
  const flagged = !!pending && !a.cancelled;
  const state = a.cancelled
    ? 'cancelled'
    : flagged
      ? 'changed'
      : a.status === 'completed'
        ? 'done'
        : a.status === 'not_started'
          ? 'open'
          : 'live';
  const status = a.cancelled
    ? COPY.detail.cancelled
    : flagged
      ? pending.kind === 'new'
        ? COPY.change.badgeNew
        : COPY.change.badgeChanged
      : a.status === 'not_started'
        ? relativeStart(a, now)
        : STATUS_SHORT[a.status];
  return { state, status };
}

/** A trip card: pickup time on top, the pickup place big, the destination under it. */
export function AssignmentCard({ assignment: a, pending, now, flag }: Props) {
  const { state, status } = cardState(a, pending, now);
  return (
    <a
      className="tcard"
      href={routeHref({ name: 'detail', id: a.id })}
      data-state={state}
      data-current={flag ? true : undefined}
      aria-label={`${formatId(a.id)}, ${startClock(a)} from ${a.start.place} to ${a.end.place}, ${status}`}
    >
      <span className="tcard__top">
        <span className="tcard__when">
          {flag && <b className="tcard__flag">{flag}</b>}
          {COPY.today.picksUp(startClock(a))}
        </span>
        <span className="tcard__tag" data-state={state}>
          {status}
        </span>
      </span>
      <span className="tcard__place">{a.start.place}</span>
      <span className="tcard__to">
        <span className="tcard__word">{COPY.today.to}</span> {a.end.place}
      </span>
      <span className="tcard__meta">
        {startClock(a)}–{endClock(a)}
        {crossesMidnight(a) && <PlusDay />} · {a.bus.plate} · {COPY.list.passengers(a.passengers)}
      </span>
    </a>
  );
}

/** Compact list row, "A to B" on the left and the time on the right. */
export function TripRow({ assignment: a, pending, now }: Omit<Props, 'flag'>) {
  const { state, status } = cardState(a, pending, now);
  return (
    <a
      className="trow"
      href={routeHref({ name: 'detail', id: a.id })}
      data-state={state}
      aria-label={`${a.start.place} to ${a.end.place}, ${startClock(a)}, ${status}`}
    >
      <span className="trow__route">
        <b>{a.start.place}</b> <span className="trow__word">{COPY.today.to}</span> <b>{a.end.place}</b>
      </span>
      <span className="trow__when">
        <strong>{startClock(a)}</strong>
        <span data-state={state}>{status}</span>
      </span>
    </a>
  );
}
