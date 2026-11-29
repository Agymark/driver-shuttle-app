import { useRef, useState, type CSSProperties } from 'react';
import type { Assignment } from '../domain/types';
import type { PendingChange } from '../domain/changes';
import { ACTION_LABEL, STATUS_SHORT } from '../domain/status';
import { BRAND } from '../brand';
import { journeyProgress } from '../domain/journey';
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
import {
  ArrowRightIcon,
  BusIcon,
  CheckIcon,
  FlagIcon,
  NavIcon,
  PhoneIcon,
  PinIcon,
  RouteIcon,
  UsersIcon,
} from '../ui/Icons';
import { MapView } from '../ui/map';
import { SheetHandle } from '../ui/SheetHandle';
import { TabBar } from '../ui/TabBar';
import { crossesMidnight, endClock, mapsUrl, navTarget, startClock } from '../ui/view';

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
            <a
              className="icon-btn"
              href={`tel:${BRAND.dispatcherPhone.replace(/\s/g, '')}`}
              aria-label={t.callDispatch}
            >
              <PhoneIcon />
            </a>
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
  const live = a.status !== 'not_started';

  return (
    <section className="nextup enter" aria-label={t.nextUp}>
      {/* 1. When */}
      <Countdown assignment={a} />

      {/* 2. Where: From / To (tap opens the live map) + round navigate button */}
      <div className="route-card">
        <button
          type="button"
          className="route-card__open"
          onClick={open}
          aria-label={`${COPY.trip.openMap}: ${a.start.place}`}
        >
          <span className="route-card__row">
            <PinIcon className="route-card__pin" />
            <span className="route-card__text">
              <span className="route-card__label">
                {t.from} · <b>{startClock(a)}</b>
              </span>
              <span className="route-card__place">{a.start.place}</span>
            </span>
          </span>
          <span className="route-card__rule" aria-hidden="true" />
          <span className="route-card__row">
            <FlagIcon className="route-card__pin" />
            <span className="route-card__text">
              <span className="route-card__label">
                {t.to} · <b>{endClock(a)}</b>
                {crossesMidnight(a) && <PlusDay />}
              </span>
              <span className="route-card__place">{a.end.place}</span>
            </span>
          </span>
        </button>
        <a
          className="route-card__nav"
          href={mapsUrl(navTarget(a))}
          target="_blank"
          rel="noreferrer"
          aria-label={`${t.navigate}: ${navTarget(a)}`}
        >
          <NavIcon />
        </a>
      </div>

      {/* 3. Three facts, like date / class / passengers on a ticket */}
      <ul className="tiles">
        <li className="tile">
          <span className="tile__label">
            <BusIcon /> {t.tileBus}
          </span>
          <span className="tile__value">{a.bus.plate}</span>
        </li>
        <li className="tile">
          <span className="tile__label">
            <UsersIcon /> {t.tilePax}
          </span>
          <span className="tile__value">{a.passengers}</span>
        </li>
        <li className="tile">
          <span className="tile__label">
            <RouteIcon /> {t.tileStops}
          </span>
          <span className="tile__value">{live ? STATUS_SHORT[a.status] : a.itinerary.length}</span>
        </li>
      </ul>

      {/* 4. Do: one main button */}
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
