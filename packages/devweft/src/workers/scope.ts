// File-scope claims for parallel workers: a task may declare the files it
// expects to touch in its in-scope text. The controller leases a ready task
// only when its declared scope does not overlap a task that is already leased
// or running in the same project. Pure and deterministic; no I/O, no network.
// This is an advisory claim, not a lock: a task with no declared scope never
// blocks and is never blocked.

export interface ScopeClaim {
  taskId: string;
  /** Normalised relative paths or simple globs (`*`, `**`). */
  paths: string[];
}

export interface ScopeConflict {
  /** The task whose scope was being checked. */
  taskId: string;
  /** Its path that overlaps. */
  path: string;
  /** The running or leased task that holds the overlapping path. */
  holderTaskId: string;
  /** The holder's path that overlaps. */
  holderPath: string;
}

const LABELS = /\b(?:files?|touches?|scope)\s*:/gi;

function looksLikePath(token: string): boolean {
  if (/\s/.test(token)) return false;
  const hasSlash = token.includes('/');
  const hasExtension = /\.[A-Za-z0-9]{1,10}$/.test(token);
  const hasGlob = token.includes('*');
  return hasSlash || hasExtension || hasGlob;
}

/**
 * Normalise one candidate token to a scope path, or null when it is not a
 * path. Backslashes become slashes, a leading `./` and trailing `/` are
 * removed, and bare words without a slash, extension or glob are dropped so
 * ordinary scope prose never becomes a claim.
 */
export function normaliseScopePath(raw: string): string | null {
  let path = raw.trim();
  path = path.replace(/^[-*+]\s+/, '');
  path = path.replace(/^[`'"(<[]+/, '').replace(/[`'")>\],.;:]+$/, '');
  if (path === '') return null;
  path = path.replace(/\\/g, '/').replace(/\/{2,}/g, '/');
  while (path.startsWith('./')) path = path.slice(2);
  if (path === '' || path === '.' || path === '..') return null;
  // Judge the path before trimming a trailing slash, so `src/` stays a path.
  if (!looksLikePath(path)) return null;
  if (path.endsWith('/')) path = path.slice(0, -1);
  return path === '' ? null : path;
}

/**
 * Read the declared file scope from a task's in-scope text. Tokens are
 * separated by whitespace, commas or semicolons; a `Files:` or `Touch:` label
 * is ignored, and non-path words are skipped.
 */
export function parseFileScope(scopeIn: string | null | undefined): string[] {
  if (typeof scopeIn !== 'string' || scopeIn.trim() === '') return [];
  const seen = new Set<string>();
  const out: string[] = [];
  // Drop a `Files:`/`Touch:` label first, even when it is glued to the path.
  for (const raw of scopeIn.replace(LABELS, ' ').replace(/[,;]/g, ' ').split(/\s+/)) {
    const path = normaliseScopePath(raw);
    if (path !== null && !seen.has(path)) {
      seen.add(path);
      out.push(path);
    }
  }
  return out;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function globToRegExp(pattern: string): RegExp {
  // Replace the wildcards before escaping, or the escape backslash stays in
  // front of them and the pattern never matches.
  const marked = pattern.replace(/\*\*/g, '\u0000').replace(/\*/g, '\u0001').replace(/\?/g, '\u0002');
  const body = escapeRegExp(marked)
    .replace(/\u0000/g, '.*')
    .replace(/\u0001/g, '[^/]*')
    .replace(/\u0002/g, '[^/]');
  return new RegExp(`^${body}$`);
}

function hasGlob(path: string): boolean {
  return path.includes('*') || path.includes('?');
}

function basename(path: string): string {
  const at = path.lastIndexOf('/');
  return at >= 0 ? path.slice(at + 1) : path;
}

/**
 * True when two normalised scope paths can touch the same file: equal paths,
 * one inside the other's directory, a glob matching the other, or a bare
 * file name matching the other path's file name.
 */
export function scopePathsOverlap(left: string, right: string): boolean {
  if (left === right) return true;
  if (left.startsWith(`${right}/`) || right.startsWith(`${left}/`)) return true;
  if (hasGlob(left) && globToRegExp(left).test(right)) return true;
  if (hasGlob(right) && globToRegExp(right).test(left)) return true;
  if (!left.includes('/') && basename(right) === left) return true;
  if (!right.includes('/') && basename(left) === right) return true;
  return false;
}

/** Every overlap between the task's claim and the active claims, in order. */
export function findScopeConflicts(own: ScopeClaim, active: readonly ScopeClaim[]): ScopeConflict[] {
  const conflicts: ScopeConflict[] = [];
  for (const other of active) {
    if (other.taskId === own.taskId) continue;
    for (const path of own.paths) {
      for (const holderPath of other.paths) {
        if (scopePathsOverlap(path, holderPath)) {
          conflicts.push({ taskId: own.taskId, path, holderTaskId: other.taskId, holderPath });
        }
      }
    }
  }
  return conflicts;
}

