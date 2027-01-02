// specsync (R-U03b task-openspec-sync; ADR-036, ADR-017, ADR-018): the
// task ↔ OpenSpec synchronisation module shared by the API, TUI and CLI
// (UF-14 — one implementation, no second copy).
//
// The project tree is git's record of the plan text; the store is the
// record of runtime status. This module:
// - lists changes from `<root>/openspec/changes/[archive/]` (bounded,
//   symlink-confined reads),
// - creates a stub change (proposal stub + `tasks.md`, no `design.md`),
// - appends one line per manual create with a stable `specItemId`,
// - rewrites exactly one checkbox per line from the task status on
//   explicit sync (tick only on `integrated`/`approved-merge`; `failed`
//   stays unticked with an inline annotation),
// - surfaces hand ticks as owner-confirmed completions for an injected
//   acceptor, or as sync conflicts when the store cannot accept them —
//   never silently unticking the owner's line,
// - lands every write as one git commit on the project's integration
//   branch (`ai/integration`, plumbing only, no checkout) under a
//   per-project lock, refusing dirty trees and merge conflicts.
//
// Paths are built with `node:path` and normalised to `/` on the wire
// (`tasks.md#<id>` anchors).
import { onlyPonytailEdit } from '../execution/index.ts';
import { execFileSync } from 'node:child_process';
import {
  closeSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { basename, isAbsolute, join, resolve, sep } from 'node:path';
import { hardenedGitArgs, hardenedGitEnv } from '../checkout/index.ts';
import type { GitRunner } from '../checkout/index.ts';

/** A change link as recorded on a task row / carried by a create request. */
export interface ChangeLink {
  changeName?: string | undefined;
  specItemId?: string | undefined;
}

/** Change metadata derived on read from the project tree (never stored). */
export interface ChangeSummary {
  name: string;
  archived: boolean;
  ticked: number;
  total: number;
}

/** One task's checkbox-relevant state for sync. */
export interface SyncTaskRef {
  taskId: string;
  changeName: string;
  specItemId: string;
  status: string;
  /** Its integration was undone: a tick on the line is stale, not a hand tick. */
  untick?: boolean;
}

/** A hand tick the store could not accept (or an untick with no legal path). */
export interface SyncConflict {
  taskId: string;
  changeName: string;
  specItemId: string;
  /** Current store status, or the refusal message when known. */
  reason: string;
}

/** Outcome of one `syncChange` / `syncAll` pass. */
export interface SyncResult {
  status: 'committed' | 'noop' | 'refused';
  /** Refusal message when `status` is `refused`. */
  message?: string;
  /** Conflicted project-relative paths (merge conflicts), when any. */
  conflictedFiles?: string[];
  changes: ChangeSummary[];
  conflicts: SyncConflict[];
  /** Lines reported as orphaned (task deleted from the store). */
  orphaned: string[];
}

/** Injectables for the git writer + hand-tick acceptor (tests). */
export interface SpecsyncOptions {
  gitRunner?: GitRunner | undefined;
  /**
   * Owner-confirmed completion acceptor for hand ticks: return true when
   * the audited `task-complete` was recorded. Absent/falsy ⇒ the hand tick
   * surfaces as a conflict and nothing changes.
   */
  onHandTick?: (task: SyncTaskRef) => boolean;
  /**
   * Project-relative paths whose dirty working-tree state belongs to
   * this sync (the change `tasks.md` carrying a hand tick) and must not
   * trip the dirty-tree refusal. Internal sync plumbing; ordinary
   * appends leave it unset.
   */
  dirtyExemptPaths?: readonly string[] | undefined;
  /**
   * Runs inside `commitSpecFiles` after the dirty-tree, merge-conflict
   * and checked-out-branch guards pass (and while the specsync lock is
   * held), before any edit is landed or an empty edit list no-ops. Sync
   * uses it to apply collected hand ticks (store transitions) only once
   * every guard has passed; the callback may mutate the pending edits.
   */
  onGuardsPassed?: ((edits: PendingEdit[]) => void) | undefined;
  /**
   * Clock for commit metadata (deterministic tests). Defaults to
   * `Date.now` where the writer uses a timestamp; today plumbing
   * commits carry no timestamp of their own, so this is reserved for
   * future audit payloads and accepted silently.
   */
  now?: (() => number) | undefined;
}

export const CHANGE_NAME_RE = /^[a-z0-9][a-z0-9-]*$/;
/** User-supplied `specItemId` grammar: dotted decimal ids only. */
export const SPEC_ITEM_ID_RE = /^[0-9]+(\.[0-9]+)*$/;
export const LEGACY_CHANGE = 'legacy-tasks';

const MAX_CHANGES = 1000;
const MAX_TASKS_FILE_BYTES = 1_000_000;
const INTEGRATION_BRANCH = 'ai/integration';
const COMMITTER_NAME = 'DevWeft';
const COMMITTER_EMAIL = 'devweft@localhost';
/** A specsync lock older than this (pid + written timestamp) is stale. */
const STALE_LOCK_MS = 60_000;

/** Overflow note for the untracked-files threshold (project-onboarding). */
export const UNTRACKED_PROMPT =
  'these files are not yet in git; DevWeft reads them but cannot track changes to them';

export class SpecsyncError extends Error {
  readonly code: string;
  constructor(message: string, code = 'specsync-error') {
    super(message);
    this.name = 'SpecsyncError';
    this.code = code;
  }
}

/** Validate a change name: `^[a-z0-9][a-z0-9-]*$`, no separators or traversal. */
export function validateChangeName(changeName: string): void {
  if (!CHANGE_NAME_RE.test(changeName) || changeName.includes('..') || changeName.includes('/') || changeName.includes('\\')) {
    throw new SpecsyncError(
      `invalid changeName ${JSON.stringify(changeName)}: must match ${CHANGE_NAME_RE.source} (no "..", no separators)`,
      'bad-request',
    );
  }
}

/** True when a status ticks its checkbox: only `integrated` / `approved-merge`. */
export function ticksForStatus(status: string): boolean {
  return status === 'integrated' || status === 'approved-merge';
}

function defaultGitRunner(gitPath = 'git'): GitRunner {
  return (args, options) => {
    try {
      const stdout = execFileSync(gitPath, args, {
        cwd: options?.cwd,
        encoding: 'utf8',
        env: hardenedGitEnv(),
        stdio: ['ignore', 'pipe', 'pipe'],
        maxBuffer: 16 * 1024 * 1024,
      });
      return { status: 0, stdout, stderr: '' };
    } catch (err) {
      const e = err as { status?: number | null; stdout?: unknown; stderr?: unknown; message?: string };
      return {
        status: typeof e.status === 'number' ? e.status : 1,
        stdout: typeof e.stdout === 'string' ? e.stdout : '',
        stderr: typeof e.stderr === 'string' ? e.stderr : (e.message ?? String(err)),
      };
    }
  };
}

function insideRoot(realPath: string, rootReal: string): boolean {
  return realPath === rootReal || realPath.startsWith(rootReal + sep);
}

/** Confinement check for a change folder (active or archived) + its `tasks.md`. */
function confinedChangeDir(
  root: string,
  changeName: string,
): { dir: string; archived: boolean; tasksPath: string } | null {
  validateChangeName(changeName);
  const rootReal = realpathSync(resolve(root));
  const candidates: Array<{ dir: string; archived: boolean }> = [
    { dir: join(rootReal, 'openspec', 'changes', changeName), archived: false },
  ];
  const archiveBase = join(rootReal, 'openspec', 'changes', 'archive');
  if (existsSync(archiveBase)) {
    let entries: string[] = [];
    try {
      entries = readdirSync(archiveBase);
    } catch {
      entries = [];
    }
    for (const entry of entries) {
      if (entry.endsWith(`-${changeName}`) || entry === changeName) {
        candidates.push({ dir: join(archiveBase, entry), archived: true });
      }
    }
    candidates.sort((a, b) => Number(a.archived) - Number(b.archived));
  }
  for (const candidate of candidates) {
    let stat;
    try {
      stat = lstatSync(candidate.dir);
    } catch {
      continue;
    }
    if (stat.isSymbolicLink() || !stat.isDirectory()) continue;
    const real = realpathSync(candidate.dir);
    if (!insideRoot(real, rootReal)) continue;
    const tasksPath = join(real, 'tasks.md');
    return { dir: real, archived: candidate.archived, tasksPath };
  }
  return null;
}

/**
 * Is `changeName` present only under `openspec/changes/archive/`?
 * Confined resolution, same as {@link confinedChangeDir}: an active
 * folder wins; when no active folder exists, any archived
 * `<date>-<changeName>` (or exact-name) folder inside the root counts.
 * Invalid names and escaping symlinks are never "archived".
 */
export function isArchivedChange(root: string, changeName: string): boolean {
  try {
    validateChangeName(changeName);
  } catch {
    return false;
  }
  const resolved = confinedChangeDir(root, changeName);
  return resolved !== null && resolved.archived;
}

/** Read a change's `tasks.md` text (bounded, symlink-confined), or null. */
function readTasksText(tasksPath: string, rootReal: string): string | null {
  let stat;
  try {
    stat = lstatSync(tasksPath);
  } catch {
    return null;
  }
  if (stat.isSymbolicLink() || !stat.isFile()) return null;
  if (stat.size > MAX_TASKS_FILE_BYTES) return null;
  const real = realpathSync(tasksPath);
  if (!insideRoot(real, rootReal)) return null;
  try {
    return readFileSync(real, 'utf8');
  } catch {
    return null;
  }
}

interface TaskLine {
  /** `- [ ] 1.1 …` or `- [x] …`; `id` is undefined for unnumbered lines. */
  ticked: boolean;
  id?: string | undefined;
  text: string;
}

const LINE_RE = /^(\s*-\s+\[)([ xX])(\]\s+)(.*)$/;

/** Parse one `tasks.md` line into checkbox state + stable id (leading token). */
export function parseTaskLine(line: string): TaskLine | null {
  const m = LINE_RE.exec(line);
  if (!m) return null;
  const rest = (m[4] as string).trim();
  const idMatch = /^(\S+)\s/.exec(rest);
  return {
    ticked: m[2] !== ' ',
    id: idMatch ? idMatch[1] : undefined,
    text: line,
  };
}

function countCheckboxes(text: string): { ticked: number; total: number } {
  let ticked = 0;
  let total = 0;
  for (const line of text.split(/\r?\n/)) {
    const parsed = parseTaskLine(line);
    if (!parsed) continue;
    total += 1;
    if (parsed.ticked) ticked += 1;
  }
  return { ticked, total };
}

/**
 * List the project's OpenSpec changes (active + archived) with checkbox
 * counts from each `tasks.md`. Symlinked or escaping folders are skipped;
 * a missing `openspec/changes` tree yields an empty list. Bounded.
 */
export function listChanges(root: string): ChangeSummary[] {
  const rootReal = realpathSync(resolve(root));
  const changesBase = join(rootReal, 'openspec', 'changes');
  const out: ChangeSummary[] = [];
  const scan = (dir: string, archived: boolean, suffixStrip: boolean): void => {
    let entries: string[];
    try {
      entries = readdirSync(dir);
    } catch {
      return;
    }
    for (const entry of entries.slice(0, MAX_CHANGES)) {
      // `archive/` is a container, not a change (both trees).
      if (entry === 'archive') continue;
      const full = join(dir, entry);
      let stat;
      try {
        stat = lstatSync(full);
      } catch {
        continue;
      }
      if (stat.isSymbolicLink() || !stat.isDirectory()) continue;
      const real = realpathSync(full);
      if (!insideRoot(real, rootReal)) continue;
      const name = suffixStrip ? entry.replace(/^\d{4}-\d{2}-\d{2}-/, '') : entry;
      const text = readTasksText(join(real, 'tasks.md'), rootReal);
      const counts = text === null ? { ticked: 0, total: 0 } : countCheckboxes(text);
      out.push({ name, archived, ticked: counts.ticked, total: counts.total });
    }
  };
  scan(changesBase, false, false);
  scan(join(changesBase, 'archive'), true, true);
  out.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : a.archived ? 1 : -1));
  return out;
}

/** Exact stub `proposal.md` contents (design decision 1, settled wording). */
function stubProposal(changeName: string, taskId: string, objective: string): string {
  return [
    `# Proposal — ${changeName}`,
    '',
    `Created by DevWeft for task ${taskId}: ${objective}. Fill in Why and What.`,
    '',
  ].join('\n');
}

/** Exact stub `tasks.md` contents for a freshly created change. */
function stubTasks(changeName: string): string {
  return `# Tasks — ${changeName}\n\n## Manual tasks\n\n`;
}

/**
 * Create a stub change folder (`proposal.md` stub + `tasks.md`; no
 * `design.md`) for `changeName`, confined to the project root. Idempotent:
 * an existing folder is returned unchanged. Returns the folder path.
 */
export function ensureStubChange(
  root: string,
  changeName: string,
  taskId: string,
  objective: string,
): string {
  validateChangeName(changeName);
  const rootReal = realpathSync(resolve(root));
  const dir = join(rootReal, 'openspec', 'changes', changeName);
  if (existsSync(dir)) {
    const stat = lstatSync(dir);
    if (stat.isSymbolicLink() || !stat.isDirectory()) {
      throw new SpecsyncError(`change path ${dir} is not a real directory; refusing to write`, 'bad-request');
    }
    const real = realpathSync(dir);
    if (!insideRoot(real, rootReal)) {
      throw new SpecsyncError(`change path ${dir} escapes the project root; refusing to write`, 'bad-request');
    }
    return real;
  }
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'proposal.md'), stubProposal(changeName, taskId, objective), 'utf8');
  writeFileSync(join(dir, 'tasks.md'), stubTasks(changeName), 'utf8');
  return dir;
}

function detectEol(text: string): string {
  return text.includes('\r\n') ? '\r\n' : '\n';
}

/**
 * Allocate the next free `specItemId` in a `tasks.md` text: the last
 * numbered section's next id when free, else the `# Manual tasks`
 * section as `M1`, `M2`, … (design §specItemId allocation).
 */
export function allocateSpecItemId(text: string): string {
  const ids = new Set<string>();
  let lastNumbered: { section: number; n: number } | null = null;
  for (const line of text.split(/\r?\n/)) {
    const parsed = parseTaskLine(line);
    if (!parsed?.id) continue;
    ids.add(parsed.id);
    const numbered = /^(\d+)\.(\d+)$/.exec(parsed.id);
    if (numbered) {
      lastNumbered = { section: Number(numbered[1]), n: Number(numbered[2]) };
    }
  }
  if (lastNumbered) {
    const candidate = `${lastNumbered.section}.${lastNumbered.n + 1}`;
    if (!ids.has(candidate)) return candidate;
  }
  let m = 1;
  while (ids.has(`M${m}`)) m += 1;
  return `M${m}`;
}

/** Find the line carrying `specItemId` (first occurrence wins). */
function findTaskLine(lines: string[], specItemId: string): { index: number; parsed: TaskLine } | null {
  for (let i = 0; i < lines.length; i += 1) {
    const parsed = parseTaskLine(lines[i] as string);
    if (parsed && parsed.id === specItemId) return { index: i, parsed };
  }
  return null;
}

/**
 * Append the task's line to its change's `tasks.md` (creating the stub
 * change first when the folder is absent), allocating `specItemId` when
 * the caller did not supply one. Duplicate-safe: an existing id reuses
 * the line and appends nothing. Works on the tree only — the caller
 * commits via `commitSpecFiles`. Returns the allocated id + tasks path.
 */
export function appendTaskLine(
  root: string,
  link: ChangeLink & { title: string; objective: string; taskId: string; status?: string },
): { specItemId: string; tasksPath: string; appended: boolean } {
  const changeName = link.changeName as string;
  validateChangeName(changeName);
  const rootReal = realpathSync(resolve(root));
  let resolved = confinedChangeDir(root, changeName);
  if (resolved?.archived) {
    // An archived change accepts no new lines (reopen = git mv back).
    throw new SpecsyncError(`cannot append to archived change "${changeName}"`, 'bad-request');
  }
  if (resolved === null) {
    // A missing change is created (stub first), then appended to.
    ensureStubChange(root, changeName, link.taskId, link.objective);
    resolved = confinedChangeDir(root, changeName);
  }
  if (resolved === null) {
    throw new SpecsyncError(`change "${changeName}" could not be resolved inside the project root`, 'bad-request');
  }
  const text = readTasksText(resolved.tasksPath, rootReal) ?? '';
  const lines = text.split(/\r?\n/);
  const requested = link.specItemId !== undefined && link.specItemId.trim() !== '' ? link.specItemId.trim() : undefined;
  const existing = requested === undefined ? null : findTaskLine(lines, requested);
  if (existing) {
    return { specItemId: requested as string, tasksPath: resolved.tasksPath, appended: false };
  }
  const specItemId = requested ?? allocateSpecItemId(text);
  const ticked = link.status !== undefined && ticksForStatus(link.status);
  const title = (link.title ?? '').trim().replace(/\s+/g, ' ') || link.taskId;
  const newLine = `- [${ticked ? 'x' : ' '}] ${specItemId} ${title}`;
  const eol = detectEol(text);
  const hasManualTasks = lines.some((l) => /^#+\s+Manual tasks\s*$/.test(l));
  let body = text;
  if (!hasManualTasks) {
    if (body !== '' && !body.endsWith('\n')) body += eol;
    body += `${eol}# Manual tasks${eol}${eol}`;
  }
  if (body !== '' && !body.endsWith(eol)) body += eol;
  body += `${newLine}${eol}`;
  writeFileSync(resolved.tasksPath, body, 'utf8');
  return { specItemId, tasksPath: resolved.tasksPath, appended: true };
}

/**
 * Append the task's line AND land it as one integration-branch commit
 * (design: "each lands as a git commit on the project's configured
 * integration branch"). The append is computed against the COMMITTED
 * baseline (`ai/integration` tree, falling back to the working tree) —
 * never the raw tree — so the commit never captures unrelated dirty
 * work; a dirty tree or missing baseline refuses with nothing written.
 * Duplicate-safe exactly like {@link appendTaskLine}.
 */
export function appendTaskLineAndCommit(
  root: string,
  link: ChangeLink & { title: string; objective: string; taskId: string; status?: string },
  options: SpecsyncOptions = {},
): { specItemId: string; tasksPath: string; appended: boolean; commit: { status: string; message?: string } } {
  const changeName = link.changeName as string;
  validateChangeName(changeName);
  const repo = resolve(root);
  const rootReal = realpathSync(repo);
  // Archived-linked writes refuse before computing: appending to an
  // archived change's tasks.md would resurrect the folder, and the
  // seeded-legacy path must never target one by accident. Same refusal
  // as `appendTaskLine`; the archived state comes from the tree, not the
  // committed baseline (which can hide an archived folder behind HEAD).
  if (isArchivedChange(root, changeName)) {
    throw new SpecsyncError(
      `change "${changeName}" is archived; refusing to append a task line`,
      'archived-change',
    );
  }
  // Baseline: the committed integration-branch `tasks.md` when present;
  // the working tree otherwise (pre-commit trees in tests/serve).
  const baseText = committedTasksText(root, changeName, { ...options, gitRunner: options.gitRunner });
  const baseline = baseText ?? readTasksText(join(rootReal, 'openspec', 'changes', changeName, 'tasks.md'), rootReal) ?? '';
  const lines = baseline.split(/\r?\n/);
  const requested = link.specItemId !== undefined && link.specItemId.trim() !== '' ? link.specItemId.trim() : undefined;
  const existing = requested === undefined ? null : findTaskLine(lines, requested);
  if (existing) {
    return {
      specItemId: requested as string,
      tasksPath: join(rootReal, 'openspec', 'changes', changeName, 'tasks.md'),
      appended: false,
      commit: { status: 'noop' },
    };
  }
  const specItemId = requested ?? allocateSpecItemId(baseline);
  const ticked = link.status !== undefined && ticksForStatus(link.status);
  const title = (link.title ?? '').trim().replace(/\s+/g, ' ') || link.taskId;
  const newLine = `- [${ticked ? 'x' : ' '}] ${specItemId} ${title}`;
  const eol = detectEol(baseline);
  const hasManualTasks = lines.some((l) => /^#+\s+Manual tasks\s*$/.test(l));
  const isNewChange = baseText === null && !existsSync(join(rootReal, 'openspec', 'changes', changeName));
  let body = isNewChange ? stubTasks(changeName) : baseline;
  const bodyLines = body.split(/\r?\n/);
  if (!isNewChange && !hasManualTasks) {
    if (body !== '' && !body.endsWith('\n')) body += eol;
    body += `${eol}# Manual tasks${eol}${eol}`;
  }
  if (body !== '' && !body.endsWith(eol)) body += eol;
  body += `${newLine}${eol}`;
  const tasksRel = `openspec/changes/${changeName}/tasks.md`;
  const edits: PendingEdit[] = [{ relPath: tasksRel, content: body }];
  if (isNewChange) {
    edits.push({
      relPath: `openspec/changes/${changeName}/proposal.md`,
      content: stubProposal(changeName, link.taskId, link.objective),
    });
  }
  void bodyLines;
  const committed = commitSpecFiles(
    root,
    edits,
    `specsync: link task ${link.taskId} to ${changeName}`,
    options,
  );
  if (committed.status === 'refused') {
    throw new SpecsyncError(committed.message ?? 'specsync refused the write', 'specsync-refused');
  }
  return {
    specItemId,
    tasksPath: join(rootReal, 'openspec', 'changes', changeName, 'tasks.md'),
    appended: true,
    commit: { status: committed.status, ...(committed.message !== undefined ? { message: committed.message } : {}) },
  };
}

/**
 * Read one change's committed `tasks.md` from the integration branch
 * (falls back to HEAD), or null when neither carries the file. Used as
 * the append/sync baseline so commits never capture dirty-tree text.
 */
export function committedTasksText(
  root: string,
  changeName: string,
  options: SpecsyncOptions = {},
): string | null {
  return committedTasksHit(root, changeName, options)?.text ?? null;
}

/** Like {@link committedTasksText} but names the matched repo path. */
function committedTasksHit(
  root: string,
  changeName: string,
  options: SpecsyncOptions = {},
): { relPath: string; text: string } | null {
  const run: GitRunner = options.gitRunner ?? defaultGitRunner();
  const repo = resolve(root);
  const relPath = `openspec/changes/${changeName}/tasks.md`;
  const archiveRel = `openspec/changes/archive`;
  const refs = [`refs/heads/${INTEGRATION_BRANCH}`, 'HEAD'];
  for (const ref of refs) {
    const r = run(hardenedGitArgs(['-C', repo, 'show', `${ref}:${relPath}`]));
    if (r.status === 0) return { relPath, text: r.stdout };
    // Archived fallback: `<date>-<changeName>/tasks.md` under archive/.
    const ls = run(hardenedGitArgs(['-C', repo, 'ls-tree', '--name-only', `${ref}:${archiveRel}`]));
    if (ls.status === 0) {
      for (const entry of ls.stdout.split('\n').map((s) => s.trim()).filter(Boolean)) {
        if (entry.endsWith(`-${changeName}`) || entry === changeName) {
          const got = run(hardenedGitArgs(['-C', repo, 'show', `${ref}:${archiveRel}/${entry}/tasks.md`]));
          if (got.status === 0) return { relPath: `${archiveRel}/${entry}/tasks.md`, text: got.stdout };
        }
      }
    }
  }
  return null;
}

/** Rewrite one line's checkbox (+/- `failed` annotation) from a status. */
function desiredLine(line: string, specItemId: string, taskId: string, status: string): string {
  const parsed = parseTaskLine(line);
  if (!parsed) return line;
  const ticked = ticksForStatus(status);
  const annotation = `<!-- failed: ${taskId} -->`;
  let rest = line.replace(/^\s*-\s+\[[ xX]\]\s+/, `${ticked ? '- [x]' : '- [ ]'} `);
  // Strip any existing failed annotation, then re-add when failed.
  rest = rest.replace(/\s*<!-- failed: [^>]*-->\s*$/, '');
  if (status === 'failed' && !ticked) {
    rest = `${rest.replace(/\s+$/, '')} ${annotation}`;
  }
  return rest;
}

/**
 * One prepared (not yet applied) file write: a project-relative POSIX
 * path + full file contents. `commitSpecFiles` lands these as ONE
 * integration-branch commit; `null` contents means "delete the file"
 * (none of today's callers delete, reserved for symmetry).
 */
export interface PendingEdit {
  /** Project-relative POSIX path of the edited file. */
  relPath: string;
  content: string;
}

/**
 * Prepare the checkbox rewrites for a set of tasks in one change folder
 * (active or archived) WITHOUT applying anything. The edit base is
 * always the COMMITTED `tasks.md` (`ai/integration`, falling back to
 * HEAD) when one exists — the working tree is read only to DETECT hand
 * ticks, never as the base — so a sync can neither drop lines that
 * exist only on the integration branch nor capture unrelated tree text.
 * Hand ticks (ticked in the tree or the committed base while the store
 * status is not ticking) are COLLECTED, not applied: the caller applies
 * them only after the dirty-tree / merge-conflict / lock guards pass.
 * Orphaned lines are reported, never silently reverted.
 */
function prepareChangeEdits(
  root: string,
  changeName: string,
  tasks: SyncTaskRef[],
): {
  edits: PendingEdit[];
  handTicks: SyncTaskRef[];
  orphaned: string[];
  summary: ChangeSummary | null;
  relPath: string | null;
  /** specItemId → whether its committed-base line is already ticked. */
  handTickBaseTicked: Map<string, boolean>;
} {
  const rootReal = realpathSync(resolve(root));
  // Committed base first (the record), tree second (hand-tick source
  // and the only base for a change that exists solely in the tree).
  let text: string | null = null;
  let relPath: string | null = null;
  const hit = committedTasksHit(root, changeName);
  if (hit !== null) {
    text = hit.text;
    relPath = hit.relPath;
  }
  const resolved = confinedChangeDir(root, changeName);
  let treeText: string | null = null;
  if (resolved !== null) {
    treeText = readTasksText(resolved.tasksPath, rootReal);
    if (text === null && treeText !== null) {
      text = treeText;
      relPath = `openspec/changes/${resolved.archived ? 'archive/' : ''}${basename(resolved.dir)}/tasks.md`;
    }
  }
  if (text === null || relPath === null) {
    return { edits: [], handTicks: [], orphaned: [], summary: null, relPath: null, handTickBaseTicked: new Map() };
  }
  // Hand ticks are collected from the tree (the owner's edit) unioned
  // with the committed base (a tick the owner committed straight to
  // `ai/integration`): a ticked line whose store status is not ticking.
  const tickedIds = new Set<string>();
  for (const source of [treeText, text]) {
    if (source === null) continue;
    for (const line of source.split(/\r?\n/)) {
      const parsed = parseTaskLine(line);
      if (parsed?.id && parsed.ticked) tickedIds.add(parsed.id);
    }
  }
  const lines = text.split(/\r?\n/);
  const baseTickedById = new Map<string, boolean>();
  for (const line of lines) {
    const parsed = parseTaskLine(line);
    if (parsed?.id && !baseTickedById.has(parsed.id)) baseTickedById.set(parsed.id, parsed.ticked);
  }
  const edits: PendingEdit[] = [];
  const handTicks: SyncTaskRef[] = [];
  const handTickBaseTicked = new Map<string, boolean>();
  const orphaned: string[] = [];
  const seenIds = new Set<string>();
  const byId = new Map(tasks.map((t) => [t.specItemId, t]));
  let changed = false;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] as string;
    const parsed = parseTaskLine(line);
    if (!parsed?.id) continue;
    const task = byId.get(parsed.id);
    if (!task) {
      orphaned.push(parsed.id);
      continue;
    }
    if (seenIds.has(parsed.id)) continue; // first line wins (duplicate rule)
    seenIds.add(parsed.id);
    if (tickedIds.has(parsed.id) && !ticksForStatus(task.status) && !task.untick) {
      // Hand-tick candidate: applied only after every guard passes.
      // The committed line is left exactly as-is for now — acceptance
      // (post-guards) rewrites it ticked; refusal leaves it ticked.
      handTicks.push(task);
      handTickBaseTicked.set(parsed.id, baseTickedById.get(parsed.id) ?? false);
      continue;
    }
    const desired = desiredLine(line, parsed.id, task.taskId, task.status);
    if (desired !== line) {
      lines[i] = desired;
      changed = true;
    }
  }
  // Hand ticks for lines absent from the committed base (the owner
  // ticked a line that only exists in the tree): still collect them so
  // acceptance can move the store; the ticked tree line is appended to
  // the base content by the sync layer once accepted.
  if (treeText !== null && treeText !== text) {
    for (const line of treeText.split(/\r?\n/)) {
      const parsed = parseTaskLine(line);
      if (!parsed?.id || !parsed.ticked || seenIds.has(parsed.id)) continue;
      const task = byId.get(parsed.id);
      if (!task || ticksForStatus(task.status) || task.untick) continue;
      seenIds.add(parsed.id);
      handTicks.push(task);
      handTickBaseTicked.set(parsed.id, false);
    }
  }
  if (changed) {
    edits.push({ relPath, content: lines.join(detectEol(text)) });
  }
  // Summary reflects POST-sync state (prepared `lines`, not the tree):
  // sync commits to the integration branch without touching the working
  // tree, so a tree re-read would report stale counts. The sync layer
  // adjusts for accepted hand ticks whose base line was unticked.
  const counts = countCheckboxes(lines.join('\n'));
  return {
    edits,
    handTicks,
    orphaned,
    summary: { name: changeName, archived: relPath.startsWith('openspec/changes/archive/'), ticked: counts.ticked, total: counts.total },
    relPath,
    handTickBaseTicked,
  };
}

/** Outcome of applying collected hand ticks after the guards pass. */
interface HandTickOutcome {
  accepted: SyncTaskRef[];
  conflicts: SyncConflict[];
}

/**
 * Tick one accepted hand-tick line inside the pending edits: rewrite
 * the committed-base line ticked, or append the owner's ticked tree
 * line when the base has no such line. Only ever ticks — a refused
 * tick leaves the owner's line untouched.
 */
function tickBaseLine(
  edits: PendingEdit[],
  relPath: string,
  baseText: string,
  task: SyncTaskRef,
  treeText: string | null,
): void {
  let edit = edits.find((e) => e.relPath === relPath);
  if (!edit) {
    edit = { relPath, content: baseText };
    edits.push(edit);
  }
  const lines = edit.content.split(/\r?\n/);
  const hit = findTaskLine(lines, task.specItemId);
  if (hit) {
    const parsed = hit.parsed;
    if (!parsed.ticked) {
      lines[hit.index] = desiredLine(lines[hit.index] as string, task.specItemId, task.taskId, 'integrated');
      edit.content = lines.join(detectEol(edit.content));
    }
    return;
  }
  // Line exists only in the tree: append the owner's ticked line.
  if (treeText !== null) {
    const treeHit = findTaskLine(treeText.split(/\r?\n/), task.specItemId);
    if (treeHit) {
      const eol = detectEol(edit.content);
      let body = edit.content;
      if (body !== '' && !body.endsWith('\n')) body += eol;
      const ownerLine = treeText.split(/\r?\n/)[treeHit.index] as string;
      body += `${ownerLine}${eol}`;
      edit.content = body;
    }
  }
}

/**
 * Apply collected hand ticks (store side) and tick their committed
 * lines. Runs only inside the guards-passed callback, under the lock.
 * Refusals surface as conflicts; the owner's line is never unticked.
 */
function applyHandTicks(
  edits: PendingEdit[],
  preparedByChange: Array<{ changeName: string; prepared: ReturnType<typeof prepareChangeEdits>; baseText: string | null; treeText: string | null }>,
  options: SpecsyncOptions,
): HandTickOutcome {
  const accepted: SyncTaskRef[] = [];
  const conflicts: SyncConflict[] = [];
  for (const { changeName, prepared, baseText, treeText } of preparedByChange) {
    for (const task of prepared.handTicks) {
      let ok = false;
      try {
        ok = options.onHandTick ? options.onHandTick(task) : false;
      } catch {
        ok = false;
      }
      if (!ok) {
        conflicts.push({
          taskId: task.taskId,
          changeName,
          specItemId: task.specItemId,
          reason: `hand tick for task ${task.taskId} cannot be accepted while its status is ${task.status}`,
        });
        continue;
      }
      accepted.push(task);
      if (prepared.relPath !== null && baseText !== null) {
        tickBaseLine(edits, prepared.relPath, baseText, task, treeText);
      }
    }
  }
  return { accepted, conflicts };
}

/** Committed-base + tree text for one change (for accepted tick lines). */
function changeTexts(
  root: string,
  changeName: string,
): { baseText: string | null; treeText: string | null; baseTicked: Map<string, boolean> } {
  const hit = committedTasksHit(root, changeName);
  const rootReal = realpathSync(resolve(root));
  const resolved = confinedChangeDir(root, changeName);
  const treeText = resolved !== null ? readTasksText(resolved.tasksPath, rootReal) : null;
  const baseText = hit?.text ?? treeText;
  const baseTicked = new Map<string, boolean>();
  if (baseText !== null) {
    for (const line of baseText.split(/\r?\n/)) {
      const parsed = parseTaskLine(line);
      if (parsed?.id && !baseTicked.has(parsed.id)) baseTicked.set(parsed.id, parsed.ticked);
    }
  }
  return { baseText, treeText, baseTicked };
}

/**
 * Per-project specsync lock (`.devweft/specsync.lock`), held briefly.
 * The lockfile carries `<pid>\n<startedAtMs>\n`: a leftover older than
 * {@link STALE_LOCK_MS} (a crashed holder) is removed and re-acquired
 * once, so one dead sync can never wedge the project forever.
 */
function acquireLock(root: string, now: () => number = Date.now): (() => void) | null {
  const lockDir = join(resolve(root), '.devweft');
  mkdirSync(lockDir, { recursive: true });
  const lockPath = join(lockDir, 'specsync.lock');
  const tryCreate = (): (() => void) | null => {
    try {
      const fd = openSync(lockPath, 'wx');
      try {
        writeFileSync(fd, `${process.pid}\n${now()}\n`, 'utf8');
      } finally {
        closeSync(fd);
      }
    } catch {
      return null;
    }
    return () => {
      try {
        rmSync(lockPath, { force: true });
      } catch {
        /* best effort */
      }
    };
  };
  const first = tryCreate();
  if (first !== null) return first;
  // Contended: recover a stale lock exactly once — but ONLY when the
  // recorded holder is provably dead (`kill(pid, 0)` → ESRCH) AND the
  // lock is older than the horizon. A live holder is never stolen,
  // however long it runs (R-U03b re-review #3); unparseable content or
  // an EPERM (alive, other user) counts as live contention.
  try {
    const [pidText, stampText] = readFileSync(lockPath, 'utf8').trim().split('\n');
    const holderPid = Number(pidText);
    const stamped = Number(stampText);
    const dead =
      Number.isInteger(holderPid) &&
      holderPid > 0 &&
      (() => {
        try {
          process.kill(holderPid, 0);
          return false;
        } catch (err) {
          return (err as NodeJS.ErrnoException).code === 'ESRCH';
        }
      })();
    if (dead && Number.isFinite(stamped) && now() - stamped > STALE_LOCK_MS) {
      rmSync(lockPath, { force: true });
      return tryCreate();
    }
  } catch {
    /* lock vanished or unreadable — report contention */
  }
  return null;
}

function tail(r: { stdout: string; stderr: string }): string {
  return (r.stderr || r.stdout).trim().split('\n').slice(-2).join(' | ').slice(0, 200);
}

/**
 * Land edited spec files as ONE commit on `ai/integration` using plumbing
 * only (`hash-object`/`update-index --cacheinfo`/`write-tree`/
 * `commit-tree`/`update-ref`): no checkout, no working-tree edit. Refuses
 * a dirty tree, a checked-out integration branch, merge conflicts in the
 * target files, and lock contention. `now` is injectable for tests.
 */
export function commitSpecFiles(
  root: string,
  edits: PendingEdit[],
  message: string,
  options: SpecsyncOptions & { now?: (() => number) | undefined } = {},
): { status: 'committed' | 'noop' | 'refused'; message?: string; conflictedFiles?: string[] } {
  const repo = resolve(root);
  const release = acquireLock(repo, options.now ?? Date.now);
  if (release === null) {
    return { status: 'refused', message: 'specsync lock contention: another sync is writing this project' };
  }
  // Temp files live in the real git dir (via `git rev-parse --git-path`,
  // worktree-safe — a linked worktree's `.git` is a pointer file).
  let gitPathFile: ((name: string) => string) | null = null;
  try {
    const run: GitRunner = options.gitRunner ?? defaultGitRunner();
    const git = (args: string[]) => run(hardenedGitArgs(['-C', repo, ...args]));
    gitPathFile = (name: string): string => {
      const r = git(['rev-parse', '--git-path', name]);
      const out = r.status === 0 ? r.stdout.trim() : '';
      return out === '' ? join(repo, '.git', name) : isAbsolute(out) ? out : join(repo, out);
    };

    // Dirty-tree refusal: a spec commit must never capture unrelated work.
    // `--untracked-files=all` reports files individually, so the only
    // exemption needed for our own lock is the exact lockfile path.
    const statusRun = git(['status', '--porcelain', '--untracked-files=all']);
    if (statusRun.status !== 0) {
      return { status: 'refused', message: `could not read git status: ${tail(statusRun)}` };
    }
    const dirtyLines = statusRun.stdout.split('\n').filter((l) => l.trim() !== '');
    const ourFiles = new Set(edits.map((e) => e.relPath));
    for (const exempt of options.dirtyExemptPaths ?? []) ourFiles.add(exempt);
    // DevWeft's own lockfile is ours, never "unrelated work".
    const isOwn = (path: string) => path === '.devweft/specsync.lock';
    const unrelated = dirtyLines.filter((l) => {
      // Porcelain v1: two status chars, a space, then the path (renames
      // collapse to `orig -> new`; take the last segment).
      const path = l.slice(3).trim().replace(/^"(.*)"$/, '$1').split(' -> ').pop() as string;
      return !ourFiles.has(path) && !isOwn(path) && !(path === 'AGENTS.md' && onlyPonytailEdit(repo));
    });
    if (unrelated.length > 0) {
      const named = unrelated.slice(0, 3).map((l) => l.slice(3).trim()).join(', ') + (unrelated.length > 3 ? ', …' : '');
      return { status: 'refused', message: `working tree is dirty (${unrelated.length} unrelated entr${unrelated.length === 1 ? 'y' : 'ies'}: ${named}); refusing to commit spec changes — commit or remove them first` };
    }
    // Merge-conflict refusal: unmerged paths refuse the whole write.
    const unmerged = git(['ls-files', '--unmerged']);
    if (unmerged.status === 0 && unmerged.stdout.trim() !== '') {
      const files = [...new Set(unmerged.stdout.split('\n').map((l) => l.split('\t')[1] ?? '').filter(Boolean))];
      return { status: 'refused', message: `merge conflict in ${files.join(', ')}; refusing to touch conflicted files`, conflictedFiles: files };
    }

    // Checked-out guard (same posture as integrateTaskBranch): moving a
    // ref under a user viewing it would silently dirty their tree.
    const listed = git(['worktree', 'list', '--porcelain']);
    if (listed.status === 0) {
      for (const line of listed.stdout.split('\n')) {
        if (line.trim() === `branch refs/heads/${INTEGRATION_BRANCH}`) {
          return { status: 'refused', message: `${INTEGRATION_BRANCH} is checked out in a worktree; switch that worktree to another branch before syncing specs` };
        }
      }
    }

    // Guards passed under the lock: the caller's post-guard work
    // (hand-tick application) runs now — never before the guards, so a
    // refused sync changes no status. The callback may add edits.
    options.onGuardsPassed?.(edits);

    // An empty edit list is a genuine no-op (dirty trees and merge
    // conflicts above still refuse it — never a quiet pass).
    if (edits.length === 0) return { status: 'noop' };
    const integRef = `refs/heads/${INTEGRATION_BRANCH}`;
    const shaOf = (ref: string): string | null => {
      const r = git(['rev-parse', '--verify', '--quiet', `${ref}^{commit}`]);
      return r.status === 0 && r.stdout.trim() !== '' ? r.stdout.trim() : null;
    };
    let integSha = shaOf(integRef);
    if (integSha === null) {
      const headSha = shaOf('HEAD');
      if (headSha === null) {
        return { status: 'refused', message: 'no HEAD commit to base the integration branch on' };
      }
      const made = git(['update-ref', integRef, 'HEAD', '0000000000000000000000000000000000000000']);
      if (made.status !== 0) {
        return { status: 'refused', message: `could not create ${INTEGRATION_BRANCH}: ${tail(made)}` };
      }
      integSha = headSha;
    }

    // Build the new tree: today's integration tree + our edited blobs.
    // The temp index lives under `.git/` (never the user's index and
    // never reported by `git status`); hash-object takes a real temp
    // file because runners carry no stdin. Paths resolve via
    // `git rev-parse --git-path` so linked worktrees (whose `.git` is a
    // pointer file, not a directory) work too.
    const tmpIndex = (gitPathFile as (name: string) => string)('devweft-specsync-index');
    const idxRunner: GitRunner = (args, opts) => {
      const env2 = { ...hardenedGitEnv(), GIT_INDEX_FILE: tmpIndex };
      try {
        const stdout = execFileSync('git', args, {
          cwd: opts?.cwd ?? repo,
          encoding: 'utf8',
          env: env2 as NodeJS.ProcessEnv,
          stdio: ['ignore', 'pipe', 'pipe'],
          maxBuffer: 16 * 1024 * 1024,
        });
        return { status: 0, stdout, stderr: '' };
      } catch (err) {
        const e = err as { status?: number | null; stdout?: unknown; stderr?: unknown; message?: string };
        return {
          status: typeof e.status === 'number' ? e.status : 1,
          stdout: typeof e.stdout === 'string' ? e.stdout : '',
          stderr: typeof e.stderr === 'string' ? e.stderr : (e.message ?? String(err)),
        };
      }
    };
    // Seed the temp index from the integration tree.
    rmSync(tmpIndex, { force: true });
    const seeded = idxRunner(hardenedGitArgs(['-C', repo, 'read-tree', integSha]));
    if (seeded.status !== 0) {
      return { status: 'refused', message: `git read-tree failed: ${tail(seeded)}` };
    }
    for (const edit of edits) {
      const tmpBlob = (gitPathFile as (name: string) => string)(`devweft-specsync-blob-${Math.floor(Math.random() * 1e9)}`);
      writeFileSync(tmpBlob, edit.content, 'utf8');
      try {
        const hashed = git(['hash-object', '-w', tmpBlob]);
        if (hashed.status !== 0 || hashed.stdout.trim() === '') {
          return { status: 'refused', message: `git hash-object failed for ${edit.relPath}: ${tail(hashed)}` };
        }
        const blobSha = hashed.stdout.trim();
        const cached = idxRunner(hardenedGitArgs(['-C', repo, 'update-index', '--add', '--cacheinfo', `100644,${blobSha},${edit.relPath}`]));
        if (cached.status !== 0) {
          return { status: 'refused', message: `git update-index failed for ${edit.relPath}: ${tail(cached)}` };
        }
      } finally {
        rmSync(tmpBlob, { force: true });
      }
    }
    const treeRun = idxRunner(hardenedGitArgs(['-C', repo, 'write-tree']));
    if (treeRun.status !== 0 || treeRun.stdout.trim() === '') {
      return { status: 'refused', message: `git write-tree failed: ${tail(treeRun)}` };
    }
    const treeSha = treeRun.stdout.trim();
    // Same content again (a second /brs or draft): no empty commit (ACT-21).
    const integTree = git(['rev-parse', '--verify', '--quiet', `${integSha}^{tree}`]);
    if (integTree.status === 0 && integTree.stdout.trim() === treeSha) return { status: 'noop' };
    const commitRun = run(
      hardenedGitArgs([
        '-C', repo,
        '-c', `user.name=${COMMITTER_NAME}`,
        '-c', `user.email=${COMMITTER_EMAIL}`,
        'commit-tree', treeSha, '-p', integSha, '-m', message,
      ]),
      { cwd: repo },
    );
    if (commitRun.status !== 0 || commitRun.stdout.trim() === '') {
      return { status: 'refused', message: `git commit-tree failed: ${tail(commitRun)}` };
    }
    const commitSha = commitRun.stdout.trim();
    const moved = git(['update-ref', integRef, commitSha, integSha]);
    if (moved.status !== 0) {
      return { status: 'refused', message: `${INTEGRATION_BRANCH} moved during sync; refusing to clobber: ${tail(moved)}` };
    }
    return { status: 'committed' };
  } finally {
    try {
      rmSync(gitPathFile !== null ? gitPathFile('devweft-specsync-index') : join(repo, '.git', 'devweft-specsync-index'), { force: true });
    } catch {
      /* best effort */
    }
    release();
  }
}

/**
 * Count untracked files (capped at `threshold + 1` lines read) for the
 * planning-start prompt. Returns the count, or null when git cannot run.
 */
export function countUntrackedFiles(root: string, threshold = 20, options: SpecsyncOptions = {}): number | null {
  const run: GitRunner = options.gitRunner ?? defaultGitRunner();
  const repo = resolve(root);
  const r = run(hardenedGitArgs(['-C', repo, 'status', '--porcelain', '--untracked-files=all']), { cwd: repo });
  if (r.status !== 0) return null;
  let count = 0;
  for (const line of r.stdout.split('\n')) {
    if (line.startsWith('??')) {
      count += 1;
      if (count > threshold) return count;
    }
  }
  return count;
}

/** Unique paths with unmerged index entries (mid-merge), or [] when clean. */
function unmergedPaths(root: string, options: SpecsyncOptions): string[] {
  const run: GitRunner = options.gitRunner ?? defaultGitRunner();
  const r = run(hardenedGitArgs(['-C', resolve(root), 'ls-files', '--unmerged']));
  if (r.status !== 0) return [];
  const files = new Set<string>();
  for (const line of r.stdout.split('\n')) {
    const path = line.split('\t')[1];
    if (path) files.add(path);
  }
  return [...files];
}

/** Overlay one post-sync summary onto a tree-derived change list. */
function withSummary(list: ChangeSummary[], summary: ChangeSummary | null): ChangeSummary[] {
  if (!summary) return list;
  const idx = list.findIndex((c) => c.name === summary.name);
  if (idx === -1) return [...list, summary].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const next = [...list];
  next[idx] = summary;
  return next;
}

/** Overlay several post-sync summaries onto a tree-derived change list. */
function withSummaries(list: ChangeSummary[], summaries: ChangeSummary[]): ChangeSummary[] {
  return summaries.reduce((acc, s) => withSummary(acc, s), list);
}

/**
 * Reconcile one change's checkboxes from the linked tasks' statuses and
 * land any edits as an integration-branch commit. Hand ticks go to the
 * injected acceptor (or surface as conflicts). Reports counts.
 */
export function syncChange(
  root: string,
  changeName: string,
  tasks: SyncTaskRef[],
  options: SpecsyncOptions = {},
): SyncResult {
  validateChangeName(changeName);
  const mine = tasks.filter((t) => t.changeName === changeName);
  const prepared = prepareChangeEdits(root, changeName, mine);
  // A repository mid-merge refuses every write (scenario: Git conflict
  // never changes a status) — even when no checkbox would change, so a
  // conflicted tasks.md reports `refused`, never a quiet `noop`.
  // Hand ticks are only COLLECTED at this point: nothing is applied
  // before the guards pass (review R-U03b #2).
  const unmerged = unmergedPaths(root, options);
  if (unmerged.length > 0) {
    return {
      status: 'refused',
      message: `merge conflict in ${unmerged.join(', ')}; refusing to touch conflicted files`,
      conflictedFiles: unmerged,
      changes: withSummary(listChanges(root), prepared.summary),
      conflicts: prepared.handTicks.map((task) => ({
        taskId: task.taskId,
        changeName,
        specItemId: task.specItemId,
        reason: `hand tick not applied: merge conflict in ${unmerged.join(', ')}`,
      })),
      orphaned: prepared.orphaned,
    };
  }
  if (prepared.summary === null) {
    return {
      status: 'refused',
      message: `change "${changeName}" not found inside the project root`,
      changes: listChanges(root),
      conflicts: [],
      orphaned: prepared.orphaned,
    };
  }
  // The change's own tasks.md may be dirty in the tree — that IS the
  // hand tick being read. Every other dirty path still refuses.
  const { baseText, treeText } = prepared.relPath !== null ? changeTexts(root, changeName) : { baseText: null, treeText: null };
  const holder: { outcome: HandTickOutcome | null } = { outcome: null };
  const committed = commitSpecFiles(root, prepared.edits, `specsync: reconcile ${changeName} checkboxes (DevWeft)`, {
    ...options,
    ...(prepared.relPath !== null ? { dirtyExemptPaths: [prepared.relPath] } : {}),
    onGuardsPassed: (edits) => {
      holder.outcome = applyHandTicks(edits, [{ changeName, prepared, baseText, treeText }], options);
    },
  });
  const settled: HandTickOutcome | null = holder.outcome;
  const conflicts: SyncConflict[] = settled !== null
    ? settled.conflicts
    : prepared.handTicks.map((task) => ({
        taskId: task.taskId,
        changeName,
        specItemId: task.specItemId,
        reason: `hand tick not applied: sync refused (${committed.message ?? committed.status})`,
      }));
  // Accepted hand ticks whose committed line was unticked now tick:
  // adjust the reported counts to post-acceptance state.
  let summary = prepared.summary;
  if (settled !== null && settled.accepted.length > 0) {
    const newlyTicked = settled.accepted.filter((t) => !(prepared.handTickBaseTicked.get(t.specItemId) ?? false)).length;
    summary = { ...summary, ticked: summary.ticked + newlyTicked };
  }
  return {
    status: committed.status,
    ...(committed.message !== undefined ? { message: committed.message } : {}),
    ...(committed.conflictedFiles !== undefined ? { conflictedFiles: committed.conflictedFiles } : {}),
    // On commit, the summary reflects the committed content; on refusal
    // the tree was never modified, so overlay with the pre-refusal view.
    changes: committed.status === 'committed' ? withSummary(listChanges(root), summary) : listChanges(root),
    conflicts,
    orphaned: prepared.orphaned,
  };
}

/** Reconcile every change that has linked tasks, in one commit when possible. */
export function syncAll(
  root: string,
  tasks: SyncTaskRef[],
  options: SpecsyncOptions = {},
): SyncResult {
  const byChange = new Map<string, SyncTaskRef[]>();
  for (const task of tasks) {
    const list = byChange.get(task.changeName) ?? [];
    list.push(task);
    byChange.set(task.changeName, list);
  }
  const allEdits: PendingEdit[] = [];
  const orphaned: string[] = [];
  const summaries: ChangeSummary[] = [];
  const preparedByChange: Array<{ changeName: string; prepared: ReturnType<typeof prepareChangeEdits>; baseText: string | null; treeText: string | null }> = [];
  for (const [changeName, mine] of byChange) {
    const prepared = prepareChangeEdits(root, changeName, mine);
    allEdits.push(...prepared.edits);
    orphaned.push(...prepared.orphaned);
    if (prepared.summary) summaries.push(prepared.summary);
    const { baseText, treeText } = changeTexts(root, changeName);
    preparedByChange.push({ changeName, prepared, baseText, treeText });
  }
  // A repository mid-merge refuses every write, even a no-change sync.
  // Hand ticks are collected only — nothing applied before guards pass.
  const unmerged = unmergedPaths(root, options);
  if (unmerged.length > 0) {
    return {
      status: 'refused',
      message: `merge conflict in ${unmerged.join(', ')}; refusing to touch conflicted files`,
      conflictedFiles: unmerged,
      changes: withSummaries(listChanges(root), summaries),
      conflicts: preparedByChange.flatMap(({ changeName, prepared }) =>
        prepared.handTicks.map((task) => ({
          taskId: task.taskId,
          changeName,
          specItemId: task.specItemId,
          reason: `hand tick not applied: merge conflict in ${unmerged.join(', ')}`,
        })),
      ),
      orphaned,
    };
  }
  const holder: { outcome: HandTickOutcome | null } = { outcome: null };
  const committed = commitSpecFiles(root, allEdits, 'specsync: reconcile task checkboxes (DevWeft)', {
    ...options,
    dirtyExemptPaths: preparedByChange.flatMap(({ prepared }) => (prepared.relPath !== null ? [prepared.relPath] : [])),
    onGuardsPassed: (edits) => {
      holder.outcome = applyHandTicks(edits, preparedByChange, options);
    },
  });
  const settled: HandTickOutcome | null = holder.outcome;
  const conflicts: SyncConflict[] = settled !== null
    ? settled.conflicts
    : preparedByChange.flatMap(({ changeName, prepared }) =>
        prepared.handTicks.map((task) => ({
          taskId: task.taskId,
          changeName,
          specItemId: task.specItemId,
          reason: `hand tick not applied: sync refused (${committed.message ?? committed.status})`,
        })),
      );
  let finalSummaries = summaries;
  if (settled !== null && settled.accepted.length > 0) {
    finalSummaries = summaries.map((s) => {
      const entry = preparedByChange.find((p) => p.changeName === s.name);
      if (!entry) return s;
      const newlyTicked = settled.accepted.filter(
        (t) => t.changeName === s.name && !(entry.prepared.handTickBaseTicked.get(t.specItemId) ?? false),
      ).length;
      return newlyTicked > 0 ? { ...s, ticked: s.ticked + newlyTicked } : s;
    });
  }
  return {
    status: committed.status,
    ...(committed.message !== undefined ? { message: committed.message } : {}),
    ...(committed.conflictedFiles !== undefined ? { conflictedFiles: committed.conflictedFiles } : {}),
    changes: committed.status === 'committed' ? withSummaries(listChanges(root), finalSummaries) : listChanges(root),
    conflicts,
    orphaned,
  };
}
