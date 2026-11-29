import type { ReactNode } from 'react';
import type { Assignment } from '../domain/types';
import { COPY } from '../content/copy';
import { PlusDay } from './Chip';
import { FlagIcon, NavIcon, PinIcon } from './Icons';
import { crossesMidnight, endClock, mapsUrl, navTarget, startClock } from './view';

/** Pickup / drop-off block with icons and a round navigate button (home + detail). */
export function JourneyBlock({ assignment: a, navigable = true }: { assignment: Assignment; navigable?: boolean }) {
  return (
    <div className="journey">
      <div className="journey__row">
        <span className="journey__icon"><PinIcon /></span>
        <div className="journey__text">
          <span className="eyebrow">
            {COPY.journey.pickup} · <span className="mono">{startClock(a)}</span>
          </span>
          <span className="journey__place">{a.start.place}</span>
        </div>
      </div>
      <div className="journey__divider" />
      <div className="journey__row">
        <span className="journey__icon journey__icon--end"><FlagIcon /></span>
        <div className="journey__text">
          <span className="eyebrow">
            {COPY.journey.dropoff} · <span className="mono">{endClock(a)}</span>
            {crossesMidnight(a) && <PlusDay />}
          </span>
          <span className="journey__place">{a.end.place}</span>
        </div>
      </div>
      {navigable && (
        <a
          className="journey__fab"
          href={mapsUrl(navTarget(a))}
          target="_blank"
          rel="noreferrer"
          aria-label={`${COPY.detail.navigate} to ${navTarget(a)}`}
        >
          <NavIcon />
        </a>
      )}
    </div>
  );
}

export interface TileItem {
  icon: ReactNode;
  label: string;
  value: ReactNode;
}

/** Row of small labelled tiles (date / bus / passengers). */
export function Tiles({ items }: { items: TileItem[] }) {
  return (
    <div className="tiles" style={{ gridTemplateColumns: `repeat(${items.length}, 1fr)` }}>
      {items.map((item) => (
        <div className="tile" key={item.label}>
          <span className="tile__label">
            {item.icon}
            {item.label}
          </span>
          <span className="tile__value">{item.value}</span>
        </div>
      ))}
    </div>
  );
}

export interface QuickAction {
  icon: ReactNode;
  label: string;
  href?: string;
  onClick?: () => void;
  external?: boolean;
}

/** Icon shortcuts row ("Quick access"). */
export function QuickActions({ items }: { items: QuickAction[] }) {
  return (
    <div className="quick" style={{ gridTemplateColumns: `repeat(${items.length}, 1fr)` }}>
      {items.map((item) =>
        item.href ? (
          <a
            key={item.label}
            className="quick__item"
            href={item.href}
            {...(item.external ? { target: '_blank', rel: 'noreferrer' } : {})}
          >
            <span className="quick__icon">{item.icon}</span>
            {item.label}
          </a>
        ) : (
          <button key={item.label} type="button" className="quick__item" onClick={item.onClick}>
            <span className="quick__icon">{item.icon}</span>
            {item.label}
          </button>
        ),
      )}
    </div>
  );
}
