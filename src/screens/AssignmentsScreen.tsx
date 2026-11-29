import type React from 'react';
import type { Assignment } from '../domain/types';
import type { PendingChange } from '../domain/changes';
import { ACTION_LABEL, STATUS_LABEL } from '../domain/status';
import { dayLabel, wallParts } from '../domain/time';
import { COPY } from '../content/copy';
import { journeyProgress } from '../domain/journey';
import { useAssignmentActions } from '../hooks/useAssignmentActions';
import { useOnline } from '../hooks/useOnline';
import { navigate, useRoute } from '../hooks/useRoute';
import { useStore } from '../state/store';
import { AssignmentCard } from '../ui/AssignmentCard';
import { Bell } from '../ui/Bell';
import { Button } from '../ui/Button';
import { PlusDay } from '../ui/Chip';
import { ArrowRightIcon, BusIcon, CheckIcon } from '../ui/Icons';
import { Places } from '../ui/Places';
import { MapView } from '../ui/map';
import { HoldButton } from '../ui/HoldButton';
import { Countdown } from '../ui/Countdown';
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
  const initials = name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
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
          <a className="avatar" href="#/profile" aria-label={COPY.tabs.profile}>
            {initials}
          </a>
          <div className="home-head__text">
            <p className="dim">{COPY.greeting(hour)}</p>
            <h1 className="home-head__name display">{name}</h1>
          </div>
          <Bell />
        </header>
      }
      banner={
        !online && (
          <div className="offline" role="status">
            {t.offline}
          </div>
        )
      }
      footer={<TabBar route={route} />}
    >
      {attention > 0 && (
        <p className="notice" role="status">
          {t.attention(attention)}
        </p>
      )}

      {hero && <HeroCard assignment={hero} pending={pending.get(hero.id)} todayKey={schedule.todayKey} />}

      {groups.map((group) => (
        <section className="stack" key={group.key + group.kind} aria-label={group.label}>
          <div className="section-head" data-tone={group.kind === 'carried' ? 'alert' : undefined}>
            <h2 className="section-head__title">{group.label}</h2>
            <span className="section-head__sub">
              {group.tentative && <span className="tentative">{t.tentative}</span>}
              {group.sublabel}
            </span>
          </div>
          {group.assignments
            .filter((a) => a.status !== 'completed')
            .map((a, i) => (
              <div key={a.id} className="enter" style={{ '--i': i } as React.CSSProperties}>
                <AssignmentCard assignment={a} pending={pending.get(a.id)} now={now} />
              </div>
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

function HeroCard({
  assignment: a,
  pending,
  todayKey,
}: {
  assignment: Assignment;
  pending: PendingChange | undefined;
  todayKey: string;
}) {
  const { advance } = useAssignmentActions();
  const { now } = useStore();
  const action = ACTION_LABEL[a.status];
  const open = (): void => navigate({ name: 'detail', id: a.id });
  const day = dayLabel(wallParts(a.start.time).date, todayKey);
  const progress = journeyProgress(a, now);

  return (
    <section className="hero enter" aria-label={t.nextUp}>
      {/* Route overview: the map sits underneath, the text floats on a frosted fade. */}
      <div className="hero__visual">
        <MapView
          mode="hero"
          stops={a.itinerary}
          position={progress.position}
          nextIndex={progress.nextIndex}
          passed={progress.passed}
          padTop={44}
          padBottom={170}
        />
        <button type="button" className="hero__hit" onClick={open} aria-label={COPY.trip.openMap} />
        <span className="hero__pill">
          {a.status === 'not_started' ? t.nextUp : t.now} · {day}
        </span>
        <span className="hero__pill hero__pill--right">
          {a.cancelled ? COPY.detail.cancelled : STATUS_LABEL[a.status]}
        </span>
        <div className="hero__fade" aria-hidden="true" />
        <div className="hero__over">
          <span className="hero__time">
            {startClock(a)}
            <span className="hero__end">
              → {endClock(a)}
              {crossesMidnight(a) && <PlusDay />}
            </span>
            <span className="hero__stops">{COPY.trip.stops(a.itinerary.length)}</span>
          </span>
          <Countdown assignment={a} />
        </div>
      </div>

      <div className="hero__body">
        <Places assignment={a} />
        {pending ? (
          <Button variant="primary" onClick={open} iconEnd={<ArrowRightIcon />}>
            {t.reviewFirst}
          </Button>
        ) : a.status === 'in_progress' && action ? (
          <HoldButton hint={COPY.trip.holdHint} onConfirm={() => advance(a)}>
            {action}
          </HoldButton>
        ) : (
          action && (
            <Button
              variant="primary"
              onClick={() => {
                // Starting (or moving on) a job takes the driver straight to the live map.
                advance(a);
                navigate({ name: 'detail', id: a.id });
              }}
              iconEnd={<ArrowRightIcon />}
            >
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
