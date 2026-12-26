// Live-listing port (ADR-021; DW-005, DW-011; M2-08a): the provider model
// list a native agent currently publishes, read-only and offline-tolerant.
// The runner's own `opencode models` output is the default source; tests
// inject the runner. A failure contributes nothing and is reported as an
// error result — never as an empty-but-successful list.

import { execFile } from 'node:child_process';

/** Result of one listing call: models listed, or the reason nothing was listed. */
export type ListingResult =
  | { models: string[]; source: 'runner' | 'gateway' }
  | { error: string };

/** A listing source: the model ids (`provider/model`) currently listed. */
export type ListingSource = () => Promise<ListingResult>;

/** One runner invocation result (argv array, no shell), mirroring `GitRunner`. */
export interface ListingRunResult {
  status: number;
  stdout: string;
  stderr: string;
}

export interface ListingRunOptions {
  timeoutMs?: number;
}

/** Injectable runner; the default spawns the binary with an argument array and no shell. */
export type ListingRunner = (binary: string, args: string[], options?: ListingRunOptions) => Promise<ListingRunResult>;

// Windows OpenCode v2.x runs a background service; the first `opencode models`
// call can wait ~20 s while that service initializes a workspace and its MCP
// servers (observed 23.5 s on a cold workspace), then later calls take <1 s.
// 10 s cut that first call off (exit 124) and dropped runner listing evidence.
// 30 s matches discovery's 20 s probe with margin for the cold start.
const DEFAULT_TIMEOUT_MS = 30_000;

function defaultRunner(binary: string, args: string[], options?: ListingRunOptions): Promise<ListingRunResult> {
  const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  // On Windows invoke cmd.exe explicitly with an argv array (shell: false) so
  // PATHEXT resolves .cmd shims cleanly without triggering Node DEP0190 (WIN-06).
  const file = process.platform === 'win32' ? 'cmd.exe' : binary;
  const argv = process.platform === 'win32' ? ['/d', '/s', '/c', binary, ...args] : args;
  return new Promise((resolvePromise) => {
    execFile(file, argv, { timeout: timeoutMs, windowsHide: true, shell: false }, (error, stdout, stderr) => {
      if (error) {
        const err = error as NodeJS.ErrnoException & { killed?: boolean; signal?: string };
        const status = typeof err.code === 'number' ? err.code : err.killed ? 124 : 1;
        const message = err.killed ? `timeout after ${timeoutMs}ms` : err.message;
        resolvePromise({ status, stdout: String(stdout ?? ''), stderr: String(stderr ?? '') + message });
        return;
      }
      resolvePromise({ status: 0, stdout: String(stdout ?? ''), stderr: String(stderr ?? '') });
    });
  });
}

export interface OpenCodeListingOptions {
  /** Binary on PATH. Default `opencode` (on Windows the adapter retries `opencode.cmd`). */
  binary?: string;
  /** Per-call timeout in milliseconds. Default 30_000 (covers a cold OpenCode service start on Windows). */
  timeoutMs?: number;
  /** Injectable runner for tests. Default: `execFile` with an argv array, no shell. */
  runner?: ListingRunner;
}

/**
 * Parse `opencode models` output: one `provider/model` per line. Any other
 * line (blank, banner, prose) is ignored, never treated as a model.
 */
export function parseModelLines(stdout: string): string[] {
  const models: string[] = [];
  for (const rawLine of stdout.split('\n')) {
    const line = rawLine.trim();
    if (line === '') continue;
    const slash = line.indexOf('/');
    if (slash <= 0 || slash === line.length - 1) continue;
    if (line.includes(' ')) continue;
    if (!models.includes(line)) models.push(line);
  }
  return models;
}

/**
 * OpenCode listing adapter: runs `opencode models` (no shell) with a 30 s
 * timeout and parses one `provider/model` per line. Timeout, non-zero exit
 * and malformed output each give an error result; nothing is listed.
 */
export function createOpenCodeListing(options?: OpenCodeListingOptions): ListingSource {
  const binary = options?.binary ?? 'opencode';
  const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const runner = options?.runner ?? defaultRunner;

  async function run(bin: string): Promise<ListingRunResult> {
    return runner(bin, ['models'], { timeoutMs });
  }

  return async (): Promise<ListingResult> => {
    let result: ListingRunResult;
    try {
      result = await run(binary);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return { error: `opencode listing failed: ${message}` };
    }
    if (result.status !== 0) {
      return { error: `opencode listing failed (exit ${result.status})` };
    }
    const models = parseModelLines(result.stdout);
    if (models.length === 0 && (result.stdout ?? '').trim() !== '') {
      return { error: 'opencode listing malformed: no provider/model lines' };
    }
    return { models, source: 'runner' };
  };
}
