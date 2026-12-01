import type { Assignment } from '../domain/types';
import type { PendingChange } from '../domain/changes';
import { COPY } from '../content/copy';
import { routeHref } from '../hooks/useRoute';
import { ChevronIcon } from './Icons';
import { startClock } from './view';

const t = COPY.changeCard;

/**
 * Something the dispatcher changed and the driver has not seen yet: one amber card that
 * says which trip and what changed, and opens that trip on tap. Several waiting changes
 * show the first one and how many more.
 */
export function ChangeCard({
  assignment: a,
  change,
  more,
}: {
  assignment: Assignment;
  change: PendingChange;
  more: number;
}) {
  const time = startClock(a);
  const title =
    change.kind === 'new' ? t.added(time) : change.kind === 'cancelled' ? t.cancelled(time) : t.changed(time);
  const what = change.kind === 'changed' ? change.changes.map((c) => c.label.toLowerCase()).join(', ') : null;
  return (
    <a className="change-card enter" href={routeHref({ name: 'detail', id: a.id })}>
      <span className="change-card__text">
        <strong>{title}</strong>
        <span>
          {what ? t.what(what) : a.start.place}
          {more > 0 && ` · ${t.more(more)}`}
        </span>
      </span>
      <span className="change-card__go">
        {t.review} <ChevronIcon />
      </span>
    </a>
  );
}
