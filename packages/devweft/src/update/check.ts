// Update-version check (ADR-036): asks GitHub for the latest release at most
// once a day, caches the answer in the data folder, stays silent offline, and
// can be switched off (`updates.check=false`, env `DEVWEFT_NO_UPDATE_CHECK=1`).
// Node built-ins only; never throws and never logs.
import { join } from 'node:path';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const LATEST_RELEASE_URL = 'https://api.github.com/repos/saddam0509/DevWeft/releases/latest';
export const CACHE_TTL_MS = 24 * 3600 * 1000;

export interface UpdateCheckResult {
  readonly current: string;
  readonly latest: string;
  readonly updateAvailable: boolean;
  readonly url: string;
}

export interface UpdateCheckOptions {
  readonly current: string;
  readonly dataDir: string;
  readonly fetch: typeof fetch;
  readonly now: () => number;
  readonly env?: Readonly<Record<string, string>>;
  readonly enabled?: boolean;
}

/** Parse a leading numeric `x.y.z` from a version tag (e.g. `v0.1.6` → `0.1.6`),
 * ignoring any `-prerelease` suffix. Returns null when there's no numeric
 * leading part. */
function parseNumeric(version: string): [number, number, number] | null {
  const match = version.match(/^v?(\d+)\.(\d+)\.(\d+)/);
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function compareNumeric(a: string, b: string): number {
  const pa = parseNumeric(a);
  const pb = parseNumeric(b);
  if (pa === null && pb === null) return 0;
  if (pa === null) return -1;
  if (pb === null) return 1;
  for (let i = 0; i < 3; i += 1) {
    const va = pa[i as 0 | 1 | 2];
    const vb = pb[i as 0 | 1 | 2];
    if (va !== vb) return va - vb;
  }
  return 0;
}

function readRawCache(dataDir: string): { checkedAt: number; latest: string; url: string } | null {
  try {
    const cachePath = join(dataDir, 'update-check.json');
    if (!existsSync(cachePath)) return null;
    const cached = JSON.parse(readFileSync(cachePath, 'utf8')) as {
      checkedAt?: unknown;
      latest?: unknown;
      url?: unknown;
    };
    if (typeof cached.checkedAt !== 'number') return null;
    if (typeof cached.latest !== 'string' || typeof cached.url !== 'string') return null;
    return { checkedAt: cached.checkedAt, latest: cached.latest, url: cached.url };
  } catch {
    return null;
  }
}

function writeCache(dataDir: string, now: number, latest: string, url: string): void {
  try {
    const cachePath = join(dataDir, 'update-check.json');
    writeFileSync(cachePath, JSON.stringify({ checkedAt: now, latest, url }));
  } catch {
    // Cache write failures are silent.
  }
}

function result(current: string, latest: string, url: string): UpdateCheckResult {
  return {
    current,
    latest,
    updateAvailable: compareNumeric(current, latest) < 0,
    url,
  };
}

export async function checkForUpdate({
  current,
  dataDir,
  fetch,
  now = Date.now,
  env,
  enabled = true,
}: UpdateCheckOptions): Promise<UpdateCheckResult | null> {
  // Disabled via config or env: no network, no cache read.
  if (!enabled || env?.DEVWEFT_NO_UPDATE_CHECK === '1') return null;

  const nowTime = now();

  // Fresh cache hit: no fetch.
  const cached = readRawCache(dataDir);
  if (cached !== null && nowTime - cached.checkedAt < CACHE_TTL_MS) {
    return result(current, cached.latest, cached.url);
  }

  // Fetch from GitHub with a 5 s timeout. Any failure (offline, non-200,
  // bad JSON, missing fields) degrades to the cache or null — never throws.
  let latest = '';
  let url = '';
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch(LATEST_RELEASE_URL, {
        signal: controller.signal,
        headers: { 'User-Agent': 'devweft', Accept: 'application/json' },
      });
      if (!response.ok) {
        // Non-200: return cached (stale) if present, otherwise null.
        return cached !== null ? result(current, cached.latest, cached.url) : null;
      }
      const data = (await response.json()) as { tag_name?: unknown; html_url?: unknown };
      if (typeof data.tag_name === 'string' && typeof data.html_url === 'string') {
        latest = data.tag_name;
        url = data.html_url;
      }
    } finally {
      clearTimeout(timeoutId);
    }
  } catch {
    // Network error, timeout, or bad JSON: degrade silently.
  }

  if (latest === '') {
    // Nothing usable fetched: return stale cache if present, otherwise null.
    return cached !== null ? result(current, cached.latest, cached.url) : null;
  }

  // Strip any leading `v` and trailing `-prerelease` suffix from the tag
  // for comparison and reporting (e.g. `v0.1.6-rc.1` → `0.1.6`).
  const latestNumeric = latest.replace(/^v/, '').replace(/-.*$/, '');
  if (parseNumeric(latestNumeric) === null) return cached !== null ? result(current, cached.latest, cached.url) : null;
  writeCache(dataDir, nowTime, latestNumeric, url);
  return result(current, latestNumeric, url);
}

/** The cached answer only (no network), or null when disabled, missing or not newer-aware. */
export function readCachedUpdate(dataDir: string, current: string, env?: Readonly<Record<string, string>>): UpdateCheckResult | null {
  if (env?.['DEVWEFT_NO_UPDATE_CHECK'] === '1') return null;
  const cached = readRawCache(dataDir);
  if (cached === null) return null;
  return { current, latest: cached.latest, url: cached.url, updateAvailable: compareNumeric(cached.latest, current) > 0 };
}
