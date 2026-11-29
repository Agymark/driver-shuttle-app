import type { Assignment } from '../domain/types';
import type { PendingChange } from '../domain/changes';
import { STATUS_SHORT } from '../domain/status';
import { COPY } from '../content/copy';
import { routeHref } from '../hooks/useRoute';
import { Chip, Plate, PlusDay } from './Chip';
import { crossesMidnight, endClock, formatId, relativeStart, startClock } from './view';

interface Props {
  assignment: Assignment;
  pending?: PendingChange | undefined;
  now?: number;
}

/** List row: time badge, pickup -> drop-off with a mini route line, glanceable status pill. */
export function AssignmentCard({ assignment: a, pending, now }: Props) {
  const state = a.cancelled ? 'cancelled' : a.status === 'completed' ? 'done' : a.status === 'not_started' ? 'open' : 'live';
  const flagged = !!pending && !a.cancelled;
  const pill = a.cancelled
    ? COPY.detail.cancelled
    : a.status !== 'not_started'
      ? STATUS_SHORT[a.status]
      : now !== undefined
        ? relativeStart(a, now)
        : STATUS_SHORT[a.status];

  return (
    <a
      className="card"
      href={routeHref({ name: 'detail', id: a.id })}
      data-state={state}
      data-flag={flagged}
      aria-label={`${formatId(a.id)}, ${startClock(a)} from ${a.start.place}, ${pill}`}
    >
      <span className="card__badge">
        <span className="card__time">{startClock(a)}</span>
        <span className="card__end">
          {endClock(a)}
          {crossesMidnight(a) && <PlusDay />}
        </span>
      </span>
      <span className="card__route">
        <span className="card__stop">{a.start.place}</span>
        <span className="card__stop card__stop--to">{a.end.place}</span>
      </span>
      <span className="card__side">
        <span className="card__pill" data-state={state}>{pill}</span>
      </span>
      <span className="card__meta">
        <Plate>{a.bus.plate}</Plate>
        <span className="dim">{a.passengers} pax</span>
        {flagged && <Chip tone="alert">{pending.kind === 'new' ? COPY.change.badgeNew : COPY.change.badgeChanged}</Chip>}
      </span>
    </a>
  );
}
