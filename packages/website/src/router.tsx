// Hand-rolled hash router (M14 task 1.3; design D1, ADR-028).
// No react-router: routes are `#/…` so any static host serving only
// index.html can host the site without rewrite rules.
import { useEffect, useState } from 'react';
import type { ComponentType } from 'react';

export interface RouteDef {
  /** Stable id asserted by tests and used as the page landmark label. */
  id: string;
  /** Hash path including the leading slash, e.g. `/how-it-works`. */
  path: string;
  /** Nav label. */
  label: string;
  /** Full document title for this route. */
  title: string;
  component: ComponentType;
}

const FALLBACK_PATH = '/';

/** Normalise a raw `location.hash` (`#/how-it-works`) to a route path. */
export function parseHash(hash: string): string {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  if (raw === '' || raw === '/') return FALLBACK_PATH;
  const withSlash = raw.startsWith('/') ? raw : `/${raw}`;
  // Strip a trailing slash (except root) so `#/providers/` still matches.
  return withSlash.length > 1 && withSlash.endsWith('/')
    ? withSlash.slice(0, -1)
    : withSlash;
}

export function routeForPath(path: string, routes: readonly RouteDef[]): RouteDef {
  return routes.find((route) => route.path === path) ?? routes[0]!;
}

export function useHashRoute(routes: readonly RouteDef[]): RouteDef {
  const [path, setPath] = useState(() => parseHash(window.location.hash));

  useEffect(() => {
    const onHashChange = () => {
      setPath(parseHash(window.location.hash));
      // A route swap is not a full navigation: move focus to the new
      // page heading so keyboard/screen-reader users land on content.
      document.getElementById('page-title')?.focus({ preventScroll: true });
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const route = routeForPath(path, routes);
    document.title = route.title;
  }, [path, routes]);

  return routeForPath(path, routes);
}
