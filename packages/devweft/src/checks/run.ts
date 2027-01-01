// Run a project's confirmed checks in a task checkout (task-acceptance-gate 2.1).
// Each command runs through the sandbox backend, without network, with a
// throwaway HOME and package cache, a timeout, and a redacted output tail.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { SandboxBackend, SandboxLevel } from '../sandbox/index.ts';
import { createRedactor } from '../log/index.ts';

export interface CheckToRun {
  name: string;
  command: string[];
}

export interface CheckResult {
  name: string;
  /** Process exit code; null when it was killed, timed out or never started. */
  exitCode: number | null;
  outcome: 'passed' | 'failed' | 'timed-out' | 'not-started';
  ms: number;
  /** Last part of stdout+stderr, secrets redacted. */
  tail: string;
}

export interface RunChecksInput {
  checks: readonly CheckToRun[];
  cwd: string;
  timeoutMs: number;
  sandbox: SandboxBackend;
  /** Toolchain folders the check needs read-only (at L1 the home folder is hidden otherwise). */
  readOnlyPaths?: readonly string[];
  /** Sandbox levels to try, strongest first; the first available is used. */
  preferredLevels?: readonly SandboxLevel[];
  now?: () => number;
}

const TAIL_BYTES = 8 * 1024;

export async function runChecks(input: RunChecksInput): Promise<{ passed: boolean; level: SandboxLevel | null; results: CheckResult[] }> {
  const now = input.now ?? Date.now;
  const levels = await input.sandbox.levels();
  const wanted = input.preferredLevels ?? ['L1', 'L0'];
  const level = wanted.find((l) => levels.some((x) => x.level === l && x.available)) ?? null;
  const redactor = createRedactor();
  const results: CheckResult[] = [];
  for (const check of input.checks) {
    const started = now();
    if (level === null) {
      results.push({ name: check.name, exitCode: null, outcome: 'not-started', ms: 0, tail: 'no sandbox level is available on this machine' });
      continue;
    }
    const home = mkdtempSync(join(tmpdir(), 'devweft-check-'));
    try {
      results.push(await runOne(input, check, level, home, started, now, redactor.redact));
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  }
  return { passed: results.length > 0 && results.every((r) => r.outcome === 'passed'), level, results };
}

async function runOne(
  input: RunChecksInput,
  check: CheckToRun,
  level: SandboxLevel,
  home: string,
  started: number,
  now: () => number,
  redact: (text: string) => string,
): Promise<CheckResult> {
  const [command, ...args] = check.command;
  if (command === undefined) return { name: check.name, exitCode: null, outcome: 'not-started', ms: 0, tail: 'empty command' };
  let handle;
  try {
    handle = await input.sandbox.run({
      command,
      args,
      cwd: input.cwd,
      writablePaths: [input.cwd, home],
      readOnlyPaths: [...(input.readOnlyPaths ?? [])],
      network: false,
      // PATH from the host so `npm`, `pytest` and friends resolve; unbound folders stay invisible in the sandbox.
      env: { PATH: process.env.PATH ?? '/usr/bin:/bin', HOME: home, npm_config_cache: join(home, 'npm'), XDG_CACHE_HOME: join(home, 'cache'), CI: '1' },
    }, level);
  } catch (err) {
    return { name: check.name, exitCode: null, outcome: 'not-started', ms: now() - started, tail: redact(err instanceof Error ? err.message : String(err)) };
  }
  let output = '';
  const collect = async (stream: NodeJS.ReadableStream | null): Promise<void> => {
    if (stream === null) return;
    try {
      for await (const chunk of stream as AsyncIterable<Buffer | string>) {
        output += typeof chunk === 'string' ? chunk : chunk.toString('utf8');
        // Keep memory bounded: only the tail is ever reported.
        if (output.length > TAIL_BYTES * 4) output = output.slice(-TAIL_BYTES * 2);
      }
    } catch {
      // A stream error never invents output; the exit code still decides.
    }
  };
  const collecting = Promise.all([collect(handle.stdout), collect(handle.stderr)]);
  let timer: NodeJS.Timeout | undefined;
  const raced = await Promise.race([
    handle.exit.then((exit) => ({ timedOut: false as const, exit })),
    new Promise<{ timedOut: true }>((resolve) => { timer = setTimeout(() => resolve({ timedOut: true }), input.timeoutMs); }),
  ]);
  if (timer !== undefined) clearTimeout(timer);
  if (raced.timedOut) await handle.stop().catch(() => undefined);
  await Promise.race([collecting, new Promise((r) => setTimeout(r, 1_000).unref())]);
  const tail = redact(output.slice(-TAIL_BYTES));
  const ms = now() - started;
  if (raced.timedOut) return { name: check.name, exitCode: null, outcome: 'timed-out', ms, tail };
  if (raced.exit.reason === 'sandbox-unavailable') return { name: check.name, exitCode: null, outcome: 'not-started', ms, tail: tail || 'sandbox unavailable' };
  const code = raced.exit.code;
  return { name: check.name, exitCode: code, outcome: code === 0 ? 'passed' : 'failed', ms, tail };
}

/** The text a worker sees for a failed run: failing checks with exit codes and output tails. */
export function failureReport(results: readonly CheckResult[], maxTail = 2_000): string {
  return results
    .filter((r) => r.outcome !== 'passed')
    .map((r) => {
      const what = r.outcome === 'timed-out' ? 'timed out' : r.outcome === 'not-started' ? 'did not start' : `exit ${r.exitCode}`;
      const tail = r.tail.trim().slice(-maxTail);
      return tail === '' ? `${r.name}: ${what}` : `${r.name}: ${what}\n${tail}`;
    })
    .join('\n\n');
}
