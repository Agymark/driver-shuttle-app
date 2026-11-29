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
}

/** One row per job: time, where from and to, and a single short status. */
export function AssignmentCard({ assignment: a, pending, now }: Props) {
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

  return (
    <a
      className="card"
      href={routeHref({ name: 'detail', id: a.id })}
      data-state={state}
      aria-label={`${formatId(a.id)}, ${startClock(a)} from ${a.start.place}, ${status}`}
    >
      <span className="card__times">
        <span className="card__time">{startClock(a)}</span>
        <span className="card__end">
          {endClock(a)}
          {crossesMidnight(a) && <PlusDay />}
        </span>
      </span>
      <span className="card__text">
        <span className="card__from">{a.start.place}</span>
        <span className="card__to">{a.end.place}</span>
        <span className="card__bus">
          {a.bus.plate} · {COPY.list.passengers(a.passengers)}
        </span>
      </span>
      <span className="card__status" data-state={state}>
        {status}
      </span>
    </a>
  );
}
