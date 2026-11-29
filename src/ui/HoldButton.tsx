import { useRef, useState, type ReactNode } from 'react';
import { ArrowRightIcon } from './Icons';

const HOLD_MS = 700;

/**
 * Press-and-hold primary button for actions that are hard to take back
 * (completing a trip): a pocket tap or a gloved slip does not trigger it.
 * Keyboard activation confirms immediately.
 */
export function HoldButton({
  children,
  hint,
  onConfirm,
}: {
  children: ReactNode;
  hint: string;
  onConfirm: () => void;
}) {
  const timer = useRef<number | null>(null);
  const [holding, setHolding] = useState(false);

  const cancel = (): void => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    setHolding(false);
  };
  const start = (): void => {
    cancel();
    setHolding(true);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      setHolding(false);
      navigator.vibrate?.(30);
      onConfirm();
    }, HOLD_MS);
  };

  return (
    <button
      type="button"
      className="btn btn--primary btn--hold"
      data-holding={holding}
      aria-label={`${String(children)}. ${hint}`}
      onPointerDown={start}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => {
        if (e.detail === 0) onConfirm(); // keyboard
      }}
    >
      <span className="btn--hold__fill" aria-hidden="true" />
      <span className="btn__label">
        {children}
        <small>{hint}</small>
      </span>
      <span className="btn__end">
        <ArrowRightIcon />
      </span>
    </button>
  );
}
