import { COPY } from '../content/copy';
import { routeHref, type Route } from '../hooks/useRoute';
import { ListIcon, UserIcon } from './Icons';

const TABS = [
  { key: 'jobs', label: COPY.tabs.jobs, href: routeHref({ name: 'list' }), icon: <ListIcon /> },
  { key: 'profile', label: COPY.tabs.profile, href: routeHref({ name: 'profile' }), icon: <UserIcon /> },
] as const;

/** Two tabs, always visible on the main screens. */
export function TabBar({ route }: { route: Route }) {
  const active = route.name === 'profile' ? 'profile' : 'jobs';
  return (
    <nav className="tabbar" aria-label="Main">
      {TABS.map((tab) => (
        <a
          key={tab.key}
          className="tabbar__item"
          href={tab.href}
          aria-current={active === tab.key ? 'page' : undefined}
        >
          {tab.icon}
          {tab.label}
        </a>
      ))}
    </nav>
  );
}
