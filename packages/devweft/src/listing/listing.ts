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

const DEFAULT_TIMEOUT_MS = 10_000;

function defaultRunner(binary: string, args: string[], options?: ListingRunOptions): Promise<ListingRunResult> {
  const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  return new Promise((resolvePromise) => {
    execFile(binary, args, { timeout: timeoutMs, shell: false, windowsHide: true }, (error, stdout, stderr) => {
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
  /** Per-call timeout in milliseconds. Default 10_000. */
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
 * OpenCode listing adapter: runs `opencode models` (no shell) with a 10 s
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
      // Windows: `opencode` may only exist as the `.cmd` shim (design, Platform differences).
      if (process.platform === 'win32' && /ENOENT|not found|spawn/i.test(message)) {
        try {
          result = await run('opencode.cmd');
        } catch (retryErr) {
          return { error: `opencode listing failed: ${retryErr instanceof Error ? retryErr.message : String(retryErr)}` };
        }
      } else {
        return { error: `opencode listing failed: ${message}` };
      }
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
