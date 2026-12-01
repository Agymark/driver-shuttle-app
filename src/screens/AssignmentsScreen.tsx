import type { CSSProperties } from 'react';
import type { Assignment } from '../domain/types';
import type { PendingChange } from '../domain/changes';
import { ACTION_LABEL } from '../domain/status';
import { journeyProgress } from '../domain/journey';
import { BRAND } from '../brand';
import { COPY } from '../content/copy';
import { useAssignmentActions } from '../hooks/useAssignmentActions';
import { useOnline } from '../hooks/useOnline';
import { navigate, routeHref, useRoute } from '../hooks/useRoute';
import { useStore } from '../state/store';
import { breakWindow, leaveByMs, punctuality, startBlock } from '../domain/punctuality';
import { Eta } from '../ui/Eta';
import { ChangeCard } from '../ui/ChangeCard';
import { DoneFlash } from '../ui/DoneFlash';
import { dateShort } from '../domain/time';
import { StartGate } from '../ui/StartGate';
import { TripRow } from '../ui/AssignmentCard';
import { Bell } from '../ui/Bell';
import { Button } from '../ui/Button';
import { PlusDay } from '../ui/Chip';
import { Countdown } from '../ui/Countdown';
import { ArrowRightIcon, BusIcon, CheckIcon, ExpandIcon, FlagIcon, NavIcon, PhoneIcon } from '../ui/Icons';
import { MapView } from '../ui/map';
import { Photo } from '../ui/Photo';
import { TabBar } from '../ui/TabBar';
import { crossesMidnight, endClock, startClock } from '../ui/view';

const t = COPY.list;
const td = COPY.today;

/**
 * Today: who I am, the one trip that matters now (map, when to leave, where, one button)
 * and the rest of today as short "A to B" rows. Everything else lives under Trips.
 */
export function AssignmentsScreen() {
  const { state, schedule, pending, now } = useStore();
  const route = useRoute();
  const online = useOnline();

  const hero = schedule.nextUp;
  const name = state.session?.driver.name ?? 'Driver';
  const first = name.split(' ')[0] ?? name;
  const initials = name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const hour = new Date(now + schedule.offset * 60_000).getUTCHours();
  // Dispatcher changes not yet seen, earliest trip first.
  const waiting = state.assignments
    .filter((a) => pending.has(a.id))
    .sort((x, y) => Date.parse(x.start.time) - Date.parse(y.start.time));
  const pause = hero ? breakWindow(state.assignments, hero, now, BRAND.departureLeadMin) : null;

  // Rest of today (and anything carried over), without the hero and finished jobs.
  const later = schedule.groups
    .filter((g) => g.kind === 'carried' || g.key === schedule.todayKey)
    .flatMap((g) => g.assignments)
    .filter((a) => a.id !== hero?.id && a.status !== 'completed');

  return (
    <div className="screen">
      <main className="today">
        <header className="today__head">
          <div className="today__icons">
            <a className="avatar" href="#/profile" aria-label={COPY.tabs.profile}>
              {initials}
            </a>
            <span className="today__date">
              {COPY.greeting(hour)} · {dateShort(schedule.todayKey)}
            </span>
            <a
              className="icon-btn"
              href={`tel:${BRAND.dispatcherPhone.replace(/\s/g, '')}`}
              aria-label={t.callDispatch}
            >
              <PhoneIcon />
            </a>
            <Bell />
          </div>
          <h1 className="today__hello display">{td.hello(first)}</h1>
          <p className="today__lead">
            {hero && pause
              ? COPY.breakTime.lead(startClock(hero), hero.start.place)
              : hero
                ? hero.status === 'not_started'
                  ? td.leadNext(startClock(hero), hero.start.place)
                  : td.leadNow(hero.end.place)
                : td.leadNone}
          </p>
        </header>

        <DoneFlash />

        {!online && (
          <p className="notice" role="status">
            {t.offline}
          </p>
        )}
        {waiting[0] && (
          <ChangeCard assignment={waiting[0]} change={pending.get(waiting[0].id)!} more={waiting.length - 1} />
        )}

        {hero ? (
          <section className="today__trip" aria-label={td.nextTrip}>
            <HeroTrip assignment={hero} now={now} />
          </section>
        ) : (
          <div className="today__empty">
            <Photo name="city" className="today__photo" />
            <div className="today__empty-text">
              {schedule.completedToday > 0 && <CheckIcon className="empty__icon" />}
              <h2 className="display">{schedule.completedToday > 0 ? t.allDoneTitle : t.emptyTitle}</h2>
              <p>{schedule.completedToday > 0 ? t.allDoneBody : t.emptyBody}</p>
            </div>
          </div>
        )}

        {later.length > 0 && (
          <section aria-label={td.later}>
            <div className="today__row-head">
              <h2 className="today__section display">{td.later}</h2>
              <a className="today__all" href={routeHref({ name: 'trips' })} aria-label={td.seeAll}>
                <ArrowRightIcon />
              </a>
            </div>
            <div className="trows">
              {later.map((a, i) => (
                <div key={a.id} className="enter" style={{ '--i': i } as CSSProperties}>
                  <TripRow assignment={a} pending={pending.get(a.id)} now={now} />
                </div>
              ))}
            </div>
          </section>
        )}
        {/* Floats over the content at the bottom of the screen, always visible. */}
        {hero && (
          <div className="cta-bar">
            <HeroAction assignment={hero} pending={pending.get(hero.id)} now={now} />
          </div>
        )}
      </main>
      <TabBar route={route} />
    </div>
  );
}

/** The trip: a slice of the real map, the bus, when to leave and the route. */
function HeroTrip({ assignment: a, now }: { assignment: Assignment; now: number }) {
  const open = (): void => navigate({ name: 'detail', id: a.id });
  const progress = journeyProgress(a, now);
  const p = punctuality(a, now);
  const late = p.kind === 'late' ? p.minutes : 0;

  return (
    <article className="hero enter">
      <div className="hero__map">
        <MapView
          mode="card"
          stops={a.itinerary}
          position={progress.position}
          nextIndex={progress.nextIndex}
          passed={progress.passed}
        />
        <button type="button" className="hero__expand" onClick={open} aria-label={COPY.trip.openMap}>
          <ExpandIcon />
        </button>
      </div>

      <div className="hero__bus">
        <span className="plate-badge">
          <BusIcon /> {a.bus.plate}
        </span>
        <span className="hero__facts">
          {COPY.trip.stops(a.itinerary.length)} · {COPY.detail.seats(a.bus.seats)}
        </span>
      </div>

      <Countdown assignment={a} />

      <button type="button" className="legs" onClick={open} aria-label={`${a.start.place} to ${a.end.place}`}>
        <span className="legs__row">
          <NavIcon className="legs__icon" />
          <span className="legs__text">
            <span className="legs__label">{COPY.journey.pickup}</span>
            <span className="legs__place">{a.start.place}</span>
          </span>
          <span className="legs__time">{startClock(a)}</span>
        </span>
        <span className="legs__row">
          <FlagIcon className="legs__icon" />
          <span className="legs__text">
            <span className="legs__label">{COPY.journey.dropoff}</span>
            <span className="legs__place">{a.end.place}</span>
          </span>
          <span className="legs__time">
            <Eta planned={endClock(a)} delay={a.status === 'in_progress' ? late : 0} />
            {crossesMidnight(a) && <PlusDay />}
          </span>
        </span>
      </button>
    </article>
  );
}

/**
 * The one action for the hero trip, pinned above the tab bar so it is always on screen,
 * whatever is scrolled or shown above it (break, change card, long lists).
 */
function HeroAction({
  assignment: a,
  pending,
  now,
}: {
  assignment: Assignment;
  pending: PendingChange | undefined;
  now: number;
}) {
  const { state, schedule } = useStore();
  const { advance } = useAssignmentActions();
  const open = (): void => navigate({ name: 'detail', id: a.id });
  // A trip under way is finished in the driving view (hold to confirm), never from here.
  const label = pending ? t.reviewFirst : a.status === 'in_progress' ? COPY.nav.drive : ACTION_LABEL[a.status];
  // Not before the start window, and not while another trip is running.
  const block = pending ? null : startBlock(state.assignments, a, now);
  // Leave-by time reached: the start button pulses a few times to draw the eye.
  const timeToGo = !pending && a.status === 'not_started' && now >= leaveByMs(a, BRAND.departureLeadMin, 0);

  if (block) return <StartGate block={block} offset={schedule.offset} />;
  if (!label) return null;
  return (
    <Button
      variant="primary"
      data-pulse={timeToGo || undefined}
      onClick={() => {
        // Starting a job opens the driving view straight away.
        if (!pending && a.status !== 'in_progress') advance(a);
        open();
      }}
      iconEnd={<ArrowRightIcon />}
    >
      {label}
    </Button>
  );
}
