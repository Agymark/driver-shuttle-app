import { STATUSES, type AssignmentStatus } from '../domain/types';
import { STATUS_LABEL, statusIndex } from '../domain/status';

/**
 * Five-segment progress bar with the brief's status names. Only the current
 * step is written out (one readable label instead of five cramped ones);
 * every step keeps its name for screen readers.
 */
export function StatusStepper({ status }: { status: AssignmentStatus }) {
  const current = statusIndex(status);
  return (
    <div className="stepper-wrap">
      <ol className="stepper" aria-label="Progress">
        {STATUSES.map((s, i) => {
          const state = i < current || status === 'completed' ? 'done' : i === current ? 'current' : 'todo';
          return (
            <li key={s} className="step" data-state={state} aria-current={i === current ? 'step' : undefined}>
              <span className="step__bar" />
              <span className="sr-only">{STATUS_LABEL[s]}</span>
            </li>
          );
        })}
      </ol>
      <p className="stepper__label" aria-hidden="true">
        {STATUS_LABEL[status]} <span className="dim">· {current + 1}/5</span>
      </p>
    </div>
  );
}
