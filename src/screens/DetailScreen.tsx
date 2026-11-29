import { ACTION_LABEL, STATUS_LABEL, nextStatus } from '../domain/status';
import { clockTimeAt, dateShort, durationMinutes, formatMinutes, itineraryDayOffsets, wallParts } from '../domain/time';
import { BRAND } from '../brand';
import { COPY } from '../content/copy';
import { useAssignmentActions } from '../hooks/useAssignmentActions';
import { navigate } from '../hooks/useRoute';
import { useStore } from '../state/store';
import { Button, LinkButton } from '../ui/Button';
import { ChangeBanner } from '../ui/ChangeBanner';
import { Chip, Plate, PlusDay, StatusChip } from '../ui/Chip';
import { NavIcon, PhoneIcon } from '../ui/Icons';
import { MenuButton } from '../ui/MenuSheet';
import { Screen, Section } from '../ui/Screen';
import { StatusStepper } from '../ui/StatusStepper';
import { crossesMidnight, endClock, formatId, mapsUrl, navTarget, startClock, typeLabel } from '../ui/view';

const t = COPY.detail;

export function DetailScreen({ id }: { id: string }) {
  const { state, pending, schedule } = useStore();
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
  const dayOffsets = itineraryDayOffsets(a.itinerary);
  const startDate = wallParts(a.start.time).date;
  const endDate = wallParts(a.end.time).date;

  const bottomBar =
    canAct || canUndo ? (
      <>
        {canAct && <Button variant="primary" onClick={() => advance(a)}>{action}</Button>}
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

      {!a.cancelled && <StatusStepper status={a.status} />}

      <section className="when" aria-label={`${t.start} / ${t.end}`}>
        <div className="when__row">
          <div className="when__time">{startClock(a)}</div>
          <div>
            <p className="eyebrow">{t.start}</p>
            <p className="when__place">{a.start.place}</p>
          </div>
        </div>
        <div className="when__row">
          <div className="when__time">
            {endClock(a)}
            {crossesMidnight(a) && <span className="when__day">+1 · {dateShort(endDate)}</span>}
          </div>
          <div>
            <p className="eyebrow">
              {t.end} · {formatMinutes(durationMinutes(a.start.time, a.end.time))}
            </p>
            <p className="when__place">{a.end.place}</p>
          </div>
        </div>
      </section>

      <div className="facts">
        <div className="fact">
          <span className="eyebrow">{t.bus}</span>
          <span><Plate>{a.bus.plate}</Plate></span>
          <span className="dim">{t.seats(a.bus.seats)}</span>
        </div>
        <div className="fact">
          <span className="eyebrow">{t.passengers}</span>
          <span className="fact__value mono">{a.passengers}</span>
        </div>
        <div className="fact fact--wide">
          <span className="eyebrow">{t.client}</span>
          <span className="fact__value">{a.client}</span>
        </div>
      </div>

      {a.notes && (
        <div className="note">
          <p className="eyebrow">{t.note}</p>
          <p>{a.notes}</p>
        </div>
      )}

      <Section title={t.itinerary}>
        <ol className="route">
          {a.itinerary.map((stop, i) => (
            <li className="route__stop" key={`${stop.time}-${stop.stop}-${i}`}>
              <span className="route__time">
                {stop.time}
                {(dayOffsets[i] ?? 0) > 0 && <PlusDay days={dayOffsets[i]} />}
              </span>
              <span className="route__rail"><span className="route__dot" /></span>
              <span className="route__name">{stop.stop}</span>
            </li>
          ))}
        </ol>
      </Section>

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
