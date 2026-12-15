// Registered mission check engines (DW-026; ADR-028; learning-paths design
// D1/D8, task 1.2). A chapter names checks by id; this module runs them on
// the learner's own project. Every effect goes through an injected seam —
// an argv command runner, an fs probe and an HTTP fetcher — so callers and
// tests stub all I/O: no shell is ever involved, git and the test runner get
// argument arrays, and `url-responds` hits the network only through the
// fetcher. Unknown ids and missing/unsafe params fail closed; a result
// always carries what was checked and why it failed. Node built-ins only.
import { execFileSync } from 'node:child_process';
import { statSync } from 'node:fs';
import { isAbsolute, resolve, sep } from 'node:path';
import { REGISTERED_CHECKS, type MissionCheckId } from './missions.ts';

/** One command invocation outcome (argv array, never a shell string). */
export interface CommandRunResult {
  status: number;
  stdout: string;
  stderr: string;
}

/** Options every seam invocation receives. */
export interface CommandRunOptions {
  cwd: string;
  timeoutMs: number;
}

/** Injectable argv command runner; defaults to `execFile` with no shell. */
export type CheckCommandRunner = (
  file: string,
  args: string[],
  options: CommandRunOptions,
) => CommandRunResult;

/** Injectable existence probe for an absolute local path. */
export type CheckFileProbe = (absolutePath: string) => boolean;

/** One HTTP response observation from the injected fetcher. */
export interface FetchedUrl {
  status: number;
}

/** Injectable URL fetcher for `url-responds`; sends no credentials. */
export type CheckUrlFetcher = (
  url: string,
  options: { timeoutMs: number },
) => Promise<FetchedUrl>;

/** Everything a check may inspect, handed in by the caller. */
export interface RegisteredCheckParams {
  /** openspec-valid: change name (kebab slug, nothing else). */
  change?: string | undefined;
  /** git-remote-has-commit: remote name; defaults to `origin`. */
  remote?: string | undefined;
  /** tests-pass: argv such as `['npm', 'test']`; never a shell string. */
  testCommand?: string[] | undefined;
  /** file-exists: path relative to the project directory. */
  path?: string | undefined;
  /** url-responds: http(s) URL the learner gave. */
  url?: string | undefined;
  /** learner-confirms: true only on the learner's explicit confirmation. */
  confirmed?: boolean | undefined;
}

/** The seams a check run is allowed to use. All are stubbable. */
export interface CheckRunContext {
  /** Learner's project directory; commands run here, files resolve here. */
  projectDir: string;
  runCommand: CheckCommandRunner;
  exists: CheckFileProbe;
  fetchUrl: CheckUrlFetcher;
  /** Per-command timeout in ms. Defaults to 30_000; must stay positive. */
  timeoutMs?: number | undefined;
  /** url-responds timeout in ms. Defaults to 10_000; must stay positive. */
  urlTimeoutMs?: number | undefined;
}

/** Why a check refused to pass (or to run) — closed set, stable for tests. */
export type CheckFailureReason =
  | 'unknown-check'
  | 'invalid-param'
  | 'missing-param'
  | 'path-escape'
  | 'runner-error'
  | 'validation-failed'
  | 'no-commit'
  | 'no-remote-commit'
  | 'tests-failed'
  | 'not-a-file'
  | 'url-bad-status'
  | 'url-unreachable'
  | 'not-confirmed';

/** One check outcome: what was checked, and why it failed when it did. */
export interface CheckResult {
  check: string;
  passed: boolean;
  reason: CheckFailureReason | null;
  detail: string;
}

/** Aggregate outcome of running a chapter's checks. */
export interface RegisteredChecksOutcome {
  /** True only when at least one check ran and every check passed. */
  passed: boolean;
  results: CheckResult[];
}

export const DEFAULT_CHECK_TIMEOUT_MS = 30_000;
export const DEFAULT_URL_TIMEOUT_MS = 10_000;

const SHA_RE = /^[0-9a-f]{7,64}$/i;
const CHANGE_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const REMOTE_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const MAX_OUTPUT_DETAIL = 2000;

function failed(check: string, reason: CheckFailureReason, detail: string): CheckResult {
  return { check, passed: false, reason, detail };
}

function passed(check: string, detail: string): CheckResult {
  return { check, passed: true, reason: null, detail };
}

function errText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/** Bounded tail of combined command output, for failure details. */
function outputTail(result: CommandRunResult): string {
  const combined = [result.stdout, result.stderr].filter(Boolean).join('\n').trim();
  if (combined.length === 0) return '(no output)';
  return combined.length > MAX_OUTPUT_DETAIL ? `…${combined.slice(-MAX_OUTPUT_DETAIL)}` : combined;
}

function positiveMs(value: number | undefined, fallback: number, what: string): number {
  if (value === undefined) return fallback;
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new RangeError(`check ${what} must be a positive number of milliseconds`);
  }
  return value;
}

function isRegisteredCheck(id: string): id is MissionCheckId {
  return (REGISTERED_CHECKS as readonly string[]).includes(id);
}

// --- default seams (used only when the caller injects nothing) ---------------

function defaultFileProbe(absolutePath: string): boolean {
  try {
    return statSync(absolutePath).isFile();
  } catch {
    return false;
  }
}

function defaultUrlFetcher(url: string, options: { timeoutMs: number }): Promise<FetchedUrl> {
  return fetch(url, {
    method: 'GET',
    redirect: 'follow',
    signal: AbortSignal.timeout(options.timeoutMs),
  }).then((res) => ({ status: res.status }));
}

// --- individual engines -------------------------------------------------------

function checkOpenspecValid(params: RegisteredCheckParams, ctx: CheckRunContext, timeoutMs: number): CheckResult {
  const check: MissionCheckId = 'openspec-valid';
  const change = params.change;
  if (change === undefined || change === '') {
    return failed(check, 'missing-param', 'openspec-valid needs a change name to validate');
  }
  if (!CHANGE_RE.test(change)) {
    return failed(check, 'invalid-param', `change "${change}" is not a valid OpenSpec change name`);
  }
  const result = runChecked(check, 'openspec', ['validate', change, '--strict'], ctx, timeoutMs);
  if (isCheckResult(result)) return result;
  if (result.status !== 0) {
    return failed(check, 'validation-failed', `openspec validate ${change} --strict failed: ${outputTail(result)}`);
  }
  return passed(check, `openspec change "${change}" is valid under strict validation`);
}

function checkGitHasCommit(ctx: CheckRunContext, timeoutMs: number): CheckResult {
  const check: MissionCheckId = 'git-has-commit';
  const result = runChecked(check, 'git', ['-C', ctx.projectDir, 'rev-parse', '--verify', 'HEAD'], ctx, timeoutMs);
  if (isCheckResult(result)) return result;
  const sha = result.stdout.trim();
  if (result.status !== 0 || !SHA_RE.test(sha)) {
    return failed(check, 'no-commit', `no commit at HEAD in ${ctx.projectDir}: ${outputTail(result)}`);
  }
  return passed(check, `HEAD is ${sha}`);
}

function checkGitRemoteHasCommit(params: RegisteredCheckParams, ctx: CheckRunContext, timeoutMs: number): CheckResult {
  const check: MissionCheckId = 'git-remote-has-commit';
  const remote = params.remote ?? 'origin';
  if (!REMOTE_RE.test(remote)) {
    return failed(check, 'invalid-param', `remote "${remote}" is not a valid git remote name`);
  }
  const result = runChecked(check, 'git', ['-C', ctx.projectDir, 'ls-remote', remote, 'HEAD'], ctx, timeoutMs);
  if (isCheckResult(result)) return result;
  const sha = result.stdout.trim().split(/\s+/)[0] ?? '';
  if (result.status !== 0 || !SHA_RE.test(sha)) {
    return failed(check, 'no-remote-commit', `remote "${remote}" has no HEAD commit: ${outputTail(result)}`);
  }
  return passed(check, `remote "${remote}" HEAD is ${sha}`);
}

function checkTestsPass(params: RegisteredCheckParams, ctx: CheckRunContext, timeoutMs: number): CheckResult {
  const check: MissionCheckId = 'tests-pass';
  const argv = params.testCommand;
  if (argv === undefined || argv.length === 0 || argv.some((a) => typeof a !== 'string' || a.trim() === '' || /\s/.test(a))) {
    return failed(check, 'missing-param', 'tests-pass needs a test command argv (e.g. ["npm", "test"]); a shell string is refused');
  }
  const [file, ...args] = argv as [string, ...string[]];
  const result = runChecked(check, file, args, ctx, timeoutMs);
  if (isCheckResult(result)) return result;
  if (result.status !== 0) {
    return failed(check, 'tests-failed', `test command "${argv.join(' ')}" failed: ${outputTail(result)}`);
  }
  return passed(check, `test command "${argv.join(' ')}" passed`);
}

/** Resolve a project-relative path; null when it escapes the project. */
function resolveInsideProject(projectDir: string, rel: string): string | null {
  if (rel.includes('\0') || isAbsolute(rel) || /^[A-Za-z]:/.test(rel) || rel.startsWith('\\\\')) return null;
  const root = resolve(projectDir);
  const abs = resolve(root, ...rel.split(/[\\/]+/).filter((s) => s !== '' && s !== '.'));
  if (abs !== root && !abs.startsWith(root + sep)) return null;
  return abs;
}

function checkFileExists(params: RegisteredCheckParams, ctx: CheckRunContext): CheckResult {
  const check: MissionCheckId = 'file-exists';
  const rel = params.path;
  if (rel === undefined || rel.trim() === '') {
    return failed(check, 'missing-param', 'file-exists needs a project-relative path');
  }
  const abs = resolveInsideProject(ctx.projectDir, rel);
  if (abs === null || abs === resolve(ctx.projectDir)) {
    return failed(check, 'path-escape', `path "${rel}" is not a file inside the project`);
  }
  let found: boolean;
  try {
    found = ctx.exists(abs);
  } catch (err) {
    return failed(check, 'runner-error', `file probe failed for "${rel}": ${errText(err)}`);
  }
  if (!found) return failed(check, 'not-a-file', `no file at ${rel} in ${ctx.projectDir}`);
  return passed(check, `file ${rel} exists in the project`);
}

async function checkUrlResponds(params: RegisteredCheckParams, ctx: CheckRunContext, timeoutMs: number): Promise<CheckResult> {
  const check: MissionCheckId = 'url-responds';
  const raw = params.url;
  if (raw === undefined || raw.trim() === '') {
    return failed(check, 'missing-param', 'url-responds needs a URL to check');
  }
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return failed(check, 'invalid-param', `url "${raw}" is not a valid URL`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return failed(check, 'invalid-param', `url scheme "${parsed.protocol}" is not http(s)`);
  }
  if (parsed.username !== '' || parsed.password !== '') {
    return failed(check, 'invalid-param', 'url-responds sends no credentials; remove userinfo from the URL');
  }
  try {
    const res = await ctx.fetchUrl(parsed.href, { timeoutMs });
    if (res.status >= 200 && res.status < 400) {
      return passed(check, `${parsed.href} responded with status ${res.status}`);
    }
    return failed(check, 'url-bad-status', `${parsed.href} responded with status ${res.status}`);
  } catch (err) {
    return failed(check, 'url-unreachable', `${parsed.href} did not respond: ${errText(err)}`);
  }
}

function checkLearnerConfirms(params: RegisteredCheckParams): CheckResult {
  const check: MissionCheckId = 'learner-confirms';
  if (params.confirmed === true) return passed(check, 'the learner confirmed this chapter');
  return failed(check, 'not-confirmed', 'the learner has not confirmed this chapter yet');
}

// --- runner plumbing -----------------------------------------------------------

/** Run one argv command; a seam throw becomes a runner-error result. */
function runChecked(
  check: MissionCheckId,
  file: string,
  args: string[],
  ctx: CheckRunContext,
  timeoutMs: number,
): CommandRunResult | CheckResult {
  try {
    return ctx.runCommand(file, args, { cwd: ctx.projectDir, timeoutMs });
  } catch (err) {
    return failed(check, 'runner-error', `command "${file} ${args.join(' ')}" could not run: ${errText(err)}`);
  }
}

// --- public entry points --------------------------------------------------------

/**
 * Run one registered check against the learner's project. Unknown ids and
 * bad params fail closed without touching any seam. Injected seams are
 * required by the type but defaulted when absent, so production callers may
 * pass a partial context; tests pass stubs.
 */
export async function runRegisteredCheck(
  checkId: string,
  params: RegisteredCheckParams,
  ctx: CheckRunContext,
): Promise<CheckResult> {
  if (!isRegisteredCheck(checkId)) {
    return failed(String(checkId), 'unknown-check', `check "${String(checkId)}" is not a registered engine check`);
  }
  if (typeof ctx.projectDir !== 'string' || ctx.projectDir.trim() === '') {
    return failed(checkId, 'invalid-param', 'a project directory is required to run checks');
  }
  const fullCtx: CheckRunContext = {
    projectDir: ctx.projectDir,
    runCommand: ctx.runCommand ?? defaultCommandRunner,
    exists: ctx.exists ?? defaultFileProbe,
    fetchUrl: ctx.fetchUrl ?? defaultUrlFetcher,
    timeoutMs: ctx.timeoutMs,
    urlTimeoutMs: ctx.urlTimeoutMs,
  };
  const timeoutMs = positiveMs(fullCtx.timeoutMs, DEFAULT_CHECK_TIMEOUT_MS, 'timeoutMs');
  const urlTimeoutMs = positiveMs(fullCtx.urlTimeoutMs, DEFAULT_URL_TIMEOUT_MS, 'urlTimeoutMs');
  switch (checkId) {
    case 'openspec-valid':
      return checkOpenspecValid(params, fullCtx, timeoutMs);
    case 'git-has-commit':
      return checkGitHasCommit(fullCtx, timeoutMs);
    case 'git-remote-has-commit':
      return checkGitRemoteHasCommit(params, fullCtx, timeoutMs);
    case 'tests-pass':
      return checkTestsPass(params, fullCtx, timeoutMs);
    case 'file-exists':
      return checkFileExists(params, fullCtx);
    case 'url-responds':
      return checkUrlResponds(params, fullCtx, urlTimeoutMs);
    case 'learner-confirms':
      return checkLearnerConfirms(params);
  }
}

/**
 * Run a chapter's checks in order. Passes only when at least one check ran
 * and every check passed; an empty list fails closed.
 */
export async function runRegisteredChecks(
  checkIds: readonly string[],
  params: RegisteredCheckParams,
  ctx: CheckRunContext,
): Promise<RegisteredChecksOutcome> {
  if (checkIds.length === 0) {
    return { passed: false, results: [] };
  }
  const results: CheckResult[] = [];
  for (const id of checkIds) {
    results.push(await runRegisteredCheck(id, params, ctx));
  }
  return { passed: results.every((r) => r.passed), results };
}

// --- default command runner -----------------------------------------------------

function isCheckResult(value: CommandRunResult | CheckResult): value is CheckResult {
  return 'passed' in value;
}

function defaultCommandRunner(file: string, args: string[], options: CommandRunOptions): CommandRunResult {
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
