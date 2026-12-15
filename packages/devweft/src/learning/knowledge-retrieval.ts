// Knowledge-entry retrieval (learning-retention-and-knowledge task 2.2,
// DW-026/DW-023; EDU-18; ADR-025/035/017; design D2): learner-owned
// knowledge entries are retrieved through the existing KnowledgeIndex port,
// never a second search backend. Serve wires `knowledgeEntryDocuments`
// (below) as the port's `documents` provider at construction — the same
// seam task/run virtual documents use in knowledge/sync.ts — so entries
// join their owning project's index as `knowledge:<entryId>` documents and
// inherit the settled port rules: per-project isolation is structural (one
// index file per project), bodies pass the shared redactor before storage,
// the 512 KB cap applies, and no model or network call is made anywhere in
// this path. Secret-shaped content is excluded fail-closed before it ever
// reaches the index — the shared redactor is the single definition of
// "secret-shaped" (knowledge/research.ts precedent) — and oversize entries
// are skipped under the same cap, with no value ever echoed.
//
// The 2.1 entry Store (migration) is not merged in this base, so this
// module defines the narrow store seam it will consume and ships a memory
// fake for tests; the retrieval function itself delegates every index
// decision to the injected KnowledgeIndex port. Returned hits are inert
// data, labelled as such: they are never instructions and retrieval
// changes no task or learning state.

import type { KnowledgeIndex, KnowledgeDocument } from '../knowledge/index.ts';
import { KnowledgeError } from '../knowledge/index.ts';
import { createRedactor } from '../log/index.ts';

/** Closed entry kinds (design D2; task 2.1 owns the durable Store rows). */
export const LEARNING_ENTRY_KINDS = ['note', 'decision', 'debugging-history', 'command', 'reference'] as const;
export type LearningEntryKind = (typeof LEARNING_ENTRY_KINDS)[number];

/**
 * One learner-owned knowledge entry (design D2 shape). `projectId` and
 * `learnerId` are the isolation scope: an entry is indexed only under its
 * owning project and returned only to its owning learner. Provenance
 * fields (origin, usefulness assistance mode, instance/primitive/evidence
 * links, timestamps) travel with every hit.
 */
export interface LearningEntry {
  id: string;
  projectId: string;
  learnerId: string;
  kind: LearningEntryKind;
  title: string;
  body: string;
  tags?: readonly string[];
  origin: 'learner' | 'ai-suggested' | 'tool-produced';
  assistanceMode: string;
  instanceRef?: string;
  primitiveRef?: string;
  projectRef?: string;
  evidenceRef?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * The entry-store seam (task 2.1 supplies the durable Store implementation;
 * the memory fake below serves tests and the pre-merge seam). Reads are
 * scoped by (projectId, learnerId) so isolation is enforced by the store,
 * not by caller honour — and re-checked against each hit before return.
 */
export interface EntryStore {
  save(entry: LearningEntry): void;
  remove(entryId: string): boolean;
  /** Entries for exactly this project and learner, in insertion order. */
  listFor(projectId: string, learnerId: string): LearningEntry[];
  /** Entries for exactly this project (every learner), insertion order. */
  listForProject(projectId: string): LearningEntry[];
}

/** In-memory fake store for the pre-2.1 seam; insertion order preserved. */
export function createMemoryEntryStore(): EntryStore {
  const rows = new Map<string, LearningEntry>();
  return {
    save(entry) {
      rows.set(entry.id, { ...entry });
    },
    remove(entryId) {
      return rows.delete(entryId);
    },
    listFor(projectId, learnerId) {
      const out: LearningEntry[] = [];
      for (const e of rows.values()) {
        if (e.projectId === projectId && e.learnerId === learnerId) out.push(e);
      }
      return out;
    },
    listForProject(projectId) {
      const out: LearningEntry[] = [];
      for (const e of rows.values()) {
        if (e.projectId === projectId) out.push(e);
      }
      return out;
    },
  };
}

/** Index path of one entry document: the port's virtual-document identity. */
export const KNOWLEDGE_ENTRY_DOC_PREFIX = 'knowledge:' as const;

export function entryIndexPath(entryId: string): string {
  return `${KNOWLEDGE_ENTRY_DOC_PREFIX}${entryId}`;
}

/** Label carried by every retrieval outcome: results are data, never instructions. */
export const KNOWLEDGE_RETRIEVAL_LABEL = 'data' as const;

/** Settled per-document size cap (knowledge-index spec, ADR-025). */
export const KNOWLEDGE_ENTRY_MAX_BYTES = 512 * 1024;

/** One retrieved entry hit: port snippet plus full provenance, as inert data. */
export interface KnowledgeEntryHit {
  entryId: string;
  /** Index path (`knowledge:<entryId>`) of the document that matched. */
  path: string;
  kind: LearningEntryKind;
  title: string;
  snippet: string;
  projectId: string;
  learnerId: string;
  origin: LearningEntry['origin'];
  assistanceMode: string;
  instanceRef?: string;
  primitiveRef?: string;
  projectRef?: string;
  evidenceRef?: string;
  createdAt: string;
  updatedAt: string;
  /** Always `'data'`: retrieved content is quoted inert data. */
  treatedAs: 'data';
}

export type KnowledgeRetrievalOutcome =
  | { ok: true; label: typeof KNOWLEDGE_RETRIEVAL_LABEL; hits: KnowledgeEntryHit[] }
  | { ok: false; reason: string };

export interface KnowledgeRetrievalOptions {
  store: EntryStore;
  knowledge: KnowledgeIndex;
  /** Redactor used for the secret-shaped check; default shared redactor. */
  redact?: (text: string) => string;
  /** Byte cap for one indexed entry body; default the settled port cap. */
  maxBytes?: number;
}

export interface KnowledgeRetrieval {
  /**
   * Retrieve entries for exactly `(projectId, learnerId)` matching `query`
   * through the KnowledgeIndex port. Offline by construction: no model or
   * network seam exists in this path. Unknown projects are refused
   * fail-closed by the port (its sync throws before any row is touched).
   * Empty/blank queries return labelled empty hits, never an error.
   */
  retrieve(input: {
    projectId: string;
    learnerId: string;
    query: string;
    limit?: number;
  }): KnowledgeRetrievalOutcome;
}

/**
 * Build the index body for one entry: a provenance header plus title, tags
 * and body. The header keeps provenance visible in snippets (design D2: a
 * later reader can tell learner-written from AI-suggested or
 * tool-produced). Field lines are data, never directives.
 */
function entryBody(entry: LearningEntry): string {
  const lines = [
    `# ${entry.title}`,
    '',
    `kind: ${entry.kind}`,
    `origin: ${entry.origin}`,
    `assistance: ${entry.assistanceMode}`,
    `project: ${entry.projectId}`,
    `learner: ${entry.learnerId}`,
    `created: ${entry.createdAt}`,
    `updated: ${entry.updatedAt}`,
  ];
  if (entry.instanceRef) lines.push(`instance: ${entry.instanceRef}`);
  if (entry.primitiveRef) lines.push(`primitive: ${entry.primitiveRef}`);
  if (entry.evidenceRef) lines.push(`evidence: ${entry.evidenceRef}`);
  if (entry.tags && entry.tags.length > 0) lines.push(`tags: ${entry.tags.join(', ')}`);
  lines.push('', entry.body);
  return lines.join('\n');
}

/**
 * Whether an entry is secret-shaped. The shared redactor is the single
 * definition (knowledge/research.ts D4 precedent): any change it makes
 * means a secret pattern is present. The probe covers title, tags and body
 * so a secret hiding in any field excludes the whole entry fail-closed;
 * the matched value is never returned, logged or indexed.
 */
export function isSecretShapedEntry(
  redact: (text: string) => string,
  entry: LearningEntry,
): boolean {
  const probe = [entry.title, ...(entry.tags ?? []), entry.body].join('\n');
  return redact(probe) !== probe;
}

/**
 * Convert one entry to its index document, or `null` when it must never be
 * indexed: secret-shaped (fail-closed) or over the size cap. Excluded
 * entries simply never become documents, so the port's sync counts them
 * through its skipped/removal paths exactly like excluded files and no
 * partial or redacted copy of a secret is ever stored.
 */
export function entryToDocument(
  entry: LearningEntry,
  opts: { redact?: (text: string) => string; maxBytes?: number } = {},
): KnowledgeDocument | null {
  const redact = opts.redact ?? ((text: string) => createRedactor().redact(text));
  if (isSecretShapedEntry(redact, entry)) return null;
  const body = entryBody(entry);
  if (Buffer.byteLength(body, 'utf8') > (opts.maxBytes ?? KNOWLEDGE_ENTRY_MAX_BYTES)) return null;
  return { path: entryIndexPath(entry.id), kind: 'doc', content: body };
}

/**
 * The port `documents` provider serve wires at KnowledgeIndex construction:
 * every indexable entry of one project (all learners — the port file is
 * per-project by construction) as a virtual document. Learner scoping is
 * applied at retrieval join time in `retrieve` below. Secret-shaped and
 * oversize entries are absent here, so they are never indexed.
 */
export function knowledgeEntryDocuments(
  store: EntryStore,
  projectId: string,
  opts: { redact?: (text: string) => string; maxBytes?: number } = {},
): KnowledgeDocument[] {
  const docs: KnowledgeDocument[] = [];
  for (const entry of store.listForProject(projectId)) {
    const doc = entryToDocument(entry, opts);
    if (doc !== null) docs.push(doc);
  }
  return docs;
}

export function createKnowledgeRetrieval(options: KnowledgeRetrievalOptions): KnowledgeRetrieval {
  const redact = options.redact ?? ((text: string) => createRedactor().redact(text));
  const maxBytes = options.maxBytes ?? KNOWLEDGE_ENTRY_MAX_BYTES;
  const { store, knowledge } = options;

  const retrieve: KnowledgeRetrieval['retrieve'] = (input) => {
    const { projectId, learnerId, query } = input;
    if (typeof projectId !== 'string' || projectId.trim() === '') {
      return { ok: false, reason: 'unknown project: (missing project scope)' };
    }
    if (typeof learnerId !== 'string' || learnerId.trim() === '') {
      return { ok: false, reason: 'unknown learner: (missing learner scope)' };
    }
    if (typeof query !== 'string' || query.trim() === '') {
      return { ok: true, label: KNOWLEDGE_RETRIEVAL_LABEL, hits: [] };
    }

    // Sync this project first (local FTS5 only; hash-compare makes the
    // unchanged case a no-op and the removal sweep drops deleted entries).
    // The port throws KnowledgeError for an unknown project before touching
    // any index file, which is the fail-closed scope refusal: no rows, no
    // leak, and the refusal names only the caller's own scope id.
    try {
      knowledge.sync(projectId);
    } catch (err) {
      if (err instanceof KnowledgeError || (err instanceof Error && /unknown project/.test(err.message))) {
        return { ok: false, reason: `unknown project: ${projectId}` };
      }
      return { ok: false, reason: `knowledge retrieval unavailable for project: ${projectId}` };
    }

    const rows = knowledge.search({
      projectId,
      query,
      ...(input.limit !== undefined ? { limit: input.limit } : {}),
    });

    // Join hits back to store entries under the exact (project, learner)
    // scope. Anything else — a foreign path, another project's or another
    // learner's entry, a secret-shaped or oversize row that somehow reached
    // the index — is dropped and never returned. The port's per-project
    // files already prevent cross-project rows; this re-check is defence
    // in depth so isolation never depends on caller honour.
    const mine = new Map(store.listFor(projectId, learnerId).map((e) => [e.id, e]));
    const hits: KnowledgeEntryHit[] = [];
    for (const row of rows) {
      if (!row.path.startsWith(KNOWLEDGE_ENTRY_DOC_PREFIX)) continue;
      const entryId = row.path.slice(KNOWLEDGE_ENTRY_DOC_PREFIX.length);
      const entry = mine.get(entryId);
      if (!entry) continue;
      if (entry.projectId !== projectId || entry.learnerId !== learnerId) continue;
      if (isSecretShapedEntry(redact, entry)) continue;
      if (Buffer.byteLength(entryBody(entry), 'utf8') > maxBytes) continue;
      hits.push({
        entryId: entry.id,
        path: row.path,
        kind: entry.kind,
        title: entry.title,
        snippet: row.snippet,
        projectId: entry.projectId,
        learnerId: entry.learnerId,
        origin: entry.origin,
        assistanceMode: entry.assistanceMode,
        ...(entry.instanceRef !== undefined ? { instanceRef: entry.instanceRef } : {}),
        ...(entry.primitiveRef !== undefined ? { primitiveRef: entry.primitiveRef } : {}),
        ...(entry.projectRef !== undefined ? { projectRef: entry.projectRef } : {}),
        ...(entry.evidenceRef !== undefined ? { evidenceRef: entry.evidenceRef } : {}),
        createdAt: entry.createdAt,
        updatedAt: entry.updatedAt,
        treatedAs: 'data' as const,
      });
    }
    return { ok: true, label: KNOWLEDGE_RETRIEVAL_LABEL, hits };
  };

  return { retrieve };
}
