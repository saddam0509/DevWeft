// Research imports (project-research-artifacts task 2.1, ADR-025): learner-
// brought Markdown/text/CSV artefacts join the existing KnowledgeIndex path
// with provenance labels; images are stored as artefacts only (no OCR, no
// text indexing); PDF and URL inputs are refused until a supported parser
// exists. Every refusal happens before any bytes are stored or indexed, so
// no partial artefact remains. Nothing here touches the network.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, relative } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import type { ResearchImportResult, ResearchLabels, ResearchVerificationState, ResearchVerifyResult } from './types.ts';
import { classifyPath, isSecretPath } from './classify.ts';
import { MAX_FILE_BYTES } from './sync.ts';

/** Content classes offered for research import (project-research-artifacts D2). */
export type ResearchContentClass = 'text' | 'image' | 'pdf' | 'url' | 'unsupported';

/** Image extensions stored as artefacts without OCR or text indexing (D2). */
const IMAGE_EXTENSIONS: ReadonlySet<string> = new Set([
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'tif', 'tiff', 'svg',
]);

/** Executable extensions never imported (project-research-artifacts D4). */
const EXECUTABLE_EXTENSIONS: ReadonlySet<string> = new Set([
  'exe', 'dll', 'so', 'dylib', 'bin', 'run', 'app', 'dmg', 'msi', 'deb', 'rpm', 'pkg', 'jar', 'com', 'scr',
]);

/** Script-interpreter extensions never imported as research (project-research-artifacts D4). */
const SCRIPT_EXTENSIONS: ReadonlySet<string> = new Set(['sh', 'bash', 'zsh', 'ps1', 'bat', 'cmd']);

/** Closed verification states (project-research-artifacts D3). */
export const RESEARCH_VERIFICATION_STATES: ReadonlySet<string> = new Set([
  'unverified',
  'learner-verified',
  'tool-verified',
]);

/** Extension (no dot, lowercased) of a path's basename, or '' when none. */
export function researchExtension(relPath: string): string {
  const base = relPath.slice(relPath.lastIndexOf('/') + 1);
  const dot = base.lastIndexOf('.');
  return dot > 0 ? base.slice(dot + 1).toLowerCase() : '';
}

/**
 * Classify one research import path by content class (D2 order): URL first,
 * then PDF (refused until a parser exists), images (stored only), script /
 * executable (always refused), then the indexed text classes. Anything the
 * index cannot classify is `unsupported`.
 */
export function researchContentClass(path: string): ResearchContentClass {
  // URL inputs: never fetched; refused with the missing-parser reason.
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(path) || /^www\./i.test(path)) return 'url';
  const ext = researchExtension(path.replace(/\\/g, '/'));
  if (ext === 'pdf') return 'pdf';
  if (IMAGE_EXTENSIONS.has(ext)) return 'image';
  if (EXECUTABLE_EXTENSIONS.has(ext) || SCRIPT_EXTENSIONS.has(ext)) return 'unsupported';
  if (classifyPath(path.replace(/\\/g, '/')) !== null) return 'text';
  return 'unsupported';
}

/**
 * Validate the provenance labels of one import (D3, D5): source, date,
 * confidence, assumptions and licence are each required and non-blank; the
 * verification state, when supplied, must be one of the closed states and
 * `tool-verified` must name the check that ran. Returns the refusal reason,
 * or null when the labels are sound. `unverified` is the default state.
 */
export function researchLabelsProblem(
  labels: { source?: string; date?: string; confidence?: string; assumptions?: string; licence?: string; verification?: string; checkId?: string } | undefined,
): string | null {
  if (labels === undefined || labels === null || typeof labels !== 'object') {
    return 'import labels are required (source, date, confidence, assumptions, licence)';
  }
  for (const field of ['source', 'date', 'confidence', 'assumptions', 'licence'] as const) {
    const value = labels[field];
    if (typeof value !== 'string' || value.trim() === '') {
      return `import labels must include a non-empty ${field}`;
    }
  }
  const verification = labels.verification ?? 'unverified';
  if (!RESEARCH_VERIFICATION_STATES.has(verification)) {
    return `verification state must be one of unverified, learner-verified, tool-verified (got: ${String(labels.verification)})`;
  }
  if (verification === 'tool-verified' && (typeof labels.checkId !== 'string' || labels.checkId.trim() === '')) {
    return 'tool-verified requires the checkId of the check that ran';
  }
  return null;
}

/**
 * Normalise a validated label set for storage: trimmed fields, the closed
 * verification state (default `unverified`), and `checkId` kept only for
 * `tool-verified`.
 */
export function normalizeResearchLabels(
  labels: { source: string; date: string; confidence: string; assumptions: string; licence?: string; verification?: string; checkId?: string },
  importedAt: string,
): ResearchLabels {
  const verification = (labels.verification ?? 'unverified') as ResearchVerificationState;
  const out: ResearchLabels = {
    source: labels.source.trim(),
    date: labels.date.trim(),
    confidence: labels.confidence.trim(),
    assumptions: labels.assumptions.trim(),
    verification,
    importedAt,
  };
  if (typeof labels.licence === 'string' && labels.licence.trim() !== '') {
    out.licence = labels.licence.trim();
  }
  if (verification === 'tool-verified' && typeof labels.checkId === 'string' && labels.checkId.trim() !== '') {
    out.checkId = labels.checkId.trim();
  }
  return out;
}

export interface ImportResearchInput {
  projectId: string;
  path: string;
  labels?: { source?: string; date?: string; confidence?: string; assumptions?: string; licence?: string; verification?: string; checkId?: string };
  /** Resolve a project's source root; undefined = unknown project. */
  projectRoot: (projectId: string) => string | undefined;
  /** Directory holding stored artefact bytes, addressed by content hash. */
  artefactDir: string;
  /** File read seam (sync seam); default fs.readFileSync. */
  readFileBytes?: (absolutePath: string) => Buffer;
  /** Redactor used for indexed bodies before storage. */
  redact: (text: string) => string;
  /** Clock seam for the import timestamp. */
  now?: () => string;
}

/** Refuse one import with a reason; nothing is stored or indexed. */
function refuse(reason: string): ResearchImportResult {
  return { ok: false, reason };
}

/**
 * Import one research artefact into a project's index database (D2–D4).
 * Refusal order: unknown project → missing labels → URL/PDF parser wait →
 * executable class → path escaping the project root → secret-pattern path →
 * missing/unreadable file → oversized → secret-pattern content. On success
 * the artefact bytes are stored by content hash and text-like imports are
 * indexed; images are stored only. Every refusal happens before any row is
 * written, so no partial artefact remains.
 */
export function importResearch(db: DatabaseSync, input: ImportResearchInput): ResearchImportResult {
  const root = input.projectRoot(input.projectId);
  if (root === undefined) return refuse(`unknown project: ${input.projectId}`);

  const labelsProblem = researchLabelsProblem(input.labels);
  if (labelsProblem !== null) return refuse(labelsProblem);

  const cls = researchContentClass(input.path);
  if (cls === 'url') return refuse('URL imports are refused: no supported URL parser exists yet');
  if (cls === 'pdf') return refuse('PDF imports are refused: no supported PDF parser exists yet');

  // Path must stay inside the project root (D4): relative, no `..` escape,
  // and the real target must resolve inside the root. Percent-encoded
  // segments are decoded first so `%2e%2e` cannot smuggle an escape.
  // Escape and secret-path refusals precede the content-class refusal, so
  // `/etc/passwd` and `.env` are named for what they are, in sync order
  // (secrets → classification).
  const rawPath = input.path;
  if (isAbsolute(rawPath)) return refuse(`import path escapes the project: ${rawPath} is absolute`);
  let decoded: string;
  try {
    decoded = decodeURIComponent(rawPath);
  } catch {
    return refuse(`import path is not valid: ${rawPath}`);
  }
  const posixPath = decoded.replace(/\\/g, '/');
  if (isAbsolute(decoded) || /^[a-zA-Z]:/.test(decoded)) {
    return refuse(`import path escapes the project: ${rawPath} is absolute`);
  }
  const parts = posixPath.split('/').filter((p) => p !== '' && p !== '.');
  if (parts.some((p) => p === '..')) {
    return refuse(`import path escapes the project: ${rawPath}`);
  }
  const relPath = parts.join('/');
  if (relPath === '') return refuse(`import path is empty: ${rawPath}`);

  if (isSecretPath(relPath)) {
    return refuse(`secret-pattern import refused: ${relPath}`);
  }

  if (cls === 'unsupported') {
    const ext = researchExtension(relPath);
    if (EXECUTABLE_EXTENSIONS.has(ext) || SCRIPT_EXTENSIONS.has(ext)) {
      return refuse(`executable imports are refused: .${ext} is not a research content class`);
    }
    return refuse(`unsupported research content class: .${ext || '(none)'} is not Markdown, text, CSV, or an image`);
  }

  const absPath = join(root, ...parts);
  let rootReal: string;
  try {
    rootReal = realpathSync(root);
  } catch {
    rootReal = root;
  }
  let realPath: string;
  try {
    realPath = realpathSync(absPath);
  } catch {
    return refuse(`import file not found: ${relPath}`);
  }
  const realRel = relative(rootReal, realPath).split('\\').join('/');
  if (realRel === '' || realRel.startsWith('../') || realRel === '..' || isAbsolute(realRel)) {
    return refuse(`import path escapes the project: ${rawPath}`);
  }

  if (isSecretPath(realRel)) {
    return refuse(`secret-pattern import refused: ${relPath}`);
  }

  let buf: Buffer;
  try {
    buf = (input.readFileBytes ?? ((abs: string) => readFileSync(abs) as Buffer))(absPath);
  } catch {
    return refuse(`import file could not be read: ${relPath}`);
  }
  if (!Buffer.isBuffer(buf)) buf = Buffer.from(buf as unknown as string, 'utf8');

  if (buf.length > MAX_FILE_BYTES) {
    return refuse(`oversized import refused: ${relPath} exceeds the ${MAX_FILE_BYTES}-byte cap`);
  }

  // Text-like imports with a secret token shape are refused (D4, QA-04).
  // The shared redactor is the single definition of "secret-shaped": any
  // change it makes means a secret pattern is present. Images are binary
  // artefacts: their bytes are stored as-is, never scanned for text, and
  // never indexed.
  if (cls === 'text' && input.redact(buf.toString('utf8')) !== buf.toString('utf8')) {
    return refuse(`secret-pattern import refused: ${relPath} contains a secret token`);
  }

  const labels = normalizeResearchLabels(
    input.labels as { source: string; date: string; confidence: string; assumptions: string; licence?: string; verification?: string; checkId?: string },
    (input.now ?? (() => new Date().toISOString()))(),
  );

  const kind = cls === 'text' ? (classifyPath(relPath) ?? 'doc') : 'image';
  const stored = storeResearchArtefact(db, input.artefactDir, {
    path: relPath,
    kind,
    content: buf,
    labels,
    indexText: cls === 'text',
    redact: input.redact,
  });
  return { ok: true, path: relPath, hash: stored.hash, labels };
}

/**
 * Store one artefact by content hash inside a project's index database and
 * its artefact byte store (D5, ADR-026 reuse): bytes live at
 * `<artefactDir>/<hash>` so identical content deduplicates to one file;
 * the `research` ledger is keyed by (path, hash) so every imported version
 * is retained and addressable by its exact hash — re-importing a changed
 * version of one path never drops the earlier version (project-research-
 * artifacts 3.1). Text-like imports also get `files`/`words` rows so the
 * existing search path finds them (the newest version's body); images get
 * ledger rows only — no `words` row, so embedded text is never searchable
 * and no OCR runs. Idempotent per content: re-storing identical bytes
 * keeps the stored file and refreshes that version's provenance record.
 */
export function storeResearchArtefact(
  db: DatabaseSync,
  artefactDir: string,
  artefact: {
    path: string;
    kind: string;
    content: Buffer;
    labels: ResearchLabels;
    indexText: boolean;
    redact: (text: string) => string;
  },
): { hash: string } {
  const buf = artefact.content;
  const hash = createHash('sha256').update(buf).digest('hex');

  db.exec('BEGIN');
  try {
    mkdirSync(artefactDir, { recursive: true, mode: 0o700 });
    const dest = join(artefactDir, hash);
    if (!existsSync(dest)) {
      writeFileSync(dest, buf, { mode: 0o600 });
    }
    db.prepare(
      'INSERT INTO research(path, hash, kind, labels) VALUES(?, ?, ?, ?) ' +
        'ON CONFLICT(path, hash) DO UPDATE SET kind = excluded.kind, labels = excluded.labels',
    ).run(
      artefact.path,
      hash,
      artefact.kind,
      JSON.stringify(artefact.labels),
    );
    if (artefact.indexText) {
      const body = artefact.redact(buf.toString('utf8'));
      const prior = db.prepare('SELECT hash FROM files WHERE path = ?').get(artefact.path) as
        | { hash: string }
        | undefined;
      if (prior === undefined) {
        db.prepare('INSERT INTO words(path, body) VALUES(?, ?)').run(artefact.path, body);
        db.prepare('INSERT INTO files(path, kind, hash) VALUES(?, ?, ?)').run(artefact.path, artefact.kind, hash);
      } else if (prior.hash !== hash) {
        db.prepare('DELETE FROM words WHERE path = ?').run(artefact.path);
        db.prepare('DELETE FROM files WHERE path = ?').run(artefact.path);
        db.prepare('INSERT INTO words(path, body) VALUES(?, ?)').run(artefact.path, body);
        db.prepare('INSERT INTO files(path, kind, hash) VALUES(?, ?, ?)').run(artefact.path, artefact.kind, hash);
      }
    }
    db.exec('COMMIT');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // no transaction active; the original error below is the real failure
    }
    throw err;
  }
  return { hash };
}

/**
 * Read one stored artefact's bytes by exact content hash from its project's
 * byte store (project-research-artifacts 3.1). Returns null when the hash
 * is malformed, unrecorded in this project, missing from disk, or when the
 * stored bytes no longer hash to the requested hash — a tampered artefact
 * is never accepted as the recorded one (test-evidence delta).
 */
export function readArtefactBytes(db: DatabaseSync, artefactDir: string, hash: string): Buffer | null {
  if (!/^[0-9a-f]{64}$/.test(hash)) return null;
  const row = db.prepare('SELECT hash FROM research WHERE hash = ? LIMIT 1').get(hash) as { hash: string } | undefined;
  if (row === undefined) return null;
  let bytes: Buffer;
  try {
    bytes = readFileSync(join(artefactDir, hash)) as Buffer;
  } catch {
    return null;
  }
  return createHash('sha256').update(bytes).digest('hex') === hash ? bytes : null;
}

/**
 * Verify one stored artefact by exact content hash (project-research-
 * artifacts 3.1, ADR-026): `ok` when the stored bytes still hash to the
 * recorded hash, `tampered` (with the actual hash) when they do not, and
 * `missing` when no version of this hash is recorded in this project or
 * the stored file is gone. A malformed hash is refused, never probed.
 */
export function verifyArtefactBytes(db: DatabaseSync, artefactDir: string, hash: string): ResearchVerifyResult {
  if (!/^[0-9a-f]{64}$/.test(hash)) return { status: 'missing', hash };
  const row = db.prepare('SELECT hash FROM research WHERE hash = ? LIMIT 1').get(hash) as { hash: string } | undefined;
  if (row === undefined) return { status: 'missing', hash };
  let bytes: Buffer;
  try {
    bytes = readFileSync(join(artefactDir, hash)) as Buffer;
  } catch {
    return { status: 'missing', hash };
  }
  const actualHash = createHash('sha256').update(bytes).digest('hex');
  return actualHash === hash
    ? { status: 'ok', hash }
    : { status: 'tampered', hash, actualHash };
}

/**
 * The labels recorded for one imported path's newest version, or null when
 * it is not a research import in this project. Every retained version
 * keeps its own labels under its (path, hash) key; path lookups (search
 * hits, verification updates) address the newest import of that path.
 */
export function researchLabelsFor(db: DatabaseSync, path: string): ResearchLabels | null {
  const row = db.prepare(
    'SELECT labels FROM research WHERE path = ? ORDER BY rowid DESC LIMIT 1',
  ).get(path) as { labels: string } | undefined;
  if (row === undefined) return null;
  try {
    const parsed = JSON.parse(row.labels) as ResearchLabels;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Record a verification for one imported artefact (D3). Returns false —
 * changing nothing — when the state is not one of the closed states, when
 * `tool-verified` names no check, or when the path is not a research
 * import in this project's index.
 */
export function setResearchVerification(
  db: DatabaseSync,
  path: string,
  verification: string,
  checkId?: string,
): boolean {
  if (!RESEARCH_VERIFICATION_STATES.has(verification)) return false;
  if (verification === 'tool-verified' && (typeof checkId !== 'string' || checkId.trim() === '')) return false;
  const current = researchLabelsFor(db, path);
  if (current === null) return false;
  const next: ResearchLabels = { ...current, verification: verification as ResearchVerificationState };
  if (verification === 'tool-verified') {
    next.checkId = (checkId as string).trim();
  } else {
    delete next.checkId;
  }
  db.prepare('UPDATE research SET labels = ? WHERE rowid = (SELECT MAX(rowid) FROM research WHERE path = ?)').run(
    JSON.stringify(next),
    path,
  );
  return true;
}
