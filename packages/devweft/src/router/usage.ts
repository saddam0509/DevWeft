// Pure usage counters keyed per source per UTC day.
// No I/O, no clock beyond the ms passed in. (OpenSpec change free-model-router, task 3.4)

import type { SourceLimits } from './types.ts';

export function utcDay(ms: number): string {
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export interface UsageCounts {
  requests: number;
  tokens: number;
}

export interface UsageEntry {
  key: string;
  source: string;
  day: string;
  counts: UsageCounts;
}

export function usageKey(source: string, day: string): string {
  return `${source}|${day}`;
}

export function addUsage(
  map: Map<string, UsageCounts>,
  source: string,
  day: string,
  tokens: number,
): void {
  const key = usageKey(source, day);
  const cur = map.get(key);
  if (cur) {
    cur.requests += 1;
    cur.tokens += tokens;
  } else {
    map.set(key, { requests: 1, tokens });
  }
}

export function usageFor(
  map: Map<string, UsageCounts>,
  source: string,
  day: string,
): UsageCounts {
  return map.get(usageKey(source, day)) ?? { requests: 0, tokens: 0 };
}

export function withinLimits(counts: UsageCounts, limits: SourceLimits): boolean {
  if (limits.rpd !== undefined && counts.requests >= limits.rpd) {
    return false;
  }
  if (limits.tpd !== undefined && counts.tokens >= limits.tpd) {
    return false;
  }
  return true;
}

export function headroomShare(counts: UsageCounts, limits: SourceLimits): number | null {
  const shares: number[] = [];
  if (limits.rpd !== undefined) {
    shares.push(Math.max(0, limits.rpd - counts.requests) / limits.rpd);
  }
  if (limits.tpd !== undefined) {
    shares.push(Math.max(0, limits.tpd - counts.tokens) / limits.tpd);
  }
  if (shares.length === 0) {
    return null;
  }
  return Math.min(...shares);
}
