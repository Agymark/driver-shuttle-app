import { useMemo, useRef, useState } from 'react';
import type { Assignment, ItineraryStop } from '../domain/types';
import type { PendingChange } from '../domain/changes';
import { ACTION_LABEL } from '../domain/status';
import { journeyProgress } from '../domain/journey';
import { punctuality } from '../domain/punctuality';
import { hhmmToMinutes, minutesToHhmm } from '../domain/time';
import { BRAND } from '../brand';
import { COPY } from '../content/copy';
import { useAssignmentActions } from '../hooks/useAssignmentActions';
import { useHeight } from '../hooks/useHeight';
import { useNow } from '../hooks/useNow';
import { navigate } from '../hooks/useRoute';
import { useStore } from '../state/store';
import { Button, IconButton } from '../ui/Button';
import { HoldButton } from '../ui/HoldButton';
import { BackIcon, CheckIcon, ListIcon, NavIcon, PhoneIcon, TurnIcon } from '../ui/Icons';
import { MapView } from '../ui/map';
import { formatDistance, instruction, turnAngle, type Guidance } from '../ui/map/guidance';
import { mapsUrl, navTarget, startClock } from '../ui/view';

const n = COPY.nav;
/** City bus average including lights and stops; only used for "4 min" next to the distance. */
const AVG_KMH = 24;

/**
 * Where the bus is while driving to the pickup: from the depot, starting when the
 * driver tapped "Drive to pickup" and due at the pickup time (at least 8 minutes).
 */
function approachPosition(a: Assignment, now: number): number {
  const history = a.statusHistory ?? [];
  let tap = now;
  for (let i = history.length - 1; i >= 0; i -= 1) {
    if (history[i]!.status === 'on_the_way') {
      tap = Date.parse(history[i]!.at);
      break;
    }
  }
  const due = Math.max(Date.parse(a.start.time), tap + 8 * 60_000);
  return Math.min(0.97, Math.max(0, (now - tap) / (due - tap)));
}

/**
 * Driving view, like a sat-nav: the map follows an arrow, a black banner says the next
 * turn and how far it is, the strip under it names the next stop, and the card at the
 * bottom has the distance, the expected arrival and the one action.
 * No GPS in this prototype: the position comes from the timetable and the driver's taps.
 */
export function DriveView({
  assignment: a,
  change,
  onOverview,
}: {
  assignment: Assignment;
  change: PendingChange | undefined;
  onOverview: () => void;
}) {
  const { state } = useStore();
  const now = useNow(state.clockSkewMs, 1000);
  const { advance, acknowledge } = useAssignmentActions();
  const [g, setG] = useState<Guidance | null>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLElement>(null);
  const topH = useHeight(topRef);
  const sheetH = useHeight(sheetRef);

  const approach = a.status === 'on_the_way';
  const pickup = a.itinerary[0];
  const stops = useMemo<ItineraryStop[]>(
    () => (approach ? [{ time: '', stop: 'Depot' }, pickup ?? { time: '', stop: a.start.place }] : a.itinerary),
    [approach, pickup, a.itinerary, a.start.place],
  );
  const progress = journeyProgress(a, now);
  const position = approach ? approachPosition(a, now) : progress.position;
  const p = punctuality(a, now);
  const delay = p.kind === 'late' ? p.minutes : 0;

  const idx = approach ? 0 : (progress.nextIndex ?? a.itinerary.length - 1);
  const last = a.itinerary.length - 1;
  const target = idx === 0 ? a.start.place : idx === last ? a.end.place : (a.itinerary[idx]?.stop ?? a.end.place);
  const due = approach
    ? startClock(a)
    : a.itinerary[idx]
      ? minutesToHhmm(hhmmToMinutes(a.itinerary[idx]!.time) + delay)
      : '';

  // Banner: the next turn if one comes before the stop, otherwise the stop itself.
  const arriving = !!g && g.toStop < 60;
  const turn = !arriving && g?.maneuver && g.toManeuver !== null ? g.maneuver : null;
  const banner = !g
    ? { angle: 0, dist: '', text: n.headTo(target) }
    : arriving
      ? { angle: 0, dist: formatDistance(g.toStop), text: n.arriving(target) }
      : turn
        ? { angle: turnAngle(turn.modifier), dist: formatDistance(g.toManeuver!), text: instruction(turn) }
        : { angle: 0, dist: formatDistance(g.toStop), text: n.stopAhead(target) };
  const minutes = g ? Math.max(1, Math.round((g.toStop / 1000 / AVG_KMH) * 60)) : null;

  const action = ACTION_LABEL[a.status];
  const call = `tel:${BRAND.dispatcherPhone.replace(/\s/g, '')}`;

  return (
    <div className="trip trip--nav">
      <MapView
        mode="nav"
        stops={stops}
        position={position}
        nextIndex={approach ? 1 : progress.nextIndex}
        passed={approach ? 1 : progress.passed}
        padTop={topH}
        padBottom={sheetH}
        onGuide={setG}
      />

      <div className="nav__top" ref={topRef}>
        <div className="nav__banner" role="status" aria-live="polite">
          <TurnIcon angle={banner.angle} className="nav__turn" />
          <div className="nav__say">
            {banner.dist && <strong className="nav__dist">{banner.dist}</strong>}
            <span className="nav__text">{banner.text}</span>
          </div>
        </div>
        <div className="nav__stop">
          <span className="nav__stop-dot" aria-hidden="true" />
          <span className="nav__stop-text">
            <b>{target}</b>
            <small>
              {approach ? n.toPickup : n.stopOf(idx + 1, a.itinerary.length)} · {due}
            </small>
          </span>
        </div>
      </div>

      <section className="nav__sheet" ref={sheetRef}>
        {change ? (
          <>
            <p className="nav__change">
              <strong>{COPY.trip.changeStrip}</strong>
              {change.kind === 'changed' && <span>{change.changes.map((c) => c.label).join(', ')}</span>}
            </p>
            <Button variant="primary" icon={<CheckIcon />} onClick={() => acknowledge(a)}>
              {COPY.change.acknowledge}
            </Button>
          </>
        ) : (
          <>
            <div className="nav__eta">
              <span className="nav__eta-main">
                {minutes !== null && <b>{minutes} min</b>}
                {g && (
                  <>
                    <span className="nav__eta-dot" data-late={delay > 0 || undefined} aria-hidden="true" />
                    {formatDistance(g.toStop)}
                  </>
                )}
              </span>
              <span className="nav__eta-sub">
                {n.arrive(due)}
                {delay > 0 && <span className="nav__late">{COPY.trip.late(delay)}</span>}
              </span>
            </div>
            {action && a.status === 'in_progress' ? (
              <HoldButton hint={COPY.trip.holdHint} onConfirm={() => advance(a)}>
                {action}
              </HoldButton>
            ) : (
              action && (
                <Button variant="primary" onClick={() => advance(a)}>
                  {action}
                </Button>
              )
            )}
          </>
        )}
        <div className="nav__tools">
          <IconButton label={COPY.detail.backToList} onClick={() => navigate({ name: 'list' })}>
            <BackIcon />
          </IconButton>
          <button type="button" className="nav__tool" onClick={onOverview}>
            <ListIcon /> {n.overview}
          </button>
          <a className="nav__tool" href={call}>
            <PhoneIcon /> {COPY.detail.call}
          </a>
          <a className="nav__tool" href={mapsUrl(navTarget(a))} target="_blank" rel="noreferrer">
            <NavIcon /> {n.external}
          </a>
        </div>
      </section>
    </div>
  );
}
