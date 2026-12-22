// KnowledgeIndex port types (ADR-025). The port is realised by
// indexfile.ts/search.ts/sync.ts and assembled in index.ts; other modules
// import only index.ts. Methods are synchronous: sync runs in the controller
// process against a local file, and the archived contract fixes the shapes.

/** Content classes the index may return (knowledge-index spec, ADR-025). */
export type KnowledgeKind = 'doc' | 'spec' | 'adr' | 'task' | 'code';

/** One search hit. `score` is -bm25, so higher is better; `snippet` excerpts the stored (redacted) body. */
export interface KnowledgeSearchResult {
  path: string;
  kind: KnowledgeKind;
  snippet: string;
  score: number;
  /** Research-import labels, present only on imported artefacts (project-research-artifacts 2.1). */
  research?: ResearchLabels;
}

/** Closed verification states for an imported artefact (project-research-artifacts D3). */
export type ResearchVerificationState = 'unverified' | 'learner-verified' | 'tool-verified';

/**
 * A target an artefact can be linked to by exact version/hash
 * (project-research-artifacts 3.3, D6): a task, a requirement, or a
 * mission chapter. The discriminated union is closed — anything else is
 * refused at the port boundary, never stored.
 */
export type ResearchLinkTarget =
  | { kind: 'task'; taskId: string }
  | { kind: 'requirement'; requirementId: string }
  | { kind: 'chapter'; missionId: string; chapterId: string };

/** Result of one artefact-link attempt (project-research-artifacts 3.3). */
export type ResearchLinkResult = { ok: true; hash: string } | { ok: false; reason: string };

/**
 * One linked artefact as listed for its target (project-research-artifacts
 * 3.3): exact version (= content hash), licence and verification state,
 * with the full provenance labels of the cited version.
 */
export interface LinkedArtefact {
  hash: string;
  /** The path the cited version was imported from. */
  path: string;
  /** Exact artefact version; always the content hash it is addressed by. */
  version: string;
  /** Licence of the cited version (present on imports made under 3.1+). */
  licence?: string;
  verification: ResearchVerificationState;
  labels: ResearchLabels;
}

/** Provenance labels every research import records (project-research-artifacts D3, D5). */
export interface ResearchLabels {
  source: string;
  date: string;
  confidence: string;
  assumptions: string;
  verification: ResearchVerificationState;
  importedAt: string;
  /** Licence under which the artefact was imported (project-research-artifacts 3.1, DX-05). Required at import; older records predating the licence field may lack it. */
  licence?: string;
  /** Named check that earned `tool-verified`; present only then. */
  checkId?: string;
}

/** Verification outcome for one stored research artefact (project-research-artifacts 3.1, ADR-026). */
export type ResearchVerifyResult =
  | { status: 'ok'; hash: string }
  | { status: 'tampered'; hash: string; actualHash: string }
  | { status: 'missing'; hash: string };

/**
 * One entry of a selection-bound export manifest (project-research-
 * artifacts 4.2, D6): an artefact the learner selected, named by its
 * exact version (= content hash), with licence and full provenance.
 */
export interface ExportManifestEntry {
  hash: string;
  /** Exact artefact version; always the content hash it is addressed by. */
  version: string;
  /** The path the cited version was imported from. */
  path: string;
  /** Licence of the cited version (present on imports made under 3.1+). */
  licence?: string;
  verification: ResearchVerificationState;
  labels: ResearchLabels;
}

/**
 * The export manifest for one selection (project-research-artifacts 4.2):
 * exactly the learner-selected artefacts that exist in this project at
 * their exact selected versions — never an unselected artefact, never a
 * newer version of a selected name, never another project's artefact.
 * An empty selection yields an empty manifest.
 */
export interface ResearchExportManifest {
  projectId: string;
  entries: ExportManifestEntry[];
}

/** Result of one research import attempt (project-research-artifacts 2.1). */
export type ResearchImportResult =
  | { ok: true; path: string; hash: string; labels: ResearchLabels }
  | { ok: false; reason: string };

/** Result of recording one artefact's bytes by content hash (design-companions 3.3 reuse). */
export type ResearchRecordResult = { ok: true; hash: string } | { ok: false; reason: string };

/** Why a sync ran. `task-completed` is accepted now; the controller trigger lands with serve wiring. */
export type SyncReason = 'manual' | 'task-completed' | 'rebuild' | 'startup';

/** Per-sync outcome counts (knowledge-index spec: "Sync triggers and counts"). */
export interface SyncCounts {
  added: number;
  updated: number;
  removed: number;
  skipped: number;
}

/**
 * A virtual document supplied by the caller (task history, run summaries).
 * `path` is its index identity (e.g. `task:<id>`, `run:<id>`); `content` is
 * redacted and size-capped exactly like file content.
 */
export interface KnowledgeDocument {
  path: string;
  kind: KnowledgeKind;
  content: string;
}

/** Error type for port misuse (unknown project, closed index). */
export class KnowledgeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'KnowledgeError';
  }
}

/** The KnowledgeIndex port (archived knowledge-index contract, ADR-025). */
export interface KnowledgeIndex {
  /**
   * Search one project's index. Never returns rows from another project.
   * Empty/blank queries and no-match queries return `[]`, never an error.
   */
  search(input: { projectId: string; query: string; limit?: number }): KnowledgeSearchResult[];
  /** Incrementally sync one project's index from its source tree. */
  sync(projectId: string, options?: { reason?: SyncReason }): SyncCounts;
  /** Discard the index file and rebuild it from source (sync counts with reason `rebuild`). */
  rebuild(projectId: string): SyncCounts;
  /**
   * R-K20 F5: true once any sync has completed for this project (the
   * durable `meta` `last-sync-at` marker). Unknown projects report
   * false — never an error — so surfaces can honestly render
   * "Nothing indexed yet" instead of "No matches".
   */
  synced(projectId: string): boolean;
  /** R-K20 F5: number of indexed documents (`files` rows); 0 for unknown projects. */
  documentCount(projectId: string): number;
  /**
   * Import one research artefact into this project's index (R-P03b 2.1,
   * project-research-artifacts D1–D4): Markdown/text/CSV are stored and
   * indexed; images are stored only (no OCR, no indexing); PDF and URL
   * inputs are refused until a supported parser exists. Unsafe or
   * oversized files are refused before storage or indexing. The import
   * records its provenance labels; `unverified` is the default state and
   * is never upgraded by importing, re-indexing, or restart.
   */
  importResearch(input: {
    projectId: string;
    path: string;
    labels?: { source?: string; date?: string; confidence?: string; assumptions?: string; licence?: string; verification?: string; checkId?: string };
  }): ResearchImportResult;
  /**
   * Record already-validated artefact bytes by exact content hash
   * (design-companions 3.3 evidence-link reuse; ADR-025, ADR-026):
   * bytes are stored in the project's hash-addressed byte store and
   * ledgered with the supplied provenance labels, WITHOUT text indexing
   * — so design exports (`.penpot`, `.pen`, large PNGs) become linkable
   * by exact hash without becoming searchable text. The caller owns
   * input validation; this method records content only, refuses unknown
   * projects, and never indexes.
   */
  recordArtefact(input: {
    projectId: string;
    path: string;
    kind: string;
    content: Buffer;
    labels: ResearchLabels;
  }): ResearchRecordResult;
  /**
   * Read one stored research artefact's bytes by exact content hash
   * (project-research-artifacts 3.1); null when absent, another project's,
   * or when the stored bytes no longer hash to the requested hash (a
   * tampered artefact is never accepted as the recorded one).
   */
  readArtefact(input: { projectId: string; hash: string }): Buffer | null;
  /**
   * Verify one stored research artefact by exact content hash
   * (project-research-artifacts 3.1, ADR-026): `ok`, `tampered` (with the
   * actual hash), or `missing`. Unknown projects report `missing` with the
   * requested hash — no content, path or owner of another project leaks.
   */
  verifyArtefact(input: { projectId: string; hash: string }): ResearchVerifyResult;
  /**
   * Record a verification for an imported artefact (R-P03b 2.1). Returns
   * false — changing nothing — for unknown paths, other projects, or a
   * `tool-verified` claim without the `checkId` that ran.
   */
  setVerification(input: { projectId: string; path: string; verification: string; checkId?: string }): boolean;
  /**
   * Link one stored research artefact to a task, requirement or mission
   * chapter by its exact content hash (project-research-artifacts 3.3;
   * DW-013, DW-026; ADR-025, ADR-026; DX-05). Exact-hash addressing only:
   * paths, malformed hashes and hashes not recorded in this project are
   * refused and create no link, so a link never silently follows a newer
   * import of the same name. Idempotent per (hash, target).
   */
  linkArtefact(input: { projectId: string; hash: string; target: ResearchLinkTarget }): ResearchLinkResult;
  /**
   * List exactly the artefacts linked to one target, each with its exact
   * version, hash, licence and verification state (project-research-
   * artifacts 3.3). An artefact that exists in the project but was never
   * linked to the target is never listed; unknown projects and invalid
   * targets list nothing.
   */
  artefactsFor(input: { projectId: string; target: ResearchLinkTarget }): LinkedArtefact[];
  /**
   * Build the selection-bound export manifest for one project
   * (project-research-artifacts 4.2, D6; DW-015, DW-026; ADR-026,
   * ADR-035; DX-05). The caller selects artefacts by exact content
   * hash; the manifest lists exactly those selected hashes that are
   * recorded in this project and whose stored bytes still verify to
   * the hash, each entry carrying exact version, hash, licence and
   * provenance. Unselected artefacts, paths, malformed or unknown
   * hashes, tampered bytes and another project's hashes contribute
   * nothing and leak nothing (the R-P03e isolation guard). Entries are
   * ordered by hash, so the manifest is deterministic regardless of
   * selection order or duplicates. An empty (or all-refused) selection
   * exports nothing: an empty manifest, and no bytes are written to any
   * export destination by this call — artefact copies are the caller's
   * subsequent step via `readArtefact`. Building a manifest touches no
   * store for an unknown project.
   */
  exportArtefacts(input: { projectId: string; hashes: readonly string[] }): ResearchExportManifest;
  /** Close every open index file. Idempotent. */
  close(): void;
}

/** Construction options for `createKnowledgeIndex`. */
export interface KnowledgeIndexOptions {
  /** Data root from `Platform.paths()`; index files live under `<dataRoot>/projects/<segment>/knowledge.db`. */
  dataRoot: string;
  /** Resolve a project's source root directory; `undefined` means unknown project. */
  projectRoot: (projectId: string) => string | undefined;
  /** Per-project trigram opt-in (default: off). Reconciled on every open/sync. */
  trigram?: (projectId: string) => boolean;
  /** Virtual documents (task history, run summaries) for a project. Default: none. */
  documents?: (projectId: string) => KnowledgeDocument[];
  /** Redactor applied to indexed bodies before storage. Default: `createRedactor()` from the log module. */
  redactor?: { redact(text: string): string };
  /** Called when a corrupt index file is detected and rebuilt (message is redacted by the caller). */
  onCorrupt?: ((projectId: string, message: string) => void) | undefined;
  /** Injectable seam for tests: file reads that may fail (unreadable-file scenario without chmod). */
  readFileBytes?: (absolutePath: string) => Buffer;
  /** Clock seam for import timestamps (tests pin it). Default: current time as ISO. */
  now?: () => string;
}
