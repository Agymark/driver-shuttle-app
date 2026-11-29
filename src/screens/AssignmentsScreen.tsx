import type { Assignment } from '../domain/types';
import type { PendingChange } from '../domain/changes';
import { ACTION_LABEL } from '../domain/status';
import { dateShort, dayLabel, wallParts } from '../domain/time';
import { BRAND } from '../brand';
import { COPY } from '../content/copy';
import { useAssignmentActions } from '../hooks/useAssignmentActions';
import { useOnline } from '../hooks/useOnline';
import { navigate, routeHref } from '../hooks/useRoute';
import { useStore } from '../state/store';
import { AssignmentCard } from '../ui/AssignmentCard';
import { Button } from '../ui/Button';
import { Plate, StatusChip } from '../ui/Chip';
import { ArrowRightIcon, BusIcon, CalendarIcon, CheckIcon, ClockIcon, NavIcon, PhoneIcon, RouteIcon, UsersIcon } from '../ui/Icons';
import { JourneyBlock, QuickActions, Tiles } from '../ui/Journey';
import { MenuButton } from '../ui/MenuSheet';
import { Screen } from '../ui/Screen';
import { mapsUrl, navTarget, startClock } from '../ui/view';

const t = COPY.list;

export function AssignmentsScreen() {
  const { state, schedule, pending, now } = useStore();
  const online = useOnline();
  const hero = schedule.nextUp;
  const firstName = state.session?.driver.name.split(' ')[0] ?? 'Driver';
  const hour = new Date(now + schedule.offset * 60_000).getUTCHours();

  // The hero already shows the next job, so it is not repeated in the list.
  const groups = schedule.groups
    .map((g) => ({ ...g, assignments: g.assignments.filter((a) => a.id !== hero?.id) }))
    .filter((g) => g.assignments.length > 0);

  const summary = [
    schedule.visibleCount === 0 ? t.nothing : t.openJobs(schedule.visibleCount),
    schedule.completedToday > 0 && t.doneToday(schedule.completedToday),
    pending.size > 0 && t.attention(pending.size),
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Screen title={t.title} actions={<MenuButton />} banner={!online && <div className="offline" role="status">{t.offline}</div>}>
      <div className="sky">
        <p className="sky__greet">
          {COPY.greeting(hour)}, {firstName}
        </p>
        <h2 className="sky__headline display">
          {hero ? COPY.headline[hero.status](startClock(hero)) : schedule.completedToday > 0 ? t.allDoneTitle : t.emptyTitle}
        </h2>
        <p className="sky__summary">{summary}</p>
        {hero && <HeroCard assignment={hero} pending={pending.get(hero.id)} todayKey={schedule.todayKey} />}
      </div>

      {hero && (
        <section aria-label={COPY.journey.quickTitle}>
          <div className="section-head">
            <h2 className="section-head__title">{COPY.journey.quickTitle}</h2>
          </div>
          <QuickActions
            items={[
              { icon: <NavIcon />, label: COPY.detail.navigate, href: mapsUrl(navTarget(hero)), external: true },
              { icon: <PhoneIcon />, label: COPY.detail.call, href: `tel:${BRAND.dispatcherPhone.replace(/\s/g, '')}` },
              { icon: <RouteIcon />, label: COPY.journey.route, href: routeHref({ name: 'detail', id: hero.id }) },
            ]}
          />
        </section>
      )}

      {groups.map((group) => (
        <section className="stack" key={group.key + group.kind} aria-label={group.label}>
          <div className="section-head" data-tone={group.kind === 'carried' ? 'alert' : undefined}>
            <h2 className="section-head__title">{group.label}</h2>
            <span className="section-head__sub">{group.sublabel}</span>
          </div>
          {group.assignments.map((a) => (
            <AssignmentCard key={a.id} assignment={a} pending={pending.get(a.id)} now={now} />
          ))}
        </section>
      ))}

      {!hero && groups.length === 0 && (
        <div className="empty">
          {schedule.completedToday > 0 ? <CheckIcon className="empty__icon" /> : <BusIcon className="empty__icon" />}
          <p>{schedule.completedToday > 0 ? t.allDoneBody : t.emptyBody}</p>
        </div>
      )}
    </Screen>
  );
}

function HeroCard({ assignment: a, pending, todayKey }: { assignment: Assignment; pending: PendingChange | undefined; todayKey: string }) {
  const { advance } = useAssignmentActions();
  const action = ACTION_LABEL[a.status];
  const open = (): void => navigate({ name: 'detail', id: a.id });
  const date = wallParts(a.start.time).date;

  return (
    <section className="hero glass" aria-label={t.nextUp}>
      <div className="hero__kicker">
        <span className="eyebrow">
          {a.status === 'not_started' ? t.nextUp : t.now} · {dayLabel(date, todayKey)}
        </span>
        <StatusChip status={a.status} />
      </div>

      <JourneyBlock assignment={a} />

      <Tiles
        items={[
          { icon: <ClockIcon />, label: COPY.journey.start, value: <span className="mono">{startClock(a)}</span> },
          { icon: <BusIcon />, label: COPY.journey.bus, value: <Plate>{a.bus.plate}</Plate> },
          { icon: <UsersIcon />, label: COPY.journey.pax, value: <span className="mono">{a.passengers}</span> },
        ]}
      />
      <p className="hero__date dim">
        <CalendarIcon /> {dateShort(date)} · {COPY.types[a.type]}
      </p>

      {pending ? (
        <Button variant="primary" onClick={open} iconEnd={<ArrowRightIcon />}>
          {t.reviewFirst}
        </Button>
      ) : (
        action && (
          <Button variant="primary" onClick={() => advance(a)} iconEnd={<ArrowRightIcon />}>
            {action}
          </Button>
        )
      )}
      <Button variant="quiet" onClick={open}>
        {t.details}
      </Button>
    </section>
  );
}
