// KnowledgeIndex port (ADR-025): per-project SQLite FTS5 index behind an
// injectable surface. Other modules import only this file (ADR-029).
// Construction is controller-side (ADR-017): the module opens only its own
// per-project index files, never the main store. MCP/CLI/API exposure is
// M3-02; here only the port's search/sync/rebuild are exposed.

import { readFileSync } from 'node:fs';
import { createRedactor } from '../log/index.ts';
import type { KnowledgeIndex as KnowledgeIndexPort, KnowledgeIndexOptions, SyncCounts } from './types.ts';
import { KnowledgeError } from './types.ts';
import { discardIndexFile, hasTrigramTable, openIndexFile } from './indexfile.ts';
import type { IndexFileHandle } from './indexfile.ts';
import { normalizeLimit, searchIndex, trigramSnippet } from './search.ts';
import { syncIndex } from './sync.ts';

export { KnowledgeError } from './types.ts';
export type {
  KnowledgeDocument,
  KnowledgeIndex,
  KnowledgeIndexOptions,
  KnowledgeKind,
  KnowledgeSearchResult,
  SyncCounts,
  SyncReason,
} from './types.ts';

/** Assemble the KnowledgeIndex port over per-project FTS5 files (ADR-025). */
export function createKnowledgeIndex(options: KnowledgeIndexOptions): KnowledgeIndexPort {
  const redactor = options.redactor ?? createRedactor();
  const readFileBytes = options.readFileBytes ?? ((abs: string) => readFileSync(abs) as Buffer);
  const trigramEnabled = (projectId: string): boolean => options.trigram?.(projectId) ?? false;
  const documents = options.documents ?? (() => []);

  const open = new Map<string, IndexFileHandle>();
  let closed = false;

  const assertOpen = (): void => {
    if (closed) throw new KnowledgeError('knowledge index is closed');
  };

  const handleFor = (projectId: string, opts: { create: boolean }): IndexFileHandle | undefined => {
    const existing = open.get(projectId);
    if (existing) return existing;
    if (!opts.create) return undefined;
    const handle = openIndexFile({
      dataRoot: options.dataRoot,
      projectId,
      trigram: trigramEnabled(projectId),
      onCorrupt: options.onCorrupt,
    });
    open.set(projectId, handle);
    return handle;
  };

  const requireKnownProject = (projectId: string): string => {
    const root = options.projectRoot(projectId);
    if (root === undefined) {
      throw new KnowledgeError(`unknown project: ${projectId}`);
    }
    return root;
  };

  /** Open lazily, reconciling the trigram setting against current options. */
  const openForSync = (projectId: string): IndexFileHandle => {
    requireKnownProject(projectId);
    const existing = open.get(projectId);
    if (existing) {
      // Reconcile trigram on/off against the current setting.
      const want = trigramEnabled(projectId);
      const have = hasTrigramTable(existing.db);
      if (want !== have) {
        existing.close();
        open.delete(projectId);
        return handleFor(projectId, { create: true }) as IndexFileHandle;
      }
      return existing;
    }
    return handleFor(projectId, { create: true }) as IndexFileHandle;
  };

  const runSync = (projectId: string, handle: IndexFileHandle): SyncCounts => {
    return syncIndex(handle.db, projectId, {
      projectRoot: options.projectRoot,
      documents,
      redact: (text) => redactor.redact(text),
      readFileBytes,
      trigramEnabled: hasTrigramTable(handle.db),
    });
  };

  const index: KnowledgeIndexPort = {
    search(input) {
      assertOpen();
      const { projectId, query } = input;
      const limit = normalizeLimit(input.limit);
      if (limit <= 0) return [];
      const handle = handleFor(projectId, { create: true }) as IndexFileHandle;
      // A freshly rebuilt (corrupt) index has no rows yet: rebuild from
      // source before serving search results (knowledge-index spec).
      if (handle.rebuilt && options.projectRoot(projectId) !== undefined) {
        runSync(projectId, handle);
      }
      const results = searchIndex(handle.db, query, limit);
      // Fill snippets for trigram-only hits from the trigram index itself.
      for (const r of results) {
        if (r.snippet === '') {
          r.snippet = trigramSnippet(handle.db, r.path, query);
        }
      }
      return results;
    },

    sync(projectId, _syncOptions) {
      assertOpen();
      const handle = openForSync(projectId);
      return runSync(projectId, handle);
    },

    rebuild(projectId) {
      assertOpen();
      requireKnownProject(projectId);
      const existing = open.get(projectId);
      if (existing) {
        existing.close();
        open.delete(projectId);
      }
      discardIndexFile(options.dataRoot, projectId);
      const handle = openForSync(projectId);
      return runSync(projectId, handle);
    },

    synced(projectId) {
      assertOpen();
      const handle = open.get(projectId) ?? handleFor(projectId, { create: true });
      if (!handle) return false;
      const row = handle.db.prepare("SELECT value FROM meta WHERE key = 'last-sync-at'").get() as { value?: string } | undefined;
      return row?.value !== undefined && row.value !== '';
    },

    documentCount(projectId) {
      assertOpen();
      const handle = open.get(projectId) ?? handleFor(projectId, { create: true });
      if (!handle) return 0;
      const row = handle.db.prepare('SELECT COUNT(*) AS n FROM files').get() as { n?: number } | undefined;
      return typeof row?.n === 'number' ? row.n : 0;
    },

    close() {
      if (closed) return;
      closed = true;
      for (const handle of open.values()) handle.close();
      open.clear();
    },
  };
  return index;
}
