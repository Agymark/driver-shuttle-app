import { STATUSES, type AssignmentStatus } from '../domain/types';
import { STATUS_SHORT, statusIndex } from '../domain/status';

export function StatusStepper({ status }: { status: AssignmentStatus }) {
  const current = statusIndex(status);
  return (
    <ol className="stepper" aria-label="Progress">
      {STATUSES.map((s, i) => {
        const state = i < current || status === 'completed' ? 'done' : i === current ? 'current' : 'todo';
        return (
          <li key={s} className="step" data-state={state} aria-current={i === current ? 'step' : undefined}>
            <span className="step__bar" />
            {STATUS_SHORT[s]}
          </li>
        );
      })}
    </ol>
  );
}
