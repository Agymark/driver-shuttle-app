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
  not_started: 'Ready',
  on_the_way: 'En route',
  arrived_at_pickup: 'At pickup',
  in_progress: 'Driving',
  completed: 'Done',
};

/** The one big button: what tapping it will do. Null once completed. */
export const ACTION_LABEL: Record<AssignmentStatus, string | null> = {
  not_started: 'Start driving to pickup',
  on_the_way: "I've arrived at pickup",
  arrived_at_pickup: 'Passengers on board - go',
  in_progress: 'Complete assignment',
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
