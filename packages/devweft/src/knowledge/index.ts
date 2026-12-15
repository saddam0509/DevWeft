// KnowledgeIndex port (ADR-025): per-project SQLite FTS5 index behind an
// injectable surface. Other modules import only this file (ADR-029).
// Construction is controller-side (ADR-017): the module opens only its own
// per-project index files, never the main store. MCP/CLI/API exposure is
// M3-02; here only the port's search/sync/rebuild are exposed.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createRedactor } from '../log/index.ts';
import type { KnowledgeIndex as KnowledgeIndexPort, KnowledgeIndexOptions, SyncCounts } from './types.ts';
import { KnowledgeError } from './types.ts';
import { discardIndexFile, hasTrigramTable, openIndexFile, projectSegment } from './indexfile.ts';
import type { IndexFileHandle } from './indexfile.ts';
import {
  buildResearchExportManifest,
  importResearch,
  linkResearchArtefact,
  listLinkedArtefacts,
  readArtefactBytes,
  setResearchVerification,
  storeResearchArtefact,
  verifyArtefactBytes,
} from './research.ts';
import { normalizeLimit, searchIndex, trigramSnippet } from './search.ts';
import { syncIndex } from './sync.ts';

export { KnowledgeError } from './types.ts';
export type {
  ExportManifestEntry,
  KnowledgeDocument,
  KnowledgeIndex,
  KnowledgeIndexOptions,
  KnowledgeKind,
  KnowledgeSearchResult,
  LinkedArtefact,
  ResearchExportManifest,
  ResearchImportResult,
  ResearchLabels,
  ResearchLinkResult,
  ResearchLinkTarget,
  ResearchRecordResult,
  ResearchVerificationState,
  ResearchVerifyResult,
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
      // Unknown project: nothing is searchable and no store is created —
      // probing an unregistered id touches no disk and names no other
      // project's rows (project-research-artifacts 4.1, QA-24).
      if (options.projectRoot(projectId) === undefined) return [];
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

    importResearch(input) {
      assertOpen();
      const { projectId } = input;
      const root = options.projectRoot(projectId);
      if (root === undefined) {
        return { ok: false, reason: `unknown project: ${projectId}` } as const;
      }
      const handle = openForSync(projectId);
      const artefactDir = join(options.dataRoot, 'projects', projectSegment(projectId), 'research');
      return importResearch(handle.db, {
        projectId,
        path: input.path,
        ...(input.labels !== undefined ? { labels: input.labels } : {}),
        projectRoot: options.projectRoot,
        artefactDir,
        readFileBytes,
        redact: (text) => redactor.redact(text),
        ...(options.now !== undefined ? { now: options.now } : {}),
      });
    },

    recordArtefact(input) {
      assertOpen();
      const { projectId } = input;
      // Unknown project: refuse without creating any store or leaking rows.
      if (options.projectRoot(projectId) === undefined) {
        return { ok: false, reason: `unknown project: ${projectId}` } as const;
      }
      const handle = openForSync(projectId);
      const artefactDir = join(options.dataRoot, 'projects', projectSegment(projectId), 'research');
      // Reuse the artefact byte store (indexText: false): bytes recorded
      // by hash for exact-hash linking, never searchable text (3.3).
      const stored = storeResearchArtefact(handle.db, artefactDir, {
        path: input.path,
        kind: input.kind,
        content: input.content,
        labels: input.labels,
        indexText: false,
        redact: (text) => redactor.redact(text),
      });
      return { ok: true, hash: stored.hash } as const;
    },

    readArtefact(input) {
      assertOpen();
      const { projectId, hash } = input;
      // Unknown project: nothing is readable (no leak of other projects' rows).
      if (options.projectRoot(projectId) === undefined) return null;
      const handle = handleFor(projectId, { create: true });
      if (!handle) return null;
      const artefactDir = join(options.dataRoot, 'projects', projectSegment(projectId), 'research');
      return readArtefactBytes(handle.db, artefactDir, hash);
    },

    verifyArtefact(input) {
      assertOpen();
      const { projectId, hash } = input;
      // Unknown project: report the requested hash as missing; no other
      // project's content, paths or owners leak through the verdict.
      if (options.projectRoot(projectId) === undefined) return { status: 'missing', hash } as const;
      const handle = handleFor(projectId, { create: true });
      if (!handle) return { status: 'missing', hash } as const;
      const artefactDir = join(options.dataRoot, 'projects', projectSegment(projectId), 'research');
      return verifyArtefactBytes(handle.db, artefactDir, hash);
    },

    setVerification(input) {
      assertOpen();
      const { projectId, path } = input;
      if (options.projectRoot(projectId) === undefined) return false;
      const handle = open.get(projectId) ?? handleFor(projectId, { create: true });
      if (!handle) return false;
      return setResearchVerification(handle.db, path, input.verification, input.checkId);
    },

    linkArtefact(input) {
      assertOpen();
      const { projectId, hash } = input;
      // Unknown project: refuse without probing another project's store —
      // no content, path or owner of another project leaks through reasons.
      if (options.projectRoot(projectId) === undefined) {
        return { ok: false, reason: `unknown project: ${projectId}` } as const;
      }
      const handle = handleFor(projectId, { create: true });
      if (!handle) return { ok: false, reason: `unknown project: ${projectId}` } as const;
      return linkResearchArtefact(handle.db, hash, input.target);
    },

    artefactsFor(input) {
      assertOpen();
      const { projectId } = input;
      if (options.projectRoot(projectId) === undefined) return [];
      const handle = handleFor(projectId, { create: true });
      if (!handle) return [];
      const artefactDir = join(options.dataRoot, 'projects', projectSegment(projectId), 'research');
      return listLinkedArtefacts(handle.db, artefactDir, input.target);
    },

    exportArtefacts(input) {
      assertOpen();
      const { projectId } = input;
      // Unknown project: an empty manifest, and no store is created —
      // probing an unregistered id touches no disk and names no other
      // project's artefacts (project-research-artifacts 4.1 guard).
      if (options.projectRoot(projectId) === undefined) {
        return { projectId, entries: [] } as const;
      }
      const handle = handleFor(projectId, { create: true });
      if (!handle) return { projectId, entries: [] } as const;
      const artefactDir = join(options.dataRoot, 'projects', projectSegment(projectId), 'research');
      const hashes = Array.isArray(input.hashes) ? input.hashes : [];
      return buildResearchExportManifest(handle.db, artefactDir, projectId, hashes);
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
