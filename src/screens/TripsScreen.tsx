import { useState } from 'react';
import { COPY } from '../content/copy';
import { useRoute } from '../hooks/useRoute';
import { useStore } from '../state/store';
import { AssignmentCard } from '../ui/AssignmentCard';
import { TabBar } from '../ui/TabBar';

const t = COPY.trips;
type Tab = keyof typeof t.tabs;

/** All trips in three simple buckets: what is left today, tomorrow's plan, and what is done. */
export function TripsScreen() {
  const { schedule, pending, now } = useStore();
  const route = useRoute();
  const [tab, setTab] = useState<Tab>('today');

  const todayGroups = schedule.groups.filter((g) => g.kind === 'carried' || g.key === schedule.todayKey);
  const today = todayGroups.flatMap((g) => g.assignments);
  const open = today.filter((a) => a.status !== 'completed' && !a.cancelled);
  const past = today.filter((a) => a.status === 'completed' || a.cancelled);
  const upcoming = schedule.groups.filter((g) => !todayGroups.includes(g));
  const current = schedule.nextUp;

  return (
    <div className="screen">
      <main className="today">
        <h1 className="today__hello display">{t.title}</h1>
        <div className="seg seg--tabs" role="tablist" aria-label={t.title}>
          {(Object.keys(t.tabs) as Tab[]).map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k}

              onClick={() => setTab(k)}
            >
              {t.tabs[k]}
            </button>
          ))}
        </div>

        {tab === 'today' && (
          <div className="stack">
            {current && open.some((a) => a.id === current.id) && (
              <>
                <h2 className="today__label">{t.current}</h2>
                <AssignmentCard
                  assignment={current}
                  pending={pending.get(current.id)}
                  now={now}
                  flag={current.status === 'not_started' ? COPY.today.nextTrip : t.current}
                />
              </>
            )}
            {open.some((a) => a.id !== current?.id) && <h2 className="today__label">{t.next}</h2>}
            {open
              .filter((a) => a.id !== current?.id)
              .map((a) => (
                <AssignmentCard key={a.id} assignment={a} pending={pending.get(a.id)} now={now} />
              ))}
            {open.length === 0 && <p className="dim">{t.noneToday}</p>}
          </div>
        )}

        {tab === 'upcoming' && (
          <div className="stack">
            {upcoming.map((g) => (
              <section className="stack" key={g.key} aria-label={g.label}>
                <div className="section-head">
                  <h2 className="section-head__title">{g.label}</h2>
                  <span className="section-head__sub">
                    {g.tentative && <span className="tentative">{COPY.list.tentative}</span>}
                    {g.sublabel}
                  </span>
                </div>
                {g.assignments.map((a) => (
                  <AssignmentCard key={a.id} assignment={a} pending={pending.get(a.id)} now={now} />
                ))}
              </section>
            ))}
            {upcoming.length === 0 && <p className="dim">{t.noneUpcoming}</p>}
          </div>
        )}

        {tab === 'past' && (
          <div className="stack">
            {past.map((a) => (
              <AssignmentCard key={a.id} assignment={a} pending={pending.get(a.id)} now={now} />
            ))}
            {past.length === 0 && <p className="dim">{t.nonePast}</p>}
          </div>
        )}
      </main>
      <TabBar route={route} />
    </div>
  );
}
