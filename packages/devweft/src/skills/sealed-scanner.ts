// Sealed SkillSpector adapter (ADR-022, ADR-024, DW-023; M3-04): runs
// `scan --no-llm --format json --fail-on-incomplete` inside the L2 sealed
// sandbox via `SandboxBackend.run(spec, 'L2')` — network disabled, empty
// environment (no provider credentials), no LLM stage, no model call. The
// L2 backend is implemented (M8-01); when it is unavailable on the host
// the run resolves `sandbox-unavailable` and is recorded incomplete —
// never clean. Most tests stub the backend; one runs the real backend
// with a fake scanner command.
import type { SandboxBackend } from '../sandbox/index.ts';
import { SkillsError } from './types.ts';
import type { ScanOutcome, SkillScannerPort } from './types.ts';
import { normaliseJsonFindings } from './scanners.ts';

/** Default scanner name recorded on every sealed run (ADR-024). */
export const SEALED_SCANNER_NAME = 'skillspector';

/** Options for `createSkillSpectorScanner`. */
export interface SealedScannerOptions {
  /** Absolute path/name of the scanner binary (no PATH probing, no installs). */
  command: string;
  /** Recorded scanner version, when known. */
  version?: string | null;
  /** CPU-time budget for the sealed run, seconds (default 300). */
  cpuSeconds?: number;
  /** Memory budget for the sealed run, bytes (default 2 GiB). */
  memoryMaxBytes?: number;
}

/** Read a sandbox handle's stdout to completion (the execution port pattern). */
function readStdout(handleStdout: NodeJS.ReadableStream | null): Promise<string> {
  if (handleStdout === null) return Promise.resolve('');
  return new Promise((resolvePromise) => {
    let out = '';
    handleStdout.on('data', (chunk: Buffer | string) => {
      out += chunk.toString();
    });
    handleStdout.on('end', () => resolvePromise(out));
    handleStdout.on('error', () => resolvePromise(out));
  });
}

/**
 * Create the sealed SkillSpector `SkillScannerPort` (ADR-024). `scan`:
 *  - builds `SandboxSpec { command, args: [scan, --no-llm, --format, json,
 *    --fail-on-incomplete, <quarantinePath>], network: false, env: {},
 *    readOnlyPaths: [<quarantinePath>] }` and calls `backend.run(spec, 'L2')`;
 *  - maps a non-completed exit, missing output, or unparsable stdout to
 *    `{ completed: false, findings: [] }` — an unavailable/crashed/refused
 *    run is incomplete, never clean (DW-022);
 *  - maps parseable JSON stdout to normalised findings, `completed: true`.
 * A rejected `run()` (backend failure) also yields incomplete.
 */
export function createSkillSpectorScanner(backend: SandboxBackend, options: SealedScannerOptions): SkillScannerPort {
  if (!options.command || !options.command.trim()) {
    throw new SkillsError('createSkillSpectorScanner: command is required');
  }
  const version = options.version ?? null;
  return {
    name: SEALED_SCANNER_NAME,
    version,
    async scan(quarantinePath: string): Promise<ScanOutcome> {
      const incomplete: ScanOutcome = {
        scanner: SEALED_SCANNER_NAME,
        scannerVersion: version,
        completed: false,
        findings: [],
      };
      let handle;
      try {
        handle = await backend.run(
          {
            command: options.command,
            args: ['scan', '--no-llm', '--format', 'json', '--fail-on-incomplete', quarantinePath],
            network: false,
            env: {},
            readOnlyPaths: [quarantinePath],
            limits: {
              cpuSeconds: options.cpuSeconds ?? 300,
              memoryMaxBytes: options.memoryMaxBytes ?? 2 * 1024 * 1024 * 1024,
            },
          },
          'L2',
        );
      } catch {
        return incomplete;
      }
      const stdoutPromise = readStdout(handle.stdout);
      const exit = await handle.exit;
      const stdout = await stdoutPromise;
      if (exit.reason !== 'completed') return incomplete;
      let findings;
      try {
        findings = normaliseJsonFindings(stdout);
      } catch {
        return incomplete;
      }
      return {
        scanner: SEALED_SCANNER_NAME,
        scannerVersion: version,
        completed: true,
        findings,
      };
    },
  };
}
