import { useCallback } from 'react';
import type { Assignment } from '../domain/types';
import { STATUS_LABEL, nextStatus } from '../domain/status';
import { COPY } from '../content/copy';
import { useStore } from '../state/store';
import { useToast } from '../ui/Toast';
import { formatId } from '../ui/view';

/** Status actions shared by the hero card and the detail screen. */
export function useAssignmentActions() {
  const { dispatch, state } = useStore();
  const toast = useToast();

  const advance = useCallback(
    (assignment: Assignment) => {
      const next = nextStatus(assignment.status);
      if (!next) return;
      // Exact tap time (the shared clock only ticks every 15 s).
      dispatch({
        type: 'ADVANCE',
        id: assignment.id,
        at: new Date(Date.now() + state.clockSkewMs).toISOString(),
        from: assignment.status,
      });
      navigator.vibrate?.(25);
      toast.show({
        message: `${formatId(assignment.id)} · ${STATUS_LABEL[next]}`,
        actionLabel: COPY.toast.undo,
        onAction: () => dispatch({ type: 'REVERT', id: assignment.id, from: next }),
        durationMs: 7000,
      });
    },
    [dispatch, state.clockSkewMs, toast],
  );

  const undo = useCallback(
    (assignment: Assignment) => {
      dispatch({ type: 'REVERT', id: assignment.id, from: assignment.status });
      toast.dismiss();
    },
    [dispatch, toast],
  );

  const acknowledge = useCallback(
    (assignment: Assignment) => {
      dispatch({ type: 'ACKNOWLEDGE', id: assignment.id, updatedAt: assignment.updatedAt });
      navigator.vibrate?.(15);
      toast.show({ message: COPY.change.acknowledged(formatId(assignment.id)), durationMs: 3500 });
    },
    [dispatch, toast],
  );

  return { advance, undo, acknowledge };
}
