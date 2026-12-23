// The `agent-manager` ExecutionBackend adapter (M2-07, ADR-038 §2). Starts
// each leased attempt as a visible Agent Manager session through the installed
// `agent-manager` CLI (`spawn --json`), maps session state to ExecutionExit
// reasons, and stops through `kill` then `archive` on only the session this
// adapter created. Isolation is labelled `runner-native` — never L0/L1 — and
// the worker environment is NOT cleared by DevWeft (Agent Manager owns the
// pane); that is recorded in the handle detail and the log. Node built-ins
// only; the only process spawns are this CLI's own calls, argument arrays, no
// shell. Only this module may call the CLI (living worker-execution spec).
import { execFile, spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { eligible } from '../../models/index.ts';
import type { Logger } from '../../log/index.ts';
import type { Controller } from '../../controller/index.ts';
import type {
  AgentCliDefinition,
  ExecutionBackend,
  ExecutionExit,
  ExecutionHandle,
  ExecutionExitReason,
  StartInput,
  StopReason,
  VersionCheckResult,
} from '../index.ts';
import { StartRefusedError, parseVersionOutput, versionInRange } from '../index.ts';

/** Tested Agent Manager range (installed and verified: 0.50.0, Apache-2.0). */
export const AM_TESTED_RANGE = '>=0.50.0 <0.51.0';

/** Isolation label for sessions Agent Manager starts itself (ADR-038 §4). */
export const RUNNER_NATIVE_LABEL = 'runner-native';

export interface AgentManagerCliResult {
  code: number;
  stdout: string;
  stderr: string;
}

/**
 * Runs one `agent-manager` CLI invocation. Injectable so tests never call the
 * real CLI; the default runs the installed binary with an argument array.
 */
export type AgentManagerCliRunner = (args: string[]) => Promise<AgentManagerCliResult>;

export interface AgentManagerBackendOptions {
  controller: Controller;
  logger: Logger;
  /** CLI runner; default spawns the installed `agent-manager` binary. */
  runner?: AgentManagerCliRunner;
  /** Session-state poll interval. Default 500 ms. */
  pollMs?: number;
  /** Ordinary account variables keyed by account id (redactor/seam parity). */
  accountEnv?: Record<string, Record<string, string>>;
  /** Secret account variables; only selected-account values ≥8 chars are redacted. */
  secretEnv?: Record<string, Record<string, string>>;
  /** Timeout for one CLI call. Default 30 s. */
  callTimeoutMs?: number;
}

/** Shipped definition: the installed `agent-manager` CLI behind this adapter only. */
export function agentManagerDefinition(): AgentCliDefinition {
  return {
    id: 'agent-manager',
    command: 'agent-manager',
    // The adapter never builds a headless agent invocation; Agent Manager
    // builds each CLI's launch command itself (ADR-038). buildArgs exists to
    // satisfy the shared definition shape and is never used for spawning.
    buildArgs: () => [],
    versionArgs: ['--version'],
    versionOutput: parseVersionOutput,
    testedRange: AM_TESTED_RANGE,
    // M8-06 (#80): the CLI's own config folder, so `doctor` can name
    // the home paths L1 would expose for this definition. The adapter
    // itself is runner-native and never runs inside the sandbox.
    homeFolders: [{ base: 'config', rel: 'agent-manager', access: 'read-only' }],
  };
}

function defaultRunner(callTimeoutMs: number): AgentManagerCliRunner {
  return (args) =>
    new Promise((resolve) => {
      execFile(
        'agent-manager',
        args,
        { timeout: callTimeoutMs, maxBuffer: 4 * 1024 * 1024 },
        (error, stdout, stderr) => {
          const code =
            error && typeof (error as { code?: unknown }).code === 'number'
              ? ((error as { code: number }).code as number)
              : error
                ? 1
                : 0;
          resolve({ code, stdout: String(stdout ?? ''), stderr: String(stderr ?? '') });
        },
      );
    });
}

interface AmSessionRow {
  id?: string;
  status?: string;
  running?: boolean;
  archived?: boolean;
}

function parseSpawnResult(stdout: string): { sessionId: string } {
  const trimmed = stdout.trim();
  const jsonStart = trimmed.indexOf('{');
  if (jsonStart < 0) throw new Error('agent-manager spawn returned no JSON result');
  const parsed = JSON.parse(trimmed.slice(jsonStart)) as { session?: AmSessionRow } | AmSessionRow;
  const row: AmSessionRow =
    parsed && typeof parsed === 'object' && 'session' in parsed && parsed.session
      ? (parsed.session as AmSessionRow)
      : (parsed as AmSessionRow);
  if (!row || typeof row.id !== 'string' || row.id === '') {
    throw new Error('agent-manager spawn result carried no session id');
  }
  return { sessionId: row.id };
}

function parseSessions(stdout: string): AmSessionRow[] {
  const trimmed = stdout.trim();
  const jsonStart = trimmed.indexOf('[');
  if (jsonStart < 0) return [];
  const parsed = JSON.parse(trimmed.slice(jsonStart)) as unknown;
  return Array.isArray(parsed) ? (parsed as AmSessionRow[]) : [];
}

/**
 * Write the per-checkout `opencode.json` MCP registration — the same shape
 * the `process` adapter passes in OPENCODE_CONFIG_CONTENT (task id, owner,
 * fencing token, checkout path; never the socket/capability, never a
 * database path, never global config).
 */
function writeCheckoutMcpConfig(input: StartInput): void {
  if (!input.mcpServerPath) return;
  const devweft = {
    type: 'local',
    // Launch argv (execPath first) — see mcpLaunchCommand.
    command: [...input.mcpServerPath],
    enabled: true,
    environment: {
      DEVWEFT_TASK_ID: input.taskId,
      DEVWEFT_OWNER: input.lease.owner,
      DEVWEFT_FENCING_TOKEN: String(input.lease.token),
      DEVWEFT_CHECKOUT_PATH: input.checkout.path,
    },
  };
  // ORC-14: Agent Manager starts OpenCode in its own session, so no env var
  // reaches it and the registration must be a file. A project's own
  // opencode.json is kept (merged, not replaced), and when it is tracked
  // git is told to ignore the local change (skip-worktree), so the worker's
  // `git add -A` can never commit local paths or the fencing token.
  const file = join(input.checkout.path, 'opencode.json');
  let cfg: Record<string, unknown> = {};
  if (existsSync(file)) {
    try {
      const parsed = JSON.parse(readFileSync(file, 'utf8')) as unknown;
      if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) cfg = parsed as Record<string, unknown>;
    } catch { /* unparsable project file: replaced locally, still never committed */ }
  }
  const mcp = cfg.mcp !== null && typeof cfg.mcp === 'object' && !Array.isArray(cfg.mcp) ? cfg.mcp as Record<string, unknown> : {};
  cfg = { ...cfg, mcp: { ...mcp, devweft } };
  writeFileSync(file, JSON.stringify(cfg, null, 2) + '\n', 'utf8');
  if (!existsSync(join(input.checkout.path, '.git'))) return;
  const tracked = spawnSync('git', ['-C', input.checkout.path, 'ls-files', '--error-unmatch', 'opencode.json'], { stdio: 'ignore' }).status === 0;
  if (tracked) {
    spawnSync('git', ['-C', input.checkout.path, 'update-index', '--skip-worktree', 'opencode.json'], { stdio: 'ignore' });
    return;
  }
  const exclude = join(input.checkout.path, '.git', 'info', 'exclude');
  mkdirSync(dirname(exclude), { recursive: true });
  const current = existsSync(exclude) ? readFileSync(exclude, 'utf8') : '';
  if (!current.split('\n').includes('/opencode.json')) appendFileSync(exclude, '/opencode.json\n');
}

interface LiveAm {
  exec: ExecutionHandle;
  sessionId: string;
  stopReason: StopReason | null;
  pollTimer: ReturnType<typeof setInterval>;
  settle: (exit: ExecutionExit) => void;
  settled: boolean;
}

export function createAgentManagerExecutionBackend(
  options: AgentManagerBackendOptions,
): ExecutionBackend {
  const { controller, logger } = options;
  const defs = [agentManagerDefinition()];
  const run = options.runner ?? defaultRunner(options.callTimeoutMs ?? 30_000);
  const pollMs = options.pollMs ?? 500;
  const live = new Map<ExecutionHandle, LiveAm>();

  async function probeVersion(): Promise<{ found: string | null; unavailable?: string }> {
    let result: AgentManagerCliResult;
    try {
      result = await run(['--version']);
    } catch (err) {
      return { found: null, unavailable: `agent-manager CLI not found: ${err instanceof Error ? err.message : String(err)}` };
    }
    if (result.code !== 0) {
      const detail = (result.stderr || result.stdout).trim();
      const found = parseVersionOutput(result.stdout);
      // A missing binary surfaces as a non-zero execFile code with no
      // parsable version: that is the clear "not found" unavailable reason.
      if (found === null) {
        return { found: null, unavailable: 'agent-manager CLI not found' };
      }
      return { found, unavailable: detail };
    }
    const found = parseVersionOutput(result.stdout);
    if (found === null) return { found: null, unavailable: 'agent-manager CLI version unparsable' };
    return { found };
  }

  async function versionCheck(): Promise<VersionCheckResult> {
    const probe = await probeVersion();
    const inRange = probe.found !== null && versionInRange(probe.found, AM_TESTED_RANGE);
    return {
      definitionId: 'agent-manager',
      foundVersion: probe.found,
      inRange,
      available: inRange,
      detail: inRange
        ? `agent-manager ${probe.found} in tested range ${AM_TESTED_RANGE}`
        : probe.unavailable ??
          `agent-manager ${probe.found ?? '(not found or unparsable)'} outside tested range ${AM_TESTED_RANGE}`,
    };
  }

  async function start(input: StartInput): Promise<ExecutionHandle> {
    // (0) Isolation policy: runner-native sessions are never L0/L1; a start
    // that requires L1/L2 refuses before any CLI call (living spec).
    if (input.level === 'L1' || input.level === 'L2') {
      throw new StartRefusedError(
        `agent-manager adapter runs ${RUNNER_NATIVE_LABEL} sessions and cannot satisfy required isolation level ${input.level}; refusing to start`,
      );
    }

    // (1) Eligibility gate — identical to the process adapter's.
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

    // (2) Version gate: absent or out-of-range CLI refuses with a clear
    // unavailable reason; no session is spawned and nothing crashes.
    const check = await versionCheck();
    if (!check.inRange) {
      throw new StartRefusedError(
        check.available ? check.detail : `agent-manager unavailable: ${check.detail}`,
        check.foundVersion ?? undefined,
      );
    }

    // (3) Fenced lease gate: stale token propagates; no CLI spawn happens.
    controller.markRunning(input.taskId, input.lease.owner, input.lease.token);
    const attempt = Math.max(1, controller.getTask(input.taskId)?.attempt ?? 1);
    const model = `${input.candidate.provider}/${input.candidate.model}`;

    // (4) Redactor parity: only the selected account's secret values
    // (length ≥ 8) are registered — never ordinary account variables.
    const accountId = input.candidate.account?.id;
    const secretVars = accountId !== undefined ? options.secretEnv?.[accountId] : undefined;
    if (secretVars) {
      for (const v of Object.values(secretVars)) {
        if (v.length >= 8) logger.registerSecret(v);
      }
    }

    // (5) Per-checkout MCP registration before spawn, so the visible session
    // inherits the same task-tool wiring (env identity rides in the worker,
    // per M1-12; the capability/socket never enter this file).
    writeCheckoutMcpConfig(input);

    // (6) Spawn the visible session. DevWeft owns the checkout — never
    // Agent Manager's `--worktree` (ADR-038).
    const prompt = input.prompt ?? `Work on task ${input.taskId}`;
    const sessionName = `devweft-${input.taskId}-${attempt}`;
    const spawnArgs = [
      'spawn',
      '--tool', 'opencode',
      '--model', model,
      '--directory', input.checkout.path,
      '--name', sessionName,
      '--prompt', prompt,
      '--json',
    ];
    let spawnResult: AgentManagerCliResult;
    try {
      spawnResult = await run(spawnArgs);
    } catch (err) {
      throw new StartRefusedError(
        `agent-manager spawn failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
    if (spawnResult.code !== 0) {
      const detail = (spawnResult.stderr || spawnResult.stdout).trim();
      throw new StartRefusedError(`agent-manager spawn failed (${spawnResult.code}): ${detail}`);
    }
    let sessionId: string;
    try {
      sessionId = parseSpawnResult(spawnResult.stdout).sessionId;
    } catch (err) {
      throw new StartRefusedError(
        `agent-manager spawn result unusable: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    logger.log('info', 'execution', 'agent-manager session spawned', {
      task: input.taskId,
      attempt,
      session: sessionId,
      name: sessionName,
      environment: 'not cleared by DevWeft (runner-native)',
    });

    // (7) Poll session state; `stop` resolves the same exit promise with
    // `killed` + the stop reason, so mapping lives in exactly one place.
    let resolveTaskComplete!: (v: boolean) => void;
    const taskComplete = new Promise<boolean>((r) => { resolveTaskComplete = r; });
    let resolveCheckpoints!: (v: number) => void;
    const checkpoints = new Promise<number>((r) => { resolveCheckpoints = r; });

    let resolveExit!: (exit: ExecutionExit) => void;
    const exitPromise = new Promise<ExecutionExit>((r) => { resolveExit = r; });

    const detail = `${RUNNER_NATIVE_LABEL} session ${sessionName} (${sessionId}); environment not cleared by DevWeft`;
    const rec: LiveAm = {
      exec: undefined as unknown as ExecutionHandle,
      sessionId,
      stopReason: null,
      pollTimer: undefined as unknown as ReturnType<typeof setInterval>,
      settle: (exit) => {
        if (rec.settled) return;
        rec.settled = true;
        clearInterval(rec.pollTimer);
        clearInterval(pollInterval);
        resolveTaskComplete(exit.reason === 'completed' && controller.getTask(input.taskId)?.status === 'awaiting-review');
        resolveCheckpoints(0);
        live.delete(handle);
        resolveExit(exit);
      },
      settled: false,
    };

    const handle: ExecutionHandle = {
      // No process pid: Agent Manager owns the pane process. `level` echoes
      // the request type; `label` carries the isolation truth (runner-native).
      level: input.level,
      label: RUNNER_NATIVE_LABEL,
      taskId: input.taskId,
      attempt,
      exit: exitPromise,
      onOutput() {
        // Visible sessions are observed in Agent Manager's pane, not through
        // DevWeft's log stream (design D3). A listener must never kill work.
      },
      taskComplete,
      checkpoints,
    };
    rec.exec = handle;
    live.set(handle, rec);

    const finishWith = (reason: ExecutionExitReason): void => {
      const exit: ExecutionExit = {
        code: reason === 'completed' ? 0 : 1,
        signal: null,
        reason,
        level: input.level,
        detail,
      };
      if (reason === 'killed' && rec.stopReason !== null) exit.stopReason = rec.stopReason;
      rec.settle(exit);
    };

    const pollInterval = setInterval(() => {
      try {
        if (controller.getTask(input.taskId)?.status === 'awaiting-review') resolveTaskComplete(true);
      } catch { /* store read race at exit; ignore */ }
    }, 100);
    pollInterval.unref?.();

    const poll = async (): Promise<void> => {
      if (rec.settled) return;
      let result: AgentManagerCliResult;
      try {
        result = await run(['sessions', '--json']);
      } catch {
        return; // transient CLI failure: keep polling bounded by stop/exit
      }
      if (rec.settled) return;
      let rows: AmSessionRow[];
      try {
        rows = parseSessions(result.stdout);
      } catch {
        return;
      }
      const row = rows.find((r) => r.id === sessionId);
      if (rec.stopReason !== null) {
        // Once stopping, only a still-running row keeps us waiting.
        if (!row || row.running === false) finishWith('killed');
        return;
      }
      if (!row) {
        finishWith('crashed');
        return;
      }
      // Order matters: a dead row also reports running:false, so the dead
      // check must win over the generic not-running check.
      if (row.status === 'dead') finishWith('crashed');
      else if (row.status === 'finished' || row.running === false) finishWith('completed');
    };

    rec.pollTimer = setInterval(() => { void poll(); }, pollMs);
    rec.pollTimer.unref?.();
    void poll();

    return handle;
  }

  async function stop(handle: ExecutionHandle, reason: StopReason): Promise<void> {
    const rec = live.get(handle);
    if (!rec) return; // already exited: idempotent no-op
    if (rec.stopReason === null) rec.stopReason = reason;
    // Kill then archive — only the exact session id this adapter created.
    // Best-effort: a session that already finished archives without error.
    try {
      await run(['kill', rec.sessionId, '--json']);
    } catch { /* already gone */ }
    try {
      await run(['archive', rec.sessionId, '--json']);
    } catch { /* already gone */ }
    if (!rec.settled) {
      rec.settle({
        code: 1,
        signal: null,
        reason: 'killed',
        stopReason: rec.stopReason,
        level: handle.level,
        detail: handle.label,
      });
    }
  }

  return {
    start,
    stop,
    versionCheck,
    definitions: () => [...defs],
  };
}
