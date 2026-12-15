// Design-file evidence links (DW-025; ADR-017, ADR-025, ADR-026; change
// design-companions task 3.3, R-P01g): a file the user saved into the task
// checkout's `design/` folder becomes task evidence linked by its EXACT
// sha256 through the existing KnowledgeIndex artefact path — record the
// bytes by hash (`recordArtefact`), then `linkArtefact` to the task. The
// link names the version it cites and never follows a newer save of the
// same name. Checkout-confined only: traversal, absolute paths and
// symlink escapes (realpath inside the real checkout root) are refused
// before anything is recorded, and no partial link remains. Nothing here
// executes, fetches, installs or launches anything (3.1 stays separate);
// the checkout file itself is never modified. Input validation reuses
// the 3.5 manual import gate (format allowlist + magic proof, oversized /
// executable / secret refusals) by importing the bytes through the same
// path first and only proceeding on success.
import { createHash } from 'node:crypto';
import { readFileSync, realpathSync, statSync } from 'node:fs';
import { isAbsolute, join, relative } from 'node:path';
import type { KnowledgeIndex, LinkedArtefact } from '../knowledge/index.ts';
import { DEFAULT_DESIGN_EVIDENCE_DIR, importExportedDesignFile } from './manual.ts';

/** Closed refusal codes for one evidence-link attempt; every one links nothing. */
export type DesignEvidenceRefusalCode =
  | 'invalid-input'
  | 'outside-checkout'
  | 'outside-design-folder'
  | 'not-found'
  | 'hash-mismatch'
  | 'recording-unavailable'
  | 'recording-refused'
  | 'format-mismatch';

/** The evidence record a successful link returns: the file plus its task link. */
export interface DesignEvidenceLink {
  /** Forward-slash path inside the checkout, e.g. `design/screen.png`. */
  path: string;
  /** Lowercased format class of the file. */
  format: string;
  bytes: number;
  /** SHA-256 hex of the linked bytes — the evidence identity. */
  sha256: string;
  /** The mirroring manual-import evidence record. */
  sourceName: string;
  importedAt: string;
  /** The task this exact version is linked to. */
  taskId: string;
  /** The project the evidence is recorded in. */
  projectId: string;
}

/** One evidence-link attempt: the link on success, a refusal otherwise. */
export type DesignEvidenceLinkResult =
  | { ok: true; evidence: DesignEvidenceLink }
  | { ok: false; code: DesignEvidenceRefusalCode; reason: string };

export interface LinkDesignFileInput {
  projectId: string;
  taskId: string;
  /** Task checkout root; the file must live under its design folder. */
  checkoutRoot: string;
  /** Forward-slash checkout-relative path, e.g. `design/screen.png`. */
  designPath: string;
  /** Evidence folder inside the checkout. Default `design`. */
  into?: string | undefined;
  /** When supplied, the current bytes must hash to exactly this value. */
  expectedSha256?: string | undefined;
  /** Injected clock (tests pin it). Default: current time as ISO. */
  now?: (() => string) | undefined;
  /** Size cap in bytes. Default {@link MAX_DESIGN_EXPORT_BYTES}. */
  maxBytes?: number | undefined;
  /** Secret-shape scanner seam, forwarded to the manual import gate. */
  redact?: ((text: string) => string) | undefined;
}

const SHA256_RE = /^[0-9a-f]{64}$/;

function refuse(code: DesignEvidenceRefusalCode, reason: string): DesignEvidenceLinkResult {
  return { ok: false, code, reason };
}

/** Normalise the evidence folder: forward-slash, relative, no `..`. */
function destParts(into: string | undefined): string[] | null {
  const raw = into ?? DEFAULT_DESIGN_EVIDENCE_DIR;
  const posix = raw.replace(/\\/g, '/');
  if (isAbsolute(raw) || /^[a-zA-Z]:/.test(raw)) return null;
  const parts = posix.split('/').filter((p) => p !== '' && p !== '.');
  if (parts.length === 0 || parts.some((p) => p === '..')) return null;
  return parts;
}

/**
 * Link one checkout design file to a task as evidence by exact sha256
 * (3.3): the file must live under the checkout's design folder
 * (realpath-confined, symlinks resolved), its bytes must pass the 3.5
 * manual import gate, and — when `expectedSha256` is supplied — must hash
 * to exactly that value. The bytes are then recorded by hash in the
 * project's KnowledgeIndex artefact store (no text indexing) and linked
 * to `{kind:'task', taskId}` by exact hash. Idempotent per (hash, task):
 * re-linking identical bytes keeps one link. Every refusal happens
 * before anything is recorded, so no partial link remains.
 */
export function linkDesignFileAsEvidence(
  index: KnowledgeIndex,
  input: LinkDesignFileInput,
): DesignEvidenceLinkResult {
  if (typeof input.projectId !== 'string' || input.projectId.trim() === '') {
    return refuse('invalid-input', 'linking requires a non-empty projectId');
  }
  if (typeof input.taskId !== 'string' || input.taskId.trim() === '') {
    return refuse('invalid-input', 'linking requires a non-empty taskId');
  }
  if (input.expectedSha256 !== undefined && !SHA256_RE.test(input.expectedSha256)) {
    return refuse('invalid-input', 'expectedSha256 must be a 64-character lowercase hex SHA-256 hash');
  }

  const parts = destParts(input.into);
  if (parts === null) {
    return refuse('outside-checkout', `evidence folder escapes the checkout: ${input.into ?? DEFAULT_DESIGN_EVIDENCE_DIR}`);
  }
  const designDir = parts.join('/');

  // The path must name a file under the design folder — by relative path
  // first (absolute/traversal refused), then by realpath (symlinks).
  const rawPath = input.designPath;
  if (typeof rawPath !== 'string' || rawPath.trim() === '') {
    return refuse('invalid-input', 'linking requires a design file path');
  }
  if (isAbsolute(rawPath) || /^[a-zA-Z]:/.test(rawPath)) {
    return refuse('outside-checkout', `design file escapes the checkout: ${rawPath} is absolute`);
  }
  const posixPath = rawPath.replace(/\\/g, '/');
  const relParts = posixPath.split('/').filter((p) => p !== '' && p !== '.');
  if (relParts.some((p) => p === '..')) {
    return refuse('outside-checkout', `design file escapes the checkout: ${rawPath}`);
  }
  const relPath = relParts.join('/');
  if (relPath === '') return refuse('invalid-input', 'design file path is empty');
  if (!relPath.startsWith(`${designDir}/`)) {
    return refuse(
      'outside-design-folder',
      `only files under the design folder can be linked as evidence: ${relPath} is not under ${designDir}/`,
    );
  }

  let rootReal: string;
  try {
    rootReal = realpathSync(input.checkoutRoot);
  } catch {
    return refuse('not-found', `checkout root not found: ${input.checkoutRoot}`);
  }
  let fileReal: string;
  try {
    fileReal = realpathSync(join(rootReal, ...relParts));
  } catch {
    return refuse('not-found', `design file not found: ${relPath}`);
  }
  const rel = relative(rootReal, fileReal).split('\\').join('/');
  if (rel === '' || rel.startsWith('../') || rel === '..' || isAbsolute(rel)) {
    return refuse('outside-checkout', `design file escapes the checkout: ${rawPath}`);
  }
  if (!rel.startsWith(`${designDir}/`)) {
    return refuse(
      'outside-design-folder',
      `only files under the design folder can be linked as evidence: ${relPath} resolves outside ${designDir}/`,
    );
  }

  let bytes: Buffer;
  try {
    if (!statSync(fileReal).isFile()) {
      return refuse('not-found', `design file is not a file: ${relPath}`);
    }
    bytes = readFileSync(fileReal) as Buffer;
  } catch {
    return refuse('not-found', `design file not found or unreadable: ${relPath}`);
  }
  if (!Buffer.isBuffer(bytes)) bytes = Buffer.from(bytes as unknown as string, 'utf8');

  const sha256 = createHash('sha256').update(bytes).digest('hex');
  if (input.expectedSha256 !== undefined && sha256 !== input.expectedSha256) {
    return refuse(
      'hash-mismatch',
      `evidence hash mismatch refused: ${relPath} now hashes to ${sha256}, not the expected ${input.expectedSha256} — nothing is linked`,
    );
  }

  // Reuse the 3.5 manual import gate (format allowlist + magic proof,
  // oversized / executable / secret refusals) BEFORE recording anything:
  // the import re-validates and copies the same bytes into the same
  // checkout-relative path (idempotent overwrite), returning the exact
  // sha256 identity. Map its closed refusals onto 3.3 codes.
  const imported = importExportedDesignFile({
    sourcePath: relPath,
    sourceBytes: bytes,
    checkoutRoot: input.checkoutRoot,
    into: designDir,
    ...(input.maxBytes !== undefined ? { maxBytes: input.maxBytes } : {}),
    ...(input.redact !== undefined ? { redact: input.redact } : {}),
    ...(input.now !== undefined ? { now: input.now } : {}),
  });
  if (!imported.ok) {
    const code: DesignEvidenceRefusalCode =
      imported.code === 'escapes-checkout'
        ? 'outside-checkout'
        : imported.code === 'not-found'
          ? 'not-found'
          : imported.code === 'format-mismatch'
            ? 'format-mismatch'
            : 'recording-refused';
    return refuse(code, imported.reason);
  }
  if (imported.evidence.sha256 !== sha256) {
    return refuse('hash-mismatch', `evidence hash mismatch refused: recorded bytes differ from the checkout file — nothing is linked`);
  }

  // Record the bytes by exact hash (no text indexing), then link by that
  // hash to the task. A port without the recording seam refuses honestly
  // instead of fabricating a link.
  if (typeof index.recordArtefact !== 'function') {
    return refuse('recording-unavailable', 'the knowledge index does not record artefacts by hash; the design file is not linked');
  }
  const now = (input.now ?? (() => new Date().toISOString()))();
  const recorded = index.recordArtefact({
    projectId: input.projectId,
    path: relPath,
    kind: imported.evidence.format,
    content: bytes,
    labels: {
      source: `task checkout design file (${imported.evidence.format})`,
      date: now.slice(0, 10),
      confidence: 'exact content hash',
      assumptions: 'linked by exact sha256',
      verification: 'unverified',
      importedAt: now,
    },
  });
  if (!recorded.ok) {
    return refuse('recording-refused', recorded.reason);
  }
  if (recorded.hash !== sha256) {
    return refuse('hash-mismatch', 'recorded artefact hash differs from the checkout file hash — nothing is linked');
  }

  const linked = index.linkArtefact({
    projectId: input.projectId,
    hash: sha256,
    target: { kind: 'task', taskId: input.taskId },
  });
  if (!linked.ok) {
    return refuse('recording-refused', linked.reason);
  }

  return {
    ok: true,
    evidence: {
      path: relPath,
      format: imported.evidence.format,
      bytes: bytes.length,
      sha256,
      sourceName: imported.evidence.sourceName,
      importedAt: now,
      taskId: input.taskId,
      projectId: input.projectId,
    },
  };
}

/**
 * List exactly the design files linked as evidence for one task (3.3):
 * each entry names the linked version's exact hash, path and provenance.
 * An unlinked checkout file is never listed; unknown projects and
 * invalid tasks list nothing.
 */
export function listDesignEvidenceForTask(
  index: KnowledgeIndex,
  input: { projectId: string; taskId: string },
): LinkedArtefact[] {
  if (typeof input?.projectId !== 'string' || input.projectId.trim() === '') return [];
  if (typeof input?.taskId !== 'string' || input.taskId.trim() === '') return [];
  return index.artefactsFor({ projectId: input.projectId, target: { kind: 'task', taskId: input.taskId } });
}
