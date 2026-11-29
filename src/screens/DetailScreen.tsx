import type { Assignment } from '../domain/types';
import { ACTION_LABEL, STATUS_LABEL, nextStatus } from '../domain/status';
import { journeyProgress, type JourneyProgress } from '../domain/journey';
import { clockTimeAt, dateShort, durationMinutes, formatMinutes, itineraryDayOffsets, wallParts } from '../domain/time';
import { BRAND } from '../brand';
import { COPY } from '../content/copy';
import { useAssignmentActions } from '../hooks/useAssignmentActions';
import { navigate } from '../hooks/useRoute';
import { useStore } from '../state/store';
import { Button, LinkButton } from '../ui/Button';
import { ChangeBanner } from '../ui/ChangeBanner';
import { Chip, Plate, PlusDay, StatusChip } from '../ui/Chip';
import { ArrowRightIcon, BusIcon, CheckIcon, NavIcon, PhoneIcon, UsersIcon } from '../ui/Icons';
import { JourneyBlock, Tiles } from '../ui/Journey';
import { MenuButton } from '../ui/MenuSheet';
import { RouteMap } from '../ui/RouteMap';
import { Screen, Section } from '../ui/Screen';
import { StatusStepper } from '../ui/StatusStepper';
import { endClock, formatId, mapsUrl, navTarget, startClock, typeLabel } from '../ui/view';

const t = COPY.detail;
const j = COPY.journey;

export function DetailScreen({ id }: { id: string }) {
  const { state, pending, schedule, now } = useStore();
  const { advance, undo, acknowledge } = useAssignmentActions();
  const a = state.assignments.find((x) => x.id === id);
  const back = (): void => navigate({ name: 'list' });

  if (!a) {
    return (
      <Screen title={formatId(id)} onBack={back} backLabel={t.backToList}>
        <div className="empty">
          <h2 className="empty__title display">{t.notFoundTitle}</h2>
          <p>{t.notFoundBody}</p>
          <Button variant="primary" onClick={back}>{t.backToList}</Button>
        </div>
      </Screen>
    );
  }

  const change = pending.get(a.id);
  const action = ACTION_LABEL[a.status];
  const locked = !!a.cancelled || !!change;
  const canAct = !locked && nextStatus(a.status) !== null && action !== null;
  const history = a.statusHistory ?? [];
  const canUndo = !locked && history.length > 0;
  const progress = journeyProgress(a, now);
  const startDate = wallParts(a.start.time).date;

  const bottomBar =
    canAct || canUndo ? (
      <>
        {canAct && <Button variant="primary" onClick={() => advance(a)} iconEnd={<ArrowRightIcon />}>{action}</Button>}
        {canUndo && <Button variant="quiet" onClick={() => undo(a)}>{t.undoLast}</Button>}
      </>
    ) : undefined;

  return (
    <Screen title={formatId(a.id)} onBack={back} backLabel={t.backToList} actions={<MenuButton />} bottomBar={bottomBar}>
      {change && <ChangeBanner change={change} onAcknowledge={() => acknowledge(a)} />}

      <div className="row">
        <StatusChip status={a.status} cancelled={a.cancelled} large />
        <Chip>{typeLabel(a)}</Chip>
        <Chip>{dateShort(startDate)}</Chip>
      </div>

      <RouteMap seed={a.id} stops={a.itinerary} position={progress.position} nextIndex={progress.nextIndex}>
        <ProgressCard assignment={a} progress={progress} />
      </RouteMap>

      {!a.cancelled && <StatusStepper status={a.status} />}

      <JourneyBlock assignment={a} />

      <Tiles
        items={[
          { icon: <BusIcon />, label: j.bus, value: <Plate>{a.bus.plate}</Plate> },
          { icon: <UsersIcon />, label: j.pax, value: <span className="mono">{a.passengers}</span> },
          { icon: <UsersIcon />, label: j.seats, value: <span className="mono">{a.bus.seats}</span> },
        ]}
      />

      <div className="panel">
        <span className="eyebrow">{t.client}</span>
        <span className="panel__value">{a.client}</span>
      </div>

      {a.notes && (
        <div className="note">
          <p className="eyebrow">{t.note}</p>
          <p>{a.notes}</p>
        </div>
      )}

      <Section title={t.itinerary}>
        <StopList assignment={a} progress={progress} />
      </Section>

      <div className="grid-2">
        <LinkButton variant="dark" href={mapsUrl(navTarget(a))} target="_blank" rel="noreferrer" icon={<NavIcon />}>
          {t.navigate}
        </LinkButton>
        <LinkButton variant="dark" href={`tel:${BRAND.dispatcherPhone.replace(/\s/g, '')}`} icon={<PhoneIcon />}>
          {t.call}
        </LinkButton>
      </div>

      {history.length > 0 && (
        <Section title={t.progress}>
          <ul className="history">
            {history.map((h, i) => (
              <li key={`${h.status}-${i}`}>
                <span>{STATUS_LABEL[h.status]}</span>
                <span className="mono">{clockTimeAt(h.at, schedule.offset)}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </Screen>
  );
}

function ProgressCard({ assignment: a, progress }: { assignment: Assignment; progress: JourneyProgress }) {
  const pct = progress.total > 1 ? Math.round((progress.position / (progress.total - 1)) * 100) : 0;
  const next = progress.nextIndex !== null ? a.itinerary[progress.nextIndex] : undefined;
  return (
    <div className="progress glass">
      <div className="progress__head">
        <span className="progress__title">{j.progress}</span>
        <span className="dim">{j.stopsOf(progress.passed, progress.total)}</span>
      </div>
      <div className="progress__bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={j.progress}>
        <span style={{ width: `${pct}%` }} />
      </div>
      <div className="progress__foot">
        <div>
          <span className="eyebrow">{next ? `${j.next} · ${next.stop}` : j.done}</span>
          <span className="progress__big mono">{next ? next.time : endClock(a)}</span>
        </div>
        <div className="progress__right">
          <span className="eyebrow">{startClock(a)} → {endClock(a)}</span>
          <span className="progress__big mono">{formatMinutes(durationMinutes(a.start.time, a.end.time))}</span>
        </div>
      </div>
    </div>
  );
}

function StopList({ assignment: a, progress }: { assignment: Assignment; progress: JourneyProgress }) {
  const days = itineraryDayOffsets(a.itinerary);
  const last = a.itinerary.length - 1;
  return (
    <ol className="stops">
      {a.itinerary.map((stop, i) => {
        const state = i < progress.passed ? 'done' : i === progress.nextIndex ? 'next' : 'todo';
        const tag = i === 0 ? j.pickup : i === last ? j.dropoff : null;
        return (
          <li className="stop" data-state={state} key={`${stop.time}-${stop.stop}-${i}`}>
            <span className="stop__time mono">
              {stop.time}
              {(days[i] ?? 0) > 0 && <PlusDay days={days[i]} />}
            </span>
            <span className="stop__rail">
              <span className="stop__dot">{state === 'done' && <CheckIcon />}</span>
            </span>
            <span className="stop__body">
              <span className="stop__name">{stop.stop}</span>
              {(tag || state === 'next') && (
                <span className="stop__tags">
                  {state === 'next' && <span className="stop__tag stop__tag--next">{j.next}</span>}
                  {tag && <span className="stop__tag">{tag}</span>}
                </span>
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
