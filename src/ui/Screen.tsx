import type { ReactNode } from 'react';
import { BackIcon } from './Icons';
import { IconButton } from './Button';

interface ScreenProps {
  /** Omit for screens that draw their own header. */
  title?: ReactNode;
  onBack?: () => void;
  backLabel?: string;
  actions?: ReactNode;
  /** Custom header content (replaces the standard top bar). */
  header?: ReactNode;
  /** Sticky area at the bottom for the main action. */
  bottomBar?: ReactNode;
  /** Fixed navigation under the scrolling body (tab bar). */
  footer?: ReactNode;
  banner?: ReactNode;
  children: ReactNode;
}

/** Page shell: header, scrolling body, optional sticky action bar or tab bar. */
export function Screen({
  title,
  onBack,
  backLabel = 'Back',
  actions,
  header,
  bottomBar,
  footer,
  banner,
  children,
}: ScreenProps) {
  return (
    <div className={bottomBar ? 'screen screen--has-bar' : 'screen'}>
      {header ?? (
        <header className="topbar">
          {onBack && (
            <IconButton label={backLabel} onClick={onBack}>
              <BackIcon />
            </IconButton>
          )}
          <h1 className="topbar__title display">{title}</h1>
          {actions}
        </header>
      )}
      {banner}
      <main className="screen__body">{children}</main>
      {bottomBar && <div className="bottombar">{bottomBar}</div>}
      {footer}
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
