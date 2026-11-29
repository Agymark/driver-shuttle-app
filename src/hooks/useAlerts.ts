import { useMemo } from 'react';
import { BRAND } from '../brand';
import { COPY } from '../content/copy';
import { trafficFor } from '../data/traffic';
import { leaveByMs, punctuality } from '../domain/punctuality';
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
      if (next.status === 'not_started') {
        const leave = leaveByMs(next, BRAND.departureLeadMin, trafficFor(next).extraMin);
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
      const p = punctuality(next, now);
      if (next.status !== 'not_started' && p.kind === 'late') {
        list.push({ id: 'late', tone: 'alert', title: t.lateTitle(p.minutes), body: t.lateBody, href });
      }
    }

    for (const a of state.assignments) {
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
