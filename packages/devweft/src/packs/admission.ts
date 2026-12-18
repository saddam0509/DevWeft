// Pack admission walk and safe copy (R-Q02/R-Q03): classify every entry with
// lstat before any copy, reject links, special files, collisions, deceptive
// names, oversized trees and executables; copy with O_NOFOLLOW and identity
// re-verification; scan text files for secret-shaped content. Node built-ins only.
import { closeSync, constants, fstatSync, lstatSync, mkdirSync, openSync, readFileSync, readSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { SECRET_PATTERNS } from '../vault/index.ts';

export const MAX_PACK_ENTRIES = 4096;
export const MAX_PACK_FILE_BYTES = 64 * 1024 * 1024;
export const MAX_PACK_TOTAL_BYTES = 256 * 1024 * 1024;
export const MAX_PACK_PATH_CHARS = 240;
export const MAX_PACK_PATH_DEPTH = 32;

export const EXECUTABLE_EXTENSIONS: ReadonlySet<string> = new Set([
  '.exe', '.dll', '.so', '.dylib', '.bin', '.com', '.msi', '.bat', '.cmd', '.ps1', '.vbs', '.vbe',
  '.jar', '.appimage', '.app', '.command', '.desktop', '.lnk', '.url', '.hta', '.cpl', '.scr',
  '.wasm', '.sh', '.bash', '.zsh', '.fish', '.pyc', '.pyo', '.node', '.class',
]);

const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;
const CONTROL_OR_BIDI = /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/;

export interface AdmissionIssue {
  path: string;
  reason: string;
}

export interface PackEntry {
  rel: string;
  size: number;
  mode: number;
  dev: number;
  ino: number;
}

export type AdmissionResult =
  | { ok: true; entries: PackEntry[]; totalBytes: number }
  | { ok: false; issues: AdmissionIssue[] };

export class PackAdmissionError extends Error {
  readonly issues: AdmissionIssue[];
  constructor(message: string, issues: AdmissionIssue[] = []) {
    super(message);
    this.name = 'PackAdmissionError';
    this.issues = issues;
  }
}

function isExecutableByMagic(head: Buffer): boolean {
  if (head.length >= 4) {
    if (head[0] === 0x7f && head[1] === 0x45 && head[2] === 0x4c && head[3] === 0x46) return true; // ELF
    if (head[0] === 0x00 && head[1] === 0x61 && head[2] === 0x73 && head[3] === 0x6d) return true; // wasm
    const magic = head.readUInt32BE(0);
    if (
      magic === 0xfeedface || magic === 0xfeedfacf || magic === 0xcefaedfe || magic === 0xcffaedfe ||
      magic === 0xcafebabe || magic === 0xbebafeca
    ) {
      return true; // Mach-O
    }
  }
  if (head.length >= 2 && head[0] === 0x4d && head[1] === 0x5a) return true; // PE ("MZ")
  return false;
}

/** True when a file is executable by magic bytes, extension or POSIX exec bit. */
export function isExecutableFile(absPath: string, relPath: string, mode: number): { executable: boolean; reason: string } {
  const base = relPath.split('/').pop() ?? relPath;
  const dot = base.lastIndexOf('.');
  const ext = dot > 0 ? base.slice(dot).toLowerCase() : '';
  if (EXECUTABLE_EXTENSIONS.has(ext)) return { executable: true, reason: `executable extension ${ext}` };
  const fd = openSync(absPath, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
  try {
    const head = Buffer.alloc(8);
    const n = readSync(fd, head, 0, 8, 0);
    if (isExecutableByMagic(head.subarray(0, n))) return { executable: true, reason: 'executable binary magic' };
  } finally {
    closeSync(fd);
  }
  if (process.platform !== 'win32' && (mode & 0o111) !== 0) return { executable: true, reason: 'POSIX executable bit set' };
  return { executable: false, reason: '' };
}

function checkSegment(segment: string, issues: AdmissionIssue[], rel: string): void {
  if (segment === '' || segment === '.' || segment === '..') {
    issues.push({ path: rel, reason: 'empty or traversal path segment' });
    return;
  }
  if (segment.includes('/') || segment.includes('\\')) {
    issues.push({ path: rel, reason: 'path separator or backslash in entry name' });
  }
  if (CONTROL_OR_BIDI.test(segment)) {
    issues.push({ path: rel, reason: 'control or bidirectional override character in name' });
  }
  if (segment.includes(':')) issues.push({ path: rel, reason: 'colon in name is refused on every OS' });
  if (segment.endsWith('.') || segment.endsWith(' ')) {
    issues.push({ path: rel, reason: 'trailing dot or space in name' });
  }
  if (WINDOWS_RESERVED.test(segment)) {
    issues.push({ path: rel, reason: 'Windows reserved device name' });
  }
}

/**
 * Walk a local pack folder without following links. Returns the classified
 * regular-file entries or every issue found; never writes anything.
 */
export function classifyPackFolder(root: string, options: { maxEntries?: number; maxFileBytes?: number; maxTotalBytes?: number } = {}): AdmissionResult {
  const maxEntries = options.maxEntries ?? MAX_PACK_ENTRIES;
  const maxFileBytes = options.maxFileBytes ?? MAX_PACK_FILE_BYTES;
  const maxTotalBytes = options.maxTotalBytes ?? MAX_PACK_TOTAL_BYTES;
  const issues: AdmissionIssue[] = [];
  let rootStat;
  try {
    rootStat = lstatSync(root);
  } catch {
    return { ok: false, issues: [{ path: '.', reason: `pack source folder not found: ${root}` }] };
  }
  if (rootStat.isSymbolicLink()) {
    return { ok: false, issues: [{ path: '.', reason: 'pack source folder is a symlink; refusing to follow it' }] };
  }
  if (!rootStat.isDirectory()) {
    return { ok: false, issues: [{ path: '.', reason: 'pack source is not a folder (folder import only, no archives)' }] };
  }
  const entries: PackEntry[] = [];
  let totalBytes = 0;
  const seenCaseFold = new Map<string, string>();
  const walk = (dir: string, relDir: string, depth: number): void => {
    let names: string[];
    try {
      names = readdirSync(dir);
    } catch {
      issues.push({ path: relDir || '.', reason: 'folder is not readable' });
      return;
    }
    for (const name of names) {
      const rel = relDir === '' ? name : `${relDir}/${name}`;
      const abs = join(dir, name);
      if (entries.length + 1 > maxEntries && issues.length === 0) {
        issues.push({ path: rel, reason: `entry count exceeds bound ${maxEntries}` });
        return;
      }
      checkSegment(name, issues, rel);
      if (rel.length > MAX_PACK_PATH_CHARS) {
        issues.push({ path: rel, reason: `path length ${rel.length} exceeds bound ${MAX_PACK_PATH_CHARS}` });
      }
      const folded = rel.normalize('NFC').toLowerCase();
      const previous = seenCaseFold.get(folded);
      if (previous !== undefined && issues.length === 0) {
        issues.push({ path: rel, reason: `duplicate or case-colliding entry (collides with "${previous}")` });
      } else if (previous === undefined) {
        seenCaseFold.set(folded, rel);
      }
      let st;
      try {
        st = lstatSync(abs);
      } catch {
        issues.push({ path: rel, reason: 'entry disappeared during the admission walk' });
        continue;
      }
      if (st.isSymbolicLink()) {
        issues.push({ path: rel, reason: 'symlink refused (never followed, even inside the tree)' });
        continue;
      }
      if (st.isDirectory()) {
        if (depth + 1 > MAX_PACK_PATH_DEPTH) {
          issues.push({ path: rel, reason: `path depth exceeds bound ${MAX_PACK_PATH_DEPTH}` });
          continue;
        }
        walk(abs, rel, depth + 1);
        continue;
      }
      if (!st.isFile()) {
        issues.push({ path: rel, reason: 'device or special file refused' });
        continue;
      }
      if (st.nlink > 1) {
        issues.push({ path: rel, reason: `hardlink refused (link count ${st.nlink})` });
        continue;
      }
      if (st.size > maxFileBytes) {
        issues.push({ path: rel, reason: `file size ${st.size} exceeds bound ${maxFileBytes}` });
        continue;
      }
      totalBytes += st.size;
      if (totalBytes > maxTotalBytes) {
        issues.push({ path: rel, reason: `total expanded size ${totalBytes} exceeds bound ${maxTotalBytes}` });
        continue;
      }
      entries.push({ rel, size: st.size, mode: st.mode, dev: st.dev, ino: st.ino });
    }
  };
  walk(root, '', 1);
  if (issues.length > 0) return { ok: false, issues };
  entries.sort((a, b) => a.rel.localeCompare(b.rel));
  return { ok: true, entries, totalBytes };
}

/** Refuse executable entries for local packs (R-Q03 task 2.3). */
export function assertNoExecutables(entries: readonly PackEntry[], sourceRoot: string): void {
  const issues: AdmissionIssue[] = [];
  for (const entry of entries) {
    const check = isExecutableFile(join(sourceRoot, entry.rel), entry.rel, entry.mode);
    if (check.executable) issues.push({ path: entry.rel, reason: `executable refused for local packs (${check.reason})` });
  }
  if (issues.length > 0) throw new PackAdmissionError('executable entries refused at admission', issues);
}

/**
 * Copy classified entries into `stagingRoot`, re-verifying each file's
 * identity (dev, ino, type, size, nlink) through an O_NOFOLLOW descriptor and
 * writing copies with no execute bits.
 */
export function copyAdmittedTree(entries: readonly PackEntry[], sourceRoot: string, stagingRoot: string): void {
  mkdirSync(stagingRoot, { recursive: true, mode: 0o700 });
  const noFollow = constants.O_NOFOLLOW ?? 0;
  for (const entry of entries) {
    const source = join(sourceRoot, entry.rel);
    const target = join(stagingRoot, entry.rel);
    const parent = join(target, '..');
    mkdirSync(parent, { recursive: true, mode: 0o700 });
    let fd: number;
    try {
      fd = openSync(source, constants.O_RDONLY | noFollow);
    } catch {
      throw new PackAdmissionError(`entry could not be opened safely: ${entry.rel}`, [{ path: entry.rel, reason: 'open with O_NOFOLLOW failed (entry changed or is a link)' }]);
    }
    try {
      const st = fstatSync(fd);
      if (
        !st.isFile() || st.dev !== entry.dev || st.ino !== entry.ino || st.size !== entry.size || st.nlink !== 1
      ) {
        throw new PackAdmissionError(`entry changed between walk and copy: ${entry.rel}`, [{ path: entry.rel, reason: 'identity mismatch (dev/ino/size/type/link count)' }]);
      }
      const buffer = Buffer.alloc(entry.size);
      let offset = 0;
      while (offset < entry.size) {
        const n = readSync(fd, buffer, offset, entry.size - offset, offset);
        if (n <= 0) break;
        offset += n;
      }
      if (offset !== entry.size) {
        throw new PackAdmissionError(`entry size changed while copying: ${entry.rel}`, [{ path: entry.rel, reason: 'short read (file changed while copying)' }]);
      }
      writeFileSync(target, buffer, { mode: 0o644, flag: 'wx' });
    } finally {
      closeSync(fd);
    }
  }
}

/**
 * Scan admissible text files for secret-shaped content using the vault's
 * SECRET_PATTERNS. Findings name file, line and kind only — never the value.
 */
export function scanPackSecrets(entries: readonly PackEntry[], sourceRoot: string): AdmissionIssue[] {
  const issues: AdmissionIssue[] = [];
  const noFollow = constants.O_NOFOLLOW ?? 0;
  for (const entry of entries) {
    const source = join(sourceRoot, entry.rel);
    let buffer: Buffer;
    try {
      const fd = openSync(source, constants.O_RDONLY | noFollow);
      try {
        const st = fstatSync(fd);
        if (!st.isFile() || st.size !== entry.size || st.nlink !== 1) continue;
        buffer = Buffer.alloc(entry.size);
        let offset = 0;
        while (offset < entry.size) {
          const n = readSync(fd, buffer, offset, entry.size - offset, offset);
          if (n <= 0) break;
          offset += n;
        }
        if (offset !== entry.size) continue;
      } finally {
        closeSync(fd);
      }
    } catch {
      continue;
    }
    if (buffer.includes(0)) continue; // binary content is not scanned as text
    const lines = buffer.toString('utf8').split('\n');
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i] as string;
      for (const pattern of SECRET_PATTERNS) {
        pattern.re.lastIndex = 0;
        if (pattern.re.test(line)) {
          issues.push({ path: entry.rel, reason: `secret-shaped content (${pattern.kind}) at line ${i + 1}` });
          break;
        }
      }
    }
  }
  return issues;
}

/** Read one text file from a checked folder without following links (helpers/tests). */
export function readAdmittedFile(sourceRoot: string, rel: string): string {
  const fd = openSync(join(sourceRoot, rel), constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
  try {
    return readFileSync(fd, 'utf8');
  } finally {
    closeSync(fd);
  }
}
