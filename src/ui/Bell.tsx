import { useEffect, useState } from 'react';
import { COPY } from '../content/copy';
import { useAlerts } from '../hooks/useAlerts';
import { BellIcon } from './Icons';

/** Notification bell with a small dropdown. `onDark` for use over photos/maps. */
export function Bell() {
  const alerts = useAlerts();
  const [open, setOpen] = useState(false);
  const urgent = alerts.filter((a) => a.tone === 'alert').length;

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const label = alerts.length > 0 ? `${COPY.alerts.title}: ${alerts.length}` : COPY.alerts.title;

  return (
    <div className="bell">
      <button
        type="button"
        className="icon-btn bell__btn"
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <BellIcon />
        {alerts.length > 0 && (
          <span className="bell__badge" data-tone={urgent > 0 ? 'alert' : 'info'}>
            {alerts.length}
          </span>
        )}
      </button>
      {open && (
        <>
          <button
            type="button"
            className="bell__dismiss"
            aria-label="Close"
            tabIndex={-1}
            onClick={() => setOpen(false)}
          />
          <div className="bell__panel" role="dialog" aria-label={COPY.alerts.title}>
            <p className="bell__title">{COPY.alerts.title}</p>
            {alerts.length === 0 ? (
              <p className="dim bell__empty">{COPY.alerts.none}</p>
            ) : (
              <ul className="bell__list">
                {alerts.map((a) => (
                  <li key={a.id}>
                    <a className="bell__item" data-tone={a.tone} href={a.href} onClick={() => setOpen(false)}>
                      <span className="bell__item-title">{a.title}</span>
                      <span className="bell__item-body">{a.body}</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
