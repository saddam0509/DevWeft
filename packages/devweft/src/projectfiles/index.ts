// Project files port (project-files-and-overview, UF-12; DW-003/DW-004/
// DW-023/DW-024; ADR-017/018/023/033/041): the read-only, bounded,
// git-aware files surface behind the loopback API. Every git run uses
// `hardenedGitArgs`/`hardenedGitEnv` from the checkout port; membership
// is the `git ls-files` set; preview is open-once + fstat + dev/inode
// verified, raw-text secret-scanned, and redacted through the shared
// redactor. The editor spawn is argv-only from the user-only
// `editor.command` config key. Node built-ins only.
import { execFile, spawn, type ChildProcess } from 'node:child_process';
import {
  closeSync,
  constants,
  fstatSync,
  lstatSync,
  openSync,
  readFileSync,
  readSync,
  readlinkSync,
  realpathSync,
  statSync,
} from 'node:fs';
import { extname, isAbsolute, join, sep } from 'node:path';
import { hardenedGitArgs, hardenedGitEnv } from '../checkout/index.ts';
import { SECRET_PATTERNS } from '../vault/index.ts';
import { createRedactor } from '../log/index.ts';
import type { Store } from '../store/index.ts';
export { browseLocalDirectories, readDefaultBranch, suggestProjectId } from './browse.ts';
export type { BrowseEntry, BrowseOptions, BrowseResult, BrowseRootShortcut } from './browse.ts';

export const FILES_PAGE_SIZE = 200;
export const FILES_MAX_DEPTH = 32;
export const FILES_MAX_SCAN = 50_000;
export const FILES_MAX_BRANCH_DIFFS = 50;
/** Bound on merge-record diffs per listing (same cap as live branches). */
export const FILES_MAX_MERGE_DIFFS = FILES_MAX_BRANCH_DIFFS;
/** Events read per listing for integration records, newest first. */
export const FILES_MAX_EVENTS_READ = 20_000;
/** How long to wait for an editor child's 'spawn' before failing (ms). */
export const EDITOR_SPAWN_TIMEOUT_MS = 5_000;
export const PREVIEW_MAX_BYTES = 256 * 1024;
export const TOUCHED_BY_MAX = 5;

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type FileGitStatus = 'clean' | 'modified' | 'staged' | 'untracked' | 'conflicted';

export interface TouchedByEntry {
  taskId: string;
  change: string | null;
  /** Epoch-ms when the link was established (newest first). */
  at: number;
}

export interface ProjectFileEntry {
  path: string;
  kind: 'file' | 'dir';
  sizeBytes: number | null;
  gitStatus: FileGitStatus | null;
  touchedBy: TouchedByEntry[];
}

export interface FilesListResult {
  entries: ProjectFileEntry[];
  nextCursor: string | null;
  truncated: boolean;
}

export type PreviewResult =
  | { kind: 'text'; content: string; truncated: boolean }
  | { kind: 'binary'; truncated: boolean }
  | { kind: 'secret'; truncated: boolean };

export type OpenEditorResult = { ok: true } | { ok: false; reason: string };

/** Error carrying an HTTP-ish status for the API layer to map. */
export class ProjectFilesError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = 'ProjectFilesError';
    this.status = status;
    this.code = code;
  }
}

export interface ProjectFilesOptions {
  store: Store;
  /** Registered vault secret values for the raw-text scan + redactor. */
  vaultSecrets?: () => readonly string[] | undefined;
  /** The configured editor argv string (user-only config `editor.command`). */
  editorCommand?: () => string | undefined;
  /** Spawn seam for tests; default spawns detached with shell:false. */
  spawnFn?: (argv: string[], filePath: string) => ChildProcess | undefined;
  gitRun?: (args: string[], cwd: string) => Promise<string>;
  now?: () => number;
  /**
   * Test seam: runs after member resolution, before the preview open —
   * lets a test swap the file between resolution and open to prove the
   * fd re-check (O_NOFOLLOW / /proc/self/fd) refuses it.
   */
  beforePreviewOpen?: (real: string) => void;
  /** Editor spawn-wait budget (ms); default {@link EDITOR_SPAWN_TIMEOUT_MS}. */
  spawnTimeoutMs?: number;
  /** Test seam: override the events-read cap; defaults to {@link FILES_MAX_EVENTS_READ}. */
  maxEventsRead?: number;
}

export interface ProjectFiles {
  list(projectId: string, after?: string | null): Promise<FilesListResult>;
  preview(projectId: string, relPath: string): Promise<PreviewResult>;
  openInEditor(input: { projectId: string; path: string; actor: string }): Promise<OpenEditorResult>;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function gitEnv(): Record<string, string | undefined> {
  const env: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(hardenedGitEnv())) {
    if (!k.startsWith('GIT_') || k.startsWith('GIT_CONFIG_') || k === 'GIT_TERMINAL_PROMPT' || k === 'GIT_OPTIONAL_LOCKS') {
      env[k] = v;
    }
  }
  return env;
}

function defaultGitRun(args: string[], cwd: string): Promise<string> {
  return new Promise((resolvePromise, reject) => {
    execFile(
      'git',
      // `diff` gets --no-ext-diff/--no-textconv (hardenedGitArgs diff:true)
      // so a checkout-configured external diff can never run on the host.
      hardenedGitArgs(['-C', cwd, ...args], { diff: args[0] === 'diff' }),
      { env: gitEnv() as NodeJS.ProcessEnv, timeout: 30_000, maxBuffer: 64 * 1024 * 1024, encoding: 'buffer' },
      (err, stdout) => {
        if (err) reject(err);
        else resolvePromise((stdout as Buffer).toString('utf8'));
      },
    );
  });
}

/**
 * Full object-id shape. Revisions handed to git are always resolved SHAs
 * matching this — never a branch or ref name, so a stored name like
 * `--output=...` can never become an option (R-U04b review item 2).
 */
const SHA_RE = /^[0-9a-f]{40,64}$/i;

export function isObjectId(value: unknown): value is string {
  return typeof value === 'string' && SHA_RE.test(value);
}

/**
 * Normalise a project-relative path to POSIX. Returns null on any
 * escape shape: empty, absolute, drive-letter, backslash tricks that
 * survive normalisation, or `..` segments. The membership set is the
 * authority; this only rejects shapes that can never be members.
 */
export function normaliseRelPath(input: string): string | null {
  if (typeof input !== 'string' || input === '') return null;
  if (/^[A-Za-z]:/.test(input)) return null; // Windows drive
  if (isAbsolute(input)) return null;
  const posix = input.replace(/\\/g, '/');
  const parts = posix.split('/');
  const out: string[] = [];
  for (const part of parts) {
    if (part === '' || part === '.') continue;
    if (part === '..') return null;
    out.push(part);
  }
  if (out.length === 0) return null;
  if (out.length > FILES_MAX_DEPTH) return null;
  return out.join('/');
}

/**
 * Names refused by name before any read (D4): fail closed. The basename
 * is lowercased first — a case-variant (`.ENV`, `ID_RSA`, `KEY.PEM`)
 * must not dodge the refusal on case-sensitive filesystems.
 */
export function isSecretName(relPath: string): boolean {
  const base = (relPath.split('/').pop() ?? relPath).toLowerCase();
  if (base.startsWith('.env')) return true;
  if (base === '.npmrc' || base === '.netrc') return true;
  if (base.startsWith('id_')) return true;
  if (base.endsWith('.pem') || base.endsWith('.key') || base.endsWith('.p12')) return true;
  return false;
}

/**
 * Names whose *contents* preview always refuses (D4) and which must
 * therefore never be served as listing/search rows: a real `.env` (not
 * the `.example` template), private keys and certificates. Inert
 * templates (`.env.example`, `.npmrc`, `.netrc`) are deliberately not
 * content-refused — the tree may show them for housekeeping — but
 * search still withholds them (see {@link isSecretName} at the search
 * seam), because a hit on a name preview refuses dead-ends.
 */
export function isContentRefusedName(relPath: string): boolean {
  const base = (relPath.split('/').pop() ?? relPath).toLowerCase();
  if (base === '.env' || base.startsWith('.env.')) {
    if (base.endsWith('.example') || base.endsWith('.sample') || base.endsWith('.template') || base.endsWith('.dist')) return false;
    return true;
  }
  if (base.startsWith('id_')) return true;
  if (base.endsWith('.pem') || base.endsWith('.key') || base.endsWith('.p12')) return true;
  return false;
}

const TEXT_EXTENSIONS = new Set([
  '.txt', '.md', '.rst', '.json', '.jsonc', '.yaml', '.yml', '.toml', '.ini', '.cfg', '.conf',
  '.js', '.ts', '.tsx', '.jsx', '.mjs', '.cjs', '.py', '.rb', '.go', '.rs', '.java', '.c', '.h',
  '.cpp', '.hpp', '.cs', '.php', '.sh', '.bash', '.zsh', '.fish', '.ps1', '.bat', '.cmd',
  '.css', '.scss', '.sass', '.less', '.html', '.htm', '.xml', '.svg', '.csv', '.tsv',
  '.sql', '.graphql', '.gql', '.proto', '.vue', '.svelte', '.lua', '.r', '.jl', '.swift',
  '.kt', '.kts', '.scala', '.clj', '.ex', '.exs', '.erl', '.hs', '.ml', '.vim', '.diff', '.patch',
  '.dockerfile', '.gitignore', '.editorconfig', '.envrc',
]);

function hasAllowedTextExtension(relPath: string): boolean {
  const ext = extname(relPath).toLowerCase();
  if (ext !== '') return TEXT_EXTENSIONS.has(ext);
  const base = relPath.split('/').pop() ?? '';
  return TEXT_EXTENSIONS.has(base.toLowerCase()) || base === 'Dockerfile' || base === 'Makefile' || base === 'LICENSE';
}

/** Raw-text secret scan over the whole previewed text (never diff-aware). */
function scanRawText(text: string, secrets: readonly string[]): boolean {
  for (const secret of secrets) {
    if (secret.trim() !== '' && text.includes(secret)) return true;
  }
  for (const { re } of SECRET_PATTERNS) {
    re.lastIndex = 0;
    if (re.test(text)) {
      re.lastIndex = 0;
      return true;
    }
  }
  return false;
}

/** Split a configured editor command into argv. No shell interpretation. */
export function parseEditorArgv(command: string): string[] | null {
  const trimmed = command.trim();
  if (trimmed === '') return null;
  const tokens: string[] = [];
  let current = '';
  let inQuote: string | null = null;
  let escaped = false;
  for (const ch of trimmed) {
    if (escaped) {
      current += ch;
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      escaped = true;
      continue;
    }
    if (inQuote !== null) {
      if (ch === inQuote) inQuote = null;
      else current += ch;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inQuote = ch;
      continue;
    }
    if (ch === ' ' || ch === '\t') {
      if (current !== '') {
        tokens.push(current);
        current = '';
      }
      continue;
    }
    current += ch;
  }
  if (escaped) current += '\\';
  if (current !== '') tokens.push(current);
  return tokens.length > 0 ? tokens : null;
}

function gitStatusOf(porcelain: Map<string, FileGitStatus>, relPath: string): FileGitStatus | null {
  return porcelain.get(relPath) ?? null;
}

function parsePorcelain(text: string): Map<string, FileGitStatus> {
  const out = new Map<string, FileGitStatus>();
  // `-z` output is NUL-separated; a rename/copy record carries the source
  // path in the following NUL field.
  const fields = text.split('\0');
  for (let i = 0; i < fields.length; i += 1) {
    const line = fields[i] as string;
    if (line === '') continue;
    const code = line.slice(0, 2);
    const path = line.slice(3);
    if (code[0] === 'R' || code[0] === 'C' || code[1] === 'R' || code[1] === 'C') {
      i += 1; // consume the source-path field
    }
    let status: FileGitStatus;
    if (code === '??') status = 'untracked';
    else if (code.includes('U') || code === 'AA' || code === 'DD') status = 'conflicted';
    else if (code[0] !== ' ' && code[0] !== '?') status = 'staged';
    else if (code[1] === 'M' || code[1] === 'D' || code[1] === 'A' || code[1] === 'R' || code[1] === 'C') status = 'modified';
    else status = 'clean';
    out.set(path, status);
  }
  return out;
}

/** Stored task data is the only source of a "change" name (D5). */
function changeFor(task: { sourceRequirement?: string | null } | null | undefined): string | null {
  const value = task?.sourceRequirement;
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed === '' ? null : trimmed;
}

// ---------------------------------------------------------------------------
// Port
// ---------------------------------------------------------------------------

const TERMINAL_STATES = new Set(['completed', 'done', 'failed', 'cancelled', 'integrated', 'approved-merge']);

export function createProjectFiles(options: ProjectFilesOptions): ProjectFiles {
  const { store } = options;
  const now = options.now ?? Date.now;
  const gitRun = options.gitRun ?? defaultGitRun;
  const vaultSecrets = options.vaultSecrets ?? (() => []);
  const maxEventsRead = options.maxEventsRead ?? FILES_MAX_EVENTS_READ;
  // Branch diffs cached by (branch head SHA, base): a page request whose
  // heads are unchanged never re-diffs (D5).
  const diffCache = new Map<string, Set<string>>();
  // Integration-record file sets cached by merge SHA.
  const mergeCache = new Map<string, Set<string>>();

  function projectRoot(projectId: string): { id: string; root: string; targetBranch: string } {
    const project = store.getProject(projectId);
    if (!project) {
      throw new ProjectFilesError('project not found', 404, 'not-found');
    }
    let root: string;
    try {
      root = realpathSync(project.repositoryPath);
    } catch {
      throw new ProjectFilesError('project repository is not available', 404, 'not-found');
    }
    return { id: project.id, root, targetBranch: project.targetBranch };
  }

  async function lsFiles(root: string): Promise<string[]> {
    let out: string;
    try {
      out = await gitRun(['ls-files', '-z', '--cached', '--others', '--exclude-standard'], root);
    } catch {
      throw new ProjectFilesError('project path is not a git work tree', 422, 'not-a-git-work-tree');
    }
    return out.split('\0').filter((p) => p !== '');
  }

  async function porcelain(root: string): Promise<Map<string, FileGitStatus>> {
    try {
      return parsePorcelain(await gitRun(['status', '--porcelain=v1', '-z'], root));
    } catch {
      return new Map();
    }
  }

  function resolveInside(root: string, relPath: string): { abs: string; real: string } {
    const candidate = join(root, relPath);
    let real: string;
    try {
      real = realpathSync(candidate);
    } catch {
      throw new ProjectFilesError('file not found', 404, 'not-found');
    }
    if (real !== root && !real.startsWith(root + sep)) {
      throw new ProjectFilesError('file not found', 404, 'not-found');
    }
    return { abs: candidate, real };
  }

  /**
   * Membership before containment (D3): the ls-files set is authoritative.
   * The dev+inode of the resolved path is captured here so the preview
   * open can verify the handle against it — a swap between this check
   * and the open fails closed (D4).
   */
  async function requireMember(
    projectId: string,
    relPath: string,
  ): Promise<{ root: string; targetBranch: string; real: string; dev: number; ino: number }> {
    const norm = normaliseRelPath(relPath);
    if (norm === null) throw new ProjectFilesError('file not found', 404, 'not-found');
    const { root, targetBranch } = projectRoot(projectId);
    const members = await lsFiles(root);
    if (!members.includes(norm)) throw new ProjectFilesError('file not found', 404, 'not-found');
    const { real } = resolveInside(root, norm);
    let st;
    try {
      st = statSync(real);
    } catch {
      throw new ProjectFilesError('file not found', 404, 'not-found');
    }
    return { root, targetBranch, real, dev: st.dev, ino: st.ino };
  }

  /**
   * Resolve a branch name to its head SHA. The ref is passed behind
   * `--end-of-options` so a hostile stored name can never be parsed as
   * an option, and only a full object id is accepted downstream.
   */
  async function branchHead(root: string, branch: string): Promise<string | null> {
    try {
      const out = (await gitRun(['rev-parse', '--verify', '--quiet', '--end-of-options', `refs/heads/${branch}`], root)).trim();
      return SHA_RE.test(out) ? out : null;
    } catch {
      return null;
    }
  }

  /** The target-branch head SHA, resolved once per listing (never the name). */
  async function targetHead(root: string, targetBranch: string): Promise<string | null> {
    return branchHead(root, targetBranch);
  }

  /**
   * `git diff --name-only` between two revisions. Callers pass resolved
   * SHAs only; `--end-of-options` keeps even a malformed revision from
   * being read as an option.
   */
  async function diffNameOnly(root: string, baseRev: string, headRev: string): Promise<Set<string> | null> {
    try {
      const out = await gitRun(['diff', '--name-only', '--end-of-options', `${baseRev}...${headRev}`], root);
      return new Set(out.split('\n').map((s) => s.trim()).filter((s) => s !== ''));
    } catch {
      return null;
    }
  }

  async function mergeFilesOf(root: string, mergeSha: string): Promise<Set<string>> {
    try {
      const out = await gitRun(['diff', '--name-only', '--end-of-options', `${mergeSha}^..${mergeSha}`], root);
      return new Set(out.split('\n').map((s) => s.trim()).filter((s) => s !== ''));
    } catch {
      return new Set();
    }
  }

  async function touchedByFor(projectId: string, root: string, targetBranch: string, wanted: Set<string>): Promise<Map<string, TouchedByEntry[]>> {
    const byPath = new Map<string, TouchedByEntry[]>();
    const at = now();
    const tasks = store.listTasks(projectId);

    const add = (relPath: string, taskId: string, change: string | null, when: number) => {
      if (!wanted.has(relPath)) return;
      const list = byPath.get(relPath) ?? [];
      if (list.some((e) => e.taskId === taskId)) return;
      list.push({ taskId, change, at: when });
      byPath.set(relPath, list);
    };

    // Live branches: non-terminal tasks with a branch, diffs cached by
    // head SHA. Revisions are resolved SHAs on both sides — never names.
    const baseHead = await targetHead(root, targetBranch);
    let diffsThisMiss = 0;
    for (const task of tasks) {
      if (!task.branch || TERMINAL_STATES.has(task.status)) continue;
      const head = await branchHead(root, task.branch);
      if (head === null) continue;
      const key = baseHead ? `${head}:${baseHead}` : head;
      let files = diffCache.get(key);
      if (!files) {
        if (diffsThisMiss >= FILES_MAX_BRANCH_DIFFS) continue;
        diffsThisMiss += 1;
        files = baseHead ? ((await diffNameOnly(root, baseHead, head)) ?? new Set<string>()) : new Set<string>();
        // Cache failures too: a repeatedly-failing diff must not re-run
        // git on every listing.
        diffCache.set(key, files);
      }
      for (const f of files) add(f, task.id, changeFor(task), at);
    }

    // Integration records: merged tasks whose branches may be deleted.
    // Bounded read of the TAIL window (newestFirst) so a merge recorded
    // after FILES_MAX_EVENTS_READ older events still reaches touchedBy.
    // The stored mergeSha must be a full object id — anything else is
    // skipped without a git run. Merge diffs share the branch cap, and
    // failed diffs are cached (empty) like branch failures.
    const events = store.listEvents({ projectId, limit: maxEventsRead, newestFirst: true });
    let mergeDiffsThisMiss = 0;
    for (const e of events) {
      if (e.kind !== 'integration-recorded' || e.taskId === null) continue;
      const p = (e.payload ?? {}) as { mergeSha?: unknown; taskBranch?: unknown };
      const mergeSha = isObjectId(p.mergeSha) ? p.mergeSha : null;
      if (mergeSha === null) continue;
      const task = store.getTask(e.taskId);
      if (!task) continue;
      const change = changeFor(task);
      let files = mergeCache.get(mergeSha);
      if (!files) {
        if (mergeDiffsThisMiss >= FILES_MAX_MERGE_DIFFS) continue;
        mergeDiffsThisMiss += 1;
        files = await mergeFilesOf(root, mergeSha);
        mergeCache.set(mergeSha, files);
      }
      for (const f of files) add(f, task.id, change, e.createdAt);
    }

    for (const [path, list] of byPath) {
      list.sort((a, b) => b.at - a.at);
      byPath.set(path, list.slice(0, TOUCHED_BY_MAX));
    }
    return byPath;
  }

  async function list(projectId: string, after?: string | null): Promise<FilesListResult> {
    const { root, targetBranch } = projectRoot(projectId);
    const members = await lsFiles(root);
    if (members.length > FILES_MAX_SCAN) {
      throw new ProjectFilesError(
        `project file listing exceeds the ${FILES_MAX_SCAN}-entry scan bound`,
        422,
        'files-scan-bound-exceeded',
      );
    }
    const sorted = [...members].sort();
    const start = after ? sorted.findIndex((p) => p > after) : 0;
    const from = start === -1 ? sorted.length : start;
    const pagePaths = sorted.slice(from, from + FILES_PAGE_SIZE);
    const truncated = from + FILES_PAGE_SIZE < sorted.length;

    const status = await porcelain(root);
    const wanted = new Set(pagePaths);
    const touched = await touchedByFor(projectId, root, targetBranch, wanted);

    // Content-refused names never reach a listing row either (search
    // builds hits from this list): a tracked `.env`, key or certificate
    // path must not be advertised as a searchable row. The inert
    // templates (`.env.example`, `.npmrc`-style examples the tree shows
    // for housekeeping) stay listed as before; membership and pagination
    // are unchanged for every other path.
    const entries: ProjectFileEntry[] = pagePaths.filter((relPath) => !isContentRefusedName(relPath)).map((relPath) => {
      let sizeBytes: number | null = null;
      try {
        const st = lstatSync(join(root, relPath));
        sizeBytes = st.size;
      } catch {
        sizeBytes = null;
      }
      return {
        path: relPath,
        kind: 'file',
        sizeBytes,
        gitStatus: gitStatusOf(status, relPath),
        touchedBy: touched.get(relPath) ?? [],
      };
    });

    return {
      entries,
      nextCursor: truncated && pagePaths.length > 0 ? (pagePaths[pagePaths.length - 1] as string) : null,
      truncated,
    };
  }

  async function preview(projectId: string, relPath: string): Promise<PreviewResult> {
    const norm = normaliseRelPath(relPath);
    if (norm === null) throw new ProjectFilesError('file not found', 404, 'not-found');
    // Membership is checked before the name refusal (D3/D4): a path that
    // is not in the ls-files set is indistinguishable from a missing file.
    const { root, real, dev, ino } = await requireMember(projectId, norm);
    // Name refusal happens before any read (D4) — against BOTH the
    // requested path and the resolved realpath, so a benign-named alias
    // (`notes.txt` -> `.env`) cannot reach the target's contents.
    if (isSecretName(norm) || isSecretName(real)) {
      return { kind: 'secret', truncated: false };
    }

    // Open once, fstat the handle, verify dev+inode against the identity
    // captured at resolution. O_NONBLOCK so a FIFO/device/socket opened
    // here cannot block; the fstat regular-file check then refuses it.
    // O_NOFOLLOW (non-Linux shortcut: keeps the flag where the platform
    // defines it; the dev/inode + fd-path checks below still gate the
    // read) prevents a symlink swapped in after realpath from being
    // followed by this open.
    options.beforePreviewOpen?.(real);
    let fd: number;
    const nofollow = typeof constants.O_NOFOLLOW === 'number' ? constants.O_NOFOLLOW : 0;
    try {
      fd = openSync(real, constants.O_RDONLY | constants.O_NONBLOCK | nofollow);
    } catch {
      throw new ProjectFilesError('file not found', 404, 'not-found');
    }
    try {
      const st = fstatSync(fd);
      if (!st.isFile()) throw new ProjectFilesError('file not found', 404, 'not-found');
      if (st.dev !== dev || st.ino !== ino) {
        throw new ProjectFilesError('file not found', 404, 'not-found');
      }
      // Close the realpath->stat/open window: the opened handle's own
      // path (/proc/self/fd/N) must still be the resolved, contained
      // path. On Linux readlink gives it directly; `readFileSync` on the
      // fd link is the fallback. shortcut: non-Linux/non-proc hosts keep
      // the dev/inode verification above only.
      if (process.platform === 'linux') {
        let fdPath: string | null = null;
        try {
          fdPath = readlinkSync(`/proc/self/fd/${fd}`);
        } catch {
          try {
            fdPath = readFileSync(`/proc/self/fd/${fd}`, 'utf8');
          } catch {
            fdPath = null;
          }
        }
        if (fdPath !== null) {
          const clean = fdPath.replace(/ \(deleted\)$/, '');
          if (clean !== real) {
            throw new ProjectFilesError('file not found', 404, 'not-found');
          }
          if (clean !== root && !clean.startsWith(root + sep)) {
            throw new ProjectFilesError('file not found', 404, 'not-found');
          }
        }
      }
      const buf = Buffer.alloc(PREVIEW_MAX_BYTES + 1);
      const bytesRead = readSync(fd, buf, 0, PREVIEW_MAX_BYTES + 1, 0);
      const truncated = bytesRead > PREVIEW_MAX_BYTES;
      const slice = buf.subarray(0, Math.min(bytesRead, PREVIEW_MAX_BYTES));

      const sniff = slice.subarray(0, 8192);
      const hasNul = sniff.includes(0);
      if (hasNul || !hasAllowedTextExtension(norm)) {
        return { kind: 'binary', truncated };
      }
      const text = slice.toString('utf8');
      const secrets = [...(vaultSecrets() ?? [])];
      if (scanRawText(text, secrets)) {
        return { kind: 'secret', truncated };
      }
      const redactor = createRedactor();
      for (const secret of secrets) redactor.registerSecret(secret);
      return { kind: 'text', content: redactor.redact(text), truncated };
    } finally {
      closeSync(fd);
    }
  }

  async function openInEditor(input: { projectId: string; path: string; actor: string }): Promise<OpenEditorResult> {
    const norm = normaliseRelPath(input.path);
    if (norm === null) return { ok: false, reason: 'file not found' };
    let resolved: { root: string; real: string };
    try {
      resolved = await requireMember(input.projectId, norm);
    } catch (err) {
      if (err instanceof ProjectFilesError) return { ok: false, reason: err.message };
      return { ok: false, reason: 'file not found' };
    }
    // A tracked member file (even a named secret) belongs to the owner's
    // own editor; preview refuses it, but open passes the same membership
    // + containment checks as preview and the path handed over is the
    // resolved, containment-checked absolute path (D6).

    const command = (options.editorCommand?.() ?? '').trim();
    if (command === '') {
      return { ok: false, reason: 'no editor configured — set editor.command in your user config' };
    }
    const argv = parseEditorArgv(command);
    if (argv === null || argv.length === 0) {
      return { ok: false, reason: 'no editor configured — set editor.command in your user config' };
    }
    const [head, ...rest] = argv as [string, ...string[]];
    const spawnFn = options.spawnFn ?? ((a: string[], filePath: string) => {
      const child = spawn(a[0] as string, [...a.slice(1), filePath], {
        shell: false,
        detached: true,
        stdio: 'ignore',
      });
      child.unref();
      return child;
    });
    // A missing/unexecutable editor binary surfaces as an async 'error'
    // event on the child; without a listener it would crash the
    // controller. The audit event is written only once the child has
    // actually started ('spawn'); a failed start is recorded as a
    // failure event and nothing claims the file was opened.
    let child: ChildProcess | undefined;
    try {
      child = spawnFn([head, ...rest], resolved.real);
    } catch {
      return { ok: false, reason: 'editor failed to start' };
    }
    if (child) {
      const timeoutMs = options.spawnTimeoutMs ?? EDITOR_SPAWN_TIMEOUT_MS;
      const started = await new Promise<boolean>((resolvePromise) => {
        let settled = false;
        let timer: NodeJS.Timeout | undefined;
        const done = (value: boolean): void => {
          if (settled) return;
          settled = true;
          if (timer) clearTimeout(timer);
          try { child?.off('spawn', onSpawn); } catch { /* seam stub */ }
          try { child?.off('error', onError); } catch { /* seam stub */ }
          resolvePromise(value);
        };
        const onSpawn = (): void => done(true);
        const onError = (): void => done(false);
        child?.once('spawn', onSpawn);
        child?.once('error', onError);
        // A seam (or a wedged editor) that emits neither event must not
        // hang the caller: fail the start and kill the child.
        timer = setTimeout(() => {
          try { child?.kill(); } catch { /* seam stub */ }
          done(false);
        }, timeoutMs);
      });
      if (!started) {
        store.appendEvent({
          projectId: input.projectId,
          taskId: null,
          kind: 'file-open-failed',
          actor: input.actor,
          payload: { path: norm, argvHead: head, reason: 'spawn-error' },
        });
        return { ok: false, reason: 'editor failed to start' };
      }
    }
    store.appendEvent({
      projectId: input.projectId,
      taskId: null,
      kind: 'file-opened-in-editor',
      actor: input.actor,
      payload: { path: norm, argvHead: head },
    });
    return { ok: true };
  }

  return { list, preview, openInEditor };
}
