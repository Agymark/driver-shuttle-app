import { ACTION_LABEL, STATUS_LABEL, nextStatus } from '../domain/status';
import {
  durationMinutes,
  formatMinutes,
  itineraryDayOffsets,
  clockTimeAt,
  dateShort,
  wallParts,
} from '../domain/time';
import { DISPATCH_PHONE } from '../config';
import { useAssignmentActions } from '../hooks/useAssignmentActions';
import { navigate } from '../hooks/useRoute';
import { useStore } from '../state/store';
import { ChangeBanner } from '../ui/ChangeBanner';
import { BackIcon, NavIcon, PhoneIcon } from '../ui/Icons';
import { MenuButton } from '../ui/MenuSheet';
import { StatusStepper } from '../ui/StatusStepper';
import { crossesMidnight, endClock, mapsUrl, navTarget, startClock, typeLabel } from '../ui/view';

export function DetailScreen({ id }: { id: string }) {
  const { state, pending, schedule } = useStore();
  const { advance, undo, acknowledge } = useAssignmentActions();
  const a = state.assignments.find((x) => x.id === id);

  const back = (): void => navigate({ name: 'list' });

  if (!a) {
    return (
      <>
        <header className="topbar">
          <button type="button" className="icon-btn" aria-label="Back" onClick={back}><BackIcon /></button>
          <h1 className="topbar__title">Not found</h1>
        </header>
        <main className="scroll">
          <div className="empty">
            <h2>Assignment not found</h2>
            <p>It may have been removed by the dispatcher.</p>
            <button type="button" className="btn btn--primary" onClick={back}>Back to assignments</button>
          </div>
        </main>
      </>
    );
  }

  const change = pending.get(a.id);
  const action = ACTION_LABEL[a.status];
  const canAct = !a.cancelled && !change && nextStatus(a.status) !== null;
  const offsetDays = itineraryDayOffsets(a.itinerary);
  const startDate = wallParts(a.start.time).date;
  const endDate = wallParts(a.end.time).date;
  const history = a.statusHistory ?? [];
  const canUndo = history.length > 0 && !a.cancelled && !change;

  return (
    <>
      <header className="topbar">
        <button type="button" className="icon-btn" aria-label="Back to assignments" onClick={back}><BackIcon /></button>
        <h1 className="topbar__title">{a.id}</h1>
        <MenuButton />
      </header>
      <main className={`scroll ${canAct || canUndo ? 'scroll--with-bar' : ''}`}>
        {change && <ChangeBanner change={change} onAcknowledge={() => acknowledge(a)} />}

        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          <span className="pill">{a.cancelled ? 'Cancelled' : STATUS_LABEL[a.status]}</span>
          <span className="chip">{typeLabel(a)}</span>
          <span className="chip">{dateShort(startDate)}</span>
        </div>

        {!a.cancelled && <StatusStepper status={a.status} />}

        <section className="when" aria-label="Times and places">
          <div className="when__row">
            <div className="when__time">{startClock(a)}</div>
            <div>
              <p className="when__label">Start</p>
              <p className="when__place">{a.start.place}</p>
            </div>
          </div>
          <div className="when__row">
            <div className="when__time">
              {endClock(a)}
              {crossesMidnight(a) && <small>+1 day · {dateShort(endDate)}</small>}
            </div>
            <div>
              <p className="when__label">End · {formatMinutes(durationMinutes(a.start.time, a.end.time))}</p>
              <p className="when__place">{a.end.place}</p>
            </div>
          </div>
        </section>

        <div className="facts">
          <div className="fact">
            <span className="fact__label">Bus</span>
            <span><span className="plate">{a.bus.plate}</span></span>
            <span className="card__sub">{a.bus.seats} seats</span>
          </div>
          <div className="fact">
            <span className="fact__label">Passengers</span>
            <span className="fact__value mono">{a.passengers}</span>
          </div>
          <div className="fact fact--wide">
            <span className="fact__label">Client</span>
            <span className="fact__value">{a.client}</span>
          </div>
        </div>

        {a.notes && (
          <div className="note">
            <p className="fact__label">Dispatcher note</p>
            <p>{a.notes}</p>
          </div>
        )}

        <section aria-label="Itinerary">
          <h2 className="section-title" style={{ marginBottom: 10 }}>Itinerary</h2>
          <ol className="route">
            {a.itinerary.map((stop, i) => (
              <li className="route__stop" key={`${stop.time}-${stop.stop}-${i}`}>
                <span className="route__time">
                  {stop.time}
                  {(offsetDays[i] ?? 0) > 0 && <span className="badge-plus">+{offsetDays[i]}</span>}
                </span>
                <span className="route__rail"><span className="route__dot" /></span>
                <span className="route__name">{stop.stop}</span>
              </li>
            ))}
          </ol>
        </section>

        <div className="actions">
          <a className="btn" href={mapsUrl(navTarget(a))} target="_blank" rel="noreferrer">
            <NavIcon width={22} height={22} /> Navigate
          </a>
          <a className="btn" href={`tel:${DISPATCH_PHONE.replace(/\s/g, '')}`}>
            <PhoneIcon width={22} height={22} /> Dispatcher
          </a>
        </div>

        {history.length > 0 && (
          <section aria-label="Status history">
            <h2 className="section-title" style={{ marginBottom: 8 }}>Your progress</h2>
            <ul className="history">
              {history.map((h, i) => (
                <li key={`${h.status}-${i}`}>
                  <span>{STATUS_LABEL[h.status]}</span>
                  <span className="mono">{clockTimeAt(h.at, schedule.offset)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>

      {(canAct || canUndo) && (
        <div className="actionbar">
          {canAct && action && (
            <button type="button" className="btn btn--primary" onClick={() => advance(a)}>
              {action}
            </button>
          )}
          {canUndo && (
            <button type="button" className="actionbar__undo" onClick={() => undo(a)}>
              Undo last step
            </button>
          )}
        </div>
      )}
    </>
  );
}
