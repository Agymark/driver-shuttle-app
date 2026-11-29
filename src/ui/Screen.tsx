import type { ReactNode } from 'react';
import { BackIcon } from './Icons';
import { IconButton } from './Button';

interface ScreenProps {
  title: ReactNode;
  onBack?: () => void;
  backLabel?: string;
  actions?: ReactNode;
  /** Sticky area at the bottom for the main action. */
  bottomBar?: ReactNode;
  banner?: ReactNode;
  children: ReactNode;
}

/** Page shell: top bar, scrolling body, optional sticky bottom bar. */
export function Screen({ title, onBack, backLabel = 'Back', actions, bottomBar, banner, children }: ScreenProps) {
  return (
    <div className={bottomBar ? 'screen screen--has-bar' : 'screen'}>
      <header className="topbar">
        {onBack && (
          <IconButton label={backLabel} onClick={onBack}>
            <BackIcon />
          </IconButton>
        )}
        <h1 className="topbar__title display">{title}</h1>
        {actions}
      </header>
      {banner}
      <main className="screen__body">{children}</main>
      {bottomBar && <div className="bottombar">{bottomBar}</div>}
    </div>
  );
}

export function Section({ title, children, label }: { title?: string; label?: string; children: ReactNode }) {
  return (
    <section aria-label={label ?? title}>
      {title && <h2 className="section-title display">{title}</h2>}
      {children}
    </section>
  );
}
