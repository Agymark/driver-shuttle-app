import type { PendingChange } from '../domain/changes';
import { CheckIcon } from './Icons';

interface Props {
  change: PendingChange;
  onAcknowledge: () => void;
}

export function ChangeBanner({ change, onAcknowledge }: Props) {
  const title =
    change.kind === 'new'
      ? 'New assignment'
      : change.kind === 'cancelled'
        ? 'Assignment cancelled'
        : 'Dispatcher changed this job';

  return (
    <section className="banner" data-tone={change.kind === 'cancelled' ? 'alert' : 'signal'} aria-label={title}>
      <h2 className="banner__title">{title}</h2>
      {change.kind !== 'new' && (
        <ul className="changes">
          {change.changes.map((c) => (
            <li key={c.field}>
              <span className="change__label">{c.label}</span>
              <div>
                <span className="change__from">{c.from}</span>
                <span className="change__to">{c.to}</span>
                {c.detail && <span className="change__detail">{c.detail}</span>}
              </div>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="btn btn--primary" onClick={onAcknowledge}>
        <CheckIcon width={26} height={26} /> Got it
      </button>
    </section>
  );
}
