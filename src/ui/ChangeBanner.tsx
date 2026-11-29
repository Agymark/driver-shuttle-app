import type { PendingChange } from '../domain/changes';
import { COPY } from '../content/copy';
import { Button } from './Button';
import { CheckIcon } from './Icons';

/** Before/after of a dispatcher change. The acknowledge action lives where the main button is. */
export function ChangeBanner({ change, onAcknowledge }: { change: PendingChange; onAcknowledge?: () => void }) {
  const title =
    change.kind === 'new'
      ? COPY.change.newTitle
      : change.kind === 'cancelled'
        ? COPY.change.cancelledTitle
        : COPY.change.changedTitle;

  return (
    <section
      className="banner"
      data-tone={change.kind === 'cancelled' ? 'alert' : 'accent'}
      aria-label={title}
      aria-live="polite"
    >
      <h2 className="banner__title display">{title}</h2>
      {change.kind !== 'new' && (
        <ul className="diff">
          {change.changes.map((c) => (
            <li key={c.field}>
              <span className="eyebrow">{c.label}</span>
              <div>
                <span className="diff__from">{c.from}</span>
                <span className="diff__to">{c.to}</span>
                {c.detail && <span className="diff__detail">{c.detail}</span>}
              </div>
            </li>
          ))}
        </ul>
      )}
      {onAcknowledge && (
        <Button variant="primary" icon={<CheckIcon />} onClick={onAcknowledge}>
          {COPY.change.acknowledge}
        </Button>
      )}
    </section>
  );
}
