import { useMemo } from 'react';
import { BRAND } from '../brand';
import { COPY } from '../content/copy';
import { LATE_AFTER_MIN, leaveByMs, punctuality } from '../domain/punctuality';
import { isMissed } from '../domain/schedule';
import { clockTimeAt } from '../domain/time';
import { useStore } from '../state/store';
import { formatId, startClock } from '../ui/view';

export interface Alert {
  id: string;
  tone: 'alert' | 'info';
  title: string;
  body: string;
  href?: string;
}

const SOON_MS = 60 * 60_000;

/** In-app notifications: departure reminder, running late, dispatcher changes. */
export function useAlerts(): Alert[] {
  const { state, schedule, pending, now } = useStore();

  return useMemo(() => {
    const list: Alert[] = [];
    const next = schedule.nextUp;
    const t = COPY.alerts;

    if (next && !next.cancelled) {
      const href = `#/assignments/${encodeURIComponent(next.id)}`;
      const p = punctuality(next, now);
      if (next.status === 'not_started' && p.kind !== 'late') {
        const leave = leaveByMs(next, BRAND.departureLeadMin, 0);
        const body = t.leaveBody(startClock(next), next.start.place);
        if (now >= leave) list.push({ id: 'leave', tone: 'alert', title: t.leaveNowTitle, body, href });
        else if (leave - now <= SOON_MS)
          list.push({
            id: 'leave',
            tone: 'info',
            title: t.leaveSoonTitle(clockTimeAt(new Date(leave).toISOString(), schedule.offset)),
            body,
            href,
          });
      }
      if (p.kind === 'late' && p.minutes >= LATE_AFTER_MIN) {
        list.push({ id: 'late', tone: 'alert', title: t.lateTitle(p.minutes), body: t.lateBody, href });
      }
    }

    // Only jobs the driver can actually see in the list.
    const visible = new Set(schedule.groups.flatMap((g) => g.assignments.map((a) => a.id)));
    for (const a of state.assignments) {
      if (!visible.has(a.id) || isMissed(a, now)) continue;
      const change = pending.get(a.id);
      if (!change) continue;
      const id = formatId(a.id);
      const title =
        change.kind === 'new' ? t.newTitle(id) : change.kind === 'cancelled' ? t.cancelTitle(id) : t.changeTitle(id);
      list.push({
        id: `change-${a.id}`,
        tone: 'alert',
        title,
        body: t.changeBody,
        href: `#/assignments/${encodeURIComponent(a.id)}`,
      });
    }
    return list;
  }, [state.assignments, schedule, pending, now]);
}
