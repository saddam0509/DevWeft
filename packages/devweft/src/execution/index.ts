// ExecutionBackend port and the `process` adapter (ADR-038 §2, ADR-014,
// ADR-022). Starts an agent CLI's headless mode through SandboxBackend, with a
// from-scratch environment (allowlist plus selected-account variables), output
// streamed to the per-attempt log through the shared redactor, whole-tree
// stop, and exit reasons mapped per the worker-execution table. Node built-ins
// only; no packages; the only process spawns go through SandboxBackend.
import { chmodSync, copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readlinkSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import type { Stats } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { delimiter, dirname, isAbsolute, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isSea } from 'node:sea';
import { eligible } from '../models/index.ts';
import type { Candidate } from '../models/index.ts';
import type { Lease } from '../store/index.ts';
import type { Checkout } from '../checkout/index.ts';
import type { ReadOnlyFileBind, SandboxBackend, SandboxLevel, SandboxHandle } from '../sandbox/index.ts';
import type { Logger, WorkerStream } from '../log/index.ts';
import type { Controller } from '../controller/index.ts';
import { Platform } from '../platform/index.ts';
import { buildQualityStack, type QualityStackInput } from './quality-stack.ts';
import { registerExecutionDoctorChecks } from './doctor-check.ts';
import { expandHome } from './cli-adapters.ts';
import { isRouterCandidate } from '../router/index.ts';
export { CLI_ADAPTERS, adapterDefinition, cliAdapter, expandHome } from './cli-adapters.ts';
export type { CliAdapter, CliLaunchOptions } from './cli-adapters.ts';
export { buildQualityStack, qualityStackForProject, QUALITY_STACK_MAX_CHARS } from './quality-stack.ts';
export type { QualityStackInput } from './quality-stack.ts';
export { isPonytailLevel, onlyPonytailEdit, ponytailInstalled, writePonytail, PONYTAIL_LEVELS, type PonytailLevel } from './ponytail.ts';
export { applyPonytail, buildGraph, findOnPath, graphIsTracked, graphifyStatus, initOpenSpec, installGraphify, installOpenSpec, openSpecStatus } from './quality-tools.ts';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type ExecutionExitReason = 'completed' | 'crashed' | 'killed' | 'limit' | 'sandbox-unavailable';

export type StopReason = 'lease-expired' | 'operator-stop' | 'limit-pause' | 'controller-shutdown' | 'owner-pause';

export interface ExecutionExit {
  code: number | null;
  signal: string | null;
  reason: ExecutionExitReason;
  /** Present when reason is `killed`: the reason passed to stop(handle, reason). */
  stopReason?: StopReason;
  /** Present when reason is `sandbox-unavailable`: level plus probe reason. */
  detail?: string;
  level: SandboxLevel;
}

export interface ExecutionHandle {
  /** Sandbox pid; undefined when no process started (`sandbox-unavailable`). */
  pid?: number | undefined;
  level: SandboxLevel;
  label: string;
  taskId: string;
  attempt: number;
  exit: Promise<ExecutionExit>;
  onOutput(cb: (stream: WorkerStream, line: string) => void): void;
  /** MCP side-effect summary the adapter observed (never writes task state). */
  taskComplete: Promise<boolean>;
  checkpoints: Promise<number>;
}

export interface StartInput {
  taskId: string;
  lease: Pick<Lease, 'owner' | 'token'>;
  candidate: Candidate;
  checkout: Checkout;
  skills: string[];
  level: SandboxLevel;
  /** Prompt text passed to the agent CLI's argument builder. Default derives from the task id. */
  prompt?: string;
  /** Agent-CLI definition to use; defaults to the factory's default. */
  definitionId?: string;
  /** live-agent-sessions: the task's chosen model; overrides the candidate model. */
  model?: string;
  /**
   * MCP launch argv written to the per-checkout opencode.json when set
   * (see `mcpLaunchCommand`: `[execPath, entrypoint]` in source mode,
   * `[execPath, 'mcp-stdio']` under SEA — never a bare script path, which
   * a real agent CLI cannot spawn).
   */
  mcpServerPath?: readonly string[];
  /**
   * Per-attempt controller socket + capability (M1-12). The worker reaches
   * the controller only here: the socket is bind-mounted read-only into the
   * sandbox and the capability rides in the MCP child's environment only.
   * When set together with `mcpServerPath`, the worker gets no database path.
   */
  attemptSocketPath?: string;
  capability?: string;
  /** Resource limits passed through to the sandbox spec. */
  limits?: { tasksMax?: number; memoryMaxBytes?: number; cpuSeconds?: number };
}

export interface VersionCheckResult {
  definitionId: string;
  foundVersion: string | null;
  inRange: boolean;
  available: boolean;
  detail: string;
}

/** XDG base a declared home folder hangs off; defaults resolve under home. */
// `home`: dot-folders straight under home (`~/.claude`, `~/.codex`) for CLIs that ignore XDG.
export type AgentHomeBase = 'config' | 'data' | 'state' | 'cache' | 'home';

/**
 * One home-relative folder an agent CLI needs inside the sandbox
 * (M8-06, ADR-022): read-only config, or writable sign-in/data folders.
 * `rel` is appended to the base directory (e.g. `.config/opencode`).
 */
export interface AgentHomeFolder {
  base: AgentHomeBase;
  rel: string;
  access: 'read-only' | 'writable';
}

/**
 * One protected executable subpath inside a writable home folder
 * (M10-06, #92; ADR-022, ADR-042): path the host executes outside the
 * sandbox (e.g. OpenCode's cached `rg` and `opencode-pty` binaries).
 * Expressed like a home folder (base + `rel`); before launch the host
 * ensures it exists as a real, owner-only directory strictly inside a
 * writable declared folder, or the launch refuses (F1/F2 corrections).
 */
export interface AgentProtectedFolder {
  base: AgentHomeBase;
  rel: string;
}

export interface AgentCliDefinition {
  id: string;
  /** CLI binary name (or absolute path for tests). */
  command: string;
  /**
   * R-U02b review item 5: the sandbox level this agent declares. Dispatch
   * runs at the stronger of this and the configured floor per start —
   * never weaker than either. Absent ⇒ the floor (or the caller's level)
   * applies unchanged. Only registered agents carry one.
   */
  sandboxLevel?: SandboxLevel;
  /**
   * R-U02b review item 4: `true` for a registered `custom-cli` agent whose
   * executable must pass the owner-uid / mode / parent-directory trust
   * checks at every start (re-run then, not only at registration — the
   * file or its parent may have changed since). Absent ⇒ built-in
   * definitions (opencode etc.), unchecked here.
   */
  executableTrust?: boolean;
  /**
   * live-agent-sessions: `false` for CLIs whose `--model` is their own model
   * name, not the candidate's OpenCode `provider/model` route. Then only
   * `StartInput.model` (the task's chosen model) reaches `buildArgs`, else ''.
   */
  candidateModel?: boolean;
  /**
   * live-agent-sessions (ORC-01): argv that registers the DevWeft MCP server
   * (task_complete, checkpoint, ...) for CLIs configured on the command line.
   * Present ⇒ appended after `buildArgs` and no per-checkout opencode.json is written.
   */
  mcpArgs?(server: { command: readonly string[]; env: Readonly<Record<string, string>> }): string[];
  /** Headless invocation arguments (never `--worktree`, never `--auto`). */
  buildArgs(input: { model: string; title: string; prompt: string }): string[];
  /** argv for the version probe. */
  versionArgs: string[];
  /** Extract the version from probe output. */
  versionOutput(output: string): string | null;
  /** Tested range, e.g. `>=2.4.0 <2.5.0`. */
  testedRange: string;
  /**
   * Home-relative folders this agent needs visible at L1 (M8-06,
   * ADR-022): read-only config and writable sign-in/data/state/cache.
   * Resolved at launch by `resolveAgentHomeFolders`; only existing
   * folders are mounted, and none are created in the real home.
   */
  homeFolders?: readonly AgentHomeFolder[];
  /**
   * Protected executable subpaths inside the writable declared home
   * folders (M10-06, #92; ADR-042): the host executes these outside
   * the sandbox, so a sandboxed worker must never write them.
   * `resolveAgentProtectedPaths` reports existing ones for display;
   * `ensureAgentProtectedPaths` creates absent ones (0700) and refuses
   * unsafe ones before launch (F1/F2 corrections).
   */
  protectedHomeFolders?: readonly AgentProtectedFolder[];
  /**
   * R-M06: host files inside a writable home folder that the agent must
   * not read (e.g. a background service's password). At L1/L2 each one
   * that exists is covered by an empty read-only file.
   */
  maskedHomeFiles?: readonly AgentProtectedFolder[];
}

/** Refused start: no current lease, ineligible candidate, or CLI out of range. */
export class StartRefusedError extends Error {
  readonly foundVersion?: string | undefined;
  constructor(message: string, foundVersion?: string) {
    super(message);
    this.name = 'StartRefusedError';
    this.foundVersion = foundVersion;
  }
}

export interface ExecutionBackend {
  start(input: StartInput): Promise<ExecutionHandle>;
  stop(handle: ExecutionHandle, reason: StopReason): Promise<void>;
  versionCheck(definitionId?: string): Promise<VersionCheckResult>;
  definitions(): AgentCliDefinition[];
}

// ---------------------------------------------------------------------------
// Version helpers
// ---------------------------------------------------------------------------

/** Extract `x.y.z` from probe output such as `opencode v2.4.4`. */
export function parseVersionOutput(output: string): string | null {
  const m = /(\d+\.\d+\.\d+)/.exec(output);
  return m ? (m[1] as string) : null;
}

function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((n) => Number.parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => Number.parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

/** Check `version` against a space-separated range of `>=`/`<=`/`>`/`<`/`=` clauses. */
export function versionInRange(version: string | null, range: string): boolean {
  if (version === null) return false;
  for (const clause of range.trim().split(/\s+/).filter(Boolean)) {
    const m = /^(>=|<=|>|<|=)?\s*(\d+\.\d+\.\d+)$/.exec(clause);
    if (!m) return false;
    const op = m[1] ?? '=';
    const cmp = compareVersions(version, m[2] as string);
    if (op === '>=' && cmp < 0) return false;
    if (op === '>' && cmp <= 0) return false;
    if (op === '<=' && cmp > 0) return false;
    if (op === '<' && cmp >= 0) return false;
    if (op === '=' && cmp !== 0) return false;
  }
  return true;
}

// ---------------------------------------------------------------------------
// Shipped definition: OpenCode 2.4.x headless run
// ---------------------------------------------------------------------------

/**
 * OpenCode 2.4.x (installed and documented: `opencode run --help` shows
 * `--format choice`, `--model`, `--title`, `--standalone`; `--worktree` exists but is never
 * used because DevWeft owns checkouts, and `--auto` is never passed).
 */
export function opencodeDefinition(): AgentCliDefinition {
  return {
    id: 'opencode',
    command: 'opencode',
    buildArgs: ({ model, title, prompt }) => [
      'run',
      // R-M06: a private server inside the sandbox. Without it, 2.4.x hands the
      // run to the user's background service, whose tools run unsandboxed.
      '--standalone',
      '--format', 'json',
      '--model', model,
      '--title', title,
      prompt,
    ],
    versionArgs: ['--version'],
    versionOutput: parseVersionOutput,
    testedRange: '>=2.4.0 <2.8.0',
    // M8-06 (#80): the agent's sign-in/config folders (ADR-022 L1:
    // "the selected account's sign-in folder writable"). Config stays
    // read-only; data/state/cache writable. Absolute XDG base variables
    // replace the defaults when set (see resolveAgentHomeFolders).
    homeFolders: [
      { base: 'config', rel: 'opencode', access: 'read-only' },
      { base: 'data', rel: 'opencode', access: 'writable' },
      { base: 'state', rel: 'opencode', access: 'writable' },
      { base: 'cache', rel: 'opencode', access: 'writable' },
    ],
    // M10-06 (#92, ADR-042): the cache holds host-executed code — the
    // bundled `rg` binary and the `opencode-pty` native module under
    // `bin/` (verified on the owner's install). `node_modules` does not
    // exist there today; it is declared so a future executable tree in
    // the writable cache is protected before it can be planted.
    // Existing-only resolution makes an absent path a no-op.
    protectedHomeFolders: [
      { base: 'cache', rel: 'opencode/bin' },
      { base: 'cache', rel: 'opencode/node_modules' },
    ],
    // R-M06: the background service's URL and password; with them an agent
    // could hand work to that unsandboxed service over the shared network.
    maskedHomeFiles: [{ base: 'state', rel: 'opencode/service.json' }],
  };
}

/**
 * R-U02b (UF-08, design §1/§5): build an `AgentCliDefinition` from a
 * registered `custom-cli` agent record. The stored argv template is the
 * headless invocation: `command` is the absolute executable, `buildArgs`
 * returns the template's remaining argv with the task prompt appended as
 * the final argument (the same shape the process adapter uses for
 * `opencode run …`), spawned `shell: false` by the sandbox path — there
 * is no other start path. Template placeholders are NOT substituted: the
 * recorded argv is literal. Version gating is lenient by design (any
 * parsable first-line version is in range) — a custom CLI is
 * owner-registered, not DevWeft-tested; the disable gate, sandbox level
 * and lease fencing still apply in full.
 */
export function customCliDefinition(id: string, command: readonly string[]): AgentCliDefinition {
  const [executable, ...rest] = command;
  if (executable === undefined || executable === '') {
    throw new Error(`customCliDefinition: agent "${id}" has no executable`);
  }
  return {
    id,
    command: executable,
    executableTrust: true,
    buildArgs: ({ prompt }) => [...rest, prompt],
    versionArgs: ['--version'],
    versionOutput: (output) => {
      const m = /\d+\.\d+(?:\.\d+)?(?:[-+][0-9A-Za-z.-]+)?/.exec(output);
      return m === null ? null : m[0];
    },
    testedRange: '>=0.0.0',
  };
}

/**
 * R-U02b review item 4: re-run the registration trust checks at start.
 * The realpath's file must exist, be owned by the current user OR by
 * root (uid 0 — re-review item 5: system installs such as
 * `/usr/local/bin/claude` are root-owned 0755, and discovered built-ins
 * go through this same check) and not group/world-writable; its parent
 * directory must likewise be current-user- or root-owned and not
 * group/world-writable. Returns a refusal reason naming the failed
 * check, or `null` when the executable still passes. Exported for
 * tests; the seam (`options.executableCheck`) overrides it in tests.
 */
export function checkExecutableTrust(path: string): string | null {
  let real: string;
  try {
    real = realpathSync(path);
  } catch {
    return `executable "${path}" does not resolve`;
  }
  let st: Stats;
  let parent: Stats;
  try {
    st = lstatSync(real);
    parent = lstatSync(dirname(real));
  } catch {
    return `executable "${path}" cannot be inspected`;
  }
  if (!st.isFile()) return `executable "${path}" is not a regular file`;
  if ((st.mode & 0o022) !== 0) return `executable "${path}" is group- or world-writable`;
  const uid = typeof process.getuid === 'function' ? process.getuid() : null;
  // Re-review item 5: owner uid ∈ {process uid, 0} — a root-owned 0755
  // system binary (or one under a root-owned parent) is trusted; any
  // OTHER user's uid is not. The writable checks above/below still apply
  // in full regardless of owner.
  if (uid !== null && st.uid !== uid && st.uid !== 0) return `executable "${path}" is not owned by the current user or root`;
  if ((parent.mode & 0o022) !== 0) return `executable "${path}" sits in a group- or world-writable directory`;
  if (uid !== null && parent.uid !== uid && parent.uid !== 0) return `executable "${path}" sits in a directory owned by another user`;
  return null;
}

// ---------------------------------------------------------------------------
// MCP launch command (M8-04 correction)
// ---------------------------------------------------------------------------

/**
 * Hidden CLI subcommand that serves the MCP stdio frontend under a SEA
 * build (`devweft mcp-stdio`). Deliberately absent from help text.
 */
export const MCP_STDIO_SUBCOMMAND = 'mcp-stdio';

/** Default source-mode MCP entrypoint, resolved from this module's URL. */
const DEFAULT_MCP_ENTRYPOINT = fileURLToPath(new URL('../mcp/main.ts', import.meta.url));

export interface McpLaunchOptions {
  /** Override SEA detection (tests). Default: the real `node:sea` probe. */
  isSea?: boolean;
  /** Override the running executable. Default: `process.execPath`. */
  execPath?: string;
  /** Override the source-mode entrypoint path. */
  entrypointPath?: string;
}

/**
 * The single derivation site for the MCP launch argv written to
 * opencode.json. First element is always the running executable — a bare
 * script path is not executable and a real agent CLI would fail to spawn
 * it. Source mode: `[execPath, <abs mcp/main.ts>]`. SEA mode (where no
 * on-disk entrypoint exists): `[execPath, 'mcp-stdio']`, served by the
 * hidden subcommand in the CLI.
 */
export function mcpLaunchCommand(options: McpLaunchOptions = {}): readonly string[] {
  const execPath = options.execPath ?? process.execPath;
  const sea = options.isSea ?? isSea();
  if (sea) return [execPath, MCP_STDIO_SUBCOMMAND];
  return [execPath, options.entrypointPath ?? DEFAULT_MCP_ENTRYPOINT];
}

// ---------------------------------------------------------------------------
// L1 agent paths (M8-06, #80; ADR-022 L1 as approved)
// ---------------------------------------------------------------------------
//
// At L1 home is hidden (empty tmpfs on Linux, deny-default on macOS).
// A real agent installed under home therefore cannot even start, the
// MCP launch command (execPath + entrypoint) cannot be spawned, and
// the agent's sign-in folder is invisible. Definitions declare their
// home folders; the launch spec binds exactly those — plus the agent
// executable directory, the MCP runtime directory and the DevWeft
// program tree, read-only, under home only — and the sandbox applies
// them at L1 only (L2/L0 unchanged).
// ---------------------------------------------------------------------------

/** XDG environment variable that overrides each base when absolute. */
const XDG_ENV: Record<AgentHomeBase, string> = {
  config: 'XDG_CONFIG_HOME',
  data: 'XDG_DATA_HOME',
  state: 'XDG_STATE_HOME',
  cache: 'XDG_CACHE_HOME',
  home: 'HOME',
};

/** Default base under home when no absolute XDG variable is set. */
function defaultBaseDir(base: AgentHomeBase, home: string): string {
  switch (base) {
    case 'config': return join(home, '.config');
    case 'data': return join(home, '.local', 'share');
    case 'state': return join(home, '.local', 'state');
    case 'cache': return join(home, '.cache');
    case 'home': return home;
  }
}

/** Realpath when the path exists, else the lexical absolute resolution. */
function realOrResolve(p: string): string {
  const abs = isAbsolute(p) ? p : resolve(p);
  try {
    return realpathSync(abs);
  } catch {
    return abs;
  }
}

/** True when `p` is the home directory itself or one of its ancestors. */
function coversHome(p: string, home: string): boolean {
  const resolved = realOrResolve(p);
  const homeResolved = realOrResolve(home);
  if (resolved === homeResolved) return true;
  const prefix = resolved.endsWith(sep) ? resolved : `${resolved}${sep}`;
  return homeResolved.startsWith(prefix);
}

/**
 * R-L03: validate the owner's `sandboxToolchainPaths` (user-only config).
 * Each entry must be an absolute, existing folder that is not home or an
 * ancestor of home (a symlink to home is home). Returns realpaths; any bad
 * entry refuses the start, so a typo never silently drops a binding.
 */
export function checkToolchainPaths(paths: readonly string[], home: string): string[] {
  const out: string[] = [];
  for (const p of paths) {
    if (!isAbsolute(p)) throw new StartRefusedError(`sandboxToolchainPaths entry must be absolute: ${p}`);
    let st: Stats;
    try {
      st = lstatSync(realpathSync(p));
    } catch {
      throw new StartRefusedError(`sandboxToolchainPaths entry does not exist: ${p}`);
    }
    if (!st.isDirectory()) throw new StartRefusedError(`sandboxToolchainPaths entry is not a folder: ${p}`);
    if (coversHome(p, home)) throw new StartRefusedError(`sandboxToolchainPaths entry would expose all of home: ${p}`);
    const root = realpathSync(p);
    if (!out.includes(root)) out.push(root);
    // R-N13 F7: `bin/npm` is a symlink into the install prefix; binding only
    // `bin/` leaves npm unable to resolve `lib/node_modules/npm` inside L1.
    // Resolve the real npm prefix (below) and bind it read-only alongside
    // the declared folder. Unresolvable ⇒ nothing extra.
    const npmPrefix = resolveNpmPrefix(root);
    if (npmPrefix !== undefined && !out.includes(npmPrefix)) out.push(npmPrefix);
  }
  return out;
}

/**
 * R-N13 F7: resolve the npm install prefix behind a declared toolchain
 * folder. The folder may be the Node version root (`<ver>`), its `bin/`
 * folder (the R-K20 evidence shape), or a folder holding an `npm` entry.
 * Resolution order: (1) follow `<folder>/npm` while it is a symlink —
 * `bin/npm -> ../lib/node_modules/npm/bin/npm-cli.js` — to the cli file,
 * then take its `lib/node_modules/npm` ancestor; (2) `<folder>/lib/
 * node_modules/npm`; (3) `<folder>/../lib/node_modules/npm` (bin folder
 * → version root). Returns the realpath of the npm package directory, or
 * undefined when nothing exists. Best-effort only: a broken or missing
 * `npm` entry never refuses the launch — the worker then reports the
 * usual command-not-found honestly. Never returns home or above.
 */
export function resolveNpmPrefix(root: string): string | undefined {
  const candidates: string[] = [];
  const isInside = (cand: string): boolean => {
    try {
      return lstatSync(cand).isDirectory();
    } catch {
      return false;
    }
  };
  // (1) Walk the npm entry's symlink chain to its cli file, then climb to
  // the nearest `lib/node_modules/npm` ancestor of that file
  // (`bin/npm -> ../lib/node_modules/npm/bin/npm-cli.js`).
  let entry: string | undefined = join(root, 'npm');
  const seen = new Set<string>();
  for (let depth = 0; depth < 8 && entry !== undefined; depth++) {
    if (seen.has(entry)) break;
    seen.add(entry);
    let target: string;
    try {
      target = readlinkSync(entry);
    } catch {
      break;
    }
    const resolved: string = isAbsolute(target) ? target : join(dirname(entry), target);
    entry = resolved;
  }
  if (entry !== undefined && entry !== join(root, 'npm')) {
    for (let dir = dirname(entry); dir !== dirname(dir); dir = dirname(dir)) {
      candidates.push(dir);
      if (dir.endsWith(`${sep}lib${sep}node_modules${sep}npm`)) break;
    }
  }
  // (2) Version-root shape.
  candidates.push(join(root, 'lib', 'node_modules', 'npm'));
  // (3) `bin/` folder declared: prefix sits one level up.
  if (root.endsWith(`${sep}bin`)) candidates.push(join(root, '..', 'lib', 'node_modules', 'npm'));
  for (const cand of candidates) {
    try {
      if (!isInside(cand)) continue;
      const real = realpathSync(cand);
      // The package dir must be strictly a `.../lib/node_modules/npm` path;
      // an arbitrary directory merely named `npm` is never bound.
      if (real.endsWith(`${sep}lib${sep}node_modules${sep}npm`)) {
        return real;
      }
    } catch {
      // keep looking
    }
  }
  return undefined;
}

/** Common project tools whose home-installed copies the sandbox hides. */
const TOOLCHAIN_COMMANDS = ['node', 'npm', 'pnpm', 'yarn', 'bun', 'deno', 'python3', 'python', 'pip', 'uv', 'cargo', 'rustc', 'go', 'java', 'mvn', 'gradle', 'ruby', 'php', 'dotnet'];

/**
 * R-L03: suggest `sandboxToolchainPaths` for `devweft doctor`: for each
 * common tool found on PATH under home and not already covered, its tool
 * root (the parent of its `bin/`, e.g. an nvm version folder) when that
 * sits at least three levels below home, else only its own folder, so a
 * shallow folder like `~/.local` is never suggested. Suggestion only.
 */
export function suggestToolchainPaths(options: { home: string; pathEnv: string; configured: readonly string[] }): string[] {
  const home = options.home;
  const covered = options.configured.map((c) => realOrResolve(c));
  const inside = (p: string): boolean => covered.some((c) => p === c || p.startsWith(c.endsWith(sep) ? c : `${c}${sep}`));
  const out: string[] = [];
  const homeDepth = realOrResolve(home).split(sep).length;
  for (const cmd of TOOLCHAIN_COMMANDS) {
    for (const dir of options.pathEnv.split(delimiter)) {
      if (dir === '') continue;
      const candidate = join(dir, cmd);
      if (!existsSync(candidate)) continue;
      const real = realOrResolve(candidate);
      if (underHome(real, home) && !inside(real)) {
        const binDir = dirname(real);
        const root = dirname(binDir);
        const pick = root.split(sep).length - homeDepth >= 3 ? root : binDir;
        out.push(pick);
        covered.push(pick);
      }
      break; // only the first match on PATH is the one a shell would run
    }
  }
  return out;
}

/** True when `p` sits strictly under the home directory. */
function underHome(p: string, home: string): boolean {
  const resolved = realOrResolve(p);
  const homeResolved = realOrResolve(home);
  const prefix = homeResolved.endsWith(sep) ? homeResolved : `${homeResolved}${sep}`;
  return resolved.startsWith(prefix);
}

/**
 * Resolve a definition's declared home folders to absolute paths the
 * sandbox will expose at L1. Absolute XDG base variables from `env`
 * replace the home defaults; a relative XDG value is ignored (XDG
 * spec: relative values are invalid, so the default applies). Only
 * folders that exist are returned — resolution never creates anything
 * in the real home. De-duplicated, declaration order kept.
 */
export function resolveAgentHomeFolders(
  def: AgentCliDefinition,
  options: {
    home?: string;
    env?: Record<string, string | undefined>;
  } = {},
): { readOnlyPaths: string[]; writablePaths: string[] } {
  const home = options.home ?? homedir();
  const env = options.env ?? process.env;
  const readOnlyPaths: string[] = [];
  const writablePaths: string[] = [];
  for (const folder of def.homeFolders ?? []) {
    const xdg = env[XDG_ENV[folder.base]];
    const baseDir = xdg !== undefined && isAbsolute(xdg) ? xdg : defaultBaseDir(folder.base, home);
    const abs = join(baseDir, folder.rel);
    if (!existsSync(abs)) continue;
    const target = folder.access === 'read-only' ? readOnlyPaths : writablePaths;
    if (!target.includes(abs)) target.push(abs);
  }
  return { readOnlyPaths, writablePaths };
}

/**
 * TokenEconomizer sandbox binds (M10-01, ADR-042): the plugin's state
 * folder `~/.tokeneconomizer` read-only (it holds host-executed code), and — when the OpenCode
 * plugin file is a symlink — the resolved target's directory
 * read-only. Only existing paths are returned; resolution never
 * creates anything. Absent paths ⇒ empty binds, launches unchanged.
 *
 * Delivered through the spec's ordinary `writablePaths` /
 * `readOnlyPaths` (never the L1-only `agent*Paths` fields), so at L1
 * both folders are read-only; at sealed L2 the sandbox's own
 * rules make every listed path read-only and drop only home-covering
 * mounts — the scoped state folder survives as read-only.
 */
export function resolveTokenEconomizerBinds(options: {
  home?: string;
  env?: Record<string, string | undefined>;
} = {}): { readOnlyPaths: string[]; writablePaths: string[] } {
  const home = options.home ?? homedir();
  const env = options.env ?? process.env;
  const readOnlyPaths: string[] = [];
  const writablePaths: string[] = [];

  // Read-only on purpose: the folder holds `bin/te`, which DevWeft and the
  // user's own sessions execute outside the sandbox, so a writable bind would
  // let a sandboxed agent plant host code. TokenEconomizer is fail-open, so
  // sandboxed sessions still get learned facts but record nothing.
  const stateDir = join(home, '.tokeneconomizer');
  if (existsSync(stateDir)) readOnlyPaths.push(stateDir);

  const xdg = env[XDG_ENV.config];
  const configBase = xdg !== undefined && isAbsolute(xdg) ? xdg : defaultBaseDir('config', home);
  const linkPath = join(configBase, 'opencode', 'plugins', 'tokeneconomizer.ts');
  try {
    if (lstatSync(linkPath).isSymbolicLink()) {
      const targetDir = dirname(realpathSync(linkPath));
      if (existsSync(targetDir) && !readOnlyPaths.includes(targetDir)) readOnlyPaths.push(targetDir);
    }
  } catch {
    // Absent, unreadable, or a regular file: no plugin-folder bind.
  }
  return { readOnlyPaths, writablePaths };
}

/** True when `p` sits strictly inside `parent` (segment-aware). */
function strictlyInside(p: string, parent: string): boolean {
  const resolved = realOrResolve(p);
  const parentResolved = realOrResolve(parent);
  if (resolved === parentResolved) return false;
  const prefix = parentResolved.endsWith(sep) ? parentResolved : `${parentResolved}${sep}`;
  return resolved.startsWith(prefix);
}

/**
 * Absolute path for one protected declaration (XDG rules shared with
 * `resolveAgentHomeFolders`): absolute base variables replace the home
 * default, relative ones are ignored.
 */
function protectedDeclarationPath(folder: AgentProtectedFolder, home: string, env: Record<string, string | undefined>): string {
  const xdg = env[XDG_ENV[folder.base]];
  const baseDir = xdg !== undefined && isAbsolute(xdg) ? xdg : defaultBaseDir(folder.base, home);
  return join(baseDir, folder.rel);
}

/** True when stat `st` is usable as a protected directory (F2): a real
 * directory (never a symlink) owned by the current uid. */
function isOwnedRealDirectory(st: Stats): boolean {
  if (st.isSymbolicLink() || !st.isDirectory()) return false;
  const uid = typeof process.getuid === 'function' ? process.getuid() : undefined;
  return uid === undefined || st.uid === uid;
}

/**
 * Resolve a definition's protected executable subpaths (M10-06, #92;
 * ADR-042) to the absolute paths that already exist and are safe to
 * shield, for display (e.g. doctor). Same XDG rules as
 * `resolveAgentHomeFolders`; only paths that (a) exist, (b) are real
 * directories — never symlinks (F2: `existsSync`/`realpath` follow the
 * link, and the link itself sits in the writable parent where the
 * agent can unlink and replace it) — owned by the current uid, and
 * (c) sit strictly inside a writable declared home folder are
 * returned. Resolution never creates anything; creating absent dirs
 * before launch is `ensureAgentProtectedPaths`. De-duplicated,
 * declaration order kept.
 */
export function resolveAgentProtectedPaths(
  def: AgentCliDefinition,
  options: {
    home?: string;
    env?: Record<string, string | undefined>;
  } = {},
): string[] {
  if (!def.protectedHomeFolders || def.protectedHomeFolders.length === 0) return [];
  const home = options.home ?? homedir();
  const env = options.env ?? process.env;
  const { writablePaths } = resolveAgentHomeFolders(def, { home, env });
  const out: string[] = [];
  for (const folder of def.protectedHomeFolders) {
    const abs = protectedDeclarationPath(folder, home, env);
    let st: Stats;
    try {
      st = lstatSync(abs);
    } catch {
      continue; // absent: nothing to display/protect yet (F1 ensure creates it)
    }
    if (!isOwnedRealDirectory(st)) continue;
    if (!writablePaths.some((parent) => strictlyInside(abs, parent))) continue;
    if (!out.includes(abs)) out.push(abs);
  }
  return out;
}

/**
 * Ensure every declared protected executable subpath exists as a real
 * directory before launch (M10-06 correction F1, #92; ADR-042), and
 * return the absolute paths the sandbox must shield.
 *
 * F1: a protected path absent at launch used to be skipped silently, so
 * the sandboxed agent could create e.g. `~/.cache/opencode/bin/rg` and
 * the unsandboxed host would run it next session. Absent paths are now
 * created owner-only (`0700`) by the host before launch.
 * F2: an existing path is accepted only when `lstat` shows a real
 * directory (never a symlink) owned by the current uid; anything else
 * throws — the caller must refuse L1/L2 rather than launch with the
 * path unprotected or follow a swappable link.
 *
 * Only declarations strictly inside a writable declared home folder are
 * ensured (a declaration at the writable folder itself, or outside the
 * writable set, resolves to nothing, as before). De-duplicated,
 * declaration order kept.
 */
export function ensureAgentProtectedPaths(
  def: AgentCliDefinition,
  options: {
    home?: string;
    env?: Record<string, string | undefined>;
  } = {},
): string[] {
  if (!def.protectedHomeFolders || def.protectedHomeFolders.length === 0) return [];
  const home = options.home ?? homedir();
  const env = options.env ?? process.env;
  const { writablePaths } = resolveAgentHomeFolders(def, { home, env });
  const out: string[] = [];
  for (const folder of def.protectedHomeFolders) {
    const abs = protectedDeclarationPath(folder, home, env);
    // Validate the spelled path first (F2): strictlyInside resolves
    // through symlinks, so a link pointing outside the writable parent
    // must refuse here rather than silently skip the declaration.
    let st: Stats | undefined;
    try {
      st = lstatSync(abs);
    } catch {
      st = undefined; // absent (F1): created below
    }
    if (st !== undefined) {
      if (st.isSymbolicLink()) {
        throw new Error(`protected executable path ${abs} is a symlink; refusing to launch (fail closed)`);
      }
      if (!st.isDirectory() || !isOwnedRealDirectory(st)) {
        throw new Error(`protected executable path ${abs} is not a real directory owned by the current user; refusing to launch (fail closed)`);
      }
    }
    if (!writablePaths.some((parent) => strictlyInside(abs, parent))) continue;
    if (st === undefined) {
      // Absent (F1): create owner-only before launch. The chmod defeats
      // a restrictive umask weakening it; both stay best-effort on
      // platforms without POSIX modes, where the re-lstat below is the
      // fail-closed gate.
      mkdirSync(abs, { recursive: true, mode: 0o700 });
      try { chmodSync(abs, 0o700); } catch { /* non-POSIX: re-lstat decides */ }
      try {
        st = lstatSync(abs);
      } catch (err) {
        throw new Error(`protected executable path ${abs} could not be created before launch: ${err instanceof Error ? err.message : String(err)}`);
      }
      if (st.isSymbolicLink() || !st.isDirectory() || !isOwnedRealDirectory(st)) {
        throw new Error(`protected executable path ${abs} is not a real directory owned by the current user; refusing to launch (fail closed)`);
      }
    }
    if (!out.includes(abs)) out.push(abs);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Private per-attempt agent data dir (R-M02, #113; ADR-022, ADR-042)
// ---------------------------------------------------------------------------
//
// The host OpenCode data folder (~/.local/share/opencode) held the writable
// L1 bind and, inside it, the snapshot git directories the host's own
// unsandboxed OpenCode runs git against — a sandboxed agent could plant git
// config there (core.fsmonitor, core.hooksPath, …) the host would execute
// next session. At L1/L2 the agent instead gets a private per-attempt
// folder: the worker env sets XDG_DATA_HOME to <priv>/ (verified against
// the installed binary: data/db/log/repos/snapshot all resolve under it),
// <priv>/opencode rides ordinary writablePaths (read-only at sealed L2),
// and the host auth.json (when present) is seeded byte-wise into
// <priv>/opencode/auth.json (0600, contents never read — a copy) and bound
// read-only over it via readOnlyFileBinds, so auth stays readable but is
// never writable inside the sandbox. The host data folder is filtered out
// of agentWritablePaths. The dir is removed in the exit path; failed
// removal retains it owner-only. Any creation failure refuses the start
// fail-closed — never fall back to the host folder writable.
// ---------------------------------------------------------------------------

/** Result of `createPrivateAgentDataDir`: the layout `start()` needs. */
export interface PrivateAgentDataDir {
  /** Private attempt root; removed on exit (retained on removal failure). */
  dir: string;
  /** `XDG_DATA_HOME` value for the worker env (parent of `opencode/`). */
  xdgDataHome: string;
  /** Private `opencode/` folder (ordinary writablePaths entry). */
  opencodeDir: string;
  /** Host `auth.json` path when one existed (already seeded into the
   * private folder); undefined when absent. Never the file contents. */
  authSource?: string | undefined;
}

export interface CreatePrivateAgentDataDirOptions {
  /** Parent under which the per-attempt dir is created.
   * Default: `os.tmpdir()`. Tests inject a scratch parent. */
  parent?: string;
  /** Host data folder whose `auth.json` is seeded when present. */
  hostDataFolder?: string;
  /** Removal function (seam for the retained-on-failure path; tests). */
  removeFn?: (dir: string) => void;
  /** Random-name factory seam (tests); default: `mkdtempSync`. */
  mkdtempFn?: (prefix: string) => string;
}

/** True when the definition declares a writable `data` home folder — the
 * trigger for the private-dir substitution (OpenCode declares one; the
 * agent-manager definition declares read-only config only). */
export function definitionDeclaresWritableDataFolder(def: AgentCliDefinition): boolean {
  return (def.homeFolders ?? []).some((f) => f.base === 'data' && f.access === 'writable');
}

/** Absolute host data folder for a definition, or undefined when it
 * declares no writable `data` folder. `env` follows the XDG rules
 * (`resolveAgentHomeFolders`): absolute base variables replace the home
 * default, relative ones are ignored. */
export function hostDataFolderFor(
  def: AgentCliDefinition,
  options: { home?: string; env?: Record<string, string | undefined> } = {},
): string | undefined {
  const folder = (def.homeFolders ?? []).find((f) => f.base === 'data' && f.access === 'writable');
  if (!folder) return undefined;
  const home = options.home ?? homedir();
  const env = options.env ?? process.env;
  const xdg = env[XDG_ENV[folder.base]];
  const baseDir = xdg !== undefined && isAbsolute(xdg) ? xdg : defaultBaseDir(folder.base, home);
  return join(baseDir, folder.rel);
}

/** Identity equality for mount paths (realpath when they exist, lexical
 * otherwise) — the filter that keeps the host data folder out of
 * `agentWritablePaths`. */
function samePath(a: string, b: string): boolean {
  return realOrResolve(a) === realOrResolve(b);
}

/** Create the private per-attempt agent data dir (R-M02, #113; ADR-022,
 * ADR-042), fail-closed. `mkdtempSync` with a `0o700` suffix gives a
 * random owner-only-friendly name; the result is re-validated with lstat
 * (real directory, never a symlink, current uid) after creation and after
 * `chmodSync(0o700)` (defeats a restrictive umask weakening the mode).
 * The `opencode/` child is created for the seeded auth file and as the
 * `XDG_DATA_HOME` target child. Any failure throws; the caller must refuse
 * rather than fall back to the host data folder writable. */
export function createPrivateAgentDataDir(options: CreatePrivateAgentDataDirOptions = {}): PrivateAgentDataDir {
  const parent = options.parent ?? tmpdir();
  const make = options.mkdtempFn ?? ((prefix: string) => mkdtempSync(prefix));
  let dir: string;
  try {
    dir = make(join(parent, 'dw-agent-data-'));
  } catch (err) {
    throw new Error(`private agent data dir could not be created: ${err instanceof Error ? err.message : String(err)}`);
  }
  const refuse = (reason: string): never => {
    throw new Error(`private agent data dir ${dir} ${reason}; refusing to launch (fail closed)`);
  };
  let st: Stats;
  try {
    st = lstatSync(dir);
  } catch {
    return refuse('disappeared after creation');
  }
  if (st.isSymbolicLink() || !st.isDirectory() || !isOwnedRealDirectory(st)) {
    return refuse('is not a real directory owned by the current user after creation');
  }
  try { chmodSync(dir, 0o700); } catch { /* non-POSIX: re-lstat below decides */ }
  try {
    st = lstatSync(dir);
  } catch {
    return refuse('could not be stat-validated after creation');
  }
  if (st.isSymbolicLink() || !st.isDirectory() || !isOwnedRealDirectory(st)) {
    return refuse('is not a real directory owned by the current user after creation');
  }
  const opencodeDir = join(dir, 'opencode');
  try {
    mkdirSync(opencodeDir, { mode: 0o700 });
    chmodSync(opencodeDir, 0o700);
  } catch (err) {
    throw new Error(`private agent data dir ${opencodeDir} could not be created: ${err instanceof Error ? err.message : String(err)}`);
  }
  // Seed the host auth.json byte-wise (contents opaque: never read as
  // text, never logged, never registered). The read-only file bind
  // shadows this copy inside the sandbox, so the agent cannot write it.
  let authSource: string | undefined;
  const hostDataFolder = options.hostDataFolder;
  if (hostDataFolder !== undefined) {
    try {
      const src = join(hostDataFolder, 'auth.json');
      if (lstatSync(src).isFile()) {
        copyFileSync(src, join(opencodeDir, 'auth.json'));
        try { chmodSync(join(opencodeDir, 'auth.json'), 0o600); } catch { /* non-POSIX */ }
        authSource = src;
      }
    } catch {
      // Absent, unreadable, or a symlink: no seed, no bind. Host file
      // state stays exactly as found; the agent starts unauthenticated
      // (same as when no auth file exists). Never a fallback to a
      // writable host folder.
      authSource = undefined;
    }
  }
  return { dir, xdgDataHome: dir, opencodeDir, authSource };
}

/** Remove a private agent data dir (R-M02 lifecycle): best-effort, never
 * throws. Returns true when removed. On failure the caller retains the
 * dir owner-only (0700) under temp — never opened for the host. */
export function removePrivateAgentDataDir(dir: string, removeFn?: (dir: string) => void): boolean {
  try {
    (removeFn ?? ((d: string) => rmSync(d, { recursive: true, force: true })))(dir);
    return true;
  } catch {
    return false;
  }
}

export interface AgentLaunchPaths {
  /** Absolute path to launch: the resolved agent executable. */
  command: string;
  /** Directory holding the agent executable (when resolved). */
  executableDir?: string;
  /** MCP launch runtime directory (realpath of the executable's dir). */
  runtimeDir?: string;
  /** DevWeft program tree root (source) or executable file (SEA). */
  programPath?: string;
  /** Read-only paths to bind under home at L1 (de-duplicated). */
  readOnlyPaths: string[];
  /**
   * R-N13 F1: exact launch files the `/tmp` tmpfs mask would hide (e.g.
   * an SEA installed under `/tmp/…/bin`). Bound same-path read-only via
   * the ordinary readOnlyPaths list (the sandbox applies them after the
   * tmpfs mask, like the command file). Single files only — never their
   * parent directory, never home. Deliberately NOT readOnlyFileBinds:
   * cross-path binds refuse identical source/target by design.
   */
  readOnlyLaunchFiles: string[];
}

export interface ResolveAgentLaunchPathsOptions {
  home?: string;
  /** PATH string used to resolve `def.command` when it is not absolute. */
  pathEnv?: string;
  /** MCP launch argv (`mcpLaunchCommand`); runtime + program derive from it. */
  mcpServerPath?: readonly string[];
  /** Override SEA detection (tests). Default: the real `node:sea` probe. */
  isSea?: boolean;
  /** Override the running executable for the runtime directory (tests). */
  execPath?: string;
}

/**
 * Resolve what L1 must bind read-only so a real agent under home can
 * start and spawn its MCP server (M8-06): the realpath of the resolved
 * agent executable's directory, the MCP launch runtime's directory,
 * and the DevWeft program (source tree root; SEA executable file).
 * Only paths strictly under home that the home mask would hide are
 * bound — system paths are already visible through the read-only
 * root. An agent executable directly in home opts in as a single file
 * bind, never its home directory.
 */
export function resolveAgentLaunchPaths(
  def: AgentCliDefinition,
  options: ResolveAgentLaunchPathsOptions = {},
): AgentLaunchPaths {
  const home = options.home ?? homedir();
  const pathEnv = options.pathEnv ?? process.env.PATH ?? '';
  const readOnlyPaths: string[] = [];
  const push = (p: string | undefined): void => {
    if (p === undefined || p === '') return;
    if (!readOnlyPaths.includes(p)) readOnlyPaths.push(p);
  };

  // Agent executable: resolve on PATH (argv array, no shell).
  let command = def.command;
  let executableDir: string | undefined;
  if (!isAbsolute(def.command)) {
    for (const dir of pathEnv.split(delimiter)) {
      if (dir === '') continue;
      const candidate = join(dir, def.command);
      if (existsSync(candidate)) {
        command = realOrResolve(candidate);
        break;
      }
    }
  } else {
    command = realOrResolve(def.command);
  }
  executableDir = dirname(command);
  if (existsSync(command) && underHome(executableDir, home)) push(executableDir);
  else if (existsSync(command) && coversHome(executableDir, home)) push(command);

  // MCP launch runtime + DevWeft program.
  const mcp = options.mcpServerPath;
  const execPath = options.execPath ?? process.execPath;
  const runtimeDir = dirname(realOrResolve(execPath));
  if (existsSync(execPath) && underHome(runtimeDir, home)) push(runtimeDir);
  else if (existsSync(execPath) && coversHome(runtimeDir, home)) push(execPath);

  // R-N13 F1: the MCP binary from the generated agent config (the exact
  // argv[0]) must survive the `--tmpfs /tmp` mask. Under home it is already
  // covered by the directory binds above (home-mask scoped); anywhere else
  // under /tmp it needs an exact same-path single-file read-only bind —
  // never its parent directory, never home. A binary that does not exist
  // on the host cannot be bound and is simply not added (the agent then
  // fails to spawn its MCP server honestly, as before F1).
  const readOnlyLaunchFiles: string[] = [];
  if (mcp && mcp.length > 0 && mcp[0]) {
    const mcpBin = realOrResolve(mcp[0]);
    const underTmp = mcpBin === '/tmp' || mcpBin.startsWith('/tmp/');
    const underHomeDir = underHome(mcpBin, home);
    if (underTmp && !underHomeDir && existsSync(mcpBin)) {
      readOnlyLaunchFiles.push(mcpBin);
    }
  }

  let programPath: string | undefined;
  const sea = options.isSea ?? isSea();
  if (sea) {
    programPath = realOrResolve(execPath);
    if (existsSync(programPath) && underHome(programPath, home)) push(programPath);
    else if (existsSync(programPath) && coversHome(dirname(programPath), home)) push(programPath);
  } else {
    const entrypoint = mcp && mcp.length > 1 ? (mcp[1] as string) : DEFAULT_MCP_ENTRYPOINT;
    // Source-mode program tree root: <root>/packages/devweft/src/mcp/main.ts
    // → <root>/packages/devweft/src. Walk up while the parent still
    // looks like a package tree is over-engineering; the entrypoint is
    // always .../src/mcp/main.ts, so the root is dirname(dirname(entry)).
    programPath = realOrResolve(join(dirname(entrypoint), '..'));
    if (existsSync(programPath) && underHome(programPath, home)) push(programPath);
    // A source install under /tmp: the mask would hide the MCP entrypoint, so bind exactly DevWeft's own
    // src tree read-only after it (its imports are node: built-ins and relative files only), never its parents.
    else if (existsSync(programPath) && (programPath === '/tmp' ? false : programPath.startsWith('/tmp/'))) readOnlyLaunchFiles.push(programPath);
  }

  return { command, executableDir, runtimeDir, programPath, readOnlyPaths, readOnlyLaunchFiles };
}

// ---------------------------------------------------------------------------
// Task prompt (R-C02)
// ---------------------------------------------------------------------------

/** Task contract fields the worker prompt carries (a subset of the store's TaskRow). */
export interface TaskPromptInput {
  id: string;
  title?: string | null;
  objective?: string | null;
  sourceRequirement?: string | null;
  scopeIn?: string | null;
  scopeOut?: string | null;
  acceptanceCriteria?: string | null;
  expectedTests?: string | null;
  branch?: string | null;
}

// shortcut: the prompt rides one argv element (Linux caps one at 128 KiB); longer contracts are cut, upgrade to a prompt file if tasks grow that large.
const MAX_PROMPT_CHARS = 64 * 1024;
const OWNER_NOTES_MAX_CHARS = 8000;

/**
 * R-C02: the worker's prompt is its task contract. Before this the prompt
 * was only "Work on task <id>", and no MCP tool returned the objective, so
 * real agents guessed the task from branch names and earlier commits.
 */
export function buildTaskPrompt(
  task: TaskPromptInput,
  ownerNotes: ReadonlyArray<string | { text: string; earlier?: boolean }> = [],
  quality?: QualityStackInput | null,
): string {
  const sections: Array<[string, string | null | undefined]> = [
    ['Title', task.title],
    ['Objective', task.objective],
    ['Acceptance criteria', task.acceptanceCriteria],
    ['In scope', task.scopeIn],
    ['Out of scope', task.scopeOut],
    ['Expected tests', task.expectedTests],
    ['Source requirement', task.sourceRequirement],
  ];
  const lines = [`You are a DevWeft worker on task ${task.id}${task.branch ? `, in this git checkout on branch ${task.branch}` : ''}. Do exactly this task.`];
  for (const [label, value] of sections) {
    if (value !== undefined && value !== null && value.trim() !== '') lines.push('', `${label}:`, value.trim());
  }
  // A follow-up carries every earlier review line; a worker once checked only the oldest (already done) and finished with no change.
  const requests = (task.acceptanceCriteria ?? '').split('\n').filter((l) => l.trim().startsWith('Reviewer requested:'));
  if (requests.length > 0) {
    lines.push('', 'Latest reviewer request (the previous attempt was sent back for this; it is NOT done yet — make this change and commit it; earlier requests are already handled):', requests[requests.length - 1]!.trim().replace(/^Reviewer requested:\s*/, ''));
  }
  if (ownerNotes.length > 0) {
    lines.push('', 'Owner notes (instructions from the project owner for this task; follow them unless they conflict with the contract above or safety rules):');
    // Cap: keep the newest notes within the budget (R-H14).
    let kept = ownerNotes.map((n) => (typeof n === 'string' ? { text: n, earlier: false } : { text: n.text, earlier: n.earlier === true }));
    let total = 0;
    let from = kept.length;
    while (from > 0 && total + kept[from - 1]!.text.length <= OWNER_NOTES_MAX_CHARS) total += kept[--from]!.text.length;
    if (from > 0) lines.push('(older notes omitted)');
    kept = kept.slice(from);
    kept.forEach((n, i) => lines.push(`${i + 1}. ${n.earlier ? '(earlier) ' : ''}${n.text}`));
  }
  if (quality) {
    const stack = buildQualityStack(quality);
    if (stack !== '') lines.push('', stack);
  }
  lines.push(
    '',
    'The owner may add notes while you work: call task.notes after each major step and before task_complete.',
    'When the work meets the acceptance criteria and is committed on this branch, call the DevWeft MCP tool task_complete. Do not change files outside the task, and do not push.',
    // A worker once downloaded pip and npm to fetch a look-alike 'openspec' package: tools come from the owner, never the network.
    'Do not install or download software (pip, npm, npx, curl installers, get-pip and the like). If a tool the task needs is missing, stop and say which one in your final message instead.',
    // OpenCode 2.6 code mode exposes MCP tools only inside its JavaScript `execute` tool; free models otherwise look for a shell command.
    'These are MCP tools from the "devweft" server, not shell commands. If your tools include `execute` (code mode), call them in JavaScript there: `await tools.devweft.task_complete({})`, `await tools.devweft["task.notes"]({})`.',
  );
  const prompt = lines.join('\n');
  return prompt.length > MAX_PROMPT_CHARS ? `${prompt.slice(0, MAX_PROMPT_CHARS)}\n[task contract truncated]` : prompt;
}

// ---------------------------------------------------------------------------
// Environment
// ---------------------------------------------------------------------------

/** Fixed allowlist copied from the parent environment when present. */
export const ENV_ALLOWLIST = [
  'PATH', 'PATHEXT', 'LANG', 'LC_ALL', 'TERM', 'TZ',
  // Windows: without SystemRoot the OS cannot load crypto/TLS DLLs, so DNS
  // and HTTPS break in spawned workers (the value is just "C:\WINDOWS").
  'SystemRoot', 'SystemDrive',
] as const;

export interface BuildWorkerEnvInput {
  parentEnv: Record<string, string | undefined>;
  /** Selected candidate's account id; only its entry is merged. */
  accountId?: string | undefined;
  /** Ordinary account variables keyed by account id (e.g. a fake CLI's steering vars). */
  accountEnv?: Record<string, Record<string, string>> | undefined;
  /**
   * Secret account variables keyed by account id (e.g. API keys from the
   * keychain). Merged into the worker env like ordinary vars, but only these
   * values are ever registered with the shared redactor.
   */
  secretEnv?: Record<string, Record<string, string>> | undefined;
  mcp?: {
    taskId: string; owner: string; token: number; checkoutPath: string;
    /** MCP launch argv (`mcpLaunchCommand`); exposed space-joined as DEVWEFT_MCP_SERVER. */
    serverPath: readonly string[];
    /** Per-attempt controller socket (M1-12); replaces any database path. */
    socketPath?: string | undefined;
    /** 32-byte per-attempt capability; environment of the MCP child only. */
    capability?: string | undefined;
  } | undefined;
}

/**
 * Build the worker environment from scratch: allowlist from the parent plus the
 * selected account's variables plus the attempt's MCP identity. Nothing is
 * inherited beyond the allowlist; another account's variables are never present.
 */
/**
 * OpenCode 2.7 config (opencode-2-7-support): the same per-run config in the
 * 2.7 layout — `mcp.servers` and `providers` (`package`, `settings`). Values
 * that may be secret never go into the file: the MCP environment becomes
 * `{env:NAME}` references (those names are already in the worker env), and
 * each provider `apiKey` becomes `{env:DEVWEFT_OC_KEY_<n>}` with the value
 * returned in `env` for the caller to add to the worker environment.
 */
export function opencode27Config(cfg: Record<string, unknown>): { config: Record<string, unknown>; env: Record<string, string> } {
  const env: Record<string, string> = {};
  const out: Record<string, unknown> = {};
  const mcp = cfg.mcp as Record<string, { command: string[]; environment?: Record<string, string> }> | undefined;
  if (mcp !== undefined) {
    const servers: Record<string, unknown> = {};
    for (const [name, server] of Object.entries(mcp)) {
      const environment = Object.fromEntries(Object.keys(server.environment ?? {}).map((k) => [k, `{env:${k}}`]));
      servers[name] = { type: 'local', command: [...server.command], environment };
    }
    out.mcp = { servers };
  }
  const provider = cfg.provider as Record<string, Record<string, unknown>> | undefined;
  if (provider !== undefined) {
    const providers: Record<string, unknown> = {};
    let n = 0;
    for (const [id, block] of Object.entries(provider)) {
      const options = { ...(block.options as Record<string, unknown> | undefined) };
      if (typeof options.apiKey === 'string' && options.apiKey !== '') {
        const name = `DEVWEFT_OC_KEY_${n++}`;
        env[name] = options.apiKey;
        options.apiKey = `{env:${name}}`;
      }
      const { npm: _npm, options: _options, ...rest } = block;
      providers[id] = { ...rest, package: '@opencode/ai/providers/openai-compatible', settings: options };
    }
    out.providers = providers;
  }
  return { config: out, env };
}

export function buildWorkerEnv(input: BuildWorkerEnvInput): Record<string, string> {
  const env: Record<string, string> = {};
  for (const key of ENV_ALLOWLIST) {
    const v = input.parentEnv[key];
    if (v !== undefined) env[key] = v;
  }
  // R-L04: the sandbox hides ~/.gitconfig, so give task attempts a fixed,
  // clearly-agent identity (account settings below may override it).
  if (input.mcp) {
    env.GIT_AUTHOR_NAME = env.GIT_COMMITTER_NAME = 'DevWeft Worker';
    env.GIT_AUTHOR_EMAIL = env.GIT_COMMITTER_EMAIL = 'worker@devweft.invalid';
  }
  if (input.accountId !== undefined) {
    const acct = input.accountEnv?.[input.accountId];
    if (acct) {
      for (const [k, v] of Object.entries(acct)) env[k] = v;
    }
    const secret = input.secretEnv?.[input.accountId];
    if (secret) {
      for (const [k, v] of Object.entries(secret)) env[k] = v;
    }
  }
  if (input.mcp) {
    env.DEVWEFT_TASK_ID = input.mcp.taskId;
    env.DEVWEFT_OWNER = input.mcp.owner;
    env.DEVWEFT_FENCING_TOKEN = String(input.mcp.token);
    env.DEVWEFT_CHECKOUT_PATH = input.mcp.checkoutPath;
    env.DEVWEFT_MCP_SERVER = input.mcp.serverPath.join(' ');
    // M1-12 single-writer: the MCP child forwards over the per-attempt
    // socket with its capability. It never receives a database path.
    if (input.mcp.socketPath) env.DEVWEFT_ATTEMPT_SOCKET = input.mcp.socketPath;
    if (input.mcp.capability) env.DEVWEFT_ATTEMPT_CAPABILITY = input.mcp.capability;
  }
  return env;
}

// ---------------------------------------------------------------------------
// Process adapter
// ---------------------------------------------------------------------------

export interface ProcessBackendOptions {
  sandbox: SandboxBackend;
  controller: Controller;
  logger: Logger;
  /** Agent-CLI definitions available to this backend. Default: [opencode]. */
  definitions?: AgentCliDefinition[];
  /** Definition used when start does not name one. Default: first definition. */
  defaultDefinitionId?: string;
  /**
   * R-U02b disabled-agent gate (design §2): consulted on every start with
   * the resolved definition id and the leased candidate. Returning
   * `true` refuses the start with `StartRefusedError('agent-disabled…')`
   * BEFORE any state change — no process starts, the lease is untouched,
   * and the caller records `attempt-refused {reason:'agent-disabled'}`.
   * Absent ⇒ no gate (pre-registry behaviour). The gate never kills a
   * running process: it runs only at start.
   */
  isAgentDisabled?: (definitionId: string, candidate: Candidate) => boolean;
  /**
   * free-model-router 8.4: OpenCode `provider` entries for a `devweft/*`
   * candidate (the DevWeft free router), merged into OPENCODE_CONFIG_CONTENT
   * for that run only. Null while the router is off.
   */
  opencodeProviders?: (ctx: { taskId: string }) => Record<string, unknown> | null;
  /**
   * R-U02b live registry definitions: consulted on every `start` (and
   * `versionCheck`) so a custom-cli/discovered agent registered or
   * edited while serve runs is launchable without a restart. When
   * present it REPLACES the static `definitions` list for resolution;
   * the default-definition rule stays (`defaultDefinitionId`, else the
   * first). A start naming a definition the provider no longer returns
   * refuses `unknown agent-CLI definition` — never a stale launch.
   */
  definitionsProvider?: () => readonly AgentCliDefinition[];
  /**
   * R-U02b review item 5: the configured sandbox floor. A definition may
   * declare its own `sandboxLevel`; dispatch uses the STRONGER of the
   * two per start, never weaker than this floor. No config key exists for
   * a floor today (only `sandboxToolchainPaths`), so serve passes the
   * existing sandbox default (the serve-selected dispatch level) as the
   * floor — see `serve.ts`'s providerAgents wiring note.
   */
  sandboxFloor?: SandboxLevel;
  /**
   * R-U02b review item 4: executable trust re-check seam, consulted at
   * every `start` for definitions marked `executableTrust`. Returns a
   * refusal reason or `null`. Default: `checkExecutableTrust` (real fs).
   * A refusal throws `StartRefusedError('agent-executable-untrusted…')`
   * before any state change; when `onExecutableUntrusted` is wired the
   * backend first reports it there (the dispatcher appends the audited
   * `attempt-refused` event — the backend itself holds no store).
   */
  executableCheck?: (path: string) => string | null;
  /** Audit sink for an executable-trust refusal (review item 4). */
  onExecutableUntrusted?: (input: { taskId: string; agentId: string; reason: string }) => void;
  /** Ordinary account variables keyed by account id; never registered with the redactor. */
  accountEnv?: Record<string, Record<string, string>>;
  /**
   * Secret account variables keyed by account id (API keys etc.). Merged into
   * the worker env; only these values are registered with the shared redactor.
   */
  secretEnv?: Record<string, Record<string, string>>;
  /** Overlay provider configs keyed by synthetic account id; merged into OPENCODE_CONFIG_CONTENT. */
  overlayProviderBlock?: Record<string, Record<string, unknown>>;
  /** Parent environment the allowlist is copied from. Default: process.env. */
  parentEnv?: Record<string, string | undefined>;
  /**
   * Home directory the L1 agent paths resolve against. Default:
   * `os.homedir()`. Tests pass a scratch HOME (never the real home).
   */
  homeDir?: string;
  /**
   * R-M02 (#113): parent under which per-attempt private agent data
   * dirs are created (`createPrivateAgentDataDir`). Default:
   * `os.tmpdir()`. Tests inject a scratch parent (never the real home).
   */
  agentDataParent?: string;
  /**
   * R-L03: owner-chosen toolchain folders (config `sandboxToolchainPaths`,
   * user-only) bound read-only at L1/L2 so project tools installed under
   * home (nvm's node, pyenv, rustup...) run inside the sandbox.
   */
  toolchainPaths?: readonly string[];
  /**
   * Test seam: override the CLI version the probe reports (the fake CLI
   * asserts this number itself). Production probes run the real CLI.
   */
  fakeVersion?: string;
  /** Register the doctor version check on/off. Default true. */
  registerDoctorCheck?: boolean;
}

interface LiveHandle {
  exec: ExecutionHandle;
  sandbox: SandboxHandle;
  stopReason: StopReason | null;
}

/** The doctor registry is process-global: register the version check once. */
let doctorRegistered = false;

function splitLines(stream: NodeJS.ReadableStream | null, onLine: (line: string) => void): void {
  if (!stream) return;
  let buffer = '';
  stream.on('data', (chunk: Buffer) => {
    buffer += chunk.toString('utf8');
    let idx;
    while ((idx = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, idx).replace(/\r$/, '');
      buffer = buffer.slice(idx + 1);
      onLine(line);
    }
  });
  stream.once('end', () => {
    if (buffer.length > 0) onLine(buffer.replace(/\r$/, ''));
    buffer = '';
  });
}

export function createProcessExecutionBackend(options: ProcessBackendOptions): ExecutionBackend {
  const sandbox = options.sandbox;
  const controller = options.controller;
  const logger = options.logger;
  const staticDefs = options.definitions ?? [opencodeDefinition()];
  // R-U02b: live registry definitions win per start when a provider is
  // wired; the static list remains the fallback/default source.
  const currentDefs = (): readonly AgentCliDefinition[] =>
    (options.definitionsProvider !== undefined ? options.definitionsProvider() : staticDefs);
  const defaultDef = currentDefs().find((d) => d.id === options.defaultDefinitionId) ?? currentDefs()[0];
  if (!defaultDef) throw new Error('at least one agent-CLI definition is required');
  const resolvedDefaultDef: AgentCliDefinition = defaultDef;
  const parentEnv = options.parentEnv ?? process.env;
  const live = new Map<ExecutionHandle, LiveHandle>();

  function definitionFor(id?: string): AgentCliDefinition {
    const defs = currentDefs();
    if (id === undefined) {
      return defs.find((d) => d.id === options.defaultDefinitionId) ?? defs[0] ?? resolvedDefaultDef;
    }
    const found = defs.find((d) => d.id === id);
    if (!found) throw new StartRefusedError(`unknown agent-CLI definition: ${id}`);
    // A `~/…` command (pre-fix discovery rows) never reaches spawn unexpanded.
    const command = expandHome(found.command, options.homeDir ?? homedir());
    return command === found.command ? found : { ...found, command };
  }

  async function probeVersion(def: AgentCliDefinition): Promise<string | null> {
    if (options.fakeVersion !== undefined) return options.fakeVersion;
    const handle = await sandbox.run(
      { command: def.command, args: def.versionArgs, env: { PATH: parentEnv.PATH ?? '', ...(process.platform === 'win32' ? { PATHEXT: parentEnv.PATHEXT ?? process.env.PATHEXT ?? '.COM;.EXE;.BAT;.CMD;.VBS;.VBE;.JS;.JSE;.WSF;.WSH;.MSC' } : {}) }, cwd: undefined },
      'L0',
    );
    let out = '';
    handle.stdout?.on('data', (c: Buffer) => { out += c.toString('utf8'); });
    const exit = await handle.exit;
    if (exit.reason === 'sandbox-unavailable') return null;
    return def.versionOutput(out);
  }

  async function versionCheck(definitionId?: string): Promise<VersionCheckResult> {
    const def = definitionFor(definitionId);
    const found = await probeVersion(def);
    const inRange = versionInRange(found, def.testedRange);
    return {
      definitionId: def.id,
      foundVersion: found,
      inRange,
      available: inRange,
      detail: inRange
        ? `${def.command} ${found} in tested range ${def.testedRange}`
        : `${def.command} ${found ?? '(not found or unparsable)'} outside tested range ${def.testedRange}`,
    };
  }

  if (options.registerDoctorCheck !== false && !doctorRegistered) {
    doctorRegistered = true;
    Platform.registerDoctorCheck({
      id: 'execution-version',
      run: () => {
        // Synchronous registry: report the default definition's policy; the
        // live probe result is available through versionCheck().
        return {
          status: 'ok',
          detail: `${defaultDef.command} tested range ${defaultDef.testedRange} (probe via ExecutionBackend.versionCheck)`,
        };
      },
    });
  }

  /**
   * R-U02b re-review item 4: re-run the executable trust checks for a
   * definition marked `executableTrust`. Called twice per start — after
   * the version probe (fail fast, before the lease fence) and again
   * immediately before the spawn (minimal check→exec window). A refusal
   * reports through the audit sink exactly once per call and throws
   * `StartRefusedError('agent-executable-untrusted: …')`.
   */
  function refuseUntrustedExecutable(def: AgentCliDefinition, taskId: string): void {
    if (def.executableTrust !== true) return;
    const check = options.executableCheck ?? checkExecutableTrust;
    const reason = check(def.command);
    if (reason === null) return;
    try {
      options.onExecutableUntrusted?.({ taskId, agentId: def.id, reason });
    } catch { /* the StartRefusedError below still carries the refusal */ }
    throw new StartRefusedError(`agent-executable-untrusted: ${reason}`);
  }

  async function start(startInput: StartInput): Promise<ExecutionHandle> {
    const def = definitionFor(startInput.definitionId);

    // R-U02b review item 5: the effective sandbox level is the STRONGER of
    // the agent's declared level, the dispatcher's configured floor, and
    // the level the caller asked for — never weaker than any of them.
    // Shadow `input` so every downstream use sees the effective level.
    const LEVEL_RANK: Record<SandboxLevel, number> = { L0: 0, L1: 1, L2: 2 };
    const stronger = (a: SandboxLevel, b: SandboxLevel | undefined): SandboxLevel =>
      b === undefined ? a : LEVEL_RANK[b] > LEVEL_RANK[a] ? b : a;
    const input: StartInput = {
      ...startInput,
      level: stronger(stronger(startInput.level, def.sandboxLevel), options.sandboxFloor),
    };

    // (0a) R-U02b disabled-agent gate: a disabled agent record is never
    // started (design §2). Runs before eligibility/version/lease gates so
    // the refusal is the FIRST word — no process, no state change.
    if (options.isAgentDisabled?.(def.id, input.candidate) === true) {
      throw new StartRefusedError(`agent-disabled: agent ${def.id} is disabled`);
    }

    // (0b) R-U02b re-review item 4: the executable trust re-check runs JUST
    // BEFORE the spawn (step 6), after the version probe has already run
    // the binary once — so the window between the final lstat/mode/uid/
    // parent comparison and the exec is minimal (a swap during the long
    // pre-spawn gates cannot ride through). The refusal path is factored
    // into `refuseUntrustedExecutable` below; on refusal the wired audit
    // sink records the event and the StartRefusedError carries the reason.

    // (1) Eligibility gate: the backend refuses an ineligible candidate
    // regardless of how the caller obtained the lease.
    const ctx = {
      role: 'worker' as const,
      minContext: 0,
      now: Date.now(),
      policy: { spend: 'budget' as const, approvedUnknown: new Set([`${input.candidate.provider}/${input.candidate.model}`]) },
      project: { trainingConsent: true },
    };
    const verdict = eligible(input.candidate, ctx);
    if (!verdict.eligible) {
      throw new StartRefusedError(
        `candidate ${input.candidate.provider}/${input.candidate.model} is ineligible: ${verdict.reasons.join(', ')}`,
      );
    }

    // (1b) free-model-router 8.4: a `devweft/*` OpenCode worker needs the
    // running router; refuse before any state change when it is off.
    const routerProviders = def.id === 'opencode' && isRouterCandidate(input.candidate.provider)
      ? (options.opencodeProviders?.({ taskId: input.taskId }) ?? null)
      : undefined;
    if (routerProviders === null) {
      throw new StartRefusedError('router-off: the DevWeft free router is not running, so a devweft/* worker cannot start');
    }

    // (2) Version gate: an out-of-range CLI refuses before any state change.
    const check = await versionCheck(def.id);
    if (!check.inRange) {
      throw new StartRefusedError(
        `agent CLI ${def.command} version ${check.foundVersion ?? '(unknown)'} is outside tested range ${def.testedRange}`,
        check.foundVersion ?? undefined,
      );
    }

    // (2b) R-U02b re-review item 4: executable trust re-check, run now —
    // after the version probe, immediately before the remaining prep and
    // the spawn — so a binary swapped/chmodded since registration (or
    // during the gates above) is refused with the window to the exec as
    // small as this code allows. Refuses BEFORE the lease fence: no
    // state change, lease untouched; the audit sink fires exactly once.
    refuseUntrustedExecutable(def, input.taskId);

    // (3) Fenced lease gate: markRunning proves the lease is current before
    // the worker starts. StaleTokenError propagates; no process is started.
    controller.markRunning(input.taskId, input.lease.owner, input.lease.token);

    const attempt = Math.max(1, controller.getTask(input.taskId)?.attempt ?? 1);
    const model = input.model !== undefined && input.model !== ''
      ? input.model
      : def.candidateModel === false ? '' : `${input.candidate.provider}/${input.candidate.model}`;

    // (4) Environment (from scratch). Only variables the account definition
    // marks secret are registered with the redactor — never ordinary ones.
    const accountId = input.candidate.account?.id;
    const secretVars = accountId !== undefined ? options.secretEnv?.[accountId] : undefined;
    if (secretVars) {
      // Guard: a short secret would redact common substrings everywhere.
      for (const v of Object.values(secretVars)) {
        if (v.length >= 8) logger.registerSecret(v);
      }
    }
    const env = buildWorkerEnv({
      parentEnv,
      accountId,
      accountEnv: options.accountEnv,
      secretEnv: options.secretEnv,
      mcp: input.mcpServerPath
        ? {
            taskId: input.taskId,
            owner: input.lease.owner,
            token: input.lease.token,
            checkoutPath: input.checkout.path,
            serverPath: input.mcpServerPath,
            ...(input.attemptSocketPath ? { socketPath: input.attemptSocketPath } : {}),
            ...(input.capability ? { capability: input.capability } : {}),
          }
        : undefined,
    });

    // (5) MCP registration. The capability and socket path ride in the MCP
    // child environment only (M1-12 design), never in a file, Git or logs.
    const mcpEnvironment: Record<string, string> = {
      DEVWEFT_TASK_ID: input.taskId,
      DEVWEFT_OWNER: input.lease.owner,
      DEVWEFT_FENCING_TOKEN: String(input.lease.token),
      DEVWEFT_CHECKOUT_PATH: input.checkout.path,
    };
    // OpenCode (ORC-14): OPENCODE_CONFIG_CONTENT merges over the project's own
    // opencode.json, so the work tree is never written and a tracked
    // opencode.json is never overwritten. Never the global config.
    const opencodeCfg: Record<string, unknown> = {};
    if (input.mcpServerPath && def.mcpArgs === undefined) {
      opencodeCfg.mcp = {
        devweft: {
          type: 'local',
          // The launch argv (execPath first) — a real agent CLI spawns
          // command[0] with the rest as arguments, no shell.
          command: [...input.mcpServerPath],
          enabled: true,
          environment: mcpEnvironment,
        },
      };
    }
    // free-model-router 8.4: a `devweft/*` OpenCode worker reaches the free
    // router through a per-run provider block (the router token stays in
    // this child's environment; no opencode.json is written).
    if (routerProviders !== undefined) opencodeCfg.provider = routerProviders;
    // Overlay provider: inject registered provider config so the worker can reach it.
    const overlayBlock = accountId !== undefined ? options.overlayProviderBlock?.[accountId] : undefined;
    if (overlayBlock !== undefined) {
      const baseProvider = (opencodeCfg.provider ?? {}) as Record<string, unknown>;
      opencodeCfg.provider = { ...baseProvider, ...overlayBlock };
    }
    // opencode-2-7-support: 2.7 ignores OPENCODE_CONFIG_CONTENT, so it gets a private
    // file outside the work tree (mode 600, no secret values) named by OPENCODE_CONFIG.
    let ocConfigDir: string | undefined;
    const ocFiles: string[] = [];
    if (Object.keys(opencodeCfg).length > 0) {
      if (def.id === 'opencode' && versionInRange(check.foundVersion, '>=2.7.0')) {
        const built = opencode27Config(opencodeCfg);
        ocConfigDir = mkdtempSync(join(tmpdir(), 'devweft-oc-'));
        const file = join(ocConfigDir, 'opencode.json');
        writeFileSync(file, JSON.stringify(built.config), { mode: 0o600 });
        Object.assign(env, built.env);
        for (const v of Object.values(built.env)) if (v.length >= 8) logger.registerSecret(v);
        env.OPENCODE_CONFIG = file;
        ocFiles.push(file);
      } else {
        env.OPENCODE_CONFIG_CONTENT = JSON.stringify(opencodeCfg);
      }
    }
    const dropOcConfig = (): void => { if (ocConfigDir !== undefined) { try { rmSync(ocConfigDir, { recursive: true, force: true }); } catch { /* best effort: owner-only under temp */ } } };

    const prompt = input.prompt ?? `Work on task ${input.taskId}`;
    const args = def.buildArgs({ model, title: input.taskId, prompt });
    if (input.mcpServerPath && def.mcpArgs !== undefined) args.push(...def.mcpArgs({ command: input.mcpServerPath, env: mcpEnvironment }));

    // (6) Spawn through the sandbox with the checkout mounts. The attempt
    // socket is the worker's only controller path: bind-mounted read-only
    // into the sandbox (L1); at L0 mounts are advisory by definition.
    // M8-06 (#80): at L1 only, also expose the agent's own paths — its
    // declared home folders (config read-only, sign-in/data writable,
    // existing folders only) and the under-home launch binds (agent
    // executable directory, MCP runtime directory, program tree) — so a
    // real agent installed under home can start and spawn its MCP
    // server. L0/L2 never receive the agent fields (L2 stays sealed:
    // no home at all).
    const homeDir = options.homeDir ?? homedir();
    const launch = resolveAgentLaunchPaths(def, {
      home: homeDir,
      pathEnv: parentEnv.PATH ?? process.env.PATH ?? '',
      ...(input.mcpServerPath ? { mcpServerPath: input.mcpServerPath, execPath: input.mcpServerPath[0] } : {}),
    });
    const agentFolders = resolveAgentHomeFolders(def, { home: homeDir, env: parentEnv });
    // R-L03: validated before any per-attempt state exists, so a refusal leaves nothing behind.
    const toolchainPaths = input.level === 'L1' || input.level === 'L2' ? checkToolchainPaths(options.toolchainPaths ?? [], homeDir) : [];
    const dedupe = (paths: readonly string[]): string[] => [...new Set(paths)];
    const agentReadOnlyPaths = input.level === 'L1' ? dedupe([...launch.readOnlyPaths, ...agentFolders.readOnlyPaths]) : [];
    let agentWritablePaths = input.level === 'L1' ? dedupe(agentFolders.writablePaths) : [];
    // R-M02 (#113, ADR-022/ADR-042): at L1/L2 a definition declaring a
    // writable data folder gets a private per-attempt data dir instead
    // of the host folder (which holds the snapshot git tree the host
    // runs git against). Gated on the host folder existing: absent ⇒
    // nothing at risk and the spec is exactly as before. The env redirect
    // (XDG_DATA_HOME, verified honoured by the installed agent) points
    // the agent at the private dir; the host auth.json (when present) is
    // seeded into it and bound read-only over it. Any creation failure
    // refuses the start — never fall back to the host folder writable.
    let privateData: PrivateAgentDataDir | undefined;
    let readOnlyFileBinds: ReadOnlyFileBind[] = [];
    if (input.level === 'L1' || input.level === 'L2') {
      const hostDataFolder = hostDataFolderFor(def, { home: homeDir, env: parentEnv });
      if (hostDataFolder !== undefined && existsSync(hostDataFolder)) {
        try {
          privateData = createPrivateAgentDataDir({
            ...(options.agentDataParent !== undefined ? { parent: options.agentDataParent } : {}),
            hostDataFolder,
          });
        } catch (err) {
          throw new StartRefusedError(
            `private agent data dir creation failed before launch: ${err instanceof Error ? err.message : String(err)}`,
          );
        }
        agentWritablePaths = agentWritablePaths.filter((p) => !samePath(p, hostDataFolder));
        env.XDG_DATA_HOME = privateData.xdgDataHome;
        if (privateData.authSource !== undefined) {
          readOnlyFileBinds = [{ source: privateData.authSource, target: join(privateData.opencodeDir, 'auth.json') }];
        }
      }
      // R-M06: cover each existing masked file with an empty owner-only
      // file from the private dir; refuse the start when that cannot be done.
      for (const [i, f] of (def.maskedHomeFiles ?? []).entries()) {
        const xdg = parentEnv[XDG_ENV[f.base]];
        const target = join(xdg !== undefined && isAbsolute(xdg) ? xdg : defaultBaseDir(f.base, homeDir), f.rel);
        if (!existsSync(target)) continue;
        if (privateData === undefined) throw new StartRefusedError(`cannot mask ${target}: no private agent data dir`);
        const mask = join(privateData.dir, `mask-${i}`);
        writeFileSync(mask, '', { mode: 0o600 });
        readOnlyFileBinds.push({ source: mask, target });
      }
    }
    // M10-06 (#92, ADR-042): protected executable subpaths ride the
    // ordinary spec list (never the L1-only agent fields), so the
    // sandbox shields them at L1 and sealed L2 alike. At L0 they are
    // advisory only, like every mount list there. F1/F2 corrections:
    // absent protected dirs are created owner-only before launch here,
    // and a symlinked/non-owned protected path refuses the start —
    // never launch with the path unprotected.
    let protectedPaths: string[] = [];
    if (input.level === 'L1' || input.level === 'L2') {
      try {
        protectedPaths = dedupe(ensureAgentProtectedPaths(def, { home: homeDir, env: parentEnv }));
      } catch (err) {
        throw new StartRefusedError(
          `protected executable path check failed before launch: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }
    // M10-01 (ADR-042): TokenEconomizer binds at L1/L2 through the
    // ordinary mount lists (never the L1-only agent fields). At L1 the
    // state folder is writable; the sandbox makes every listed path
    // read-only at sealed L2, dropping only home-covering mounts.
    // Absent paths change nothing.
    const teBinds = input.level === 'L1' || input.level === 'L2'
      ? resolveTokenEconomizerBinds({ home: homeDir, env: parentEnv })
      : { readOnlyPaths: [], writablePaths: [] };
    const readOnlyPaths = dedupe([
      ...(input.attemptSocketPath && !input.attemptSocketPath.startsWith('\\\\.\\pipe\\') ? [input.attemptSocketPath] : []),
      ...input.checkout.readOnlyPaths,
      ...teBinds.readOnlyPaths,
      ...toolchainPaths,
      // R-N13 F1: exact MCP binary files the /tmp mask would hide (same-path
      // single-file binds via the ordinary list, applied after the mask at
      // L1 and sealed L2 alike; never a parent directory, never home).
      ...(input.level === 'L1' || input.level === 'L2' ? launch.readOnlyLaunchFiles : []),
      ...(input.level === 'L1' || input.level === 'L2' ? ocFiles : []),
    ]);
    const writablePaths = dedupe([
      ...input.checkout.writablePaths,
      ...teBinds.writablePaths,
      // R-M02 (#113): the private per-attempt data folder rides the
      // ordinary writable list (never the L1-only agent fields), so at
      // sealed L2 it survives as read-only like every listed path.
      ...(privateData ? [privateData.opencodeDir] : []),
    ]);
    // (6a) Final trust comparison immediately before the spawn: the last
    // thing before `sandbox.run` re-stats the executable (and its parent)
    // so anything swapped during the prep above is refused here — the
    // window between the final check and the exec is the spawn call
    // itself. Best-effort cleanup mirrors the spawn-throw path.
    try {
      refuseUntrustedExecutable(def, input.taskId);
    } catch (err) {
      if (privateData) removePrivateAgentDataDir(privateData.dir);
      dropOcConfig();
      throw err;
    }
    let sandboxHandle: SandboxHandle;
    try {
      sandboxHandle = await sandbox.run(
        {
          command: launch.command,
          args,
          cwd: input.checkout.path,
          writablePaths,
          readOnlyPaths,
          ...(agentReadOnlyPaths.length > 0 ? { agentReadOnlyPaths } : {}),
          ...(agentWritablePaths.length > 0 ? { agentWritablePaths } : {}),
          ...(protectedPaths.length > 0 ? { protectedPaths } : {}),
          ...(readOnlyFileBinds.length > 0 ? { readOnlyFileBinds } : {}),
          network: true,
          env,
          limits: input.limits,
        },
        input.level,
      );
    } catch (err) {
      // The private dir holds a seeded credential copy; never leak it.
      if (privateData) removePrivateAgentDataDir(privateData.dir);
      dropOcConfig();
      throw err;
    }

    // Agent CLIs receive their prompt as an argument, not via stdin; close
    // the pipe so the child sees EOF instead of blocking on an open fd.
    sandboxHandle.stdin?.end();

    const listeners: Array<(stream: WorkerStream, line: string) => void> = [];
    /** Lines emitted before any listener attached; replayed on registration. */
    const buffered: Array<{ stream: WorkerStream; line: string }> = [];
    let resolveTaskComplete!: (v: boolean) => void;
    let resolveCheckpoints!: (v: number) => void;
    const taskComplete = new Promise<boolean>((r) => { resolveTaskComplete = r; });
    let checkpointCount = 0;
    const checkpoints = new Promise<number>((r) => { resolveCheckpoints = r; });

    const emit = (stream: WorkerStream, rawLine: string) => {
      const line = logger.redactText(rawLine);
      logger.writeWorkerLine(stream, rawLine, { task: input.taskId, attempt });
      if (listeners.length === 0) {
        buffered.push({ stream, line });
        return;
      }
      for (const cb of listeners) {
        try { cb(stream, line); } catch { /* a listener must never kill the worker */ }
      }
    };
    splitLines(sandboxHandle.stdout, (line) => {
      if (line === 'task_complete' || line.includes('"task_complete"')) resolveTaskComplete(true);
      emit('stdout', line);
    });
    splitLines(sandboxHandle.stderr, (line) => emit('stderr', line));

    // Observe MCP side effects through the store (read-only): the MCP server
    // applied them through the controller's fenced calls at call time.
    const pollInterval = setInterval(() => {
      try {
        const row = controller.getTask(input.taskId);
        if (row?.status === 'awaiting-review') resolveTaskComplete(true);
      } catch { /* store read race at exit; ignore */ }
    }, 100);
    pollInterval.unref?.();

    const liveRec: LiveHandle = { exec: undefined as unknown as ExecutionHandle, sandbox: sandboxHandle, stopReason: null };
    const exitPromise: Promise<ExecutionExit> = sandboxHandle.exit.then((sx) => {
      clearInterval(pollInterval);
      resolveTaskComplete(false);
      resolveCheckpoints(checkpointCount);
      let reason: ExecutionExitReason;
      if (sx.reason === 'sandbox-unavailable') reason = 'sandbox-unavailable';
      else if (liveRec.stopReason !== null) reason = 'killed';
      else if (sx.reason === 'limit') reason = 'limit';
      else if (sx.reason === 'completed' || sx.code === 0) reason = 'completed';
      else reason = 'crashed';
      const exit: ExecutionExit = {
        code: sx.code,
        signal: sx.signal,
        reason,
        level: input.level,
      };
      if (reason === 'killed' && liveRec.stopReason !== null) exit.stopReason = liveRec.stopReason;
      if (reason === 'sandbox-unavailable') exit.detail = sandboxHandle.detail;
      // R-M02 (#113): the private agent data dir dies with the attempt.
      // Removal is best-effort: failure retains it owner-only under temp.
      if (privateData) removePrivateAgentDataDir(privateData.dir);
      dropOcConfig();
      live.delete(handle);
      return exit;
    });

    const handle: ExecutionHandle = {
      pid: sandboxHandle.pid,
      level: input.level,
      label: sandboxHandle.label,
      taskId: input.taskId,
      attempt,
      exit: exitPromise,
      onOutput(cb) {
        listeners.push(cb);
        for (const item of buffered) {
          try { cb(item.stream, item.line); } catch { /* a listener must never kill the worker */ }
        }
        buffered.length = 0;
      },
      taskComplete,
      checkpoints,
    };
    liveRec.exec = handle;
    live.set(handle, liveRec);
    void checkpointCount;
    return handle;
  }

  async function stop(handle: ExecutionHandle, reason: StopReason): Promise<void> {
    const rec = live.get(handle);
    if (!rec) return; // already exited: idempotent no-op
    if (rec.stopReason === null) rec.stopReason = reason;
    await rec.sandbox.stop();
  }

  return {
    start,
    stop,
    versionCheck,
    definitions: () => [...currentDefs()],
  };
}

// ---------------------------------------------------------------------------
// agent-manager adapter (M2-07, ADR-038): re-exported from its own module so
// only that module calls the `agent-manager` CLI.
// ---------------------------------------------------------------------------

export {
  createAgentManagerExecutionBackend,
  agentManagerDefinition,
  AM_TESTED_RANGE,
} from './agentmanager/index.ts';
export type {
  AgentManagerBackendOptions,
  AgentManagerCliRunner,
  AgentManagerCliResult,
} from './agentmanager/index.ts';
registerExecutionDoctorChecks();
