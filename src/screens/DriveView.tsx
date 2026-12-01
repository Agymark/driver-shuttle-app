import { useMemo, useRef, useState, type CSSProperties } from 'react';
import type { Assignment, ItineraryStop } from '../domain/types';
import type { PendingChange } from '../domain/changes';
import { ACTION_LABEL } from '../domain/status';
import { atFinalStop, journeyProgress } from '../domain/journey';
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
import { BackIcon, CheckIcon, LockIcon, PhoneIcon, TurnIcon } from '../ui/Icons';
import { SheetHandle } from '../ui/SheetHandle';
import { TripDetails } from '../ui/TripDetails';
import { Eta } from '../ui/Eta';
import { markDone } from '../ui/DoneFlash';
import { MapView } from '../ui/map';
import { formatDistance, instruction, turnAngle, type Guidance } from '../ui/map/guidance';
import { formatId, startClock } from '../ui/view';

const n = COPY.nav;
/** From this delay on, offer a one-tap message to the dispatcher. */
const LATE_PROMPT_MIN = 10;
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
 * turn and how far it is, the strip under it names the next stop and the one after,
 * and the bottom sheet has minutes, distance and the one action. Pull the sheet up for
 * all stops, people, notes and messages. No GPS in this prototype: the position comes
 * from the timetable and the driver's taps, but everything is computed from a position,
 * so a real location feed drops in.
 */
export function DriveView({ assignment: a, change }: { assignment: Assignment; change: PendingChange | undefined }) {
  const { state, schedule } = useStore();
  const now = useNow(state.clockSkewMs, 1000);
  const { advance, acknowledge } = useAssignmentActions();
  const [g, setG] = useState<Guidance | null>(null);
  const [expanded, setExpanded] = useState(false);
  const topRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLElement>(null);
  const topH = useHeight(topRef);
  const sheetH = useHeight(sheetRef, expanded);

  const approach = a.status === 'on_the_way';
  const pickup = a.itinerary[0];
  const stops = useMemo<ItineraryStop[]>(
    () => (approach ? [{ time: '', stop: 'Depot' }, pickup ?? { time: '', stop: a.start.place }] : a.itinerary),
    [approach, pickup, a.itinerary, a.start.place],
  );
  const progress = journeyProgress(a, now);
  const atEnd = atFinalStop(a, now);
  const position = approach ? approachPosition(a, now) : atEnd ? a.itinerary.length - 1 : progress.position;
  const p = punctuality(a, now);
  const delay = p.kind === 'late' ? p.minutes : 0;

  const last = a.itinerary.length - 1;
  const idx = approach ? 0 : (progress.nextIndex ?? last);
  const nameAt = (i: number): string =>
    i === 0 ? a.start.place : i === last ? a.end.place : (a.itinerary[i]?.stop ?? a.end.place);
  const timeAt = (i: number): string =>
    a.itinerary[i] ? minutesToHhmm(hhmmToMinutes(a.itinerary[i]!.time) + delay) : '';
  const plannedAt = (i: number): string => a.itinerary[i]?.time ?? '';
  const target = nameAt(idx);
  const due = approach ? startClock(a) : timeAt(idx);
  // The stop after the next one, so the driver knows what is coming.
  const then = idx + 1 <= last ? { name: nameAt(idx + 1), planned: plannedAt(idx + 1) } : null;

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
  const tel = BRAND.dispatcherPhone.replace(/\s/g, '');
  const lateSms = `sms:${tel}?&body=${encodeURIComponent(`${formatId(a.id)}: ${n.lateMessage(delay)}`)}`;

  return (
    <div className="trip trip--nav" style={{ '--sheet-h': `${sheetH}px` } as CSSProperties}>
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
        <ol className="nav__stops">
          <li className="nav__stop" data-arriving={arriving || undefined}>
            <span className="nav__dot" aria-hidden="true" />
            <span className="nav__stop-name">{target}</span>
            <span className="nav__stop-time">{approach ? due : <Eta planned={plannedAt(idx)} delay={delay} />}</span>
          </li>
          {then && !approach && (
            <li className="nav__stop nav__stop--then">
              <span className="nav__dot" aria-hidden="true" />
              <span className="nav__stop-name">
                <span className="nav__then">{n.then}</span> {then.name}
              </span>
              <span className="nav__stop-time">
                <Eta planned={then.planned} delay={delay} />
              </span>
            </li>
          )}
        </ol>
      </div>

      <a className="nav__fab" href={`tel:${tel}`} aria-label={COPY.list.callDispatch}>
        <PhoneIcon />
      </a>

      <section
        className="nav__sheet"
        data-expanded={expanded}
        ref={sheetRef}
        style={{ '--top-h': `${topH}px` } as CSSProperties}
      >
        <SheetHandle expanded={expanded} onChange={setExpanded} labels={[COPY.trip.showMore, COPY.trip.showLess]} />
        <div className="nav__head">
          <IconButton label={COPY.detail.backToList} onClick={() => navigate({ name: 'list' })}>
            <BackIcon />
          </IconButton>
          <div className="nav__eta">
            {arriving ? (
              <span className="nav__eta-main">{n.arrivingShort}</span>
            ) : (
              <span className="nav__eta-main">
                {minutes !== null && <b>{minutes} min</b>}
                {g && (
                  <>
                    <span className="nav__eta-dot" data-late={delay > 0 || undefined} aria-hidden="true" />
                    {formatDistance(g.toStop)}
                  </>
                )}
              </span>
            )}
            <span className="nav__eta-sub">
              {approach ? n.toPickup : n.stopOf(idx + 1, a.itinerary.length)} · {n.arrive(due)}
            </span>
          </div>
          <span className="nav__late" data-on={delay > 0 || undefined}>
            {delay > 0 ? COPY.trip.late(delay) : COPY.trip.onTime}
          </span>
        </div>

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
            {delay >= LATE_PROMPT_MIN && (
              <a className="nav__prompt" href={lateSms}>
                {n.tellDispatch(delay)}
              </a>
            )}
            {action && a.status === 'in_progress' ? (
              atEnd ? (
                <HoldButton
                  hint={COPY.trip.holdHint}
                  onConfirm={() => {
                    // Trip done: back to Today, which confirms it and shows the break and the next trip.
                    advance(a);
                    markDone(a.bus.plate);
                    navigate({ name: 'list' });
                  }}
                >
                  {action}
                </HoldButton>
              ) : (
                // Completing is only possible at the drop-off.
                <Button variant="primary" disabled icon={<LockIcon />}>
                  {n.completeAt}
                </Button>
              )
            ) : (
              action && (
                <Button
                  variant="primary"
                  data-ready={arriving || undefined}
                  data-pulse={arriving || undefined}
                  onClick={() => advance(a)}
                >
                  {action}
                </Button>
              )
            )}
          </>
        )}

        {expanded && (
          <div className="nav__more">
            <TripDetails assignment={a} progress={progress} offset={schedule.offset} delay={delay} />
          </div>
        )}
      </section>
    </div>
  );
}
