// Safe local-scope directory browser for opening existing projects (project-open-and-workspace-resume).
// Read-only, bounded (200 entries), zero symlink traversal, skips credential dirs.

import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';

export interface BrowseEntry {
  name: string;
  path: string;
  hasGit: boolean;
  hasOpenSpec: boolean;
  hasPackageJson: boolean;
  hasDocs: boolean;
  suggestedId: string | null;
  defaultBranch: string | null;
  alreadyRegistered: boolean;
}

export interface BrowseRootShortcut {
  label: string;
  path: string;
}

export interface BrowseResult {
  path: string | null;
  parent: string | null;
  roots: BrowseRootShortcut[];
  entries: BrowseEntry[];
  truncated: boolean;
}

export interface BrowseOptions {
  registeredPaths?: ReadonlySet<string>;
  platform?: NodeJS.Platform;
  home?: string;
  maxEntries?: number;
}

const SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  '.ssh',
  '.gnupg',
  '.aws',
  '.azure',
  '.kube',
  '.docker',
  'AppData',
  '$Recycle.Bin',
  'System Volume Information',
  'Windows',
]);

/** Derive a safe lowercase slug project id from a folder name. */
export function suggestProjectId(dirPath: string): string | null {
  const base = basename(dirPath).toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
  if (!base) return null;
  return base.slice(0, 48);
}

/** Read the current branch name from `.git/HEAD` without spawning git. */
export function readDefaultBranch(dirPath: string): string | null {
  try {
    const headPath = join(dirPath, '.git', 'HEAD');
    if (!existsSync(headPath)) return null;
    const raw = readFileSync(headPath, 'utf8').trim();
    const prefix = 'ref: refs/heads/';
    if (raw.startsWith(prefix)) {
      const branch = raw.slice(prefix.length).trim();
      return branch !== '' ? branch : null;
    }
    return null;
  } catch {
    return null;
  }
}

function listWindowsDrives(): BrowseRootShortcut[] {
  const drives: BrowseRootShortcut[] = [];
  for (let code = 65; code <= 90; code += 1) {
    const letter = String.fromCharCode(code);
    const root = `${letter}:\\`;
    try {
      if (existsSync(root)) drives.push({ label: `${letter}:`, path: root });
    } catch {
      // Unready drive (e.g. empty card reader): ignore safely.
    }
  }
  return drives;
}

function inspectDirMarkers(fullPath: string, registeredNorm: ReadonlySet<string>): BrowseEntry {
  const hasGit = existsSync(join(fullPath, '.git'));
  const hasOpenSpec = existsSync(join(fullPath, 'openspec'));
  const hasPackageJson = existsSync(join(fullPath, 'package.json'));
  const hasDocs = existsSync(join(fullPath, 'docs'));
  const norm = resolve(fullPath).toLowerCase();
  return {
    name: basename(fullPath) || fullPath,
    path: fullPath,
    hasGit,
    hasOpenSpec,
    hasPackageJson,
    hasDocs,
    suggestedId: hasGit || hasOpenSpec || hasPackageJson ? suggestProjectId(fullPath) : null,
    defaultBranch: hasGit ? readDefaultBranch(fullPath) : null,
    alreadyRegistered: registeredNorm.has(norm),
  };
}

/**
 * List subdirectories of `rawPath` (or OS roots/home when omitted) with
 * read-only repo markers. Never throws on unreadable entries or missing drives.
 */
export function browseLocalDirectories(rawPath: string | null | undefined, options: BrowseOptions = {}): BrowseResult {
  const platform = options.platform ?? process.platform;
  const home = options.home ?? homedir();
  const maxEntries = options.maxEntries ?? 200;
  const registeredNorm = new Set<string>();
  if (options.registeredPaths) {
    for (const p of options.registeredPaths) registeredNorm.add(resolve(p).toLowerCase());
  }

  const roots: BrowseRootShortcut[] = [{ label: 'Home', path: home }];
  if (platform === 'win32') {
    for (const d of listWindowsDrives()) roots.push(d);
  } else {
    roots.push({ label: '/', path: '/' });
  }

  const trimmed = (rawPath ?? '').trim();
  const target = trimmed === '' ? home : resolve(trimmed);

  let st;
  try {
    st = lstatSync(target);
  } catch {
    throw new Error(`Directory not found: ${target}`);
  }
  if (!st.isDirectory() || st.isSymbolicLink()) {
    throw new Error(`Path is not a readable directory: ${target}`);
  }

  const dirents = readdirSync(target, { withFileTypes: true });
  const entries: BrowseEntry[] = [];
  let truncated = false;

  const sorted = dirents
    .filter((d) => d.isDirectory() && !d.isSymbolicLink() && !SKIP_DIRS.has(d.name) && !d.name.startsWith('.'))
    .sort((a, b) => a.name.localeCompare(b.name));

  for (const d of sorted) {
    if (entries.length >= maxEntries) {
      truncated = true;
      break;
    }
    const full = join(target, d.name);
    try {
      const childStat = lstatSync(full);
      if (!childStat.isDirectory() || childStat.isSymbolicLink()) continue;
      entries.push(inspectDirMarkers(full, registeredNorm));
    } catch {
      // Unreadable child directory: skip without failing the listing.
    }
  }

  const parentDir = dirname(target);
  const parent = parentDir !== target ? parentDir : null;
  return { path: target, parent, roots, entries, truncated };
}
