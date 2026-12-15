// Learner-owned knowledge entries (R-Q08c1 learning-retention-and-knowledge
// task 2.1; DW-026/DW-022; EDU-18; AC-31; ADR-017/026; design D2/D9): notes,
// decisions, debugging history, reusable commands and project-linked
// references as Store records (migration 24) with provenance — origin,
// instance/primitive/project links, an evidence link for save-from-error,
// assistance mode and timestamps. Entries are learner-owned data only:
// they live in the Store, never in pack directories, and this path makes
// no model call and no network call. Edits create revision snapshots
// (history preserved); delete removes the entry and its index rows while
// linked evidence stays intact. Unknown kinds/origins/assistance modes
// are refused fail-closed; outcomes are values, never throws, mirroring
// assessment.ts/instances.ts.
import type {
  KnowledgeEntryKind,
  KnowledgeEntryOrigin,
  LearningAssistanceMode,
  Store,
  StoredKnowledgeEntry,
  StoredKnowledgeEntryRevision,
  StoredKnowledgeIndexRow,
} from '../store/index.ts';
/** Entry kinds (design D2) — the closed set. */
export const KNOWLEDGE_ENTRY_KINDS = [
  'note',
  'decision',
  'debugging-history',
  'command',
  'reference',
] as const satisfies readonly KnowledgeEntryKind[];

export type LearningKnowledgeEntryKind = (typeof KNOWLEDGE_ENTRY_KINDS)[number];

/** Provenance origins (design D2) — the closed set, attribution vocabulary. */
export const KNOWLEDGE_ENTRY_ORIGINS = [
  'learner',
  'ai-generated',
  'tool-result',
  'unattributed',
] as const satisfies readonly KnowledgeEntryOrigin[];

export type LearningKnowledgeEntryOrigin = (typeof KNOWLEDGE_ENTRY_ORIGINS)[number];

/** Assistance modes (R-Q04c design D5) — the closed set an entry may carry. */
export const KNOWLEDGE_ENTRY_ASSISTANCE_MODES = [
  'full-guidance',
  'practice-with-hints',
  'challenge',
  'independent',
  'professional-collaboration',
] as const satisfies readonly LearningAssistanceMode[];

const KIND_SET: ReadonlySet<string> = new Set(KNOWLEDGE_ENTRY_KINDS);
const ORIGIN_SET: ReadonlySet<string> = new Set(KNOWLEDGE_ENTRY_ORIGINS);
const ASSISTANCE_SET: ReadonlySet<string> = new Set(KNOWLEDGE_ENTRY_ASSISTANCE_MODES);

/** Why a knowledge-entry operation refused — closed set, stable for callers. */
export type KnowledgeEntryRefusalReason =
  | 'invalid-input'
  | 'missing-evidence'
  | 'not-found';

/** Outcome of a knowledge-entry operation: a value, or a refusal with its reason. */
export type KnowledgeEntryOutcome<T> =
  | { status: 'ok'; value: T }
  | { status: 'refused'; reason: KnowledgeEntryRefusalReason; detail: string };

/** Input for saving one knowledge entry (task 2.1). */
export interface SaveKnowledgeEntryInput {
  entryId: string;
  kind: LearningKnowledgeEntryKind;
  title: string;
  body: string;
  tags?: readonly string[];
  /** Project scope; entries are never listed across projects. */
  projectRef: string;
  /** Stable primitive id the entry relates to, or null. */
  primitiveRef?: string | null;
  /** Learning instance id the entry relates to, or null. */
  instanceRef?: string | null;
  /** Evidence link (e.g. `evidence:<sha256>`), or null. */
  evidenceRef?: string | null;
  origin: LearningKnowledgeEntryOrigin;
  /** Assistance mode in force when saved, or null when none applies. */
  assistanceMode?: LearningAssistanceMode | null;
}

/** Input for save-from-error: the same entry plus a required evidence link. */
export interface SaveFromErrorInput extends SaveKnowledgeEntryInput {
  /** Link to the failed check's evidence reference; required (AC-31). */
  evidenceRef: string;
}

/** Partial edit for `revise` (present keys only); an edit snapshots a revision. */
export interface ReviseKnowledgeEntryInput {
  title?: string;
  body?: string;
  tags?: readonly string[];
}

/** Outcome value of a delete: whether a row existed (design D9). */
export interface DeleteKnowledgeEntryResult {
  entryId: string;
  deleted: boolean;
}

/** The knowledge-entry port the learning runtime consumes (task 2.1). */
export interface LearningKnowledgeEntries {
  save(input: SaveKnowledgeEntryInput): KnowledgeEntryOutcome<StoredKnowledgeEntry>;
  saveFromError(input: SaveFromErrorInput): KnowledgeEntryOutcome<StoredKnowledgeEntry>;
  get(entryId: string): KnowledgeEntryOutcome<StoredKnowledgeEntry | null>;
  listForProject(projectRef: string): StoredKnowledgeEntry[];
  revise(entryId: string, patch: ReviseKnowledgeEntryInput): KnowledgeEntryOutcome<StoredKnowledgeEntry>;
  listRevisions(entryId: string): StoredKnowledgeEntryRevision[];
  indexRowsForEntry(entryId: string): StoredKnowledgeIndexRow[];
  delete(entryId: string): KnowledgeEntryOutcome<DeleteKnowledgeEntryResult>;
}

function ok<T>(value: T): KnowledgeEntryOutcome<T> {
  return { status: 'ok', value };
}

function refused<T>(reason: KnowledgeEntryRefusalReason, detail: string): KnowledgeEntryOutcome<T> {
  return { status: 'refused', reason, detail };
}

function errText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function nonEmpty(v: unknown): v is string {
  return typeof v === 'string' && v.trim() !== '';
}

function errDetail(prefix: string, err: unknown): string {
  return `${prefix}: ${errText(err)}`;
}

/** Validate a save input; returns a refusal detail string, or null when valid. */
function validateSave(input: SaveKnowledgeEntryInput): string | null {
  if (!input || typeof input !== 'object') return 'save needs a knowledge entry';
  for (const field of ['entryId', 'title', 'body', 'projectRef'] as const) {
    if (!nonEmpty(input[field])) return `save needs a non-empty ${field}`;
  }
  if (!KIND_SET.has(input.kind)) {
    return `save: unknown knowledge entry kind "${String(input.kind)}"`;
  }
  if (!ORIGIN_SET.has(input.origin)) {
    return `save: unknown knowledge entry origin "${String(input.origin)}"`;
  }
  if (input.assistanceMode != null && !ASSISTANCE_SET.has(input.assistanceMode)) {
    return `save: unknown assistance mode "${String(input.assistanceMode)}"`;
  }
  if (input.tags !== undefined && !Array.isArray(input.tags)) {
    return 'save: tags must be an array';
  }
  return null;
}

/** Create the knowledge-entry port over one durable store (ADR-017). */
export function createLearningKnowledgeEntries(store: Store): LearningKnowledgeEntries {
  function save(input: SaveKnowledgeEntryInput): KnowledgeEntryOutcome<StoredKnowledgeEntry> {
    const invalid = validateSave(input);
    if (invalid !== null) return refused('invalid-input', invalid);
    if (store.getKnowledgeEntry(input.entryId) !== null) {
      return refused('invalid-input', `save: knowledge entry "${input.entryId}" already exists`);
    }
    try {
      return ok(store.insertKnowledgeEntry({
        entryId: input.entryId,
        kind: input.kind,
        title: input.title,
        body: input.body,
        ...(input.tags !== undefined ? { tags: [...input.tags] } : {}),
        projectRef: input.projectRef,
        primitiveRef: nonEmpty(input.primitiveRef) ? input.primitiveRef : null,
        instanceRef: nonEmpty(input.instanceRef) ? input.instanceRef : null,
        evidenceRef: nonEmpty(input.evidenceRef) ? input.evidenceRef : null,
        origin: input.origin,
        assistanceMode: input.assistanceMode ?? null,
      }));
    } catch (err) {
      return refused('invalid-input', errDetail('save failed', err));
    }
  }

  // AC-31 save-from-error: the lesson text is stored linked to the failed
  // check's evidence. An entry saved from an error without an evidence
  // link has no anchor to verify against, so it is refused fail-closed
  // and stores nothing (design D2 provenance).
  function saveFromError(input: SaveFromErrorInput): KnowledgeEntryOutcome<StoredKnowledgeEntry> {
    if (!input || typeof input !== 'object') {
      return refused('invalid-input', 'saveFromError needs a knowledge entry');
    }
    if (!nonEmpty(input.evidenceRef)) {
      return refused(
        'missing-evidence',
        'saveFromError: no evidence link supplied; refusing to store a lesson saved from an error with nothing linked',
      );
    }
    return save(input);
  }

  function get(entryId: string): KnowledgeEntryOutcome<StoredKnowledgeEntry | null> {
    if (!nonEmpty(entryId)) return refused('invalid-input', 'get needs an entry id');
    try {
      return ok(store.getKnowledgeEntry(entryId));
    } catch (err) {
      return refused('invalid-input', errDetail('get failed', err));
    }
  }

  function listForProject(projectRef: string): StoredKnowledgeEntry[] {
    if (!nonEmpty(projectRef)) return [];
    return store.listKnowledgeEntriesForProject(projectRef);
  }

  function revise(
    entryId: string,
    patch: ReviseKnowledgeEntryInput,
  ): KnowledgeEntryOutcome<StoredKnowledgeEntry> {
    if (!nonEmpty(entryId)) return refused('invalid-input', 'revise needs an entry id');
    if (!patch || typeof patch !== 'object') return refused('invalid-input', 'revise needs an edit');
    if (patch.title !== undefined && !nonEmpty(patch.title)) {
      return refused('invalid-input', 'revise: title must be a non-empty string');
    }
    if (patch.body !== undefined && !nonEmpty(patch.body)) {
      return refused('invalid-input', 'revise: body must be a non-empty string');
    }
    if (patch.tags !== undefined && !Array.isArray(patch.tags)) {
      return refused('invalid-input', 'revise: tags must be an array');
    }
    try {
      return ok(store.reviseKnowledgeEntry(entryId, {
        ...(patch.title !== undefined ? { title: patch.title } : {}),
        ...(patch.body !== undefined ? { body: patch.body } : {}),
        ...(patch.tags !== undefined ? { tags: [...patch.tags] } : {}),
      }));
    } catch (err) {
      const message = errText(err);
      if (/unknown knowledge entry/.test(message)) {
        return refused('not-found', `revise: no knowledge entry "${entryId}" to revise`);
      }
      return refused('invalid-input', errDetail('revise failed', err));
    }
  }

  function listRevisions(entryId: string): StoredKnowledgeEntryRevision[] {
    if (!nonEmpty(entryId)) return [];
    return store.listKnowledgeEntryRevisions(entryId);
  }

  function indexRowsForEntry(entryId: string): StoredKnowledgeIndexRow[] {
    if (!nonEmpty(entryId)) return [];
    return store.listKnowledgeIndexRowsForEntry(entryId);
  }

  // Delete removes the entry and its index rows (revisions cascade) in one
  // store transaction; the evidence the entry referenced stays intact
  // (design D9). A missing entry is an honest refusal, never a pretend ok.
  function deleteEntry(entryId: string): KnowledgeEntryOutcome<DeleteKnowledgeEntryResult> {
    if (!nonEmpty(entryId)) return refused('invalid-input', 'delete needs an entry id');
    try {
      const deleted = store.deleteKnowledgeEntry(entryId);
      if (!deleted) {
        return refused('not-found', `delete: no knowledge entry "${entryId}" to delete`);
      }
      return ok({ entryId, deleted: true });
    } catch (err) {
      return refused('invalid-input', errDetail('delete failed', err));
    }
  }

  return {
    save,
    saveFromError,
    get,
    listForProject,
    revise,
    listRevisions,
    indexRowsForEntry,
    delete: deleteEntry,
  };
}
