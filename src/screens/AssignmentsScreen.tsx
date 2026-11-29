import { useRef, useState, type CSSProperties } from 'react';
import type { Assignment } from '../domain/types';
import type { PendingChange } from '../domain/changes';
import { ACTION_LABEL } from '../domain/status';
import { journeyProgress } from '../domain/journey';
import { dateShort } from '../domain/time';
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
import { MapView } from '../ui/map';
import { SheetHandle } from '../ui/SheetHandle';
import { TabBar } from '../ui/TabBar';
import { crossesMidnight, endClock, startClock } from '../ui/view';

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
              <h1 className="home__name display">{name}</h1>
              <span className="dim">
                {COPY.greeting(hour)} · {dateShort(schedule.todayKey)}
              </span>
            </div>
            <Bell />
          </div>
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

function NextJob({ assignment: a, pending }: { assignment: Assignment; pending: PendingChange | undefined }) {
  const { advance } = useAssignmentActions();
  const action = ACTION_LABEL[a.status];
  const open = (): void => navigate({ name: 'detail', id: a.id });

  return (
    <section className="nextup enter" aria-label={t.nextUp}>
      {/* 1. When: the one answer the driver needs first. */}
      <Countdown assignment={a} />

      {/* 2. Where: one tappable row, opens the live map. */}
      <button
        type="button"
        className="nextup__where"
        onClick={open}
        aria-label={`${COPY.trip.openMap}: ${a.start.place}`}
      >
        <span className="nextup__text">
          <span className="nextup__place">{a.start.place}</span>
          <span className="nextup__meta">→ {a.end.place}</span>
          <span className="nextup__meta">
            {startClock(a)}–{endClock(a)}
            {crossesMidnight(a) && <PlusDay />} · {a.bus.plate} · {COPY.list.passengers(a.passengers)}
          </span>
        </span>
        <ChevronIcon className="nextup__chev" />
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
