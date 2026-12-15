// Pure hash-route helpers (website-v2-story task 1.1; DW-001/DW-024;
// ADR-028): parsing, retired-route redirects and lookup, split from
// the React hook in router.tsx so node --test can import them
// without JSX. The website stays hash-routed (`#/…`) so any static
// host serving only index.html can host it (design D1).

/** Retired hash path -> new route (optionally `#anchor`). */
export const ROUTE_REDIRECTS: Readonly<Record<string, string>> = {
  '/audiences': '/for-students',
  '/architecture': '/how-it-works#architecture',
  '/providers': '/how-it-works#providers',
  '/platforms': '/how-it-works#platforms',
};

const FALLBACK_PATH = '/';

/**
 * Normalise a raw `location.hash` (`#/how-it-works`) to a route
 * path, resolving retired routes to their redirect targets.
 * Unknown paths pass through untouched (the router falls back to
 * home), and an anchor on a live route is preserved.
 */
export function parseHash(hash: string): string {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  if (raw === '' || raw === '/') return FALLBACK_PATH;
  const withSlash = raw.startsWith('/') ? raw : `/${raw}`;
  const [pathPart, anchor] = withSlash.split('#', 2);
  const path = (pathPart ?? withSlash).length > 1 && (pathPart ?? '').endsWith('/')
    ? (pathPart ?? withSlash).slice(0, -1)
    : (pathPart ?? withSlash);
  const redirect = ROUTE_REDIRECTS[path];
  if (redirect !== undefined) {
    return anchor ? `${redirect.split('#')[0]}#${anchor}` : redirect;
  }
  return anchor ? `${path}#${anchor}` : path;
}

/** Redirect target for a retired (already-parsed) path, if any. */
export function redirectForPath(path: string): string | undefined {
  const base = path.split('#', 2)[0] ?? path;
  return ROUTE_REDIRECTS[base];
}

/** Path part of a parsed hash (route matching ignores anchors). */
export function routePathOf(path: string): string {
  return path.split('#', 2)[0] ?? path;
}
