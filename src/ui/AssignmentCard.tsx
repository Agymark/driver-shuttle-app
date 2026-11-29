import type { Assignment } from '../domain/types';
import type { PendingChange } from '../domain/changes';
import { STATUS_LABEL } from '../domain/status';
import { routeHref } from '../hooks/useRoute';
import { crossesMidnight, endClock, startClock } from './view';

interface Props {
  assignment: Assignment;
  pending?: PendingChange | undefined;
}

export function AssignmentCard({ assignment: a, pending }: Props) {
  const done = a.status === 'completed';
  return (
    <a
      className="card"
      href={routeHref({ name: 'detail', id: a.id })}
      data-cancelled={a.cancelled ? 'true' : 'false'}
      data-done={done ? 'true' : 'false'}
    >
      <div className="card__time">
        {startClock(a)}
        <small>
          to {endClock(a)}
          {crossesMidnight(a) && <span className="badge-plus">+1</span>}
        </small>
      </div>
      <div className="card__main">
        <div className="card__route">{a.start.place}</div>
        <div className="card__sub">to {a.end.place}</div>
        <div className="card__chips">
          {a.cancelled ? (
            <span className="chip" data-tone="alert">Cancelled</span>
          ) : (
            <span className="chip" data-tone={done ? 'ok' : a.status === 'not_started' ? undefined : 'signal'}>
              {STATUS_LABEL[a.status]}
            </span>
          )}
          {pending && !a.cancelled && (
            <span className="chip" data-tone="alert">{pending.kind === 'new' ? 'New' : 'Changed'}</span>
          )}
          <span className="plate">{a.bus.plate}</span>
        </div>
      </div>
    </a>
  );
}
