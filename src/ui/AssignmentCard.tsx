import type { Assignment } from '../domain/types';
import type { PendingChange } from '../domain/changes';
import { COPY } from '../content/copy';
import { routeHref } from '../hooks/useRoute';
import { Chip, Plate, PlusDay, StatusChip } from './Chip';
import { crossesMidnight, endClock, formatId, startClock } from './view';

export function AssignmentCard({ assignment: a, pending }: { assignment: Assignment; pending?: PendingChange | undefined }) {
  const state = a.cancelled ? 'cancelled' : a.status === 'completed' ? 'done' : 'open';
  const flagged = !!pending && !a.cancelled;
  return (
    <a
      className="card"
      href={routeHref({ name: 'detail', id: a.id })}
      data-state={state}
      data-flag={flagged}
      aria-label={`${formatId(a.id)}, ${startClock(a)} from ${a.start.place}`}
    >
      <div className="card__time">
        {startClock(a)}
        <span className="card__end">
          → {endClock(a)}
          {crossesMidnight(a) && <PlusDay />}
        </span>
      </div>
      <div className="card__main">
        <div className="card__from">{a.start.place}</div>
        <div className="card__to">to {a.end.place}</div>
        <div className="card__meta row">
          <StatusChip status={a.status} cancelled={a.cancelled} />
          {flagged && <Chip tone="alert">{pending.kind === 'new' ? COPY.change.badgeNew : COPY.change.badgeChanged}</Chip>}
          <Plate>{a.bus.plate}</Plate>
        </div>
      </div>
    </a>
  );
}
