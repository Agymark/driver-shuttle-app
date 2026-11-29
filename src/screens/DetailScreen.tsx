import { useRef, useState, type PointerEvent } from 'react';
import { useWakeLock } from '../hooks/useWakeLock';
import { HoldButton } from '../ui/HoldButton';
import { isInFlight } from '../domain/status';
import { locate } from '../data/places';
import type { Assignment } from '../domain/types';
import { ACTION_LABEL, STATUS_LABEL, nextStatus } from '../domain/status';
import { journeyProgress, type JourneyProgress } from '../domain/journey';
import { leaveByMs, punctuality } from '../domain/punctuality';
import { clockTimeAt, dateShort, durationMinutes, formatMinutes, itineraryDayOffsets, wallParts } from '../domain/time';
import { BRAND } from '../brand';
import { COPY } from '../content/copy';
import { trafficFor } from '../data/traffic';
import { useAssignmentActions } from '../hooks/useAssignmentActions';
import { navigate } from '../hooks/useRoute';
import { useStore } from '../state/store';
import { Bell } from '../ui/Bell';
import { Countdown } from '../ui/Countdown';
import { Button, IconButton, LinkButton } from '../ui/Button';
import { ChangeBanner } from '../ui/ChangeBanner';
import { PlusDay } from '../ui/Chip';
import { ArrowRightIcon, BackIcon, CheckIcon, NavIcon, PhoneIcon } from '../ui/Icons';
import { Places } from '../ui/Places';
import { MapView } from '../ui/map';
import { useHeight } from '../hooks/useHeight';
import { Screen } from '../ui/Screen';
import { StatusStepper } from '../ui/StatusStepper';
import { StopProgress } from '../ui/StopProgress';
import { formatId, mapsUrl, navTarget } from '../ui/view';

const t = COPY.detail;
const UNDO_WINDOW_MS = 2 * 60_000;
const tr = COPY.trip;

/**
 * Live trip view: the map fills the screen; a glass panel on top says where
 * the driver stands (status, stops left, delay, traffic); a glass sheet at the
 * bottom holds the next stop and the one action. Tap the handle for details.
 */
export function DetailScreen({ id }: { id: string }) {
  const { state, pending, schedule, now } = useStore();
  const { advance, undo, acknowledge } = useAssignmentActions();
  const [expanded, setExpanded] = useState(false);
  const overlayRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLElement>(null);
  const overlayH = useHeight(overlayRef);
  // Fit the route above the collapsed sheet; expanding it does not re-zoom the map.
  const sheetH = useHeight(sheetRef, expanded);
  const a = state.assignments.find((x) => x.id === id);
  useWakeLock(!!a && isInFlight(a.status));
  const back = (): void => navigate({ name: 'list' });

  if (!a) {
    return (
      <Screen title={formatId(id)} onBack={back} backLabel={t.backToList}>
        <div className="empty">
          <h2 className="empty__title display">{t.notFoundTitle}</h2>
          <p>{t.notFoundBody}</p>
          <Button variant="primary" onClick={back}>
            {t.backToList}
          </Button>
        </div>
      </Screen>
    );
  }

  const change = pending.get(a.id);
  const action = ACTION_LABEL[a.status];
  // A pending change blocks the next step, except finishing a trip already under way.
  const locked = !!a.cancelled || (!!change && a.status !== 'in_progress');
  const canAct = !locked && nextStatus(a.status) !== null && action !== null;
  const history = a.statusHistory ?? [];
  // Undo is for a mis-tap: only shortly after the last step, so the record stays trustworthy.
  const lastTap = history.length > 0 ? Date.parse(history[history.length - 1]!.at) : 0;
  const canUndo = !a.cancelled && !change && history.length > 0 && now - lastTap < UNDO_WINDOW_MS;
  const progress = journeyProgress(a, now);
  const p = punctuality(a, now);
  const veryLate =
    !a.cancelled && p.kind === 'late' && p.minutes >= 30 && (a.status === 'not_started' || a.status === 'on_the_way');

  return (
    <div className="trip">
      <MapView
        mode="fill"
        stops={a.itinerary}
        position={progress.position}
        nextIndex={progress.nextIndex}
        passed={progress.passed}
        padTop={overlayH + 10}
        padBottom={sheetH}
      />

      <div className="trip__overlay" ref={overlayRef}>
        <header className="trip__top glass">
          <div className="trip__bar">
            <IconButton label={t.backToList} onClick={back}>
              <BackIcon />
            </IconButton>
            <div className="trip__title">
              <span className="trip__id display">{formatId(a.id)}</span>
              <span className="trip__sub">
                {a.bus.plate} · {a.passengers} pax · {dateShort(wallParts(a.start.time).date)}
              </span>
            </div>
            <Bell />
          </div>
          {!a.cancelled && <StatusStepper status={a.status} />}
          <TripFacts assignment={a} progress={progress} now={now} offset={schedule.offset} />
        </header>

        {change && (
          <button type="button" className="trip__strip" onClick={() => setExpanded(true)}>
            <span className="trip__strip-dot" aria-hidden="true" />
            <span className="trip__strip-text">
              <strong>{tr.changeStrip}</strong>
              {change.kind === 'changed' && <span>{change.changes.map((c) => c.label).join(', ')}</span>}
            </span>
            <span className="trip__strip-cta">{tr.review}</span>
          </button>
        )}
      </div>

      <section className="trip__sheet glass" data-expanded={expanded} ref={sheetRef}>
        <SheetHandle expanded={expanded} onChange={setExpanded} />

        <div className="trip__scroll">
          {change && <ChangeBanner change={change} onAcknowledge={() => acknowledge(a)} />}
          {veryLate && (
            <div className="late-help" role="alert">
              <div>
                <strong>{tr.veryLateTitle(formatMinutes(p.minutes))}</strong>
                <span>{tr.veryLateBody}</span>
              </div>
              <LinkButton
                variant="danger"
                href={`tel:${BRAND.dispatcherPhone.replace(/\s/g, '')}`}
                icon={<PhoneIcon />}
              >
                {t.call}
              </LinkButton>
            </div>
          )}
          <StopProgress stops={a.itinerary} progress={progress} />
          <NextStop assignment={a} progress={progress} />
          {a.status === 'completed' && <NextJob current={a} next={schedule.nextUp} />}
          {expanded && <TripDetails assignment={a} progress={progress} offset={schedule.offset} />}
        </div>

        {(canAct || canUndo) && (
          <div className="trip__actions">
            {canAct && a.status === 'in_progress' && (
              <HoldButton hint={tr.holdHint} onConfirm={() => advance(a)}>
                {action}
              </HoldButton>
            )}
            {canAct && a.status !== 'in_progress' && (
              <Button variant="primary" onClick={() => advance(a)} iconEnd={<ArrowRightIcon />}>
                {action}
              </Button>
            )}
            {canUndo && (
              <Button variant="quiet" onClick={() => undo(a)}>
                {t.undoLast}
              </Button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

/** Small status chips on the top panel; they change with the trip phase. */
function TripFacts({
  assignment: a,
  progress,
  now,
  offset,
}: {
  assignment: Assignment;
  progress: JourneyProgress;
  now: number;
  offset: number;
}) {
  const p = punctuality(a, now);
  const traffic = trafficFor(a);
  const hhmm = (ms: number): string => clockTimeAt(new Date(ms).toISOString(), offset);
  const chips: { key: string; text: string; tone?: 'alert' | 'ok' }[] = [];

  if (a.cancelled) {
    chips.push({ key: 'c', text: t.cancelled, tone: 'alert' });
  } else if (a.status === 'completed') {
    chips.push({ key: 'done', text: tr.finished, tone: 'ok' });
  } else if (a.status === 'not_started') {
    const leave = leaveByMs(a, BRAND.departureLeadMin, 0);
    if (p.kind === 'late')
      chips.push({
        key: 'late',
        text: tr.late(p.minutes >= 60 ? formatMinutes(p.minutes).replace(' min', 'm') : p.minutes),
        tone: 'alert',
      });
    else
      chips.push({
        key: 'leave',
        text: now >= leave ? tr.leaveNow : tr.leaveBy(hhmm(leave)),
        ...(now >= leave ? { tone: 'alert' as const } : {}),
      });
    chips.push({
      key: 'stops',
      text: `${tr.stops(progress.total)} · ${formatMinutes(durationMinutes(a.start.time, a.end.time))}`,
    });
    chips.push({
      key: 'traffic',
      text: `${tr.traffic[traffic.level]} ${traffic.extraMin > 0 ? tr.trafficExtra(traffic.extraMin) : ''}`.trim(),
    });
  } else {
    chips.push({
      key: 'p',
      text: p.kind === 'late' ? tr.late(p.minutes) : tr.onTime,
      tone: p.kind === 'late' ? 'alert' : 'ok',
    });
    chips.push({ key: 'left', text: tr.stopsLeft(progress.total - progress.passed) });
    if (p.etaMs !== null) chips.push({ key: 'eta', text: tr.eta(hhmm(p.etaMs)) });
  }

  return (
    <ul className="trip__chips">
      {chips.map((c) => (
        <li key={c.key} className="trip__chip" data-tone={c.tone}>
          {c.text}
        </li>
      ))}
    </ul>
  );
}

function NextStop({ assignment: a, progress }: { assignment: Assignment; progress: JourneyProgress }) {
  const next = progress.nextIndex !== null ? a.itinerary[progress.nextIndex] : undefined;
  if (!next) {
    if (a.status !== 'completed') {
      return (
        <div className="next">
          <span className="eyebrow">{a.status === 'arrived_at_pickup' ? tr.atPickup : tr.nextStop}</span>
          <span className="next__name">{a.status === 'in_progress' ? a.end.place : a.start.place}</span>
        </div>
      );
    }
    return (
      <div className="next">
        <span className="eyebrow">{tr.finished}</span>
        <span className="next__name">{a.end.place}</span>
      </div>
    );
  }
  const label = a.status === 'arrived_at_pickup' ? tr.atPickup : tr.nextStop;
  const place =
    progress.nextIndex === 0 ? a.start.place : progress.nextIndex === a.itinerary.length - 1 ? a.end.place : next.stop;
  return (
    <div className="next">
      <span className="eyebrow">{label}</span>
      <div className="next__row">
        <span className="next__name">{a.status === 'arrived_at_pickup' ? a.start.place : place}</span>
        <span className="next__time mono">{a.status === 'arrived_at_pickup' ? a.itinerary[0]?.time : next.time}</span>
      </div>
    </div>
  );
}

function TripDetails({
  assignment: a,
  progress,
  offset,
}: {
  assignment: Assignment;
  progress: JourneyProgress;
  offset: number;
}) {
  const days = itineraryDayOffsets(a.itinerary);
  const history = a.statusHistory ?? [];
  return (
    <div className="trip__details">
      <ol className="stops">
        {a.itinerary.map((stop, i) => {
          const state = i < progress.passed ? 'done' : i === progress.nextIndex ? 'next' : 'todo';
          return (
            <li className="stop" data-state={state} key={`${stop.time}-${stop.stop}-${i}`}>
              <span className="stop__time mono">
                {stop.time}
                {(days[i] ?? 0) > 0 && <PlusDay days={days[i]} />}
              </span>
              <span className="stop__rail">
                <span className="stop__dot">{state === 'done' && <CheckIcon />}</span>
              </span>
              <span className="stop__name">
                {stop.stop}
                {state === 'next' && <span className="stop__tag">{COPY.journey.next}</span>}
              </span>
              {state !== 'done' && locate(stop.stop) && (
                <a
                  className="stop__nav"
                  href={mapsUrl(locate(stop.stop)!.join(','))}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`${t.navigate}: ${stop.stop}`}
                >
                  <NavIcon />
                </a>
              )}
            </li>
          );
        })}
      </ol>

      <Places assignment={a} withTimes />

      <dl className="facts">
        <div>
          <dt>{t.client}</dt>
          <dd>{a.client}</dd>
        </div>
        <div>
          <dt>{COPY.journey.bus}</dt>
          <dd>
            {a.bus.plate} · {t.seats(a.bus.seats)}
          </dd>
        </div>
        <div>
          <dt>{COPY.journey.pax}</dt>
          <dd>{a.passengers}</dd>
        </div>
      </dl>

      {a.notes && (
        <div className="note">
          <p className="eyebrow">{t.note}</p>
          <p>{a.notes}</p>
        </div>
      )}

      <div className="grid-2">
        <LinkButton href={mapsUrl(navTarget(a))} target="_blank" rel="noreferrer" icon={<NavIcon />}>
          {t.navigate}
        </LinkButton>
        <LinkButton href={`tel:${BRAND.dispatcherPhone.replace(/\s/g, '')}`} icon={<PhoneIcon />}>
          {t.call}
        </LinkButton>
      </div>

      <div>
        <h2 className="section-title display">{tr.quickMessage}</h2>
        <div className="presets">
          {tr.presets.map((text) => (
            <a
              key={text}
              className="preset"
              href={`sms:${BRAND.dispatcherPhone.replace(/\s/g, '')}?&body=${encodeURIComponent(`${formatId(a.id)}: ${text}`)}`}
            >
              {text}
            </a>
          ))}
        </div>
      </div>

      {history.length > 0 && (
        <div>
          <h2 className="section-title display">{t.progress}</h2>
          <ul className="history">
            {history.map((h, i) => (
              <li key={`${h.status}-${i}`}>
                <span>{STATUS_LABEL[h.status]}</span>
                <span className="mono">{clockTimeAt(h.at, offset)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Tap to toggle, or drag up/down to expand/collapse the sheet. */
function SheetHandle({ expanded, onChange }: { expanded: boolean; onChange: (open: boolean) => void }) {
  const startY = useRef<number | null>(null);
  const moved = useRef(false);

  const down = (e: PointerEvent<HTMLButtonElement>): void => {
    startY.current = e.clientY;
    moved.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent<HTMLButtonElement>): void => {
    if (startY.current === null) return;
    const dy = e.clientY - startY.current;
    if (Math.abs(dy) < 30) return;
    moved.current = true;
    onChange(dy < 0);
    startY.current = null;
  };
  const up = (): void => {
    startY.current = null;
  };
  const cancelDrag = (): void => {
    startY.current = null;
    moved.current = false;
  };

  return (
    <button
      type="button"
      className="trip__handle"
      aria-expanded={expanded}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={cancelDrag}
      onClick={() => {
        if (!moved.current) onChange(!expanded);
        moved.current = false;
      }}
    >
      <span className="trip__grip" />
      {expanded ? tr.showLess : tr.showMore}
    </button>
  );
}

/** After the drop-off: break countdown and a shortcut to the next job's map. */
function NextJob({ current, next }: { current: Assignment; next: Assignment | null }) {
  if (!next || next.id === current.id) return <p className="dim">{tr.noNext}</p>;
  return (
    <div className="nextjob">
      <span className="eyebrow">
        {tr.nextJob} · {formatId(next.id)}
      </span>
      <p className="nextjob__route">
        {next.start.place} <span className="dim">→ {next.end.place}</span>
      </p>
      <Countdown assignment={next} />
      <Button variant="primary" onClick={() => navigate({ name: 'detail', id: next.id })} iconEnd={<ArrowRightIcon />}>
        {tr.goNext}
      </Button>
    </div>
  );
}
