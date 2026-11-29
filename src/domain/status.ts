import { STATUSES, type Assignment, type AssignmentStatus } from './types';

export const STATUS_LABEL: Record<AssignmentStatus, string> = {
  not_started: 'Not started',
  on_the_way: 'On the way',
  arrived_at_pickup: 'Arrived at pickup',
  in_progress: 'In progress',
  completed: 'Completed',
};

/** Short labels for the progress stepper. */
export const STATUS_SHORT: Record<AssignmentStatus, string> = {
  not_started: 'Not started',
  on_the_way: 'On the way',
  arrived_at_pickup: 'Arrived',
  in_progress: 'In progress',
  completed: 'Completed',
};

/** The one big button: what tapping it will do. Null once completed. */
export const ACTION_LABEL: Record<AssignmentStatus, string | null> = {
  not_started: 'Drive to pickup',
  on_the_way: 'Arrived at pickup',
  arrived_at_pickup: 'Start trip',
  in_progress: 'Complete trip',
  completed: null,
};

export function statusIndex(status: AssignmentStatus): number {
  return STATUSES.indexOf(status);
}

export function nextStatus(status: AssignmentStatus): AssignmentStatus | null {
  return STATUSES[statusIndex(status) + 1] ?? null;
}

export function previousStatus(status: AssignmentStatus): AssignmentStatus | null {
  const index = statusIndex(status);
  return index > 0 ? (STATUSES[index - 1] ?? null) : null;
}

export function isInFlight(status: AssignmentStatus): boolean {
  return status === 'on_the_way' || status === 'arrived_at_pickup' || status === 'in_progress';
}

/** Move one step forward. `atIso` is when the driver tapped. */
export function advance(assignment: Assignment, atIso: string): Assignment {
  const next = nextStatus(assignment.status);
  if (!next) return assignment;
  return {
    ...assignment,
    status: next,
    statusHistory: [...(assignment.statusHistory ?? []), { status: next, at: atIso }],
  };
}

/** Undo the last step (misclick). Removes the last history entry. */
export function revert(assignment: Assignment): Assignment {
  const previous = previousStatus(assignment.status);
  if (!previous) return assignment;
  const history = [...(assignment.statusHistory ?? [])];
  history.pop();
  return { ...assignment, status: previous, statusHistory: history };
}
