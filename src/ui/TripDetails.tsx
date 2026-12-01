import type { Assignment } from '../domain/types';
import type { JourneyProgress } from '../domain/journey';
import { STATUS_LABEL } from '../domain/status';
import { clockTimeAt, itineraryDayOffsets } from '../domain/time';
import { BRAND } from '../brand';
import { COPY } from '../content/copy';
import { LinkButton } from './Button';
import { PlusDay } from './Chip';
import { CheckIcon, PhoneIcon } from './Icons';
import { formatId } from './view';
import { Eta } from './Eta';

const t = COPY.detail;
const tr = COPY.trip;

/** Everything about a job that is not needed at a glance: stops, people, notes, messages, history. */
export function TripDetails({
  assignment: a,
  progress,
  offset,
  delay = 0,
}: {
  assignment: Assignment;
  progress: JourneyProgress;
  offset: number;
  /** Minutes behind schedule; upcoming stops show the estimate. */
  delay?: number;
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
                {state === 'done' ? stop.time : <Eta planned={stop.time} delay={delay} />}
                {(days[i] ?? 0) > 0 && <PlusDay days={days[i]} />}
              </span>
              <span className="stop__rail">
                <span className="stop__dot">{state === 'done' && <CheckIcon />}</span>
              </span>
              <span className="stop__name">
                {stop.stop}
                {state === 'next' && <span className="stop__tag">{COPY.journey.next}</span>}
              </span>
            </li>
          );
        })}
      </ol>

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

      <LinkButton href={`tel:${BRAND.dispatcherPhone.replace(/\s/g, '')}`} icon={<PhoneIcon />}>
        {t.call}
      </LinkButton>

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
