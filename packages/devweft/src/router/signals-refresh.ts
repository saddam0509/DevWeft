// Opt-in refresh of the router's quality signals (free-model-router 9.1).
// Off by default (`routerSignalsRefresh`, user-only). When on, serve downloads
// the latest LMArena text leaderboard (Hugging Face `lmarena-ai/leaderboard-dataset`,
// CC BY 4.0) at most once a week and keeps it in the data folder. Nothing is
// sent: a plain GET of public rows. fetch and clock are injected.
import { normaliseModelName, type SignalsSnapshot } from './signals.ts';

export const ARENA_SOURCE = {
  name: 'LMArena text leaderboard (lmarena-ai/leaderboard-dataset)',
  url: 'https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset',
  licence: 'CC-BY-4.0',
};
const ROWS_URL = 'https://datasets-server.huggingface.co/rows?dataset=lmarena-ai/leaderboard-dataset&config=text&split=latest';
const PAGE = 100;
const MAX_PAGES = 40;
export const SIGNALS_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export interface ArenaRow { model_name?: unknown; rating?: unknown; category?: unknown; leaderboard_publish_date?: unknown }

/** "Gemini 4 Carbon (High)" → "gemini-4-carbon": the id-like form `normaliseModelName` produces. */
export function arenaKey(displayName: string): string {
  // Same final step as the lookup, so suffixes like -preview match too.
  return normaliseModelName(displayName.toLowerCase().replace(/\([^)]*\)/g, '').trim().replace(/[\s_]+/g, '-').replace(/-+/g, '-'));
}

/** Latest "overall" rows → snapshot; rating scaled to 0..1 as accuracy; best rating wins per key. */
export function arenaSnapshot(rows: readonly ArenaRow[]): SignalsSnapshot | null {
  const overall = rows.filter((r): r is { model_name: string; rating: number; category: string; leaderboard_publish_date: string } =>
    r.category === 'overall' && typeof r.model_name === 'string' && typeof r.rating === 'number' && Number.isFinite(r.rating)
    && typeof r.leaderboard_publish_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.leaderboard_publish_date));
  if (overall.length === 0) return null;
  const date = overall.reduce((d, r) => (r.leaderboard_publish_date > d ? r.leaderboard_publish_date : d), '');
  const latest = overall.filter((r) => r.leaderboard_publish_date === date);
  const min = Math.min(...latest.map((r) => r.rating));
  const max = Math.max(...latest.map((r) => r.rating));
  const models: SignalsSnapshot['models'] = {};
  for (const r of latest) {
    const key = arenaKey(r.model_name);
    if (key === '') continue;
    const accuracy = max > min ? (r.rating - min) / (max - min) : 1;
    if ((models[key]?.accuracy ?? -1) < accuracy) models[key] = { accuracy: Math.round(accuracy * 1000) / 1000 };
  }
  return { date, sources: [ARENA_SOURCE], models };
}

/** Page the public rows until the overall category has been read; null on any failure. */
export async function fetchArenaSnapshot(fetch: typeof globalThis.fetch): Promise<SignalsSnapshot | null> {
  const rows: ArenaRow[] = [];
  let seenOverall = false;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    let body: { rows?: Array<{ row?: ArenaRow }>; num_rows_total?: unknown };
    try {
      const res = await fetch(`${ROWS_URL}&offset=${page * PAGE}&length=${PAGE}`, { signal: AbortSignal.timeout(15_000) });
      if (!res.ok) return null;
      body = (await res.json()) as typeof body;
    } catch {
      return null;
    }
    const batch = (body.rows ?? []).map((r) => r.row ?? {});
    rows.push(...batch);
    const hasOverall = batch.some((r) => r.category === 'overall');
    if (hasOverall) seenOverall = true;
    // shortcut: assumes overall rows come together (true on 2026-12-25); stop once they end.
    if ((seenOverall && !hasOverall) || batch.length < PAGE) break;
  }
  return arenaSnapshot(rows);
}

/** Whether a stored snapshot should be refreshed. */
export function signalsStale(fetchedAt: number | null, now: number): boolean {
  return fetchedAt === null || now - fetchedAt > SIGNALS_MAX_AGE_MS;
}
