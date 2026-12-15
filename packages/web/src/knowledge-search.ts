// Knowledge search view-model (R-N04, DW-013; ADR-025/018): pure
// helpers over `GET /v1/projects/:id/knowledge/search`. The server
// stays the authority (read-scope admission, kind validation, limit
// bounding); these helpers decide the request path, the highlight
// segmentation, keyboard selection, and which explicit state the view
// renders. Search results are data (ADR-023): snippets render as React
// text children only — never markup.

import type { FailureState } from './failure.ts';

/** Content classes the index may return (knowledge-search spec, ADR-025). */
export const KNOWLEDGE_KINDS = ['doc', 'spec', 'adr', 'task', 'code'] as const;

export type KnowledgeKindFilter = (typeof KNOWLEDGE_KINDS)[number];

/** One search hit as the API returns it (`{ path, kind, snippet, score }`). */
export interface KnowledgeSearchRow {
  path: string;
  kind: string;
  snippet: string;
  score: number;
}

/**
 * Next action shown when the project's index is unavailable. The
 * controller builds the index lazily on first use (serve.ts), so a
 * retry usually succeeds; the CLI equivalent is the search command.
 */
export const KNOWLEDGE_NO_INDEX_HINT =
  'The knowledge index is not ready yet — it is built on first use, so search again in a moment. (CLI: `devweft knowledge search --project <id> <query>`.)';

/**
 * The search request path. `q` is always sent; `kind` only when it is
 * one of the contract kinds (an unknown kind would 400 server-side);
 * `limit` only when positive (floored, server clamps above).
 */
export function buildKnowledgeSearchPath(
  projectId: string,
  input: { query: string; kind?: string | undefined; limit?: number | undefined; offset?: number | undefined },
): string {
  const params = new URLSearchParams({ q: input.query });
  if (input.kind !== undefined && (KNOWLEDGE_KINDS as readonly string[]).includes(input.kind)) {
    params.set('kind', input.kind);
  }
  if (input.limit !== undefined && Number.isFinite(input.limit) && input.limit > 0) {
    params.set('limit', String(Math.floor(input.limit)));
  }
  if (input.offset !== undefined && Number.isFinite(input.offset) && input.offset > 0) {
    params.set('offset', String(Math.floor(input.offset)));
  }
  return `/v1/projects/${encodeURIComponent(projectId)}/knowledge/search?${params.toString()}`;
}

/** One snippet segment: plain text, or a query match to render highlighted. */
export interface HighlightSegment {
  text: string;
  match: boolean;
}

/**
 * Split `text` on every case-insensitive occurrence of `query`
 * (literal, never a regex), keeping empty edge segments so the view
 * can render a uniform list. A blank query yields one plain segment.
 */
export function highlightSegments(text: string, query: string): HighlightSegment[] {
  const needle = query.trim().toLowerCase();
  if (needle === '') return [{ text, match: false }];
  const haystack = text.toLowerCase();
  const segments: HighlightSegment[] = [];
  let from = 0;
  for (;;) {
    const at = haystack.indexOf(needle, from);
    if (at === -1) {
      segments.push({ text: text.slice(from), match: false });
      return segments;
    }
    segments.push({ text: text.slice(from, at), match: false });
    segments.push({ text: text.slice(at, at + needle.length), match: true });
    from = at + needle.length;
  }
}

/**
 * Move the selected result index by `delta` (arrow keys), clamped to
 * `[0, count)`. No results → `-1`; no prior selection + Down → first.
 */
export function moveSelection(current: number, delta: number, count: number): number {
  if (count <= 0) return -1;
  if (current < 0) return delta >= 0 ? 0 : -1;
  const next = current + delta;
  if (next < 0) return 0;
  if (next >= count) return count - 1;
  return next;
}

/**
 * What the view renders for one search outcome. R-K20 F5 adds
 * `nothing-indexed`: the project was registered but its index has
 * never synced, so "no matches" would be a lie — nothing is indexed.
 */
export type KnowledgeOutcome =
  | { kind: 'results'; rows: KnowledgeSearchRow[]; total?: number | undefined }
  | { kind: 'empty' }
  | { kind: 'nothing-indexed' }
  | { kind: 'no-index' }
  | { kind: 'error'; failure: FailureState };

function isNoIndexFailure(failure: FailureState): boolean {
  // 501 (unwired seam: "not implemented") and 503 knowledge-unavailable
  // ("knowledge index unavailable; a rebuild may be needed") both mean
  // "no usable index"; match the server's exact texts plus code forms.
  return /knowledge index unavailable|knowledge-unavailable|not[- ]implemented/i.test(failure.message);
}

/** Classify one `searchKnowledge` result into the view's explicit state. */
export function classifyKnowledgeOutcome(
  result:
    | { ok: true; rows: KnowledgeSearchRow[]; synced?: boolean | undefined; total?: number | undefined }
    | { ok: false; failure: FailureState },
): KnowledgeOutcome {
  if (!result.ok) {
    return isNoIndexFailure(result.failure)
      ? { kind: 'no-index' }
      : { kind: 'error', failure: result.failure };
  }
  if (result.rows.length > 0) return { kind: 'results', rows: result.rows, total: result.total };
  // R-K20 F5: only a synced index may claim "No matches"; a project
  // whose index has never synced reads honestly as nothing-indexed.
  return result.synced === false ? { kind: 'nothing-indexed' } : { kind: 'empty' };
}

/** Title/body copy for the non-results states (contextual, never blank). */
export function searchStateCopy(outcome: KnowledgeOutcome, query: string): { title: string; body: string } {
  switch (outcome.kind) {
    case 'no-index':
      return { title: 'No index yet', body: KNOWLEDGE_NO_INDEX_HINT };
    case 'empty':
      return {
        title: `No matches for “${query}”`,
        body: 'Try different words, or widen the kind filter.',
      };
    case 'nothing-indexed':
      return {
        title: 'Nothing indexed yet',
        body: 'This project has not been indexed yet — indexing runs when a project is registered or a task completes. (CLI: `devweft knowledge search --project <id> <query>`.)',
      };
    case 'error':
      return { title: 'Search failed', body: outcome.failure.message };
    case 'results': {
      // web-ui-consistency 3.15: `total` is the filtered count before
      // slicing; without it the page length is the honest count.
      const count = outcome.total ?? outcome.rows.length;
      return { title: `${count} result${count === 1 ? '' : 's'}`, body: '' };
    }
  }
}
