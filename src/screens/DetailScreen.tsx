import type { Assignment } from '../domain/types';
import { ACTION_LABEL, STATUS_LABEL, nextStatus } from '../domain/status';
import { journeyProgress, type JourneyProgress } from '../domain/journey';
import { clockTimeAt, dateShort, itineraryDayOffsets, wallParts } from '../domain/time';
import { BRAND } from '../brand';
import { COPY } from '../content/copy';
import { photoFor } from '../content/photos';
import { useAssignmentActions } from '../hooks/useAssignmentActions';
import { navigate } from '../hooks/useRoute';
import { useStore } from '../state/store';
import { Button, IconButton, LinkButton } from '../ui/Button';
import { ChangeBanner } from '../ui/ChangeBanner';
import { PlusDay } from '../ui/Chip';
import { ArrowRightIcon, BackIcon, CheckIcon, NavIcon, PhoneIcon } from '../ui/Icons';
import { Places } from '../ui/Journey';
import { Photo } from '../ui/Photo';
import { RouteMap } from '../ui/RouteMap';
import { Screen, Section } from '../ui/Screen';
import { StatusStepper } from '../ui/StatusStepper';
import { formatId, mapsUrl, navTarget, typeLabel } from '../ui/view';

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

  const bottomBar =
    canAct || canUndo ? (
      <>
        {canAct && <Button variant="primary" onClick={() => advance(a)} iconEnd={<ArrowRightIcon />}>{action}</Button>}
        {canUndo && <Button variant="quiet" onClick={() => undo(a)}>{t.undoLast}</Button>}
      </>
    ) : undefined;

  const header = (
    <Photo name={photoFor(a)} className="detail-head" shade="strong">
      <IconButton label={t.backToList} onClick={back}>
        <BackIcon />
      </IconButton>
      <span className="detail-head__text">
        <span className="detail-head__sub">{typeLabel(a)} · {dateShort(wallParts(a.start.time).date)}</span>
        <span className="detail-head__title display">{formatId(a.id)}</span>
      </span>
      <span className="hero__status">{a.cancelled ? t.cancelled : STATUS_LABEL[a.status]}</span>
    </Photo>
  );

  return (
    <Screen header={header} bottomBar={bottomBar}>
      {change && <ChangeBanner change={change} onAcknowledge={() => acknowledge(a)} />}

      {!a.cancelled && <StatusStepper status={a.status} />}

      <Places assignment={a} withTimes />

      <RouteMap seed={a.id} stops={a.itinerary} position={progress.position} nextIndex={progress.nextIndex} />

      <Section title={t.itinerary}>
        <StopList assignment={a} progress={progress} />
      </Section>

      <dl className="facts">
        <div><dt>{t.client}</dt><dd>{a.client}</dd></div>
        <div><dt>{j.bus}</dt><dd>{a.bus.plate} · {t.seats(a.bus.seats)}</dd></div>
        <div><dt>{j.pax}</dt><dd>{a.passengers}</dd></div>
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

function StopList({ assignment: a, progress }: { assignment: Assignment; progress: JourneyProgress }) {
  const days = itineraryDayOffsets(a.itinerary);
  return (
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
              {state === 'next' && <span className="stop__tag">{j.next}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
