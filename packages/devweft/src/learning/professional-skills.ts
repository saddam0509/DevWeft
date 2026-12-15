// Scratch-workspace professional-skills exercises
// (learning-scales-and-comprehension task 3.2, DW-026/DW-025; EDU-13;
// ADR-013/017/026; scales design D4): professional productivity skills —
// terminal, Git, editor/debugger and friends — taught through a scratch
// repository and validated commands in an isolated workspace, with
// platform-specific alternatives. The learner's real repositories,
// configuration and credentials are never touched: every command runs
// with its cwd pinned inside the disposable scratch directory, and the
// real repository is byte-identical after the lab (hash-asserted by the
// tests through exercise-workspace.ts's treeFingerprint).
//
// Commands are validated against a host allowlist BEFORE any scratch
// execution (validateScratchCommand): argv arrays only, no shell, a
// closed program set, and structural refusals for the shapes that could
// escape the scratch (push/remote/fetch, `git -c`, absolute or `..`
// path operands, shell metacharacters, config writes). A step's effect
// is then checked by host-reviewed checks inside the scratch workspace
// (file-exists / file-contains / no-conflict-markers / git-clean /
// git-head-exists) — commands are validated by effect, never by
// keystrokes. A failing check names what was checked and why it failed.
//
// Platform variants (design D4): an exercise body declares the variant
// per platform (`{ platforms: { linux: …, darwin: …, win32: … } }`). On
// the learner's platform the variant runs; where no variant is declared
// — or the declared variant is `{ unavailable: '<reason>' }` — the step
// is refused as `unavailable` with its reason, executed never, and
// never silently skipped from the assessment.
//
// Scratch lifecycle mirrors the exercise-workspace seam (task 2.3): one
// disposable directory per exercise under a scratch root, records in an
// injected store (memory default), reset discards only the scratch dir
// and its record. The Git conflict preset builds a real scratch git
// repository with a planted conflict on the learner's machine (host git,
// argv only, no network, deterministic identity). Node built-ins only;
// outcomes are values, never throws, mirroring instances.ts/sign-off.ts.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import type { CommandRunResult } from './professional-skills-platforms.ts';
import {
  PRO_SKILL_PLATFORMS,
  isProSkillPlatform,
  type ProSkillPlatform,
  type ScratchVariant,
} from './professional-skills-platforms.ts';

export type { CommandRunResult } from './professional-skills-platforms.ts';
export { PRO_SKILL_PLATFORMS, isProSkillPlatform } from './professional-skills-platforms.ts';
export type { ProSkillPlatform, ScratchVariant } from './professional-skills-platforms.ts';

/** argv command runner seam (injected); defaults to execFile, no shell. */
export type ScratchCommandRunner = (
  file: string,
  args: string[],
  options: { cwd: string; timeoutMs: number },
) => CommandRunResult;

/** Why an operation refused — closed set, stable for callers/tests. */
export type ProfessionalSkillsRefusalReason =
  | 'invalid-input'
  | 'invalid-step'
  | 'command-not-allowlisted'
  | 'no-exercise'
  | 'no-such-step'
  | 'outside-scratch'
  | 'limit-exceeded'
  | 'runner-unavailable';

/** Outcome of a professional-skills operation: a value, or an honest refusal. */
export type ProfessionalSkillsOutcome<T> =
  | { status: 'ok'; value: T }
  | { status: 'refused'; reason: ProfessionalSkillsRefusalReason; detail: string };

/** Verdict of allowlist validation for one scratch command. */
export type ScratchCommandVerdict =
  | { status: 'ok'; argv: string[] }
  | { status: 'refused'; reason: ProfessionalSkillsRefusalReason; detail: string };

/** Host-reviewed effect checks run inside the scratch after a command. */
export type ScratchCheck =
  | { id: 'file-exists'; path: string }
  | { id: 'file-contains'; path: string; text: string }
  | { id: 'file-not-contains'; path: string; text: string }
  | { id: 'no-conflict-markers'; path: string }
  | { id: 'git-clean'; path?: string }
  | { id: 'git-head-exists'; path?: string };

export interface ScratchCheckResult {
  id: ScratchCheck['id'];
  path: string;
  passed: boolean;
  detail: string;
}

/** One exercise step: a validated command per platform, or an honest unavailable. */
export interface ScratchStep {
  id: string;
  title: string;
  platforms: Partial<Record<ProSkillPlatform, ScratchVariant>>;
}

export type ScratchStepKind = 'git-conflict' | 'terminal' | 'editor-debugger';

export interface CreateProfessionalSkillsExerciseInput {
  exerciseId: string;
  kind: ScratchStepKind;
  /** Steps to validate and bind; `kind: 'git-conflict'` without steps uses the preset. */
  steps?: readonly ScratchStep[];
  /** Seed files written into the fresh scratch (POSIX rel paths, text). */
  seedFiles?: Readonly<Record<string, string>>;
}

export interface ProfessionalSkillsExerciseRecord {
  exerciseId: string;
  kind: ScratchStepKind;
  scratchDir: string;
  steps: ScratchStep[];
  createdAt: number;
}

export interface ProfessionalSkillsStore {
  load(id: string): ProfessionalSkillsExerciseRecord | null;
  save(record: ProfessionalSkillsExerciseRecord): void;
  delete(id: string): boolean;
}

export interface ProfessionalSkillsLimits {
  maxSteps: number;
  maxSeedFiles: number;
  maxSeedBytesPerFile: number;
}

export const DEFAULT_PRO_SKILLS_LIMITS: ProfessionalSkillsLimits = {
  maxSteps: 64,
  maxSeedFiles: 128,
  maxSeedBytesPerFile: 512 * 1024,
};

export interface ProfessionalSkillsOptions {
  /** Disposable root; each exercise lives at `<root>/<exerciseId>`. */
  scratchRoot: string;
  store: ProfessionalSkillsStore;
  /** Learner's platform; selects step variants. Default: process.platform. */
  platform?: ProSkillPlatform | undefined;
  /** Injected argv runner; default is execFile (no shell) cwd-pinned to scratch. */
  runCommand?: ScratchCommandRunner | undefined;
  limits?: Partial<ProfessionalSkillsLimits>;
  now?: (() => number) | undefined;
  /** Per-command timeout in ms (default 30_000). */
  timeoutMs?: number | undefined;
}

export type ResolvedScratchStep =
  | { status: 'available'; stepId: string; argv: string[]; note: string | null; checks: ScratchCheck[] }
  | { status: 'unavailable'; stepId: string; reason: string };

export interface StepAttemptEvidence {
  stepId: string;
  argv: string[];
  passed: boolean;
  checks: ScratchCheckResult[];
  detail: string;
  recordedAt: number;
}

export type RunStepOutcome =
  | { status: 'ok'; value: StepAttemptEvidence }
  | { status: 'unavailable'; stepId: string; reason: string }
  | { status: 'refused'; reason: ProfessionalSkillsRefusalReason; detail: string };

export interface ProfessionalSkillsAssessment {
  exerciseId: string;
  complete: boolean;
  satisfiedSteps: string[];
  missingSteps: string[];
  unavailableSteps: { stepId: string; reason: string }[];
  attempts: StepAttemptEvidence[];
}

export interface ProfessionalSkillsExercises {
  createExercise(
    input: CreateProfessionalSkillsExerciseInput,
  ): ProfessionalSkillsOutcome<ProfessionalSkillsExerciseRecord>;
  getExercise(id: string): ProfessionalSkillsOutcome<ProfessionalSkillsExerciseRecord | null>;
  writeScratchFile(id: string, relPath: string, content: string): ProfessionalSkillsOutcome<null>;
  resolveStep(id: string, stepId: string): ProfessionalSkillsOutcome<ResolvedScratchStep>;
  runStep(id: string, stepId: string): RunStepOutcome;
  assess(id: string): ProfessionalSkillsOutcome<ProfessionalSkillsAssessment>;
  resetExercise(id: string): ProfessionalSkillsOutcome<boolean>;
}

// ---------------------------------------------------------------------------
// Command allowlist (validation before any scratch execution)
// ---------------------------------------------------------------------------

const DETAIL_MAX = 2000;
const MAX_ARGV = 32;
const MAX_ARG_LEN = 1024;

/** Closed program set a scratch command may invoke (basename check). */
const ALLOWED_PROGRAMS = new Set([
  'ls', 'dir', 'cat', 'type', 'pwd', 'echo',
  'git', 'node',
  'grep', 'findstr',
]);

/** `git` subcommands that stay inside the scratch repository. */
const ALLOWED_GIT_SUBCOMMANDS = new Set([
  'status', 'add', 'commit', 'diff', 'log', 'show', 'branch',
  'merge', 'checkout', 'switch', 'restore', 'revert', 'stash', 'rev-parse',
]);

/** `git` flags that would widen the blast radius beyond the scratch root. */
const GIT_FLAG_REFUSALS: { flag: string; why: string }[] = [
  { flag: '-c', why: 'git -c can inject config (e.g. core.sshCommand) outside the scratch' },
  { flag: '--config', why: 'git --config can inject config outside the scratch' },
  { flag: '-C', why: 'git -C points git outside the scratch cwd' },
  { flag: '--git-dir', why: 'git --git-dir points outside the scratch repository' },
  { flag: '--work-tree', why: 'git --work-tree points outside the scratch repository' },
];

/** Shell metacharacters that must never appear as an argv token. */
const SHELL_META_RE = /[;|&$`><\n\r]/;

function ok<T>(value: T): ProfessionalSkillsOutcome<T> {
  return { status: 'ok', value };
}

function refused<T>(reason: ProfessionalSkillsRefusalReason, detail: string): ProfessionalSkillsOutcome<T> {
  return { status: 'refused', reason, detail };
}

function errText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function truncate(text: string): string {
  return text.length > DETAIL_MAX ? `…${text.slice(-DETAIL_MAX)}` : text;
}

function nonEmpty(v: unknown): v is string {
  return typeof v === 'string' && v.trim() !== '';
}

function sha256Hex(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function safeRelPath(v: unknown): string | null {
  if (typeof v !== 'string' || v.length === 0) return null;
  if (v.includes('\\') || v.includes('\0')) return null;
  if (isAbsolute(v)) return null;
  const parts = v.split('/');
  for (const part of parts) {
    if (part === '' || part === '.' || part === '..') return null;
  }
  return parts.join('/');
}

function resolveInside(base: string, rel: string): string | null {
  const target = resolve(join(base, ...rel.split('/')));
  const relToBase = relative(resolve(base), target);
  if (relToBase === '' || relToBase.startsWith(`..${sep}`) || relToBase === '..' || isAbsolute(relToBase)) {
    return null;
  }
  return target;
}

function validExerciseId(v: unknown): v is string {
  return typeof v === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(v) && !v.includes('..');
}

function programBasename(file: string): string {
  const parts = file.split(/[\\/]/);
  return (parts[parts.length - 1] ?? file).toLowerCase();
}

/**
 * Validate one scratch command against the host allowlist. Refuses —
 * before anything executes — non-argv input, shell tricks, programs
 * outside the closed set, network-coupled git shapes (push/pull/fetch/
 * remote/clone), config injection, absolute/`..` path operands, and
 * oversized argv. The verdict copies the argv; the original is never
 * mutated.
 */
export function validateScratchCommand(argv: unknown): ScratchCommandVerdict {
  const deny = (detail: string): ScratchCommandVerdict => ({
    status: 'refused',
    reason: 'command-not-allowlisted',
    detail: `scratch command refused: ${detail}`,
  });
  if (!Array.isArray(argv) || argv.length === 0) {
    return deny('a scratch command is an argv array with at least the program name; shell strings are refused');
  }
  if (argv.length > MAX_ARGV) return deny(`argv has ${argv.length} tokens; the limit is ${MAX_ARGV}`);
  for (const token of argv) {
    if (typeof token !== 'string' || token === '') return deny('every argv token must be a non-empty string');
    if (token.length > MAX_ARG_LEN) return deny('an argv token exceeds the length limit');
    if (SHELL_META_RE.test(token)) {
      return deny(`token "${truncate(token)}" contains a shell metacharacter; scratch commands are argv, never shell`);
    }
    if (token.includes('\0')) return deny('an argv token contains a NUL byte');
  }
  const tokens = argv as string[];
  const file = tokens[0] as string;
  const args = tokens.slice(1);
  if (/\s/.test(file)) return deny(`program "${file}" contains whitespace`);
  const program = programBasename(file);
  if (!ALLOWED_PROGRAMS.has(program)) {
    return deny(`program "${program}" is not in the scratch allowlist (allowed: ${[...ALLOWED_PROGRAMS].join(', ')})`);
  }

  for (const arg of args) {
    if (arg.startsWith('/') || /^[A-Za-z]:[\\/]/.test(arg)) {
      return deny(`path operand "${arg}" is absolute; scratch commands stay inside the scratch workspace`);
    }
  }

  if (program === 'git') {
    for (const arg of args) {
      const hit = GIT_FLAG_REFUSALS.find((f) => arg === f.flag || arg.startsWith(`${f.flag}=`));
      if (hit) return deny(`${hit.flag}: ${hit.why}`);
    }
    const sub = args[0];
    if (sub === undefined) return deny('git needs a subcommand');
    if (!ALLOWED_GIT_SUBCOMMANDS.has(sub)) {
      return deny(
        `git ${sub} is not allowed in a scratch lab (allowed subcommands: ${[...ALLOWED_GIT_SUBCOMMANDS].join(', ')}); ` +
        'push/pull/fetch/remote/clone/config and every other subcommand are refused so a lab can never reach the network, a remote, or the learner hooks',
      );
    }
    if (sub === 'config') return deny('git config is refused in a scratch lab');
  }

  if (program === 'cat' || program === 'type' || program === 'grep' || program === 'findstr') {
    for (const arg of args) {
      if (arg.startsWith('-')) continue;
      const rel = safeRelPath(arg);
      if (rel === null) {
        return deny(`path operand "${arg}" escapes the scratch workspace (absolute, "..", or backslash forms are refused)`);
      }
    }
  }

  if (program === 'node') {
    const script = args.find((a) => !a.startsWith('-'));
    if (script !== undefined && safeRelPath(script) === null && !script.startsWith('--')) {
      return deny(`script operand "${script}" escapes the scratch workspace`);
    }
  }

  return { status: 'ok', argv: [...(argv as string[])] };
}

// ---------------------------------------------------------------------------
// Step/check validation
// ---------------------------------------------------------------------------

function validateCheck(raw: unknown, stepId: string): ScratchCheck | string {
  if (typeof raw !== 'object' || raw === null) return `step "${stepId}" carries a check that is not an object`;
  const c = raw as Record<string, unknown>;
  const id = c['id'];
  if (id === 'file-exists' || id === 'file-contains' || id === 'file-not-contains' || id === 'no-conflict-markers') {
    const path = c['path'];
    if (!nonEmpty(path) || safeRelPath(path) === null) {
      return `step "${stepId}" check "${id}" needs a safe scratch-relative path`;
    }
    if (id === 'file-contains' || id === 'file-not-contains') {
      const text = c['text'];
      if (typeof text !== 'string' || text === '') return `step "${stepId}" check "${id}" needs non-empty text to look for`;
      return { id, path: safeRelPath(path) as string, text } as ScratchCheck;
    }
    return { id, path: safeRelPath(path) as string } as ScratchCheck;
  }
  if (id === 'git-clean' || id === 'git-head-exists') {
    const path = c['path'];
    if (path !== undefined && (!nonEmpty(path) || safeRelPath(path) === null)) {
      return `step "${stepId}" check "${id}" has an unsafe path`;
    }
    return path === undefined ? { id } : ({ id, path: safeRelPath(path) as string } as ScratchCheck);
  }
  return `step "${stepId}" names unknown check "${String(id)}" (host-reviewed checks only)`;
}

function validateVariant(
  raw: unknown,
  stepId: string,
  platform: ProSkillPlatform,
): ScratchVariant | string {
  if (typeof raw !== 'object' || raw === null) {
    return `step "${stepId}" (${platform}) variant is not an object`;
  }
  const v = raw as Record<string, unknown>;
  if ('unavailable' in v) {
    if (!nonEmpty(v['unavailable'])) {
      return `step "${stepId}" (${platform}) is marked unavailable without a reason; an unavailable step must name why`;
    }
    return { unavailable: (v['unavailable'] as string).trim() };
  }
  const argvVerdict = validateScratchCommand(v['argv']);
  if (argvVerdict.status === 'refused') {
    return `step "${stepId}" (${platform}): ${argvVerdict.detail}`;
  }
  const rawChecks = v['checks'];
  if (!Array.isArray(rawChecks) || rawChecks.length === 0) {
    return `step "${stepId}" (${platform}) carries no host-reviewed check; a command effect must be validated, never taken on trust`;
  }
  const checks: ScratchCheck[] = [];
  for (const rawCheck of rawChecks) {
    const checked = validateCheck(rawCheck, stepId);
    if (typeof checked === 'string') return checked;
    checks.push(checked);
  }
  const note = v['note'];
  if (note !== undefined && typeof note !== 'string') {
    return `step "${stepId}" (${platform}) note must be a string`;
  }
  return { argv: argvVerdict.argv, checks, ...(note === undefined ? {} : { note }) };
}

function validateSteps(
  steps: readonly ScratchStep[],
  platform: ProSkillPlatform,
  limits: ProfessionalSkillsLimits,
): ScratchStep[] | string {
  if (steps.length === 0) return 'an exercise needs at least one step';
  if (steps.length > limits.maxSteps) {
    return `an exercise may carry at most ${limits.maxSteps} steps; got ${steps.length}`;
  }
  const seen = new Set<string>();
  const validated: ScratchStep[] = [];
  for (const step of steps) {
    if (typeof step !== 'object' || step === null) return 'a step is not an object';
    if (!nonEmpty(step.id)) return 'a step needs a non-empty id';
    if (seen.has(step.id)) return `duplicate step id "${step.id}"`;
    seen.add(step.id);
    if (!nonEmpty(step.title)) return `step "${step.id}" needs a title`;
    const platforms = step.platforms;
    if (typeof platforms !== 'object' || platforms === null || Object.keys(platforms).length === 0) {
      return `step "${step.id}" declares no platform variant; declare one per platform or label the step unavailable`;
    }
    const out: ScratchStep['platforms'] = {};
    for (const key of Object.keys(platforms)) {
      if (!isProSkillPlatform(key)) return `step "${step.id}" names unknown platform "${key}"`;
      const variant = validateVariant(platforms[key], step.id, key);
      if (typeof variant === 'string') return variant;
      out[key] = variant;
    }
    validated.push({ id: step.id, title: step.title, platforms: out });
  }
  return validated;
}

// ---------------------------------------------------------------------------
// Preset: Git conflict lab (real scratch repository, planted conflict)
// ---------------------------------------------------------------------------

const GIT_IDENTITY_ARGS = ['-c', 'user.name=DevWeft Lab', '-c', 'user.email=lab@devweft.invalid'];

/** The authored Git-conflict lab steps (validated like any other body). */
export function gitConflictLabSteps(): ScratchStep[] {
  const stageChecks: ScratchCheck[] = [
    { id: 'no-conflict-markers', path: 'file.txt' },
  ];
  const commitChecks: ScratchCheck[] = [
    { id: 'git-clean' },
    { id: 'git-head-exists' },
    { id: 'no-conflict-markers', path: 'file.txt' },
  ];
  const mk = (argv: string[], checks: ScratchCheck[]): ScratchVariant => ({ argv, checks });
  return [
    {
      id: 'stage-resolution',
      title: 'Stage the resolved file in the scratch repository',
      platforms: {
        linux: mk(['git', 'add', 'file.txt'], stageChecks),
        darwin: mk(['git', 'add', 'file.txt'], stageChecks),
        win32: mk(['git', 'add', 'file.txt'], stageChecks),
      },
    },
    {
      id: 'commit-resolution',
      title: 'Commit the conflict resolution in the scratch repository',
      platforms: {
        linux: mk(['git', 'commit', '-m', 'resolve conflict'], commitChecks),
        darwin: mk(['git', 'commit', '-m', 'resolve conflict'], commitChecks),
        win32: mk(['git', 'commit', '-m', 'resolve conflict'], commitChecks),
      },
    },
  ];
}

interface GitRunResult {
  status: number;
  stdout: string;
  stderr: string;
}

function runGit(args: string[], cwd: string): GitRunResult {
  try {
    const stdout = execFileSync('git', args, {
      cwd,
      encoding: 'utf8',
      shell: false,
      windowsHide: true,
      maxBuffer: 4 * 1024 * 1024,
      env: {
        PATH: process.env.PATH ?? '',
        HOME: cwd,
        GIT_CONFIG_NOSYSTEM: '1',
        GIT_TERMINAL_PROMPT: '0',
      },
    }) as unknown as string;
    return { status: 0, stdout, stderr: '' };
  } catch (err) {
    const e = err as { status?: number | null; stdout?: string | Buffer; stderr?: string | Buffer; message?: string };
    if (e && typeof e === 'object' && ('stdout' in e || 'stderr' in e)) {
      return {
        status: typeof e.status === 'number' ? e.status : 1,
        stdout: e.stdout ? String(e.stdout) : '',
        stderr: e.stderr ? String(e.stderr) : (e.message ?? ''),
      };
    }
    throw err;
  }
}

/** Plant the conflict: init, base commit, conflicting feature branch, merge. */
function plantGitConflict(scratchDir: string): void {
  const git = (args: string[]) => runGit(args, scratchDir);
  git(['init', '-q', '-b', 'main']);
  git([...GIT_IDENTITY_ARGS, 'config', 'user.name', 'DevWeft Lab']);
  git([...GIT_IDENTITY_ARGS, 'config', 'user.email', 'lab@devweft.invalid']);
  writeFileSync(join(scratchDir, 'file.txt'), 'base line\n', { mode: 0o600 });
  git(['add', 'file.txt']);
  git([...GIT_IDENTITY_ARGS, 'commit', '-q', '-m', 'base']);
  git(['checkout', '-q', '-b', 'feature']);
  writeFileSync(join(scratchDir, 'file.txt'), 'feature line\n', { mode: 0o600 });
  git(['add', 'file.txt']);
  git([...GIT_IDENTITY_ARGS, 'commit', '-q', '-m', 'feature change']);
  git(['checkout', '-q', 'main']);
  writeFileSync(join(scratchDir, 'file.txt'), 'main line\n', { mode: 0o600 });
  git(['add', 'file.txt']);
  git([...GIT_IDENTITY_ARGS, 'commit', '-q', '-m', 'main change']);
  // The merge conflicts by construction; the lab is the resolution.
  try {
    execFileSync('git', ['merge', 'feature'], {
      cwd: scratchDir,
      encoding: 'utf8',
      shell: false,
      windowsHide: true,
      env: {
        PATH: process.env.PATH ?? '',
        HOME: scratchDir,
        GIT_CONFIG_NOSYSTEM: '1',
        GIT_TERMINAL_PROMPT: '0',
      },
    });
  } catch {
    // A conflicting merge exits nonzero — the conflict markers in
    // file.txt are the planted lab state, not an error.
  }
}

// ---------------------------------------------------------------------------
// Default runner + store
// ---------------------------------------------------------------------------

function defaultCommandRunner(
  file: string,
  args: string[],
  options: { cwd: string; timeoutMs: number },
): CommandRunResult {
  try {
    const stdout = execFileSync(file, args, {
      cwd: options.cwd,
      timeout: options.timeoutMs,
      encoding: 'utf8',
      shell: false,
      windowsHide: true,
      maxBuffer: 4 * 1024 * 1024,
    }) as unknown as string;
    return { status: 0, stdout, stderr: '' };
  } catch (err) {
    const e = err as { status?: number | null; stdout?: string | Buffer; stderr?: string | Buffer; message?: string };
    if (e && typeof e === 'object' && ('stdout' in e || 'stderr' in e)) {
      return {
        status: typeof e.status === 'number' ? e.status : 1,
        stdout: e.stdout ? String(e.stdout) : '',
        stderr: e.stderr ? String(e.stderr) : (e.message ?? ''),
      };
    }
    throw err;
  }
}

function copyRecord(record: ProfessionalSkillsExerciseRecord): ProfessionalSkillsExerciseRecord {
  return structuredClone(record);
}

/** In-memory record store: deep copies both ways, like sign-off's store. */
export function createMemoryProfessionalSkillsStore(): ProfessionalSkillsStore {
  const records = new Map<string, ProfessionalSkillsExerciseRecord>();
  return {
    load(id) {
      const found = records.get(id);
      return found ? copyRecord(found) : null;
    },
    save(record) {
      records.set(record.exerciseId, copyRecord(record));
    },
    delete(id) {
      return records.delete(id);
    },
  };
}

// Attempts live beside the record store's owner (this port), keyed by
// exercise id; the store interface stays record-only for callers.
interface AttemptLog {
  byExercise: Map<string, StepAttemptEvidence[]>;
}

/** Create the professional-skills port over one disposable scratch root. */
export function createProfessionalSkillsExercises(
  options: ProfessionalSkillsOptions,
): ProfessionalSkillsExercises {
  if (!options?.scratchRoot || !options.store) {
    throw new Error('createProfessionalSkillsExercises: scratchRoot and store are required');
  }
  const root = resolve(options.scratchRoot);
  const platform: ProSkillPlatform = options.platform ?? (isProSkillPlatform(process.platform) ? process.platform : 'linux');
  const runCommand = options.runCommand ?? defaultCommandRunner;
  const timeoutMs = options.timeoutMs ?? 30_000;
  const limits: ProfessionalSkillsLimits = { ...DEFAULT_PRO_SKILLS_LIMITS, ...(options.limits ?? {}) };
  const now = options.now ?? Date.now;
  const attempts: AttemptLog = { byExercise: new Map() };

  function loadRecord(id: string): ProfessionalSkillsExerciseRecord | null {
    try {
      return options.store.load(id);
    } catch {
      return null;
    }
  }

  function resolveStepRecord(
    record: ProfessionalSkillsExerciseRecord,
    stepId: string,
  ): ResolvedScratchStep | string {
    const step = record.steps.find((s) => s.id === stepId);
    if (!step) return `no step "${stepId}" in exercise "${record.exerciseId}" (known steps: ${record.steps.map((s) => s.id).join(', ')})`;
    const variant = step.platforms[platform];
    if (variant === undefined) {
      return {
        status: 'unavailable',
        stepId,
        reason: `step "${stepId}" declares no variant for platform ${platform}; this step is unavailable on this platform (never silently skipped)`,
      };
    }
    if ('unavailable' in variant) {
      return { status: 'unavailable', stepId, reason: variant.unavailable };
    }
    return {
      status: 'available',
      stepId,
      argv: [...variant.argv],
      note: variant.note ?? null,
      checks: variant.checks.map((c) => ({ ...c })),
    };
  }

  function createExercise(
    input: CreateProfessionalSkillsExerciseInput,
  ): ProfessionalSkillsOutcome<ProfessionalSkillsExerciseRecord> {
    if (!input || typeof input !== 'object') return refused('invalid-input', 'createExercise needs an input');
    if (!validExerciseId(input.exerciseId)) {
      return refused('invalid-input', `createExercise: unsafe exercise id "${String(input.exerciseId)}"`);
    }
    if (input.kind !== 'git-conflict' && input.kind !== 'terminal' && input.kind !== 'editor-debugger') {
      return refused('invalid-input', `createExercise: unknown kind "${String(input.kind)}"`);
    }
    const rawSteps: readonly ScratchStep[] =
      input.steps ?? (input.kind === 'git-conflict' ? gitConflictLabSteps() : []);
    if (rawSteps.length === 0 && input.kind !== 'git-conflict') {
      return refused('invalid-step', `a ${input.kind} exercise needs authored steps; only git-conflict carries a built-in preset`);
    }
    const validated = validateSteps(rawSteps, platform, limits);
    if (typeof validated === 'string') {
      // A step refused by the command allowlist keeps that reason so
      // callers can tell "never runs" apart from a malformed body.
      const reason: ProfessionalSkillsRefusalReason = validated.includes('scratch command refused')
        ? 'command-not-allowlisted'
        : 'invalid-step';
      return refused(reason, validated);
    }

    // Validate every argv once more against the allowlist (defence in
    // depth: validateSteps already ran it per variant).
    for (const step of validated) {
      for (const variant of Object.values(step.platforms)) {
        if (variant === undefined || 'unavailable' in variant) continue;
        const verdict = validateScratchCommand(variant.argv);
        if (verdict.status === 'refused') {
          return refused('command-not-allowlisted', `step "${step.id}": ${verdict.detail}`);
        }
      }
    }

    // Seed files: bounded, scratch-relative text only — a seed can never
    // smuggle a path outside the fresh scratch dir.
    const seedEntries: [string, string][] = [];
    let seedBytes = 0;
    if (input.seedFiles !== undefined) {
      if (typeof input.seedFiles !== 'object' || input.seedFiles === null || Array.isArray(input.seedFiles)) {
        return refused('invalid-input', 'seedFiles must be a path→content record');
      }
      const entries = Object.entries(input.seedFiles);
      if (entries.length > limits.maxSeedFiles) {
        return refused('limit-exceeded', `seedFiles carries ${entries.length} files; the limit is ${limits.maxSeedFiles}`);
      }
      for (const [rel, content] of entries) {
        const safe = safeRelPath(rel);
        if (safe === null) return refused('outside-scratch', `seed path "${rel}" escapes the scratch workspace`);
        if (typeof content !== 'string') return refused('invalid-input', `seed file "${rel}" content must be a string`);
        const bytes = Buffer.byteLength(content, 'utf8');
        seedBytes += bytes;
        if (bytes > limits.maxSeedBytesPerFile) {
          return refused('limit-exceeded', `seed file "${rel}" (${bytes} bytes) exceeds the ${limits.maxSeedBytesPerFile}-byte per-file limit`);
        }
        seedEntries.push([safe, content]);
      }
    }

    const scratchDir = join(root, input.exerciseId);
    try {
      mkdirSync(scratchDir, { recursive: true, mode: 0o700 });
      for (const [rel, content] of seedEntries) {
        const dest = resolveInside(scratchDir, rel);
        if (dest === null) return refused('outside-scratch', `seed "${rel}" escapes the scratch workspace`);
        mkdirSync(dirname(dest), { recursive: true, mode: 0o700 });
        writeFileSync(dest, content, { mode: 0o600 });
      }
      if (input.kind === 'git-conflict') {
        plantGitConflict(scratchDir);
      }
      const record: ProfessionalSkillsExerciseRecord = {
        exerciseId: input.exerciseId,
        kind: input.kind,
        scratchDir,
        steps: validated,
        createdAt: now(),
      };
      options.store.save(record);
      attempts.byExercise.set(input.exerciseId, []);
      return ok(copyRecord(record));
    } catch (err) {
      return refused('invalid-input', `createExercise failed: ${truncate(errText(err))}`);
    }
  }

  function getExercise(id: string): ProfessionalSkillsOutcome<ProfessionalSkillsExerciseRecord | null> {
    if (!validExerciseId(id)) return refused('invalid-input', `getExercise: unsafe exercise id "${String(id)}"`);
    const record = loadRecord(id);
    return ok(record ? copyRecord(record) : null);
  }

  function writeScratchFile(
    id: string,
    relPath: string,
    content: string,
  ): ProfessionalSkillsOutcome<null> {
    if (!validExerciseId(id)) return refused('invalid-input', `writeScratchFile: unsafe exercise id "${String(id)}"`);
    if (typeof content !== 'string') return refused('invalid-input', 'writeScratchFile needs string content');
    const record = loadRecord(id);
    if (!record) return refused('no-exercise', `no professional-skills exercise "${id}"`);
    const rel = safeRelPath(relPath);
    if (rel === null) return refused('outside-scratch', `writeScratchFile: unsafe path "${String(relPath)}"`);
    const target = resolveInside(record.scratchDir, rel);
    if (target === null) return refused('outside-scratch', `writeScratchFile: "${relPath}" escapes the scratch workspace`);
    try {
      mkdirSync(dirname(target), { recursive: true, mode: 0o700 });
      writeFileSync(target, Buffer.from(content, 'utf8'), { mode: 0o600 });
      return ok(null);
    } catch (err) {
      return refused('invalid-input', `writeScratchFile failed: ${truncate(errText(err))}`);
    }
  }

  function resolveStep(id: string, stepId: string): ProfessionalSkillsOutcome<ResolvedScratchStep> {
    if (!validExerciseId(id)) return refused('invalid-input', `resolveStep: unsafe exercise id "${String(id)}"`);
    const record = loadRecord(id);
    if (!record) return refused('no-exercise', `no professional-skills exercise "${id}"`);
    const resolved = resolveStepRecord(record, stepId);
    if (typeof resolved === 'string') return refused('no-such-step', resolved);
    return ok(resolved);
  }

  function runScratchCheck(check: ScratchCheck, scratchDir: string, stepCwd: string): ScratchCheckResult {
    const rel = safeRelPath('path' in check ? check.path : '.') ?? '.';
    const target = rel === '.' ? scratchDir : resolveInside(scratchDir, rel);
    const displayPath = 'path' in check ? check.path : (check.path ?? '.');
    const fail = (detail: string): ScratchCheckResult => ({ id: check.id, path: displayPath, passed: false, detail });
    const pass = (detail: string): ScratchCheckResult => ({ id: check.id, path: displayPath, passed: true, detail });

    if (check.id === 'file-exists') {
      if (target === null) return fail(`path "${check.path}" escapes the scratch workspace`);
      return existsSync(target) && statSyncSafe(target)
        ? pass(`file ${check.path} exists in the scratch workspace`)
        : fail(`no file at ${check.path} in the scratch workspace`);
    }
    if (check.id === 'file-contains' || check.id === 'file-not-contains') {
      if (target === null) return fail(`path "${check.path}" escapes the scratch workspace`);
      let content: string;
      try {
        content = readFileSync(target, 'utf8');
      } catch {
        return fail(`cannot read ${check.path} in the scratch workspace`);
      }
      const found = content.includes(check.text);
      if (check.id === 'file-contains') {
        return found
          ? pass(`${check.path} contains the expected text`)
          : fail(`${check.path} does not contain ${JSON.stringify(check.text)}`);
      }
      return found
        ? fail(`${check.path} still contains ${JSON.stringify(check.text)}`)
        : pass(`${check.path} no longer contains the forbidden text`);
    }
    if (check.id === 'no-conflict-markers') {
      if (target === null) return fail(`path "${check.path}" escapes the scratch workspace`);
      let content: string;
      try {
        content = readFileSync(target, 'utf8');
      } catch {
        return fail(`cannot read ${check.path} in the scratch workspace`);
      }
      const bad = content.includes('<<<<<<<') || content.includes('>>>>>>>') || /^=======$/m.test(content);
      return bad
        ? fail(`${check.path} still carries Git conflict markers (<<<<<<< / ======= / >>>>>>>) — resolve the conflict, then stage it`)
        : pass(`${check.path} carries no conflict markers`);
    }
    if (check.id === 'git-clean') {
      const dir = subdir(scratchDir, check.path);
      if (dir === null) return fail('git-clean path escapes the scratch workspace');
      const res = runGit(['status', '--porcelain'], dir);
      if (res.status !== 0) return fail(`git status failed in the scratch repository: ${truncate(res.stderr)}`);
      return res.stdout.trim() === ''
        ? pass('the scratch repository working tree is clean')
        : fail(`the scratch repository is not clean:\n${truncate(res.stdout)}`);
    }
    // git-head-exists
    const dir = subdir(scratchDir, check.path);
    if (dir === null) return fail('git-head-exists path escapes the scratch workspace');
    const res = runGit(['rev-parse', '--verify', 'HEAD'], dir);
    const sha = res.stdout.trim();
    return res.status === 0 && /^[0-9a-f]{7,64}$/i.test(sha)
      ? pass(`scratch HEAD is ${sha}`)
      : fail('the scratch repository has no HEAD commit yet');
  }

  function statSyncSafe(path: string): boolean {
    try {
      return statSync(path).isFile();
    } catch {
      return false;
    }
  }

  function subdir(scratchDir: string, rel: string | undefined): string | null {
    if (rel === undefined) return scratchDir;
    const safe = safeRelPath(rel);
    if (safe === null) return null;
    return resolveInside(scratchDir, safe);
  }

  function runStep(id: string, stepId: string): RunStepOutcome {
    if (!validExerciseId(id)) return refused('invalid-input', `runStep: unsafe exercise id "${String(id)}"`);
    const record = loadRecord(id);
    if (!record) return refused('no-exercise', `no professional-skills exercise "${id}"`);
    const resolved = resolveStepRecord(record, stepId);
    if (typeof resolved === 'string') return refused('no-such-step', resolved);
    if (resolved.status === 'unavailable') {
      return { status: 'unavailable', stepId, reason: resolved.reason };
    }
    const verdict = validateScratchCommand(resolved.argv);
    if (verdict.status === 'refused') {
      return { status: 'refused', reason: verdict.reason, detail: verdict.detail };
    }
    const [file, ...args] = verdict.argv as [string, ...string[]];
    let result: CommandRunResult;
    try {
      result = runCommand(file, args, { cwd: record.scratchDir, timeoutMs });
    } catch (err) {
      return refused('runner-unavailable', `scratch command "${verdict.argv.join(' ')}" could not run: ${truncate(errText(err))}`);
    }
    const checks = resolved.checks.map((c) => runScratchCheck(c, record.scratchDir, record.scratchDir));
    const commandPassed = result.status === 0;
    const checksPassed = checks.every((c) => c.passed);
    const passed = commandPassed && checksPassed;
    const failedChecks = checks.filter((c) => !c.passed);
    const detail = passed
      ? `command "${verdict.argv.join(' ')}" ran in the scratch workspace and every host-reviewed check passed`
      : [
          !commandPassed ? `command "${verdict.argv.join(' ')}" exited ${result.status}` : null,
          failedChecks.length > 0
            ? `failed checks: ${failedChecks.map((c) => `${c.id} (${c.path}): ${c.detail}`).join('; ')}`
            : null,
          result.stderr.trim() !== '' ? `output: ${truncate(result.stderr)}` : null,
        ]
          .filter(Boolean)
          .join('; ');
    const evidence: StepAttemptEvidence = {
      stepId,
      argv: [...verdict.argv],
      passed,
      checks,
      detail: truncate(detail),
      recordedAt: now(),
    };
    const log = attempts.byExercise.get(id) ?? [];
    log.push(evidence);
    attempts.byExercise.set(id, log);
    return { status: 'ok', value: structuredClone(evidence) };
  }

  function assess(id: string): ProfessionalSkillsOutcome<ProfessionalSkillsAssessment> {
    if (!validExerciseId(id)) return refused('invalid-input', `assess: unsafe exercise id "${String(id)}"`);
    const record = loadRecord(id);
    if (!record) return refused('no-exercise', `no professional-skills exercise "${id}"`);
    const log = attempts.byExercise.get(id) ?? [];
    const satisfied = new Set(log.filter((a) => a.passed).map((a) => a.stepId));
    const unavailableSteps: { stepId: string; reason: string }[] = [];
    const missingSteps: string[] = [];
    for (const step of record.steps) {
      if (satisfied.has(step.id)) continue;
      // Unavailable steps are unsatisfied (they appear in missingSteps)
      // and additionally listed with their reason — never silently
      // skipped from the assessment.
      missingSteps.push(step.id);
      const resolved = resolveStepRecord(record, step.id);
      if (typeof resolved !== 'string' && resolved.status === 'unavailable') {
        unavailableSteps.push({ stepId: step.id, reason: resolved.reason });
      }
    }
    return ok({
      exerciseId: id,
      complete: record.steps.every((s) => satisfied.has(s.id)),
      satisfiedSteps: record.steps.map((s) => s.id).filter((s) => satisfied.has(s)),
      missingSteps,
      unavailableSteps,
      attempts: structuredClone(log),
    });
  }

  function resetExercise(id: string): ProfessionalSkillsOutcome<boolean> {
    if (!validExerciseId(id)) return refused('invalid-input', `resetExercise: unsafe exercise id "${String(id)}"`);
    const record = loadRecord(id);
    if (!record) return refused('no-exercise', `no professional-skills exercise "${id}"`);
    try {
      const dir = resolve(record.scratchDir);
      const relToRoot = relative(root, dir);
      if (relToRoot.startsWith(`..${sep}`) || relToRoot === '..' || isAbsolute(relToRoot) || relToRoot === '') {
        return refused('outside-scratch', `resetExercise: exercise "${id}" is not inside the disposable scratch root`);
      }
      rmSync(dir, { recursive: true, force: true });
      options.store.delete(id);
      attempts.byExercise.delete(id);
      return ok(true);
    } catch (err) {
      return refused('invalid-input', `resetExercise failed: ${truncate(errText(err))}`);
    }
  }

  return { createExercise, getExercise, writeScratchFile, resolveStep, runStep, assess, resetExercise };
}

/** List scratch-relative file paths (bounded walk; presentation/debug aid). */
export function listScratchFiles(dir: string): string[] {
  const out: string[] = [];
  const walk = (current: string, prefix: string): void => {
    let entries: string[];
    try {
      entries = readdirSync(current).sort();
    } catch {
      return;
    }
    for (const name of entries) {
      const rel = prefix === '' ? name : `${prefix}/${name}`;
      const full = join(current, name);
      try {
        if (statSync(full).isDirectory()) walk(full, rel);
        else out.push(rel);
      } catch {
        // Skip unreadable entries; the lab never fabricates a listing.
      }
    }
  };
  walk(dir, '');
  return out;
}
