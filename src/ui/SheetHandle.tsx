import { useRef, type PointerEvent } from 'react';

/** Tap to toggle, or drag up/down to expand/collapse a bottom sheet. */
export function SheetHandle({
  expanded,
  onChange,
  labels,
}: {
  expanded: boolean;
  onChange: (open: boolean) => void;
  labels: readonly [collapsed: string, expanded: string];
}) {
  const startY = useRef<number | null>(null);
  const moved = useRef(false);

  const down = (e: PointerEvent<HTMLButtonElement>): void => {
    startY.current = e.clientY;
    moved.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent<HTMLButtonElement>): void => {
    if (startY.current === null) return;
    const dy = e.clientY - startY.current;
    if (Math.abs(dy) < 30) return;
    moved.current = true;
    onChange(dy < 0);
    startY.current = null;
  };
  const stop = (): void => {
    startY.current = null;
  };

  return (
    <button
      type="button"
      className="trip__handle"
      aria-expanded={expanded}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={stop}
      onPointerCancel={() => {
        stop();
        moved.current = false;
      }}
      onClick={() => {
        if (!moved.current) onChange(!expanded);
        moved.current = false;
      }}
    >
      <span className="trip__grip" />
      {expanded ? labels[1] : labels[0]}
    </button>
  );
}
