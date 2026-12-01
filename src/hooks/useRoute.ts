import { useMemo, useSyncExternalStore } from 'react';

/**
 * Tiny hash router: #/login, #/assignments, #/assignments/:id.
 * Hash routing keeps deep links and refresh working on any static host
 * without server rewrites, and gives the browser back button for free.
 */
export type Route =
  | { name: 'login' }
  | { name: 'list' }
  | { name: 'trips' }
  | { name: 'detail'; id: string }
  | { name: 'profile' }
  | { name: 'styleguide' };

export function parseHash(hash: string): Route {
  const path = hash.replace(/^#/, '');
  const detail = /^\/assignments\/([^/]+)$/.exec(path);
  if (detail?.[1]) return { name: 'detail', id: decodeURIComponent(detail[1]) };
  if (path === '/login') return { name: 'login' };
  if (path === '/profile') return { name: 'profile' };
  if (path === '/trips') return { name: 'trips' };
  if (path === '/styleguide') return { name: 'styleguide' };
  return { name: 'list' };
}

export function routeHref(route: Route): string {
  switch (route.name) {
    case 'login':
      return '#/login';
    case 'list':
      return '#/assignments';
    case 'detail':
      return `#/assignments/${encodeURIComponent(route.id)}`;
    case 'trips':
      return '#/trips';
    case 'profile':
      return '#/profile';
    case 'styleguide':
      return '#/styleguide';
  }
}

export function navigate(route: Route, options: { replace?: boolean } = {}): void {
  const href = routeHref(route);
  if (options.replace) {
    window.history.replaceState(null, '', href);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    window.location.hash = href;
  }
}

function subscribe(callback: () => void): () => void {
  window.addEventListener('hashchange', callback);
  return () => window.removeEventListener('hashchange', callback);
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(
    subscribe,
    () => window.location.hash,
    () => '',
  );
  return useMemo(() => parseHash(hash), [hash]);
}

const RETURN_KEY = 'waybill-return';

/** Remember a deep link opened while signed out, to continue there after sign-in. */
export function rememberReturn(route: Route): void {
  if (route.name !== 'detail' && route.name !== 'profile' && route.name !== 'trips') return;
  try {
    sessionStorage.setItem(RETURN_KEY, routeHref(route));
  } catch {
    /* private mode: just land on the list */
  }
}

export function takeReturn(): Route {
  try {
    const hash = sessionStorage.getItem(RETURN_KEY);
    sessionStorage.removeItem(RETURN_KEY);
    if (hash) return parseHash(hash);
  } catch {
    /* ignore */
  }
  return { name: 'list' };
}
