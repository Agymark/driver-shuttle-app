import { useRef, useState, type CSSProperties } from 'react';
import type { Assignment } from '../domain/types';
import type { PendingChange } from '../domain/changes';
import { ACTION_LABEL, STATUS_LABEL } from '../domain/status';
import { journeyProgress } from '../domain/journey';
import { dayLabel, wallParts } from '../domain/time';
import { COPY } from '../content/copy';
import { useAssignmentActions } from '../hooks/useAssignmentActions';
import { useHeight } from '../hooks/useHeight';
import { useOnline } from '../hooks/useOnline';
import { navigate, useRoute } from '../hooks/useRoute';
import { useStore } from '../state/store';
import { AssignmentCard } from '../ui/AssignmentCard';
import { Bell } from '../ui/Bell';
import { Button } from '../ui/Button';
import { PlusDay } from '../ui/Chip';
import { Countdown } from '../ui/Countdown';
import { HoldButton } from '../ui/HoldButton';
import { ArrowRightIcon, BusIcon, CheckIcon, ChevronIcon } from '../ui/Icons';
import { Places } from '../ui/Places';
import { MapView } from '../ui/map';
import { SheetHandle } from '../ui/SheetHandle';
import { TabBar } from '../ui/TabBar';
import { crossesMidnight, endClock, formatId, startClock } from '../ui/view';

const t = COPY.list;

/**
 * Home, built like the live trip view: the next job's route on a full map,
 * a frosted header (who, when, alerts) and a bottom sheet with the countdown,
 * the one action and, pulled up, the rest of today and tomorrow.
 */
export function AssignmentsScreen() {
  const { state, schedule, pending, now } = useStore();
  const route = useRoute();
  const online = useOnline();
  const [expanded, setExpanded] = useState(false);
  const headRef = useRef<HTMLElement>(null);
  const sheetRef = useRef<HTMLElement>(null);
  const headH = useHeight(headRef);
  const sheetH = useHeight(sheetRef, expanded);

  const hero = schedule.nextUp;
  const name = state.session?.driver.name ?? 'Driver';
  const initials = name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const hour = new Date(now + schedule.offset * 60_000).getUTCHours();
  const progress = hero ? journeyProgress(hero, now) : null;

  // The next job sits on top of the sheet, so the list does not repeat it.
  const groups = schedule.groups
    .map((g) => ({ ...g, assignments: g.assignments.filter((a) => a.id !== hero?.id) }))
    .filter((g) => g.assignments.length > 0);

  return (
    <div className="screen">
      <div className="home">
        <MapView
          mode="fill"
          stops={hero?.itinerary ?? []}
          position={progress?.position ?? 0}
          nextIndex={progress?.nextIndex ?? null}
          passed={progress?.passed ?? 0}
          padTop={headH + 10}
          padBottom={sheetH}
        />

        <header className="home__top glass" ref={headRef}>
          <div className="home__bar">
            <a className="avatar" href="#/profile" aria-label={COPY.tabs.profile}>
              {initials}
            </a>
            <div className="home__who">
              <span className="dim">{COPY.greeting(hour)}</span>
              <h1 className="home__name display">{name}</h1>
            </div>
            <Bell />
          </div>
          {hero && <HeroChips assignment={hero} todayKey={schedule.todayKey} />}
          {!online && (
            <p className="home__offline" role="status">
              {t.offline}
            </p>
          )}
        </header>

        <section
          className="trip__sheet home__sheet glass"
          data-expanded={expanded}
          ref={sheetRef}
          style={{ '--head-h': `${headH}px` } as CSSProperties}
        >
          <SheetHandle expanded={expanded} onChange={setExpanded} labels={[t.showDay, t.hideDay]} />
          <div className="trip__scroll">
            {pending.size > 0 && (
              <p className="notice" role="status">
                {t.attention(pending.size)}
              </p>
            )}

            {hero ? (
              <NextJob assignment={hero} pending={pending.get(hero.id)} />
            ) : (
              <div className="empty">
                {schedule.completedToday > 0 ? (
                  <CheckIcon className="empty__icon" />
                ) : (
                  <BusIcon className="empty__icon" />
                )}
                <h2 className="empty__title display">{schedule.completedToday > 0 ? t.allDoneTitle : t.emptyTitle}</h2>
                <p>{schedule.completedToday > 0 ? t.allDoneBody : t.emptyBody}</p>
              </div>
            )}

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
                    <div key={a.id} className="enter" style={{ '--i': i } as CSSProperties}>
                      <AssignmentCard assignment={a} pending={pending.get(a.id)} now={now} />
                    </div>
                  ))}
                <CompletedFold assignments={group.assignments.filter((a) => a.status === 'completed')} now={now} />
              </section>
            ))}
          </div>
        </section>
      </div>
      <TabBar route={route} />
    </div>
  );
}

/** What and when, in the header: day, times, stops, status. */
function HeroChips({ assignment: a, todayKey }: { assignment: Assignment; todayKey: string }) {
  const day = dayLabel(wallParts(a.start.time).date, todayKey);
  return (
    <ul className="trip__chips" aria-label={t.nextUp}>
      <li className="trip__chip trip__chip--strong">
        {a.status === 'not_started' ? t.nextUp : t.now} · {day}
      </li>
      <li className="trip__chip">
        {startClock(a)} → {endClock(a)}
        {crossesMidnight(a) && <PlusDay />}
      </li>
      <li className="trip__chip">{COPY.trip.stops(a.itinerary.length)}</li>
      {(a.cancelled || a.status !== 'not_started') && (
        <li className="trip__chip">{a.cancelled ? COPY.detail.cancelled : STATUS_LABEL[a.status]}</li>
      )}
    </ul>
  );
}

function NextJob({ assignment: a, pending }: { assignment: Assignment; pending: PendingChange | undefined }) {
  const { advance } = useAssignmentActions();
  const action = ACTION_LABEL[a.status];
  const open = (): void => navigate({ name: 'detail', id: a.id });

  return (
    <section className="nextup enter" aria-label={t.nextUp}>
      {/* 1. When: one slim banner. */}
      <Countdown assignment={a} />

      {/* 2. Where: pickup and drop-off with their times; tap opens the live map. */}
      <button
        type="button"
        className="nextup__where"
        onClick={open}
        aria-label={`${COPY.trip.openMap}: ${a.start.place}`}
      >
        <span className="nextup__text">
          <Places assignment={a} withTimes />
          <span className="nextup__meta">
            {formatId(a.id)} · {a.bus.plate} · {COPY.list.passengers(a.passengers)}
          </span>
        </span>
        <span className="nextup__open">
          <ChevronIcon />
        </span>
      </button>

      {/* 3. Do: one button. */}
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
