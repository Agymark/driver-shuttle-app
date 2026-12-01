import { COPY } from '../content/copy';
import { routeHref, type Route } from '../hooks/useRoute';
import { HomeIcon, ListIcon, UserIcon } from './Icons';

const TABS = [
  { key: 'list', label: COPY.tabs.jobs, href: routeHref({ name: 'list' }), icon: <HomeIcon /> },
  { key: 'trips', label: COPY.tabs.trips, href: routeHref({ name: 'trips' }), icon: <ListIcon /> },
  { key: 'profile', label: COPY.tabs.profile, href: routeHref({ name: 'profile' }), icon: <UserIcon /> },
] as const;

/** Three tabs: what to do now, the whole list, and me. */
export function TabBar({ route }: { route: Route }) {
  return (
    <nav className="tabbar" aria-label="Main">
      {TABS.map((tab) => (
        <a
          key={tab.key}
          className="tabbar__item"
          href={tab.href}
          aria-current={route.name === tab.key ? 'page' : undefined}
        >
          {tab.icon}
          {tab.label}
        </a>
      ))}
    </nav>
  );
}
