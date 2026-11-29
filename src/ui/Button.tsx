import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'dark' | 'ghost' | 'quiet' | 'danger';

interface Common {
  variant?: Variant;
  block?: boolean;
  icon?: ReactNode;
  /** Icon after the label (e.g. an arrow on the primary action). */
  iconEnd?: ReactNode;
  children: ReactNode;
}

function classes(variant: Variant, block: boolean, extra?: string): string {
  return ['btn', variant !== 'secondary' && `btn--${variant}`, block && 'btn--block', extra]
    .filter(Boolean)
    .join(' ');
}

/** The only button in the app. Change its look in components.css (.btn*). */
export function Button({
  variant = 'secondary',
  block = false,
  icon,
  iconEnd,
  children,
  className,
  type = 'button',
  ...rest
}: Common & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type={type} className={classes(variant, block, className)} {...rest}>
      {icon}
      <span className="btn__label">{children}</span>
      {iconEnd && <span className="btn__end">{iconEnd}</span>}
    </button>
  );
}

/** Same look, rendered as a link (maps, tel:). */
export function LinkButton({
  variant = 'secondary',
  block = false,
  icon,
  iconEnd,
  children,
  className,
  ...rest
}: Common & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a className={classes(variant, block, className)} {...rest}>
      {icon}
      <span className="btn__label">{children}</span>
      {iconEnd && <span className="btn__end">{iconEnd}</span>}
    </a>
  );
}

export function IconButton({
  label,
  children,
  ...rest
}: { label: string; children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className="icon-btn" aria-label={label} title={label} {...rest}>
      {children}
    </button>
  );
}
