// Specialist activation (DW-025; ADR-034, ADR-024, ADR-017, ADR-021,
// ADR-033; M7-04). A specialist adapter is a Kind 2 process plugin whose
// manifest declares a `specialist` block (category, provides, needsModel).
// This module matches a task's declared capability tags to approved,
// digest-re-verified adapters, starts them only for that task's lease,
// fences every call by (taskId, fencing token), and deactivates them when
// the lease ends. Approval is never re-decided here: the candidate set is
// exactly what plugin intake approved, re-verified via
// `verifyBeforeStart` (capability `plugin-intake`); nothing unapproved,
// revoked, digest-mismatched or model-ineligible is ever started, and
// there is no fallback past those gates. Other modules import only
// `index.ts`; Node built-ins only; no network calls; adapter outputs are
// data — redacted before any sink and never acted on as instructions.
import { readFileSync } from 'node:fs';
import type { EvidenceStore } from '../evidence/index.ts';
import type { Redactor } from '../log/index.ts';
import type { Candidate, EligibilityContext } from '../models/index.ts';
import { eligible } from '../models/index.ts';
import type { McpToolDescriptor, McpToolOutcome, PluginHost, RunningPlugin } from '../plugins/index.ts';
import { validateManifest } from '../plugins/index.ts';
import { startApprovedPlugin, verifyBeforeStart } from '../plugins/index.ts';
import type { Store } from '../store/index.ts';

export type SpecialistErrorCode =
  | 'NO_LEASE'
  | 'STALE_TOKEN'
  | 'ALREADY_ACTIVE'
  | 'NOT_ACTIVE'
  | 'TOOL_NOT_EXPOSED'
  | 'ABORTED_AT_LEASE_END'
  | 'UNKNOWN_TASK'
  | 'FILE_UNREADABLE';

/** Error thrown by the specialist activator; `code` is the stable refusal kind. */
export class SpecialistError extends Error {
  readonly code: SpecialistErrorCode;

  constructor(code: SpecialistErrorCode, message: string) {
    super(message);
    this.name = 'SpecialistError';
    this.code = code;
  }
}

/** One adapter activated for a task: its plugin name and exposed tool names. */
export interface ActiveSpecialist {
  plugin: string;
  tools: string[];
}

/**
 * One tool descriptor captured at activation (M7-04b): the metadata the
 * per-attempt MCP server lists for this task's worker. Structural mirror of
 * the plugin host's `McpToolDescriptor` plus the owning plugin, so the MCP
 * layer needs no second registration source.
 */
export interface SpecialistToolDescriptor {
  plugin: string;
  name: string;
  description?: string | undefined;
  inputSchema?: unknown;
}

/** Result of `activateSpecialists`. */
export interface SpecialistActivation {
  taskId: string;
  token: number;
  active: ActiveSpecialist[];
  missing: string[];
}

/** The specialist activator port. Open with `createSpecialistActivator`. */
export interface SpecialistActivator {
  /**
   * Match `needs` against approved, digest-re-verified specialist
   * adapters and start the selected ones for this task's live lease.
   * Throws `SpecialistError` when the task holds no live lease for
   * (owner, token), when the task does not exist, or when this lease
   * already has an activation.
   */
  activateSpecialists(input: {
    taskId: string;
    owner: string;
    token: number;
    needs: readonly string[];
  }): Promise<SpecialistActivation>;
  /**
   * Call one exposed tool of one active adapter. Throws `SpecialistError`
   * (`NO_LEASE`/`STALE_TOKEN`/`NOT_ACTIVE`/`TOOL_NOT_EXPOSED`) before the
   * adapter is touched when the fence, registration or tool does not
   * match. A call in flight when `deactivateAll` runs is rejected with
   * `ABORTED_AT_LEASE_END` and its late result is discarded.
   */
  callTool(input: {
    taskId: string;
    owner: string;
    token: number;
    plugin: string;
    tool: string;
    args?: Record<string, unknown>;
  }): Promise<McpToolOutcome>;
  /**
   * Record one adapter-produced file as evidence of the producing attempt.
   * The lease fence is asserted; textual kinds are redacted by the
   * evidence store before hashing. Returns the recorded evidence hash.
   */
  recordFileOutput(input: {
    taskId: string;
    owner: string;
    token: number;
    plugin: string;
    path: string;
    kind?: 'log' | 'har' | 'trace' | 'other';
  }): { sha256: string; attempt: number };
  /**
   * Deactivate every adapter activated for this task's lease: tool
   * registrations are removed first, in-flight calls aborted (late
   * results discarded, never evidence), then the adapters stopped.
   * When `owner`/`token` are given they must match a live activation;
   * omitting them is the lease-ended form (the lease may already be
   * gone) and still requires a recorded activation for the task.
   */
  deactivateAll(input: { taskId: string; owner?: string; token?: number }): Promise<void>;
  /** The activation recorded for one task, or `null`. */
  activationFor(taskId: string): SpecialistActivation | null;
  /**
   * The tool descriptors captured at activation for one task (M7-04b), in
   * activation order. Empty when the task has no live activation — the
   * per-attempt MCP listing reads this on every `tools/list`, so tools
   * disappear the moment the lease ends. Read-only; never starts anything.
   */
  toolDescriptorsFor(taskId: string): SpecialistToolDescriptor[];
}

/** Dependencies for `createSpecialistActivator`. */
export interface SpecialistActivatorOptions {
  store: Store;
  /** DevWeft data root; quarantine trees live under it (plugin intake). */
  dataRoot: string;
  /** Plugin host the adapters start through (sandbox-only starts). */
  host: PluginHost;
  /** Evidence store for adapter file outputs. */
  evidence: EvidenceStore;
  /** Shared redactor (ADR-033); defaults to a fresh one. */
  redactor?: Redactor;
  /**
   * Model-eligibility gate (ADR-021): when supplied, a candidate with
   * `needsModel: true` is usable only when this returns at least one
   * eligible model. When absent, `needsModel` candidates are refused
   * (fail closed — no model use without eligibility evidence).
   */
  eligibleModels?: (taskId: string) => readonly Candidate[];
  /** Eligibility context for the model gate; required with `eligibleModels`. */
  eligibilityContext?: EligibilityContext;
  /** Event actor for specialist events (default `controller`). */
  actor?: string;
}

const EVENT_ACTIVATED = 'specialist.activated';
const EVENT_DEACTIVATED = 'specialist.deactivated';
const EVENT_UNAVAILABLE = 'specialist.unavailable';

interface CandidateRow {
  intakeId: string;
  name: string;
  provides: readonly string[];
  needsModel: boolean;
}

interface LiveAdapter {
  plugin: string;
  running: RunningPlugin;
  tools: McpToolDescriptor[];
}

interface LiveActivation {
  taskId: string;
  owner: string;
  token: number;
  projectId: string;
  adapters: LiveAdapter[];
  // Task ids with a live activation, keyed `taskId:token`.
  generations: Map<string, number>;
}

let generationCounter = 0;

function leaseKey(taskId: string, token: number): string {
  return `${taskId}:${token}`;
}

/**
 * Create the specialist activator over one controller store, data root,
 * plugin host and evidence store (ADR-017 single writer: the controller
 * calls this; the store is only opened by `devweft serve`).
 */
export function createSpecialistActivator(options: SpecialistActivatorOptions): SpecialistActivator {
  const { store, dataRoot, host, evidence } = options;
  if (!options.store) throw new SpecialistError('UNKNOWN_TASK', 'createSpecialistActivator: store is required');
  if (!dataRoot) throw new SpecialistError('UNKNOWN_TASK', 'createSpecialistActivator: dataRoot is required');
  if (!host) throw new SpecialistError('UNKNOWN_TASK', 'createSpecialistActivator: host is required');
  if (!evidence) throw new SpecialistError('UNKNOWN_TASK', 'createSpecialistActivator: evidence is required');
  const actor = options.actor ?? 'controller';
  const redact = (value: unknown): string =>
    options.redactor ? options.redactor.redact(String(value)) : String(value);

  const liveByTask = new Map<string, LiveActivation>();

  function assertLiveLease(taskId: string, owner: string, token: number): { projectId: string } {
    const row = store.getTask(taskId);
    if (row === null) {
      throw new SpecialistError('UNKNOWN_TASK', `specialist: unknown task ${taskId}`);
    }
    const lease = store.currentLease(taskId);
    if (lease === null) {
      throw new SpecialistError('NO_LEASE', `specialist: task ${taskId} holds no live lease; nothing is activated before a lease`);
    }
    if (lease.owner !== owner || lease.token !== token) {
      throw new SpecialistError(
        'STALE_TOKEN',
        `specialist: stale fencing token for task ${taskId}: attempted ${token} by ${owner}, current ${lease.token} by ${lease.owner}`,
      );
    }
    return { projectId: row.projectId };
  }

  /**
   * Approved, digest-re-verified specialist candidates. Every plugin
   * intake is re-verified here (`verifyBeforeStart`): unapproved,
   * revoked, wrong-kind, invalid-manifest or digest-mismatched intakes
   * are excluded — their tags surface in `missing`, never a fallback.
   */
  function candidatesFor(taskId: string): CandidateRow[] {
    const out: CandidateRow[] = [];
    const seenNames = new Set<string>();
    for (const intake of store.listSkillIntakes()) {
      if (intake.kind !== 'plugin') continue;
      const check = verifyBeforeStart(store, { dataRoot, intakeId: intake.id, actor });
      if (!check.ok) continue;
      let manifestText: string;
      try {
        manifestText = readFileSync(`${intake.quarantinePath}/devweft-plugin.json`, 'utf8');
      } catch {
        continue;
      }
      let parsed: unknown;
      try {
        parsed = JSON.parse(manifestText) as unknown;
      } catch {
        continue;
      }
      const validation = validateManifest(parsed);
      if (!validation.ok) continue;
      const { specialist } = validation.manifest;
      if (specialist === undefined) continue;
      if (seenNames.has(validation.manifest.name)) continue;
      seenNames.add(validation.manifest.name);
      out.push({
        intakeId: intake.id,
        name: validation.manifest.name,
        provides: specialist.provides,
        needsModel: specialist.needsModel,
      });
      void taskId;
    }
    return out;
  }

  function modelGateOpen(taskId: string): boolean {
    if (options.eligibleModels === undefined || options.eligibilityContext === undefined) return false;
    const ctx = options.eligibilityContext;
    return options
      .eligibleModels(taskId)
      .some((candidate) => eligible(candidate, ctx).eligible);
  }

  async function activateSpecialists(input: {
    taskId: string;
    owner: string;
    token: number;
    needs: readonly string[];
  }): Promise<SpecialistActivation> {
    const { taskId, owner, token } = input;
    const { projectId } = assertLiveLease(taskId, owner, token);
    const key = leaseKey(taskId, token);
    if (liveByTask.has(taskId)) {
      throw new SpecialistError('ALREADY_ACTIVE', `specialist: task ${taskId} already has an active specialist activation for this lease`);
    }

    const needs = [...new Set(input.needs)].sort();
    const gateOpen = needs.length > 0 ? modelGateOpen(taskId) : false;
    const usable = candidatesFor(taskId).filter((c) => !c.needsModel || gateOpen);

    const covered = new Set<string>();
    const missing: string[] = [];
    const selected: CandidateRow[] = [];
    const selectedNames = new Set<string>();
    for (const tag of needs) {
      if (covered.has(tag)) continue;
      if (selected.some((s) => s.provides.includes(tag))) {
        covered.add(tag);
        continue;
      }
      const provider = usable
        .filter((c) => c.provides.includes(tag))
        .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))[0];
      if (provider === undefined) {
        missing.push(tag);
        continue;
      }
      if (!selectedNames.has(provider.name)) {
        selectedNames.add(provider.name);
        selected.push(provider);
      }
      covered.add(tag);
    }

    const adapters: LiveAdapter[] = [];
    const exposedTools = new Set<string>();
    const activeResult: ActiveSpecialist[] = [];
    // Start in selection order; a failed start moves that adapter's tags
    // to `missing` (in needs order) and never blocks the others.
    const noteStartFailure = (candidate: CandidateRow): void => {
      for (const tag of candidate.provides) {
        if (needs.includes(tag) && !missing.includes(tag)) missing.push(tag);
      }
    };
    for (const candidate of selected) {
      let running: RunningPlugin;
      try {
        running = await startApprovedPlugin(store, host, { dataRoot, intakeId: candidate.intakeId, actor });
      } catch {
        noteStartFailure(candidate);
        continue;
      }
      let descriptors: McpToolDescriptor[];
      try {
        descriptors = await running.listTools();
      } catch {
        await running.stop().catch(() => undefined);
        noteStartFailure(candidate);
        continue;
      }
      const tools: McpToolDescriptor[] = [];
      for (const descriptor of descriptors) {
        if (exposedTools.has(descriptor.name)) continue;
        exposedTools.add(descriptor.name);
        tools.push(descriptor);
      }
      adapters.push({ plugin: candidate.name, running, tools });
      activeResult.push({ plugin: candidate.name, tools: tools.map((t) => t.name) });
      for (const tag of candidate.provides) covered.add(tag);
    }
    missing.sort();

    const generation = ++generationCounter;
    const live: LiveActivation = {
      taskId,
      owner,
      token,
      projectId,
      adapters,
      generations: new Map([[key, generation]]),
    };
    if (adapters.length > 0) liveByTask.set(taskId, live);

    store.appendEvent({
      projectId,
      taskId,
      kind: EVENT_ACTIVATED,
      actor,
      payload: {
        token,
        active: activeResult.map((a) => ({ plugin: redact(a.plugin), tools: a.tools.map((t) => redact(t)) })),
        missing: missing.map((t) => redact(t)),
      },
    });
    if (missing.length > 0) {
      store.appendEvent({
        projectId,
        taskId,
        kind: EVENT_UNAVAILABLE,
        actor,
        payload: { token, missing: missing.map((t) => redact(t)), reason: 'capability unavailable' },
      });
    }
    return { taskId, token, active: activeResult, missing };
  }

  async function callTool(input: {
    taskId: string;
    owner: string;
    token: number;
    plugin: string;
    tool: string;
    args?: Record<string, unknown>;
  }): Promise<McpToolOutcome> {
    const { taskId, owner, token, plugin, tool } = input;
    // Fence first: a stale or foreign caller never reaches the adapter.
    assertLiveLease(taskId, owner, token);
    const live = liveByTask.get(taskId);
    if (live === undefined || live.token !== token || live.owner !== owner) {
      throw new SpecialistError('NOT_ACTIVE', `specialist: no active specialist activation for task ${taskId} under this lease`);
    }
    const adapter = live.adapters.find((a) => a.plugin === plugin);
    if (adapter === undefined) {
      throw new SpecialistError('NOT_ACTIVE', `specialist: plugin ${plugin} is not active for task ${taskId}`);
    }
    if (!adapter.tools.some((t) => t.name === tool)) {
      throw new SpecialistError('TOOL_NOT_EXPOSED', `specialist: tool ${tool} is not exposed by plugin ${plugin} for task ${taskId}`);
    }
    const key = leaseKey(taskId, token);
    const generation = live.generations.get(key) ?? -1;
    let outcome: McpToolOutcome;
    try {
      outcome = await adapter.running.callTool(tool, input.args ?? {});
    } catch (err) {
      // A rejection caused by stopping the adapter at lease end becomes the
      // abort refusal; genuine adapter errors propagate unchanged.
      const afterLive = liveByTask.get(taskId);
      const afterGeneration = afterLive?.generations.get(key);
      if (afterLive === undefined || afterGeneration !== generation || afterLive.token !== token) {
        throw new SpecialistError('ABORTED_AT_LEASE_END', `specialist: call to ${tool} for task ${taskId} aborted at lease end; late result discarded`);
      }
      throw err;
    }
    // Lease ended (or a new lease took over) while the call was in flight:
    // the late result is discarded — never accepted, never evidence.
    const afterLive = liveByTask.get(taskId);
    const afterGeneration = afterLive?.generations.get(key);
    if (afterLive === undefined || afterGeneration !== generation || afterLive.token !== token) {
      throw new SpecialistError('ABORTED_AT_LEASE_END', `specialist: call to ${tool} for task ${taskId} aborted at lease end; late result discarded`);
    }
    // Outputs are data (ADR-033/034): the host already redacts plugin
    // output, and this boundary redacts again so no sink downstream of the
    // activator can receive a raw secret whatever the host implementation.
    if (options.redactor !== undefined) {
      outcome = { ...outcome, text: redact(outcome.text) };
    }
    return outcome;
  }

  function recordFileOutput(input: {
    taskId: string;
    owner: string;
    token: number;
    plugin: string;
    path: string;
    kind?: 'log' | 'har' | 'trace' | 'other';
  }): { sha256: string; attempt: number } {
    const { taskId, owner, token, plugin } = input;
    assertLiveLease(taskId, owner, token);
    const live = liveByTask.get(taskId);
    if (live === undefined || live.token !== token || !live.adapters.some((a) => a.plugin === plugin)) {
      throw new SpecialistError('NOT_ACTIVE', `specialist: plugin ${plugin} is not active for task ${taskId}; no file output is recorded`);
    }
    let content: Buffer;
    try {
      content = readFileSync(input.path);
    } catch (err) {
      throw new SpecialistError('FILE_UNREADABLE', `specialist: adapter file output ${redact(input.path)} is unreadable: ${redact(err instanceof Error ? err.message : String(err))}`);
    }
    const attempt = store.openAttempt(taskId)?.attempt ?? store.getTask(taskId)?.attempt ?? 1;
    const recorded = evidence.record({
      taskId,
      attempt,
      kind: input.kind ?? 'other',
      content,
      engine: plugin,
      owner,
      token,
    });
    return { sha256: recorded.sha256, attempt };
  }

  async function deactivateAll(input: { taskId: string; owner?: string; token?: number }): Promise<void> {
    const { taskId } = input;
    const live = liveByTask.get(taskId);
    if (live === undefined) return;
    if (input.owner !== undefined || input.token !== undefined) {
      if (input.owner !== live.owner || input.token !== live.token) {
        throw new SpecialistError(
          'STALE_TOKEN',
          `specialist: stale fencing token for task ${taskId}: attempted ${input.token ?? 'none'} by ${input.owner ?? 'none'}, active ${live.token} by ${live.owner}`,
        );
      }
    }
    // 1. Remove tool registrations first: later calls fail as not active.
    liveByTask.delete(taskId);
    const key = leaseKey(taskId, live.token);
    live.generations.delete(key);
    // 2. Abort in-flight calls: stopping each adapter rejects its pending
    //    calls, and the generation check in `callTool` discards any late
    //    result — it is never accepted and never recorded as evidence.
    for (const adapter of live.adapters) {
      await adapter.running.stop().catch(() => undefined);
    }
    try {
      store.appendEvent({
        projectId: live.projectId,
        taskId,
        kind: EVENT_DEACTIVATED,
        actor,
        payload: {
          token: live.token,
          plugins: live.adapters.map((a) => redact(a.plugin)),
          tools: live.adapters.flatMap((a) => a.tools.map((t) => redact(t.name))),
        },
      });
    } catch { /* store closing during shutdown */ }
  }

  function activationFor(taskId: string): SpecialistActivation | null {
    const live = liveByTask.get(taskId);
    if (live === undefined) return null;
    return {
      taskId,
      token: live.token,
      active: live.adapters.map((a) => ({ plugin: a.plugin, tools: a.tools.map((t) => t.name) })),
      missing: [],
    };
  }

  function toolDescriptorsFor(taskId: string): SpecialistToolDescriptor[] {
    const live = liveByTask.get(taskId);
    if (live === undefined) return [];
    const out: SpecialistToolDescriptor[] = [];
    for (const adapter of live.adapters) {
      for (const descriptor of adapter.tools) {
        const entry: SpecialistToolDescriptor = { plugin: adapter.plugin, name: descriptor.name };
        if (descriptor.description !== undefined) entry.description = descriptor.description;
        if (descriptor.inputSchema !== undefined) entry.inputSchema = descriptor.inputSchema;
        out.push(entry);
      }
    }
    return out;
  }

  return { activateSpecialists, callTool, recordFileOutput, deactivateAll, activationFor, toolDescriptorsFor };
}
