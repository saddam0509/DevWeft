// Hand-rolled hash router (M14 task 1.3; design D1, ADR-028;
// website-v2-story task 1.1: retired routes redirect via
// router-core). No react-router: routes are `#/…` so any static host
// serving only index.html can host the site without rewrite rules.
import { useEffect, useState } from 'react';
import type { ComponentType } from 'react';
import { parseHash, redirectForPath, routePathOf } from './router-core.ts';

export { parseHash, redirectForPath, routePathOf } from './router-core.ts';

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

export function routeForPath(path: string, routes: readonly RouteDef[]): RouteDef {
  const basePath = routePathOf(path);
  return routes.find((route) => route.path === basePath) ?? routes[0]!;
}

export function routePathForCurrentHash(): string {
  return routePathOf(parseHash(window.location.hash));
}

export function useHashRoute(routes: readonly RouteDef[]): RouteDef {
  const [path, setPath] = useState(() => parseHash(window.location.hash));

  // Retired routes (website-v2-story task 1.1) rewrite the address
  // bar to their mapped target without a jump: `replaceState` plus
  // the re-parsed hash update state, so the old path never renders
  // and Back leaves the site rather than looping on the redirect.
  useEffect(() => {
    const target = redirectForPath(path);
    if (target === undefined) return;
    const base = target.split('#', 2)[0] ?? target;
    window.history.replaceState(null, '', `#${target}`);
    void window.location.hash;
    setPath(base);
  }, [path]);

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
