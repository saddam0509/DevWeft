// Package entry. Modules are folders under src/ named after their port; each exposes only src/<module>/index.ts.
import { getAsset, isSea } from 'node:sea';

export const VERSION = '0.1.0';

/** Build-time commit stamp (A01), embedded by `scripts/sea.ts` as the SEA asset
 * `devweft.commit.json`. Empty in a source run or an unstamped build. */
export const COMMIT: string = ((): string => {
  // getAsset throws outside a single executable.
  if (!isSea()) return '';
  try {
    const parsed = JSON.parse(getAsset('devweft.commit.json', 'utf8')) as { commit?: unknown };
    return typeof parsed.commit === 'string' ? parsed.commit : '';
  } catch {
    return '';
  }
})();
