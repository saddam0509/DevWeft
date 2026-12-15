// Manual design route (DW-025; ADR-017, ADR-021, ADR-028; brief QA-06;
// change design-companions task 3.5, R-P01f): when no companion is found
// (or its route is refused), the user can still import design files she
// exported herself, and Mermaid diagrams — the built-in, always-offered
// fallback. Import is file-in / evidence-out: the bytes are validated and
// copied into the task checkout's `design/` folder as task evidence.
// Nothing here executes, fetches, installs or launches anything: no
// network, no installer, no process spawn. Refusals reuse the research
// import precedents (knowledge/research.ts): oversized, executable/script
// and secret-shaped inputs are refused BEFORE anything is stored, so no
// partial evidence remains. Pure validation plus one confined file copy;
// the caller supplies the checkout root and the bytes (or a local path).
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { isAbsolute, join, relative } from 'node:path';
import { createRedactor } from '../log/index.ts';
import { BUILT_IN_MERMAID } from './catalogue.ts';
import type { CompanionDetection } from './types.ts';

/**
 * Size cap for one manual design export, in bytes. A single PNG/SVG/export
 * file is far below this; anything larger is refused before storage (the
 * research MAX_FILE_BYTES precedent at 512 KiB, widened for design files).
 */
export const MAX_DESIGN_EXPORT_BYTES = 16 * 1024 * 1024;

/** Default evidence folder inside the task checkout. */
export const DEFAULT_DESIGN_EVIDENCE_DIR = 'design';

/** Closed refusal codes for a manual import; every one stores nothing. */
export type CompanionImportRefusalCode =
  | 'oversized'
  | 'executable'
  | 'unsupported-format'
  | 'secret-path'
  | 'secret-content'
  | 'format-mismatch'
  | 'escapes-checkout'
  | 'not-found';

/** The evidence record a successful manual import returns. */
export interface CompanionImportEvidence {
  /** Forward-slash path inside the checkout, e.g. `design/screen.png`. */
  path: string;
  /** Lowercased format class of the imported file (see importFormats). */
  format: string;
  bytes: number;
  /** SHA-256 hex of the stored bytes — the evidence identity. */
  sha256: string;
  /** The source basename as supplied (never a path). */
  sourceName: string;
  importedAt: string;
  /** Mermaid stays offered alongside every import (QA-06). */
  mermaid: { id: string; available: true; alwaysOffered: true };
}

/** One manual import attempt: evidence on success, a refusal otherwise. */
export type CompanionImportResult =
  | { ok: true; evidence: CompanionImportEvidence }
  | { ok: false; code: CompanionImportRefusalCode; reason: string };

/** What the manual route offers when no companion is usable (QA-06). */
export interface ManualRouteOffer {
  /** Spec wording: "no companion found" or the route-is-available line. */
  status: string;
  message: string;
  /** Importable exported formats, as extensions with a leading dot. */
  importFormats: readonly string[];
  /** Mermaid: built in, free, always offered — never gated on detection. */
  mermaid: { id: string; name: string; available: true; alwaysOffered: true };
}

interface FormatSpec {
  format: string;
  extensions: readonly string[];
  /** Magic-byte prefix proving the payload matches the claimed format. */
  magic?: readonly number[] | undefined;
  /** Text formats are scanned for secret token shapes before storage. */
  text?: boolean;
}

const FORMATS: readonly FormatSpec[] = [
  { format: 'png', extensions: ['png'], magic: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { format: 'jpg', extensions: ['jpg', 'jpeg'], magic: [0xff, 0xd8, 0xff] },
  { format: 'gif', extensions: ['gif'], magic: [0x47, 0x49, 0x46, 0x38] },
  { format: 'webp', extensions: ['webp'], magic: [0x52, 0x49, 0x46, 0x46] },
  { format: 'bmp', extensions: ['bmp'], magic: [0x42, 0x4d] },
  { format: 'svg', extensions: ['svg'], text: true },
  { format: 'excalidraw', extensions: ['excalidraw'], text: true },
  { format: 'penpot', extensions: ['penpot'], magic: [0x50, 0x4b, 0x03, 0x04] },
  { format: 'pen', extensions: ['pen'], text: true },
  { format: 'mermaid', extensions: ['mmd', 'mermaid'], text: true },
];

/** Executable / script extensions, refused outright (research D4 precedent):
 *  a manual design import never stores anything runnable. */
const EXECUTABLE_EXTENSIONS: ReadonlySet<string> = new Set([
  'exe', 'dll', 'so', 'dylib', 'bin', 'run', 'app', 'dmg', 'msi', 'deb', 'rpm', 'pkg', 'jar', 'com', 'scr',
  'sh', 'bash', 'zsh', 'ps1', 'bat', 'cmd',
]);

/** Forward-slash basename of a path (either separator, any leading path). */
function sourceBasename(sourcePath: string): string {
  const posix = sourcePath.replace(/\\/g, '/');
  return posix.slice(posix.lastIndexOf('/') + 1);
}

/** Extension (no dot, lowercased) of a basename, or '' when none. */
function extensionOf(basename: string): string {
  const dot = basename.lastIndexOf('.');
  return dot > 0 ? basename.slice(dot + 1).toLowerCase() : '';
}

/** Secret-pattern path check (knowledge/isSecretPath precedent: .env*,
 *  private keys, certificates). Import never reads or stores these. */
function isSecretBasename(basename: string): boolean {
  if (basename.startsWith('.env')) return true;
  if (/^id_(rsa|dsa|ecdsa|ed25519)(\..*)?$/.test(basename)) return true;
  if (/\.(pem|key|crt|cer|p12|pfx|der)$/i.test(basename)) return true;
  if (/\.keystore$/i.test(basename)) return true;
  return false;
}

function hasMagic(bytes: Buffer, magic: readonly number[]): boolean {
  if (bytes.length < magic.length) return false;
  return magic.every((byte, i) => bytes[i] === byte);
}

function refuse(code: CompanionImportRefusalCode, reason: string): CompanionImportResult {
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

export interface ImportDesignFileInput {
  /** Local source path (read when `sourceBytes` is absent) — or any path
   *  whose basename names the export. URLs are refused, never fetched. */
  sourcePath: string;
  /** The exported bytes. When supplied, nothing is read from disk. */
  sourceBytes?: Buffer | undefined;
  /** Injected clock (tests pin it). Default: current time as ISO. */
  now?: (() => string) | undefined;
  /** Task checkout root; evidence lands in `<checkoutRoot>/<into>`. */
  checkoutRoot: string;
  /** Evidence folder inside the checkout. Default `design`. */
  into?: string | undefined;
  /** Size cap in bytes. Default {@link MAX_DESIGN_EXPORT_BYTES}. */
  maxBytes?: number | undefined;
  /** Secret-shape scanner for text formats; default the shared redactor
   *  (any change it makes means a secret pattern is present). */
  redact?: ((text: string) => string) | undefined;
}

/**
 * Import one exported design file as task evidence (QA-06): validate the
 * export, then copy its bytes into the checkout's evidence folder.
 *
 * Refusals (all before anything is stored): URL input, secret-pattern
 * name, executable/script or unsupported extension, oversized bytes,
 * magic-byte mismatch for raster/archive formats, secret token shapes in
 * text formats, a missing/unreadable source, and any destination that
 * escapes the checkout (traversal, absolute, or through a symlink).
 * Re-importing identical bytes is idempotent (same evidence path/hash).
 */
export function importExportedDesignFile(input: ImportDesignFileInput): CompanionImportResult {
  const basename = sourceBasename(input.sourcePath);
  const ext = extensionOf(basename);

  // URLs are never fetched: the manual route is file-in only (no network).
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(input.sourcePath) || /^www\./i.test(input.sourcePath)) {
    return refuse('unsupported-format', `import source must be a local file, not a URL: ${input.sourcePath}`);
  }

  // Secret-pattern names first (research order: secrets before class).
  if (isSecretBasename(basename)) {
    return refuse('secret-path', `secret-pattern import refused: ${basename} is never stored`);
  }

  if (EXECUTABLE_EXTENSIONS.has(ext)) {
    return refuse('executable', `executable imports are refused: .${ext} is never stored as design evidence`);
  }

  const spec = FORMATS.find((f) => f.extensions.includes(ext));
  if (spec === undefined) {
    return refuse(
      'unsupported-format',
      `unsupported design export format: .${ext || '(none)'} — import PNG, SVG, .excalidraw, .penpot, .pen or Mermaid (.mmd) instead`,
    );
  }

  // Read the bytes (injected, else the local file). Missing ⇒ refused.
  let bytes: Buffer;
  if (input.sourceBytes !== undefined) {
    bytes = Buffer.isBuffer(input.sourceBytes) ? input.sourceBytes : Buffer.from(input.sourceBytes as unknown as string, 'utf8');
  } else {
    try {
      const st = statSync(input.sourcePath);
      if (!st.isFile()) return refuse('not-found', `import source is not a file: ${input.sourcePath}`);
      bytes = readFileSync(input.sourcePath) as Buffer;
    } catch {
      return refuse('not-found', `import source not found or unreadable: ${input.sourcePath}`);
    }
  }

  // Oversized before storage (research precedent: refuse before any row).
  const cap = input.maxBytes ?? MAX_DESIGN_EXPORT_BYTES;
  if (bytes.length > cap) {
    return refuse('oversized', `oversized import refused: ${basename} (${bytes.length} bytes) exceeds the ${cap}-byte cap`);
  }

  // The payload must match the claimed format (magic bytes for binary
  // formats; WebP also carries the WEBP tag at offset 8).
  if (spec.magic !== undefined && !hasMagic(bytes, spec.magic)) {
    return refuse('format-mismatch', `format mismatch refused: ${basename} does not look like a ${spec.format} file`);
  }
  if (spec.format === 'webp' && bytes.toString('ascii', 8, 12) !== 'WEBP') {
    return refuse('format-mismatch', `format mismatch refused: ${basename} does not look like a webp file`);
  }

  // Text formats: secret token shapes are refused, never stored or redacted
  // into evidence (research D4 / QA-04 precedent — the shared redactor is
  // the single definition of "secret-shaped").
  if (spec.text === true) {
    const text = bytes.toString('utf8');
    const redact = input.redact ?? ((t: string) => createRedactor().redact(t));
    if (redact(text) !== text) {
      return refuse('secret-content', `secret-pattern import refused: ${basename} contains a secret token`);
    }
  }

  // Destination must stay inside the checkout: relative folder, and the
  // real destination (symlinks resolved) under the real checkout root.
  const parts = destParts(input.into);
  if (parts === null) {
    return refuse('escapes-checkout', `evidence destination escapes the checkout: ${input.into ?? DEFAULT_DESIGN_EVIDENCE_DIR}`);
  }
  let rootReal: string;
  try {
    rootReal = realpathSync(input.checkoutRoot);
  } catch {
    return refuse('not-found', `checkout root not found: ${input.checkoutRoot}`);
  }
  mkdirSync(join(input.checkoutRoot, ...parts), { recursive: true, mode: 0o700 });
  let destReal: string;
  try {
    destReal = realpathSync(join(rootReal, ...parts));
  } catch {
    return refuse('escapes-checkout', `evidence destination escapes the checkout: ${input.into ?? DEFAULT_DESIGN_EVIDENCE_DIR}`);
  }
  const rel = relative(rootReal, destReal);
  if (rel === '' || rel.startsWith('..') || isAbsolute(rel)) {
    return refuse('escapes-checkout', `evidence destination escapes the checkout: ${input.into ?? DEFAULT_DESIGN_EVIDENCE_DIR}`);
  }

  const destPath = join(destReal, basename);
  writeFileSync(destPath, bytes, { mode: 0o600 });

  return {
    ok: true,
    evidence: {
      path: [...parts, basename].join('/'),
      format: spec.format,
      bytes: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      sourceName: basename,
      importedAt: (input.now ?? (() => new Date().toISOString()))(),
      mermaid: { id: BUILT_IN_MERMAID.id, available: true, alwaysOffered: true },
    },
  };
}

/**
 * What the manual route offers (QA-06): import of exported files plus
 * Mermaid, always. With no companion found the status says so plainly
 * ("no companion found"); Mermaid stays offered either way — it is built
 * in and needs no detection.
 */
export function manualRouteOffer(detections: readonly CompanionDetection[]): ManualRouteOffer {
  const anyFound = detections.some((d) => d.verdict === 'found');
  const formats = [...new Set(FORMATS.flatMap((f) => f.extensions.map((e) => `.${e}`)))].sort();
  return {
    status: anyFound ? 'manual route available' : 'no companion found',
    message: anyFound
      ? 'You can also import exported design files (PNG, SVG, .excalidraw, .penpot) or use Mermaid diagrams.'
      : 'No design companion found. Import exported design files (PNG, SVG, .excalidraw, .penpot) or use Mermaid diagrams — no install is started.',
    importFormats: formats,
    mermaid: { id: BUILT_IN_MERMAID.id, name: BUILT_IN_MERMAID.name, available: true, alwaysOffered: true },
  };
}
