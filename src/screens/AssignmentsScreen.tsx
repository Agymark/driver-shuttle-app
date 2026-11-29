import { STATUS_LABEL, ACTION_LABEL } from '../domain/status';
import { useAssignmentActions } from '../hooks/useAssignmentActions';
import { useOnline } from '../hooks/useOnline';
import { navigate } from '../hooks/useRoute';
import { useStore } from '../state/store';
import { AssignmentCard } from '../ui/AssignmentCard';
import { BusIcon } from '../ui/Icons';
import { MenuButton } from '../ui/MenuSheet';
import { crossesMidnight, endClock, startClock, typeLabel } from '../ui/view';

function greeting(now: number, offsetMin: number): string {
  const hour = new Date(now + offsetMin * 60_000).getUTCHours();
  if (hour < 5) return 'Night shift';
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function AssignmentsScreen() {
  const { state, schedule, pending, now } = useStore();
  const { advance } = useAssignmentActions();
  const online = useOnline();
  const hero = schedule.nextUp;
  const heroPending = hero ? pending.get(hero.id) : undefined;
  const action = hero ? ACTION_LABEL[hero.status] : null;
  const firstName = state.session?.driver.name.split(' ')[0] ?? 'Driver';
  const changed = [...pending.values()].filter((c) => c.kind !== 'new').length;
  const fresh = [...pending.values()].filter((c) => c.kind === 'new').length;

  return (
    <>
      <header className="topbar">
        <h1 className="topbar__title">My assignments</h1>
        <MenuButton />
      </header>
      {!online && <div className="offline" role="status">Offline - changes are saved on this device</div>}
      <main className="scroll">
        <div className="greet">
          <p className="greet__hello">{greeting(now, schedule.offset)}, {firstName}</p>
          <p className="greet__sub">
            {schedule.visibleCount === 0
              ? 'Nothing scheduled'
              : `${schedule.visibleCount} open job${schedule.visibleCount === 1 ? '' : 's'}`}
            {schedule.completedToday > 0 && ` · ${schedule.completedToday} done today`}
            {changed + fresh > 0 && ` · ${changed + fresh} need${changed + fresh === 1 ? 's' : ''} your attention`}
          </p>
        </div>

        {hero && (
          <section className="hero" data-live={hero.status !== 'not_started'} aria-label="Next up">
            <div className="hero__kicker">
              <span>{hero.status === 'not_started' ? 'Next up' : 'Now'}</span>
              <span className="chip" data-tone={hero.status === 'not_started' ? undefined : 'signal'}>
                {STATUS_LABEL[hero.status]}
              </span>
            </div>
            <div className="hero__time">
              {startClock(hero)}
              <small>
                - {endClock(hero)}
                {crossesMidnight(hero) && <span className="badge-plus">+1</span>}
              </small>
            </div>
            <div>
              <p className="hero__place">{hero.start.place}</p>
              <p className="card__sub">to {hero.end.place}</p>
            </div>
            <div className="hero__meta">
              <span className="plate">{hero.bus.plate}</span>
              <span>{hero.passengers} pax</span>
              <span>· {typeLabel(hero)}</span>
            </div>
            {heroPending ? (
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => navigate({ name: 'detail', id: hero.id })}
              >
                Review change first
              </button>
            ) : (
              action && (
                <button type="button" className="btn btn--primary" onClick={() => advance(hero)}>
                  {action}
                </button>
              )
            )}
            <button
              type="button"
              className="btn btn--ghost btn--block"
              onClick={() => navigate({ name: 'detail', id: hero.id })}
            >
              Details
            </button>
          </section>
        )}

        {schedule.groups.length === 0 ? (
          <div className="empty">
            <BusIcon className="empty__icon" />
            <h2>No assignments</h2>
            <p>You're clear for now. New jobs from the dispatcher show up here automatically.</p>
          </div>
        ) : (
          schedule.groups.map((group) => (
            <section className="day" key={group.key + group.kind} aria-label={group.label}>
              <div className="day__head" data-carried={group.kind === 'carried'}>
                <h2 className="day__label">{group.label}</h2>
                <span className="day__sub">{group.sublabel}</span>
              </div>
              {group.assignments.map((a) => (
                <AssignmentCard key={a.id} assignment={a} pending={pending.get(a.id)} />
              ))}
            </section>
          ))
        )}
      </main>
    </>
  );
}
