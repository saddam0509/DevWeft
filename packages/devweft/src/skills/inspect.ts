// Built-in skill inspector (ADR-024, DW-012; DW-022): examines quarantined
// skill files by reading them only — never executing, importing, or evaluating
// any skill code, install script, or lifecycle hook. Validates SKILL.md against
// the Agent Skills rules, inventories files (symlinks, executables, binaries,
// install scripts, npm lifecycle hooks, size caps), detects the licence, and
// computes the tree digest without following symlinks. Other modules import
// only `index.ts`; Node built-ins only; no network calls.
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readFileSync, readdirSync, readlinkSync, realpathSync } from 'node:fs';
import { basename, join, resolve, sep } from 'node:path';
import { BUILTIN_SCANNER_NAME, DEFAULT_INSPECTION_LIMITS, SkillsError } from './types.ts';
import type { InspectionLimits, InspectionResult, SkillFinding, SkillFindingSeverity } from './types.ts';

const LIFECYCLE_HOOKS = ['preinstall', 'install', 'postinstall', 'prepare'] as const;
const INSTALL_SCRIPTS = new Set(['setup.py', 'install.sh', 'install.ps1']);
const SKILL_NAME_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const LICENCE_ID_RE = /^[A-Za-z0-9][A-Za-z0-9.+\-]*$/;
const BINARY_HEAD_BYTES = 8192;

type EntryKind = 'dir' | 'file' | 'symlink' | 'other';

interface SkillEntry {
  /** Root-relative POSIX path. */
  rel: string;
  kind: EntryKind;
  /** Regular files only. */
  size: number;
  /** Any exec bit set (always false on Windows for plain files). */
  executable: boolean;
  /** Link target text, symlinks only. */
  linkTarget: string | null;
  /** Resolved absolute target inside the skill root, or null. */
  resolvedTarget: string | null;
  /** File bytes, regular files only (read once, reused for checks and hashing). */
  content: Buffer | null;
}

/** Options for `inspectSkill`. */
export interface InspectSkillOptions {
  /** Expected folder name for the SKILL.md name check (default: `basename(root)`). */
  expectedFolderName?: string;
  /** Size/entry caps (default: `DEFAULT_INSPECTION_LIMITS`). */
  limits?: InspectionLimits;
}

function sha256Hex(data: Buffer | string): string {
  return createHash('sha256').update(data).digest('hex');
}

function isInside(parent: string, child: string): boolean {
  return child === parent || (child + sep).startsWith(parent + sep);
}

function toPosix(rel: string): string {
  return rel.split(sep).join('/');
}

function rootRelative(root: string, absPath: string): string {
  const rel = absPath.slice(root.length).replace(/^[\\/]+/, '');
  return rel === '' ? '.' : rel.split(sep).join('/');
}

/**
 * Walk `root` collecting every entry without ever following a symlink.
 * The root itself is resolved once so escape checks compare real paths.
 */
function collectEntries(root: string, limits: InspectionLimits): { entries: SkillEntry[]; realRoot: string } {
  const realRoot = realpathSync(root);
  const entries: SkillEntry[] = [];
  const walk = (relDir: string): void => {
    const absDir = relDir === '' ? root : join(root, relDir);
    let names: string[];
    try {
      names = readdirSync(absDir);
    } catch (err) {
      throw new SkillsError(`cannot read skill directory ${absDir}: ${err instanceof Error ? err.message : String(err)}`);
    }
    for (const name of names) {
      if (entries.length >= limits.maxEntries) {
        throw new SkillsError(`skill exceeds the entry limit (${limits.maxEntries})`);
      }
      const rel = relDir === '' ? name : `${relDir}/${name}`;
      const absPath = join(root, rel);
      let st;
      try {
        st = lstatSync(absPath);
      } catch (err) {
        throw new SkillsError(`cannot stat ${absPath}: ${err instanceof Error ? err.message : String(err)}`);
      }
      if (st.isSymbolicLink()) {
        const targetText = readlinkSync(absPath);
        entries.push({
          rel,
          kind: 'symlink',
          size: 0,
          executable: false,
          linkTarget: targetText,
          resolvedTarget: resolve(join(root, relDir), targetText),
          content: null,
        });
        continue;
      }
      if (st.isDirectory()) {
        entries.push({ rel, kind: 'dir', size: 0, executable: (st.mode & 0o111) !== 0, linkTarget: null, resolvedTarget: null, content: null });
        walk(rel);
        continue;
      }
      if (st.isFile()) {
        let content: Buffer;
        try {
          content = readFileSync(absPath);
        } catch (err) {
          throw new SkillsError(`cannot read skill file ${absPath}: ${err instanceof Error ? err.message : String(err)}`);
        }
        entries.push({
          rel,
          kind: 'file',
          size: st.size,
          executable: (st.mode & 0o111) !== 0,
          linkTarget: null,
          resolvedTarget: null,
          content,
        });
        continue;
      }
      entries.push({ rel, kind: 'other', size: 0, executable: false, linkTarget: null, resolvedTarget: null, content: null });
    }
  };
  walk('');
  return { entries, realRoot };
}

function digestEntries(entries: readonly SkillEntry[]): string {
  const lines: string[] = [];
  const sorted = [...entries].sort((a, b) => (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0));
  for (const entry of sorted) {
    if (entry.kind === 'dir') lines.push(`D ${entry.rel}`);
    else if (entry.kind === 'symlink') lines.push(`L ${entry.rel} ${entry.linkTarget ?? ''}`);
    else if (entry.kind === 'file') lines.push(`F ${entry.rel} ${entry.executable ? 1 : 0} ${sha256Hex(entry.content ?? Buffer.alloc(0))}`);
    else lines.push(`O ${entry.rel}`);
  }
  return sha256Hex(lines.join('\n'));
}

/**
 * Compute the tree digest of a skill folder (ADR-024): SHA-256 over sorted
 * relative paths, entry types, the executable bit, per-file SHA-256 content
 * hashes, and symlink targets — without following symlinks. Stable across
 * copies; any content/type/link change alters it.
 */
export function treeDigest(root: string): string {
  if (!existsSync(root)) throw new SkillsError(`skill folder not found: ${root}`);
  const { entries } = collectEntries(root, DEFAULT_INSPECTION_LIMITS);
  return digestEntries(entries);
}

function parseFrontmatter(text: string): Map<string, string> | null {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  if (lines[0]?.trim() !== '---') return null;
  const out = new Map<string, string>();
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i] as string;
    if (line.trim() === '---') return out;
    const match = /^([A-Za-z0-9][A-Za-z0-9_-]*):\s*(.*)$/.exec(line);
    if (!match) continue;
    const key = (match[1] as string).trim().toLowerCase();
    let value = (match[2] as string).trim();
    if (value.length >= 2 && ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'")))) {
      value = value.slice(1, -1);
    }
    out.set(key, value);
  }
  return null;
}

function findRootEntry(entries: readonly SkillEntry[], wantedLower: string): SkillEntry | undefined {
  return entries.find(
    (e) => e.kind === 'file' && !e.rel.includes('/') && e.rel.toLowerCase() === wantedLower,
  );
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function packageJsonLicense(content: Buffer | null): string | null {
  if (content === null) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(content.toString('utf8')) as unknown;
  } catch {
    return null;
  }
  if (!isPlainObject(parsed)) return null;
  const licence = parsed['license'];
  if (typeof licence === 'string' && LICENCE_ID_RE.test(licence.trim())) return licence.trim();
  if (isPlainObject(licence) && typeof licence['type'] === 'string' && LICENCE_ID_RE.test((licence['type'] as string).trim())) {
    return (licence['type'] as string).trim();
  }
  return null;
}

/** Licence patterns in matching order (specific before generic). */
const LICENCE_PATTERNS: readonly (readonly [string, RegExp])[] = [
  ['LGPL-3.0-or-later', /GNU (LESSER|LIBRARY) GENERAL PUBLIC LICENSE/i],
  ['AGPL-3.0-only', /GNU AFFERO GENERAL PUBLIC LICENSE/i],
  ['GPL-3.0-only', /GNU GENERAL PUBLIC LICENSE/i],
  ['Apache-2.0', /Apache License/i],
  ['MPL-2.0', /Mozilla Public License/i],
  ['BSD-3-Clause', /Redistribution and use in source and binary forms/i],
  ['MIT', /\bMIT License\b|Permission is hereby granted, free of charge/i],
  ['ISC', /\bISC License\b|Permission to use, copy, modify, and\/or distribute this software/i],
  ['Unlicense', /free and unencumbered software released into the public domain/i],
  ['CC0-1.0', /CC0 1\.0 Universal|Creative Commons Legal Code/i],
];

function detectLicence(entries: readonly SkillEntry[]): string | null {
  const licenceFiles = entries
    .filter((e) => e.kind === 'file' && !e.rel.includes('/') && e.content !== null)
    .filter((e) => {
      const lower = e.rel.toLowerCase();
      return lower === 'licence' || lower === 'license' || lower === 'copying' || lower.startsWith('licence.') || lower.startsWith('license.') || lower.startsWith('copying.');
    })
    .sort((a, b) => (a.rel < b.rel ? -1 : a.rel > b.rel ? 1 : 0));
  for (const file of licenceFiles) {
    const head = (file.content as Buffer).subarray(0, 8192).toString('utf8');
    for (const [id, pattern] of LICENCE_PATTERNS) {
      if (pattern.test(head)) return id;
    }
    const firstLine = head.split('\n')[0]?.trim() ?? '';
    if (LICENCE_ID_RE.test(firstLine) && firstLine.length <= 64) return firstLine;
  }
  const pkg = findRootEntry(entries, 'package.json');
  return packageJsonLicense(pkg?.content ?? null);
}

function builtinFinding(
  severity: SkillFindingSeverity,
  code: string,
  filePath: string | null,
  message: string,
  line: number | null = null,
): SkillFinding {
  return { scanner: BUILTIN_SCANNER_NAME, scannerVersion: null, severity, code, filePath, line, message };
}

/**
 * Inspect one skill folder by reading it only (ADR-024). Records Agent Skills
 * validation, high/medium file-inventory findings, and the licence; computes
 * the tree digest; and classifies the provisional (built-in-only) risk.
 */
export function inspectSkill(root: string, options: InspectSkillOptions = {}): InspectionResult {
  if (!existsSync(root)) throw new SkillsError(`skill folder not found: ${root}`);
  const limits = options.limits ?? DEFAULT_INSPECTION_LIMITS;
  const expectedFolderName = options.expectedFolderName ?? basename(root);
  const { entries, realRoot } = collectEntries(root, limits);
  const findings: SkillFinding[] = [];

  let totalBytes = 0;
  for (const entry of entries) {
    if (entry.kind === 'symlink') {
      const target = entry.resolvedTarget as string;
      if (isInside(realRoot, target)) {
        findings.push(builtinFinding('medium', 'symlink', entry.rel, `internal symlink: ${entry.linkTarget ?? ''}`));
      } else {
        findings.push(builtinFinding('high', 'symlink-escape', entry.rel, `symlink escapes the skill folder: ${entry.linkTarget ?? ''}`));
      }
      continue;
    }
    if (entry.kind === 'dir') continue;
    if (entry.kind === 'other') {
      findings.push(builtinFinding('high', 'unsupported-entry', entry.rel, 'unsupported entry type'));
      continue;
    }
    const content = entry.content ?? Buffer.alloc(0);
    totalBytes += entry.size;
    if (entry.size > limits.maxFileBytes) {
      findings.push(builtinFinding('high', 'oversize-file', entry.rel, `file exceeds the ${limits.maxFileBytes}-byte size cap`));
    }
    if (content.subarray(0, BINARY_HEAD_BYTES).indexOf(0) >= 0) {
      findings.push(builtinFinding('high', 'binary', entry.rel, 'binary file (NUL byte in the first 8192 bytes)'));
    }
    if (entry.executable) {
      findings.push(builtinFinding('medium', 'executable', entry.rel, 'executable file'));
    }
    const baseName = entry.rel.split('/').pop() as string;
    if (INSTALL_SCRIPTS.has(baseName.toLowerCase())) {
      findings.push(builtinFinding('high', 'install-script', entry.rel, 'install script file'));
    }
    if (baseName.toLowerCase() === 'package.json') {
      let parsed: unknown;
      try {
        parsed = JSON.parse(content.toString('utf8')) as unknown;
      } catch {
        findings.push(builtinFinding('high', 'unparsable-package-json', entry.rel, 'package.json is not valid JSON'));
        parsed = null;
      }
      if (isPlainObject(parsed)) {
        const scripts = parsed['scripts'];
        if (isPlainObject(scripts)) {
          for (const hook of LIFECYCLE_HOOKS) {
            const hookValue = scripts[hook];
            if (typeof hookValue === 'string' && hookValue !== '') {
              findings.push(builtinFinding('high', `lifecycle-${hook}`, entry.rel, `npm lifecycle hook "${hook}": ${hookValue}`));
            } else if (hookValue) {
              findings.push(builtinFinding('high', `lifecycle-${hook}`, entry.rel, `npm lifecycle hook "${hook}"`));
            }
          }
        }
      }
    }
  }
  if (totalBytes > limits.maxTotalBytes) {
    findings.push(builtinFinding('high', 'oversize-total', null, `combined skill size exceeds the ${limits.maxTotalBytes}-byte total cap`));
  }

  const skillMd = findRootEntry(entries, 'skill.md');
  const frontmatter = skillMd?.content ? parseFrontmatter(skillMd.content.toString('utf8')) : null;
  if (frontmatter === null) {
    findings.push(builtinFinding('high', 'no-skill-manifest', 'SKILL.md', 'SKILL.md is missing or has no parsable frontmatter'));
  } else {
    const name = frontmatter.get('name') ?? '';
    const nameOk =
      name.length >= 1 &&
      name.length <= 64 &&
      SKILL_NAME_RE.test(name) &&
      !name.includes('--') &&
      name === expectedFolderName;
    if (!nameOk) {
      findings.push(builtinFinding('high', 'invalid-name', 'SKILL.md', `invalid SKILL.md name "${name}" (expected "${expectedFolderName}")`));
    }
    const description = frontmatter.get('description') ?? '';
    if (description === '' || description.length > 1024) {
      findings.push(
        builtinFinding(
          'high',
          'invalid-description',
          'SKILL.md',
          description === '' ? 'SKILL.md description is missing' : 'SKILL.md description exceeds 1024 characters',
        ),
      );
    }
    const allowedTools = frontmatter.get('allowed-tools') ?? '';
    if (allowedTools.trim() !== '') {
      findings.push(builtinFinding('medium', 'pre-approved-tools', 'SKILL.md', `allowed-tools: ${allowedTools.trim()}`));
    }
  }

  const licence = detectLicence(entries);
  if (licence === null) {
    findings.push(builtinFinding('medium', 'unknown-licence', null, 'no licence detected; flagged for human review'));
  }

  const provisionalRisk: SkillFindingSeverity = findings.some((f) => f.severity === 'high')
    ? 'high'
    : findings.some((f) => f.severity === 'medium')
      ? 'medium'
      : 'low';

  return { findings, licence, treeDigest: digestEntries(entries), provisionalRisk };
}

/** Root-relative POSIX path of `absPath` under `root` (exported for intake verification). */
export function relativePosix(root: string, absPath: string): string {
  return rootRelative(root, absPath);
}

/** Whether `candidate` (already resolved) sits under `parent` (already resolved), inclusive. */
export function isPathInside(parent: string, candidate: string): boolean {
  return isInside(parent, candidate);
}
