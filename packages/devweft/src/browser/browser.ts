// Browser manager core (DW-016, DW-017, DW-023, DW-024; ADR-022, ADR-023,
// ADR-026): capability-routed browser engines for worker UI checks on
// loopback, with per-task isolation, a declared-origin allowlist and honest
// unsupported outcomes. This is the engine-independent core only: the
// BrowserEngine port is implemented by caller-supplied engines; there is no
// engine adapter, no dependency, no network and no child process here
// (engine adapters wait for OA-14). Other modules import only index.ts.
import type { CheckResult, CheckStatus, EvidenceStore } from '../evidence/index.ts';

/** Error for browser-manager validation and routing failures. */
export class BrowserManagerError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BrowserManagerError';
  }
}

/** Signal an engine crash mid-check (living spec: crash ends the attempt). */
export class EngineCrashError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EngineCrashError';
  }
}

/** Capabilities an engine may declare (living `browser-manager` spec, verbatim). */
export type BrowserCapability =
  | 'dom'
  | 'js'
  | 'forms'
  | 'routing'
  | 'cookies'
  | 'screenshot'
  | 'pdf'
  | 'layout'
  | 'crossBrowser';

const CAPABILITIES: ReadonlySet<string> = new Set([
  'dom', 'js', 'forms', 'routing', 'cookies', 'screenshot', 'pdf', 'layout', 'crossBrowser',
]);

/** Capabilities that only a full-fidelity engine may serve (design D3). */
export const FULL_FIDELITY_CAPABILITIES: ReadonlySet<BrowserCapability> = new Set([
  'screenshot',
  'pdf',
  'layout',
  'crossBrowser',
]);

/** Engine cost classes, cheapest first (selection order, design D2). */
export type EngineCostClass = 'light' | 'standard' | 'full';

/** Fidelity classes: a light DOM engine vs a full browser engine (design D3). */
export type EngineFidelity = 'light' | 'full';

/** A fresh per-task browser context: no cookies or storage shared (design D7). */
export interface BrowserContext {
  readonly taskId: string;
  readonly engineId: string;
  /** Set a cookie in this context's own jar (never shared with other tasks). */
  setCookie(origin: string, cookie: string): void;
  /** This context's cookies for an origin; '' when none were set here. */
  getCookies(origin: string): string;
  /**
   * Route a request through the origin allowlist (design D8): an undeclared
   * origin is 'aborted' before the engine sees it; a declared one is
   * 'allowed' and recorded by the engine.
   */
  route(url: string, method?: string): 'allowed' | 'aborted';
  /** Run the DOM-tier check against this context. Throws on engine error/crash. */
  runDomCheck(): Promise<void>;
  /** Run the visual/full-fidelity check against this context. Full engines only. */
  runVisualCheck(): Promise<void>;
  /** Delete this context and its temporary profile. Idempotent. */
  close(): void;
}

/**
 * The BrowserEngine port (ADR-026). An adapter (later task, after OA-14)
 * implements this over a real engine; the core never spawns or installs
 * anything. `binding` must be loopback — the registry refuses otherwise.
 */
export interface BrowserEngine {
  readonly id: string;
  /** Declared capabilities; routing never claims an undeclared one. */
  readonly capabilities: ReadonlySet<BrowserCapability>;
  readonly costClass: EngineCostClass;
  readonly fidelity: EngineFidelity;
  /** Bind address (host or host:port); loopback only, refused otherwise. */
  readonly binding: string;
  /**
   * Platforms this engine release/OS combination is verified on; a
   * capability is claimed for routing only where verified. Absent = verified
   * on the platform the engine was registered for (development fakes).
   */
  readonly verifiedPlatforms?: readonly NodeJS.Platform[];
  /** Create a fresh, isolated context for one task attempt. */
  newContext(taskId: string): BrowserContext;
}

/** One origin declared for a task; production needs explicit approval (D8). */
export interface OriginDeclaration {
  origin: string;
  production: boolean;
  /** Recorded explicit approval; required to allowlist a production origin. */
  approval: 'explicit' | null;
}

/** What kind of UI check a task needs (living spec). */
export type BrowserTaskKind = 'dom' | 'visual' | 'e2e';

/** A task's browser needs: capabilities required plus its declared origins. */
export interface BrowserTask {
  taskId: string;
  kind: BrowserTaskKind;
  needs: ReadonlySet<BrowserCapability>;
  origins: readonly OriginDeclaration[];
}

/** Selection input: the needs of one task (subset of BrowserTask). */
export interface SelectInput {
  taskId: string;
  kind: BrowserTaskKind;
  needs: ReadonlySet<BrowserCapability>;
}

/** What a worker receives for an acquired engine: only the loopback endpoint. */
export interface AcquiredEngine {
  taskId: string;
  engineId: string;
  /** Loopback endpoint URL (`http://127.0.0.1:<port>`); never non-loopback. */
  endpoint: string;
  context: BrowserContext;
}

/** Detection report (design D9): reports, never installs. */
export interface DetectionReport {
  installed: string[];
  message: string;
}

/** The install offer carried by an unsupported outcome: a decision, not an install. */
export interface InstallOffer {
  engineId: string;
  reason: string;
}

/** Honest outcome of one check attempt (design D4): never a disguised pass. */
export type BrowserCheckOutcome =
  | { status: 'passed'; engineId: string; check: string }
  | { status: 'failed'; engineId: string | null; reason: string; check: string }
  | { status: 'unsupported'; reason: string; check: string; offeredInstall: InstallOffer | null };

/** Check result as handed to the evidence port (public `evidence/index.ts`). */
export type EvidenceCheckResult = CheckResult;

/** The subset of the evidence port the manager hands results to (D4). */
export interface EvidenceCheckPort {
  checkResult(input: {
    check: string;
    status: CheckStatus;
    reason?: string | null;
    evidence?: readonly string[];
  }): EvidenceCheckResult;
}

/** Input for `BrowserManager.runCheck`. */
export interface RunCheckInput {
  task: BrowserTask;
  /** Evidence port to record the outcome through; omit to just return it. */
  evidence?: EvidenceCheckPort | EvidenceStore;
  /** Stable check name for the evidence result (default: taskId). */
  check?: string;
}

/** One recorded manager event (fallback log lines, design D5). */
export type ManagerEvent =
  | { type: 'browser-fallback'; taskId: string; fromEngineId: string; toEngineId: string; reason: string }
  | { type: 'install-decision'; taskId: string; decision: 'declined' | 'agreed'; engineId: string };

/** Options for `createBrowserManager`. */
export interface BrowserManagerOptions {
  registry: BrowserRegistry;
  /** Platform claimed for routing (default: `process.platform`). */
  platform?: NodeJS.Platform;
}

/** Options for `createBrowserRegistry`. */
export interface BrowserRegistryOptions {
  /** Platform the engines are registered for (default: `process.platform`). */
  platform?: NodeJS.Platform;
}

const COST_ORDER: Record<EngineCostClass, number> = { light: 0, standard: 1, full: 2 };
const COST_CLASSES: ReadonlySet<string> = new Set(['light', 'standard', 'full']);
const FIDELITIES: ReadonlySet<string> = new Set(['light', 'full']);
const TASK_KINDS: ReadonlySet<string> = new Set(['dom', 'visual', 'e2e']);

/** Loopback hosts (mirrors `gateway/omniroute.ts` LOOPBACK_HOSTS, verified in source). */
const LOOPBACK_HOSTS: ReadonlySet<string> = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

/** True iff `host` is a loopback host (bare or bracketed IPv6 included). */
export function isLoopbackHost(host: string): boolean {
  return LOOPBACK_HOSTS.has(host.trim().toLowerCase());
}

/** Host part of a binding (`host` or `host:port`); bracketed IPv6 kept whole. */
function bindingHost(binding: string): string {
  const trimmed = binding.trim();
  if (trimmed.startsWith('[')) {
    const close = trimmed.indexOf(']');
    return close >= 0 ? trimmed.slice(0, close + 1) : trimmed;
  }
  const colon = trimmed.indexOf(':');
  return colon >= 0 ? trimmed.slice(0, colon) : trimmed;
}

/** Port part of a binding, when present and numeric. */
function bindingPort(binding: string): number | undefined {
  const trimmed = binding.trim();
  if (trimmed.startsWith('[')) {
    const close = trimmed.indexOf(']');
    const rest = close >= 0 ? trimmed.slice(close + 1) : '';
    const m = /^:(\d+)$/.exec(rest);
    return m ? Number(m[1]) : undefined;
  }
  const colon = trimmed.lastIndexOf(':');
  if (colon < 0) return undefined;
  const tail = trimmed.slice(colon + 1);
  return /^\d+$/.test(tail) ? Number(tail) : undefined;
}

/**
 * The loopback endpoint handed to a worker for an engine (design D6): always
 * a `127.0.0.1` URL — the worker surface is exactly this string.
 */
export function endpointFor(engine: BrowserEngine): string {
  const port = bindingPort(engine.binding);
  return port === undefined ? 'http://127.0.0.1' : `http://127.0.0.1:${port}`;
}

function validateEngine(engine: BrowserEngine): void {
  if (!engine.id || !engine.id.trim()) throw new BrowserManagerError('engine id is required');
  for (const cap of engine.capabilities) {
    if (!CAPABILITIES.has(cap)) throw new BrowserManagerError(`engine "${engine.id}": unknown capability "${String(cap)}"`);
  }
  if (!COST_CLASSES.has(engine.costClass)) {
    throw new BrowserManagerError(`engine "${engine.id}": unknown cost class "${String(engine.costClass)}"`);
  }
  if (!FIDELITIES.has(engine.fidelity)) {
    throw new BrowserManagerError(`engine "${engine.id}": unknown fidelity "${String(engine.fidelity)}"`);
  }
  if (typeof engine.newContext !== 'function') {
    throw new BrowserManagerError(`engine "${engine.id}": newContext port is required`);
  }
  // Refuse any non-loopback binding at construction (design D6): such an
  // engine can never be registered, selected, or handed to a worker.
  if (!isLoopbackHost(bindingHost(engine.binding))) {
    throw new BrowserManagerError(
      `engine "${engine.id}": binding "${engine.binding}" is not loopback; engines bind only to 127.0.0.1`,
    );
  }
}

function validateNeeds(needs: ReadonlySet<BrowserCapability>): void {
  if (!needs || needs.size === 0) throw new BrowserManagerError('task needs must declare at least one capability');
  for (const cap of needs) {
    if (!CAPABILITIES.has(cap)) throw new BrowserManagerError(`unknown capability "${String(cap)}"`);
  }
}

function validateTask(task: BrowserTask): void {
  if (!task.taskId || !task.taskId.trim()) throw new BrowserManagerError('taskId is required');
  if (!TASK_KINDS.has(task.kind)) throw new BrowserManagerError(`unknown task kind "${String(task.kind)}"`);
  validateNeeds(task.needs);
}

/** True iff the task is DOM-only (design D5): kind dom and no full-fidelity need. */
function isDomOnly(task: BrowserTask): boolean {
  if (task.kind !== 'dom') return false;
  for (const cap of task.needs) if (FULL_FIDELITY_CAPABILITIES.has(cap)) return false;
  return true;
}

/** True iff the task touches visual/full-fidelity territory (design D3). */
function needsFullFidelity(task: { kind: BrowserTaskKind; needs: ReadonlySet<BrowserCapability> }): boolean {
  if (task.kind === 'visual' || task.kind === 'e2e') return true;
  for (const cap of task.needs) if (FULL_FIDELITY_CAPABILITIES.has(cap)) return true;
  return false;
}

/** Effective allowlist for a task (design D8): production needs explicit approval. */
function effectiveOrigins(task: BrowserTask): ReadonlySet<string> {
  const allowed = new Set<string>();
  for (const decl of task.origins) {
    if (decl.production && decl.approval !== 'explicit') continue;
    const origin = normalizeOrigin(decl.origin);
    if (origin !== null) allowed.add(origin);
  }
  return allowed;
}

/** Normalize a URL/origin to `scheme://host[:port]` for allowlist comparison. */
function normalizeOrigin(urlOrOrigin: string): string | null {
  try {
    const url = new URL(urlOrOrigin);
    // Opaque origins (data:, blob:, file:, about:) never match an allowlist entry.
    if (url.host === '') return null;
    return `${url.protocol}//${url.host}`;
  } catch {
    return null; // unparseable: fail closed
  }
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/**
 * A registry of caller-supplied engines (design D2). Construction validates
 * every engine and refuses non-loopback bindings; selection is
 * cheapest-qualifying, registry order breaking cost ties.
 */
export interface BrowserRegistry {
  /** Registered engines, in caller order. */
  engines(): readonly BrowserEngine[];
  /**
   * Cheapest qualifying engine for the needs, or null. Claims a capability
   * only when the engine declares it AND is verified on this platform.
   */
  selectNeeds(
    needs: ReadonlySet<BrowserCapability>,
    opts: { fullFidelity: boolean; platform?: NodeJS.Platform },
  ): BrowserEngine | null;
  /** Platform this registry was built for. */
  readonly platform: NodeJS.Platform;
}

export function createBrowserRegistry(
  engines: readonly BrowserEngine[],
  options: BrowserRegistryOptions = {},
): BrowserRegistry {
  const platform: NodeJS.Platform = options.platform ?? process.platform;
  const seen = new Set<string>();
  for (const engine of engines) {
    validateEngine(engine);
    if (seen.has(engine.id)) throw new BrowserManagerError(`duplicate engine id "${engine.id}"`);
    seen.add(engine.id);
  }
  const list: readonly BrowserEngine[] = [...engines];

  const verifiedOnPlatform = (engine: BrowserEngine, plat: NodeJS.Platform): boolean =>
    engine.verifiedPlatforms === undefined || engine.verifiedPlatforms.includes(plat);

  const qualifies = (
    engine: BrowserEngine,
    needs: ReadonlySet<BrowserCapability>,
    fullFidelity: boolean,
    plat: NodeJS.Platform,
  ): boolean => {
    if (!verifiedOnPlatform(engine, plat)) return false;
    if (fullFidelity && engine.fidelity !== 'full') return false;
    for (const cap of needs) if (!engine.capabilities.has(cap)) return false;
    return true;
  };

  return {
    platform,
    engines: () => list,
    selectNeeds(needs, opts) {
      validateNeeds(needs);
      const plat = opts.platform ?? platform;
      let best: BrowserEngine | null = null;
      for (const engine of list) {
        if (!qualifies(engine, needs, opts.fullFidelity, plat)) continue;
        if (best === null || COST_ORDER[engine.costClass] < COST_ORDER[best.costClass]) best = engine;
      }
      return best;
    },
  };
}

/** The browser manager: selection, acquisition, checks, detection (ADR-026). */
export interface BrowserManager {
  /** Registered (validated) engines, in caller order. */
  engines(): readonly BrowserEngine[];
  /** Cheapest qualifying engine for a task's needs, or null (never throws for no-match). */
  select(task: SelectInput): BrowserEngine | null;
  /** Acquire a fresh isolated context + loopback endpoint for a task. */
  acquire(task: BrowserTask): AcquiredEngine;
  /** Delete a task's context(s); idempotent. */
  release(taskId: string): void;
  /** Run one check attempt; crash/error never yields `passed` (design D5). */
  runCheck(input: RunCheckInput): Promise<BrowserCheckOutcome>;
  /** Report installed engines; an empty registry reports none installed (D9). */
  detect(): DetectionReport;
  /** Record the user's install decision; installs nothing (D9). */
  recordInstallDecision(taskId: string, decision: 'declined' | 'agreed', engineId: string): void;
  /** Manager event log (fallback lines, install decisions), in order. */
  readonly events: readonly ManagerEvent[];
}

export function createBrowserManager(options: BrowserManagerOptions): BrowserManager {
  if (!options.registry) throw new BrowserManagerError('createBrowserManager: registry is required');
  const registry = options.registry;
  const platform: NodeJS.Platform = options.platform ?? registry.platform;
  const events: ManagerEvent[] = [];
  // Open contexts by taskId; each acquire creates a fresh one, never shared.
  const open = new Map<string, { engine: BrowserEngine; context: BrowserContext }>();
  // Declined install offers by taskId: the check stays unsupported (D9).
  const declined = new Map<string, string>();

  const select = (task: SelectInput): BrowserEngine | null => {
    if (!task.taskId || !task.taskId.trim()) throw new BrowserManagerError('select: taskId is required');
    if (!TASK_KINDS.has(task.kind)) throw new BrowserManagerError(`select: unknown task kind "${String(task.kind)}"`);
    validateNeeds(task.needs);
    return registry.selectNeeds(task.needs, { fullFidelity: needsFullFidelity(task), platform });
  };

  const missingCapability = (task: BrowserTask): string => {
    const available = new Set<BrowserCapability>();
    const fullOnly = needsFullFidelity(task);
    for (const engine of registry.engines()) {
      if (fullOnly && engine.fidelity !== 'full') continue;
      for (const cap of engine.capabilities) available.add(cap);
    }
    for (const cap of task.needs) if (!available.has(cap)) return cap;
    return [...task.needs][0] ?? 'dom';
  };

  const cheapestEngineIdFor = (needs: ReadonlySet<BrowserCapability>): string | null => {
    let best: BrowserEngine | null = null;
    for (const engine of registry.engines()) {
      let covers = true;
      for (const cap of needs) if (!engine.capabilities.has(cap)) { covers = false; break; }
      if (!covers) continue;
      if (best === null || COST_ORDER[engine.costClass] < COST_ORDER[best.costClass]) best = engine;
    }
    return best?.id ?? null;
  };

  const unsupported = (task: BrowserTask, check: string): Extract<BrowserCheckOutcome, { status: 'unsupported' }> => {
    const declinedEngine = declined.get(task.taskId);
    if (declinedEngine !== undefined) {
      return {
        status: 'unsupported',
        check,
        reason: `no qualifying engine installed; installation of "${declinedEngine}" was declined`,
        offeredInstall: null,
      };
    }
    const missing = missingCapability(task);
    const offeredId = cheapestEngineIdFor(task.needs) ?? 'full';
    return {
      status: 'unsupported',
      check,
      reason: `no installed engine declares capability "${missing}"`,
      offeredInstall: { engineId: offeredId, reason: `install an engine declaring "${missing}"` },
    };
  };

  const acquireInternal = (task: BrowserTask, engine: BrowserEngine): AcquiredEngine => {
    const context = engine.newContext(task.taskId);
    // Wrap routing: undeclared origins abort before the engine sees them (D8).
    const allowed = effectiveOrigins(task);
    // Adapter preload (M3-10 Playwright): engines that navigate need the
    // task's effective origins, which the port's `newContext(taskId)` does
    // not carry. Additive and optional: fakes ignore it.
    const preload = (context as unknown as { open?: (origins: readonly string[]) => void }).open;
    if (typeof preload === 'function') preload([...allowed]);
    const guarded: BrowserContext = {
      // Additive adapter extras first (M3-10 Playwright `screenshotHash`,
      // `open`): the `BrowserContext` port is a subset, so extras pass
      // through untouched. The wrapper's own methods below always win.
      ...(context as unknown as Record<string, unknown>),
      taskId: context.taskId,
      engineId: context.engineId,
      setCookie: (origin, cookie) => context.setCookie(origin, cookie),
      getCookies: (origin) => context.getCookies(origin),
      route: (url, method) => {
        const origin = normalizeOrigin(url);
        if (origin === null || !allowed.has(origin)) return 'aborted';
        return context.route(url, method);
      },
      runDomCheck: () => context.runDomCheck(),
      runVisualCheck: () => context.runVisualCheck(),
      close: () => context.close(),
    };
    open.set(task.taskId, { engine, context: guarded });
    return { taskId: task.taskId, engineId: engine.id, endpoint: endpointFor(engine), context: guarded };
  };

  const discardContext = (taskId: string): void => {
    const entry = open.get(taskId);
    if (!entry) return;
    open.delete(taskId);
    try {
      entry.context.close();
    } catch {
      // A crashed engine may refuse to close; the context is discarded either way.
    }
  };

  const runCheck = async (input: RunCheckInput): Promise<BrowserCheckOutcome> => {
    const { task } = input;
    validateTask(task);
    const check = input.check ?? task.taskId;
    const evidence: EvidenceCheckPort | undefined = input.evidence;

    const finish = (outcome: BrowserCheckOutcome): BrowserCheckOutcome => {
      if (evidence) {
        const status: CheckStatus = outcome.status;
        evidence.checkResult({
          check: outcome.check,
          status,
          reason: outcome.status === 'passed' ? null : outcome.reason,
        });
      }
      return outcome;
    };

    const first = select(task);
    if (first === null) return finish(unsupported(task, check));

    const runOn = async (engine: BrowserEngine): Promise<void> => {
      const acquired = acquireInternal(task, engine);
      try {
        if (needsFullFidelity(task)) await acquired.context.runVisualCheck();
        else await acquired.context.runDomCheck();
      } finally {
        discardContext(task.taskId);
      }
    };

    try {
      await runOn(first);
      return finish({ status: 'passed', engineId: first.id, check });
    } catch (err) {
      const crashed = err instanceof EngineCrashError;
      const reason = crashed ? `engine crashed: ${errorMessage(err)}` : errorMessage(err);
      // Fallback is DOM-only (design D5): visual/full-fidelity tasks never
      // rerun, and never on a light engine.
      if (!isDomOnly(task)) {
        return finish({ status: 'failed', engineId: first.id, reason, check });
      }
      // DOM fallback: try remaining qualifying engines, cheapest first, logging each hop.
      const tried = new Set<string>([first.id]);
      let current: BrowserEngine | null = first;
      let lastReason = reason;
      while (current !== null) {
        const next = registry
          .engines()
          .filter(
            (e) =>
              !tried.has(e.id) &&
              e.capabilities.has('dom') &&
              [...task.needs].every((cap) => e.capabilities.has(cap)),
          )
          .sort((a, b) => COST_ORDER[a.costClass] - COST_ORDER[b.costClass])[0] ?? null;
        if (next === null) break;
        events.push({
          type: 'browser-fallback',
          taskId: task.taskId,
          fromEngineId: current.id,
          toEngineId: next.id,
          reason: lastReason,
        });
        tried.add(next.id);
        try {
          await runOn(next);
          return finish({ status: 'passed', engineId: next.id, check });
        } catch (err2) {
          lastReason = err2 instanceof EngineCrashError
            ? `engine crashed: ${errorMessage(err2)}`
            : errorMessage(err2);
          current = next;
        }
      }
      return finish({
        status: 'failed',
        engineId: current?.id ?? first.id,
        reason: `all qualifying engines failed: ${lastReason}`,
        check,
      });
    }
  };

  return {
    engines: () => registry.engines(),
    select,
    acquire(task) {
      validateTask(task);
      const engine = select(task);
      if (engine === null) {
        const outcome = unsupported(task, task.taskId);
        throw new BrowserManagerError(`acquire: ${outcome.reason}`);
      }
      return acquireInternal(task, engine);
    },
    release(taskId) {
      discardContext(taskId);
    },
    runCheck,
    detect() {
      const installed = registry.engines().map((e) => e.id);
      return installed.length === 0
        ? { installed, message: 'no engine installed' }
        : { installed, message: `${installed.length} engine(s) installed` };
    },
    recordInstallDecision(taskId, decision, engineId) {
      if (!taskId || !taskId.trim()) throw new BrowserManagerError('recordInstallDecision: taskId is required');
      if (decision !== 'declined' && decision !== 'agreed') {
        throw new BrowserManagerError(`recordInstallDecision: unknown decision "${String(decision)}"`);
      }
      if (!engineId || !engineId.trim()) throw new BrowserManagerError('recordInstallDecision: engineId is required');
      events.push({ type: 'install-decision', taskId, decision, engineId });
      if (decision === 'declined') declined.set(taskId, engineId);
      // 'agreed' installs nothing here: only the agreed engine may be
      // installed by the caller/adapter; the registry stays caller-owned.
    },
    get events() {
      return [...events];
    },
  };
}
