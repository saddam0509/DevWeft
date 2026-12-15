// Search over an open index file (ADR-025). All queries are bound
// parameters — FTS5 MATCH strings are never concatenated into SQL — and
// indexed bodies are data, never instructions: hits return snippet excerpts
// of the stored (redacted) body only.

import type { DatabaseSync } from 'node:sqlite';
import type { KnowledgeKind, KnowledgeSearchResult } from './types.ts';
import { hasTrigramTable } from './indexfile.ts';
import { researchLabelsFor } from './research.ts';

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

/** Normalise a requested limit: default 10, clamped to [0, 100]. */
export function normalizeLimit(limit: number | undefined): number {
  if (limit === undefined || !Number.isFinite(limit)) return DEFAULT_LIMIT;
  const n = Math.floor(limit);
  if (n <= 0) return 0;
  return Math.min(n, MAX_LIMIT);
}

/** Quote a user term as a single FTS5 phrase token (embedded quotes doubled). */
function quotePhrase(term: string): string {
  return `"${term.replace(/"/g, '""')}"`;
}

/**
 * Build the FTS5 MATCH expression for the word index: every whitespace term
 * becomes a quoted phrase, AND-joined. Returns null for blank queries.
 */
export function wordMatchExpression(query: string): string | null {
  const terms = query.trim().split(/\s+/).filter((t) => t.length > 0);
  if (terms.length === 0) return null;
  return terms.map(quotePhrase).join(' ');
}

interface WordRow {
  path: string;
  kind: string | null;
  s: string | null;
  r: number | null;
}

interface GramRow {
  path: string;
  r: number | null;
}

function kindOf(row: WordRow): KnowledgeKind {
  const k = row.kind;
  if (k === 'doc' || k === 'spec' || k === 'adr' || k === 'task' || k === 'code') return k;
  return 'doc';
}

/** Search the word index (always) and the trigram index (hook in sync order). */
export function searchIndex(
  db: DatabaseSync,
  query: string,
  limit: number,
): KnowledgeSearchResult[] {
  if (limit <= 0) return [];
  const expr = wordMatchExpression(query);
  if (expr === null) return [];

  const trigramHits = trigramSearch(db, query, limit);
  const byPath = new Map<string, KnowledgeSearchResult>();

  const wordRows = db
    .prepare(
      `SELECT w.path AS path, f.kind AS kind,
              snippet(words, 1, '[', ']', '…', 8) AS s, -bm25(words) AS r
       FROM words w JOIN files f ON f.path = w.path
       WHERE words MATCH ?
       ORDER BY bm25(words)
       LIMIT ?`,
    )
    .all(expr, limit) as unknown as WordRow[];

  for (const row of wordRows) {
    byPath.set(row.path, {
      path: row.path,
      kind: kindOf(row),
      snippet: String(row.s ?? ''),
      score: Number(row.r ?? 0),
    });
  }

  if (trigramHits.length > 0) {
    // Trigram-only hits join the ranking by their own -bm25(grams) score;
    // word hits win for paths present in both.
    const kindByPath = new Map<string, KnowledgeKind>();
    for (const h of truncForKindLookup(db, [...byPath.keys()])) kindByPath.set(h.path, h.kind);
    for (const hit of trigramHits) {
      if (byPath.has(hit.path)) continue;
      const kind = kindByPath.get(hit.path) ?? 'doc';
      byPath.set(hit.path, { path: hit.path, kind, snippet: '', score: hit.score });
    }
  }

  const merged = [...byPath.values()].sort((a, b) => b.score - a.score);
  const sliced = merged.slice(0, limit);
  // Research-import labels travel with the hit (project-research-artifacts
  // D3): an imported artefact is never displayed without its provenance,
  // and `unverified` is never presented as verified.
  for (const hit of sliced) {
    const labels = researchLabelsFor(db, hit.path);
    if (labels !== null) hit.research = labels;
  }
  return sliced;
}

function truncForKindLookup(
  db: DatabaseSync,
  paths: string[],
): Array<{ path: string; kind: KnowledgeKind }> {
  if (paths.length === 0) return [];
  const placeholders = paths.map(() => '?').join(', ');
  const rows = db
    .prepare(`SELECT path, kind FROM files WHERE path IN (${placeholders})`)
    .all(...paths) as unknown as Array<{ path: string; kind: string }>;
  return rows.map((r) => ({ path: r.path, kind: kindOf({ path: r.path, kind: r.kind, s: null, r: null }) }));
}

/**
 * Trigram substring search. Requires the whole trimmed query (≥ 3 chars) as
 * one quoted phrase. Returns [] when trigram is disabled or absent.
 */
export function trigramSearch(
  db: DatabaseSync,
  query: string,
  limit: number,
): Array<{ path: string; score: number }> {
  if (limit <= 0) return [];
  const trimmed = query.trim();
  if (trimmed.length < 3 || !hasTrigramTable(db)) return [];
  const rows = db
    .prepare(
      `SELECT path, -bm25(grams) AS r FROM grams WHERE grams MATCH ? ORDER BY bm25(grams) LIMIT ?`,
    )
    .all(quotePhrase(trimmed), limit) as unknown as GramRow[];
  return rows.map((r) => ({ path: r.path, score: Number(r.r ?? 0) }));
}

/** Snippet of a trigram-only hit: the stored body around the fragment. */
export function trigramSnippet(db: DatabaseSync, path: string, fragment: string): string {
  const rows = db
    .prepare(`SELECT snippet(grams, 1, '[', ']', '…', 8) AS s FROM grams WHERE grams MATCH ? AND path = ? LIMIT 1`)
    .all(quotePhrase(fragment.trim()), path) as unknown as WordRow[];
  return rows.length > 0 ? String(rows[0]?.s ?? '') : '';
}
