import type { ReactNode } from 'react';
import type { AssignmentStatus } from '../domain/types';
import { STATUS_LABEL } from '../domain/status';

export type Tone = 'neutral' | 'accent' | 'ok' | 'alert';

export function Chip({
  tone = 'neutral',
  large = false,
  children,
}: {
  tone?: Tone;
  large?: boolean;
  children: ReactNode;
}) {
  return (
    <span className={large ? 'chip chip--lg' : 'chip'} data-tone={tone}>
      {children}
    </span>
  );
}

/** One mapping from status to colour, used everywhere. */
export function statusTone(status: AssignmentStatus): Tone {
  if (status === 'completed') return 'ok';
  if (status === 'not_started') return 'neutral';
  return 'accent';
}

export function StatusChip({
  status,
  cancelled,
  large,
}: {
  status: AssignmentStatus;
  cancelled?: boolean | undefined;
  large?: boolean;
}) {
  if (cancelled)
    return (
      <Chip tone="alert" large={large}>
        Cancelled
      </Chip>
    );
  return (
    <Chip tone={statusTone(status)} large={large}>
      {STATUS_LABEL[status]}
    </Chip>
  );
}

export function Plate({ children }: { children: ReactNode }) {
  return <span className="plate">{children}</span>;
}

export function PlusDay({ days = 1 }: { days?: number }) {
  return (
    <span className="plus-day" aria-label={`plus ${days} day`}>
      +{days}
    </span>
  );
}
