import type { Assignment } from '../domain/types';
import type { PendingChange } from '../domain/changes';
import { ACTION_LABEL } from '../domain/status';
import { dayLabel, wallParts } from '../domain/time';
import { COPY } from '../content/copy';
import { useAssignmentActions } from '../hooks/useAssignmentActions';
import { useOnline } from '../hooks/useOnline';
import { navigate } from '../hooks/useRoute';
import { useStore } from '../state/store';
import { AssignmentCard } from '../ui/AssignmentCard';
import { Button } from '../ui/Button';
import { Plate, PlusDay, StatusChip } from '../ui/Chip';
import { BusIcon, CheckIcon } from '../ui/Icons';
import { MenuButton } from '../ui/MenuSheet';
import { Screen } from '../ui/Screen';
import { crossesMidnight, endClock, startClock, typeLabel } from '../ui/view';

const t = COPY.list;

export function AssignmentsScreen() {
  const { state, schedule, pending, now } = useStore();
  const online = useOnline();
  const hero = schedule.nextUp;
  const firstName = state.session?.driver.name.split(' ')[0] ?? 'Driver';
  const attention = pending.size;
  const hour = new Date(now + schedule.offset * 60_000).getUTCHours();

  // The hero already shows the next job, so it is not repeated in the list.
  const groups = schedule.groups
    .map((g) => ({ ...g, assignments: g.assignments.filter((a) => a.id !== hero?.id) }))
    .filter((g) => g.assignments.length > 0);

  const summary = [
    schedule.visibleCount === 0 ? t.nothing : t.openJobs(schedule.visibleCount),
    schedule.completedToday > 0 && t.doneToday(schedule.completedToday),
    attention > 0 && t.attention(attention),
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Screen
      title={t.title}
      actions={<MenuButton />}
      banner={!online && <div className="offline" role="status">{t.offline}</div>}
    >
      <div>
        <p className="greet__hello display">
          {COPY.greeting(hour)}, {firstName}
        </p>
        <p className="dim">{summary}</p>
      </div>

      {hero && <HeroCard assignment={hero} pending={pending.get(hero.id)} todayKey={schedule.todayKey} />}

      {groups.map((group) => (
        <section className="stack" key={group.key + group.kind} aria-label={group.label}>
          <div className="day-head" data-tone={group.kind === 'carried' ? 'alert' : 'accent'}>
            <h2 className="day-head__label display">{group.label}</h2>
            <span className="day-head__sub">{group.sublabel}</span>
          </div>
          {group.assignments.map((a) => (
            <AssignmentCard key={a.id} assignment={a} pending={pending.get(a.id)} />
          ))}
        </section>
      ))}

      {!hero && groups.length === 0 && (
        <div className="empty">
          {schedule.completedToday > 0 ? <CheckIcon className="empty__icon" /> : <BusIcon className="empty__icon" />}
          <h2 className="empty__title display">{schedule.completedToday > 0 ? t.allDoneTitle : t.emptyTitle}</h2>
          <p>{schedule.completedToday > 0 ? t.allDoneBody : t.emptyBody}</p>
        </div>
      )}
    </Screen>
  );
}

function HeroCard({ assignment: a, pending, todayKey }: { assignment: Assignment; pending: PendingChange | undefined; todayKey: string }) {
  const { advance } = useAssignmentActions();
  const action = ACTION_LABEL[a.status];
  const live = a.status !== 'not_started';
  const open = (): void => navigate({ name: 'detail', id: a.id });
  const day = dayLabel(wallParts(a.start.time).date, todayKey);

  return (
    <section className="hero" data-live={live} aria-label={t.nextUp}>
      <div className="hero__kicker">
        <span className="eyebrow">
          {live ? t.now : t.nextUp} · {day}
        </span>
        <StatusChip status={a.status} />
      </div>
      <div className="hero__time">
        {startClock(a)}
        <span className="hero__end">
          → {endClock(a)}
          {crossesMidnight(a) && <PlusDay />}
        </span>
      </div>
      <div>
        <p className="hero__from">{a.start.place}</p>
        <p className="dim">to {a.end.place}</p>
      </div>
      <div className="row dim">
        <Plate>{a.bus.plate}</Plate>
        <span>{a.passengers} pax</span>
        <span>· {typeLabel(a)}</span>
      </div>
      <div className="hero__actions">
        {pending ? (
          <Button variant="primary" onClick={open}>{t.reviewFirst}</Button>
        ) : (
          action && <Button variant="primary" onClick={() => advance(a)}>{action}</Button>
        )}
        <Button variant="ghost" block onClick={open}>{t.details}</Button>
      </div>
    </section>
  );
}
