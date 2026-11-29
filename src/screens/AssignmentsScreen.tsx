import type { Assignment } from '../domain/types';
import type { PendingChange } from '../domain/changes';
import { ACTION_LABEL, STATUS_LABEL } from '../domain/status';
import { dayLabel, wallParts } from '../domain/time';
import { COPY } from '../content/copy';
import { photoFor } from '../content/photos';
import { useAssignmentActions } from '../hooks/useAssignmentActions';
import { useOnline } from '../hooks/useOnline';
import { navigate, useRoute } from '../hooks/useRoute';
import { useStore } from '../state/store';
import { AssignmentCard } from '../ui/AssignmentCard';
import { Bell } from '../ui/Bell';
import { Button } from '../ui/Button';
import { PlusDay } from '../ui/Chip';
import { ArrowRightIcon, BusIcon, CheckIcon } from '../ui/Icons';
import { Places } from '../ui/Journey';
import { Photo } from '../ui/Photo';
import { Screen } from '../ui/Screen';
import { TabBar } from '../ui/TabBar';
import { crossesMidnight, endClock, startClock } from '../ui/view';

const t = COPY.list;

export function AssignmentsScreen() {
  const { state, schedule, pending, now } = useStore();
  const route = useRoute();
  const online = useOnline();
  const hero = schedule.nextUp;
  const name = state.session?.driver.name ?? 'Driver';
  const initials = name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();
  const hour = new Date(now + schedule.offset * 60_000).getUTCHours();

  // The hero shows the next job, so it is not repeated in the list.
  const groups = schedule.groups
    .map((g) => ({ ...g, assignments: g.assignments.filter((a) => a.id !== hero?.id) }))
    .filter((g) => g.assignments.length > 0);

  const attention = pending.size;

  return (
    <Screen
      header={
        <header className="home-head">
          <a className="avatar" href="#/profile" aria-label={COPY.tabs.profile}>{initials}</a>
          <div className="home-head__text">
            <p className="dim">{COPY.greeting(hour)}</p>
            <h1 className="home-head__name display">{name}</h1>
          </div>
          <Bell />
        </header>
      }
      banner={!online && <div className="offline" role="status">{t.offline}</div>}
      footer={<TabBar route={route} />}
    >
      {attention > 0 && <p className="notice" role="status">{t.attention(attention)}</p>}

      {hero && <HeroCard assignment={hero} pending={pending.get(hero.id)} todayKey={schedule.todayKey} />}

      {groups.map((group) => (
        <section className="stack" key={group.key + group.kind} aria-label={group.label}>
          <div className="section-head" data-tone={group.kind === 'carried' ? 'alert' : undefined}>
            <h2 className="section-head__title">{group.label}</h2>
            <span className="section-head__sub">{group.sublabel}</span>
          </div>
          {group.assignments
            .filter((a) => a.status !== 'completed')
            .map((a) => (
              <AssignmentCard key={a.id} assignment={a} pending={pending.get(a.id)} now={now} />
            ))}
          <CompletedFold assignments={group.assignments.filter((a) => a.status === 'completed')} now={now} />
        </section>
      ))}

      {!hero && groups.length === 0 && (
        <div className="empty">
          {schedule.completedToday > 0 ? <CheckIcon className="empty__icon" /> : <BusIcon className="empty__icon" />}
          <h2 className="empty__title display">{schedule.completedToday > 0 ? t.allDoneTitle : t.emptyTitle}</h2>
          <p>{schedule.completedToday > 0 ? t.allDoneBody : t.emptyBody}</p>
        </div>
      )}
    </Screen>
  );
}

function HeroCard({ assignment: a, pending, todayKey }: { assignment: Assignment; pending: PendingChange | undefined; todayKey: string }) {
  const { advance } = useAssignmentActions();
  const action = ACTION_LABEL[a.status];
  const open = (): void => navigate({ name: 'detail', id: a.id });
  const day = dayLabel(wallParts(a.start.time).date, todayKey);

  return (
    <section className="hero" aria-label={t.nextUp}>
      <button type="button" className="hero__open" onClick={open} aria-label={`${t.details}: ${a.start.place}`}>
        <Photo name={photoFor(a)} className="hero__photo" shade="strong">
          <span className="hero__tag">{a.status === 'not_started' ? t.nextUp : t.now} · {day}</span>
          <span className="hero__status">{a.cancelled ? COPY.detail.cancelled : STATUS_LABEL[a.status]}</span>
          <span className="hero__time">
            {startClock(a)}
            <span className="hero__end">
              → {endClock(a)}
              {crossesMidnight(a) && <PlusDay />}
            </span>
          </span>
        </Photo>
      </button>

      <div className="hero__body">
        <Places assignment={a} />
        {pending ? (
          <Button variant="primary" onClick={open} iconEnd={<ArrowRightIcon />}>
            {t.reviewFirst}
          </Button>
        ) : (
          action && (
            <Button variant="primary" onClick={() => advance(a)} iconEnd={<ArrowRightIcon />}>
              {action}
            </Button>
          )
        )}
      </div>
    </section>
  );
}

/** Finished jobs stay reachable but fold away so open work is always on top. */
function CompletedFold({ assignments, now }: { assignments: Assignment[]; now: number }) {
  if (assignments.length === 0) return null;
  return (
    <details className="done-fold">
      <summary>{t.completedFold(assignments.length)}</summary>
      <div className="stack">
        {assignments.map((a) => (
          <AssignmentCard key={a.id} assignment={a} now={now} />
        ))}
      </div>
    </details>
  );
}
