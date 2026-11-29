import { useCallback } from 'react';
import type { Assignment } from '../domain/types';
import { STATUS_LABEL, nextStatus } from '../domain/status';
import { COPY } from '../content/copy';
import { useStore } from '../state/store';
import { useToast } from '../ui/Toast';
import { formatId } from '../ui/view';

/** Status actions shared by the hero card and the detail screen. */
export function useAssignmentActions() {
  const { dispatch, now } = useStore();
  const toast = useToast();

  const advance = useCallback(
    (assignment: Assignment) => {
      const next = nextStatus(assignment.status);
      if (!next) return;
      dispatch({ type: 'ADVANCE', id: assignment.id, at: new Date(now).toISOString() });
      navigator.vibrate?.(25);
      toast.show({
        message: `${formatId(assignment.id)} · ${STATUS_LABEL[next]}`,
        actionLabel: COPY.toast.undo,
        onAction: () => dispatch({ type: 'REVERT', id: assignment.id }),
        durationMs: 7000,
      });
    },
    [dispatch, now, toast],
  );

  const undo = useCallback((assignment: Assignment) => dispatch({ type: 'REVERT', id: assignment.id }), [dispatch]);

  const acknowledge = useCallback(
    (assignment: Assignment) => {
      dispatch({ type: 'ACKNOWLEDGE', id: assignment.id });
      navigator.vibrate?.(15);
      toast.show({ message: COPY.change.acknowledged(formatId(assignment.id)), durationMs: 3500 });
    },
    [dispatch, toast],
  );

  return { advance, undo, acknowledge };
}
