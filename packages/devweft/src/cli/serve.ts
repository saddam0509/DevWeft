// `devweft serve` (ADR-017, ADR-018, ADR-038; M1-12): opens the store in the
// platform data root, loads config, reconciles persisted attempts BEFORE the
// first scheduler tick/dispatch, then runs the loopback API, the scheduler
// tick and dispatch of eligible leased work through the checkout + process
// execution ports. Writes `<data>/livedata.json` for client discovery and
// `<data>/ui-url.txt` with the one-time UI bootstrap URL.

import { MergeIntegrationError, mergeIntegrationIntoTarget, type MergeIntegrationResult } from '../checkout/index.ts';
import { randomBytes } from 'node:crypto';
import { execFile, execFileSync, spawn } from 'node:child_process';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { homedir } from 'node:os';
import { promisify } from 'node:util';
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Platform } from '../platform/index.ts';
import { createLearningPathService } from '../learning/index.ts';
import { DEFAULT_MISSION_PACKS_DIR, installBundledPacks } from './missions-install.ts';
import { chooseArchitectModel, detectStopSignal, planArchitecture, providerMatchesFamily } from '../architect/index.ts';
import type { TaskWeight } from '../architect/index.ts';
import { WEIGHT_ORDER } from '../architect/index.ts';
import { pausesFromStore, readArchitectureFile } from './architecture.ts';
import type { ArchitectureFile } from './architecture.ts';
import { classifyWorkerOutput } from '../workers/index.ts';
import type { DataRoots } from '../platform/index.ts';
import { acquireControllerLock, checkStore, openStoreWithRecovery } from '../store/index.ts';
import type { ControllerLock, Store, StoredEvent } from '../store/index.ts';
import { createLogger } from '../log/index.ts';
import type { Logger } from '../log/index.ts';
import { loadConfig, setConfigValue, unsetConfigValue, KEY_SPECS } from '../config/index.ts';
import { appendOverlayEntry, checkOwnerOnlyFile, loadReviewedOverlay } from '../models/index.ts';
import type { ReviewedOverlayEntry } from '../models/index.ts';
import type { Config } from '../config/index.ts';
import { createOpenCodeListing } from '../listing/index.ts';
import type { ListingResult, ListingSource } from '../listing/index.ts';
import { createOmniRouteGateway } from '../gateway/index.ts';
import type { Gateway } from '../gateway/index.ts';
import { buildCandidates, candidateVerdicts } from './candidates.ts';
import type { BuiltCandidate } from './candidates.ts';
import { buildSupervisionView, cleanNoteText, createController, NOTE_MAX_CHARS, createLinuxProcessIdentityProbe, integrationConflicts, markNotesDelivered, promptNotes, reconcileStartup } from '../controller/index.ts';
import type { Controller, ProjectSettings, ReconcileOptions, SupervisionActivity } from '../controller/index.ts';
import { findRevert, cleanCheckoutHead, fetchTaskTip, integrationTip, pinnedTaskDiff, revertIntegration, createCheckoutProvider, hardenedGitArgs, hardenedGitEnv, integrateTaskBranch, mergeDependencyBranches, pruneCheckouts, redoTaskBranchOnLatest } from '../checkout/index.ts';
import { taskBranchDiff } from '../checkout/index.ts';
import type { Checkout, CheckoutProvider } from '../checkout/index.ts';
import { adapterDefinition, agentManagerDefinition, cliAdapter, expandHome, buildTaskPrompt, createAgentManagerExecutionBackend, createProcessExecutionBackend, customCliDefinition, mcpLaunchCommand, opencodeDefinition, qualityStackForProject, buildGraph, findOnPath, graphifyStatus, initOpenSpec, installGraphify, installOpenSpec, isPonytailLevel, openSpecStatus, ponytailInstalled, applyPonytail, graphIsTracked, type PonytailLevel } from '../execution/index.ts';
import { createSessionsSeam } from '../sessions/index.ts';
import { VERSION } from '../index.ts';
import { CACHE_TTL_MS, checkForUpdate, type UpdateCheckResult } from '../update/index.ts';
import { createRouterApi, type RouterEndpointState } from '../api/index.ts';
import { createOpenRouterOAuth, createRouterService, fetchArenaSnapshot, loadSignals, signalsStale, opencodeRouterProvider, routerReviewedEntries, routerWorkerState, ROUTER_HOST, startRouterServer, type RouterServerHandle, type SignalsSnapshot } from '../router/index.ts';
import type { AgentCliDefinition, ExecutionBackend, ExecutionExitReason, ExecutionHandle, StopReason } from '../execution/index.ts';
import { createSandboxBackend } from '../sandbox/index.ts';
import type { SandboxBackend, SandboxLevel } from '../sandbox/index.ts';
import { attemptSocketPath, createAttemptSocketServer } from '../mcp/index.ts';
import type { AttemptSocketServerHandle, McpAcceptanceSeam } from '../mcp/index.ts';
import { aiReview, detectChecks, failureReport, runChecks, REVIEW_DIFF_MAX } from '../checks/index.ts';
import type { ReviewCall } from '../checks/index.ts';
import { createKnowledgeIndex } from '../knowledge/index.ts';
import type { KnowledgeIndex } from '../knowledge/index.ts';
import { createLearning, createMissionProgress, createMissionProgressSeam, loadMissionPack, type CheckRunContext } from '../learning/index.ts';
import type { Learning, ExplanationModel } from '../learning/index.ts';

export { reconcileStartup };
export type { ReconcileOptions };

/** True when `p` is a symlink (M10-01, ADR-042); any failure ⇒ false. */
export function tokenEconomizerPathIsSymlink(p: string): boolean {
  try {
    return lstatSync(p).isSymbolicLink();
  } catch {
    return false;
  }
}
import { createApiServer, createPhone, createSeaUiAssetSource, pushAlertFor } from '../api/index.ts';
import type { Phone } from '../api/index.ts';
import {
  applyPackClean,
  applyPackInstall,
  applyPackRemove,
  applyProfile,
  buildProfilePlan,
  clearPackQuarantine,
  disablePack,
  editProfile,
  enablePack,
  getProfile,
  listPackViews,
  listProfiles,
  packCapabilityPrompts,
  packStorageTotals,
  planPackClean,
  planPackInstall,
  planPackRemove,
  previewCustomProfile,
  profileStorageReport,
  quarantinePack,
  reconcilePackStorage,
  recordPackGrant,
  setPackTrustTier,
} from '../packs/index.ts';
import { browseLocalDirectories, createProjectFiles } from '../projectfiles/index.ts';
import { createIdeationSeam, requestIdeationReply } from '../ideation/index.ts';
import { buildReadiness } from '../readiness/index.ts';
import { parseNoticesEntries, readNoticesText } from './about.ts';
import type { ApiServer, DeviceMemoryView, DeviceSeam, RecipesSeam, RolesSeam, SpecSyncSeam, TaskTemplatesSeam } from '../api/index.ts';
import {
  createUserTemplate, getAnyTemplate, listAllTemplates, removeUserTemplate, updateUserTemplate,
} from '../task-templates/index.ts';
import { bundledRecipes, buildOverlayEntry, planRecipe, summarizeRecipe, validateRecipe } from '../recipes/index.ts';
import type { Recipe, RecipePlan } from '../recipes/index.ts';
import {
  assignmentFor,
  coerceRolesConfig,
  defaultRolesConfig,
  previewRoles,
  validateRolesConfig,
} from '../roles/index.ts';
import type { RolesConfig, RolesPreview } from '../roles/index.ts';
import type { TaskCommandHandler, TaskCommandRequest, TaskCommandResult } from '../api/index.ts';
import type { Candidate, EligibilityContext, SpendPolicy } from '../models/index.ts';
import { createEncryptedFileStore, createVaultService, detectVaultBackend, scanBranchDiff, scanDiffText } from '../vault/index.ts';
import type { VaultService } from '../vault/index.ts';
import { createBrowserManager, createBrowserRegistry, loadPlaywrightEngine } from '../browser/index.ts';
import type { BrowserManager } from '../browser/index.ts';
import { createEvidenceStore } from '../evidence/index.ts';
import type { EvidenceStore } from '../evidence/index.ts';
import { createSpecialistActivator } from '../specialists/index.ts';
import type { SpecialistActivator } from '../specialists/index.ts';
// R-P01d (DW-025; ADR-017/018/028): the companions port serve binds to the
// loopback API — catalogue, read-only probes, owner-run guidance and the
// R-P01e/R-P06a pre-dispatch route gate. The probe port's production seams
// live here (loopback HTTP / fs existence / PATH resolution) so the
// companions module itself spawns nothing.
import { BUILT_IN_MERMAID, checkCompanionDispatch, companionInstallGuidance, createCompanionProbePort, DESIGN_COMPANIONS, launchCompanion, listDesignCompanions } from '../companions/index.ts';
import type { CompanionLaunchTarget, CompanionRouteClass } from '../companions/index.ts';

// --- M6-01 adaptive concurrency (ADR-023, DW-016/021): live device probe
// feeding the controller capacity() and the GET /v1/device seam. Marked
// block: parallel workers — keep edits inside this and the matching
// deviceSnapshot()/buildController additions.
import {
  clampWorkerOverride,
  createLiveProbe,
  createPressureCapTracker,
  type PressureCapTracker,
  createLoadCapTracker,
  detectDeviceProfile,
  recommendSandboxLevel,
  recommendWorkers,
} from '../device/index.ts';
import type { DeviceProbe, DeviceProfile, LoadCapOptions, LoadCapTracker, SandboxRecommendation, WorkerRecommendation } from '../device/index.ts';
import { buildLocalCandidate, profileFromProbe, recommendLocalModels } from '../localmodels/index.ts';
import type { FitInput, LocalCandidateView } from '../localmodels/index.ts';
import type { LocalModelsSeam } from '../api/index.ts';
import {
  AccountsError,
  addAccount,
  buildQuotaView,
  recordSignIn,
  recordSignOut,
  recordLimitPause,
  clearLimitPause,
  accountStatus,
  accountStateFor,
  requireHumanPrincipal,
  requireOperator,
} from '../accounts/index.ts';
import type { QuotaReader, QuotaViewRow } from '../accounts/index.ts';
import { rank } from '../ranking/index.ts';
import type { RankContext } from '../ranking/index.ts';
import { StoreError } from '../store/index.ts';
import type { LeadershipConfig, LeadershipLease } from '../store/index.ts';
import type { AccountStatus } from '../accounts/index.ts';
import { DEFAULT_REFRESH_DESTINATION, overlayRowsFromReviewed, refreshCatalogue, reloadCatalogueFromFiles, catalogueStatus } from '../catalogue/index.ts';
import { refreshResourceCatalogue, resourceCatalogueStatus, seedResourceCatalogueIfEmpty } from '../resources/index.ts';
import type { ResourceRecord } from '../resources/index.ts';
import { createRemoteService, redactRemoteUrl, RemoteError, stopRemoteCommands } from '../remote/index.ts';
import type { RemoteService } from '../remote/index.ts';
import { SkillsError, SkillRegistry, approveSkill, decideIntake, inspectIntake, landSkill, markSkillPathVerified, overrideSkill, promoteSkill, rejectSkill, revokeSkill, rollbackSkill, runScanners, verdictFor, verifySkill } from '../skills/index.ts';
import type { SkillPathPlatform, SkillScannerPort } from '../skills/index.ts';
import { PluginIntakeError, approvePlugin, createPluginHost, describeForApproval, landPlugin, revokePlugin } from '../plugins/index.ts';
import type { PluginHost } from '../plugins/index.ts';
import type { StoredSkillRegistryEntry } from '../store/index.ts';
import { createOnboardingService, OnboardingError } from '../onboarding/index.ts';
import type { ImportSource, ManualDef, OnboardingChoice, OnboardingService } from '../onboarding/index.ts';
import {
  createConnectionTester,
  createDiscoveryService,
  createLoopbackHttpProbe,
  createProcessCommandRunner,
  discoveredEndpoints,
  parseOpenCodeProviders,
} from '../discovery/index.ts';
import type { ConnectionTester, DiscoveryReport, DiscoveryService, KeyResolver } from '../discovery/index.ts';
import { createAgentPluginsService, egmCloneDir, tokenEconomizerCloneDir } from '../agentplugins/index.ts';
import type { AgentPluginsCommandRunner, AgentPluginsService } from '../agentplugins/index.ts';
import { resolveReviewerAgent, runEgmReview } from '../egmreview/index.ts';
import type { EgmReviewDeps, EgmReviewResult, ReviewerResolution } from '../egmreview/index.ts';
import { priceClass } from '../models/index.ts';
import type { ModelEntry } from '../models/index.ts';
import { EXIT_OK, EXIT_FAILURE } from './client.ts';
import type { CliIo } from './index.ts';

export interface ServeOptions {
  roots: DataRoots;
  port?: number | undefined;
  tickMs?: number | undefined;
  signal?: AbortSignal | undefined;
  /**
   * Dispatcher wiring used by real `devweft serve` (M1-12): project
   * repository paths (projectId → absolute path), the attempt runtime root
   * (per-attempt sockets live under it), agent-CLI definitions and sandbox
   * level. When `repositories` is empty, serve ticks but launches nothing.
   *
   * M8-04: omit `dispatch` entirely for the real path — serve always
   * builds the dispatcher (repositories from the project registry, default
   * definitions, strongest available sandbox level). Pass `dispatch: null`
   * to disable dispatch explicitly (tick-only serve, tests that assert no
   * launch). An object overrides individual fields; omitted fields take
   * the real defaults, except `repositories` which defaults to the stored
   * registry merged under any injected entries.
   */
  /** M5-01 (ADR-019): built web UI dir to serve; null disables; default auto-detects packages/web/dist. */
  uiDistDir?: string | null;
  /**
   * M7-03 remote access (ADR-027): exact remote Host values allowed while
   * remote mode is on. Supplied at serve invocation (`--remote-host` /
   * `DEVWEFT_REMOTE_HOSTS`) only — never a config file (ADR-031). Absent ⇒
   * remote mode off (the default). The listener still binds loopback only.
   */
  remoteHosts?: readonly string[];
  /**
   * R-P06a (DW-026; ADR-017/028): directory holding installed mission packs
   * (`missions/<id>/` per pack, learning-paths design D1). When present,
   * serve loads every pack in it through the validated loader at startup
   * and binds the mission-progress seam; a refused pack is excluded and
   * logged, never served. Absent ⇒ the seam still binds over an empty
   * mission map (every mission id answers 404), never the unwired 501.
   * Absolute or data-root-relative; symlinked roots are refused (excluded).
   */
  missionPacksDir?: string | undefined;
  /**
   * R-P01h (DW-025; ADR-017/018/021; design D3): test seam for the
   * production companion opener behind `POST /v1/design-companions/:id/
   * launch`. Omitted ⇒ the platform opener (`xdg-open`/`open`/`explorer`
   * argv-only, shell:false, detached) opens the catalogue target. Tests
   * inject a recorder so no real opener ever runs. The launch seam still
   * gates (explicit action + R-P01e route gate) before this is called.
   */
  companionOpener?: ((target: CompanionLaunchTarget) => Promise<void> | void) | undefined;
  dispatch?: {
    repositories?: Record<string, string>;
    runtimeRoot?: string;
    definitions?: AgentCliDefinition[];
    defaultDefinitionId?: string;
    level?: SandboxLevel;
    sandbox?: SandboxBackend;
    /** MCP launch argv (see `mcpLaunchCommand`); default derives from the running executable. */
    mcpServerPath?: readonly string[];
    reconcile?: ReconcileOptions;
  } | null;
}

/**
 * Parse the serve-time remote host allowlist (M7-03, ADR-027): repeatable
 * `--remote-host <host>` / `--remote-host=<host>` flags (each value may be
 * comma-separated) plus the `DEVWEFT_REMOTE_HOSTS` env list. Entries are
 * exact Host values; a scheme prefix (`https://`) is stripped defensively,
 * values are trimmed and de-duplicated case-insensitively, order kept.
 * Never read from a config file (ADR-031).
 */
export function parseServeRemoteHosts(args: readonly string[], env: Record<string, string | undefined>): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const push = (value: string): void => {
    const trimmed = value.trim().replace(/^https?:\/\//i, '').trim();
    if (trimmed === '') return;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(trimmed);
  };
  const fromEnv = env.DEVWEFT_REMOTE_HOSTS;
  if (typeof fromEnv === 'string') {
    for (const part of fromEnv.split(',')) push(part);
  }
  for (let i = 0; i < args.length; i++) {
    const arg = args[i] as string;
    if (arg === '--remote-host') {
      const next = args[i + 1];
      if (typeof next === 'string' && !next.startsWith('--')) {
        for (const part of next.split(',')) push(part);
        i++;
      }
    } else if (arg.startsWith('--remote-host=')) {
      for (const part of arg.slice('--remote-host='.length).split(',')) push(part);
    }
  }
  return out;
}

/** Outcome of one dispatched attempt (M1-12 serve dispatch). */
export interface DispatchResult {
  taskId: string;
  token: number;
  attempt: number;
  outcome: 'launched' | 'refused' | 'failed';
  reason?: string;
}

/** Options for `createServeDispatcher` (M1-12). */
export interface ServeDispatcherOptions {
  store: Store;
  controller: Controller;
  logger: Logger;
  /** `<data>/checkouts`: clones land at `<root>/<projectId>/<taskId>`. */
  checkoutsRoot: string;
  /** Attempt-socket runtime root: `<root>/attempts/<attempt-id>.sock`. */
  runtimeRoot: string;
  /**
   * Scheduler candidates (the same list the controller leases with).
   * `runServe` passes a function reading the handler's current candidate
   * list, so candidate rebuilds after catalogue/account writes reach
   * dispatch without a restart (an array stays supported for tests).
   */
  candidates: readonly Candidate[] | (() => readonly Candidate[]);
  /**
   * Roles designer (M9-04, ADR-041 decision 6; DW-011): effective roles
   * config accessor. When the coder role has an enabled non-empty
   * chain, dispatch launches the preview's active coder candidate;
   * a blocked chain refuses the launch naming the role. Absent ⇒
   * today's lease-owner resolution, untouched.
   */
  roles?: (() => RolesConfig) | undefined;
  /**
   * Architect tiers (architect-tiers): read `architecture.json` and the
   * recorded pauses at each dispatch. When supplied, a task whose role is
   * `architect` or `reviewer` launches on the active architect's model for
   * the task's weight; the hand-back to the primary follows the clock. An
   * invalid file or no listed architect model refuses the launch and names
   * the reason. Absent ⇒ today's lease-owner resolution, untouched.
   */
  architecture?: (() => ArchitectureFile) | undefined;
  /** Project repository paths. A leased task without one is not launched. */
  repositories: Record<string, string>;
  definitions?: AgentCliDefinition[];
  defaultDefinitionId?: string;
  /**
   * R-U02b (UF-08): live registry agent resolution. Serve passes a
   * function building definitions from the `agents` table at each
   * dispatch (custom-cli records via `customCliDefinition`, discovered
   * records via their seeded argv), so registrations/edits/disable
   * reach launching without a restart. `isDisabled` is consulted with
   * the resolved definition id before every start. Absent ⇒ today's
   * static definitions, untouched.
   */
  /** free-model-router 8.4: OpenCode provider block for `devweft/*` workers; null while the router is off. */
  opencodeProviders?: (ctx: { taskId: string }) => Record<string, unknown> | null;
  resolveAgents?: {
    definitions: () => readonly AgentCliDefinition[];
    isDisabled: (definitionId: string) => boolean;
    /**
     * R-U02b review item 9: the SELECTED agent definition id, consulted
     * per dispatch. When it names a launchable definition that definition
     * launches (a selected custom-cli agent is dispatched, never silently
     * swapped for the default/first). Absent ⇒ the default-definition rule
     * (`defaultDefinitionId`, else first) as before.
     */
    selectedDefinitionId?: () => string | undefined;
  };
  level?: SandboxLevel;
  sandbox?: SandboxBackend;
  checkoutProvider?: CheckoutProvider;
  parentEnv?: Record<string, string | undefined>;
  /**
   * MCP launch argv registered in the per-checkout opencode.json. Default:
   * `mcpLaunchCommand()` — `[execPath, entrypoint]` in source mode,
   * `[execPath, 'mcp-stdio']` under SEA.
   */
  mcpServerPath?: readonly string[];
  /** Startup reconciliation options (probe/stopper injection). */
  reconcile?: ReconcileOptions;
  /**
   * Controller-side knowledge search (M3-02, ADR-025/017): handed to each
   * attempt's socket server so `knowledge.search` runs in this process.
   * The stdio child never holds it. Absent ⇒ the tool refuses.
   */
  knowledge?: { search(input: { projectId: string; query: string; limit?: number }): Array<{ path: string; kind: string; snippet: string; score: number }> };
  /** Acceptance gate (task-acceptance-gate): the project's confirmed checks run before task_complete completes. */
  acceptance?: McpAcceptanceSeam;
  /**
   * Controller data root: the pinned skills live under it. `serve` passes
   * `roots.data`. Tests may inject `skillRegistry` instead (M3-08).
   */
  dataRoot?: string;
  /** Shared controller `SkillRegistry` (M3-08); built from `dataRoot` when absent. */
  skillRegistry?: SkillRegistry;
  /**
   * Specialist activator (M7-04, DW-025): when present the dispatcher
   * activates a task's declared `specialist:<tag>` needs after the lease
   * and deactivates them at attempt exit/shutdown. Built from `dataRoot`
   * when absent; absent entirely ⇒ no specialist is ever started.
   */
  specialists?: SpecialistActivator;
  /**
   * The controller's single plugin host (shared with the serve handler, so
   * revoking a plugin stops it wherever it runs). Built from `sandbox` when absent.
   */
  pluginHost?: PluginHost;
  /** Injectable execution backend (tests); default is the process backend. */
  backend?: ExecutionBackend;
  // [m2-07] Opt-in execution substrate: 'agent-manager' runs visible
  // runner-native sessions instead of the default process backend.
  executionBackend?: 'process' | 'agent-manager';
  /**
   * Controller-owned browser manager + evidence (M3-08, ADR-026/017):
   * handed to each attempt's socket server so `browser.check` runs
   * controller-side. The stdio child never holds it. Absent ⇒ the tool refuses.
   */
  browser?: { manager: BrowserManager; evidence: EvidenceStore };
  // --- M3-09 worker supervision (design 1/2): activity + stall stop ---
  /**
   * Injectable clock returning epoch milliseconds. Default `Date.now`.
   * The same clock drives `lastActivityAt` and the stall check.
   */
  now?: () => number;
  /**
   * Stall threshold in minutes (`stallMinutes` config key; default 15).
   * `serve` passes the resolved config value (repository may only raise
   * it). An attempt idle longer than this is stopped on the next tick.
   */
  stallMinutes?: number;
  /** R-L03: `sandboxToolchainPaths` (user-only config), bound read-only at L1/L2. */
  toolchainPaths?: readonly string[];
  /** Injectable backend stop reason for a stall (tests assert the whole-tree stop). */
  stallStopReason?: 'operator-stop';
  /** Secret env vars from overlay entries' vault key references. */
  secretEnv?: Record<string, Record<string, string>>;
  /** Overlay provider configs keyed by synthetic account id; merged into OPENCODE_CONFIG_CONTENT. */
  overlayProviderBlock?: Record<string, Record<string, unknown>>;
}

export interface ServeDispatcher {
  /** Reconcile persisted attempts, then tick once. Call before the first dispatch. */
  reconcileAndTick(): Promise<void>;
  /** R-C01: stall check plus lease renewal for live attempts; the real tick loop runs it before every scheduler tick. */
  supervise(): Promise<void>;
  /** Launch every eligible leased task the scheduler leased but nobody started. */
  dispatchLeased(): Promise<DispatchResult[]>;
  /** Stop live attempts and close their attempt sockets. */
  shutdown(): Promise<void>;
  // --- M3-09 worker supervision (design 1/2/4) ---
  /** Snapshot of the in-memory activity map for running attempts. */
  activitySnapshot(): SupervisionActivity[];
  /** Build the read-only supervision view over the live activity map. */
  supervisionView(): ReturnType<typeof buildSupervisionView>;
  /** Record activity for a running attempt (output/checkpoint/MCP call). */
  noteActivity(taskId: string, token: number): void;
  /**
   * R-N01 owner stop (f7d3b67e): stop the newest live attempt for the task
   * through the backend and await its exit. Marks the live record
   * `ownerStopped` first so the exit handler skips `applyAttemptExit` (the
   * command owns the transition). `{ stopped: false }` when no live attempt.
   */
  stopAttempt(taskId: string, reason: StopReason): Promise<{ stopped: boolean }>;
}

/**
 * Controller-owned browser seam for `devweft serve` (M3-08, ADR-026/017;
 * design decision 5): one browser manager plus the evidence store over the
 * same store and data root. Passed to the dispatcher so each attempt's
 * socket server can run `browser.check` controller-side; the stdio child
 * never holds it.
 *
 * M3-10 registration block (marked): the Playwright Chromium adapter is
 * registered only when the optional package loads. Without it the registry
 * stays empty and every check remains `unsupported` with the install offer
 * — today's behaviour, preserved exactly. Screenshots recorded by the
 * engine become evidence through the controller-owned store (ADR-017).
 * Async because the load is a dynamic import; callers await it once at
 * startup. `importer` is a test seam.
 */
export async function createServeBrowser(
  store: Store,
  dataRoot: string,
  importer?: () => Promise<import('../browser/index.ts').PwModule>,
): Promise<{ manager: BrowserManager; evidence: EvidenceStore; browserDiagnostic: string }> {
  const evidence = createEvidenceStore({ store, dataRoot });
  const loaded = await loadPlaywrightEngine(importer, {
    evidence: {
      recordScreenshot: (taskId, attempt, png) => {
        const row = evidence.record({ taskId, attempt, kind: 'screenshot', content: png, engine: 'playwright-chromium' });
        return { sha256: row.sha256 };
      },
    },
  });
  const engines = loaded.status === 'ready' ? [loaded.engine] : [];
  // Startup diagnostic (DW-024, ADR-026): derived from the same loader
  // outcome that builds the registry, so the printed availability can
  // never drift from what is actually registered. The absent case names
  // the supported source/npm mode, because the single executable
  // externalises this optional package and cannot load it.
  const browserDiagnostic = loaded.status === 'ready'
    ? 'devweft serve: browser engine playwright-chromium ready\n'
    : `devweft serve: browser checks unavailable (optional playwright not loadable here; supported source/npm mode: ${loaded.offer.installCommand})\n`;
  return {
    manager: createBrowserManager({ registry: createBrowserRegistry(engines) }),
    evidence,
    browserDiagnostic,
  };
}

interface LiveAttempt {
  taskId: string;
  token: number;
  attempt: number;
  handle: ExecutionHandle;
  socketServer?: AttemptSocketServerHandle | undefined;
  capability: string;
  // --- M3-09 (design 1): last activity (epoch ms, in memory only) ---
  lastActivityAt: number;
  /** True once a stall stop has been issued for this attempt (test seam). */
  stalled?: boolean;
  /**
   * R-N01: an owner cancel/pause stop is in flight — the exit handler skips
   * `applyAttemptExit` because the command owns the transition (exactly one).
   */
  ownerStopped?: boolean;
  /** ORC-20: stopped by DevWeft after a successful task_complete (a normal end). */
  stoppedAfterReport?: boolean;
  /** Settles once the exit evidence and lifecycle transition are recorded. */
  exitHandled?: Promise<void>;
  /**
   * architect-tiers: the first provider plan-limit line seen in this
   * attempt's output. Recorded once, so a repeating prompt cannot flood the
   * event stream or overwrite a newer pause.
   */
  stopSignalRecorded?: boolean;
  /**
   * runtime-limit-pause-respected: the stop paused at least one account until
   * a named reset, so this attempt's exit is a limit pause (no retry consumed).
   */
  limitPaused?: boolean;
  /**
   * parallel-worker-guard: one `worker-needs-input` event per attempt when the
   * worker asks a real question. A provider limit is never this state.
   */
  needsInputRecorded?: boolean;
}

function slugFor(taskId: string, branch: string | null | undefined): string {
  const prefix = `task/${taskId}-`;
  if (branch && branch.startsWith(prefix)) return branch.slice(prefix.length);
  return taskId.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || taskId;
}

/**
 * Read `/proc/<pid>/stat` field 22 (start ticks) + kernel boot id for a
 * freshly launched worker (M1-12 restart identity). Best effort: any read
 * failure returns nulls, which reconciliation later treats as ambiguous —
 * never as gone.
 */
/** ORC-16: is `sha` reachable from `refs/heads/<branch>` in the repository? False when unknown. */
export function commitIsInBranch(repositoryPath: string, sha: string, branch: string): boolean {
  if (!/^[0-9a-f]{7,64}$/i.test(sha) || branch.startsWith('-')) return false;
  try {
    execFileSync('git', hardenedGitArgs(['-C', repositoryPath, 'merge-base', '--is-ancestor', sha, `refs/heads/${branch}`]), {
      env: hardenedGitEnv(), stdio: ['ignore', 'ignore', 'ignore'],
    });
    return true;
  } catch {
    return false;
  }
}

/** The task's change as a diff against its base, capped; '' when unknown. */
const isFullSha = (v: unknown): v is string => typeof v === 'string' && /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(v);

export function diffAgainstBase(checkoutPath: string, base: string | null): string {
  if (base === null || base === '') return '';
  try {
    return execFileSync('git', hardenedGitArgs(['-C', checkoutPath, 'diff', '--no-color', `${base}...HEAD`]), {
      encoding: 'utf8', env: hardenedGitEnv(), stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 32 * 1024 * 1024,
    }).slice(0, REVIEW_DIFF_MAX + 1);
  } catch {
    return '';
  }
}

/** ORC-15: does the checkout HEAD carry commits beyond the task base? False when unknown. */
export function commitsAheadOfBase(checkoutPath: string, base: string | null): boolean {
  if (base === null || base === '') return false;
  try {
    const out = execFileSync('git', hardenedGitArgs(['-C', checkoutPath, 'rev-list', '--count', `${base}..HEAD`]), {
      encoding: 'utf8', env: hardenedGitEnv(), stdio: ['ignore', 'pipe', 'ignore'],
    });
    return Number(out.trim()) > 0;
  } catch {
    return false;
  }
}

/**
 * commit-leftover-work: a worker that exited cleanly without reporting may
 * leave finished work uncommitted. Commit it (hooks off, DevWeft identity, no
 * signing) so ORC-15 sends it to review instead of re-running the task.
 * True only when a commit was made.
 */
/** The host user's own `core.excludesFile` (global config only, read outside any checkout), or null. */
function hostExcludesFile(): string | null {
  try {
    const out = execFileSync('git', ['config', '--global', '--path', '--get', 'core.excludesFile'], {
      encoding: 'utf8', cwd: homedir(), stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    return out === '' ? null : out;
  } catch {
    return null;
  }
}

export function commitLeftoverWork(checkoutPath: string, taskId: string, skillPaths: readonly string[] = []): boolean {
  // Hardened env drops global config; keep the user's global ignore list so files they ignore stay out.
  const excludes = hostExcludesFile();
  const keep = excludes === null ? [] : ['-c', `core.excludesFile=${excludes}`];
  const git = (args: string[]): string => execFileSync('git', hardenedGitArgs(['-C', checkoutPath, ...keep, ...args]), {
    encoding: 'utf8', env: hardenedGitEnv(), stdio: ['ignore', 'pipe', 'ignore'],
  });
  try {
    // `git add` runs filter drivers, which a worker can define in checkout config: never stage then.
    try {
      if (git(['config', '--get-regexp', '^filter\\.']).trim() !== '') return false;
    } catch { /* exit 1: no filter configured */ }
    // DevWeft's own activated skill copies are not the worker's work.
    const skip = skillPaths.map((p) => `:(exclude,top)${relative(checkoutPath, p).split(sep).join('/')}`);
    if (git(['status', '--porcelain', '--', '.', ...skip]).trim() === '') return false;
    git(['add', '-A', '--', '.', ...skip]);
    git(['-c', 'user.name=DevWeft', '-c', 'user.email=devweft@localhost.invalid', '-c', 'commit.gpgsign=false',
      'commit', '-q', '-m', `DevWeft: commit work task ${taskId} left uncommitted (no task_complete)`]);
    return true;
  } catch {
    return false;
  }
}

function headOf(checkoutPath: string): string | null {
  try {
    return execFileSync('git', hardenedGitArgs(['-C', checkoutPath, 'rev-parse', 'HEAD']), {
      encoding: 'utf8', env: hardenedGitEnv(), stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return null;
  }
}

function readProcessIdentity(pid: number): { startTicks: bigint | null; bootId: string | null } {
  let bootId: string | null = null;
  try {
    bootId = readFileSync('/proc/sys/kernel/random/boot_id', 'utf8').trim();
  } catch { /* no procfs (macOS): identity stays unreadable */ }
  let startTicks: bigint | null = null;
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, 'utf8');
    const close = stat.lastIndexOf(')');
    if (close >= 0) {
      const fields = stat.slice(close + 2).split(/\s+/);
      const raw = fields[19];
      if (raw !== undefined && /^\d+$/.test(raw)) startTicks = BigInt(raw);
    }
  } catch { /* process already exited or no procfs */ }
  return { startTicks, bootId };
}

/**
 * Serve dispatch (M1-12): after startup reconciliation, launch eligible
 * leased work through the checkout + process execution ports. Per attempt:
 * create/resume the checkout, bind the per-attempt socket, record attempt
 * identity + `attempt-launched`, start the worker, and on exit record
 * `attempt-exited` and unlink the socket. The controller (this process) is
 * the only store writer; the worker gets no database path.
 */
export function createServeDispatcher(options: ServeDispatcherOptions): ServeDispatcher {
  const { store, controller, logger } = options;
  // M8-04: candidate list read at each dispatch (function form), so a
  // catalogue/account rebuild mid-run is seen without a restart.
  const candidatesNow = (): readonly Candidate[] =>
    (typeof options.candidates === 'function' ? options.candidates() : options.candidates);
  const checkoutProvider = options.checkoutProvider ?? createCheckoutProvider();
  const sandbox = options.sandbox ?? createSandboxBackend();
  const level = options.level ?? 'L0';
  // One SkillRegistry per serve process over the controller data root
  // (M3-08, ADR-024; design decision 1). Tests may inject one.
  const skillRegistry = options.skillRegistry ?? (options.dataRoot ? new SkillRegistry(store, options.dataRoot) : undefined);
  // M7-04 (DW-025): one specialist activator per serve process over the
  // shared store + data root, started through the plugin host sandbox.
  // Tests may inject one. Absent dataRoot ⇒ no activator ⇒ no specialist
  // is ever started (fail closed). The eligibility context reads the
  // dispatcher clock lazily so pause windows judge against dispatch time.
  const dispatchNow = options.now ?? Date.now;
  const specialists: SpecialistActivator | undefined = options.specialists
    ?? (options.dataRoot
      ? createSpecialistActivator({
          store,
          dataRoot: options.dataRoot,
          host: options.pluginHost ?? createPluginHost({ backend: sandbox }),
          evidence: createEvidenceStore({ store, dataRoot: options.dataRoot }),
          eligibleModels: () => candidatesNow(),
          eligibilityContext: {
            role: 'worker',
            minContext: 0,
            get now() {
              return dispatchNow();
            },
            policy: { spend: 'budget', approvedUnknown: new Set() },
            project: { trainingConsent: false },
          },
        })
      : undefined);
  // [m2-07] Backend selection (ADR-038): injected backend wins (tests);
  // `executionBackend: 'agent-manager'` opts into visible runner-native
  // sessions; anything else is the default process backend. An absent
  // `agent-manager` CLI refuses starts cleanly — serve never crashes on it.
  const backend: ExecutionBackend = options.backend ?? (options.executionBackend === 'agent-manager'
    ? createAgentManagerExecutionBackend({ controller, logger })
    : createProcessExecutionBackend({
        sandbox,
        controller,
        logger,
        ...(options.definitions !== undefined ? { definitions: options.definitions } : {}),
        ...(options.defaultDefinitionId !== undefined ? { defaultDefinitionId: options.defaultDefinitionId } : {}),
        ...(options.opencodeProviders !== undefined ? { opencodeProviders: options.opencodeProviders } : {}),
        ...(options.resolveAgents !== undefined
          ? {
              definitionsProvider: options.resolveAgents.definitions,
              isAgentDisabled: (definitionId) => options.resolveAgents?.isDisabled(definitionId) === true,
              // Review item 5: no floor config key exists, so the floor is
              // the existing sandbox default (serve's selected level, below).
              sandboxFloor: options.level ?? 'L0',
              // Review item 4: audited attempt-refused for an executable
              // whose trust checks fail at start (changed since registration).
              onExecutableUntrusted: ({ taskId, agentId, reason }) => {
                const row = store.getTask(taskId);
                const lease = store.currentLease(taskId);
                // The start is retried every serve pass under the same lease:
                // record the refusal once per lease, not once per pass.
                if (row && lease) {
                  recordRefusalOnce(row, taskId, lease, { reason: 'agent-executable-untrusted', detail: reason, agentId });
                  return;
                }
                store.appendEvent({
                  projectId: row?.projectId ?? null,
                  taskId,
                  kind: 'attempt-refused',
                  actor: 'scheduler',
                  payload: { reason: 'agent-executable-untrusted', detail: reason, agentId },
                });
              },
            }
          : {}),
        parentEnv: options.parentEnv ?? process.env,
        ...(options.toolchainPaths !== undefined ? { toolchainPaths: options.toolchainPaths } : {}),
        ...(options.secretEnv !== undefined ? { secretEnv: options.secretEnv } : {}),
        ...(options.overlayProviderBlock !== undefined ? { overlayProviderBlock: options.overlayProviderBlock } : {}),
      }));
  const live = new Map<string, LiveAttempt>();
  // --- M3-09 (design 1/2): injectable clock + stall threshold ---
  const now = options.now ?? Date.now;
  const stallMs = Math.max(1, Math.floor((options.stallMinutes ?? 15) * 60_000));
  // Startup snapshot: reconciliation covers attempts that predate this
  // dispatcher instance. Attempts leased by this process afterwards are
  // owned here and must never be reconciled against themselves.
  const startupAttempts = new Map(store.listOpenAttempts().map((a) => [`${a.taskId}:${a.token}`, a]));
  let reconciled = false;
  let dispatchChain: Promise<DispatchResult[]> = Promise.resolve([]);

  // --- M3-09 (design 2): stall check on each dispatcher tick. An attempt
  // idle beyond stallMs is stopped through the backend's existing stop
  // (whole process tree); the event is recorded before the stop so the
  // exit mapping and the escalation reasons see it. The task leaves
  // `running` via the controller: -> retryable, or the tick's phase 3
  // fails it when the budget is used (which emits supervision.escalated).
  // R-C01: a live, unstalled attempt keeps its task lease, renewed with the
  // lease's own lifetime before the scheduler's expiry sweep; a dead or
  // stalled worker stops renewing and expires as before.
  // acceptance-gate-gaps: exited attempts whose checks are still running. Their
  // lease is renewed, but they are outside stall detection.
  const checking = new Map<string, LiveAttempt>();
  function renewLiveLeases(): void {
    for (const rec of [...live.values(), ...checking.values()]) {
      if (rec.stalled) continue;
      const lease = store.currentLease(rec.taskId);
      if (!lease || lease.token !== rec.token) continue;
      try {
        store.renewLease(rec.taskId, lease.owner, rec.token, lease.expiry - lease.renewedAt);
      } catch { /* store closing during shutdown */ }
    }
  }

  async function checkStalled(): Promise<void> {
    const at = now();
    for (const rec of live.values()) {
      if (rec.stalled) continue;
      // Only judge attempts the store still shows running: a leased task
      // whose worker has not started yet (or already completed) is not a
      // stall.
      const row = store.getTask(rec.taskId);
      if (!row || row.status !== 'running') continue;
      const idleMs = at - rec.lastActivityAt;
      if (idleMs <= stallMs) continue;
      rec.stalled = true;
      try {
        store.appendEvent({
          projectId: row.projectId,
          taskId: rec.taskId,
          kind: 'attempt-stalled',
          actor: 'scheduler',
          payload: { token: rec.token, attempt: rec.attempt, idleMs, reason: 'stalled' },
        });
      } catch { /* store closing during shutdown */ }
      logger.log('warn', 'serve', 'attempt stalled', { task: rec.taskId, attempt: rec.attempt, token: rec.token, idleMs });
      try {
        await backend.stop(rec.handle, options.stallStopReason ?? 'operator-stop');
        // Wait for the exit evidence (recorded by the exit handler above)
        // so the transition below and any escalation read a complete row.
        await rec.handle.exit.catch(() => undefined);
      } catch { /* already exited */ }
      // Map the stalled exit: running -> retryable (consuming the attempt).
      // When the budget is already used the scheduler tick's phase 3 moves
      // retryable -> failed and emits supervision.escalated exactly once.
      try {
        const current = store.getTask(rec.taskId);
        if (current?.status === 'running') {
          controller.transition(rec.taskId, 'retryable', { actor: 'scheduler', reason: 'stalled' });
        }
      } catch { /* task moved under us (completed/parked): its state stands */ }
    }
  }

  async function ensureReconciled(): Promise<void> {
    if (reconciled) return;
    reconciled = true;
    // Filtered startup reconciliation: run the standard pass through a
    // store facade that only exposes the startup snapshot. Attempts leased
    // by this process afterwards (recorded while we run) are untouched.
    const baseProbe = options.reconcile?.probe ?? createLinuxProcessIdentityProbe();
    const startupKeys = new Set(startupAttempts.keys());
    const scopedStore = new Proxy(store, {
      get(target, prop) {
        if (prop === 'listOpenAttempts') {
          return () => target.listOpenAttempts().filter((a) => startupKeys.has(`${a.taskId}:${a.token}`));
        }
        const value = Reflect.get(target, prop, target);
        return typeof value === 'function' ? value.bind(target) : value;
      },
    }) as Store;
    await reconcileStartup(scopedStore, controller, {
      ...options.reconcile,
      probe: baseProbe,
    });
    // M3-09 design 1: after a restart, the reconciliation start time counts
    // as activity for any attempt it left running — an attempt is never
    // judged stalled on stale pre-restart silence.
    const restartAt = now();
    for (const att of store.listOpenAttempts()) {
      const rec = live.get(`${att.taskId}:${att.token}`);
      if (rec) rec.lastActivityAt = restartAt;
    }
    // Reconciliation may have returned gone attempts to `ready`; the tick
    // leases them so this pass can dispatch recovered work.
    controller.tick();
  }

  /**
   * Record an `attempt-refused` event once per (lease token, attempt, reason).
   * The serve loop re-dispatches every second and a decision-time refusal
   * (no repository, no candidate, ...) holds until the lease expires or the
   * config changes, so an unguarded append floods the store (one event per
   * second per task) and every event stream client repaints for each one.
   * The look-back is the task's newest events, never the whole project.
   */
  function recordRefusalOnce(
    row: { projectId: string; attempt?: number | null },
    taskId: string,
    lease: { token: number },
    payload: { reason: string } & Record<string, unknown>,
  ): void {
    const attempt = row.attempt ?? 1;
    const alreadyRecorded = store
      .listEvents({ taskId, newestFirst: true, limit: 20 })
      .some((e) => {
        const p = e.payload as { token?: unknown; attempt?: unknown; reason?: unknown } | null;
        return e.kind === 'attempt-refused' && p?.token === lease.token && p?.attempt === attempt && p?.reason === payload.reason;
      });
    if (alreadyRecorded) return;
    store.appendEvent({
      projectId: row.projectId,
      taskId,
      kind: 'attempt-refused',
      actor: 'scheduler',
      payload: { token: lease.token, attempt, ...payload },
    });
  }

  async function dispatchOne(taskId: string): Promise<DispatchResult | null> {
    const row = controller.getTask(taskId);
    if (!row) return null;
    if (row.status !== 'leased' && row.status !== 'running') return null;
    const lease = store.currentLease(taskId);
    if (!lease) return null;
    if (live.has(`${taskId}:${lease.token}`) || checking.has(`${taskId}:${lease.token}`)) return null;
    // M8-05 correction 2 (#79): a task still `running` with NO live attempt
    // under its lease is a dead attempt — never a fresh launch. The exit
    // handler moves exited attempts out of `running` (fenced applyAttemptExit),
    // so reaching here with `running` means the process vanished without an
    // exit reaching this dispatcher (restart, legacy state): launching again
    // under the SAME token is exactly the relaunch loop. Refuse; lease
    // expiry / startup reconciliation own recovery. (`leased` with no live
    // attempt still launches — a failed START never reached `running`, so
    // the M8-04 re-dispatch intent is preserved.)
    if (row.status === 'running') {
      logger.log('warn', 'serve', 'attempt already exited: refusing relaunch under same lease', { task: taskId, token: lease.token, attempt: row.attempt ?? 1 });
      // Per-task dispatch isolation (D6): record the refusal against this
      // task alone (deduplicated by token+attempt — the condition persists
      // until expiry/reconciliation, and the 1 s serve loop must not flood
      // the store). The loop continues to sibling leased tasks.
      const reason = 'running-without-live-attempt';
      recordRefusalOnce(row, taskId, lease, { reason });
      return { taskId, token: lease.token, attempt: row.attempt ?? 1, outcome: 'refused', reason };
    }

    const attemptId = `${taskId}-${row.attempt ?? 1}`;
    const repositoryPath = options.repositories[row.projectId];
    if (!repositoryPath) {
      recordRefusalOnce(row, taskId, lease, { reason: 'no-repository-configured' });
      return { taskId, token: lease.token, attempt: row.attempt ?? 1, outcome: 'refused', reason: 'no-repository-configured' };
    }

    // Candidate: the controller leased this task to the first eligible
    // candidate; resolve the same way for the execution launch.
    // M9-04 (ADR-041 decision 6): when the coder role configures an
    // enabled non-empty chain, the launch candidate is the preview's
    // active coder model instead; a blocked chain refuses the launch
    // naming the role. The lease owner (fencing) is unchanged in every
    // case, and an empty chain keeps today's resolution exactly.
    const candidatesAtDispatch = candidatesNow();
    const byKey = new Map(candidatesAtDispatch.map((c) => [`${c.provider}/${c.model}`, c]));
    // The lease owner carries the account (`provider/model/account`, as controller ownerFor):
    // match it exactly first, or failover to a deputy launched the first (paused) candidate.
    const leased = candidatesAtDispatch.find((c) => (c.account?.id ? `${c.provider}/${c.model}/${c.account.id}` : `${c.provider}/${c.model}`) === lease.owner);
    let candidate: Candidate | undefined = leased ?? byKey.get(lease.owner) ?? candidatesAtDispatch[0];
    if (options.roles) {
      const coder = assignmentFor(options.roles(), 'coder');
      if (coder.enabled && coder.chain.length > 0) {
        const preview = previewRoles(options.roles(), candidatesAtDispatch, {
          role: 'worker',
          minContext: 0,
          now: now(),
          policy: { spend: 'budget', approvedUnknown: new Set() },
          project: { trainingConsent: true },
        });
        const coderRow = preview.roles.find((r) => r.role === 'coder');
        const key = coderRow?.active ?? null;
        if (key === null) {
          recordRefusalOnce(row, taskId, lease, { reason: 'no-eligible-candidate', role: 'coder' });
          return { taskId, token: lease.token, attempt: row.attempt ?? 1, outcome: 'refused', reason: 'no-eligible-candidate' };
        }
        const chosen = byKey.get(key);
        if (chosen) candidate = chosen;
      }
    }
    // architect-tiers: architecture and review work run on the active
    // architect (primary, or a backup while the primary is limit-paused)
    // and on the ladder step for the task's weight. The plan is rebuilt
    // at each dispatch from the recorded pauses, so the hand-back to the
    // primary happens by itself once the pause ends — no timer, no second
    // store of state.
    const taskRole = row.role;
    if ((taskRole === 'architect' || taskRole === 'reviewer') && options.architecture) {
      const plan = options.architecture();
      if (plan.issues.length > 0) {
        recordRefusalOnce(row, taskId, lease, { reason: 'architecture-config-invalid', role: taskRole, detail: plan.issues.join('; ') });
        return { taskId, token: lease.token, attempt: row.attempt ?? 1, outcome: 'refused', reason: 'architecture-config-invalid' };
      }
      const asStrings = (value: unknown): string[] =>
        Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
      const at = now();
      const choice = chooseArchitectModel(
        plan.config,
        {
          objective: row.objective,
          acceptanceCriteria: row.acceptanceCriteria,
          selectedSkills: asStrings(row.selectedSkills),
          dependencies: asStrings(row.dependencies),
          attempt: row.attempt,
        },
        {
          now: at,
          availableModels: [...byKey.keys()],
          pauses: pausesFromStore(store, at),
        },
      );
      if (choice === null) {
        recordRefusalOnce(row, taskId, lease, { reason: 'no-architect-model', role: taskRole });
        return { taskId, token: lease.token, attempt: row.attempt ?? 1, outcome: 'refused', reason: 'no-architect-model' };
      }
      // The plan only returns a key it was given, so this lookup holds; a
      // missing entry still falls to the shared no-candidate refusal below.
      candidate = byKey.get(choice.model);
      store.appendEvent({
        projectId: row.projectId,
        taskId,
        kind: 'architect-launch',
        actor: 'scheduler',
        payload: {
          token: lease.token,
          attempt: row.attempt ?? 1,
          role: taskRole,
          tier: choice.tierId,
          model: choice.model,
          weight: choice.weight,
          step: choice.step,
          onBackup: choice.onBackup,
          handbackAt: choice.handbackAt,
        },
      });
    }
    if (!candidate) {
      recordRefusalOnce(row, taskId, lease, { reason: 'no-candidate' });
      return { taskId, token: lease.token, attempt: row.attempt ?? 1, outcome: 'refused', reason: 'no-candidate' };
    }

    let checkout: Checkout;
    try {
      checkout = await checkoutProvider.create({
        repositoryPath,
        checkoutsRoot: options.checkoutsRoot,
        projectId: row.projectId,
        taskId,
        slug: slugFor(taskId, row.branch),
        ...(row.baseRef ? { baseRef: row.baseRef } : {}),
      });
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      recordRefusalOnce(row, taskId, lease, { reason: `checkout-failed: ${reason}` });
      return { taskId, token: lease.token, attempt: row.attempt ?? 1, outcome: 'failed', reason: `checkout-failed: ${reason}` };
    }

    // R-M04 (#115) correction: record the resolved base commit on the task
    // row (existing `base_ref` column; only while still null) so the
    // completion leak scan diffs the real range instead of refusing a
    // task created without an explicit base ref. Best-effort: the scan's
    // merge-base fallback covers a failed recording for legacy rows.
    if (checkout.baseSha !== undefined && checkout.baseSha !== '') {
      try {
        store.recordTaskBaseRef(taskId, checkout.baseSha);
      } catch {
        // Recording is best-effort here; the scan falls back to merge-base.
      }
    }

    // sequential-drafted-tasks: a NEW branch (baseSha set; undefined on
    // resume) gets each reviewed, not yet integrated dependency merged in,
    // so the dependant builds on that work. A failure is recorded and the
    // task starts from its clean base.
    if (checkout.baseSha !== undefined) {
      const reviewedDeps = (Array.isArray(row.dependencies) ? (row.dependencies as string[]) : [])
        .map((id) => controller.getTask(id))
        .filter((dep): dep is NonNullable<typeof dep> => dep !== null && dep.status === 'reviewed')
        .map((dep) => ({ id: dep.id, branch: dep.branch ?? `task/${dep.id}-${slugFor(dep.id, dep.branch)}`, checkoutPath: join(options.checkoutsRoot, dep.projectId, dep.id) }));
      if (reviewedDeps.length > 0) {
        const { skipped } = mergeDependencyBranches(checkout.path, reviewedDeps);
        for (const s of skipped) {
          store.appendEvent({ projectId: row.projectId, taskId, kind: 'dependency-merge-skipped', actor: 'scheduler', payload: s });
        }
      }
      // A request-changes follow-up keeps the reviewed work: the rejected original's branch is merged in,
      // so the worker fixes only what the reviewer asked instead of rebuilding from scratch.
      const orig = typeof row.retryOf === 'string' ? controller.getTask(row.retryOf) : null;
      const askedChanges = orig !== null && orig.status === 'rejected' && store.listEvents({ taskId: orig.id, newestFirst: true, limit: 50 }).some((e) => {
        const p = e.payload as { command?: unknown; followUpId?: unknown } | null;
        return e.kind === 'task-command' && p?.command === 'request-changes' && p?.followUpId === taskId;
      });
      if (orig !== null && askedChanges) {
        const prev = { id: orig.id, branch: orig.branch ?? `task/${orig.id}-${slugFor(orig.id, orig.branch)}`, checkoutPath: join(options.checkoutsRoot, orig.projectId, orig.id), message: `Carry over the work of ${orig.id}, sent back for changes` };
        const { merged, skipped } = mergeDependencyBranches(checkout.path, [prev]);
        store.appendEvent({ projectId: row.projectId, taskId, kind: merged.length > 0 ? 'previous-work-merged' : 'previous-work-merge-skipped', actor: 'scheduler', payload: merged.length > 0 ? { from: orig.id } : skipped[0] ?? { dependency: orig.id } });
      }
    }

    // Dispatch-time skill activation (M3-08, ADR-024; design decisions 1–3):
    // after the checkout exists and before `backend.start`, activate each
    // selected skill through the one controller registry. Any refusal
    // refuses the whole attempt — no partial launch with a subset — records
    // `attempt-refused {reason: 'skill-refused', skills}`, releases the
    // lease exactly as other launch refusals do at the store level, and
    // never calls `backend.start`. Tasks without selected skills are
    // unchanged.
    const selectedSkills = Array.isArray(row.selectedSkills) ? (row.selectedSkills as string[]) : [];
    let activatedSkillPaths: string[] = [];
    // live-agent-sessions: a task may name its agent CLI and model; unset
    // keeps the selection chain below (default: the OpenCode free route).
    const taskAgentId = typeof row.agentId === 'string' && row.agentId !== '' ? row.agentId : undefined;
    const taskModel = typeof row.model === 'string' && row.model !== '' ? row.model : undefined;
    // A refused skill cannot succeed on retry: block the task (leased ->
    // ready -> blocked) so it is not re-dispatched every tick; a human
    // unblocks it after approving the skill.
    const blockOnSkillRefusal = (): void => {
      store.releaseLease(taskId, lease.owner, lease.token);
      options.controller.transition(taskId, 'ready', { actor: 'scheduler', reason: 'skill-refused' });
      options.controller.blockReady(taskId, 'skill-refused');
    };
    if (selectedSkills.length > 0) {
      if (!skillRegistry) {
        store.appendEvent({
          projectId: row.projectId,
          taskId,
          kind: 'attempt-refused',
          actor: 'scheduler',
          payload: {
            token: lease.token,
            attempt: row.attempt ?? 1,
            reason: 'skill-refused',
            skills: selectedSkills.map((name) => ({ name, digest: null, reason: `skill ${name} is not approved (no registry configured)` })),
          },
        });
        blockOnSkillRefusal();
        return { taskId, token: lease.token, attempt: row.attempt ?? 1, outcome: 'refused', reason: 'skill-refused' };
      }
      // Agent id: the runner adapter id (the same id `skillPathsFor` takes).
      // Candidates carry only provider/model, so the runner is the SELECTED
      // agent (review item 9), else the backend's default definition.
      const selectedAgentId = taskAgentId ?? options.resolveAgents?.selectedDefinitionId?.();
      const agentId = (selectedAgentId !== undefined && backend.definitions().some((d) => d.id === selectedAgentId)
          ? selectedAgentId
          : undefined)
        ?? backend.definitions().find((d) => d.id === options.defaultDefinitionId)?.id
        ?? backend.definitions()[0]?.id
        ?? 'opencode';
      const activation = skillRegistry.activate(taskId, selectedSkills, {
        checkoutPath: checkout.path,
        agentId,
        platform: process.platform === 'win32' || process.platform === 'darwin' ? process.platform : 'linux',
      });
      if (activation.refused.length > 0) {
        store.appendEvent({
          projectId: row.projectId,
          taskId,
          kind: 'attempt-refused',
          actor: 'scheduler',
          payload: {
            token: lease.token,
            attempt: row.attempt ?? 1,
            reason: 'skill-refused',
            skills: activation.refused.map((r) => ({ name: r.name, digest: r.digest, reason: r.reason })),
          },
        });
        blockOnSkillRefusal();
        return { taskId, token: lease.token, attempt: row.attempt ?? 1, outcome: 'refused', reason: 'skill-refused' };
      }
      activatedSkillPaths = activation.activated.map((a) => a.path);
    }

    // M7-04 (DW-025): specialist activation. After the lease exists and
    // skill activation passed, before `backend.start`: derive the needs
    // from `selectedSkills` tags `specialist:<tag>` (a tag with that
    // prefix is never a skill id) and activate only for this lease.
    // Failures never block the attempt — an adapter that cannot start
    // surfaces its tags as `missing` (capability unavailable) and the
    // worker runs without it; nothing unapproved is ever started here
    // because the activator re-verifies intake approval + digest.
    const specialistNeeds = selectedSkills
      .filter((s) => s.startsWith('specialist:'))
      .map((s) => s.slice('specialist:'.length))
      .filter((tag) => tag !== '');
    if (specialists && specialistNeeds.length > 0) {
      try {
        await specialists.activateSpecialists({
          taskId,
          owner: lease.owner,
          token: lease.token,
          needs: specialistNeeds,
        });
      } catch (err) {
        try {
          specialists.deactivateAll({ taskId }).catch(() => undefined);
        } catch { /* nothing recorded to undo */ }
        store.appendEvent({
          projectId: row.projectId,
          taskId,
          kind: 'attempt-refused',
          actor: 'scheduler',
          payload: {
            token: lease.token,
            attempt: row.attempt ?? 1,
            reason: `specialist-activation-failed: ${err instanceof Error ? err.message : String(err)}`,
          },
        });
      }
    }

    // R-U02b (UF-08, design §2): resolve the launch definition through
    // the registry seam when wired. The backend re-checks the disabled
    // gate at start; a refusal here names `agent-disabled`, releases the
    // lease and blocks the task (the skill-refusal pattern) so the tick
    // loop cannot flood events, and the task stays schedulable elsewhere.
    // Review item 9: the SELECTED agent wins over the default/first rule —
    // a selected custom-cli agent is dispatched (its definition resolved
    // even when disabled, so the refusal still names `agent-disabled`).
    const selectedId = options.resolveAgents?.selectedDefinitionId?.();
    const launchDefinitionId = taskAgentId !== undefined
      ? taskAgentId
      : options.resolveAgents !== undefined
      ? (selectedId !== undefined && backend.definitions().some((d) => d.id === selectedId)
          ? selectedId
          : backend.definitions().find((d) => d.id === options.defaultDefinitionId)?.id
            ?? backend.definitions()[0]?.id
            ?? 'opencode')
      : undefined;
    // acceptance-gate-gaps: every run record of this attempt names what ran.
    let acceptance: McpAcceptanceSeam | undefined;
    if (options.acceptance) {
      const seam = options.acceptance;
      const defs = backend.definitions();
      const def = launchDefinitionId !== undefined
        ? defs.find((d) => d.id === launchDefinitionId)
        : defs.find((d) => d.id === options.defaultDefinitionId) ?? defs[0];
      const agent = launchDefinitionId ?? def?.id ?? null;
      const candidateModel = `${candidate.provider}/${candidate.model}`;
      const model = options.executionBackend === 'agent-manager' && options.backend === undefined
        ? candidateModel
        : taskModel ?? (def?.candidateModel === false ? null : candidateModel);
      acceptance = { run: (input) => seam.run({ ...input, agent, model }) };
    }

    // Per-attempt socket + capability (M1-12): the capability lives only in
    // the MCP child's environment — never in opencode.json, Git or logs.
    const attemptNo = row.attempt ?? 1;
    const capability = randomBytes(32).toString('hex');
    const socketPath = attemptSocketPath(options.runtimeRoot, attemptId);
    let socketServer: AttemptSocketServerHandle | undefined;
    {
      // --- M3-09 (design 1): a checkpoint or MCP tool call is activity.
      // The socket server applies calls through the controller's fenced
      // methods; wrap them so a successful checkpoint refreshes this
      // attempt's lastActivityAt without touching the mcp module.
      const activityController: Controller = new Proxy(controller, {
        get(target, prop) {
          if (prop === 'checkpoint') {
            return (...args: Parameters<Controller['checkpoint']>) => {
              const saved = target.checkpoint(...args);
              const rec = live.get(`${taskId}:${lease.token}`);
              if (rec) rec.lastActivityAt = now();
              return saved;
            };
          }
          const value = Reflect.get(target, prop, target);
          return typeof value === 'function' ? value.bind(target) : value;
        },
      });
      socketServer = createAttemptSocketServer({
        runtimeRoot: options.runtimeRoot,
        attemptId,
        taskId,
        owner: lease.owner,
        token: lease.token,
        capability,
        controller: activityController,
        store,
        ...(options.knowledge ? { knowledge: options.knowledge } : {}),
        ...(options.browser ? { browser: options.browser } : {}),
        ...(acceptance ? { acceptance } : {}),
        // M7-04b (DW-025): the dispatcher's activator, so this attempt's
        // worker lists this task's active specialist tools and calls them
        // through the fenced path. Absent ⇒ no specialist tool is exposed.
        ...(specialists ? { specialists } : {}),
      });
      try {
        await socketServer.listen();
      } catch (err) {
        socketServer = undefined;
        const reason = err instanceof Error ? err.message : String(err);
        recordRefusalOnce(row, taskId, lease, { reason: `socket-bind-failed: ${reason}` });
        return { taskId, token: lease.token, attempt: attemptNo, outcome: 'failed', reason: `socket-bind-failed: ${reason}` };
      }
    }

    // R-H13: undelivered owner notes go into this attempt's prompt; marked delivered only once it starts.
    const ownerNotes = promptNotes(store, taskId);
    // R-N01: a task resuming after an owner pause gets the synthetic note
    // prepended through the same pipeline (latest `task-command pause`
    // newer than the latest checkpoint transition).
    {
      let lastPauseId = -1;
      let lastCheckpointId = -1;
      for (const e of store.listEvents({ taskId })) {
        if (e.kind === 'task-command' && (e.payload as { command?: unknown } | null)?.command === 'pause') lastPauseId = e.id;
        if (e.kind === 'transition' && (e.payload as { to?: unknown } | null)?.to === 'checkpointed') lastCheckpointId = e.id;
      }
      if (lastPauseId > lastCheckpointId) {
        ownerNotes.notes.unshift({ text: 'Resumed after owner pause.', earlier: false });
      }
    }
    // ORC-15: what THIS attempt commits is measured from here, not from the task base.
    const startHead = headOf(checkout.path);
    let handle: ExecutionHandle;
    let launchedDefinitionId: string | undefined = launchDefinitionId;
    try {
      handle = await backend.start({
        taskId,
        lease: { owner: lease.owner, token: lease.token },
        candidate,
        checkout,
        // Names pass on only after successful activation (M3-08 decision 3).
        skills: selectedSkills,
        level,
        // R-C02 + default-quality-stack: the agent is told its task contract
        // and the project's real quality stack (missing capabilities omitted).
        prompt: buildTaskPrompt(row, ownerNotes.notes, {
          ...qualityStackForProject(checkout.path),
          ponytail: store.getPonytailLevel(row.projectId) as PonytailLevel,
          approvedSkills: selectedSkills,
        }),
        ...(launchDefinitionId !== undefined ? { definitionId: launchDefinitionId } : {}),
        ...(taskModel !== undefined ? { model: taskModel } : {}),
        mcpServerPath: options.mcpServerPath ?? mcpLaunchCommand(),
        attemptSocketPath: socketPath,
        capability,
      });
    } catch (err) {
      if (socketServer) await socketServer.close();
      const reason = err instanceof Error ? err.message : String(err);
      const isAgentDisabled = reason.startsWith('agent-disabled');
      // The event names the exact reason token (design §2); the full
      // refusal message rides as `detail` for humans. A start that keeps
      // failing is retried every serve pass: record it once per lease.
      recordRefusalOnce(
        row, taskId, lease,
        isAgentDisabled ? { reason: 'agent-disabled', detail: reason } : { reason },
      );
      if (isAgentDisabled) {
        store.releaseLease(taskId, lease.owner, lease.token);
        options.controller.transition(taskId, 'ready', { actor: 'scheduler', reason: 'agent-disabled' });
        options.controller.blockReady(taskId, 'agent-disabled');
        return { taskId, token: lease.token, attempt: attemptNo, outcome: 'refused', reason: 'agent-disabled' };
      }
      return { taskId, token: lease.token, attempt: attemptNo, outcome: 'refused', reason };
    }
    markNotesDelivered(store, taskId, attemptId, ownerNotes.undelivered);

    // Record durable process identity for the launched attempt (pid from
    // the sandbox handle, /proc start ticks + boot id on Linux) so a restart
    // can reconcile it. Best effort: a lease lost in the meantime refuses
    // the row and the attempt socket.
    try {
      const identity = handle.pid !== undefined ? readProcessIdentity(handle.pid) : { startTicks: null, bootId: null };
      store.recordAttempt({
        taskId,
        owner: lease.owner,
        token: lease.token,
        attempt: attemptNo,
        pid: handle.pid ?? null,
        startTicks: identity.startTicks,
        bootId: identity.bootId,
        // R-U02b: the launching agent definition (migration 19) — the
        // durable surface for the agent DELETE while-leased gate.
        ...(launchedDefinitionId !== undefined ? { agentId: launchedDefinitionId } : {}),
      });
    } catch {
      // Lease moved under us; the worker's own fenced calls will refuse.
    }

    store.appendEvent({
      projectId: row.projectId,
      taskId,
      kind: 'attempt-launched',
      actor: 'scheduler',
      payload: { token: lease.token, attempt: attemptNo, owner: lease.owner, pid: handle.pid ?? null },
    });
    logger.log('info', 'serve', 'attempt launched', { task: taskId, attempt: attemptNo, token: lease.token });

    const liveKey = `${taskId}:${lease.token}`;
    const rec: LiveAttempt = {
      taskId, token: lease.token, attempt: attemptNo, handle, socketServer, capability,
      lastActivityAt: now(),
    };
    live.set(liveKey, rec);
    // --- M3-09 (design 1): worker output is activity. onOutput replays
    // buffered lines immediately; every chunk refreshes lastActivityAt.
    handle.onOutput((_stream, line) => {
      rec.lastActivityAt = now();
      // architect-tiers: a plan-limit line is a provider stop, even when it
      // looks like a question to the user. Record it once and pause every
      // matching account until the reset the line names, so the scheduler
      // fails over to the next candidate instead of waiting for a person.
      if (rec.stopSignalRecorded === true) return;
      const signal = detectStopSignal(line, { now: now() });
      if (signal === null) {
        // A real question is the worker's own state, not a stop; record it
        // once so the architect/supervision view can answer it.
        if (rec.needsInputRecorded === true) return;
        const verdict = classifyWorkerOutput(line, { now: now() });
        if (verdict.state !== 'needs-input') return;
        rec.needsInputRecorded = true;
        try {
          store.appendEvent({
            projectId: row.projectId,
            taskId,
            kind: 'worker-needs-input',
            actor: 'scheduler',
            payload: {
              token: lease.token,
              attempt: attemptNo,
              reason: verdict.reason,
              evidence: verdict.evidence,
            },
          });
        } catch { /* store closing during shutdown */ }
        return;
      }
      rec.stopSignalRecorded = true;
      // ORC-04/06: the stop belongs to the candidate that actually ran (the
      // lease owner), whatever family the line names; with no reset named it
      // still pauses for the default backoff, so the exit counts as a limit
      // and the pause expiry re-admits the task (ORC-03).
      let pausedUntil: number | null = null;
      try {
        pausedUntil = controller.pauseCandidate({
          owner: lease.owner,
          pausedUntil: signal.resetsAt,
          reason: `runner-output:${signal.kind}`,
          taskId,
          projectId: row.projectId,
        });
        rec.limitPaused = true;
      } catch { /* store closing during shutdown */ }
      // The leased account alone when the route has one; otherwise every account of the family the line names.
      const leaseAccount = candidate.account?.id;
      const accounts = store.listAccounts().filter((account) => leaseAccount
        ? account.id === leaseAccount
        : signal.provider !== null && providerMatchesFamily(account.provider, signal.provider));
      for (const account of accounts) {
        if (pausedUntil === null) continue;
        try {
          store.setLimitPause({
            accountId: account.id,
            pausedUntil,
            resetSource: `runner-output:${signal.kind}`,
          });
          rec.limitPaused = true;
        } catch { /* the account vanished; the event below still records the stop */ }
      }
      try {
        store.appendEvent({
          projectId: row.projectId,
          taskId,
          kind: 'provider-stop-detected',
          actor: 'scheduler',
          payload: {
            token: lease.token,
            attempt: attemptNo,
            provider: signal.provider,
            kind: signal.kind,
            window: signal.window,
            disguised: signal.disguised,
            resetsAt: signal.resetsAt,
            evidence: signal.evidence,
            pausedAccounts: pausedUntil === null ? [] : accounts.map((account) => account.id),
          },
        });
      } catch { /* store closing during shutdown */ }
      logger.log('warn', 'serve', 'provider stop detected in worker output', {
        task: taskId,
        attempt: attemptNo,
        provider: signal.provider,
        kind: signal.kind,
        disguised: signal.disguised,
        resetsAt: signal.resetsAt,
      });
    });
    // ORC-20: a worker that reported complete but keeps running is stopped
    // after a short grace, so it never lingers and later exits "crashed".
    void handle.taskComplete.then((done) => {
      if (!done) return;
      setTimeout(() => {
        if (!live.has(liveKey) || rec.ownerStopped) return;
        if (store.getTask(taskId)?.status !== 'awaiting-review') return;
        rec.stoppedAfterReport = true;
        void backend.stop(handle, 'operator-stop').catch(() => undefined);
      }, 10_000).unref?.();
    }).catch(() => undefined);
    rec.exitHandled = handle.exit.then(async (exit) => {
      live.delete(liveKey);
      // ORC-20: an exit after a successful report is a normal end, never a crash.
      const reportedEarly = await handle.taskComplete.catch(() => false);
      const afterReport = rec.stoppedAfterReport === true || (reportedEarly && store.getTask(taskId)?.status === 'awaiting-review');
      // M7-04 (DW-025): the attempt ended — deactivate its specialists
      // (tools removed, in-flight calls aborted, adapters stopped) as the
      // first step of lease-end teardown, before any later dispatch.
      if (specialists) {
        void specialists.deactivateAll({ taskId }).catch(() => undefined);
      }
      // Record the exit outcome against the attempt first, then end it:
      // unlinking the socket must not delay the durable evidence.
      try {
        store.appendEvent({
          projectId: row.projectId,
          taskId,
          kind: 'attempt-exited',
          actor: 'scheduler',
          payload: {
            token: lease.token,
            attempt: attemptNo,
            owner: lease.owner,
            code: exit.code,
            reason: afterReport ? 'completed' : exit.reason,
            ...(afterReport && exit.reason !== 'completed' ? { rawReason: exit.reason, afterReport: true } : {}),
          },
        });
      } catch { /* store closing during shutdown */ }
      if (rec.socketServer) void rec.socketServer.close().catch(() => {});
      // M8-05 correction 2 (#79): apply exactly one fenced lifecycle
      // transition for this exit (worker-execution "Exit reasons map to
      // task-lifecycle events"). The MCP path may already have applied the
      // outcome (`task_complete` / checkpoint+stop); the controller treats
      // an already-moved task as a no-op. A clean exit with no report is
      // worker loss -> retryable with the lease released, so the task is
      // NEVER relaunched under this same token (the relaunch loop):
      // dispatchOne's `running` admission only ever sees a live attempt,
      // and a re-dispatch after a failed START stays safe because a task
      // that never reached `running` re-leases under a new token first.
      // R-N01: an owner stop (cancel/pause) owns the transition; the exit
      // handler must not apply a second one for this attempt.
      if (rec.ownerStopped) return;
      try {
        const reported = await handle.taskComplete.catch(() => false);
        // The stop may have landed while awaiting the report; re-check.
        if (rec.ownerStopped) return;
        // A stopped agent that exits on its own after pausing an account is a
        // limit pause, not worker loss: the retry budget is untouched.
        const reason = rec.limitPaused === true && (exit.reason === 'completed' || exit.reason === 'crashed')
          ? 'limit'
          : exit.reason as ExecutionExitReason;
        // ORC-15: a clean unreported exit that committed work goes to review.
        // `reported` can be a false positive (any output line naming task_complete), so it
        // does not gate this; the controller only looks while the task is still running.
        let commitsAhead = reason === 'completed' && commitsAheadOfBase(checkout.path, startHead);
        if (reason === 'completed' && !commitsAhead && !reported && commitLeftoverWork(checkout.path, taskId, activatedSkillPaths)) {
          commitsAhead = commitsAheadOfBase(checkout.path, startHead);
        }
        // acceptance-gate-gaps: unreported work passes the project's checks too.
        if (commitsAhead && acceptance) {
          const owned = (): boolean => {
            const held = store.currentLease(taskId);
            return held?.owner === lease.owner && held.token === lease.token && store.getTask(taskId)?.status === 'running';
          };
          if (owned()) {
            let verdict: Awaited<ReturnType<McpAcceptanceSeam['run']>> | null = null;
            checking.set(liveKey, rec);
            try {
              verdict = await acceptance.run({ taskId, owner: lease.owner, token: lease.token });
            } catch (err) {
              logger.log('warn', 'serve', 'checks after exit failed to run', { task: taskId, error: err instanceof Error ? err.message : String(err) });
            } finally {
              checking.delete(liveKey);
            }
            if (rec.ownerStopped) return;
            if (verdict === null || !owned()) {
              commitsAhead = false;
            } else if (verdict.status === 'failed') {
              if (verdict.final) {
                controller.blockTask(taskId, lease.owner, lease.token, 'checks-failed');
                store.releaseLease(taskId, lease.owner, lease.token);
                return;
              }
              store.appendEvent({
                projectId: row.projectId,
                taskId,
                kind: 'operator-note',
                actor: 'controller',
                payload: {
                  noteId: randomBytes(8).toString('hex'),
                  text: cleanNoteText(`Checks failed after the previous attempt exited:\n${verdict.report}`).slice(0, NOTE_MAX_CHARS),
                },
              });
              commitsAhead = false;
            }
          }
        }
        controller.applyAttemptExit({
          taskId,
          owner: lease.owner,
          token: lease.token,
          reason,
          ...(exit.stopReason !== undefined ? { stopReason: exit.stopReason as StopReason } : {}),
          reported,
          ...(commitsAhead ? { commitsAhead } : {}),
        });
      } catch { /* task moved under us / store closing: its state stands */ }
    });

    return { taskId, token: lease.token, attempt: attemptNo, outcome: 'launched' };
  }

  // ORC-13: remove finished task clones (merged at once, abandoned after the
  // retention window), at most once a minute.
  let lastCheckoutSweep = 0;
  function sweepCheckouts(): void {
    if (now() - lastCheckoutSweep < 60_000) return;
    lastCheckoutSweep = now();
    try {
      const liveTasks = new Set([...live.values()].map((r) => r.taskId));
      const pruned = pruneCheckouts({
        checkoutsRoot: options.checkoutsRoot,
        statusOf: (projectId, taskId) => {
          const row = store.getTask(taskId);
          return row && row.projectId === projectId ? row.status : null;
        },
        abandonedAt: (_projectId, taskId) => {
          let at: number | null = null;
          for (const e of store.listEvents({ taskId })) {
            const to = (e.payload as { to?: unknown } | null)?.to;
            if (e.kind === 'transition' && (to === 'cancelled' || to === 'rejected')) at = e.createdAt;
          }
          return at;
        },
        targetBranchOf: (projectId) => store.getProject(projectId)?.targetBranch ?? null,
        repositories: options.repositories,
        live: liveTasks,
        now: now(),
      });
      for (const p of pruned) {
        store.appendEvent({ projectId: p.projectId, taskId: p.taskId, kind: 'checkout-pruned', actor: 'scheduler', payload: { reason: p.reason, branchDeleted: p.branchDeleted } });
      }
    } catch (err) {
      logger.log('warn', 'serve', 'checkout sweep failed', { error: err instanceof Error ? err.message : String(err) });
    }
  }

  return {
    async reconcileAndTick(): Promise<void> {
      await ensureReconciled();
      // --- M3-09 (design 2): stall check runs on every dispatcher tick,
      // before the scheduler tick, so a stalled attempt's exit is mapped
      // through the controller in the same pass.
      await this.supervise();
      controller.tick();
    },
    async supervise(): Promise<void> {
      await checkStalled();
      renewLiveLeases();
      sweepCheckouts();
    },

    // --- M3-09 (design 1/4): activity snapshot + read-only supervision view ---
    activitySnapshot(): SupervisionActivity[] {
      const out: SupervisionActivity[] = [];
      for (const rec of live.values()) {
        const row = store.getTask(rec.taskId);
        out.push({
          taskId: rec.taskId,
          attempt: rec.attempt,
          owner: row ? (store.currentLease(rec.taskId)?.owner ?? '') : '',
          projectId: row?.projectId ?? null,
          lastActivityAt: rec.lastActivityAt,
        });
      }
      out.sort((x, y) => (x.taskId < y.taskId ? -1 : x.taskId > y.taskId ? 1 : x.attempt - y.attempt));
      return out;
    },

    supervisionView() {
      return buildSupervisionView(store, this.activitySnapshot(), now());
    },

    noteActivity(taskId: string, token: number): void {
      const rec = live.get(`${taskId}:${token}`);
      if (rec) rec.lastActivityAt = now();
    },

    async stopAttempt(taskId: string, reason: StopReason): Promise<{ stopped: boolean }> {
      // Newest live attempt for the task (any token): highest attempt wins.
      let newest: LiveAttempt | undefined;
      for (const rec of live.values()) {
        if (rec.taskId !== taskId) continue;
        if (!newest || rec.attempt > newest.attempt || (rec.attempt === newest.attempt && rec.token > newest.token)) {
          newest = rec;
        }
      }
      if (!newest) {
        for (const rec of checking.values()) {
          if (rec.taskId === taskId) { rec.ownerStopped = true; return { stopped: true }; }
        }
        return { stopped: false };
      }
      newest.ownerStopped = true;
      try {
        await backend.stop(newest.handle, reason);
      } catch { /* exit may still settle below; the command owns the state */ }
      await newest.handle.exit.catch(() => undefined);
      return { stopped: true };
    },

    dispatchLeased(): Promise<DispatchResult[]> {
      // Launches are serialized (one dispatch at a time); the returned
      // promise resolves once the attempts launched by *this* call have
      // exited and their exit evidence is recorded. Later calls are not
      // blocked behind earlier attempts' exits.
      const launched: LiveAttempt[] = [];
      const launchPhase = dispatchChain.then(async () => {
        await ensureReconciled();
        // --- M3-09 (design 2): stall check also runs on the dispatch tick,
        // before launching new work, so a silent attempt is stopped even
        // when no other tick calls reconcileAndTick.
        await checkStalled();
        const taskIds = new Set<string>();
        for (const att of store.listOpenAttempts()) taskIds.add(att.taskId);
        const results: DispatchResult[] = [];
        for (const taskId of [...taskIds].sort()) {
          const before = new Set(live.keys());
          // Per-task dispatch isolation (D6): a throwing launch path is
          // recorded against that task alone and never aborts the pass —
          // every leased id is attempted in one pass, in sorted order.
          try {
            const result = await dispatchOne(taskId);
            if (result) results.push(result);
          } catch (err) {
            const reason = err instanceof Error ? err.message : String(err);
            const row = store.getTask(taskId);
            const lease = store.currentLease(taskId);
            if (row && lease) {
              try {
                recordRefusalOnce(row, taskId, lease, { reason });
              } catch { /* store closing: the loop still continues */ }
            }
            logger.log('warn', 'serve', 'dispatch failed for task; continuing pass', { task: taskId, reason });
            results.push({ taskId, token: lease?.token ?? 0, attempt: row?.attempt ?? 1, outcome: 'refused', reason });
          }
          for (const key of live.keys()) {
            if (!before.has(key)) {
              const rec = live.get(key);
              if (rec) launched.push(rec);
            }
          }
        }
        return results;
      });
      dispatchChain = launchPhase.then(() => [], () => []);
      void launchPhase.catch(() => {});
      return launchPhase.then(async (results) => {
        await Promise.allSettled(launched.map((rec) => rec.exitHandled ?? rec.handle.exit));
        return results;
      });
    },

    async shutdown(): Promise<void> {
      // M7-04 (DW-025): deactivate every live specialist activation first
      // (tools removed, calls aborted, adapters stopped), then stop the
      // attempts themselves.
      if (specialists) {
        for (const rec of live.values()) {
          await specialists.deactivateAll({ taskId: rec.taskId }).catch(() => undefined);
        }
      }
      for (const rec of live.values()) {
        try {
          await backend.stop(rec.handle, 'controller-shutdown');
        } catch { /* already exited */ }
        if (rec.socketServer) await rec.socketServer.close().catch(() => {});
      }
      live.clear();
      // Checks still running leave the task for restart reconciliation.
      for (const rec of checking.values()) rec.ownerStopped = true;
      checking.clear();
    },
  };
}

/**
 * Build scheduler candidates from config `allowedRunners` (`provider/model`
 * keys) only (deferred M1-08, ADR-021/038). An identifier alone states no
 * price, listing or capabilities, so invent none: the entry stays empty and
 * unlisted, with no overlay. `eligible()` therefore reports the runner
 * unverified and not leased (ADR-021) while tasks still promote to `ready`
 * under the scheduler tick; a real catalogue entry lands with its owner task.
 */
export function candidatesFromConfig(config: Config): Candidate[] {
  const runners = config.get('allowedRunners') as string[];
  const candidates: Candidate[] = [];
  for (const key of runners) {
    const slash = key.indexOf('/');
    if (slash <= 0) continue;
    candidates.push({
      provider: key.slice(0, slash),
      model: key.slice(slash + 1),
      entry: {},
      listed: false,
    } satisfies Candidate);
  }
  return candidates;
}

/**
 * Merge bare `allowedRunners` candidates with reviewed overlay candidates
 * (M1-14): overlay entry replaces matching bare one by provider/model key.
 * Overlay entries whose key is not in `allowedRunners` are added unlisted:
 * visible in `devweft model list`, ineligible (`not-listed`) until allowed.
 */
export function mergeOverlayCandidates(candidates: readonly Candidate[], overlayEntries: Array<import('../models/index.ts').ReviewedOverlayEntry>, allowedRunners: string[]): Candidate[] {
  if (!overlayEntries || overlayEntries.length === 0) return [...candidates];
  // Every reviewed overlay entry becomes a candidate so `devweft model list`
  // shows it, but `listed` follows `allowedRunners`: eligible() reports
  // `not-listed` exactly when `listed` is false, so an entry the owner has
  // not allowed stays visible and never runnable (security review, R-V05).
  const allowed = new Set(allowedRunners);
  const overlay: Candidate[] = [];
  for (const entry of overlayEntries) {
    const key = `${entry.provider}/${entry.model}`;
    const hasSecretEnv = entry.secretEnv !== undefined && Object.keys(entry.secretEnv).length > 0;
    overlay.push({
      provider: entry.provider,
      model: entry.model,
      entry: {
        cost: entry.cost,
        limit: entry.limit,
        tool_call: entry.toolCall,
      },
      listed: allowed.has(key),
      overlay: {
        access: entry.access,
        trainsOnPrompts: entry.trainsOnPrompts,
      },
      ...(hasSecretEnv ? { account: { id: `overlay:${key}`, signedIn: true } } : {}),
    } satisfies Candidate);
  }
  const byKey = new Map(overlay.map((c) => [`${c.provider}/${c.model}`, c] as [string, Candidate]));
  const out: Candidate[] = [];
  for (const c of candidates) {
    const key = `${c.provider}/${c.model}`;
    out.push(byKey.get(key) ?? c);
  }
  // Add overlay entries that have no matching bare candidate.
  const bareKeys = new Set(candidates.map((c) => `${c.provider}/${c.model}`));
  for (const c of overlay) {
    const key = `${c.provider}/${c.model}`;
    if (!bareKeys.has(key)) out.push(c);
  }
  return out;
}

// ---------------------------------------------------------------------------
// M2-08a candidate/listing/gateway wiring
// ---------------------------------------------------------------------------

/** Outcome of reading the gateway token file; the token itself is never logged. */
export type GatewayTokenRead =
  | { token: string }
  | { absent: true }
  | { refused: string };

/**
 * Read the gateway token from `<config root>/gateway-token` (owner-only file
 * fallback, ADR-021 §4). The shared owner-only check drops to the same
 * stat/uid/mode rules as the reviewed overlay. The token is trimmed and is
 * never stored anywhere besides this return value, never logged, and never
 * placed in config. An absent file is not an error.
 */
export function readGatewayToken(configRoot: string): GatewayTokenRead {
  const path = join(configRoot, 'gateway-token');
  const check = checkOwnerOnlyFile(path);
  if ('absent' in check) return { absent: true };
  if (!check.ok) return { refused: check.reason };
  try {
    const raw = readFileSync(path, 'utf8');
    const token = raw.trim();
    return token === '' ? { absent: true } : { token };
  } catch {
    return { refused: 'gateway-token-unreadable' };
  }
}

/**
 * Listing source for serve: runs the OpenCode adapter, but converts any
 * unexpected throw into an error result so a broken runner never stops the
 * controller (scenario: Listing source failure lists nothing).
 */
export function createServeListingSource(): ListingSource {
  const listing = createOpenCodeListing();
  return async (): Promise<ListingResult> => {
    try {
      const result: ListingResult = await listing();
      return result;
    } catch (err) {
      return { error: `opencode listing failed: ${err instanceof Error ? err.message : String(err)}` };
    }
  };
}

/**
 * Rebuild scheduler candidates from stored evidence (M2-08a task 1.3/1.5):
 * snapshot, overlay rows, account state and the live listing through
 * `resolveCandidate`, gateway aliases through `resolveGatewayRoute`, ordered
 * by merit `rank()`. A listing failure is recorded as a `listing-failed`
 * event; absent evidence stays absent.
 */
export async function rebuildServeCandidates(
  store: Store,
  config: Config,
  listing: ListingSource,
  gateway?: Gateway,
  reviewOverlayEntries?: ReadonlyArray<import('../models/index.ts').ReviewedOverlayEntry>,
): Promise<{ candidates: BuiltCandidate[]; ranked: BuiltCandidate[] }> {
  const built = await buildCandidates(store, config, listing, gateway, { reviewOverlayEntries });
  for (const event of built.events) {
    store.appendEvent({
      kind: event.kind,
      actor: 'serve',
      payload: { source: event.source, detail: event.error },
    });
  }
  return { candidates: built.candidates, ranked: built.ranked };
}

/**
 * Create the gateway for serve when `gatewayBaseUrl` is set (decision 4):
 * the M2-05 OmniRoute adapter once, with the token from the owner-only
 * `gateway-token` file. When no base URL is configured no gateway exists
 * and no gateway request is ever made.
 */
export function createServeGateway(configRoot: string, baseUrl: string): Gateway | undefined {
  if (baseUrl.trim() === '') return undefined;
  const tokenRead = readGatewayToken(configRoot);
  let token: string | undefined;
  if ('token' in tokenRead) {
    token = tokenRead.token;
  } else if ('refused' in tokenRead) {
    // The refusal reason is recorded by the caller/doctor; no token is used.
    token = undefined;
  }
  return createOmniRouteGateway({ baseUrl, ...(token ? { token } : {}) });
}

/**
 * Network snapshot fetch for the opt-in refresh (decision 6): Node `fetch`
 * with a 30 s timeout and `redirect: 'error'` (a redirect could leave the
 * registered destination), targeting the M2-01 default destination.
 * Returns the parsed snapshot JSON; throws on any non-2xx or failure so
 * `refreshCatalogue` preserves the previous snapshot.
 */
export async function fetchSnapshotFromNetwork(destination: string): Promise<unknown> {
  const response = await fetch(destination, {
    method: 'GET',
    headers: { accept: 'application/json' },
    redirect: 'error',
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`catalogue refresh fetch failed (HTTP ${response.status})`);
  return (await response.json()) as unknown;
}

/**
 * The bundled model-rankings snapshot (free-model-router 3.9). Missing or
 * unreadable (e.g. a single-file build without the JSON) means no signals:
 * every model scores the neutral 0.5 on accuracy and popularity.
 */
function readRouterSnapshot(): SignalsSnapshot {
  try {
    return JSON.parse(readFileSync(new URL('../router/signals.snapshot.json', import.meta.url), 'utf8')) as SignalsSnapshot;
  } catch {
    return { date: '', sources: [], models: {} };
  }
}

/**
 * Remove this instance's discovery files (`livedata.json`, `ui-url.txt`) at
 * shutdown, guarded by the owning-instance check in `livedata.json`
 * (`pid === process.pid`). If a replacement instance has already taken over
 * discovery, both files belong to it and are preserved (ADR-017). Exported
 * for the focused serve test; `processPid` is injectable so the test models
 * the old instance shutting down after the replacement wrote the files.
 */
export function removeOwnedDiscoveryFiles(dataRootPath: string, processPid: number = process.pid): void {
  const livePath = join(dataRootPath, 'livedata.json');
  if (!existsSync(livePath)) return;
  let ownerPid: number | undefined;
  try {
    const parsed = JSON.parse(readFileSync(livePath, 'utf8')) as { pid?: number };
    ownerPid = parsed.pid;
  } catch { /* unreadable live data: ownership unproven, preserve both files */ }
  if (ownerPid !== processPid) return;
  for (const file of ['livedata.json', 'ui-url.txt']) {
    try {
      rmSync(join(dataRootPath, file), { force: true });
    } catch { /* discovery cleanup is best-effort */ }
  }
}

// --- R-P06a serve seam bindings (design-companions task 3.4; learning-paths
// task 1.4; ADR-017/018/021/028): the api module describes both seams
// structurally, but production wiring left them unwired, so configured serve
// answered 501 on `POST /v1/design-companions/:id/route-check` and on every
// `/v1/learning/projects/:projectId/missions/:missionId/...` route. These
// helpers bind the real backends at serve startup: the companions gate reads
// the catalogue cost class plus the evidenced route for the hinted
// provider/model (hints never upgrade a route on their own), with the paid
// allowance bound from config, and the mission-progress seam runs over the
// durable store with the registered-project authorisation hook and a
// production check context (argv runner, fs probe, loopback-aware fetcher)
// rooted at the learner's registered project path. Both seams fail closed:
// unknown companion ids throw the standard refusal (⇒ 404 at the api layer),
// unregistered projects and unloaded missions answer 404, and nothing here
// invents a route class, a mission, or an allow.

/** One evidenced model route keyed by provider/model (companion gate input). */
interface CompanionRouteHint {
  routeClass: CompanionRouteClass;
}

/**
 * Map the owner's catalogue hint to a gate route class. Only the priceClass
 * (`free`/`paid`/`unknown`) plus an authorised access overlay can evidence a
 * route; anything else stays `unknown` (unverifiable ⇒ refused by the gate).
 * `local` access is the verified free-local route (`priceClass` words local
 * free); `free-tier` access maps to `free-tier`; `api-key`/`subscription-cli`
 * with a zero-cost entry maps to `free-tier`; a priced entry maps to `paid`.
 */
function companionRouteClassFor(
  cls: 'free' | 'paid' | 'unknown',
  access: string | undefined,
): CompanionRouteClass {
  if (cls === 'unknown') return 'unknown';
  if (access === 'local') return 'local';
  if (cls === 'paid') return 'paid';
  // cls === 'free': a free route needs an authorised access class behind it.
  if (access === 'free-tier') return 'free-tier';
  if (access === 'api-key' || access === 'subscription-cli') return 'free-tier';
  // No verified access overlay: the catalogue price alone is not evidence.
  return 'unknown';
}

/**
 * Resolve the route class for an optional provider/model hint against the
 * stored catalogue snapshot + overlay rows (the same priceClass evidence
 * serve already uses for dashboard runs). Absent hints, or a hint with no
 * verified mapping (catalogue entry + authorised access overlay), stay
 * `unknown` — the gate refuses, never fabricates an allow from the hint
 * alone. A `local` access overlay in the store is the one verified free
 * route with no priced entry: `priceClass` words it free, and the gate
 * accepts it as the `local` route class.
 */
function resolveCompanionRoute(
  store: Store,
  hint: { provider?: string | undefined; model?: string | undefined } | undefined,
): CompanionRouteHint {
  if (hint === undefined || (hint.provider === undefined && hint.model === undefined)) {
    return { routeClass: 'unknown' };
  }
  const provider = hint.provider;
  const model = hint.model;
  const snapshot = new Map(
    store.listCatalogueSnapshot().map((r) => [`${r.provider}/${r.model}`, r.entry as ModelEntry]),
  );
  const overlays = new Map<string, string>();
  for (const row of store.listOverlayRows()) {
    if (row.model !== null) overlays.set(`${row.provider}/${row.model}`, row.access);
    else overlays.set(row.provider, row.access);
  }
  const key = provider !== undefined && model !== undefined ? `${provider}/${model}` : undefined;
  const access =
    (key !== undefined ? overlays.get(key) : undefined) ??
    (provider !== undefined ? overlays.get(provider) : undefined);
  const entry = key !== undefined ? snapshot.get(key) : undefined;
  if (entry === undefined && access === undefined) {
    return { routeClass: 'unknown' };
  }
  const cls = priceClass(entry, access);
  return { routeClass: companionRouteClassFor(cls, access) };
}

/**
 * The companions pre-dispatch gate binding (R-P06a): resolves the catalogue
 * entry and the evidenced route class, then delegates the decision to the
 * pure `checkCompanionDispatch` gate. The paid allowance is bound from the
 * handler's live config (`spendPolicy === 'budget'`, read per call like the
 * project-files seam) — never from the request body (the api layer already
 * strips it; see dispatch.ts). An unknown companion id (including a register
 * candidate) throws the standard `unknown design companion: <id>` refusal,
 * which the api layer words 404. Built-in Mermaid and Excalidraw make no
 * model call, so the gate allows them regardless of route hints.
 */
function companionsCheckDispatch(
  store: Store,
  configOf: () => Config,
): (input: {
  companionId: string;
  provider?: string | undefined;
  model?: string | undefined;
}) => Promise<unknown> {
  return async (input) => {
    const entry =
      DESIGN_COMPANIONS.find((c) => c.id === input.companionId) ??
      (input.companionId === BUILT_IN_MERMAID.id ? BUILT_IN_MERMAID : undefined);
    if (entry === undefined || entry.status !== 'approved') {
      throw new Error(`unknown design companion: ${input.companionId}`);
    }
    const route = resolveCompanionRoute(store, { provider: input.provider, model: input.model });
    const allowPaidRoute = configOf().get('spendPolicy') === 'budget';
    return checkCompanionDispatch({
      companionId: entry.id,
      costClass: entry.costClass,
      routeClass: route.routeClass,
      modelCall: entry.id !== BUILT_IN_MERMAID.id && entry.id !== 'excalidraw' ? undefined : false,
      allowPaidRoute,
    });
  };
}

/**
 * Production companion opener (R-P01h, DW-025; design D3): argv-only,
 * `shell: false`, detached — never a shell string built from a target.
 * Loopback URLs and install paths go to the platform opener
 * (`xdg-open`/`open`/`explorer`); a PATH binary is spawned directly;
 * the built-in spawns nothing. Only ever called by `launchCompanion`
 * after the gate allows dispatch on an explicit user action.
 */
function productionCompanionOpener(): (target: CompanionLaunchTarget) => Promise<void> {
  return async (target) => {
    if (target.kind === 'built-in') return;
    const url = new URL(target.target);
    if (target.kind === 'path-binary') {
      const child = spawn(target.target, [], { shell: false, detached: true, stdio: 'ignore' });
      child.unref();
      return;
    }
    if (target.kind === 'install-path') {
      const handled = await openWithPlatformOpener(target.target);
      if (handled) return;
      throw new Error('no platform opener available');
    }
    if (target.kind === 'loopback-url') {
      if (url.hostname !== '127.0.0.1' && url.hostname !== 'localhost' && url.hostname !== '::1') {
        throw new Error('refusing to open a non-loopback companions launch target');
      }
      const handled = await openWithPlatformOpener(target.target);
      if (handled) return;
      throw new Error('no platform opener available');
    }
  };
}

async function openWithPlatformOpener(value: string): Promise<boolean> {
  const command =
    process.platform === 'win32' ? 'explorer.exe' : process.platform === 'darwin' ? 'open' : 'xdg-open';
  const args = process.platform === 'win32' ? [value] : [value];
  return new Promise<boolean>((resolvePromise) => {
    try {
      const child = spawn(command, args, { shell: false, detached: true, stdio: 'ignore' });
      child.on('error', () => resolvePromise(false));
      child.on('spawn', () => {
        child.unref();
        resolvePromise(true);
      });
    } catch {
      resolvePromise(false);
    }
  });
}

/**
 * The companions explicit-action launch binding (R-P01h): the POST is the
 * explicit user action, so `explicitAction: true` is bound here — never
 * from the body. Route class + paid allowance resolve exactly like
 * `companionsCheckDispatch` (catalogue/overlay evidence + live config),
 * then `launchCompanion` runs the R-P01e gate BEFORE the opener. An
 * unknown companion id throws the standard refusal ⇒ 404 from the api
 * layer. Built-in Mermaid spawns nothing; Excalidraw makes no model call.
 */
function companionsLaunch(
  store: Store,
  configOf: () => Config,
  opener: (target: CompanionLaunchTarget) => Promise<void> | void,
): (input: {
  companionId: string;
  provider?: string | undefined;
  model?: string | undefined;
}) => Promise<unknown> {
  return async (input) => {
    const entry =
      DESIGN_COMPANIONS.find((c) => c.id === input.companionId) ??
      (input.companionId === BUILT_IN_MERMAID.id ? BUILT_IN_MERMAID : undefined);
    if (entry === undefined || entry.status !== 'approved') {
      throw new Error(`unknown design companion: ${input.companionId}`);
    }
    const route = resolveCompanionRoute(store, { provider: input.provider, model: input.model });
    const allowPaidRoute = configOf().get('spendPolicy') === 'budget';
    return launchCompanion({
      companionId: entry.id,
      explicitAction: true,
      routeClass: route.routeClass,
      modelCall: entry.id !== BUILT_IN_MERMAID.id && entry.id !== 'excalidraw' ? undefined : false,
      allowPaidRoute,
      opener,
    });
  };
}

/**
 * Production check context for one registered project (learning-paths task
 * 1.2/1.4): rooted at the project's registered `repositoryPath` (the same
 * store registry the seam authorises against), argv-only command runner
 * (no shell), `statSync` file probe, and a credential-free loopback-aware
 * URL fetcher. An unregistered project id yields a context rooted nowhere
 * real (`''` projectDir fails the checks closed) — the seam already refused
 * it with 404 before any check runs, so this is defence in depth only.
 * Commands still run only the registered checks' fixed argv shapes; request
 * bodies can never inject a shell string.
 */
function productionCheckContext(store: Store, projectId: string): CheckRunContext {
  const project = store.getProject(projectId);
  const projectDir = project?.repositoryPath ?? '';
  return {
    projectDir,
    runCommand: (file, args, options) => {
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
    },
    exists: (absolutePath) => {
      try {
        return statSync(absolutePath).isFile();
      } catch {
        return false;
      }
    },
    fetchUrl: async (url, options) => {
      const res = await fetch(url, {
        method: 'GET',
        redirect: 'follow',
        signal: AbortSignal.timeout(options.timeoutMs),
      });
      return { status: res.status };
    },
  };
}

/**
 * Load installed mission packs from `packsDir` (learning-paths design D1):
 * every immediate `missions/<id>/` subdirectory is loaded through the
 * validated `loadMissionPack` loader; refused packs (symlinked root or
 * subdir, missing, invalid, oversized, executable content) are excluded
 * and reported through `onRefused`, never served. A missing/unreadable
 * packs dir simply yields no missions (the seam still binds; every mission
 * id then answers 404). Symlinked pack roots are refused before the loader
 * runs, hiding nothing: a symlink is an installed-content escape (D1).
 */
function loadInstalledMissionPacks(
  packsDir: string,
  onRefused: (packDir: string, detail: string) => void,
  packDirs?: Map<string, string>,
): Map<string, import('../learning/index.ts').Mission> {
  const missions = new Map<string, import('../learning/index.ts').Mission>();
  let rootStat;
  try {
    rootStat = lstatSync(packsDir);
  } catch {
    return missions;
  }
  if (rootStat.isSymbolicLink() || !rootStat.isDirectory()) {
    onRefused(packsDir, 'mission packs root is a symlink or not a directory');
    return missions;
  }
  let entries: string[];
  try {
    entries = readdirSync(packsDir);
  } catch {
    return missions;
  }
  for (const name of entries.sort()) {
    const packDir = join(packsDir, name);
    let st;
    try {
      st = lstatSync(packDir);
    } catch {
      continue;
    }
    if (st.isSymbolicLink()) {
      onRefused(packDir, 'mission pack directory is a symlink');
      continue;
    }
    if (!st.isDirectory()) continue;
    const outcome = loadMissionPack(packDir);
    if (outcome.status === 'loaded') {
      missions.set(outcome.mission.id, outcome.mission);
      packDirs?.set(outcome.mission.id, packDir);
    } else {
      onRefused(packDir, outcome.detail);
    }
  }
  return missions;
}

function controllerOptionsFor(config: Config, projects: ProjectSettings[], candidates?: Candidate[]) {
  const spend = config.get('spendPolicy');
  const policy: SpendPolicy = {
    spend: spend === 'budget' ? 'budget' : 'free-only',
    approvedUnknown: new Set<string>(),
  };
  return { policy, candidates: candidates ?? candidatesFromConfig(config), projects };
}

/**
 * Architect candidates for leadership succession (M2-08b, DW-007): the
 * handler's current scheduler candidates with live account state joined
 * from the store (`accountStateFor` — sign-in state and `limit_pauses`).
 * Until the candidate pipeline rebuild (task 1) lands, the handler's
 * current candidates are the pool; at integration this function is
 * repointed at the pipeline's architect-role candidates and nothing else
 * in the wiring changes. The worker scheduler reads its pool through this
 * join too (runtime-limit-pause-respected). A candidate without an account id keeps its
 * embedded account state; an absent stored account yields no account
 * reason (per `eligible()`), never an invented sign-in.
 */
export function architectCandidates(store: Store, candidates: readonly Candidate[]): Candidate[] {
  return candidates.map((candidate) => {
    const accountId = candidate.account?.id;
    if (accountId === undefined) return candidate;
    const state = accountStateFor(store, accountId);
    if (state === null) return candidate;
    return { ...candidate, account: state };
  });
}

/**
 * One eligibility context for architect succession (M2-08b): the handler's
 * configured policy, the architect role, and no-consent project defaults.
 * The same context feeds `rank()` in `successorOrder`, so the ranked
 * deputy is drawn from exactly the set `eligible()` accepted, ranked by
 * catalogue headroom with neutral recorded-outcome inputs (no history is
 * invented; ties break deterministically inside `rank()`).
 */
function architectEligibility(config: Config, now: number): EligibilityContext {
  const spend = config.get('spendPolicy');
  return {
    role: 'architect',
    minContext: 0,
    now,
    policy: {
      spend: spend === 'budget' ? 'budget' : 'free-only',
      approvedUnknown: new Set<string>(),
    },
    project: { trainingConsent: false },
  };
}

/**
 * M9-07 (#89): load1 override for the live probe, from
 * `DEVWEFT_LOAD1_OVERRIDE` (the env family of `DEVWEFT_HOME` /
 * `DEVWEFT_REMOTE_HOSTS` — never a config file, ADR-031). When set to a
 * finite number ≥ 0 it pins the probe's load reading, so the real-serve
 * e2e can simulate a loaded host without touching the real CPU. Absent
 * or malformed ⇒ the live reading stands.
 */
export function load1OverrideFromEnv(env: NodeJS.ProcessEnv = process.env): number | undefined {
  const raw = env.DEVWEFT_LOAD1_OVERRIDE;
  if (raw === undefined || raw.trim() === '') return undefined;
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : undefined;
}

/** Config keys `PUT /v1/config/:key` may write; everything else stays CLI-only. */
// web-only-journey: run settings too; spend, sandbox, egress, gateway and editor keys stay CLI-only.
const API_WRITABLE_CONFIG_KEYS: ReadonlySet<string> = new Set(['allowedRunners', 'testCommand', 'maxWorkers', 'stallMinutes']);

/** Failed acceptance runs before a task is blocked (owner decision 2027-01-01: retry twice, then the owner). */
const ACCEPTANCE_MAX_FAILURES = 3;

/** Cap a check output tail at `maxChars`, keeping the end (migration 37 run rows keep full tails). */
const tailCap = (s: string, maxChars = 8192): string => (s.length > maxChars ? s.slice(-maxChars) : s);

export class ServeHandler implements TaskCommandHandler {
  private controller: Controller;
  /**
   * Blocked-state signatures for the role-naming `no-eligible-candidate`
   * event (M9-04 D6, M8-05): last signature per task id. Cleared when the
   * coder chain stops blocking, so a later block emits afresh.
   */
  private readonly roleBlockedSignatures = new Map<string, string>();
  private readonly store: Store;
  private readonly projects = new Map<string, ProjectSettings>();
  private config: Config;
  private readonly actor: string;
  private readonly dataRootPath: string;
  private fixedCandidates: readonly Candidate[] | undefined;
  /** M2-08a: last successfully rebuilt evidence-backed candidates (live, not pinned). */
  private rebuiltCandidates: BuiltCandidate[] | undefined;
  /**
   * User config root for the opt-in catalogue refresh (M2-01 correction,
   * ADR-017 single writer): `devweft serve` always supplies its config root.
   */
  private readonly configRootPath: string | undefined;
  /** M2-08a: live listing source used when rebuilding evidence-backed candidates. */
  private readonly listing?: ListingSource | undefined;
  /** M2-08a: configured gateway (created once at startup when `gatewayBaseUrl` is set). */
  private readonly gateway?: Gateway | undefined;
  /** M2-08a: network snapshot fetch for the opt-in refresh (injected in tests). */
  private readonly fetchSnapshot?: ((destination: string) => Promise<unknown>) | undefined;
  /**
   * M8-05 (#79): startup-loaded reviewed-overlay-file entries, handed to
   * every candidate rebuild as owner-reviewed evidence (gaps only). Read
   * once at startup by `runServe`; a refused/absent file contributes none.
   * M9-05: mutable — a confirmed overlay write reloads it in place so the
   * next scheduling pass uses the new evidence without a restart.
   */
  private reviewOverlayEntries: ReviewedOverlayEntry[];
  /** free-model-router 8.4: built-in evidence for `devweft/*` while the router runs (never stored). */
  private routerEvidence: () => Promise<ReviewedOverlayEntry[]> = async () => [];
  /** AI review transport (task-acceptance-gate 3.1): the built-in free router, set by serve once it starts. */
  private reviewCall: ReviewCall = async () => ({ ok: false, message: 'the DevWeft router is not running' });
  /** Background AI reviews in flight (tests await them). */
  readonly pendingReviews = new Set<Promise<void>>();
  /** M9-05: injectable clock (epoch ms) for review stamps and plan expiry. */
  private readonly nowFn: () => number;
  /**
   * CORRECTION 1 (M9-05): injected cached discovery report for recipe
   * plans; `null` until a scan caches one. `recipeMachineState` prefers
   * the live discovery service cache when present and falls back here.
   */
  private readonly injectedDiscoveryReport: DiscoveryReport | null;
  /**
   * M9-05 (ADR-041 decision 4): recipes known to this controller —
   * bundled plus imported this session — and live plans keyed by
   * planId with their expiry (10 minutes, single use).
   */
  private readonly recipeRegistry = new Map<string, Recipe>();
  private readonly recipePlans = new Map<string, { plan: RecipePlan; recipe: Recipe; expiresAt: number }>();
  /**
   * M3-02 (ADR-025/017): registered project repository roots
   * (projectId → absolute path), the same map the dispatcher launches
   * from. The knowledge index resolves a project's source root here;
   * an unregistered project is unknown and searches empty.
   */
  private readonly repositories: Record<string, string>;
  /** M3-02: the controller-owned knowledge index, constructed lazily. */
  private knowledgeIdx: KnowledgeIndex | undefined;
  /** R-K20 F5 watermark: store event ids already considered for completion syncs. */
  private knowledgeSyncWatermark = 0;
  /**
   * M3-08 (ADR-024): configured external skill scanners for the owner add
   * surface. Empty until a scanner-install surface exists: the add path
   * then completes on built-in findings alone. The built-in inspection
   * always runs; no sealed scanner is ever constructed here.
   */
  private readonly skillScanners: readonly SkillScannerPort[];
  /** M6-01 (ADR-023): live device probe factory; see constructor options. */
  private readonly deviceProbeFn: () => DeviceProbe;
  private readonly pressureCapTracker: PressureCapTracker;
  /**
   * M9-07 (#89): the load-cap hysteresis tracker fed by every
   * `capacity()` call. Owned by the handler (not rebuilt with the
   * controller) so candidate/project rebuilds never reset the window.
   */
  private readonly loadCapTracker: LoadCapTracker;
  /** M6-04 (DW-021): explanation model seam; undefined ⇒ always skipped. */
  private readonly explanationModel: ExplanationModel | undefined;
  /** M6-04: the controller-owned learning module, built lazily once. */
  private learningMod: Learning | undefined;
  /** M2-09: configured quota readers (design decision 3 — none by default). */
  private quotaReaders: readonly QuotaReader[] = [];
  /**
   * M7-02b (ADR-034/017): the controller-owned plugin host for revocation
   * stops. Built lazily over the sandbox backend; tests may inject a stub
   * through the constructor option so no process is ever started.
   */
  private readonly pluginHostOption: PluginHost | undefined;
  private pluginHostInstance: PluginHost | undefined;
  /**
   * M10-02 (ADR-042): the injected EGM sandbox backend and `claude`
   * resolution (see constructor options). The review service is built
   * lazily per run so the configured level/env track the handler.
   */
  private readonly egmSandbox: SandboxBackend;
  private readonly claudeExecutableOption: string | null | undefined;
  private readonly egmCommandRunnerOption: AgentPluginsCommandRunner | undefined;
  /**
   * M10-02 (ADR-042): tasks with an EGM review already started this
   * serve session (manual or before-start), keyed by task id. Cleared
   * when the task leaves `ready`, so a later generation reviews again.
   */
  private readonly egmReviewStarted = new Set<string>();
  /**
   * M10-02 (ADR-042): in-flight review promises by task id
   * (fire-and-forget safe). A task with a live entry here has a run in
   * flight IN THIS PROCESS: the before-start trigger must never treat
   * its pending hold as a restart-interrupted one (the hold stays, no
   * duplicate run) — restart reconciliation applies only when no run
   * for the task is live here.
   */
  private readonly egmReviewsInFlight = new Map<string, Set<Promise<unknown>>>();
  /**
   * M9-02 (ADR-041 decision 2; ADR-017 single writer): the controller-owned
   * key-vault service. Built once over the store; the OS backend is
   * detected at startup (secret-tool / keychain / DPAPI / encrypted-file
   * fallback / unavailable) and reported by `GET /v1/vault/status`. Tests
   * may inject a service with a fake backend through the constructor option.
   */
  private readonly vaultService: VaultService;
  private readonly logger: Logger;

  constructor(
    store: Store,
    config: Config,
    actor: string,
    dataRootPath: string,
    configRootPath?: string,
    options?: {
      listing?: ListingSource;
      gateway?: Gateway;
      fetchSnapshot?: (destination: string) => Promise<unknown>;
      /** Registered project repository roots (projectId → absolute path). */
      repositories?: Record<string, string>;
      /**
       * Configured external skill scanners for the owner add path (M3-08,
       * ADR-024). Default: none — built-in inspection only. Tests may inject
       * a fake through this seam; serve never constructs one itself.
       */
      skillScanners?: readonly SkillScannerPort[];
      /**
       * M6-01 (ADR-023): live device probe factory for the controller
       * `capacity()` and `GET /v1/device`. Default: `createLiveProbe` over
       * the handler's data root. Tests inject fixture readings here.
       */
      deviceProbe?: () => DeviceProbe;
      /**
       * M9-07 (#89): load-cap hysteresis policy (thresholds, window,
       * clock) for the handler's tracker. Default: production defaults
       * (0.9 engage / 0.75 release per CPU, 30 s window). Tests inject a
       * fake clock and a short window.
       */
      loadCap?: LoadCapOptions;
      /**
       * M6-04 (DW-021; ADR-021): explanation model seam for the learning
       * layer. Default: none — explanations are skipped with a reason and
       * no model is ever called. Tests inject a stub that records calls.
       */
      explanationModel?: ExplanationModel | undefined;
      /**
       * M7-02b (ADR-034): injectable plugin host for revocation stops.
       * Default: built lazily over the sandbox backend on first use. Tests
       * inject a recording stub so no plugin process is ever started.
       */
      pluginHost?: PluginHost;
      /**
       * M8-05 (#79): startup-loaded reviewed-overlay-file entries for the
       * candidate rebuild. Default: none (no file evidence).
       */
      reviewOverlayEntries?: ReadonlyArray<import('../models/index.ts').ReviewedOverlayEntry>;
      /** M9-05: injectable clock; defaults to Date.now. */
      now?: (() => number) | undefined;
      /**
       * CORRECTION 1: the cached discovery report for recipe plans.
       * Default `null` (no discovery yet): the planner then falls back
       * to recipe defaults. Tests inject a report; production passes
       * `discoveryService().cached()` through `recipeMachineState`.
       */
      discoveryReport?: DiscoveryReport | null | undefined;
      /**
       * M9-02: injectable key-vault service (tests use a fake backend).
       * Default: detected at startup over `dataRootPath`.
       */
      vaultService?: VaultService;
      /**
       * M10-02 (ADR-042): sandbox backend for EGM review runs. Default:
       * the system sandbox backend. Tests inject a fake that writes the
       * five stage reports — no tokens, no network.
       */
      egmSandbox?: SandboxBackend;
      /**
       * M10-02 (ADR-042): `claude` executable for reviews; `null` forces
       * unavailable. Default: resolved from PATH (`which claude`).
       */
      claudeExecutable?: string | null | undefined;
      /**
       * M10-02 (ADR-042): argv runner for the review's git steps
       * (clone re-pin, `git init`). Default: the process runner. Tests
       * inject a recording fake — never a real git in a fixture dir.
       */
      egmCommandRunner?: AgentPluginsCommandRunner;
      /** Logger for visible service lines (e.g. recipe apply reload). Defaults to the CLI serve logger. */
      logger?: Logger;
    },
  ) {
    this.store = store;
    this.config = config;
    this.actor = actor;
    this.dataRootPath = dataRootPath;
    this.configRootPath = configRootPath;
    try {
      if (configRootPath !== undefined) this.configMtimeMs = statSync(join(configRootPath, 'config.json')).mtimeMs;
    } catch { /* no user config yet: the first write is a change */ this.configMtimeMs = 0; }
    this.listing = options?.listing;
    this.gateway = options?.gateway;
    this.fetchSnapshot = options?.fetchSnapshot;
    // Null-prototype default (M8-04 review prep): same own-key safety as
    // the runServe registry when no record is injected.
    this.repositories = options?.repositories ?? (Object.create(null) as Record<string, string>);
    this.skillScanners = options?.skillScanners ?? [];
    this.deviceProbeFn =
      options?.deviceProbe ??
      (() => {
        const live = createLiveProbe(dataRootPath);
        const override = load1OverrideFromEnv();
        return override === undefined ? live : { ...live, load1: override };
      });
    this.loadCapTracker = createLoadCapTracker(options?.loadCap);
    this.pressureCapTracker = createPressureCapTracker();
    this.explanationModel = options?.explanationModel;
    this.pluginHostOption = options?.pluginHost;
    this.egmSandbox = options?.egmSandbox ?? createSandboxBackend();
    this.claudeExecutableOption = options?.claudeExecutable;
    this.egmCommandRunnerOption = options?.egmCommandRunner;
    this.reviewOverlayEntries = [...(options?.reviewOverlayEntries ?? [])];
    this.nowFn = options?.now ?? Date.now;
    this.injectedDiscoveryReport = options?.discoveryReport ?? null;
    this.logger = options?.logger ?? createLogger({
      filePath: join(dataRootPath, 'logs', 'serve.jsonl'),
      tasksRoot: join(dataRootPath, 'logs', 'tasks'),
    });
    for (const recipe of bundledRecipes()) this.recipeRegistry.set(recipe.id, recipe);
    this.vaultService = options?.vaultService ?? createVaultService({
      store,
      secrets: detectVaultBackend({ dataDir: dataRootPath, env: process.env }),
      // WFN-10: the owner may unlock the warned encrypted-file fallback from the UI.
      unlock: (passphrase) => createEncryptedFileStore(dataRootPath, passphrase),
      // `key verify` runs the real M9-03 connection test with only this key's secret.
      testConnection: (provider, secret) => this.connectionTesterWith(() => secret).test({ providerId: provider, keyId: 'vault' }),
    });
    this.fixedCandidates = undefined;
    this.rebuiltCandidates = undefined;
    // R-N13 F2 (ADR-041 decision 3): the reviewed file is the source of truth.
    // Rebuild stored overlay rows from the startup-loaded entries so an owner
    // file edit (e.g. trainsOnPrompts) takes effect after restart without a
    // manual store edit. Only rows the file states are covered; a handler
    // built without file entries leaves stored rows untouched (tests).
    if (this.reviewOverlayEntries.length > 0) {
      this.store.replaceOverlayRows(overlayRowsFromReviewed(this.reviewOverlayEntries));
    }
    this.controller = this.buildController();
  }

  /**
   * Seed the startup candidates without pinning them, so later rebuilds after
   * catalogue, overlay or account writes replace them (M2-08a). `withCandidates`
   * pins a list and is for tests only.
   */
  seedCandidates(candidates: readonly Candidate[]): ServeHandler {
    this.fixedCandidates = undefined;
    this.rebuiltCandidates = [...candidates] as BuiltCandidate[];
    this.controller = this.buildController();
    return this;
  }

  /** Replace candidates (M1-14 overlay merge). */
  withCandidates(candidates: readonly Candidate[]): ServeHandler {
    this.fixedCandidates = candidates;
    this.rebuiltCandidates = undefined;
    this.controller = this.buildController();
    return this;
  }

  /**
   * Rebuild evidence-backed candidates from the store (M2-08a): snapshot,
   * overlay rows, account state and the live listing through the resolver
   * pipeline, ranked. Called at startup and after controller writes to the
   * catalogue, overlay or accounts; the next scheduling pass uses the new
   * evidence without a restart. A failed rebuild records a
   * `candidates-rebuild-failed` event and keeps the previous candidates
   * (correction 4); it never propagates to command handlers. Candidates
   * pinned via `withCandidates` (tests) are left untouched.
   */
  /** free-model-router 8.4: serve hands in the router's evidence once the router service exists. */
  /** free-model-router 9.3: a router worker without project training consent stays on no-training sources (fail closed). */
  trainingConsentForTask(taskId: string): boolean {
    const projectId = this.store.getTask(taskId)?.projectId;
    return projectId !== undefined && this.store.getTrainingConsent(projectId);
  }

  setReviewCall(call: ReviewCall): void {
    this.reviewCall = call;
  }

  /** Advisory AI review of a passing run; never throws, never blocks the task. */
  private startAiReview(runId: number, task: NonNullable<ReturnType<Store['getTask']>>, cwd: string): void {
    const reviewer = this.rolesPreview().roles.find((r) => r.role === 'reviewer');
    const job = aiReview({
      model: reviewer?.active ?? null,
      skipReason: reviewer?.reason ? `no eligible reviewer model: ${reviewer.reason}` : 'no eligible reviewer model under the spend policy',
      title: task.title ?? task.id,
      objective: task.objective ?? '',
      acceptance: task.acceptanceCriteria ?? '',
      diff: diffAgainstBase(cwd, task.baseRef ?? null),
      call: this.reviewCall,
    }).then((review) => {
      this.store.setTaskRunReview(runId, review);
      this.store.appendEvent({ projectId: task.projectId, taskId: task.id, kind: 'ai-review', actor: 'controller', payload: { status: review.status, model: review.model } });
    }).catch(() => undefined).finally(() => { this.pendingReviews.delete(job); });
    this.pendingReviews.add(job);
  }

  setRouterEvidence(source: () => Promise<ReviewedOverlayEntry[]>): void {
    this.routerEvidence = source;
  }

  async rebuildCandidates(): Promise<BuiltCandidate[]> {
    if (this.fixedCandidates !== undefined || !this.listing) {
      const current = this.fixedCandidates ?? this.rebuiltCandidates ?? candidatesFromConfig(this.config);
      return [...current] as BuiltCandidate[];
    }
    try {
      const built = await rebuildServeCandidates(this.store, this.config, this.listing, this.gateway, [...this.reviewOverlayEntries, ...(await this.routerEvidence())]);
      this.rebuiltCandidates = built.ranked;
      this.controller = this.buildController();
      return [...this.rebuiltCandidates];
    } catch (err) {
      this.store.appendEvent({
        kind: 'candidates-rebuild-failed',
        actor: 'serve',
        payload: { detail: err instanceof Error ? err.message : String(err) },
      });
      const current = this.rebuiltCandidates ?? candidatesFromConfig(this.config);
      return [...current] as BuiltCandidate[];
    }
  }

  private buildController(): Controller {
    const candidates = this.fixedCandidates ?? this.rebuiltCandidates ?? candidatesFromConfig(this.config);
    const { policy } = controllerOptionsFor(this.config, [...this.projects.values()], [...candidates]);
    // Leadership (M2-08b, DW-007): architect candidates and the rank()
    // successor order ride on the same store and config the scheduler
    // uses. `successorOrder` receives only the already-eligible set, so
    // ranking re-filters there and never promotes an ineligible deputy.
    //
    // --- M6-01 adaptive concurrency (ADR-023; design decision 3) ---
    // capacity(): probes the device live on every tick and recommends
    // workers within the effective `maxWorkers` config cap. The tick
    // leases only while live attempts are below it and never stops a
    // running worker when it shrinks.
    //
    // M9-07 (#89): every reading also feeds the handler's hysteresis
    // tracker, whose engagement (not the instantaneous load) drives the
    // load bound — oscillating load inside the window changes nothing,
    // and the engaged cap still allows one running attempt.
    const capacity = (): { workers: number; reasons: string[] } => {
      const probe = this.deviceProbeFn();
      const maxWorkers = this.config.get('maxWorkers') as number;
      const loadCapEngaged = this.loadCapTracker.observe({ load1: probe.load1, cpus: probe.cpus });
      const memoryPressureEngaged = this.pressureCapTracker.observe(probe.memory?.pressure ?? 'unknown');
      const rec = recommendWorkers({
        maxWorkers,
        perWorkerMb: this.config.get('workerMemoryMb') as number,
        freeRamMb: probe.freeRamMb,
        cpus: probe.cpus,
        load1: probe.load1,
        running: this.liveAttemptCount(),
        loadCapEngaged,
        memoryPressureEngaged,
        ...(probe.memory ? { memoryPressureSource: probe.memory.source } : {}),
      });
      return { workers: rec.workers, reasons: rec.reasons };
    };
    const scheduled = this.schedulerCandidates(candidates);
    return createController(this.store, {
      policy,
      // Live account state per lease attempt: a limit pause recorded at run
      // time (provider-stop-detected) must block the paused account at once.
      candidates: () => architectCandidates(this.store, scheduled),
      // R-U03b: project roots for specsync (change metadata + checkbox
      // sync read/write the registered repository tree). The store row
      // is the controller's fallback; this map is a startup snapshot of
      // the registry — the controller is rebuilt on project add/remove
      // (ensureProject/removeProject), so later registry changes are
      // picked up by the rebuild, not by this map staying live.
      projectRoots: Object.entries(this.repositories),
      // M9-02 leak guard (ADR-041 decision 2; R-M04 #115): scan the task
      // branch diff against the vault's stored secrets before
      // `awaiting-review`. Findings name file and line only — never the
      // secret. The scan fails closed: no checkout, no registered
      // repository, or a checkout whose `.git` pointer fails validation
      // (#114) is `unavailable`, which refuses completion — never a clean
      // pass on an unscanned diff.
      leakGuard: ({ projectId, baseRef, checkoutPath }) => {
        if (checkoutPath === null) {
          return {
            status: 'unavailable' as const,
            cause: 'missing-checkout',
            detail: `no checkout path for project ${projectId}`,
          };
        }
        const repositoryPath = this.store.getProject(projectId)?.repositoryPath;
        if (repositoryPath === undefined) {
          return {
            status: 'unavailable' as const,
            cause: 'no-repository',
            detail: `no repository registered for project ${projectId} (checkout ${checkoutPath})`,
          };
        }
        const scan = scanBranchDiff(checkoutPath, baseRef, this.vaultService.vaultSecrets(), { repositoryPath });
        return scan.status === 'scanned'
          ? { status: 'scanned' as const, findings: scan.findings }
          : { status: 'unavailable' as const, cause: scan.reason, detail: scan.detail };
      },
      checkoutPathFor: (projectId, taskId) => join(this.dataRootPath, 'checkouts', projectId, taskId),
      // R-N15 (integrate-merges-ai-integration): real plumbing merge of
      // the task branch into ai/integration in the project's source
      // repository, resolved from the store project row — the same
      // lookup the leak guard uses. No repository row (or no branch)
      // refuses fail-closed as unavailable; a checked-out
      // ai/integration refuses from the plumbing itself. The task tip
      // comes from the per-task checkout (R-N15 B1) — the source repo's
      // own task ref is stale by design.
      integration: ({ taskId, projectId, branch, checkoutPath, expectedTaskSha }) => {
        if (branch === null) {
          return { status: 'unavailable' as const, message: `task has no branch recorded` };
        }
        if (checkoutPath === null) {
          return { status: 'unavailable' as const, message: `task checkout path unavailable for integration` };
        }
        const project = this.store.getProject(projectId);
        if (!project) {
          return {
            status: 'unavailable' as const,
            message: `no repository registered for project ${projectId}`,
          };
        }
        // WFN-14: say precisely why there is nothing to merge.
        const baseRef = this.store.getTask(taskId)?.baseRef ?? null;
        if (baseRef !== null && existsSync(join(checkoutPath, '.git')) && /^[0-9a-f]{7,64}$/i.test(baseRef) && !commitsAheadOfBase(checkoutPath, baseRef)) {
          return { status: 'unavailable' as const, message: `nothing to integrate: ${branch} has no commits beyond its base ${baseRef.slice(0, 7)}` };
        }
        const r = integrateTaskBranch({
          repositoryPath: project.repositoryPath,
          taskBranch: branch,
          checkoutPath,
          targetBranch: project.targetBranch,
          expectedTaskSha,
        });
        if (r.status === 'merged') {
          this.refreshGraph(projectId);
          return r;
        }
        if (r.status === 'conflict') {
          return { status: 'conflict' as const, paths: r.paths };
        }
        return { status: 'unavailable' as const, message: r.message, ...(r.code ? { code: r.code } : {}) };
      },
      findRevert: (projectId, mergeSha) => {
        const project = this.store.getProject(projectId);
        return project ? findRevert(project.repositoryPath, mergeSha) : null;
      },
      revert: ({ taskId, projectId, branch, mergeSha, taskSha }) => {
        const project = this.store.getProject(projectId);
        if (!project) return { status: 'refused' as const, code: 'undo-unavailable', message: `no repository registered for project ${projectId}` };
        const r = revertIntegration({ repositoryPath: project.repositoryPath, targetBranch: project.targetBranch, mergeSha, taskSha, taskBranch: branch, taskId });
        if (r.status === 'reverted') this.refreshGraph(projectId);
        return r;
      },
      projects: [...this.projects.values()],
      capacity,
      leadership: {
        candidates: () => this.leadershipCandidates(candidates),
        successorOrder: (eligibleCandidates: Candidate[]): Candidate[] => {
          const base = architectEligibility(this.config, Date.now());
          const ctx: RankContext = {
            ...base,
            requiredCapabilities: [],
            preferenceOrder: [],
            passRates: {},
            headroom: {},
          };
          return rank(eligibleCandidates, ctx).map((r) => r.candidate);
        },
      },
    });
  }

  private ensureProject(projectId: string): void {
    if (!this.projects.has(projectId)) {
      this.projects.set(projectId, { id: projectId, trainingConsent: this.store.getTrainingConsent(projectId) });
      // Recreate the controller so the new project joins the tick snapshot.
      // The store is the source of truth; only the in-memory taskCtx resets
      // (role/minContext defaults are deterministic).
      this.controller = this.buildController();
    }
  }

  /**
   * M9-02: the vault seam handed to the loopback API (`createApiServer`).
   * The api layer gates every mutation with the human-principal check
   * before delegating here; metadata reads come from the store.
   */
  vaultSeam(): VaultService {
    return this.vaultService;
  }

  // --- M9-04 roles designer (ADR-041 decision 6; DW-011) -------------------

  /**
   * The effective roles config from the user-level file serve loaded.
   * `config.get('roles')` returns a deep copy; coercion fills omitted
   * assignments with defaults and never throws (an invalid stored
   * value was already refused at load).
   */
  currentRoles(): RolesConfig {
    const value = this.config.get('roles') as unknown;
    return coerceRolesConfig(value ?? defaultRolesConfig());
  }

  /** Chain-filtered scheduler pool (M9-04 D6): the coder chain when set. */
  private schedulerCandidates(candidates: readonly Candidate[]): Candidate[] {
    const coder = assignmentFor(this.currentRoles(), 'coder');
    if (!coder.enabled || coder.chain.length === 0) return [...candidates];
    const keys = new Set(coder.chain);
    return candidates.filter((c) => keys.has(`${c.provider}/${c.model}`));
  }

  /** Leadership pool (M9-04 D4): the architect chain when set. */
  private leadershipCandidates(candidates: readonly Candidate[]): Candidate[] {
    const architect = assignmentFor(this.currentRoles(), 'architect');
    const pool = architect.enabled && architect.chain.length > 0
      ? candidates.filter((c) => architect.chain.includes(`${c.provider}/${c.model}`))
      : [...candidates];
    return architectCandidates(this.store, pool);
  }

  /** Roles preview over the handler's live candidates (M9-04). */
  rolesPreview(): RolesPreview {
    const candidates = this.fixedCandidates ?? this.rebuiltCandidates ?? candidatesFromConfig(this.config);
    const spend = this.config.get('spendPolicy');
    return previewRoles(this.currentRoles(), candidates, {
      role: 'worker',
      minContext: 0,
      now: Date.now(),
      policy: {
        spend: spend === 'budget' ? 'budget' : 'free-only',
        approvedUnknown: new Set(),
      },
      project: { trainingConsent: false },
    });
  }

  /** Stable roles seam for the API routes (M9-04): delegates per call. */
  rolesSeam(): RolesSeam {
    return {
      roles: () => this.currentRoles(),
      preview: () => this.rolesPreview(),
    };
  }

  // --- M10-02 EGM review step (ADR-042; DW-005, DW-011) -------------------

  /**
   * Known review-summary shape surfaced by the dashboard and task
   * detail (M10-02): derived from the `egm-review-finished` event
   * payload only; counts are `null` when the report did not yield them
   * (never invented).
   */
  private egmReviewSummaryFromPayload(taskId: string, payload: unknown): {
    taskId: string;
    outcome: string;
    reviewerAgent: string | null;
    blockers: number | null;
    majors: number | null;
    nits: number | null;
    reviewDir: string | null;
    reports: string[];
    reason?: string;
  } {
    const p = (payload ?? {}) as Record<string, unknown>;
    const n = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
    return {
      taskId,
      outcome: typeof p.outcome === 'string' ? p.outcome : 'failed',
      reviewerAgent: typeof p.reviewerAgent === 'string' ? p.reviewerAgent : null,
      blockers: n(p.blockers),
      majors: n(p.majors),
      nits: n(p.nits),
      reviewDir: typeof p.reviewDir === 'string' ? p.reviewDir : null,
      reports: Array.isArray(p.reports) ? p.reports.filter((r): r is string => typeof r === 'string') : [],
      ...(typeof p.reason === 'string' && p.reason !== '' ? { reason: p.reason } : {}),
    };
  }

  /** Latest finished-review summary per task, derived from the event stream. */
  private latestEgmReviews(): Map<string, ReturnType<ServeHandler['egmReviewSummaryFromPayload']>> {
    const latest = new Map<string, ReturnType<ServeHandler['egmReviewSummaryFromPayload']>>();
    for (const e of this.store.listEvents({ limit: 100000 })) {
      if (e.kind !== 'egm-review-finished' || e.taskId === null) continue;
      latest.set(e.taskId, this.egmReviewSummaryFromPayload(e.taskId, e.payload));
    }
    return latest;
  }

  /** Latest finished-review summary for one task (task detail surface). */
  egmReviewForTask(taskId: string): ReturnType<ServeHandler['egmReviewSummaryFromPayload']> | null {
    return this.latestEgmReviews().get(taskId) ?? null;
  }

  /**
   * Reviewer resolution through the roles preview (M10-02): only a
   * Claude Code reviewer can run EGM; anything else is unavailable
   * with a reason — no fallback agent is ever substituted.
   */
  private reviewerResolution(): ReviewerResolution {
    const spend = this.config.get('spendPolicy');
    return resolveReviewerAgent({
      roles: this.currentRoles(),
      candidates: this.currentCandidates(),
      quota: {
        role: 'reviewer',
        minContext: 0,
        now: Date.now(),
        policy: {
          spend: spend === 'budget' ? 'budget' : 'free-only',
          approvedUnknown: new Set(),
        },
        project: { trainingConsent: false },
      },
    });
  }

  /** Source root for change-document copies: the task checkout, else the repository. */
  private egmSourceRootFor(task: { projectId: string; id: string }): string | null {
    const checkoutPath = join(this.dataRootPath, 'checkouts', task.projectId, task.id);
    if (existsSync(checkoutPath)) return checkoutPath;
    const repository = this.repositories[task.projectId];
    return typeof repository === 'string' && repository !== '' ? repository : null;
  }

  /** Runner dependencies for one review (M10-02): real seams, injected sandbox. */
  private egmReviewDeps(): EgmReviewDeps {
    const claudeExecutable = this.claudeExecutableOption !== undefined
      ? this.claudeExecutableOption
      : resolveCliCommand('claude');
    return {
      sandbox: this.egmSandbox,
      commandRunner: this.egmCommandRunnerOption ?? createProcessCommandRunner(),
      evidence: createEvidenceStore({ store: this.store, dataRoot: this.dataRootPath }),
      fileSystem: {
        exists: (p) => { try { return existsSync(p); } catch { return false; } },
        readFile: (p) => { try { return readFileSync(p, 'utf8'); } catch { return null; } },
        writeFile: (p, content) => { writeFileSync(p, content); },
        mkdirp: (p) => { mkdirSync(p, { recursive: true }); },
        listDir: (p) => {
          try { return readdirSync(p); } catch { return []; }
        },
      },
      dataRoot: this.dataRootPath,
      level: 'L0',
      now: this.nowFn,
      ...(claudeExecutable !== null ? { claudeExecutable } : { claudeExecutable: null }),
      env: {
        PATH: process.env.PATH,
        HOME: process.env.HOME,
        USER: process.env.USER,
        ...(process.env.ANTHROPIC_API_KEY ? { ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY } : {}),
        ...(process.env.CLAUDE_CONFIG_DIR ? { CLAUDE_CONFIG_DIR: process.env.CLAUDE_CONFIG_DIR } : {}),
      },
    };
  }

  /**
   * Run one EGM review end to end (M10-02): append the started event,
   * run the runner, append the finished event, and hold the task when
   * a before-start review found blockers. Serve owns the store events;
   * the runner owns evidence and the process. Never throws into the
   * tick; the manual command awaits the same promise.
   */
  private async runEgmReviewTracked(
    task: { id: string; projectId: string },
    trigger: 'manual' | 'before-start',
    reviewer: ReviewerResolution,
  ): Promise<EgmReviewResult> {
    const fresh = this.store.getTask(task.id) ?? { ...task, status: 'ready' };
    this.store.appendEvent({
      projectId: task.projectId,
      taskId: task.id,
      kind: 'egm-review-started',
      actor: this.actor,
      payload: { reviewerAgent: reviewer.agent, trigger },
    });
    let result: EgmReviewResult;
    try {
      result = await runEgmReview(
        { task: fresh, sourceRoot: this.egmSourceRootFor(fresh), trigger, reviewer },
        this.egmReviewDeps(),
      );
    } catch (err) {
      result = {
        outcome: 'failed',
        reviewerAgent: reviewer.agent,
        blockers: null,
        majors: null,
        nits: null,
        reviewDir: null,
        reports: [],
        reason: `review run failed: ${err instanceof Error ? err.message : String(err)}`,
      };
    }
    const hold = trigger === 'before-start' && result.outcome === 'completed' && (result.blockers ?? 0) > 0;
    this.store.appendEvent({
      projectId: task.projectId,
      taskId: task.id,
      kind: 'egm-review-finished',
      actor: this.actor,
      payload: {
        outcome: result.outcome,
        reviewerAgent: result.reviewerAgent,
        blockers: result.blockers,
        majors: result.majors,
        nits: result.nits,
        reviewDir: result.reviewDir,
        reports: result.reports,
        trigger,
        ...(result.reason ? { reason: result.reason } : {}),
        ...(hold ? { acknowledgement: 'resume' } : {}),
      },
    });
    if (trigger === 'before-start') {
      const current = this.store.getTask(task.id);
      if (current?.status === 'blocked') {
        if (hold) {
          // The pending hold becomes the acknowledgement hold: the
          // task stays blocked until a human resumes it (resume is
          // the acknowledgement; no new command kind).
        } else {
          // Clean (or unavailable/failed) finish: release the hold so
          // scheduling proceeds; the finished event carries the counts.
          try { this.controller.transition(task.id, 'ready', { actor: 'scheduler', reason: 'egm-review-clear' }); } catch { /* scheduler owns the edges */ }
        }
      } else if (hold && current?.status === 'ready') {
        try { this.controller.blockReady(task.id, 'egm-review-blockers'); } catch { /* racing transitions are recorded by the scheduler */ }
      }
    }
    return result;
  }

  /**
   * Start a tracked review. The in-memory started set dedupes only
   * the automatic before-start trigger *within this session*: a
   * manual review must never suppress the automatic one (the durable
   * trigger-scoped dedupe in `startPendingEgmReviews` decides), so
   * only `before-start` starts are marked here.
   */
  private startEgmReview(
    task: { id: string; projectId: string },
    trigger: 'manual' | 'before-start',
    reviewer: ReviewerResolution,
  ): Promise<EgmReviewResult> {
    if (trigger === 'before-start') this.egmReviewStarted.add(task.id);
    const promise = this.runEgmReviewTracked(task, trigger, reviewer)
      .finally(() => { this.egmReviewUntrack(task.id, promise); });
    this.egmReviewTrack(task.id, promise);
    return promise;
  }

  /** Mark one live review run for `taskId` (see `egmReviewsInFlight`). */
  private egmReviewTrack(taskId: string, promise: Promise<unknown>): void {
    let live = this.egmReviewsInFlight.get(taskId);
    if (!live) {
      live = new Set();
      this.egmReviewsInFlight.set(taskId, live);
    }
    live.add(promise);
  }

  /** Drop one finished review run for `taskId` from the live map. */
  private egmReviewUntrack(taskId: string, promise: Promise<unknown>): void {
    const live = this.egmReviewsInFlight.get(taskId);
    if (!live) return;
    live.delete(promise);
    if (live.size === 0) this.egmReviewsInFlight.delete(taskId);
  }

  /** True while a review run for `taskId` is live in this process. */
  private egmReviewInFlight(taskId: string): boolean {
    return (this.egmReviewsInFlight.get(taskId)?.size ?? 0) > 0;
  }

  /**
   * Whether a draft row would promote this tick (mirrors the
   * controller's phase-2 rule: objective + acceptance criteria present
   * and every dependency satisfied). The trigger promotes such drafts
   * itself so the review can start — and hold the task — before the
   * controller's leasing phase in the same tick ever sees it `ready`.
   */
  private egmPromotable(row: { objective?: string | null; acceptanceCriteria?: string | null; dependencies?: unknown }): boolean {
    if ((row.objective?.trim().length ?? 0) === 0) return false;
    if ((row.acceptanceCriteria?.trim().length ?? 0) === 0) return false;
    const deps = Array.isArray(row.dependencies) ? (row.dependencies as string[]) : [];
    const satisfied = new Set(['reviewed', 'integrated', 'approved-merge']);
    for (const dep of deps) {
      const depRow = this.store.getTask(dep);
      if (!depRow || !satisfied.has(depRow.status)) return false;
    }
    return true;
  }

  /**
   * The durable ready-generation anchor for a task (M10-02 correction
   * 1): the event id of the latest transition INTO `ready` — the
   * generation the correct automatic review belongs to. Automatic
   * review results recorded before that anchor belong to an earlier
   * generation and never dedupe a later one. `null` when the task has
   * no recorded entry into `ready` (still `draft`, or a pre-event
   * legacy row) — then the whole stream is in scope.
   */
  private egmGenerationAnchor(taskEvents: readonly StoredEvent[]): number | null {
    let anchor: number | null = null;
    for (const e of taskEvents) {
      if (e.kind !== 'transition') continue;
      const p = (e.payload ?? {}) as { to?: unknown; reason?: unknown };
      // A generation starts at a genuine entry into `ready` from a
      // non-`blocked` status (draft promotion here; checkpointed and
      // retryable re-entries are also genuine new generations). The
      // hold-release transitions out of `blocked` (`egm-review-clear`,
      // `egm-review-restart-reconcile`, and the human `cli-resume`
      // acknowledgement) return to the SAME ready-generation whose
      // review result already landed, so they never re-anchor it.
      if (p.to === 'ready' && p.reason !== 'egm-review-clear' && p.reason !== 'egm-review-restart-reconcile' && p.reason !== 'cli-resume' && p.reason !== 'checks-resumed') anchor = e.id;
    }
    return anchor;
  }

  /** Whether an egm event payload names the automatic before-start trigger. */
  private egmIsAutomatic(payload: unknown): boolean {
    return (payload as { trigger?: unknown } | null)?.trigger === 'before-start';
  }

  /**
   * Before-start trigger (M10-02, ADR-042): when the reviewer rule is
   * `egmReview: before-start` and enabled, every task that becomes
   * startable gets one automatic review per ready-generation —
   * deduped in memory and by the event stream, so restarts and extra
   * ticks never re-run it. Manual results never dedupe the automatic
   * review (only `trigger: 'before-start'` events count). The task is
   * held `blocked` (reason `egm-review-pending`, the existing
   * `ready → blocked` edge) from the moment its review starts, so
   * scheduling can never lease it mid-review; the tracked run clears
   * the hold on a clean finish and turns it into the acknowledgement
   * hold on blockers (see `runEgmReviewTracked`). Runs before the
   * controller tick.
   *
   * Startup reconciliation (correction 1): a restart can interrupt
   * the hold in two windows. (1) During a pending review — `blocked`
   * with a `before-start` started and no finished: release the hold
   * and re-run the automatic review. (2) After a clean result was
   * recorded but before releasing the hold — `blocked` with a clean
   * `before-start` finished after the pending hold: release the hold
   * without re-running. A completed blocker hold (`blockers > 0`
   * finished, task `blocked`) is preserved for human acknowledgement.
   * All decisions read durable task events and the declared
   * transition edges only — EXCEPT the in-flight owner check
   * (correction 2, #93): a task whose run is still live in this
   * process is skipped before any event-stream decision, so neither
   * window above can fire for it (no hold release, no duplicate run)
   * while its review is running here. True restart state (no live
   * run for the task in this process) reconciles exactly as before.
   */
  private startPendingEgmReviews(): void {
    const reviewerRule = assignmentFor(this.currentRoles(), 'reviewer');
    if (!reviewerRule.enabled || reviewerRule.rules.egmReview !== 'before-start') return;
    const resolution = this.reviewerResolution();
    for (const projectId of this.projects.keys()) {
      for (const row of this.store.listTasks(projectId)) {
        if (row.status !== 'ready' && row.status !== 'draft' && row.status !== 'blocked') {
          if (this.egmReviewStarted.has(row.id) && row.status !== 'blocked') {
            this.egmReviewStarted.delete(row.id);
          }
          continue;
        }
        // Correction 2 (#93 verify FAIL): a run in flight in THIS
        // process owns the task — never restart-reconcile or re-run it.
        // Serve ticks ~1s while a real review takes minutes, so the
        // durable stream alone (`blocked` + started, no finished)
        // would otherwise look exactly like a restart-interrupted
        // pending review on every later tick: the hold would clear,
        // the task would lease, and a second reviewer spend would run.
        // The in-flight live set is the only thing that distinguishes
        // "live here" from "interrupted by a restart" — consult it
        // before ANY event-stream decision for this task.
        if (this.egmReviewInFlight(row.id)) continue;
        if (this.egmReviewStarted.has(row.id)) continue;
        const taskEvents = this.store.listEvents({ projectId: row.projectId, limit: 100000 })
          .filter((e) => e.taskId === row.id);
        const anchor = this.egmGenerationAnchor(taskEvents);
        // Generation membership: an automatic event belongs to the
        // current ready-generation when it was recorded after the
        // anchor, OR when there is no anchor and the event precedes
        // any `egm-review-pending` hold in this generation... In
        // practice the anchor is the latest non-hold-release entry
        // into `ready`; hold-release transitions return to the same
        // generation and never move it, so membership is `id > anchor`
        // (or the whole stream when no anchor exists yet — the task
        // has never entered `ready` durably).
        const inGeneration = (e: StoredEvent): boolean => anchor === null || e.id > anchor;
        const autoEvents = taskEvents.filter(
          (e) => (e.kind === 'egm-review-started' || e.kind === 'egm-review-finished')
            && this.egmIsAutomatic(e.payload),
        );
        const latestAuto = autoEvents[autoEvents.length - 1];
        // Generation-scoped dedupe over the full automatic stream of
        // this task: `autoEvents` is ordered ascending, so the latest
        // finished/started below are this generation's when the
        // anchor check in `dedupeFinished` passes. A reconciled hold
        // re-enters `ready` without moving the anchor, so the
        // generation is the stream segment after the anchor; when no
        // anchor exists the whole stream is one generation.
        const latestFinished = [...autoEvents].reverse().find((e) => e.kind === 'egm-review-finished');
        const latestStarted = [...autoEvents].reverse().find((e) => e.kind === 'egm-review-started');
        const holdIndex = taskEvents.findLastIndex((e) => {
          if (e.kind !== 'transition') return false;
          const p = (e.payload ?? {}) as { to?: unknown; reason?: unknown };
          return p.to === 'blocked' && p.reason === 'egm-review-pending';
        });
        const cleanFinished = (e: StoredEvent | undefined): boolean => {
          if (!e) return false;
          const p = (e.payload ?? {}) as { outcome?: unknown; blockers?: unknown };
          return p.outcome === 'completed' && (p.blockers === 0 || p.blockers === null);
        };

        if (row.status === 'blocked') {
          // Completed blocker hold: a finished review with blockers
          // is the human acknowledgement hold — preserved as-is.
          const finishedPayload = (latestFinished?.payload ?? {}) as { blockers?: unknown };
          if (latestFinished && inGeneration(latestFinished) && typeof finishedPayload.blockers === 'number' && finishedPayload.blockers > 0) {
            continue;
          }
          // Window 2: a clean result was recorded before the process
          // died, the pending hold was never released. Release it
          // from the durable result — no re-run.
          if (latestFinished !== undefined && inGeneration(latestFinished) && cleanFinished(latestFinished)) {
            try { this.controller.transition(row.id, 'ready', { actor: 'scheduler', reason: 'egm-review-clear' }); } catch { /* scheduler owns the edges */ }
            continue;
          }
          // Window 1: a pending automatic review was interrupted by
          // the restart (started, never finished, hold in place).
          // Release the hold and fall through to the re-run below.
          const interrupted = latestStarted !== undefined
            && (latestFinished === undefined || latestStarted.id > latestFinished.id)
            && holdIndex !== -1;
          if (!interrupted) continue;
          try {
            this.controller.transition(row.id, 'ready', { actor: 'scheduler', reason: 'egm-review-restart-reconcile' });
          } catch { continue; }
          const released = this.store.getTask(row.id);
          if (!released || released.status !== 'ready') continue;
          this.startEgmReview(released, 'before-start', resolution);
          continue;
        }

        // One automatic review per generation: a finished automatic
        // result anywhere in this generation dedupes — the latest
        // event may be a re-start from a reconciled hold handled above.
        // `inGeneration` scopes the automatic stream to the segment
        // after the anchor (the latest entry into `ready`); when no
        // anchor exists the whole stream is one generation.
        if (latestFinished !== undefined && inGeneration(latestFinished)) continue;
        if (latestAuto?.kind === 'egm-review-started' && latestAuto !== undefined && inGeneration(latestAuto)) continue;
        if (row.status === 'draft') {
          if (!this.egmPromotable(row)) continue;
          try {
            this.controller.transition(row.id, 'ready', { actor: 'scheduler', reason: 'draft-complete' });
          } catch { continue; }
        }
        // Hold first (ready → blocked), then start: a task under review
        // is never leasable by the controller's phase 4 this tick.
        try {
          this.controller.blockReady(row.id, 'egm-review-pending');
        } catch { continue; }
        this.startEgmReview(row, 'before-start', resolution);
      }
    }
  }

  /**
   * PUT /v1/roles (M9-04): human-gated, validated, written through the
   * config write path to the user file, then the handler reloads so
   * the scheduler, dispatcher and leadership see the new chains
   * without a restart. A refusal changes nothing.
   */
  private handleRolesPut(request: TaskCommandRequest, body: Record<string, unknown>): TaskCommandResult {
    try {
      requireOperator(request.principal);
    } catch (err) {
      if (err instanceof AccountsError) return envelope(403, 'insufficient-scope', err.message);
      throw err;
    }
    const roles = body.roles;
    const issues = validateRolesConfig(roles);
    if (issues.length > 0) {
      return envelope(400, 'bad-request', `invalid roles config: ${issues.join('; ')}`);
    }
    if (this.configRootPath === undefined) {
      return envelope(501, 'not-implemented', 'roles writes are not wired on this controller');
    }
    try {
      setConfigValue(join(this.configRootPath, 'config.json'), 'roles', roles as never);
    } catch (err) {
      return envelope(400, 'bad-request', err instanceof Error ? err.message : String(err));
    }
    // Reload the user layer and rebuild the controller so the new
    // chains apply to the next tick/dispatch/leadership pass.
    try {
      this.config = loadConfig({ userFile: join(this.configRootPath, 'config.json') });
    } catch { /* validated write just landed; keep serving the old view */ }
    this.controller = this.buildController();
    return { status: 200, body: { roles: this.currentRoles() } };
  }

  // --- M9-05 confirmed overlay writes + recipes (ADR-041 decisions 3–4) ---

  /** `provider/model` keys of the in-memory reviewed overlay (test surface). */
  reviewOverlayKeys(): string[] {
    return this.reviewOverlayEntries.map((e) => `${e.provider}/${e.model}`);
  }

  private overlayPath(): string | undefined {
    return this.configRootPath === undefined ? undefined : join(this.configRootPath, 'reviewed-overlay.json');
  }

  /**
   * Reload the reviewed overlay file into memory and rebuild candidates
   * so the next tick sees the new evidence (M9-05 D6; R-N13 F2: stored rows
   * are rebuilt from the file, the source of truth). A refused file
   * clears the in-memory entries (the loader's fail-closed rule).
   */
  private reloadOverlay(): void {
    const path = this.overlayPath();
    if (path === undefined) return;
    const loaded = loadReviewedOverlay(path);
    this.reviewOverlayEntries = loaded.refused ? [] : [...loaded.entries];
    // GET /v1/overlay reads store rows; keep them in step with the file so a new entry shows at once.
    this.store.replaceOverlayRows(overlayRowsFromReviewed(this.reviewOverlayEntries));
    void this.rebuildCandidates();
    this.controller = this.buildController();
  }

  /**
   * WFN-01/WFN-12 + ORC-12: `PUT /v1/config/:key` — the web's write path for
   * the same user config `devweft config set` writes (allowedRunners
   * included). Local human principals only; only the keys in
   * `API_WRITABLE_CONFIG_KEYS` (spend, sandbox and egress stay CLI-only), and the value is validated by the
   * config schema before the atomic write. `{ "unset": true }` removes it.
   * The running controller reloads config and candidates at once.
   */
  private async handleConfigPut(request: TaskCommandRequest, body: Record<string, unknown>): Promise<TaskCommandResult> {
    try {
      requireOperator(request.principal);
    } catch (err) {
      return envelope(403, 'insufficient-scope', err instanceof Error ? err.message : String(err));
    }
    if (this.configRootPath === undefined) return envelope(501, 'not-implemented', 'config writes are not wired on this controller');
    const key = decodeURIComponent(request.path.slice('/v1/config/'.length));
    const spec = KEY_SPECS.find((k) => k.key === key);
    if (spec === undefined) return envelope(400, 'bad-request', `"${key}" is not a config key`);
    if (!API_WRITABLE_CONFIG_KEYS.has(spec.key)) {
      return envelope(403, 'insufficient-scope', `"${key}" cannot be changed over the API; use \`devweft config set ${key}\` on the controller host`);
    }
    const file = join(this.configRootPath, 'config.json');
    try {
      if (body.unset === true) unsetConfigValue(file, spec.key);
      else if (!('value' in body)) return envelope(400, 'bad-request', 'body needs "value" (or "unset": true)');
      else setConfigValue(file, spec.key, body.value as never);
    } catch (err) {
      return envelope(400, 'invalid-value', err instanceof Error ? err.message : String(err));
    }
    this.reloadConfig();
    await this.rebuildCandidates();
    this.controller = this.buildController();
    this.store.appendEvent({ kind: 'config-reloaded', actor: this.actor, payload: { source: 'api', key: spec.key } });
    return { status: 200, body: { key: spec.key, value: this.config.get(spec.key) } };
  }

  /** WFN-14: does the task have a recorded checkpoint diff or a git diff against its target? */
  private async taskHasDiff(task: { id: string; projectId: string }): Promise<boolean> {
    const state = (this.store.latestCheckpoint(task.id)?.state ?? null) as { diff?: unknown; patch?: unknown } | null;
    if ((typeof state?.diff === 'string' && state.diff !== '') || (typeof state?.patch === 'string' && state.patch !== '')) return true;
    const project = this.store.getProject(task.projectId);
    if (!project) return false;
    const diff = await taskBranchDiff({ checkoutsRoot: join(this.dataRootPath, 'checkouts'), projectId: task.projectId, taskId: task.id, targetBranch: project.targetBranch }).catch(() => '');
    return diff.trim() !== '';
  }

  private configMtimeMs: number | undefined;

  /**
   * ORC-12: `devweft config set` writes config.json directly, so the running
   * controller polls its mtime once per tick and reloads config plus
   * candidates when it changes (Linux, macOS and Windows alike: a stat, no
   * platform file watcher). Returns true when a reload happened.
   */
  async reloadConfigIfChanged(): Promise<boolean> {
    if (this.configRootPath === undefined) return false;
    let mtime: number;
    try {
      mtime = statSync(join(this.configRootPath, 'config.json')).mtimeMs;
    } catch {
      return false;
    }
    if (mtime === this.configMtimeMs) return false;
    this.configMtimeMs = mtime;
    const rejected = this.reloadConfig();
    if (rejected !== null) {
      this.store.appendEvent({ kind: 'config-rejected', actor: 'serve', payload: { source: 'config.json', error: rejected.slice(0, 300) } });
      return false;
    }
    await this.rebuildCandidates();
    this.controller = this.buildController();
    this.store.appendEvent({ kind: 'config-reloaded', actor: 'serve', payload: { source: 'config.json' } });
    return true;
  }

  /** Returns the refusal message when the file is invalid (the old view stays), else null. */
  private reloadConfig(): string | null {
    if (this.configRootPath === undefined) return null;
    try {
      this.configMtimeMs = statSync(join(this.configRootPath, 'config.json')).mtimeMs;
    } catch { /* absent file: keep the previous stamp */ }
    try {
      this.config = loadConfig({ userFile: join(this.configRootPath, 'config.json') });
    } catch (err) {
      return err instanceof Error ? err.message : String(err);
    }
    return null;
  }

  /**
   * POST /v1/overlay/entries (M9-05): human-gated, confirmation-gated.
   * The stored review fields come from the confirmation and the
   * controller clock; the write reuses the loader's entry rules at an
   * atomic owner-only file write, then the controller reloads it.
   */
  private handleOverlayAdd(request: TaskCommandRequest, body: Record<string, unknown>): TaskCommandResult {
    try {
      requireHumanPrincipal(request.principal);
    } catch (err) {
      if (err instanceof AccountsError) return envelope(403, 'insufficient-scope', err.message);
      throw err;
    }
    const path = this.overlayPath();
    if (path === undefined) {
      return envelope(501, 'not-implemented', 'overlay writes are not wired on this controller');
    }
    const entry = body.entry as ReviewedOverlayEntry | undefined;
    const confirmation = body.confirmation as { reviewedBy?: unknown; acknowledged?: unknown; evidence?: unknown } | undefined;
    if (!entry || typeof entry !== 'object') {
      return envelope(400, 'bad-request', 'entry is required');
    }
    if (!confirmation || confirmation.acknowledged !== true) {
      return envelope(400, 'bad-request', 'confirmation.acknowledged must be true: overlay entries are written only with explicit confirmation');
    }
    // R-U02b re-review item 1: stamp THIS entry with the provider's current
    // origin at attestation time (per (provider, model)) — the candidates
    // join matches on it, so attesting one model at a new origin can never
    // resurrect another model's stale attestation there. A caller-supplied
    // stamp is overwritten: the origin comes from the registry row, never
    // the request. No registered row / no baseUrl ⇒ no stamp (pre-registry
    // join behaviour, unchanged).
    const entryToWrite = this.stampAttestedOrigin(entry);
    const result = appendOverlayEntry(path, entryToWrite, {
      reviewedBy: typeof confirmation.reviewedBy === 'string' ? confirmation.reviewedBy : '',
      acknowledged: true,
      evidence: typeof confirmation.evidence === 'string' ? confirmation.evidence : '',
    }, new Date(this.nowFn()).toISOString());
    if (!result.ok) {
      const code = result.reason === 'gateway-route-evidence-required' ? 'gateway-route-evidence-required' : 'bad-request';
      return envelope(400, code, `overlay entry refused: ${result.reason}`);
    }
    this.reloadOverlay();
    // R-U02b review item 1: keep the provider-row stamp in step as the
    // fallback for entries written before per-entry stamping (re-review
    // item 1 above); the per-entry stamp is the authoritative match.
    this.stampProviderRow(result.entry.provider);
    return { status: 200, body: { entry: result.entry } };
  }

  /** The registered provider row's current origin, or null (no row, no baseUrl, bad URL). */
  private registeredOrigin(provider: string): string | null {
    try {
      const row = this.store.getProvider(provider);
      if (row === null || row.baseUrl === null) return null;
      return new URL(row.baseUrl).origin;
    } catch { return null; }
  }

  /** Stamp an overlay entry with its provider's current origin (from the registry, never the request). */
  private stampAttestedOrigin<T extends { provider: string }>(entry: T): T {
    const origin = this.registeredOrigin(entry.provider);
    return origin === null ? entry : { ...entry, attestedOrigin: origin };
  }

  /** Keep the provider-row stamp in step (fallback for entries written before per-entry stamping). */
  private stampProviderRow(provider: string): void {
    const origin = this.registeredOrigin(provider);
    if (origin === null) return;
    try { this.store.updateProvider(provider, { attestedOrigin: origin }); } catch { /* best-effort: the overlay write already succeeded */ }
  }

  /** Machine state for a recipe plan, from this handler's live views. */
  private recipeMachineState(): import('../recipes/index.ts').MachineState {
    const config: Record<string, unknown> = {};
    for (const spec of KEY_SPECS) {
      if (spec.key === 'roles') continue;
      config[spec.key] = this.config.get(spec.key);
    }
    const present = new Set<string>();
    // Agents are probed only through the live listing: each listed
    // model implies its runnerCLI is present. Gateways and local
    // servers are reported when configured; discovery (M9-06) owns the
    // inventory. This keeps plan free of any network probe.
    const candidates = this.fixedCandidates ?? this.rebuiltCandidates ?? candidatesFromConfig(this.config);
    for (const c of candidates) present.add(`agent:${c.provider}`);
    if ((this.config.get('gatewayBaseUrl') as string) !== '') {
      present.add('gateway:omniroute');
    }
    // CORRECTION 1: gateways/local servers come from the cached
    // discovery report when one exists (serve passes it in); the
    // planner reads reachability + authRequired from it and never
    // probes. No cached report ⇒ the recipe defaults stand.
    const cached = this.discoverySvc?.cached() ?? this.injectedDiscoveryReport;
    return {
      config,
      roles: this.currentRoles(),
      overlayKeys: this.reviewOverlayKeys(),
      present,
      discovery: cached,
    };
  }

  /** Stable task-templates seam for the API routes (M11-04): the pure
   * bundled catalogue reader; filling never reaches this seam. */
  taskTemplatesSeam(): TaskTemplatesSeam {
    // Bundled templates first, then the user's file in the data root
    // (custom-task-templates). Filling still never writes the store.
    const file = join(this.dataRootPath, 'task-templates.json');
    return {
      list: () => listAllTemplates(file),
      get: (id: string) => getAnyTemplate(file, id),
      create: (body: unknown) => createUserTemplate(file, body),
      update: (id: string, body: unknown) => updateUserTemplate(file, id, body),
      remove: (id: string) => removeUserTemplate(file, id),
    };
  }

  /** Stable spec-sync seam for the API routes (R-U03b): controller-backed
   * change metadata (read from the project tree) + explicit sync. */
  specSyncSeam(): SpecSyncSeam {
    return {
      listChanges: (projectId: string) => this.controller.listChanges(projectId),
      sync: (projectId: string, changeName: string | undefined, actor: string) =>
        this.controller.syncSpecs(projectId, changeName, actor),
      linkStandaloneTasks: (projectId: string, changeName: string) =>
        this.controller.linkStandaloneTasks(projectId, changeName),
    };
  }

  /** Stable recipes seam for the API routes (M9-05): delegates per call. */
  recipesSeam(): RecipesSeam & { plan(id: string): RecipePlan } {
    return {
      list: () => [...this.recipeRegistry.values()].map(summarizeRecipe),
      get: (id: string) => this.recipeRegistry.get(id) ?? null,
      plan: (id: string) => this.planRecipeById(id),
    };
  }

  private planRecipeById(id: string): RecipePlan {
    const recipe = this.recipeRegistry.get(id);
    if (!recipe) throw new Error(`unknown recipe "${id}"`);
    const plan = planRecipe(recipe, this.recipeMachineState(), {
      now: this.nowFn,
      planId: () => `${id}-${this.nowFn()}-${randomBytes(4).toString('hex')}`,
    });
    this.recipePlans.set(plan.planId, {
      plan,
      recipe: structuredClone(recipe),
      expiresAt: this.nowFn() + 10 * 60 * 1000,
    });
    return plan;
  }

  private handleRecipePlan(id: string): TaskCommandResult {
    if (!this.recipeRegistry.has(id)) return envelope(404, 'not-found', `unknown recipe "${id}"`);
    return { status: 200, body: { plan: this.planRecipeById(id) } };
  }

  private handleRecipeImport(body: Record<string, unknown>): TaskCommandResult {
    const recipe = body.recipe as Recipe | undefined;
    if (!recipe || typeof recipe !== 'object') {
      return envelope(400, 'bad-request', 'recipe is required');
    }
    const issues = validateRecipe(recipe);
    if (issues.length > 0) {
      return envelope(400, 'bad-request', `invalid recipe: ${issues.join('; ')}`);
    }
    this.recipeRegistry.set(recipe.id, structuredClone(recipe));
    return { status: 200, body: { recipe: summarizeRecipe(recipe) } };
  }

  private handleRecipeApply(request: TaskCommandRequest, id: string, body: Record<string, unknown>): TaskCommandResult {
    try {
      requireHumanPrincipal(request.principal);
    } catch (err) {
      if (err instanceof AccountsError) return envelope(403, 'insufficient-scope', err.message);
      throw err;
    }
    const path = this.overlayPath();
    if (path === undefined) {
      return envelope(501, 'not-implemented', 'recipe apply is not wired on this controller');
    }
    const planId = typeof body.planId === 'string' ? body.planId : '';
    const stored = this.recipePlans.get(planId);
    if (!stored) {
      return envelope(400, 'bad-request', `unknown planId "${planId}": plan the recipe first`);
    }
    this.recipePlans.delete(planId);
    if (this.nowFn() > stored.expiresAt) {
      return envelope(400, 'bad-request', 'plan expired: plan the recipe again (plans live 10 minutes)');
    }
    if (stored.recipe.id !== id) {
      return envelope(400, 'bad-request', `plan "${planId}" was issued for recipe "${stored.recipe.id}", not "${id}"`);
    }
    const recipe = stored.recipe;
    const file = join(this.configRootPath as string, 'config.json');
    try {
      // Pin every recipe key. A key the plan does not change already holds its planned
      // value, so write the current value, not the raw recipe default (which would
      // reinstall the default port over a discovered gateway URL on a second apply).
      const planned = new Map(stored.plan.changes.filter((c) => c.kind === 'config').map((c) => [c.key, c.to]));
      for (const key of Object.keys(recipe.config)) {
        const value = planned.has(key) ? planned.get(key) : this.config.get(key as never);
        setConfigValue(file, key as never, value as never);
      }
      setConfigValue(file, 'roles', recipe.roles as never);
    } catch (err) {
      return envelope(400, 'bad-request', err instanceof Error ? err.message : String(err));
    }
    const confirmOverlay = body.confirmOverlay === true;
    // Only the runner candidate the plan chose is written, beside the recipe's fixed entries.
    const chosen = new Set(stored.plan.changes.filter((c) => c.runner).map((c) => c.key));
    const entries = [...recipe.overlayEntries, ...(recipe.runnerCandidates ?? []).filter((e) => chosen.has(`${e.provider}/${e.model}`))];
    if (confirmOverlay) {
      // CORRECTION 1: truthful review stamp — reviewedBy is the
      // confirming (human-gated) principal, reviewedAt is the apply-time
      // clock, and the recipe id rides in the evidence (the stored
      // entry shape has no source field). Never written without
      // confirmOverlay === true (checked above).
      const nowIso = new Date(this.nowFn()).toISOString();
      const reviewer = request.principal.id && request.principal.id.trim() !== '' ? request.principal.id : 'owner';
      for (const entry of entries) {
        // Same attestation stamp as POST /v1/overlay/entries, or the candidates
        // join drops the entry as stale when the provider is registered.
        const built = this.stampAttestedOrigin(buildOverlayEntry(entry, { reviewedBy: reviewer, reviewedAt: nowIso, recipeId: recipe.id }));
        const result = appendOverlayEntry(path, built, {
          reviewedBy: reviewer,
          acknowledged: true,
          evidence: built.evidence,
        }, nowIso);
        if (!result.ok) {
          return envelope(400, 'bad-request', `overlay entry refused: ${result.reason}`);
        }
        this.stampProviderRow(result.entry.provider);
      }
    }
    // Defect 1: recipe apply writes confirmed overlay runner keys into
    // `allowedRunners` so the model is listed and eligible() stops
    // reporting `not-listed`. Write through the validated config writer.
    if (confirmOverlay) {
      // Read the file's value, not the in-memory copy: config.json may have been
      // edited (e.g. `config unset`) since this controller loaded it (live M01 rerun).
      this.reloadConfig();
      const overlayKeys = entries.map((e) => `${e.provider}/${e.model}`);
      const currentRunners = Array.isArray(this.config.get('allowedRunners'))
        ? (this.config.get('allowedRunners') as string[]).slice()
        : [];
      const newRunners = Array.from(new Set([...currentRunners, ...overlayKeys]));
      if (newRunners.length !== currentRunners.length) {
        try {
          setConfigValue(file, 'allowedRunners', newRunners as never);
        } catch (err) {
          return envelope(400, 'bad-request', `allowedRunners update refused: ${err instanceof Error ? err.message : String(err)}`);
        }
      }
    }

    this.reloadConfig();
    if (confirmOverlay) this.reloadOverlay();
    // Defect 2: log a visible line so the operator sees serve picked up
    // the new config/overlay without needing a restart.
    this.logger.log('info', 'serve', 'config and overlay reloaded after recipe apply; new candidates available', { recipe: id, overlayKeys: confirmOverlay ? entries.map((e) => `${e.provider}/${e.model}`) : [] });
    this.controller = this.buildController();
    return { status: 200, body: { applied: stored.plan } };
  }

  /** Run one scheduler tick over the current controller. */
  tick(): void {
    // M10-02 (ADR-042): before-start EGM reviews start before the
    // controller leases anything (a reviewer-blocked task must not be
    // leased first); the hold itself lands in the tracked run on finish.
    this.startPendingEgmReviews();
    this.controller.tick();
    // R-K20 F5 (ADR-025): keep the knowledge index fresh after task
    // completion. One incremental sync per project per tick, best-effort.
    this.syncKnowledgeAfterCompletions();
    this.recordRoleBlocking();
    // Tasks that left `ready` (leased/blocked/…) reset their dedupe so
    // a later ready-generation is reviewed again. The reset is
    // per-task (a review in flight for one task must not keep another
    // task's stale entry suppressing its automatic review), and the
    // automatic trigger's own generation scope (durable events after
    // the ready-generation anchor) is authoritative: a manual mark
    // left in this set for a task that has since left `ready` must
    // not block the automatic review when the task re-enters.
    //
    // Exception (correction 2, #93): a task `blocked` by the pending
    // hold of its OWN live review keeps its mark. `blocked` counts as
    // "left ready" by the status test below, so without this guard
    // the mark would clear on the first tick and the durable stream
    // would misread the live run as restart-interrupted on the next.
    // The live-set check in `startPendingEgmReviews` is the primary
    // guard; keeping the mark is belt-and-suspenders so the two
    // dedupe layers never disagree about a live run.
    for (const projectId of this.projects.keys()) {
      for (const row of this.store.listTasks(projectId)) {
        if (row.status !== 'ready' && row.status !== 'draft' && !this.egmReviewInFlight(row.id)) this.egmReviewStarted.delete(row.id);
      }
    }
  }

  /**
   * M9-04 D6 (ADR-041 decision 6; M8-05 once-per-change): when the coder
   * role chain is set and has no eligible member, scheduling emits
   * exactly one `no-eligible-candidate` event naming the role per
   * blocked state. The controller's own deduped event (chain-filtered
   * pool, M8-05) predates roles and does not name one; serve appends
   * the role-naming event here, deduped by signature like M8-05, and
   * clears signatures when the chain stops blocking. Runs only on the
   * serve path — the controller module is untouched.
   *
   * Candidates for the event are the stored tasks awaiting a lease
   * (`ready`/`retryable`), read directly rather than from the tick's
   * `noEligible` list: a capacity withhold (M6-01) can keep a task out
   * of leasing evaluation without changing the fact that its role
   * chain has no eligible member.
   */
  private recordRoleBlocking(): void {
    const coder = assignmentFor(this.currentRoles(), 'coder');
    if (!coder.enabled || coder.chain.length === 0) {
      if (this.roleBlockedSignatures.size > 0) this.roleBlockedSignatures.clear();
      return;
    }
    const preview = this.rolesPreview();
    const row = preview.roles.find((r) => r.role === 'coder');
    if (!row || row.reason !== 'chain-blocked') {
      if (this.roleBlockedSignatures.size > 0) this.roleBlockedSignatures.clear();
      return;
    }
    const reasons = row.fallbacks[0]?.reasons ?? [];
    const candidateCount = this.schedulerCandidates(this.currentCandidates()).length;
    const signature = `${reasons.join(',')}#coder#${candidateCount}`;
    for (const projectId of this.projects.keys()) {
      for (const task of this.store.listTasks(projectId)) {
        if (task.status !== 'ready' && task.status !== 'retryable') continue;
        if (this.roleBlockedSignatures.get(task.id) === signature) continue;
        this.roleBlockedSignatures.set(task.id, signature);
        this.store.appendEvent({
          projectId: task.projectId,
          taskId: task.id,
          kind: 'no-eligible-candidate',
          actor: 'scheduler',
          payload: { reasons, candidateCount, role: 'coder' },
        });
      }
    }
  }

  // --- M6-01 adaptive concurrency (ADR-023; design decisions 3, 5) -----------

  /** Live attempts across handler projects (leased/running with a current lease). */
  private liveAttemptCount(): number {
    let count = 0;
    for (const projectId of this.projects.keys()) {
      for (const row of this.store.listTasks(projectId)) {
        if (row.status !== 'leased' && row.status !== 'running') continue;
        if (this.store.currentLease(row.id)) count += 1;
      }
    }
    return count;
  }

  /**
   * Device snapshot for `GET /v1/device` (design decision 5): the live
   * profile plus the current recommendation within the effective
   * `maxWorkers` cap and the sandbox recommendation. Read-only; the
   * user override clamp is applied with no override (effective =
   * recommended, capped).
   */
  async deviceSnapshot(): Promise<{
    profile: DeviceProfile;
    maxWorkers: number;
    recommendation: WorkerRecommendation;
    sandbox: SandboxRecommendation;
    running: number;
    memory: DeviceMemoryView;
  }> {
    const probe = this.deviceProbeFn();
    const profile = await detectDeviceProfile(probe);
    const memoryPressureEngaged = this.pressureCapTracker.engaged;
    const maxWorkers = this.config.get('maxWorkers') as number;
    const running = this.liveAttemptCount();
    const base = recommendWorkers({
      maxWorkers,
      perWorkerMb: this.config.get('workerMemoryMb') as number,
      freeRamMb: profile.freeRamMb.value,
      cpus: profile.cpus.value,
      load1: profile.load1.value,
      running,
      memoryPressureEngaged,
      ...(probe.memory ? { memoryPressureSource: probe.memory.source } : {}),
    });
    const effective = clampWorkerOverride(base.workers, maxWorkers, base.workers, base.reasons);
    return {
      profile,
      maxWorkers,
      recommendation: { workers: effective.workers, reasons: effective.reasons },
      sandbox: recommendSandboxLevel(profile),
      running,
      memory: {
        swapTotalMb: probe.memory?.swapTotalMb ?? null,
        swapUsedMb: probe.memory?.swapUsedMb ?? null,
        pressure: probe.memory?.pressure ?? 'unknown',
        source: probe.memory?.source ?? 'not available on this system',
        launchesHeld: memoryPressureEngaged,
      },
    };
  }

  /** Stable device seam for the API route (M6-01): delegates on every call. */
  deviceSeam(): DeviceSeam {
    return {
      snapshot: async (): Promise<Awaited<ReturnType<DeviceSeam['snapshot']>>> => {
        const snap = await this.deviceSnapshot();
        return {
          ...snap,
          profile: {
            ...snap.profile,
            // Seam renders the profile as serialisable records (api DeviceSeam).
            gpusList: snap.profile.gpusList as unknown as Array<Record<string, unknown>>,
            tools: snap.profile.tools as unknown as Array<Record<string, unknown>>,
          },
        };
      },
    };
  }

  /**
   * Local-model recommendations for `GET /v1/local-models` (R-N05, DW-018;
   * design D5/D6): candidates from the catalogue snapshot rows (and the
   * handler's scheduler candidates when one matches), each with a fit input
   * built only from stated numbers. Rows with no stated `paramsB`/
   * `quantBits` render fit `unknown` and are never recommended — a size is
   * never inferred from a model name (fit.ts). Read-only: no download, no
   * store write; the policy block reads this process's config.
   */
  localModelsSeam(): LocalModelsSeam {
    return {
      recommendations: async (): Promise<Awaited<ReturnType<LocalModelsSeam['recommendations']>>> => {
        const stated = (entry: Record<string, unknown>, key: string): number | null => {
          const v = entry[key];
          return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null;
        };
        // R-N05 review correction 4: only models that can run on this
        // device are listed. A candidate is local only when its overlay
        // evidence establishes `access: 'local'` (the existing marker,
        // ADR-021) and it is not a gateway route — gateway aliases carry
        // a `gatewayRoute` verdict / `gateway` listing source (candidates.ts)
        // and resolve elsewhere, so they are excluded whatever the
        // provider is named. Catalogue-only rows carry no candidate, so
        // they have no local-access evidence and the empty state shows.
        const isLocalCandidate = (cand: Candidate): boolean => {
          const built = cand as BuiltCandidate;
          if (built.gatewayRoute !== undefined || built.listingSource === 'gateway') return false;
          return cand.overlay?.access === 'local';
        };
        const byKey = new Map<string, { entry: Record<string, unknown>; candidate?: Candidate }>();
        for (const cand of this.currentCandidates()) {
          if (!isLocalCandidate(cand)) continue;
          const key = `${cand.provider}/${cand.model}`;
          const prior = byKey.get(key);
          byKey.set(key, { entry: (prior?.entry ?? cand.entry) as Record<string, unknown>, candidate: cand });
        }
        const views: LocalCandidateView[] = [];
        const unknownRows: Awaited<ReturnType<LocalModelsSeam['recommendations']>>['recommendations'] = [];
        for (const [key, row] of byKey) {
          const slash = key.indexOf('/');
          const provider = slash > 0 ? key.slice(0, slash) : '';
          const model = slash > 0 ? key.slice(slash + 1) : key;
          const paramsB = stated(row.entry, 'paramsB');
          const quantBits = stated(row.entry, 'quantBits');
          const contextTokens = stated(row.entry, 'contextTokens') ?? stated(row.entry, 'context');
          if (paramsB === null || quantBits === null) {
            const view = buildLocalCandidate({
              provider,
              model,
              ...(row.candidate !== undefined ? { candidate: row.candidate } : {}),
              fitInput: { paramsB: 1, quantBits: 4, contextTokens: 0 },
            });
            unknownRows.push({
              provider,
              model,
              fit: 'unknown',
              requiredMb: null,
              quantBits: null,
              contextTokens: view.contextTokens ?? null,
              toolSupport: view.toolSupport,
              recommended: false,
              reasons: ['size unknown: no stated paramsB/quantBits'],
              offer: { sizeMb: null, licence: view.licence, needsApproval: true },
            });
            continue;
          }
          views.push(buildLocalCandidate({
            provider,
            model,
            ...(row.candidate !== undefined ? { candidate: row.candidate } : {}),
            fitInput: { paramsB, quantBits, contextTokens: contextTokens ?? 0 } satisfies FitInput,
          }));
        }
        const detected = await detectDeviceProfile(this.deviceProbeFn());
        const fitProfile = await profileFromProbe({
          freeRamMb: () => detected.freeRamMb.value ?? undefined,
          freeVramMb: () => undefined,
        });
        const fitProbe = {
          freeRamMb: () => fitProfile.freeRamMb,
          freeVramMb: () => fitProfile.freeVramMb ?? undefined,
        };
        const spend = this.config.get('spendPolicy');
        const recs = await recommendLocalModels(views, {
          probe: fitProbe,
          role: 'worker',
          context: {
            minContext: 32000,
            now: Date.now(),
            policy: { spend: spend === 'budget' ? 'budget' : 'free-only', approvedUnknown: new Set<string>() },
            project: { trainingConsent: false },
          },
        });
        const rows = recs.map((r) => ({
          provider: r.candidate.provider,
          model: r.candidate.model,
          fit: r.fit.fit,
          requiredMb: Math.round(r.fit.requiredMb),
          quantBits: r.candidate.fitInput.quantBits,
          contextTokens: r.candidate.contextTokens ?? r.candidate.fitInput.contextTokens,
          toolSupport: r.candidate.toolSupport,
          recommended: r.recommendedForRole,
          reasons: r.reasons.map((reason) => String(reason)),
          offer: {
            sizeMb: r.offer.sizeMb !== undefined ? Math.round(r.offer.sizeMb) : null,
            licence: r.offer.licence,
            needsApproval: true as const,
          },
        }));
        const approval = this.config.get('approvalMode');
        return {
          recommendations: [...rows, ...unknownRows],
          policy: {
            spendPolicy: spend === 'budget' ? 'budget' : 'free-only',
            approvalMode: approval === 'auto' ? 'auto' : 'manual',
          },
        };
      },
    };
  }

  /**
   * The handler's current controller, for the M1-12 serve dispatcher: the
   * dispatcher must tick/dispatch over the same scheduler instance the API
   * commands mutate through (one controller process, ADR-017).
   */
  controllerForDispatch(): Controller {
    return this.dispatchController;
  }

  /**
   * R-N01 owner-stop seam (f7d3b67e): set by `runServe` to the dispatcher's
   * `stopAttempt` so cancel/pause stop the live worker before the
   * controller transitions. Absent (no dispatcher, tests) ⇒ the controller
   * command releases the lease directly (the no-live-attempt path).
   */
  private stopAttemptSeam: ((taskId: string, reason: StopReason) => Promise<boolean>) | undefined;

  attachStopAttempt(fn: (taskId: string, reason: StopReason) => Promise<boolean>): void {
    this.stopAttemptSeam = fn;
  }

  /** Run the attached stop seam, if any; resolves whether a live attempt stopped. */
  async stopLiveAttempt(taskId: string, reason: StopReason): Promise<boolean> {
    if (!this.stopAttemptSeam) return false;
    return this.stopAttemptSeam(taskId, reason);
  }

  /**
   * The handler's current scheduler candidates (fixed, rebuilt, or bare
   * config candidates). Read by the dispatcher on every launch so a
   * rebuild reaches dispatch without a restart (M8-04).
   */
  currentCandidates(): readonly Candidate[] {
    return [...(this.fixedCandidates ?? this.rebuiltCandidates ?? candidatesFromConfig(this.config))];
  }

  /** The scheduler's verdict per candidate, account state joined as the tick reads it. */
  modelVerdicts(): ReturnType<typeof candidateVerdicts> {
    return candidateVerdicts(architectCandidates(this.store, this.currentCandidates()), this.config.get('spendPolicy'));
  }

  /**
   * Stable dispatch controller (M8-04): forwards every call to the
   * handler's *current* controller, so the dispatcher (which captured
   * this object once) sees project registrations, candidate rebuilds and
   * leadership changes instead of a stale snapshot. The handler rebuilds
   * its controller on those changes; this proxy makes the rebuild
   * visible to dispatch.
   */
  private readonly dispatchController: Controller = new Proxy({} as Controller, {
    get: (_target, prop) => {
      const value = Reflect.get(this.controller, prop, this.controller);
      return typeof value === 'function' ? value.bind(this.controller) : value;
    },
  });

  /** Register a project discovered at startup (seeding) without a task row. */
  registerProject(projectId: string): void {
    this.ensureProject(projectId);
    // R-K20 F5: a seeded project becomes searchable on serve start
    // without a manual sync (best-effort; see D2).
    if (this.repositories[projectId] !== undefined) {
      this.syncKnowledgeBestEffort(projectId, 'startup');
    }
  }

  /**
   * The controller-owned knowledge index (M3-02, ADR-025/017): constructed
   * lazily, once, from the handler's data root and the registered project
   * repository roots, and reused by the API read route and the MCP
   * dispatcher. Only this process opens the index files. A corrupt index
   * is rebuilt by the port from source and recorded as a store event.
   */
  knowledgeIndex(): KnowledgeIndex {
    if (!this.knowledgeIdx) {
      const repositories = this.repositories;
      this.knowledgeIdx = createKnowledgeIndex({
        dataRoot: this.dataRootPath,
        projectRoot: (projectId) => repositories[projectId],
        onCorrupt: (projectId, message) => {
          this.store.appendEvent({
            projectId,
            kind: 'knowledge.index-rebuilt',
            actor: 'serve',
            payload: { detail: message },
          });
        },
      });
    }
    return this.knowledgeIdx;
  }

  /**
   * Stable search seam for the API route and the MCP dispatcher (M3-02):
   * delegates to the handler's current index on every call, so closing
   * and reopening the index never leaves a consumer holding a dead port.
   */
  /**
   * Acceptance gate (task-acceptance-gate 2.1/2.2, DW-022/ADR-023): runs the
   * project's confirmed checks in the task checkout through the sandbox.
   * No confirmed checks, or no checkout (the leak guard then refuses), is
   * `none`. Each run is one `checks-run` event (names, outcomes, exit codes;
   * never output). The third failed run for a task is final.
   */
  acceptanceSeam(): McpAcceptanceSeam {
    return {
      run: async ({ taskId, agent, model }) => {
        const task = this.store.getTask(taskId);
        if (!task) return { status: 'none' };
        const config = this.store.getProjectChecks(task.projectId);
        if (config.confirmedAt === null || config.checks.length === 0) return { status: 'none' };
        const cwd = join(this.dataRootPath, 'checkouts', task.projectId, taskId);
        if (!existsSync(cwd)) return { status: 'none' };
        // The running Node's install prefix plus the configured toolchain folders, so node/npm under home stay visible at L1.
        const toolchain = [dirname(dirname(process.execPath)), ...((this.config.get('sandboxToolchainPaths') as string[] | undefined) ?? [])];
        const headBefore = cleanCheckoutHead(cwd, task.branch ?? null);
        const run = await runChecks({ checks: config.checks, cwd, timeoutMs: config.timeoutMs, sandbox: this.egmSandbox, readOnlyPaths: [...new Set(toolchain)] });
        const headSha = headBefore !== null && cleanCheckoutHead(cwd, task.branch ?? null, false) === headBefore ? headBefore : null;
        // A resume after failed checks starts the count again.
        let earlier = 0;
        for (const e of this.store.listEvents({ taskId })) {
          const p = (e.payload ?? {}) as { passed?: unknown; reason?: unknown };
          if (e.kind === 'transition' && p.reason === 'checks-resumed') earlier = 0;
          else if (e.kind === 'checks-run' && p.passed === false) earlier += 1;
        }
        const failures = run.passed ? earlier : earlier + 1;
        this.store.appendEvent({
          projectId: task.projectId,
          taskId,
          kind: 'checks-run',
          actor: 'controller',
          payload: {
            passed: run.passed,
            level: run.level,
            failures,
            results: run.results.map((r) => ({ name: r.name, outcome: r.outcome, exitCode: r.exitCode, ms: r.ms })),
          },
        });
        // Task-acceptance-gate: durable run row (migration 37) keeps full
        // results including output tails, each tail capped at 8192 chars
        // (keep the end). The checks-run event holds no output.
        const runId = this.store.insertTaskRun({
          taskId,
          projectId: task.projectId,
          passed: run.passed,
          level: run.level,
          failures,
          results: run.results.map((r) => ({ ...r, tail: tailCap(r.tail ?? '') })),
          agent: agent ?? null,
          model: model ?? null,
          headSha,
          now: Date.now(),
        });
        if (run.passed && config.aiReview) this.startAiReview(runId, task, cwd);
        if (run.passed) return { status: 'passed' };
        return { status: 'failed', report: failureReport(run.results), failures, final: failures >= ACCEPTANCE_MAX_FAILURES };
      },
    };
  }

  knowledgeSearchSeam(): { search(input: { projectId: string; query: string; limit?: number }): Array<{ path: string; kind: string; snippet: string; score: number }>; synced(projectId: string): boolean; documentCount(projectId: string): number } {
    return {
      search: (input) => this.knowledgeIndex().search(input),
      // R-K20 F5: honest empty-state signal for the API route/web view.
      synced: (projectId) => this.knowledgeIndex().synced(projectId),
      documentCount: (projectId) => this.knowledgeIndex().documentCount(projectId),
    };
  }

  /**
   * Global-search seam (web-ui-consistency 1.2, UF-09; ADR-018/025):
   * agents/providers come from the R-U02b registry tables
   * (`store.listAgents()` / `store.listProviders()`), matched case-
   * insensitively on id + display name only (path- or name-only rows).
   * Detail text is kind/state/level words — never a command argv, never
   * a base URL, never key material. projectId is accepted for seam
   * compatibility; the registry is controller-global, not per-project.
   */
  globalSearchSeam(): {
    agents(input: { projectId: string; query: string; limit: number }): Array<{ id: string; name: string; detail?: string }>;
    providers(input: { query: string; limit: number }): Array<{ id: string; name: string; detail?: string }>;
  } {
    return {
      agents: ({ query, limit }) => {
        const needle = query.toLowerCase();
        const rows: Array<{ id: string; name: string; detail?: string }> = [];
        for (const a of this.store.listAgents()) {
          const name = a.displayName ?? a.id;
          const hay = `${a.id} ${name}`.toLowerCase();
          if (!hay.includes(needle)) continue;
          const detail = `${a.kind} · ${a.enabled ? 'enabled' : 'disabled'}${a.sandboxLevel !== null ? ` · ${a.sandboxLevel}` : ''}`;
          rows.push({ id: a.id, name, detail });
          if (rows.length >= limit) break;
        }
        return rows;
      },
      providers: ({ query, limit }) => {
        const needle = query.toLowerCase();
        const rows: Array<{ id: string; name: string; detail?: string }> = [];
        for (const p of this.store.listProviders()) {
          const name = p.displayName ?? p.id;
          const hay = `${p.id} ${name}`.toLowerCase();
          if (!hay.includes(needle)) continue;
          rows.push({ id: p.id, name, detail: `${p.kind} · ${p.enabled ? 'enabled' : 'disabled'}` });
          if (rows.length >= limit) break;
        }
        return rows;
      },
    };
  }

  /**
   * R-K20 F5 completion freshness (design D4): after each tick, find
   * projects whose tasks newly reached `awaiting-review` (the
   * worker-completion state) since the last pass and sync each once.
   * Best-effort: failures record `knowledge.sync-failed` and the tick
   * continues.
   */
  private syncKnowledgeAfterCompletions(): void {
    try {
      const completed = new Set<string>();
      // One pass over only the events since the watermark; the
      // watermark advances in the same loop (max id seen), so the
      // scan stays incremental without a second full walk.
      for (const projectId of this.projects.keys()) {
        for (const e of this.store.listEvents({ projectId, afterId: this.knowledgeSyncWatermark })) {
          if (e.id > this.knowledgeSyncWatermark) this.knowledgeSyncWatermark = e.id;
          if (e.kind !== 'transition') continue;
          const p = (e.payload ?? {}) as { to?: unknown };
          if (p.to === 'awaiting-review') completed.add(projectId);
        }
      }
      for (const projectId of completed) {
        if (this.repositories[projectId] !== undefined) {
          this.syncKnowledgeBestEffort(projectId, 'task-completed');
        }
      }
    } catch {
      // Freshness wiring must never stall the scheduler tick.
    }
  }

  /**
   * Best-effort knowledge sync trigger (R-K20 F5, ADR-025): sync runs
   * in the controller process; a failure is recorded as
   * `knowledge.sync-failed` and never breaks registration or a tick.
   */
  private syncKnowledgeBestEffort(projectId: string, reason: 'manual' | 'task-completed' | 'startup'): void {
    try {
      const counts = this.knowledgeIndex().sync(projectId, { reason });
      this.store.appendEvent({
        projectId,
        kind: 'knowledge.synced',
        actor: 'serve',
        payload: { reason, ...counts },
      });
    } catch (err) {
      try {
        this.store.appendEvent({
          projectId,
          kind: 'knowledge.sync-failed',
          actor: 'serve',
          payload: { reason, error: err instanceof Error ? err.message : String(err) },
        });
      } catch { /* store closing: the caller still proceeds */ }
    }
  }

  /** Close the knowledge index (idempotent; a fresh one is built on demand). */
  closeKnowledgeIndex(): void {
    this.knowledgeIdx?.close();
    this.knowledgeIdx = undefined;
  }

  // --- M6-04 student preset / learning layer (DW-021; ADR-017/021/025) ---

  /**
   * The learning module over this handler's config, knowledge index and
   * (optional) explanation model seam. Constructed lazily, once; the module
   * opens no store — task lookups for explanations stay handler-side reads.
   */
  private learningModule(): Learning {
    if (!this.learningMod) {
      this.learningMod = createLearning({
        config: this.config,
        knowledge: this.knowledgeIndex(),
        ...(this.explanationModel ? { explanation: this.explanationModel } : {}),
      });
    }
    return this.learningMod;
  }

  /** Stable learning seam for the API route (M6-04): delegates on every call. */
  learningSeam(): { aids(projectId: string): { projectId: string; learningOn: boolean; state: 'indexed' | 'not-indexed'; entries: Array<{ path: string; kind: string }>; git: Array<{ action: string; command: string; effect: string }>; checklistEntryPoint: { id: string; label: string } | null } } {
    return {
      aids: (projectId) => {
        const aids = this.learningModule().aidsFor(projectId);
        return {
          projectId,
          learningOn: aids.learningOn,
          state: aids.structure?.state ?? 'not-indexed',
          entries: aids.structure?.entries ?? [],
          git: aids.git,
          checklistEntryPoint: aids.checklistEntryPoint,
        };
      },
    };
  }

  /**
   * Generate and store a labelled explanation for a completed task
   * (M6-04; DW-021; ADR-017/021). Human-principal check first — scope
   * admission alone never authorises generation; a remote, agent, or
   * architect principal is refused (403, nothing stored). The record is
   * stored as an event and never becomes an input to a task-state
   * transition; a skipped explanation stores nothing and returns its reason.
   */
  private async handleLearningExplain(request: TaskCommandRequest): Promise<TaskCommandResult> {
    try {
      requireOperator(request.principal);
    } catch (err) {
      if (err instanceof AccountsError) return envelope(403, 'insufficient-scope', err.message);
      throw err;
    }
    const m = /^\/v1\/learning\/tasks\/([^/]+)\/explain$/.exec(request.path);
    const taskId = m ? decodeURIComponent(m[1] as string) : '';
    if (!taskId) return envelope(400, 'bad-request', 'taskId path parameter is required');
    const body = (request.body ?? {}) as Record<string, unknown>;
    const projectId = typeof body.projectId === 'string' ? body.projectId : '';
    if (!projectId) return envelope(400, 'bad-request', 'projectId is required');
    const task = this.store.listTasks(projectId).find((t) => t.id === taskId);
    if (!task) return envelope(404, 'not-found', `task ${taskId} not found`);
    if (!['completed', 'awaiting-review', 'reviewed', 'integrated'].includes(task.status)) {
      return envelope(409, 'not-completed', `task ${taskId} is not completed (status ${task.status})`);
    }
    const candidates = this.fixedCandidates ?? this.rebuiltCandidates ?? candidatesFromConfig(this.config);
    const diffRef = this.store.latestCheckpoint(taskId)?.evidenceRef ?? null;
    const outcome = await this.learningModule().explainDiff({
      taskId,
      diffRef,
      diff: typeof body.diff === 'string' ? body.diff : '',
      candidates: [...candidates],
    });
    if (outcome.status === 'skipped') {
      return { status: 200, body: { taskId, status: 'skipped', reason: outcome.reason, detail: outcome.detail } };
    }
    this.store.appendEvent({
      projectId,
      taskId,
      kind: 'learning.explanation',
      actor: request.principal.id,
      payload: { ...outcome.record },
    });
    return { status: 201, body: { taskId, status: 'generated', explanation: outcome.record } };
  }

  // --- M2-09 provider quota view (DW-006/DW-008; ADR-017/021) ---

  /**
   * Configure the handler's quota readers (M2-09, design decision 3):
   * readers exist only when serve (or a test) supplies them — no default
   * reader is ever constructed, so nothing contacts the network. The
   * OmniRoute gateway reader waits until its quota endpoint is confirmed.
   */
  withQuotaReaders(readers: readonly QuotaReader[]): ServeHandler {
    this.quotaReaders = [...readers];
    return this;
  }

  /** The handler's vault service (project-files seam; read-only callers). */
  getVaultService(): VaultService {
    return this.vaultService;
  }

  /** The handler's resolved config (project-files seam reads). */
  getConfig(): Config {
    return this.config;
  }

  /** The handler's current quota view over its own store (read-only). */
  async quotaView(): Promise<QuotaViewRow[]> {
    return buildQuotaView(this.store, this.quotaReaders, Date.now());
  }

  /** Stable quota seam for the API route (M2-09): delegates per call. */
  quotaSeam(): { quota(): Promise<Array<Record<string, unknown>>> } {
    return {
      quota: async () => (await this.quotaView()) as unknown as Array<Record<string, unknown>>,
    };
  }

  // --- M9-03 discovery, connection test and dashboard (ADR-041 decision 5) ---

  private discoverySvc: DiscoveryService | undefined;
  private connectionTesterInst: ConnectionTester | undefined;
  private agentPluginsSvc: AgentPluginsService | undefined;

  private discoveryPorts(): { omniroute: number; magpie: number; ollama: number; lmstudio: number } {
    return {
      omniroute: this.config.get('discoveryOmniroutePort') as number,
      magpie: this.config.get('discoveryMagpiePort') as number,
      ollama: this.config.get('discoveryOllamaPort') as number,
      lmstudio: this.config.get('discoveryLmstudioPort') as number,
    };
  }

  /**
   * CORRECTION 1: read OpenCode's config and map its providers to candidate
   * gateway/local-server endpoints. Only provider ids/names and
   * `options.baseURL` are extracted — apiKey/headers are dropped inside the
   * parser and never stored. Non-loopback baseURLs never become candidates.
   */
  private openCodeDiscoveredEndpoints(): { omniroute?: string | undefined; magpie?: string | undefined; ollama?: string | undefined; lmstudio?: string | undefined } {
    const configBase = process.env.XDG_CONFIG_HOME || join(homedir(), '.config');
    for (const name of ['opencode.jsonc', 'opencode.json']) {
      const path = join(configBase, 'opencode', name);
      try {
        if (!existsSync(path)) continue;
        const text = readFileSync(path, 'utf8');
        const endpoints = discoveredEndpoints(parseOpenCodeProviders(text), this.discoveryPorts());
        if (Object.keys(endpoints).length > 0) return endpoints;
      } catch {
        // Unreadable config: fall through to the next name / configured ports.
      }
    }
    return {};
  }

  /** Controller-owned discovery service (ADR-017): real argv runner + loopback probe. */
  discoveryService(): DiscoveryService {
    if (!this.discoverySvc) {
      this.discoverySvc = createDiscoveryService({
        commandRunner: createProcessCommandRunner(),
        httpProbe: createLoopbackHttpProbe(),
        env: process.env,
        homeDir: homedir(),
        fileExists: (p: string) => { try { return existsSync(p); } catch { return false; } },
        // CORRECTION 1: OpenCode's config text for endpoint discovery. The
        // scanner extracts only ids/names/baseURLs and drops all secrets.
        readFile: (p: string) => { try { return readFileSync(p, 'utf8'); } catch { return null; } },
        // Synchronous summary from the last cached snapshot when available;
        // the live values are refreshed by scan-time snapshot reads below.
        device: () => this.lastDiscoveryDevice,
        ports: this.discoveryPorts(),
        // M10-01 (ADR-042): symlink recognition for the OpenCode
        // TokenEconomizer plugin file (existence is probed via fileExists).
        isSymlinkRecognized: (p: string) => tokenEconomizerPathIsSymlink(p),
        // M10-02 D-N3 (ADR-042): pinned clone dirs whose plugins count
        // as the real TokenEconomizer/EGM; anything else with their
        // names is a look-alike, reported but never counted.
        knownCloneDirs: [tokenEconomizerCloneDir(this.dataRootPath), egmCloneDir(this.dataRootPath)],
      });
    }
    return this.discoverySvc;
  }

  private lastDiscoveryDevice: { cpuCores: number; memoryGb: number; gpu: string | null; recommendedWorkers: number } = { cpuCores: 0, memoryGb: 0, gpu: null, recommendedWorkers: 0 };

  /**
   * Controller-owned agent plugins service (M10-01, ADR-042): catalogue,
   * consent-gated install and the TokenEconomizer report over the real
   * argv runner. Per-agent detection state comes from the latest
   * discovery scan (scanning once when cold).
   */
  agentPluginsService(): AgentPluginsService {
    this.agentPluginsSvc ??= createAgentPluginsService({
      commandRunner: createProcessCommandRunner(),
      fileSystem: {
        exists: (p) => { try { return existsSync(p); } catch { return false; } },
        isSymlink: (p) => tokenEconomizerPathIsSymlink(p),
        symlink: (target, link) => symlinkSync(target, link),
        readFile: (p) => { try { return readFileSync(p, 'utf8'); } catch { return null; } },
        writeFile: (p, content) => writeFileSync(p, content, 'utf8'),
        mkdirp: (p) => mkdirSync(p, { recursive: true }),
      },
      dataRoot: this.dataRootPath,
      homeDir: homedir(),
      ...(process.env.XDG_CONFIG_HOME ? { xdgConfigHome: process.env.XDG_CONFIG_HOME } : {}),
      discoveryState: () => {
        const report = this.discoveryService().cached();
        if (!report) return [];
        return report.agents.map((a) => ({
          agent: a.id as 'claude-code' | 'codex' | 'opencode',
          agentInstalled: a.installed,
          plugins: (a.plugins ?? []) as Array<{ id: 'tokeneconomizer' | 'egm'; installed: boolean | null }>,
        }));
      },
    });
    return this.agentPluginsSvc;
  }

  /** Vault key bound to the enabled registered provider at this base URL (ideation chat); never logged. */
  providerKeyForBaseUrl(baseUrl: string): string | null {
    const norm = (u: string) => u.trim().replace(/\/+$/, '');
    const row = this.store.listProviders().find((p) => p.enabled && p.baseUrl !== null && p.keyId !== null && norm(p.baseUrl) === norm(baseUrl));
    if (!row || row.keyId === null) return null;
    try {
      return this.vaultService.getSecret(row.keyId);
    } catch {
      return null;
    }
  }

  /** Controller-owned connection tester (ADR-041 decision 5). No vault yet (M9-01). */
  connectionTester(): ConnectionTester {
    this.connectionTesterInst ??= this.connectionTesterWith(undefined);
    return this.connectionTesterInst;
  }

  private connectionTesterWith(resolveKey: KeyResolver | undefined): ConnectionTester {
    return createConnectionTester({
      // R-U02b: by-reference vault resolution for the test path. A
      // registered provider's bound keyId resolves through the vault
      // service's secret lookup; an unbound provider (keyId null after a
      // baseUrl change) resolves nothing here.
      resolveKey: resolveKey ?? ((keyId) => {
        try {
          return this.vaultService.getSecret(keyId);
        } catch {
          return null;
        }
      }),
      registeredEndpoint: (providerId) => {
        const row = this.store.getProvider(providerId);
        if (row === null || row.baseUrl === null) return null;
        return { baseUrl: row.baseUrl, kind: row.kind, keyId: row.keyId };
      },
      httpProbe: createLoopbackHttpProbe(),
      env: process.env,
      gatewayBaseUrl: (this.config.get('gatewayBaseUrl') as string) || null,
      ports: this.discoveryPorts(),
      // CORRECTION 1: test the instance OpenCode is configured with.
      discoveredEndpoints: this.openCodeDiscoveredEndpoints(),
    });
  }

  /** Discovery device summary from the live snapshot; never blocks on it hard. */
  async discoveryDevice(): Promise<{ cpuCores: number; memoryGb: number; gpu: string | null; recommendedWorkers: number }> {
    try {
      const snap = await this.deviceSnapshot();
      const profile = snap.profile;
      const gpu = profile.gpusList && profile.gpusList.length > 0
        ? String((profile.gpusList[0] as { model?: unknown }).model ?? '') || null
        : null;
      const summary = {
        cpuCores: profile.cpus.value ?? profile.cpuCount ?? 0,
        memoryGb: profile.totalRamMb.value !== null && profile.totalRamMb.value !== undefined
          ? Math.round((profile.totalRamMb.value / 1024) * 10) / 10
          : 0,
        gpu,
        recommendedWorkers: snap.recommendation.workers,
      };
      this.lastDiscoveryDevice = summary;
      return summary;
    } catch {
      return this.lastDiscoveryDevice;
    }
  }

  /** Refresh the cached discovery device slice before a scan (fire-and-forget safe). */
  async refreshDiscoveryDevice(): Promise<void> {
    await this.discoveryDevice();
  }

  /**
   * Dashboard summary (M9-03, DW-003/DW-006): read-only assembly from the
   * store, supervision view and quota view. Unknown health/quota stays
   * `null`; unknown-price runs count in neither free nor paid runs.
   */
  async dashboardView(projectId?: string): Promise<{
    agents: Array<{ taskId: string; title: string; model: string; role: string | null; state: string; startedAt: string | null; attempt: number }>;
    taskCounts: Record<string, number>;
    providers: Array<{ id: string; healthy: boolean | null; quotaUsedPct: number | null }>;
    recentEscalations: Array<{ taskId: string; at: string; reason: string }>;
    freeRuns: number;
    paidRuns: number;
    architects: Array<{ projectId: string; holder: string | null; epoch: number; expiresAt: string; renewedAt: string; live: boolean }>;
    overview: {
      projectId: string | null;
      reviewQueue: { count: number; oldestAgeMs: number | null } | null;
      firstPassRate: { passed: number; decided: number } | null;
      workerUtilisation: { active: number; capacity: number | null } | null;
      freeQuotaHeadroom: Array<{ accountId: string; remaining: number | null; unit: string | null }> | null;
      integrations: { today: number | null; trend: Array<{ day: string; count: number }> } | null;
    };
    tokenEconomizer?: Array<{
      projectId: string;
      host: string;
      sessions: number;
      effectiveTokens: number;
      overheadTokens: number;
      factsInjected: number;
      nudges: number;
      toolpruneProposal: string[];
    }>;
  }> {
    const now = Date.now();
    const projects = this.store.listProjects();
    const taskCounts: Record<string, number> = {};
    const agents: Array<{ taskId: string; title: string; model: string; role: string | null; state: string; startedAt: string | null; attempt: number }> = [];
    const allTasks: Array<{ id: string; projectId: string; title: string | null; status: string; attempt: number }> = [];
    for (const project of projects) {
      for (const row of this.store.listTasks(project.id)) {
        taskCounts[row.status] = (taskCounts[row.status] ?? 0) + 1;
        allTasks.push({ id: row.id, projectId: row.projectId, title: row.title ?? null, status: row.status, attempt: row.attempt ?? 0 });
      }
    }
    const sortedCounts: Record<string, number> = {};
    for (const key of Object.keys(taskCounts).sort()) sortedCounts[key] = taskCounts[key] as number;

    // Launch events drive startedAt and the free/paid run counts.
    const launched = this.store.listEvents({ limit: 100000 }).filter((e) => e.kind === 'attempt-launched');
    const latestLaunchByTask = new Map<string, { at: number; attempt: number; owner: string }>();
    for (const e of launched) {
      if (e.taskId === null) continue;
      const p = (e.payload ?? {}) as { attempt?: unknown; owner?: unknown };
      const attempt = typeof p.attempt === 'number' ? p.attempt : 0;
      const owner = typeof p.owner === 'string' ? p.owner : '';
      const prev = latestLaunchByTask.get(e.taskId);
      if (!prev || e.createdAt >= prev.at) latestLaunchByTask.set(e.taskId, { at: e.createdAt, attempt, owner });
    }

    for (const task of allTasks) {
      if (task.status !== 'leased' && task.status !== 'running') continue;
      const lease = this.store.currentLease(task.id);
      const launch = latestLaunchByTask.get(task.id);
      const owner = lease?.owner ?? launch?.owner ?? '';
      const parts = owner.split('/');
      const model = parts.length >= 2 ? `${parts[0]}/${parts[1]}` : owner;
      agents.push({
        taskId: task.id,
        title: task.title ?? '',
        model,
        role: null,
        state: task.status,
        startedAt: launch ? new Date(launch.at).toISOString() : null,
        attempt: task.attempt,
      });
    }
    agents.sort((a, b) => (a.taskId < b.taskId ? -1 : a.taskId > b.taskId ? 1 : 0));

    // Providers: healthy is false only on an active limit pause, true when
    // signed in with no pause, else null. quotaUsedPct stays null: the
    // quota view reports remaining, not a used percent (never derived).
    const quotaRows = await this.quotaView();
    const byAccount = new Map(quotaRows.map((r) => [r.id, r]));
    const providerIds = [...new Set(this.store.listAccounts().map((a) => a.provider))].sort();
    const providers = providerIds.map((providerId) => {
      const accounts = this.store.listAccounts(providerId);
      let healthy: boolean | null = null;
      let paused = false;
      let signedIn = false;
      for (const acc of accounts) {
        const pause = this.store.getLimitPause(acc.id);
        if (pause !== null && pause.pausedUntil > now) paused = true;
        if (acc.signedIn) signedIn = true;
        void byAccount.get(acc.id);
      }
      if (paused) healthy = false;
      else if (signedIn) healthy = true;
      return { id: providerId, healthy, quotaUsedPct: null as number | null };
    });

    const supervision = buildSupervisionView(this.store, [], now);
    const recentEscalations = supervision.recent
      .filter((e) => e.kind === 'supervision.escalated')
      .slice(0, 10)
      .map((e) => ({ taskId: e.taskId ?? '', at: new Date(e.at).toISOString(), reason: e.reason }));

    // Free/paid runs by priceClass over the catalogue snapshot + overlay.
    const snapshot = new Map(this.store.listCatalogueSnapshot().map((r) => [`${r.provider}/${r.model}`, r.entry as ModelEntry]));
    const overlays = new Map<string, string>();
    for (const row of this.store.listOverlayRows()) {
      if (row.model !== null) overlays.set(`${row.provider}/${row.model}`, row.access);
      else overlays.set(row.provider, row.access);
    }
    let freeRuns = 0;
    let paidRuns = 0;
    for (const e of launched) {
      const p = (e.payload ?? {}) as { owner?: unknown };
      const owner = typeof p.owner === 'string' ? p.owner : '';
      const parts = owner.split('/');
      if (parts.length < 2) continue;
      const key = `${parts[0]}/${parts[1]}`;
      const access = overlays.get(key) ?? overlays.get(parts[0] ?? '') ?? undefined;
      const cls = priceClass(snapshot.get(key), access);
      if (cls === 'free') freeRuns += 1;
      else if (cls === 'paid') paidRuns += 1;
    }

    // M10-01 (ADR-042): TokenEconomizer's own measurements per project ×
    // host, read locally via `te status --json` (cached 60 s by the
    // reporter). Omitted entirely when nothing answered; a failure here
    // never breaks the dashboard.
    let tokenEconomizer: Array<{
      projectId: string;
      host: string;
      sessions: number;
      effectiveTokens: number;
      overheadTokens: number;
      factsInjected: number;
      nudges: number;
      toolpruneProposal: string[];
    }> | undefined;
    try {
      const rows = await this.agentPluginsService().tokenEconomizerReport(
        projects.map((p) => ({ id: p.id, repositoryPath: p.repositoryPath })),
      );
      // R-U02b startup seeding runs a discovery scan on a cold cache, so
      // a fresh serve now DOES have installed-agent state and `te status`
      // answers with all-zero rows before anything is measured. Drop
      // no-measurement rows: `devweft status` must stay unchanged until
      // real usage exists (M10-01), and the startup scan alone must not
      // make a fresh install look instrumented.
      const measured = rows.filter(
        (r) => r.sessions > 0 || r.effectiveTokens > 0 || r.overheadTokens > 0,
      );
      if (measured.length > 0) tokenEconomizer = measured;
    } catch {
      tokenEconomizer = undefined;
    }

    // M10-02 (ADR-042): the latest finished EGM review per task,
    // derived from the durable event stream (read-only; TUI/web later
    // read the same events). Omitted entirely when no review finished.
    const egmLatest = this.latestEgmReviews();
    const egmReview = [...egmLatest.values()]
      .sort((a, b) => (a.taskId < b.taskId ? -1 : a.taskId > b.taskId ? 1 : 0))
      .slice(0, 10)
      .map((s) => ({
        taskId: s.taskId,
        outcome: s.outcome,
        reviewerAgent: s.reviewerAgent,
        blockers: s.blockers,
        majors: s.majors,
        nits: s.nits,
        reviewDir: s.reviewDir,
        reports: s.reports,
        ...(s.reason ? { reason: s.reason } : {}),
      }));

    // --- Shared overview KPIs (project-files-and-overview D1/D2) ---
    // Computed here, read-only, from stored controller data only. Every
    // unsourced value stays null; `taskCounts` is never duplicated inside
    // `overview`. The tile set is identical for Web UI and TUI (UF-14).
    const overview = this.buildOverview(now, allTasks, quotaRows, snapshot, overlays, projectId);

    // R-H04: the stored per-project architect lease, verbatim (epoch =
    // fencing token). Projects without a lease row are omitted.
    const architects = this.store.listLeadershipLeases()
      .map((l) => ({
        projectId: l.projectId,
        holder: l.holder,
        epoch: l.token,
        expiresAt: new Date(l.expiry).toISOString(),
        renewedAt: new Date(l.renewedAt).toISOString(),
        live: l.holder !== null && l.expiry > now,
      }))
      .sort((a, b) => (a.projectId < b.projectId ? -1 : a.projectId > b.projectId ? 1 : 0));

    return {
      agents,
      taskCounts: sortedCounts,
      providers,
      recentEscalations,
      freeRuns,
      paidRuns,
      architects,
      overview,
      ...(tokenEconomizer ? { tokenEconomizer } : {}),
      ...(egmReview.length > 0 ? { egmReview } : {}),
    };
  }

  /**
   * The shared overview KPIs (D2): review-queue age from the latest
   * `transition` event to `awaiting-review` per task; first-pass from
   * recorded `reviews` verdicts (first recorded verdict decides);
   * utilisation = leased/running count with the live `capacity()` probe
   * or null (never an invented denominator); free-quota headroom from
   * the quota view filtered by free price class; integrations today +
   * trailing-14-day trend from `integration-recorded` events.
   */
  private buildOverview(
    now: number,
    allTasks: Array<{ id: string; projectId: string; title: string | null; status: string; attempt: number }>,
    quotaRows: QuotaViewRow[],
    snapshot: Map<string, ModelEntry>,
    overlays: Map<string, string>,
    projectId?: string,
  ): {
    projectId: string | null;
    reviewQueue: { count: number; oldestAgeMs: number | null } | null;
    firstPassRate: { passed: number; decided: number } | null;
    workerUtilisation: { active: number; capacity: number | null } | null;
    freeQuotaHeadroom: Array<{ accountId: string; remaining: number | null; unit: string | null }> | null;
    integrations: { today: number | null; trend: Array<{ day: string; count: number }> } | null;
  } {
    const dayKey = (ms: number): string => {
      const d = new Date(ms);
      const m = `${d.getMonth() + 1}`.padStart(2, '0');
      const day = `${d.getDate()}`.padStart(2, '0');
      return `${d.getFullYear()}-${m}-${day}`;
    };
    // One project's tasks, reviews and events; quota headroom and capacity stay workspace-wide.
    const inScope = (row: { projectId: string | null }): boolean => projectId === undefined || row.projectId === projectId;
    const tasks = allTasks.filter(inScope);
    const taskIds = new Set(tasks.map((t) => t.id));
    const allEvents = this.store.listEvents({ limit: 100000 }).filter(inScope);

    // Review queue: tasks currently in awaiting-review, aged from their
    // latest transition into that state.
    const queueTasks = tasks.filter((t) => t.status === 'awaiting-review');
    let oldestAgeMs: number | null = null;
    if (queueTasks.length > 0) {
      const latestToReview = new Map<string, number>();
      for (const e of allEvents) {
        if (e.kind !== 'transition' || e.taskId === null) continue;
        const p = (e.payload ?? {}) as { to?: unknown };
        if (p.to !== 'awaiting-review') continue;
        const prev = latestToReview.get(e.taskId);
        if (prev === undefined || e.createdAt > prev) latestToReview.set(e.taskId, e.createdAt);
      }
      for (const t of queueTasks) {
        const at = latestToReview.get(t.id);
        if (at === undefined) continue;
        const age = Math.max(0, now - at);
        if (oldestAgeMs === null || age > oldestAgeMs) oldestAgeMs = age;
      }
    }
    const reviewQueue = queueTasks.length > 0 ? { count: queueTasks.length, oldestAgeMs } : null;

    // First-pass: the first recorded verdict per task decides. A fail on
    // any attempt counts as not-first-pass (the first verdict decides).
    const firstVerdict = new Map<string, string>();
    for (const review of this.store.listReviews()) {
      if (review.verdict === null || (projectId !== undefined && !taskIds.has(review.taskId))) continue;
      const prev = firstVerdict.get(review.taskId);
      if (prev === undefined) firstVerdict.set(review.taskId, review.verdict);
    }
    let passed = 0;
    for (const verdict of firstVerdict.values()) {
      if (verdict === 'pass') passed += 1;
    }
    const firstPassRate = firstVerdict.size > 0 ? { passed, decided: firstVerdict.size } : null;

    // Worker utilisation: active = leased/running tasks (the dashboard
    // `agents` set); capacity = live probe or null — the tile stays
    // visible either way and no ratio is ever invented.
    const active = tasks.filter((t) => t.status === 'leased' || t.status === 'running').length;
    let capacity: number | null = null;
    try {
      const controller = this.controllerForDispatch() as unknown as {
        capacity?: () => { workers: number; reasons: string[] };
      };
      const cap = controller.capacity?.();
      if (cap && typeof cap.workers === 'number' && Number.isFinite(cap.workers)) capacity = cap.workers;
    } catch {
      capacity = null;
    }
    const workerUtilisation = { active, capacity };

    // Free-quota headroom: quota rows whose provider/model is free under
    // the catalogue+overlay price class. Reported figures only; an
    // account with no reader reports null members, never an estimate.
    const accounts = this.store.listAccounts();
    if (accounts.length === 0) {
      // No accounts at all: no headroom data exists.
    }
    const freeQuotaHeadroom: Array<{ accountId: string; remaining: number | null; unit: string | null }> = [];
    for (const row of quotaRows) {
      const entries = [...snapshot.entries()].filter(([key]) => key.startsWith(`${row.provider}/`));
      const isFree = entries.some(([key, entry]) => {
        const model = key.slice(row.provider.length + 1);
        const access = overlays.get(key) ?? overlays.get(row.provider) ?? undefined;
        void model;
        return priceClass(entry, access) === 'free';
      });
      if (!isFree) continue;
      freeQuotaHeadroom.push({
        accountId: row.id,
        remaining: row.remaining.state === 'reported' ? row.remaining.remaining : null,
        unit: row.remaining.state === 'reported' ? row.remaining.unit : null,
      });
    }
    freeQuotaHeadroom.sort((a, b) => (a.accountId < b.accountId ? -1 : a.accountId > b.accountId ? 1 : 0));

    // Integrations: today + trailing 14 days from integration-recorded
    // events (the merge audit stream; the table is not separately read).
    const integrationEvents = allEvents.filter((e) => e.kind === 'integration-recorded');
    let integrations: { today: number | null; trend: Array<{ day: string; count: number }> } | null = null;
    if (integrationEvents.length > 0 || this.store.listProjects().length > 0) {
      const trend: Array<{ day: string; count: number }> = [];
      for (let i = 13; i >= 0; i -= 1) {
        trend.push({ day: dayKey(now - i * 24 * 60 * 60 * 1000), count: 0 });
      }
      const byDay = new Map(trend.map((t) => [t.day, t]));
      let today = 0;
      const todayKey = dayKey(now);
      for (const e of integrationEvents) {
        const key = dayKey(e.createdAt);
        const row = byDay.get(key);
        if (row) row.count += 1;
        if (key === todayKey) today += 1;
      }
      integrations = { today, trend };
    }

    return {
      projectId: projectId ?? null,
      reviewQueue,
      firstPassRate,
      workerUtilisation,
      freeQuotaHeadroom: freeQuotaHeadroom.length > 0 ? freeQuotaHeadroom : null,
      integrations,
    };
  }

  async handleCommand(request: TaskCommandRequest): Promise<TaskCommandResult> {
    const body = (request.body ?? {}) as Record<string, unknown>;
    if (request.method === 'POST' && (request.path === '/v1/accounts' || /^\/v1\/accounts\/[^/]+\/commands$/.test(request.path))) {
      return this.handleAccountCommand(request, body);
    }
    if (request.method === 'POST' && request.path === '/v1/skills') {
      return this.handleSkillAdd(request, body);
    }
    if (request.method === 'POST' && /^\/v1\/skills\/registry\/[^/]+\/commands$/.test(request.path)) {
      return this.handleSkillRegistryCommand(request, body);
    }
    if (request.method === 'POST' && /^\/v1\/skills\/[^/]+\/commands$/.test(request.path)) {
      return this.handleSkillCommand(request, body);
    }
    if (request.method === 'POST' && request.path === '/v1/plugins') {
      return this.handlePluginAdd(request, body);
    }
    if (request.method === 'POST' && /^\/v1\/plugins\/[^/]+\/commands$/.test(request.path)) {
      return this.handlePluginCommand(request, body);
    }
    if (request.method === 'POST' && /^\/v1\/projects\/[^/]+\/leadership$/.test(request.path)) {
      return this.handleLeadershipCommand(request, body);
    }
    if (
      request.method === 'POST' &&
      (request.path === '/v1/remotes' ||
        /^\/v1\/remotes\/[^/]+\/commands$/.test(request.path) ||
        /^\/v1\/projects\/[^/]+\/(push|github)$/.test(request.path))
    ) {
      return this.handleRemoteCommand(request, body);
    }
    if (request.method === 'POST' && /^\/v1\/projects\/[^/]+\/onboarding$/.test(request.path)) {
      return this.handleOnboardingCommand(request, body);
    }
    if (request.method === 'POST' && /^\/v1\/learning\/tasks\/[^/]+\/explain$/.test(request.path)) {
      return this.handleLearningExplain(request);
    }
    if (request.method === 'POST' && request.path === '/v1/projects') {
      return this.handleProjectAdd(request, body);
    }
    const autoMatch = /^\/v1\/projects\/([^/]+)\/auto-integrate(?:\/(enable|disable))?$/.exec(request.path);
    if (autoMatch) return this.handleAutoIntegrate(request, decodeURIComponent(autoMatch[1] as string), autoMatch[2]);
    const qualityMatch = /^\/v1\/projects\/([^/]+)\/quality$/.exec(request.path);
    if (qualityMatch) return this.handleQuality(request, decodeURIComponent(qualityMatch[1] as string), body);
    const checksMatch = /^\/v1\/projects\/([^/]+)\/checks(\/detect)?$/.exec(request.path);
    if (checksMatch) return this.handleChecks(request, decodeURIComponent(checksMatch[1] as string), !!checksMatch[2], body);
    if (request.method === 'POST' && request.path === '/v1/setup/quality/graphify/install') {
      return this.handleGraphifyInstall(request);
    }
    if (request.method === 'POST' && request.path === '/v1/setup/quality/openspec/install') {
      return this.handleOpenSpecInstall(request);
    }
    if (request.method === 'DELETE' && /^\/v1\/projects\/[^/]+$/.test(request.path)) {
      return this.handleProjectRemove(request);
    }
    if (request.method === 'POST' && request.path === '/v1/ui/bootstrap') {
      return this.handleUiBootstrap(request);
    }
    if (request.method === 'PUT' && request.path === '/v1/roles') {
      return this.handleRolesPut(request, body);
    }
    if (request.method === 'GET' && request.path === '/v1/config') {
      // web-only-journey: current values of the web-writable keys only.
      return { status: 200, body: { values: Object.fromEntries(KEY_SPECS.filter((k) => API_WRITABLE_CONFIG_KEYS.has(k.key)).map((k) => [k.key, this.config.get(k.key)])) } };
    }
    if (request.method === 'PUT' && /^\/v1\/config\/[^/]+$/.test(request.path)) {
      return this.handleConfigPut(request, body);
    }
    if (request.method === 'POST' && request.path === '/v1/overlay/entries') {
      return this.handleOverlayAdd(request, body);
    }
    if (request.method === 'POST' && request.path === '/v1/recipes/import') {
      return this.handleRecipeImport(body);
    }
    const recipePlanMatch = /^\/v1\/recipes\/([^/]+)\/plan$/.exec(request.path);
    if (request.method === 'POST' && recipePlanMatch) {
      return this.handleRecipePlan(decodeURIComponent(recipePlanMatch[1] as string));
    }
    const recipeApplyMatch = /^\/v1\/recipes\/([^/]+)\/apply$/.exec(request.path);
    if (request.method === 'POST' && recipeApplyMatch) {
      return this.handleRecipeApply(request, decodeURIComponent(recipeApplyMatch[1] as string), body);
    }
    try {
      if (request.method === 'POST' && request.path === '/v1/catalogue/refresh') {
        // Opt-in catalogue refresh (M2-08a, ADR-017 single writer): the
        // running controller enforces the validated `catalogueRefresh` key
        // (decision 5; the handler never reads raw config JSON). Admission
        // (`local` scope) already ran in api.ts. When opted in, the network
        // fetch runs with `redirect: 'error'`; the file overlay reload
        // follows (decision 6). A refused refresh makes no network request
        // and leaves the snapshot unchanged.
        if (this.configRootPath === undefined) {
          return envelope(501, 'not-implemented', 'catalogue refresh is not wired on this controller');
        }
        const enabled = this.config.get('catalogueRefresh') === true;
        if (!enabled) {
          return envelope(403, 'refresh-not-enabled', 'catalogue refresh is not enabled (set "catalogueRefresh": true in user config to opt in)');
        }
        const fetchSnapshot = this.fetchSnapshot ?? fetchSnapshotFromNetwork;
        const refreshed = await refreshCatalogue(this.store, {
          enabled: true,
          fetchSnapshot,
          destination: DEFAULT_REFRESH_DESTINATION,
        });
        reloadCatalogueFromFiles(this.store, this.configRootPath);
        await this.rebuildCandidates();
        const status = catalogueStatus(this.store);
        return {
          status: 200,
          body: {
            refreshed: refreshed.refreshed,
            ...(refreshed.refreshed ? {} : { reason: refreshed.reason }),
            status: status.status,
            snapshotAt: status.snapshotAt,
            models: status.models,
            providers: status.providers,
          },
        };
      }

      if (request.method === 'POST' && request.path === '/v1/resources/refresh') {
        // Opt-in resource refresh (R-P04b, ADR-031/035; FR-06): the running
        // controller enforces the validated `resourceCatalogueRefresh` key
        // (handler never reads raw config JSON). Fetch runs only when
        // opted in; proposed changes warn and are never adopted silently,
        // and a failure preserves the previous catalogue.
        if (this.configRootPath === undefined) {
          return envelope(501, 'not-implemented', 'resource refresh is not wired on this controller');
        }
        const enabled = this.config.get('resourceCatalogueRefresh') === true;
        if (!enabled) {
          return envelope(403, 'refresh-not-enabled', 'resource catalogue refresh is not enabled (set "resourceCatalogueRefresh": true in user config to opt in)');
        }
        const fetchRecords = async (): Promise<readonly ResourceRecord[]> => {
          const stamp = Date.now();
          void stamp;
          return [];
        };
        const result = await refreshResourceCatalogue(this.store, { enabled: true, fetchRecords });
        const status = resourceCatalogueStatus(this.store);
        return {
          status: 200,
          body: {
            refreshed: result.refreshed,
            ...(result.refreshed ? { warnings: result.warnings, proposed: result.proposed.length } : { reason: result.reason }),
            status: status.status,
            records: status.records,
          },
        };
      }

      if (request.method === 'POST' && request.path === '/v1/tasks') {
        const projectId = typeof body.projectId === 'string' ? body.projectId : '';
        const id = typeof body.id === 'string' ? body.id : '';
        if (projectId === '' || id === '') {
          return envelope(400, 'bad-request', 'projectId and id are required');
        }
        this.ensureProject(projectId);
        const task = this.controller.createTask({
          id,
          projectId,
          title: typeof body.title === 'string' ? body.title : undefined,
          objective: typeof body.objective === 'string' ? body.objective : undefined,
          acceptanceCriteria: typeof body.acceptanceCriteria === 'string' ? body.acceptanceCriteria : undefined,
          scopeIn: typeof body.scopeIn === 'string' ? body.scopeIn : undefined,
          scopeOut: typeof body.scopeOut === 'string' ? body.scopeOut : undefined,
          sourceRequirement: typeof body.sourceRequirement === 'string' ? body.sourceRequirement : undefined,
          expectedTests: typeof body.expectedTests === 'string' ? body.expectedTests : undefined,
          dependencies: Array.isArray(body.dependencies) ? (body.dependencies as string[]) : undefined,
          branch: typeof body.branch === 'string' ? body.branch : undefined,
          baseRef: typeof body.baseRef === 'string' ? body.baseRef : undefined,
          // OpenSpec link (R-U03b): required by the API boundary on
          // manual create; passed through to the controller, which
          // validates and writes the line via specsync.
          changeName: typeof body.changeName === 'string' ? body.changeName : undefined,
          specItemId: typeof body.specItemId === 'string' ? body.specItemId : undefined,
          agentId: typeof body.agentId === 'string' ? body.agentId : undefined,
          model: typeof body.model === 'string' ? body.model : undefined,
        });
        // R-K20 F6: "Save as draft" applies the held marker in the same
        // request, so no tick can promote the task between create and
        // hold (the Web-UI edit race). Controller createTask is untouched.
        if (body.draftHeld === true) {
          this.controller.holdDraft(task.id, this.actor);
        }
        return { status: 201, body: { task: serializeTask(task) } };
      }

      const commandsMatch = /^\/v1\/tasks\/([^/]+)\/commands$/.exec(request.path);
      if (commandsMatch) {
        const taskId = decodeURIComponent(commandsMatch[1] as string);
        // The person's surface, as the operator note already records it: 'ui' from the web, else the CLI actor.
        const actor = request.principal?.kind === 'ui' ? 'ui' : this.actor;
        const command = typeof body.command === 'string' ? body.command : '';
        const task = this.controller.getTask(taskId);
        if (!task) return envelope(404, 'not-found', `task ${taskId} not found`);
        this.ensureProject(task.projectId);
        switch (command) {
          case 'review': {
            const verdict = body.verdict === 'fail' ? 'fail' : 'pass';
            if (body.headSha !== undefined && !isFullSha(body.headSha)) return envelope(400, 'bad-request', 'headSha must be a full commit SHA');
            const pin = verdict === 'pass' && this.store.getAutoIntegrate(task.projectId) ? body.headSha as string | undefined : undefined;
            // WFN-14: a pass needs something to pass — refuse an empty diff.
            if (verdict === 'pass' && pin === undefined && task.status === 'awaiting-review' && !(await this.taskHasDiff(task))) {
              this.store.appendEvent({ projectId: task.projectId, taskId, kind: 'transition-refused', actor: actor, payload: { from: task.status, to: 'reviewed', reason: 'empty-diff' } });
              return envelope(409, 'empty-diff', `task ${taskId} has no changes on its branch; nothing to pass (request changes or fail the review instead)`);
            }
            const reviewer = typeof body.reviewer === 'string' ? body.reviewer : actor;
            const notes = typeof body.notes === 'string' ? body.notes : undefined;
            if (pin !== undefined && task.status === 'awaiting-review') {
              const where = this.taskGit(taskId);
              const tip = where && fetchTaskTip(where);
              if (tip !== pin) return envelope(409, 'stale-review', `the work on ${taskId} changed since you looked; review it again`);
              if (where && /^[0-9a-f]{7,64}$/i.test(task.baseRef ?? '') && !commitsAheadOfBase(where.checkoutPath, task.baseRef ?? null)) {
                return envelope(409, 'empty-diff', `task ${taskId} has no changes on its branch; nothing to pass`);
              }
            }
            const moved = this.controller.recordReview(taskId, verdict, reviewer, notes, pin);
            if (body.verdict === 'pass' && body.skipAutoIntegrate !== true && this.store.getAutoIntegrate(task.projectId)) {
              if (pin === undefined) {
                return { status: 200, body: { task: serializeTask(moved), autoIntegration: { status: 'refused', message: 'automatic integration needs a pinned review; integrate by hand' } } };
              }
              try {
                const done = this.controller.integrate(taskId, 'auto-integrate', { trigger: 'auto', reviewer });
                return { status: 200, body: { task: serializeTask(done.task), autoIntegration: { status: 'integrated', mergeSha: done.mergeSha ?? '' } } };
              } catch (err) {
                const message = err instanceof Error ? err.message : String(err);
                if (!/^integration (conflict|unavailable)/.test(message) || message.includes('no integration path')) {
                  try { this.store.appendEvent({ projectId: task.projectId, taskId, kind: 'auto-integrate-failed', actor: 'auto-integrate', payload: { detail: message } }); } catch { /* the pass stands */ }
                }
                return { status: 200, body: { task: serializeTask(this.controller.getTask(taskId) ?? moved, this.store), autoIntegration: { status: 'refused', message } } };
              }
            }
            return { status: 200, body: { task: serializeTask(moved) } };
          }
          case 'resume': {
            if (this.controller.blockedReason(taskId) === 'checks-failed') {
              try {
                requireOperator(request.principal);
              } catch (err) {
                return envelope(403, 'insufficient-scope', err instanceof Error ? err.message : String(err));
              }
              if (body.note !== undefined && (typeof body.note !== 'string' || body.note.trim().length > 1000)) {
                return envelope(400, 'invalid-note', 'note must be text of at most 1000 characters');
              }
              // The blocked attempt's worker must be gone before the task is queued again.
              await this.stopLiveAttempt(taskId, 'operator-stop');
              const resumed = this.controller.resumeAfterChecks(taskId, actor, body.note as string | undefined);
              return { status: 200, body: { task: serializeTask(resumed, this.store) } };
            }
            // checkpointed/blocked -> ready is the declared recovery edge;
            // the scheduler re-leases on the next tick.
            const moved = this.controller.transition(taskId, 'ready', { actor: actor, reason: 'cli-resume' });
            return { status: 200, body: { task: serializeTask(moved) } };
          }
          case 'egm-review': {
            // M10-02 (ADR-042): human-gated manual review. The human
            // check runs before any folder or process; the run itself
            // is fire-and-forget tracked (reviews take minutes — the
            // loopback client's 10 s ceiling cannot wait), and the
            // finished event + task detail carry the outcome. When the
            // reviewer is not Claude Code the runner answers
            // unavailable synchronously with the reason.
            try {
              requireOperator(request.principal);
            } catch (err) {
              if (err instanceof AccountsError) return envelope(403, 'insufficient-scope', err.message);
              throw err;
            }
            const resolution = this.reviewerResolution();
            if (resolution.kind !== 'claude-code') {
              const result: EgmReviewResult = {
                outcome: 'unavailable',
                reviewerAgent: resolution.agent,
                blockers: null,
                majors: null,
                nits: null,
                reviewDir: null,
                reports: [],
                reason: resolution.reason ?? 'the reviewer agent is not Claude Code; EGM runs only under Claude Code',
              };
              this.store.appendEvent({
                projectId: task.projectId,
                taskId: task.id,
                kind: 'egm-review-started',
                actor: actor,
                payload: { reviewerAgent: resolution.agent, trigger: 'manual' },
              });
              this.store.appendEvent({
                projectId: task.projectId,
                taskId: task.id,
                kind: 'egm-review-finished',
                actor: actor,
                payload: {
                  outcome: result.outcome,
                  reviewerAgent: result.reviewerAgent,
                  blockers: result.blockers,
                  majors: result.majors,
                  nits: result.nits,
                  reviewDir: result.reviewDir,
                  reports: result.reports,
                  trigger: 'manual',
                  reason: result.reason,
                },
              });
              return {
                status: 200,
                body: {
                  task: serializeTask(task),
                  egmReview: {
                    outcome: result.outcome,
                    reviewerAgent: result.reviewerAgent,
                    blockers: result.blockers,
                    majors: result.majors,
                    nits: result.nits,
                    reviewDir: result.reviewDir,
                    reports: result.reports,
                    reason: result.reason,
                  },
                },
              };
            }
            const promise = this.startEgmReview({ id: task.id, projectId: task.projectId }, 'manual', resolution);
            void promise.catch(() => undefined);
            return {
              status: 200,
              body: {
                task: serializeTask(task),
                egmReview: {
                  outcome: 'started',
                  reviewerAgent: resolution.agent,
                  blockers: null,
                  majors: null,
                  nits: null,
                  reviewDir: null,
                  reports: [],
                },
              },
            };
          }
          case 'checkout': {
            const checkoutPath = join(this.dataRootPath, 'checkouts', task.projectId, task.id);
            return {
              status: 200,
              body: { taskId: task.id, projectId: task.projectId, branch: task.branch ?? null, checkoutPath },
            };
          }
          case 'integrate': {
            // R-N20: carry the merge SHA so the Web UI banner/notice can
            // show it in the same response ('' when no merge ran).
            const { task: moved, mergeSha } = this.controller.integrate(taskId, actor);
            return { status: 200, body: { task: serializeTask(moved), mergeSha: mergeSha ?? '' } };
          }
          case 'redo-on-latest':
          case 'conflict-reject': {
            // integration-conflict-redo: keep the conflicted work on a backup
            // branch, restart the task from the current ai/integration tip.
            try {
              requireOperator(request.principal);
            } catch (err) {
              return envelope(403, 'insufficient-scope', err instanceof Error ? err.message : String(err));
            }
            const conflict = integrationConflicts(this.store.listEvents({ taskId })).get(taskId);
            // redo-with-note: a reviewer note redoes a task that never conflicted.
            const note = command === 'redo-on-latest' && typeof body.note === 'string' ? body.note.trim() : '';
            if (note.length > 2000) return envelope(400, 'invalid-note', 'note must be at most 2000 characters');
            if ((!conflict && !note) || (task.status !== 'reviewed' && task.status !== 'awaiting-review')) {
              return envelope(409, 'no-integration-conflict', `task ${taskId} is ${task.status} with no refused integration to redo`);
            }
            if (command === 'conflict-reject') {
              // The branch stays as it is; only the task is closed.
              const moved = this.controller.transition(taskId, 'rejected', { actor: actor, reason: 'conflict-reject' });
              return { status: 200, body: { task: serializeTask(moved, this.store) } };
            }
            const project = this.store.getProject(task.projectId);
            if (!project || !task.branch) {
              return envelope(409, 'redo-unavailable', `task ${taskId} has no repository or branch to redo`);
            }
            const checkoutPath = join(this.dataRootPath, 'checkouts', task.projectId, task.id);
            const redone = redoTaskBranchOnLatest({ repositoryPath: project.repositoryPath, taskBranch: task.branch, checkoutPath });
            if (redone.status !== 'redone') return envelope(409, 'redo-unavailable', redone.message);
            rmSync(checkoutPath, { recursive: true, force: true });
            this.store.recordTaskBaseRef(taskId, redone.baseSha, { replace: true });
            const moved = this.controller.transition(taskId, 'ready', { actor: actor, reason: 'redo-on-latest' });
            const why = [
              ...(conflict ? [`Redo on latest: the last integration conflicted with ai/integration at ${conflict.paths.join(', ')}.`] : []),
              ...(note ? [`Redo on latest (reviewer): ${note}${/[.!?]$/.test(note) ? '' : '.'}`] : []),
            ].join(' ');
            this.store.appendEvent({
              projectId: task.projectId,
              taskId,
              kind: 'operator-note',
              actor: actor,
              payload: {
                noteId: randomBytes(8).toString('hex'),
                text: `${why} The earlier work is kept on branch ${redone.backupBranch}. This branch now starts from the current ai/integration; rebuild the change on top of it.`,
              },
            });
            return { status: 200, body: { task: serializeTask(moved, this.store), backupBranch: redone.backupBranch } };
          }
          // --- R-N01 owner lifecycle commands (f7d3b67e; design.md §5) ---
          // Route scope is `local` (admission 403s read-only/remote-viewer
          // principals before this handler runs).
          case 'cancel': {
            if (task.status === 'leased' || task.status === 'running') {
              await this.stopLiveAttempt(taskId, 'operator-stop');
            }
            const reason = typeof body.reason === 'string' ? body.reason : undefined;
            const moved = this.controller.cancelTask(taskId, actor, reason);
            return { status: 200, body: { task: serializeTask(moved, this.store) } };
          }
          case 'hold': {
            const reason = typeof body.reason === 'string' ? body.reason : undefined;
            const moved = this.controller.holdTask(taskId, actor, reason);
            return { status: 200, body: { task: serializeTask(moved, this.store) } };
          }
          case 'release-hold': {
            const moved = this.controller.releaseHold(taskId, actor);
            return { status: 200, body: { task: serializeTask(moved, this.store) } };
          }
          case 'hold-draft': {
            // R-K20 F6: draft stays draft under the draft-held marker;
            // the scheduler withholds promotion until mark-ready.
            const moved = this.controller.holdDraft(taskId, actor);
            return { status: 200, body: { task: serializeTask(moved, this.store) } };
          }
          case 'mark-ready': {
            const moved = this.controller.markReady(taskId, actor);
            return { status: 200, body: { task: serializeTask(moved, this.store) } };
          }
          case 'pause': {
            await this.stopLiveAttempt(taskId, 'owner-pause');
            const moved = this.controller.pauseTask(taskId, actor);
            return { status: 200, body: { task: serializeTask(moved, this.store) } };
          }
          case 'retry': {
            const { task: followUp } = this.controller.retryTask(taskId, actor);
            return { status: 200, body: { task: serializeTask(followUp, this.store), retryOf: taskId } };
          }
          case 'request-changes': {
            const note = typeof body.note === 'string' ? body.note : '';
            const { task: rejected, followUp } = this.controller.requestChanges(taskId, actor, note);
            return {
              status: 200,
              body: { task: serializeTask(rejected, this.store), followUp: serializeTask(followUp, this.store) },
            };
          }
          case 'edit': {
            const patch = {
              ...(typeof body.title === 'string' ? { title: body.title } : {}),
              ...(typeof body.objective === 'string' ? { objective: body.objective } : {}),
              ...(typeof body.acceptance === 'string' ? { acceptance: body.acceptance } : {}),
              ...(Array.isArray(body.dependsOn)
                ? { dependsOn: (body.dependsOn as unknown[]).filter((v): v is string => typeof v === 'string') }
                : body.dependsOn !== undefined
                  ? { dependsOn: body.dependsOn as never }
                  : {}),
              ...(typeof body.role === 'string' ? { role: body.role } : body.role !== undefined ? { role: body.role as never } : {}),
              ...(typeof body.agentId === 'string' ? { agentId: body.agentId } : {}),
              ...(typeof body.model === 'string' ? { model: body.model } : {}),
              // `priority` is accepted and ignored (no such column; design §2).
            };
            const moved = this.controller.editTask(taskId, actor, patch);
            return { status: 200, body: { task: serializeTask(moved, this.store) } };
          }
          case 'delete': {
            this.controller.deleteTask(taskId, actor);
            return { status: 200, body: { taskId, deleted: true } };
          }
          default:
            return envelope(400, 'bad-request', `unknown task command "${command}"`);
        }
      }

      const previewMatch = /^\/v1\/projects\/([^/]+)\/merge-preview$/.exec(request.path);
      if (previewMatch) {
        const project = this.store.getProject(decodeURIComponent(previewMatch[1] as string));
        if (!project) return envelope(404, 'not-found', 'unknown project');
        this.controller.recoverUndos(project.id);
        const sha = integrationTip(project.repositoryPath);
        const tasks = sha === null ? [] : this.store.listTasks(project.id).filter((t) => t.status === 'integrated').flatMap((t) => {
          const rec = this.store.listEvents({ taskId: t.id }).filter((e) => e.kind === 'integration-recorded').at(-1)?.payload as { mergeSha?: string; trigger?: string; reviewer?: string } | undefined;
          if (!rec?.mergeSha || !commitIsInBranch(project.repositoryPath, rec.mergeSha, 'ai/integration')) return [];
          return [{ id: t.id, title: t.title ?? null, mergeSha: rec.mergeSha, auto: rec.trigger === 'auto', reviewer: rec.reviewer ?? null }];
        });
        return { status: 200, body: { sha, target: project.targetBranch, tasks } };
      }

      const undoMatch = /^\/v1\/tasks\/([^/]+)\/undo-integration$/.exec(request.path);
      if (undoMatch) {
        try {
          requireOperator(request.principal);
        } catch (err) {
          return envelope(403, 'insufficient-scope', err instanceof Error ? err.message : String(err));
        }
        const task = this.controller.getTask(decodeURIComponent(undoMatch[1] as string));
        if (!task) return envelope(404, 'not-found', 'unknown task');
        if (typeof body.reason !== 'string') return envelope(400, 'bad-request', 'undo needs a reason of 1 to 1000 characters');
        this.ensureProject(task.projectId);
        const done = this.controller.undoIntegration(task.id, this.autoActor(request), body.reason);
        return { status: 200, body: { task: serializeTask(done.task, this.store), revertSha: done.revertSha } };
      }

      const mergeMatch = /^\/v1\/projects\/([^/]+)\/merge-integration$/.exec(request.path);
      if (mergeMatch) {
        // one-click-merge (ADR-028 amendment 2026-12-23): a local human asks
        // DevWeft to merge ai/integration into the target branch, then the
        // integrated tasks whose merge is now in it are approved.
        const projectId = decodeURIComponent(mergeMatch[1] as string);
        try {
          requireOperator(request.principal);
        } catch (err) {
          return envelope(403, 'human-approval-required', err instanceof Error ? err.message : String(err));
        }
        const project = this.store.getProject(projectId);
        if (!project) return envelope(404, 'not-found', `unknown project: ${projectId}`);
        if (body.expectedSha !== undefined && !isFullSha(body.expectedSha)) return envelope(400, 'bad-request', 'expectedSha must be a full commit SHA');
        this.controller.recoverUndos(projectId);
        let merged: MergeIntegrationResult;
        try {
          merged = mergeIntegrationIntoTarget(project.repositoryPath, project.targetBranch, body.expectedSha as string | undefined);
        } catch (err) {
          if (err instanceof MergeIntegrationError) {
            const status = err.code === 'bad-request' ? 400 : err.code === 'git-failed' ? 500 : 409;
            const paths = err.paths.length > 0 ? ` (${err.paths.slice(0, 5).join(', ')})` : '';
            return envelope(status, err.code, `${err.message}${paths}`);
          }
          throw err;
        }
        this.store.appendEvent({ projectId, kind: 'integration-merged', actor: this.actor, payload: { ...merged } });
        this.refreshGraph(projectId);
        const approved: string[] = [];
        const skipped: Array<{ taskId: string; reason: string }> = [];
        for (const task of this.store.listTasks(projectId)) {
          if (task.status !== 'integrated') continue;
          let sha: string | null = null;
          for (const e of this.store.listEvents({ projectId, taskId: task.id })) {
            const p = (e.payload ?? {}) as { mergeSha?: unknown };
            if (e.kind === 'integration-recorded' && typeof p.mergeSha === 'string') sha = p.mergeSha;
          }
          if (sha !== null && commitIsInBranch(project.repositoryPath, sha, project.targetBranch)) {
            try {
              this.controller.approveMerge(task.id, this.actor, true);
              approved.push(task.id);
            } catch (err) {
              // The merge into the target already happened: one task that cannot
              // advance (e.g. its linked change is archived) must not turn the
              // whole request into an error or hide the merge. Report it as skipped.
              if (err instanceof Error && err.name === 'IllegalTransitionError') {
                skipped.push({ taskId: task.id, reason: err.message });
                continue;
              }
              throw err;
            }
          }
        }
        return { status: 200, body: { ...merged, approved, ...(skipped.length > 0 ? { skipped } : {}) } };
      }

      const approveMatch = /^\/v1\/tasks\/([^/]+)\/approve-merge$/.exec(request.path);
      if (approveMatch) {
        const taskId = decodeURIComponent(approveMatch[1] as string);
        const task = this.controller.getTask(taskId);
        if (!task) return envelope(404, 'not-found', `task ${taskId} not found`);
        // ORC-16 (ADR-028; amended 2026-12-23 for one-click merge, see merge-integration route): approve-merge never writes the target
        // branch. The owner merges ai/integration with git; approve-merge then
        // records the approval only when a local human asks AND the task's
        // integration merge commit is already in the target branch. Every
        // refusal leaves the task unchanged and records `transition-refused`.
        const refuse = (status: number, code: string, message: string): TaskCommandResult => {
          this.store.appendEvent({
            projectId: task.projectId,
            taskId: task.id,
            kind: 'transition-refused',
            actor: this.actor,
            payload: { from: task.status, to: 'approved-merge', reason: code },
          });
          return envelope(status, code, message);
        };
        try {
          requireOperator(request.principal);
        } catch (err) {
          return refuse(403, 'human-approval-required', err instanceof Error ? err.message : String(err));
        }
        if (task.status !== 'integrated') {
          return refuse(409, 'not-integrated', `task ${taskId} is ${task.status}; integrate it into ai/integration first (devweft task integrate ${taskId})`);
        }
        const project = this.store.getProject(task.projectId);
        let mergeSha: string | null = null;
        for (const e of this.store.listEvents({ projectId: task.projectId, taskId: task.id })) {
          const p = (e.payload ?? {}) as { mergeSha?: unknown };
          if (e.kind === 'integration-recorded' && typeof p.mergeSha === 'string') mergeSha = p.mergeSha;
        }
        const target = project?.targetBranch ?? 'main';
        if (!project || mergeSha === null || !commitIsInBranch(project.repositoryPath, mergeSha, target)) {
          return refuse(409, 'merge-not-in-target',
            `Merge ai/integration into ${target} with git first (ADR-028: DevWeft never writes ${target}), e.g. git checkout ${target} && git merge --ff-only ai/integration; then approve again.`);
        }
        const moved = this.controller.approveMerge(taskId, this.actor, true);
        return { status: 200, body: { task: serializeTask(moved, this.store) } };
      }

      return envelope(404, 'not-found', 'unknown command path');
    } catch (err) {
      if (err instanceof AccountsError) return envelope(400, 'bad-request', err.message);
      if (err instanceof RemoteError) return envelope(400, err.code, err.message);
      const message = err instanceof Error ? err.message : String(err);
      const name = err instanceof Error ? err.name : '';
      if (name === 'IntegrationRefusedError') return envelope(409, (err as { code: string }).code, message);
      if (name === 'IllegalTransitionError') return envelope(409, 'illegal-transition', message);
      if (name === 'ValidationError') return envelope(400, 'bad-request', message);
      if (name === 'StaleTokenError') return envelope(409, 'stale-token', message);
      return envelope(500, 'internal', message);
    }
  }

  /**
   * Account writes (M2-03, ADR-017/021): the controller is the single
   * store writer. Every mutation passes the human-principal gate with the
   * admitted Principal before any write; a refusal changes nothing.
   * Body fields beyond the named ones (e.g. credential-shaped keys) are
   * never read, stored or echoed.
   */
  private handleAccountCommand(request: TaskCommandRequest, body: Record<string, unknown>): TaskCommandResult {
    try {
      requireHumanPrincipal(request.principal);
      if (request.path === '/v1/accounts') {
        const id = typeof body.id === 'string' ? body.id : '';
        const provider = typeof body.provider === 'string' ? body.provider : '';
        if (id.trim() === '' || provider.trim() === '') {
          return envelope(400, 'bad-request', 'account id and provider are required');
        }
        const status = addAccount(this.store, { id, provider });
        // M2-08a: account evidence changed; refresh candidates.
        void this.rebuildCandidates();
        return { status: 201, body: { account: serializeAccount(status) } };
      }
      const match = /^\/v1\/accounts\/([^/]+)\/commands$/.exec(request.path);
      const accountId = match ? decodeURIComponent(match[1] as string) : '';
      const command = typeof body.command === 'string' ? body.command : '';
      switch (command) {
        case 'sign-in': {
          const at = typeof body.at === 'number' && Number.isFinite(body.at) ? body.at : Date.now();
          const status = recordSignIn(this.store, accountId, at);
          void this.rebuildCandidates();
          return { status: 200, body: { account: serializeAccount(status) } };
        }
        case 'sign-out': {
          const status = recordSignOut(this.store, accountId);
          void this.rebuildCandidates();
          return { status: 200, body: { account: serializeAccount(status) } };
        }
        case 'pause': {
          const pausedUntil = body.pausedUntil;
          const resetSource = typeof body.resetSource === 'string' ? body.resetSource : '';
          if (typeof pausedUntil !== 'number' || !Number.isFinite(pausedUntil)) {
            return envelope(400, 'bad-request', 'pausedUntil must be an epoch-ms number');
          }
          const status = recordLimitPause(this.store, accountId, pausedUntil, resetSource);
          void this.rebuildCandidates();
          return { status: 200, body: { account: serializeAccount(status) } };
        }
        case 'clear-pause': {
          clearLimitPause(this.store, accountId);
          void this.rebuildCandidates();
          return { status: 200, body: { account: serializeAccount(accountStatus(this.store, accountId)) } };
        }
        default:
          return envelope(400, 'bad-request', `unknown account command "${command}"`);
      }
    } catch (err) {
      if (err instanceof AccountsError) {
        const refusal = /may not change account or policy state|a human principal is required/.test(err.message);
        return refusal
          ? envelope(403, 'insufficient-scope', err.message)
          : envelope(400, 'bad-request', err.message);
      }
      return envelope(500, 'internal', err instanceof Error ? err.message : String(err));
    }
  }

  /**
   * Skill intake decisions (ADR-024, DW-012/DW-022; M3-04): approve / override
   * / reject for one intake. Admission (`local` scope) already ran in api.ts;
   * the human-principal check runs here with the admitted Principal before
   * any write, and again inside the decisions module (defence in depth).
   * Refusals write nothing: no approval row, status unchanged.
   */
  /**
   * Owner skill intake surface (M3-08, ADR-024/017; DW-012/022): the local
   * human adds a skill from a local folder; it lands in quarantine, is
   * inspected by the built-in inspector, runs only the configured scanners
   * (built-in findings alone by default — no scanner is constructed here,
   * and the sealed scanner is never built on this path), and receives the
   * risk decision. Nothing is promoted or activated. Admission (`local`
   * scope) already ran in api.ts; the human-principal check runs first,
   * before any write, so a remote, agent, or architect principal is refused
   * (403, no intake row, nothing landed). `SkillsError` maps to 400.
   */
  private async handleSkillAdd(request: TaskCommandRequest, body: Record<string, unknown>): Promise<TaskCommandResult> {
    try {
      requireHumanPrincipal(request.principal);
      const sourceDir = typeof body.sourceDir === 'string' ? body.sourceDir : '';
      if (sourceDir === '' || !isAbsolute(sourceDir)) {
        return envelope(400, 'bad-request', 'sourceDir must be a non-empty absolute path to a local skill folder');
      }
      const landed = landSkill(this.store, {
        dataRoot: this.dataRootPath,
        sourceDir,
        // Generated intake id: no caller-supplied id frees an owner to
        // squat/replay another intake's quarantine path.
        actor: request.principal.id,
        origin: 'controller-add',
      });
      inspectIntake(this.store, { dataRoot: this.dataRootPath, intakeId: landed.intakeId });
      // runScanners records any configured scanners' runs (built-in
      // findings alone by default) and classify through decideIntake; the
      // explicit decision below is idempotent (status transitions only fire
      // once) and makes the returned risk/status the decision state.
      await runScanners(this.store, {
        dataRoot: this.dataRootPath,
        intakeId: landed.intakeId,
        scanners: this.skillScanners,
        actor: request.principal.id,
      });
      const decision = decideIntake(this.store, landed.intakeId, request.principal.id);
      const verdict = verdictFor(this.store, landed.intakeId);
      return {
        status: 201,
        body: { intakeId: landed.intakeId, risk: decision.risk, status: decision.status, label: verdict.label },
      };
    } catch (err) {
      if (err instanceof AccountsError) {
        return envelope(403, 'insufficient-scope', err.message);
      }
      if (err instanceof SkillsError) {
        return envelope(400, 'bad-request', err.message);
      }
      return envelope(500, 'internal', err instanceof Error ? err.message : String(err));
    }
  }

  private handleSkillCommand(request: TaskCommandRequest, body: Record<string, unknown>): TaskCommandResult {
    try {
      requireHumanPrincipal(request.principal);
      const match = /^\/v1\/skills\/([^/]+)\/commands$/.exec(request.path);
      const intakeId = match ? decodeURIComponent(match[1] as string) : '';
      const command = typeof body.command === 'string' ? body.command : '';
      switch (command) {
        case 'approve': {
          const result = approveSkill(this.store, { intakeId, principal: request.principal });
          return { status: 200, body: { skill: result } };
        }
        case 'override': {
          const reason = typeof body.reason === 'string' ? body.reason : '';
          const result = overrideSkill(this.store, { intakeId, principal: request.principal, reason });
          return { status: 200, body: { skill: result } };
        }
        case 'reject': {
          const result = rejectSkill(this.store, { intakeId, principal: request.principal });
          return { status: 200, body: { skill: result } };
        }
        default:
          return envelope(400, 'bad-request', `unknown skill command "${command}"`);
      }
    } catch (err) {
      if (err instanceof AccountsError) {
        return envelope(403, 'insufficient-scope', err.message);
      }
      if (err instanceof SkillsError) {
        return envelope(400, skillsErrorCode(err.message), err.message);
      }
      return envelope(500, 'internal', err instanceof Error ? err.message : String(err));
    }
  }

  /** The handler's plugin host (M7-02b): injected stub, else built lazily once over the sandbox backend. */
  /** The single plugin host, shared with the dispatcher's specialist activator. */
  pluginHostForDispatch(): PluginHost {
    return this.pluginHost();
  }

  private pluginHost(): PluginHost {
    if (this.pluginHostOption !== undefined) return this.pluginHostOption;
    if (this.pluginHostInstance === undefined) {
      this.pluginHostInstance = createPluginHost({ backend: createSandboxBackend() });
    }
    return this.pluginHostInstance;
  }

  /**
   * Plugin intake additions (M7-02b, ADR-034/024/017; DW-012/DW-022): the
   * local human adds a plugin from a local folder; it lands in quarantine,
   * is inspected without running its code, and receives its tree digest.
   * Nothing is approved or started. Admission (`local` scope) already ran
   * in api.ts; the human-principal check runs first, before any write, so
   * a remote, agent, or architect principal is refused (403, no intake
   * row, nothing landed). `PluginIntakeError` maps to 400 with its code.
   */
  private handlePluginAdd(request: TaskCommandRequest, body: Record<string, unknown>): TaskCommandResult {
    try {
      requireHumanPrincipal(request.principal);
      const sourceDir = typeof body.sourceDir === 'string' ? body.sourceDir : '';
      if (sourceDir === '' || !isAbsolute(sourceDir)) {
        return envelope(400, 'bad-request', 'sourceDir must be a non-empty absolute path to a local plugin folder');
      }
      const landed = landPlugin(this.store, {
        dataRoot: this.dataRootPath,
        sourceDir,
        // Generated intake id: no caller-supplied id frees an owner to
        // squat/replay another intake's quarantine path.
        actor: request.principal.id,
        origin: 'controller-add',
      });
      const description = describeForApproval(this.store, landed.intakeId);
      return {
        status: 201,
        body: {
          intakeId: landed.intakeId,
          name: description.name,
          port: description.port,
          risk: description.risk,
          status: description.status,
          fullNetwork: description.fullNetwork,
        },
      };
    } catch (err) {
      if (err instanceof AccountsError) {
        return envelope(403, 'insufficient-scope', err.message);
      }
      if (err instanceof PluginIntakeError) {
        return envelope(400, err.code, err.message);
      }
      if (err instanceof SkillsError) {
        return envelope(400, 'bad-request', err.message);
      }
      return envelope(500, 'internal', err instanceof Error ? err.message : String(err));
    }
  }

  /**
   * Plugin intake decisions (M7-02b, ADR-034/024/017; DW-012/DW-022):
   * approve (with the full-network acknowledgement when origins are
   * declared) / reject / revoke for one intake. Admission (`local` scope)
   * already ran in api.ts; the human-principal check runs here with the
   * admitted Principal before any write, and again inside the intake core
   * (defence in depth). Refusals write nothing: no approval row, status
   * unchanged. `reject` is the admission-time decline — it settles the
   * intake through the plugin leg of `decideIntake` with no approval row;
   * `overrideSkill`/`rejectSkill` are never called for plugins.
   */
  private async handlePluginCommand(request: TaskCommandRequest, body: Record<string, unknown>): Promise<TaskCommandResult> {
    try {
      requireHumanPrincipal(request.principal);
      const match = /^\/v1\/plugins\/([^/]+)\/commands$/.exec(request.path);
      const intakeId = match ? decodeURIComponent(match[1] as string) : '';
      const command = typeof body.command === 'string' ? body.command : '';
      switch (command) {
        case 'approve': {
          const result = approvePlugin(this.store, {
            intakeId,
            principal: request.principal,
            acknowledgeFullNetwork: body.acknowledgeFullNetwork === true,
          });
          return { status: 200, body: { plugin: result } };
        }
        case 'reject': {
          const decision = decideIntake(this.store, intakeId, request.principal.id, {
            eventKind: 'plugin.blocked',
            allowPluginIntake: true,
          });
          return { status: 200, body: { plugin: { intakeId, status: decision.risk === 'high' ? 'blocked' : 'inspected', approved: false } } };
        }
        case 'revoke': {
          const result = await revokePlugin(this.store, this.pluginHost(), {
            intakeId,
            principal: request.principal,
          });
          return { status: 200, body: { revocation: result } };
        }
        default:
          return envelope(400, 'bad-request', `unknown plugin command "${command}"`);
      }
    } catch (err) {
      if (err instanceof AccountsError) {
        return envelope(403, 'insufficient-scope', err.message);
      }
      if (err instanceof PluginIntakeError) {
        return envelope(400, err.code, err.message);
      }
      if (err instanceof SkillsError) {
        return envelope(400, skillsErrorCode(err.message), err.message);
      }
      return envelope(500, 'internal', err instanceof Error ? err.message : String(err));
    }
  }

  /**
   * Skill registry writes (M3-05, ADR-024/017; DW-012/DW-013/DW-022/DW-023):
   * promote / revoke / rollback / verify / activate / mark-path-verified.
   * Admission (`local` scope) already ran in api.ts; the human-principal
   * check runs here with the admitted Principal before any write — a
   * remote, agent, or architect principal is refused (403, nothing
   * written). The controller is the single writer: promotion copies into
   * `<data>/skills/…` and activation copies into the task checkout here.
   */
  private handleSkillRegistryCommand(request: TaskCommandRequest, body: Record<string, unknown>): TaskCommandResult {
    try {
      requireHumanPrincipal(request.principal);
      const match = /^\/v1\/skills\/registry\/([^/]+)\/commands$/.exec(request.path);
      const name = match ? decodeURIComponent(match[1] as string) : '';
      const command = typeof body.command === 'string' ? body.command : '';
      const registry = new SkillRegistry(this.store, this.dataRootPath);
      switch (command) {
        case 'promote': {
          const intakeId = typeof body.intakeId === 'string' ? body.intakeId : '';
          if (intakeId.trim() === '') {
            return envelope(400, 'bad-request', 'intakeId is required to promote a skill');
          }
          const entry = promoteSkill(this.store, { dataRoot: this.dataRootPath, intakeId, principal: request.principal });
          return { status: 200, body: { skill: serializeRegistryEntry(entry) } };
        }
        case 'approve-promote': {
          const intakeId = typeof body.intakeId === 'string' ? body.intakeId : '';
          if (intakeId.trim() === '') {
            return envelope(400, 'bad-request', 'intakeId is required to approve and promote a skill');
          }
          const entry = registry.approveAndPromote(intakeId, request.principal);
          return { status: 200, body: { skill: serializeRegistryEntry(entry) } };
        }
        case 'verify': {
          const digest = typeof body.digest === 'string' && body.digest !== '' ? body.digest : undefined;
          const result = verifySkill(this.store, {
            dataRoot: this.dataRootPath,
            name,
            ...(digest !== undefined ? { digest } : {}),
            actor: request.principal.id,
          });
          return { status: 200, body: { verification: result } };
        }
        case 'revoke': {
          const digest = typeof body.digest === 'string' && body.digest !== '' ? body.digest : undefined;
          const entry = revokeSkill(this.store, {
            dataRoot: this.dataRootPath,
            name,
            ...(digest !== undefined ? { digest } : {}),
            principal: request.principal,
          });
          return { status: 200, body: { skill: serializeRegistryEntry(entry) } };
        }
        case 'rollback': {
          const toDigest = typeof body.digest === 'string' ? body.digest : typeof body.toDigest === 'string' ? body.toDigest : '';
          if (toDigest.trim() === '') {
            return envelope(400, 'bad-request', 'digest is required to roll back a skill');
          }
          const entry = rollbackSkill(this.store, {
            dataRoot: this.dataRootPath,
            name,
            toDigest,
            principal: request.principal,
          });
          return { status: 200, body: { skill: serializeRegistryEntry(entry) } };
        }
        case 'activate': {
          const taskId = typeof body.taskId === 'string' ? body.taskId : '';
          const checkoutPath = typeof body.checkoutPath === 'string' ? body.checkoutPath : '';
          const skillIds = Array.isArray(body.skillIds)
            ? body.skillIds.filter((v): v is string => typeof v === 'string')
            : [];
          if (taskId.trim() === '' || checkoutPath.trim() === '' || skillIds.length === 0) {
            return envelope(400, 'bad-request', 'taskId, checkoutPath and a non-empty skillIds list are required to activate skills');
          }
          const agentId = typeof body.agentId === 'string' && body.agentId !== '' ? body.agentId : undefined;
          const platform = body.platform === 'win32' || body.platform === 'darwin' || body.platform === 'linux'
            ? (body.platform as SkillPathPlatform)
            : undefined;
          const result = registry.activate(taskId, skillIds, {
            checkoutPath,
            ...(agentId !== undefined ? { agentId } : {}),
            ...(platform !== undefined ? { platform } : {}),
          });
          return { status: 200, body: { activation: result } };
        }
        case 'mark-path-verified': {
          const platform = body.platform === 'win32' || body.platform === 'darwin' || body.platform === 'linux'
            ? (body.platform as SkillPathPlatform)
            : 'linux' as SkillPathPlatform;
          const agentId = typeof body.agentId === 'string' && body.agentId !== '' ? body.agentId : 'opencode';
          const path = markSkillPathVerified(this.store, {
            agentId,
            platform,
            principal: request.principal,
            ...(typeof body.path === 'string' && body.path !== '' ? { path: body.path } : {}),
          });
          return { status: 200, body: { path } };
        }
        default:
          return envelope(400, 'bad-request', `unknown skill registry command "${command}"`);
      }
    } catch (err) {
      if (err instanceof AccountsError) {
        return envelope(403, 'insufficient-scope', err.message);
      }
      if (err instanceof SkillsError) {
        return envelope(400, 'bad-request', err.message);
      }
      if (err instanceof StoreError) {
        return envelope(400, 'bad-request', err.message);
      }
      return envelope(500, 'internal', err instanceof Error ? err.message : String(err));
    }
  }

  /**
   * Leadership writes (M2-08b, DW-007, ADR-017 single writer): the
   * controller is the only store writer. Every mutation passes the
   * human-principal gate with the admitted Principal before any write; a
   * refusal changes nothing and records no event. Validation mirrors the
   * store's (`setLeadershipConfig` throws `StoreError` on blank/duplicate
   * candidates and non-positive durations); the change is persisted and
   * a `leadership.configured` event appended in one transaction, then
   * the project is registered so the next tick reconciles it.
   */
  private handleLeadershipCommand(request: TaskCommandRequest, body: Record<string, unknown>): TaskCommandResult {
    try {
      requireOperator(request.principal);

      const match = /^\/v1\/projects\/([^/]+)\/leadership$/.exec(request.path);
      const projectId = match ? decodeURIComponent(match[1] as string) : '';
      if (projectId.trim() === '') {
        return envelope(400, 'bad-request', 'project id is required');
      }

      const input: { projectId: string; candidateIds?: string[] | null; minHoldMs?: number; leaseTtlMs?: number } = { projectId };
      if ('candidateIds' in body) {
        if (body.candidateIds === null) {
          input.candidateIds = null;
        } else if (Array.isArray(body.candidateIds)) {
          const ids: string[] = [];
          for (const value of body.candidateIds) {
            if (typeof value !== 'string' || value.trim() === '') {
              return envelope(400, 'bad-request', 'candidateIds must be non-empty strings');
            }
            ids.push(value);
          }
          if (new Set(ids).size !== ids.length) {
            return envelope(400, 'bad-request', 'candidateIds must be unique');
          }
          input.candidateIds = ids;
        } else {
          return envelope(400, 'bad-request', 'candidateIds must be an array of strings or null');
        }
      }
      for (const key of ['minHoldMs', 'leaseTtlMs'] as const) {
        if (key in body) {
          const value = body[key];
          if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
            return envelope(400, 'bad-request', `${key} must be a positive number`);
          }
          input[key] = value;
        }
      }

      let config: LeadershipConfig;
      this.store.withTransaction(() => {
        config = this.store.setLeadershipConfig(input);
        this.store.appendEvent({
          projectId,
          kind: 'leadership.configured',
          actor: request.principal?.id ?? 'cli',
          payload: {
            candidateIds: config.candidateIds,
            minHoldMs: config.minHoldMs,
            leaseTtlMs: config.leaseTtlMs,
          },
        });
      });
      this.ensureProject(projectId);
      return { status: 200, body: { leadership: serializeLeadership(config!, this.store.currentLeadershipLease(projectId)) } };
    } catch (err) {
      if (err instanceof AccountsError) {
        const refusal = /may not change account or policy state|a human principal is required/.test(err.message);
        return refusal
          ? envelope(403, 'insufficient-scope', err.message)
          : envelope(400, 'bad-request', err.message);
      }
      if (err instanceof StoreError) return envelope(400, 'bad-request', err.message);
      return envelope(500, 'internal', err instanceof Error ? err.message : String(err));
    }
  }

  /**
   * Remote writes (M4-01, ADR-028/017/018): the controller is the single
   * store writer. Connecting a remote, changing its scopes, pushing and
   * GitHub operations all require the admitted `local` scope (admission ran
   * in api.ts; the check repeats here with the admitted Principal before any
   * write, so a directly-invoked handler with a non-local principal is also
   * refused). Only the named body fields are read — credential-shaped keys
   * are never read, stored or echoed (ADR-021). Repository settings changes
   * are always refused before any git/`gh` call.
   */
  private async handleRemoteCommand(request: TaskCommandRequest, body: Record<string, unknown>): Promise<TaskCommandResult> {
    try {
      requireLocalScope(request.principal);
      const service: RemoteService = this.remoteService();

      if (request.path === '/v1/remotes') {
        const remote = await service.connectVerified({
          projectId: stringField(body.projectId),
          url: stringField(body.url),
          scopes: stringArrayField(body.scopes),
          authMethod: stringField(body.authMethod),
          ...(typeof body.keychainRef === 'string' ? { keychainRef: body.keychainRef } : {}),
        });
        return { status: 201, body: { remote: serializeRemote(remote) } };
      }

      const commandsMatch = /^\/v1\/remotes\/([^/]+)\/commands$/.exec(request.path);
      if (commandsMatch) {
        const projectId = decodeURIComponent(commandsMatch[1] as string);
        const command = stringField(body.command);
        switch (command) {
          case 'connect': {
            const remote = await service.connectVerified({
              projectId,
              url: stringField(body.url),
              scopes: stringArrayField(body.scopes),
              authMethod: stringField(body.authMethod),
              ...(typeof body.keychainRef === 'string' ? { keychainRef: body.keychainRef } : {}),
            });
            return { status: 200, body: { remote: serializeRemote(remote) } };
          }
          case 'scopes': {
            const remote = service.setScopes({ projectId, scopes: stringArrayField(body.scopes) });
            return { status: 200, body: { remote: serializeRemote(remote) } };
          }
          case 'disconnect':
            return { status: 200, body: { disconnected: service.disconnect(projectId) } };
          case 'settings':
            service.requestSettingsChange({ projectId, setting: stringField(body.setting) || 'repository-settings' });
            return envelope(403, 'settings-change-refused', 'repository settings changes are refused (ADR-028)');
          default:
            return envelope(400, 'bad-request', `unknown remote command "${command}"`);
        }
      }

      const pushMatch = /^\/v1\/projects\/([^/]+)\/push$/.exec(request.path);
      if (pushMatch) {
        const projectId = decodeURIComponent(pushMatch[1] as string);
        const ref = stringField(body.ref);
        const requested = stringField(body.repositoryPath).trim();
        if (ref.trim() === '') return envelope(400, 'bad-request', 'ref is required to push');
        const repositoryPath = this.store.getProject(projectId)?.repositoryPath ?? this.repositories[projectId] ?? '';
        const connected = service.status(projectId) !== null;
        if (connected && repositoryPath === '') return envelope(400, 'unknown-project', `project "${projectId}" is not registered`);
        if (connected && requested !== '' && !samePath(requested, repositoryPath)) {
          return envelope(400, 'bad-request', `repositoryPath must be the project's registered folder ${repositoryPath}`);
        }
        const branch = ref.trim().replace(/^refs\/heads\//, '');
        const owner = connected ? this.store.listTasks(projectId).find((t) => t.branch === branch) : undefined;
        const outcome = await service.push({
          projectId,
          repositoryPath,
          ref,
          ...(owner ? { task: { checkoutPath: join(this.dataRootPath, 'checkouts', projectId, owner.id), baseRef: owner.baseRef ?? null } } : {}),
          ...(body.force === true ? { force: true } : {}),
        });
        if (outcome.ok) return { status: 200, body: { ok: true, ref: outcome.ref, commit: outcome.commit, attempts: outcome.attempts } };
        if ('reason' in outcome) {
          return { status: 200, body: { ok: false, reason: outcome.reason, attempts: outcome.attempts } };
        }
        return { status: 200, body: { ok: false, kind: outcome.kind, detail: outcome.detail, attempts: outcome.attempts } };
      }

      const githubMatch = /^\/v1\/projects\/([^/]+)\/github$/.exec(request.path);
      if (githubMatch) {
        const projectId = decodeURIComponent(githubMatch[1] as string);
        const op = stringField(body.op);
        if (op === 'open-pr') {
          const branch = stringField(body.branch).trim().replace(/^refs\/heads\//, '');
          const title = stringField(body.title).trim() || (this.store.listTasks(projectId).find((t) => t.branch === branch)?.title ?? '');
          const outcome = await service.githubOp({ projectId, op, branch, title, body: stringField(body.body) });
          return { status: 200, body: outcome.ok && outcome.op === 'open-pr' ? { ok: true, url: outcome.url } : outcome.ok ? { ok: false, reason: 'unexpected-op' } : { ok: false, reason: outcome.reason, ...(outcome.detail ? { detail: outcome.detail } : {}) } };
        }
        if (op === 'read-issues') {
          const outcome = await service.githubOp({ projectId, op });
          return { status: 200, body: outcome.ok && outcome.op === 'read-issues' ? { ok: true, issues: outcome.issues } : outcome.ok ? { ok: false, reason: 'unexpected-op' } : { ok: false, reason: outcome.reason, ...(outcome.detail ? { detail: outcome.detail } : {}) } };
        }
        if (op === 'comment-issues') {
          const issue = body.issue;
          if (typeof issue !== 'number' || !Number.isInteger(issue)) {
            return envelope(400, 'bad-request', 'issue must be an integer');
          }
          const outcome = await service.githubOp({ projectId, op, issue, body: stringField(body.body) });
          return { status: 200, body: outcome.ok && outcome.op === 'comment-issues' ? { ok: true, issue: outcome.issue } : outcome.ok ? { ok: false, reason: 'unexpected-op' } : { ok: false, reason: outcome.reason, ...(outcome.detail ? { detail: outcome.detail } : {}) } };
        }
        return envelope(400, 'bad-request', `unknown github operation "${op}"`);
      }

      return envelope(404, 'not-found', 'unknown remote path');
    } catch (err) {
      if (err instanceof RemoteError) {
        if (err.code === 'settings-change-refused') return envelope(403, err.code, err.message);
        return envelope(400, err.code, err.message);
      }
      return envelope(500, 'internal', err instanceof Error ? err.message : String(err));
    }
  }

  /** The controller's remote service over its own store (ADR-017 single writer). */
  private remoteService(): RemoteService {
    return createRemoteService({
      store: this.store,
      projectRepository: (id) => this.store.getProject(id)?.repositoryPath ?? this.repositories[id] ?? null,
      scanDiff: (diff) => scanDiffText(diff, this.vaultService.vaultSecrets()),
    });
  }

  /**
   * Onboarding writes (M4-02, DW-015, ADR-017/018): the controller is the
   * single store writer. Every run passes the human-principal gate with the
   * admitted Principal before any work; a refusal writes nothing. Only the
   * named body fields (`choice`, `source`, `path`, `manual`) are read —
   * credential-shaped keys are never read, stored or echoed (ADR-021).
   * Nothing runs without an explicit choice (DW-015).
   */
  /**
   * Fresh UI bootstrap mint (M8-04, DW-003): the route is local-scope by
   * declaration; this handler additionally requires the human principal.
   * The api layer mints the token and builds the URL — this gate is the
   * authorisation, the response shape comes from the api layer.
   */
  private handleUiBootstrap(request: TaskCommandRequest): TaskCommandResult {
    try {
      requireHumanPrincipal(request.principal);
    } catch (err) {
      if (err instanceof AccountsError) return envelope(403, 'insufficient-scope', err.message);
      throw err;
    }
    return { status: 200, body: {} };
  }

  /**
   * Project registration (M8-04, DW-009; ADR-017/018): human-principal
   * gate, slug rule, absolute existing git work tree (argv-array git, no
   * shell), duplicate refusal. On success the store row and the shared
   * live repository map update together, so dispatch sees the project
   * immediately without a restart.
   */
  /**
   * Detect the repository's default (HEAD) branch using `git symbolic-ref --short HEAD`.
   * Falls back to `origin/HEAD` if detached HEAD, then falls back to 'main'.
   * Returns null if the path is not a git repo or branch cannot be determined.
   */
  private getDefaultBranch(gitPath: string): string | null {
    try {
      const headRef = execFileSync('git', ['-C', gitPath, 'symbolic-ref', '--short', 'HEAD'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      }).trim();
      if (headRef !== '') return headRef;
    } catch {
      // Not a git repo or symbolic-ref failed; fall through
    }
    try {
      const originHead = execFileSync('git', ['-C', gitPath, 'rev-parse', '--abbrev-ref', 'origin/HEAD'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      }).trim();
      if (originHead !== '' && originHead !== 'origin/HEAD') return originHead.replace(/^origin\//, '');
    } catch {
      // No remote or origin/HEAD not set
    }
    return null;
  }

  private async handleProjectAdd(request: TaskCommandRequest, body: Record<string, unknown>): Promise<TaskCommandResult> {
    try {
      requireOperator(request.principal);
    } catch (err) {
      if (err instanceof AccountsError) return envelope(403, 'insufficient-scope', err.message);
      throw err;
    }
    const id = stringField(body.id);
    if (!PROJECT_SLUG_RE.test(id) || id.includes('..') || id.includes('/') || id.includes('\\') || id.endsWith('.')) {
      return envelope(400, 'bad-request', `invalid project id ${JSON.stringify(id)} (single segment without "..", "/", "\\" or trailing ".")`);
    }
    const rawPath = stringField(body.repositoryPath);
    if (rawPath === '') return envelope(400, 'bad-request', 'repositoryPath is required');
    if (!isAbsolute(rawPath)) return envelope(400, 'bad-request', 'repositoryPath must be an absolute path');
    const resolved = resolve(rawPath);
    // Detect default branch when --target-branch is not explicitly provided
    const targetBranchRaw = stringField(body.targetBranch);
    let targetBranch: string;
    if (targetBranchRaw.trim() !== '') {
      targetBranch = targetBranchRaw;
    } else {
      // No explicit branch: try to detect the repo's default branch
      const defaultBranch = this.getDefaultBranch(resolved);
      targetBranch = (defaultBranch !== null ? defaultBranch : 'main');
    }
    if (this.store.getProject(id) !== null) {
      return envelope(409, 'duplicate-project', `project "${id}" is already registered`);
    }
    if (body.trainingConsent !== undefined && typeof body.trainingConsent !== 'boolean') {
      return envelope(400, 'bad-request', 'trainingConsent must be true or false');
    }
    if (body.autoIntegrate !== undefined && typeof body.autoIntegrate !== 'boolean') {
      return envelope(400, 'bad-request', 'autoIntegrate must be true or false');
    }
    // Opt-in `create: true` (project-start-from-scratch): make the folder
    // and a first commit so a new project can start from nothing. Without
    // the flag every refusal below stays exactly as before.
    if (body.create === true) {
      const made = this.prepareNewRepository(resolved, targetBranch);
      if (made !== null) return made;
    }
    if (!existsSync(resolved)) return envelope(400, 'bad-request', `repository path does not exist: ${resolved}`);
    // Canonical form (M8-04 review prep): realpath resolves symlinks and
    // ".." segments, so registration never stores an alias that a later
    // move of the link target could silently redirect dispatch to.
    let canonical: string;
    try {
      canonical = realpathSync(resolved);
    } catch {
      return envelope(400, 'bad-request', `repository path does not exist: ${resolved}`);
    }
    if (!isGitWorkTree(canonical)) return envelope(400, 'bad-request', `repository path is not a git work tree: ${canonical}`);
    let row;
    try {
      row = this.store.withTransaction(() => {
        const added = this.store.addProject({ id, repositoryPath: canonical, targetBranch, autoIntegrate: body.autoIntegrate === true });
        if (body.autoIntegrate === true) this.store.appendEvent({ projectId: id, kind: 'auto-integrate-changed', actor: this.autoActor(request), payload: { enabled: true } });
        return added;
      });
    } catch (err) {
      if (err instanceof StoreError && /duplicate/.test(err.message)) {
        return envelope(409, 'duplicate-project', err.message);
      }
      return envelope(400, 'bad-request', err instanceof Error ? err.message : 'project registration refused');
    }
    this.repositories[id] = canonical;
    // Training consent is asked once, at setup (provider-eligibility); later runs never ask.
    if (body.trainingConsent === true) this.store.setTrainingConsent(id, true);
    this.ensureProject(id);
    // Live clients (web switcher, TUI) learn about the new project from the event stream.
    this.store.appendEvent({ projectId: null, taskId: null, kind: 'project-registered', actor: this.actor, payload: { id } });
    // R-K20 F5: index on registration so the project is searchable
    // immediately after the 201 (best-effort; never fails registration).
    this.syncKnowledgeBestEffort(id, 'manual');
    const warnings = await this.installQualityStack(id, canonical, body.openspec !== false);
    return { status: 201, body: { project: row, ...(warnings.length > 0 ? { warnings } : {}) } };
  }

  /** default-quality-stack: best effort, never fails registration. */
  private async installQualityStack(projectId: string, root: string, openspec: boolean): Promise<string[]> {
    const warnings: string[] = [];
    if (openspec) {
      const made = await initOpenSpec(root);
      if (!made.ok) warnings.push(`openspec init failed: ${made.output}`);
    }
    try {
      applyPonytail(root, 'full');
    } catch (err) {
      warnings.push(`ponytail rules not written: ${err instanceof Error ? err.message : String(err)}`);
    }
    for (const warning of warnings) {
      this.store.appendEvent({ projectId, kind: 'quality-warning', actor: this.actor, payload: { warning } });
    }
    this.refreshGraph(projectId);
    return warnings;
  }

  /** Background graph build when graphify is installed; a failure is only recorded. */
  private refreshGraph(projectId: string): void {
    const root = this.repositories[projectId];
    if (root === undefined || findOnPath('graphify') === null || graphIsTracked(root)) return;
    void buildGraph(root).then((built) => {
      if (!built.ok) {
        this.store.appendEvent({ projectId, kind: 'quality-warning', actor: this.actor, payload: { warning: `graphify build failed: ${built.output}` } });
      }
    }).catch(() => {
      // the store closed while the build was running
    });
  }

  private taskGit(taskId: string): { repositoryPath: string; taskBranch: string; checkoutPath: string; targetBranch: string } | null {
    const task = this.store.getTask(taskId);
    const project = task && this.store.getProject(task.projectId);
    if (!task?.branch || !project) return null;
    return { repositoryPath: project.repositoryPath, taskBranch: task.branch, checkoutPath: join(this.dataRootPath, 'checkouts', task.projectId, taskId), targetBranch: project.targetBranch };
  }

  async pinnedDiff(taskId: string): Promise<{ diff: string; headSha: string } | null> {
    const where = this.taskGit(taskId);
    return where ? pinnedTaskDiff(where) : null;
  }

  private autoActor(request: TaskCommandRequest): string {
    const p = request.principal;
    return p?.kind === 'remote' ? p.id : p?.kind === 'ui' ? 'ui' : this.actor;
  }

  /** auto-integrate: the API has already required a passkey for a remote `enable`. */
  private handleAutoIntegrate(request: TaskCommandRequest, projectId: string, action: string | undefined): TaskCommandResult {
    if (action !== undefined) {
      try {
        requireOperator(request.principal);
      } catch (err) {
        return envelope(403, 'insufficient-scope', err instanceof Error ? err.message : String(err));
      }
    }
    if (!this.store.getProject(projectId)) return envelope(404, 'not-found', `unknown project: ${projectId}`);
    if (action !== undefined) {
      const enabled = action === 'enable';
      this.store.withTransaction(() => {
        if (this.store.getAutoIntegrate(projectId) === enabled) return;
        this.store.setAutoIntegrate(projectId, enabled);
        this.store.appendEvent({ projectId, kind: 'auto-integrate-changed', actor: this.autoActor(request), payload: { enabled } });
      });
    }
    return { status: 200, body: { enabled: this.store.getAutoIntegrate(projectId) } };
  }

  private async handleQuality(request: TaskCommandRequest, projectId: string, body: Record<string, unknown>): Promise<TaskCommandResult> {
    if (request.method !== 'GET') {
      try {
        requireOperator(request.principal);
      } catch (err) {
        if (err instanceof AccountsError) return envelope(403, 'insufficient-scope', err.message);
        throw err;
      }
    }
    const project = this.store.getProject(projectId);
    if (!project) return envelope(404, 'not-found', `unknown project: ${projectId}`);
    const root = project.repositoryPath;
    if (request.method === 'PUT') {
      const { ponytail, openspec, graphify, trainingConsent } = body;
      if (ponytail !== undefined && !isPonytailLevel(ponytail)) return envelope(400, 'bad-request', 'ponytail must be off, lite, full or ultra');
      if (trainingConsent !== undefined && typeof trainingConsent !== 'boolean') return envelope(400, 'bad-request', 'trainingConsent must be true or false');
      if (openspec !== undefined && openspec !== 'init') return envelope(400, 'bad-request', 'openspec must be "init"');
      if (graphify !== undefined && graphify !== 'build') return envelope(400, 'bad-request', 'graphify must be "build"');
      if (typeof trainingConsent === 'boolean') {
        this.store.setTrainingConsent(projectId, trainingConsent);
        this.store.appendEvent({ projectId, kind: 'training-consent-changed', actor: this.actor, payload: { allowed: trainingConsent } });
        const known = this.projects.get(projectId);
        if (known !== undefined) {
          this.projects.set(projectId, { ...known, trainingConsent });
          // The tick snapshot holds project settings: rebuild so eligibility sees the change.
          this.controller = this.buildController();
        }
      }
      const touchesRepo = ponytail !== undefined || openspec !== undefined || graphify !== undefined;
      if (touchesRepo && !existsSync(root)) return envelope(409, 'repository-missing', `repository path does not exist: ${root}`);
      if (ponytail !== undefined) {
        try {
          applyPonytail(root, ponytail);
        } catch (err) {
          return envelope(409, 'ponytail-write-failed', err instanceof Error ? err.message : String(err));
        }
        this.store.setPonytailLevel(projectId, ponytail);
      }
      if (openspec === 'init') {
        const made = await initOpenSpec(root);
        if (!made.ok) return envelope(500, 'openspec-init-failed', made.output);
      }
      if (graphify === 'build') {
        if (findOnPath('graphify') === null) return envelope(409, 'graphify-not-installed', 'install Graphify first');
        const built = await buildGraph(root);
        // An empty repository is a state, not a crash: say it plainly instead of Graphify's raw log.
        if (!built.ok && /no code files found/i.test(built.output)) return envelope(409, 'graphify-no-code', 'No source files in this project yet, so there is nothing to graph. Merge some work into the main branch, then build again.');
        if (!built.ok) return envelope(500, 'graphify-build-failed', built.output);
      }
    }
    const [openspecState, graphifyState] = await Promise.all([openSpecStatus(root), graphifyStatus(root)]);
    return {
      status: 200,
      body: {
        openspec: openspecState,
        graphify: graphifyState,
        ponytail: { level: this.store.getPonytailLevel(projectId), installed: ponytailInstalled(root) },
        trainingConsent: this.store.getTrainingConsent(projectId),
      },
    };
  }

  private async handleGraphifyInstall(request: TaskCommandRequest): Promise<TaskCommandResult> {
    try {
      requireHumanPrincipal(request.principal);
    } catch (err) {
      if (err instanceof AccountsError) return envelope(403, 'insufficient-scope', err.message);
      throw err;
    }
    const done = await installGraphify();
    if (!done.ok) return envelope(done.tool === null ? 409 : 500, done.tool === null ? 'installer-missing' : 'graphify-install-failed', done.output);
    return { status: 200, body: { tool: done.tool, output: done.output } };
  }

  private async handleChecks(request: TaskCommandRequest, projectId: string, detectMode: boolean, body: Record<string, unknown>): Promise<TaskCommandResult> {
    if (request.method !== 'GET') {
      try {
        requireOperator(request.principal);
      } catch (err) {
        if (err instanceof AccountsError) return envelope(403, 'insufficient-scope', err.message);
        throw err;
      }
    }
    const project = this.store.getProject(projectId);
    if (!project) return envelope(404, 'not-found', `unknown project: ${projectId}`);

    if (request.method === 'PUT') {
      const { checks, timeoutMs, aiReview } = body;
      if (!Array.isArray(checks) || checks.length > 8 || !checks.every((c: any) =>
        c && typeof c.name === 'string' && ['test', 'lint', 'build', 'typecheck'].includes(c.name) &&
        Array.isArray(c.command) && c.command.length > 0 && c.command.length <= 32 && c.command.every((cmd: any) => typeof cmd === 'string' && cmd.length > 0 && cmd.length <= 500)
      )) {
        return envelope(400, 'bad-request', 'invalid checks');
      }
      // Keep only the two known fields, so stored JSON (and the changed-list comparison) never carries extras.
      const clean = checks.map((c: any) => ({ name: c.name, command: [...c.command] }));
      const names = clean.map((c) => c.name);
      if (new Set(names).size !== names.length) return envelope(400, 'bad-request', 'duplicate check names');
      if (typeof timeoutMs !== 'number' || !Number.isInteger(timeoutMs) || timeoutMs < 10000 || timeoutMs > 3600000) return envelope(400, 'bad-request', 'invalid timeoutMs');
      if (typeof aiReview !== 'boolean') return envelope(400, 'bad-request', 'aiReview must be boolean');

      const now = Date.now();
      this.store.setProjectChecks(projectId, { checks: clean, timeoutMs, aiReview }, now);
      this.store.appendEvent({ projectId, kind: 'project-checks-changed', actor: this.actor, payload: { names, aiReview } });
    }

    if (detectMode) {
      const root = project.repositoryPath;
      if (!existsSync(root)) return envelope(409, 'repository-missing', `repository path does not exist: ${root}`);
      return { status: 200, body: { proposed: detectChecks(root) } };
    }

    return { status: 200, body: this.store.getProjectChecks(projectId) };
  }

  private async handleOpenSpecInstall(request: TaskCommandRequest): Promise<TaskCommandResult> {
    try {
      requireHumanPrincipal(request.principal);
    } catch (err) {
      if (err instanceof AccountsError) return envelope(403, 'insufficient-scope', err.message);
      throw err;
    }
    const done = await installOpenSpec();
    if (!done.ok) return envelope(done.tool === null ? 409 : 500, done.tool === null ? 'installer-missing' : 'openspec-install-failed', done.output);
    return { status: 200, body: { tool: done.tool, output: done.output } };
  }

  /**
   * Make a repository ready for registration (project-start-from-scratch,
   * DW-009/DW-015): create a missing folder (its parent must exist), run
   * `git init` in a folder that is not yet a work tree, and give a
   * repository with no commit one empty first commit on the target branch
   * so task worktrees can branch (with a starter .gitignore when this call ran `git init`).
   * Existing files are never added, moved or changed; a folder that is
   * already a work tree is left alone. Argv-array git, no shell. Returns a
   * refusal envelope, or `null` when the path is ready. A folder this call
   * made is removed again if setup fails.
   */
  private prepareNewRepository(path: string, branch: string): TaskCommandResult | null {
    if (!/^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(branch) || branch.includes('..') || branch.endsWith('/') || branch.endsWith('.lock')) {
      return envelope(400, 'bad-request', `invalid target branch ${JSON.stringify(branch)}`);
    }
    let madeFolder = false;
    if (existsSync(path)) {
      if (!statSync(path).isDirectory()) return envelope(400, 'bad-request', `repository path is not a folder: ${path}`);
    } else {
      if (!existsSync(dirname(path))) return envelope(400, 'bad-request', `parent folder does not exist: ${dirname(path)}`);
      try {
        mkdirSync(path);
        madeFolder = true;
      } catch (err) {
        return envelope(400, 'bad-request', `cannot create folder ${path}: ${err instanceof Error ? err.message : 'failed'}`);
      }
    }
    const git = (args: string[]): void => {
      execFileSync('git', ['-C', path, ...args], { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1024 * 1024 });
    };
    try {
      const isTree = !madeFolder && isGitWorkTree(path);
      if (!isTree) {
        git(['init', '-q']);
        git(['symbolic-ref', 'HEAD', `refs/heads/${branch}`]);
      }
      let hasCommit = true;
      try { git(['rev-parse', '--verify', '-q', 'HEAD']); } catch { hasCommit = false; }
      if (!hasCommit) {
        // sequential-drafted-tasks: a repository this call started gets a
        // starter .gitignore; an existing one, or a registered repo, is untouched.
        if (!isTree && !existsSync(join(path, '.gitignore'))) {
          writeFileSync(join(path, '.gitignore'), '__pycache__/\n*.pyc\n.venv/\nnode_modules/\ndist/\nbuild/\n.DS_Store\n');
          git(['add', '--', '.gitignore']);
        }
        git(['-c', 'user.name=DevWeft', '-c', 'user.email=devweft@localhost.invalid', 'commit', '--allow-empty', '-q', '-m', 'Start project']);
      }
    } catch (err) {
      if (madeFolder) {
        try { rmSync(path, { recursive: true, force: true }); } catch { /* best effort */ }
      }
      const detail = err instanceof Error ? err.message.split('\n')[0] : 'git failed';
      return envelope(400, 'bad-request', `cannot start a repository in ${path}: ${detail}`);
    }
    return null;
  }

  /**
   * Project removal (M8-04, DW-009): human-principal gate; unknown id is
   * 404; removal while any task is in a non-terminal status is refused
   * (409 `project-not-empty`) and nothing changes.
   */
  private handleProjectRemove(request: TaskCommandRequest): TaskCommandResult {
    try {
      requireOperator(request.principal);
    } catch (err) {
      if (err instanceof AccountsError) return envelope(403, 'insufficient-scope', err.message);
      throw err;
    }
    const m = /^\/v1\/projects\/([^/]+)$/.exec(request.path);
    const id = m ? decodeURIComponent(m[1] as string) : '';
    const row = this.store.getProject(id);
    if (row === null) return envelope(404, 'not-found', `unknown project "${id}"`);
    const live = this.store.listTasks(id).filter((t) => !TERMINAL_TASK_STATUSES.has(t.status));
    if (live.length > 0) {
      return envelope(409, 'project-not-empty', `project "${id}" still has ${live.length} non-terminal task(s); removal refused`);
    }
    this.store.removeProject(id);
    delete this.repositories[id];
    this.projects.delete(id);
    this.controller = this.buildController();
    this.store.appendEvent({ projectId: null, taskId: null, kind: 'project-removed', actor: this.actor, payload: { id } });
    return { status: 200, body: { project: row } };
  }

  private async handleOnboardingCommand(request: TaskCommandRequest, body: Record<string, unknown>): Promise<TaskCommandResult> {
    try {
      requireOperator(request.principal);

      const match = /^\/v1\/projects\/([^/]+)\/onboarding$/.exec(request.path);
      const projectId = match ? decodeURIComponent(match[1] as string) : '';
      if (projectId.trim() === '') {
        return envelope(400, 'bad-request', 'project id is required');
      }

      const choiceRaw = body.choice;
      const choice: OnboardingChoice | null =
        choiceRaw === 'analyse' || choiceRaw === 'import' || choiceRaw === 'manual' || choiceRaw === 'skip' || choiceRaw === 'defer'
          ? choiceRaw
          : null;
      if (choice === null) {
        return envelope(400, 'bad-request', 'choice is required and must be one of analyse, import, manual, skip, defer');
      }

      let manual: ManualDef | undefined;
      if (choice === 'manual') {
        const raw = (body.manual ?? {}) as Record<string, unknown>;
        const objective = typeof raw.objective === 'string' ? raw.objective : '';
        const acceptanceCriteria = typeof raw.acceptanceCriteria === 'string' ? raw.acceptanceCriteria : '';
        if (objective.trim() === '' || acceptanceCriteria.trim() === '') {
          return envelope(400, 'bad-request', 'manual choice requires manual.objective and manual.acceptanceCriteria');
        }
        manual = {
          objective,
          acceptanceCriteria,
          ...(typeof raw.title === 'string' && raw.title.trim() !== '' ? { title: raw.title } : {}),
          ...(typeof raw.id === 'string' && raw.id.trim() !== '' ? { id: raw.id } : {}),
        };
      }

      const sourceRaw = body.source;
      const source: ImportSource | undefined =
        sourceRaw === 'openspec' || sourceRaw === 'markdown' || sourceRaw === 'issues' ? sourceRaw : undefined;
      if (sourceRaw !== undefined && source === undefined) {
        return envelope(400, 'bad-request', 'source must be one of openspec, markdown, issues');
      }

      const service: OnboardingService = createOnboardingService({
        store: this.store,
        knowledgeIndex: this.knowledgeIndex(),
        remoteService: this.remoteService(),
        projectRoot: (id) => this.repositories[id],
      });
      const outcome = await service.onboard({
        projectId,
        choice,
        actor: request.principal?.id ?? this.actor,
        ...(source !== undefined ? { source } : {}),
        ...(typeof body.path === 'string' && body.path.trim() !== '' ? { path: body.path } : {}),
        ...(manual !== undefined ? { manual } : {}),
      });

      this.ensureProject(projectId);
      const responseBody: Record<string, unknown> = {
        choice: outcome.choice,
        projectId: outcome.projectId,
        imported: outcome.imported,
        tasks: outcome.tasks,
        ...(outcome.sync ? { sync: outcome.sync } : {}),
      };
      if (outcome.refused?.detail) {
        return { status: 502, body: { ...responseBody, refused: outcome.refused, error: { code: outcome.refused.reason, message: `issue import failed: ${outcome.refused.detail}` } } };
      }
      if (outcome.refused) {
        return { status: 403, body: { ...responseBody, refused: outcome.refused, error: { code: outcome.refused.reason, message: `issue import refused: ${outcome.refused.reason} (read-issues scope required, ADR-028)` } } };
      }
      return { status: 200, body: responseBody };
    } catch (err) {
      if (err instanceof AccountsError) {
        const refusal = /may not change account or policy state|a human principal is required/.test(err.message);
        return refusal
          ? envelope(403, 'insufficient-scope', err.message)
          : envelope(400, 'bad-request', err.message);
      }
      if (err instanceof OnboardingError) {
        if (err.code === 'unknown-project' || err.code === 'bad-request') return envelope(400, err.code, err.message);
        return envelope(400, err.code, err.message);
      }
      return envelope(500, 'internal', err instanceof Error ? err.message : String(err));
    }
  }

}

/**
 * Local-scope gate for remote mutations (ADR-018): connecting a remote and
 * changing its scopes require admission with the `local` scope. A remote
 * principal never receives `local` at admission; the explicit kind check is
 * defence in depth (mirrors the accounts human-principal boundary).
 */
function requireLocalScope(principal: TaskCommandRequest['principal']): void {
  if (principal === undefined || principal.kind === 'remote' || !principal.scopes.includes('local')) {
    throw new RemoteError(
      `principal "${principal?.id ?? ''}" (${principal?.kind ?? 'unknown'}) may not connect remotes, change scopes or push; a local human principal is required`,
      'insufficient-scope',
    );
  }
}

function samePath(a: string, b: string): boolean {
  const norm = (p: string): string => {
    let full = resolve(p);
    try { full = realpathSync(full); } catch { /* compare as given */ }
    return process.platform === 'win32' ? full.toLowerCase() : full;
  };
  return norm(a) === norm(b);
}

function stringField(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function stringArrayField(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
}

function serializeRemote(row: import('../store/index.ts').StoredRemote): Record<string, unknown> {
  return {
    projectId: row.projectId,
    url: redactRemoteUrl(row.url),
    scopes: [...row.scopes],
    auth: row.auth,
    keychainRef: row.keychainRef,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function serializeLeadership(config: LeadershipConfig, lease: LeadershipLease | null): Record<string, unknown> {
  return {
    projectId: config.projectId,
    candidateIds: config.candidateIds,
    minHoldMs: config.minHoldMs,
    leaseTtlMs: config.leaseTtlMs,
    holder: lease?.holder ?? null,
    token: lease?.token ?? null,
    expiry: lease?.expiry ?? null,
  };
}

function serializeAccount(status: AccountStatus): Record<string, unknown> {
  return {
    id: status.id,
    provider: status.provider,
    signedIn: status.signedIn,
    signedInAt: status.signedInAt,
    pausedUntil: status.pausedUntil,
    resetSource: status.resetSource,
  };
}

/** M3-05: registry entry wire shape (same fields as the api.ts read shape). */
function serializeRegistryEntry(row: StoredSkillRegistryEntry): Record<string, unknown> {
  return {
    name: row.name,
    digest: row.digest,
    origin: row.origin,
    licence: row.licence,
    scannerVersions: row.scannerVersions,
    findings: row.findings,
    approver: row.approver,
    approvedAt: row.approvedAt,
    status: row.status,
    active: row.isActive,
    pinnedPath: row.pinnedPath,
    intakeId: row.intakeId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function envelope(status: number, code: string, message: string): TaskCommandResult {
  return { status, body: { error: { code, message } } };
}

/**
 * Map a `SkillsError` message to its envelope code (M7-02b): kind-isolation
 * refusals carry `WRONG_INTAKE_KIND` and keep that code; anything else stays
 * `bad-request`.
 */
function skillsErrorCode(message: string): string {
  return /WRONG_INTAKE_KIND/.test(message) ? 'WRONG_INTAKE_KIND' : 'bad-request';
}

function serializeTask(
  task: {
    id: string; projectId: string; status: string; branch?: string | null; attempt?: number;
    title?: string | null; retryOf?: string | null; dependencies?: unknown;
    acceptanceCriteria?: string | null; objective?: string | null;
    changeName?: string | null; specItemId?: string | null;
    agentId?: string | null; model?: string | null;
  },
  store?: Store,
): Record<string, unknown> {
  const dependencies = Array.isArray(task.dependencies) ? (task.dependencies as string[]) : [];
  // Latest blocked-transition reason (R-N01): derived from the store like
  // the controller's `blockedReasonsFor` (same derivation, per request).
  let blockedReason: string | null = null;
  if (store) {
    for (const e of store.listEvents({ projectId: task.projectId })) {
      if (e.kind !== 'transition' || e.taskId !== task.id) continue;
      const p = (e.payload ?? {}) as { to?: unknown; reason?: unknown };
      if (p.to === 'blocked') blockedReason = typeof p.reason === 'string' ? p.reason : null;
      else if (p.to !== undefined) blockedReason = null;
    }
    if (task.status !== 'blocked') blockedReason = null;
  }
  const lastIntegrationConflict = store ? (integrationConflicts(store.listEvents({ taskId: task.id })).get(task.id) ?? null) : null;
  return {
    id: task.id,
    projectId: task.projectId,
    status: task.status,
    branch: task.branch ?? null,
    attempt: task.attempt ?? 0,
    retryOf: task.retryOf ?? null,
    dependencies,
    blockedReason,
    lastIntegrationConflict,
    ...(task.title ? { title: task.title } : {}),
    ...(task.objective !== undefined && task.objective !== null ? { objective: task.objective } : {}),
    ...(task.acceptanceCriteria !== undefined && task.acceptanceCriteria !== null
      ? { acceptanceCriteria: task.acceptanceCriteria }
      : {}),
    // OpenSpec link (R-U03b): nullable on the wire — absent/`null` means
    // a legacy standalone row (the views show the warning).
    changeName: task.changeName ?? null,
    specItemId: task.specItemId ?? null,
    agentId: task.agentId ?? null,
    model: task.model ?? null,
  };
}

/** M8-04 project id rule: the checkout slug rule (single segment). */
const PROJECT_SLUG_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/** Terminal task statuses (controller ALLOWED map, no outgoing edges). */
const TERMINAL_TASK_STATUSES = new Set(['approved-merge', 'rejected', 'failed', 'cancelled']);

/**
 * Is `absPath` a git work tree? Argv-array `git rev-parse`, never a shell
 * (M8-04; same runner shape as the checkout port). Any failure — git
 * missing, not a repo, not a work tree — is `false`.
 */
/**
 * Resolve a bare agent-CLI command to an absolute path (argv-array `which`,
 * never a shell). L1 sandboxes bind the command file itself and hide `$HOME`,
 * so a CLI found only through a user PATH entry (e.g. `~/.opencode/bin`) is
 * invisible inside the sandbox unless serve passes its absolute path. An
 * unresolved or already-absolute command is returned unchanged (L0 then
 * resolves through PATH at spawn; L1 fails honestly). Windows keeps the
 * bare name (the adapter retries `opencode.cmd`).
 */
/**
 * live-agent-sessions (PARITY show-stopper 1): discovered rows seeded before
 * the fix hold `~/…` commands, which never spawn (no shell). Rewrite them to
 * absolute paths. Owner-registered custom-cli rows are left alone.
 */
export function migrateTildeAgentCommands(store: Store, home?: string): string[] {
  const fixed: string[] = [];
  for (const row of store.listAgents()) {
    const head = row.command?.[0];
    if (row.kind === 'discovered' && row.command !== null && head !== undefined && head.startsWith('~')) {
      store.updateAgent(row.id, { command: [expandHome(head, home), ...row.command.slice(1)] });
      fixed.push(row.id);
    }
  }
  return fixed;
}

function resolveCliCommand(command: string): string {
  if (command.includes('/') || command.includes('\\') || process.platform === 'win32') return command;
  try {
    const found = execFileSync('which', [command], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim().split('\n')[0];
    return found !== undefined && found !== '' && isAbsolute(found) ? found : command;
  } catch {
    return command;
  }
}

function isGitWorkTree(absPath: string): boolean {
  try {
    const out = execFileSync('git', ['-C', absPath, 'rev-parse', '--is-inside-work-tree'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 1024 * 1024,
    });
    return out.trim() === 'true';
  } catch {
    return false;
  }
}

/** Seed the project registry from stored events (restart-safe discovery). */
function seedProjects(store: Store): string[] {
  const ids = new Set<string>();
  for (const event of store.listEvents({ limit: 10000 })) {
    if (event.projectId) ids.add(event.projectId);
  }
  return [...ids];
}

export async function runServe(options: ServeOptions, io: CliIo): Promise<number> {
  const roots = options.roots;
  Platform.ensureRoots(roots);
  // One controller per home: a second `serve` on the same store is the most
  // likely way live data is damaged, so it is refused before the store opens.
  let controllerLock: ControllerLock;
  try {
    controllerLock = acquireControllerLock(roots.data, { role: 'serve' });
  } catch (err) {
    io.stderr(`devweft serve: ${err instanceof Error ? err.message : String(err)}\n`);
    return EXIT_FAILURE;
  }
  // A clean exit removes the lock; a hard kill leaves it, and the next start
  // replaces it because the recorded pid is then dead.
  process.once('exit', () => controllerLock.release());
  const storeFile = join(roots.data, 'devweft.db');
  let opened;
  try {
    // A damaged store falls back to its newest verified pre-migration
    // snapshot; the damaged file is kept beside the store. When no snapshot
    // verifies, the original open error is reported unchanged.
    opened = openStoreWithRecovery(storeFile, { autoRecover: process.env.DEVWEFT_AUTO_RECOVER !== '0' });
  } catch (err) {
    controllerLock.release();
    io.stderr(`devweft serve: ${err instanceof Error ? err.message : String(err)}\n`);
    return EXIT_FAILURE;
  }
  if (opened.recovered) {
    io.stderr(
      `devweft serve: the store could not be opened; restored ${opened.recovered.usedSnapshot}\n` +
        `devweft serve: the damaged file is kept at ${opened.recovered.preservedDamagedFile}\n`,
    );
  }
  const store = opened.store;
  // R-Q02 pack reconciliation is report-only: roll back incomplete journal
  // rows, clear the disposable staging subtree, and report missing or orphan
  // pack directories without ever deleting from <data>/packs.
  const packReconcile = reconcilePackStorage(store, roots);
  if (packReconcile.missingDirectories.length > 0 || packReconcile.orphanPackDirectories.length > 0) {
    io.stderr(`devweft serve: pack storage needs attention: ${packReconcile.missingDirectories.length} missing director(ies), ${packReconcile.orphanPackDirectories.length} orphan director(ies); run devweft pack list\n`);
  }
  const logger: Logger = createLogger({
    filePath: join(roots.logs, 'controller.jsonl'),
    tasksRoot: join(roots.logs, 'tasks'),
  });
  const configPath = join(roots.config, 'config.json');
  let config: Config;
  try {
    config = loadConfig({ userFile: configPath });
  } catch (err) {
    io.stderr(`devweft serve: config error: ${err instanceof Error ? err.message : String(err)}\n`);
    store.close();
    return EXIT_FAILURE;
  }

  // R-P04d (DW-005/023; FR-01/02): foreground first-run seeding of the
  // free-resource catalogue. When `resource_records` is empty, the shipped
  // SEED_RESOURCES land through the validated store path before any read
  // surface exists, so a fresh install answers `devweft resource list`
  // instead of `catalogue_missing` (the R-P04c follow-up). Idempotent:
  // a non-empty catalogue is never touched — seeded rows become the user's
  // catalogue and are never overwritten on later startups. Fail-closed:
  // invalid seed data refuses the batch (nothing written) and serve still
  // starts (the catalogue stays missing, honestly). Offline by
  // construction: no network, no refresh opt-in involved (FR-06 governs
  // *updating* facts, not shipping the reviewed set).
  try {
    const seededResources = seedResourceCatalogueIfEmpty(store);
    if (seededResources.length > 0) {
      logger.log('info', 'serve', 'resource catalogue seeded (first run)', { records: seededResources.length });
    }
  } catch (err) {
    logger.log('warn', 'serve', 'resource catalogue seeding refused', { error: err instanceof Error ? err.message : String(err) });
  }

  // M1-14: load the user-level reviewed overlay and merge candidates.
  const overlayPath = join(roots.config, 'reviewed-overlay.json');
  const overlayResult = loadReviewedOverlay(overlayPath);
  if (overlayResult.refused) {
    logger.log('warn', 'serve', 'overlay refused', { reason: overlayResult.refused.reason });
  }

  const bare = candidatesFromConfig(config);
  const overlayEntries = overlayResult.refused ? [] : overlayResult.entries;
  const mergedCandidates = mergeOverlayCandidates(bare, [...overlayEntries], config.get('allowedRunners') as string[]);

  // M2-08a: the real listing adapter and the configured gateway (created
  // once, only when `gatewayBaseUrl` is set). The token comes from the
  // owner-only `gateway-token` file; a refusal is logged without the token.
  const listing = createServeListingSource();
  const gatewayBaseUrl = config.get('gatewayBaseUrl') as string;
  const gateway = createServeGateway(roots.config, gatewayBaseUrl);
  const tokenRead = readGatewayToken(roots.config);
  if ('refused' in tokenRead) {
    logger.log('warn', 'serve', 'gateway token refused', { reason: tokenRead.refused });
  }

  // M8-04: one shared live repository map. Seeded from the stored project
  // registry at startup; the handler mutates this exact object on
  // add/remove, and the dispatcher reads it on every dispatch — so live
  // registration needs no restart. Injected entries win over stored rows.
  // Null-prototype (M8-04 review prep): project ids are user-defined, and
  // valid slugs like "constructor"/"toString" must not resolve through
  // Object.prototype on a plain record.
  const repositories: Record<string, string> = Object.create(null) as Record<string, string>;
  for (const project of store.listProjects()) repositories[project.id] = project.repositoryPath;
  if (options.dispatch && options.dispatch !== null) {
    for (const [id, path] of Object.entries(options.dispatch.repositories ?? {})) repositories[id] = path;
  }

  const activeHandler = new ServeHandler(store, config, 'cli', roots.data, roots.config, {
    logger,
    listing,
    ...(gateway ? { gateway } : {}),
    // M3-02: the handler's knowledge index resolves project roots from
    // the same repository map the dispatcher launches from.
    repositories,
    // M8-05 (#79): the startup-loaded reviewed overlay file rides along
    // on every candidate rebuild as owner-reviewed evidence (gaps only).
    reviewOverlayEntries: overlayEntries,
  });
  // Once per project: each call syncs knowledge and records one event.
  for (const projectId of new Set([...seedProjects(store), ...Object.keys(repositories)])) {
    activeHandler.registerProject(projectId);
  }

  // M2-08a: build evidence-backed candidates at startup from the store,
  // and keep them after controller writes. `ranked` carries the eligible
  // candidates in merit order followed by the ineligible ones (corrections
  // 2–3), so the scheduler sees blocked reasons. The M1-14 overlay merge
  // above is the fallback when the pipeline yields no candidates.
  let allCandidates: Candidate[];
  try {
    const rebuilt = await rebuildServeCandidates(store, config, listing, gateway, overlayEntries);
    allCandidates = rebuilt.candidates.length > 0 ? rebuilt.ranked : [...mergedCandidates];
  } catch (err) {
    store.appendEvent({
      kind: 'candidates-rebuild-failed',
      actor: 'serve',
      payload: { detail: err instanceof Error ? err.message : String(err) },
    });
    allCandidates = [...mergedCandidates];
  }
  activeHandler.seedCandidates(allCandidates);

  // R-U02b seeding (UF-08, design §6): seed one `discovered` agent row per
  // installed discovered agent from the cached scan snapshot — the argv
  // the process adapter actually uses today (`opencode` resolves through
  // the same path resolution dispatch uses). Idempotent; never overwrites
  // an owner-edited record. Discovery background probing NEVER reaches
  // custom endpoints (loopback only — unchanged).
  const dispatchOpts = options.dispatch;
  if (dispatchOpts !== null) {
    // Refresh device profile BEFORE initial discovery scan so cached discovery
    // never serves placeholder 0 cores / 0 GB on first boot (WIN-05).
    await activeHandler.refreshDiscoveryDevice();
    const snapshot = activeHandler.discoveryService().cached() ?? (await activeHandler.discoveryService().scan(false));
    const opencodePath = resolveCliCommand('opencode');
    // Seed discovered agents at the level this host can actually run: L1
    // when the sandbox supports it, otherwise the serve-selected L0. A
    // hardcoded L1 made every discovered agent fail closed with
    // `sandbox-unavailable` on hosts without bubblewrap (including the
    // documented fake-runner path and Windows/WSL L0 hosts).
    const seedSandbox = dispatchOpts?.sandbox ?? createSandboxBackend();
    const seedLevels = await seedSandbox.levels();
    const hostSeedLevel: SandboxLevel = seedLevels.some((i) => i.level === 'L1' && i.available) ? 'L1' : 'L0';
    const discoveredLevel: SandboxLevel = dispatchOpts?.level ?? hostSeedLevel;
    const discovered = snapshot.agents
      .filter((a) => a.installed)
      .flatMap((a): Array<{ id: string; kind: 'discovered'; command: string[]; sandboxLevel: string }> => {
        if (a.id === 'opencode') return [{ id: 'opencode', kind: 'discovered', command: [opencodePath], sandboxLevel: discoveredLevel }];
        // Discovery DISPLAYS `~/…`; the registry stores the absolute path (PARITY show-stopper 1).
        // Registered under the adapter id, so dispatch and sessions find it (discovery `antigravity` is adapter `agy`).
        const adapter = cliAdapter(a.id);
        if (a.path !== null && adapter !== undefined) return [{ id: adapter.id, kind: 'discovered', command: [expandHome(a.path)], sandboxLevel: discoveredLevel }];
        return [];
      });
    if (discovered.length > 0) {
      const seeded = store.seedDiscoveredAgents(discovered);
      if (seeded.length > 0) {
        logger.log('info', 'serve', 'discovered agents seeded', { agents: seeded });
      }
    }
    migrateTildeAgentCommands(store);
  }

  // M1-12: restart reconciliation runs BEFORE the first scheduler tick or
  // dispatch. The dispatcher shares the handler's controller (one scheduler
  // over one store); with `dispatch: null`, reconciliation still runs over
  // the handler controller so blocked attempts surface in status.
  //
  // M8-04: real `devweft serve` (no `dispatch` option) ALWAYS builds the
  // dispatcher — the critical fix. Defaults: definitions
  // `[opencodeDefinition()]` (+ `agentManagerDefinition()` when config
  // `executionBackend` is `agent-manager`); level = strongest available
  // L1 else L0 from the sandbox backend's `levels()` (L2 is unavailable
  // until a later task), labelled honestly in the log; `mcpServerPath` =
  // the MCP launch argv from `mcpLaunchCommand()` — execPath-first in
  // both source and SEA modes (design.md §4). Injected fields still win;
  // `dispatch: null` opts out. (`dispatchOpts` was declared above the
  // R-U02b seeding block, which also reads it.)
  // (R-U02b review item 5) the serve-selected dispatch level, captured for
  // the providerAgents API seam below (created outside this block). When
  // dispatch is disabled there is no selection; the seam then falls back
  // to an injected dispatch level or 'L0' (the pre-registry default).
  let selectedSandboxLevel: SandboxLevel | undefined;
  let dispatcher: ServeDispatcher | undefined;
  if (dispatchOpts !== null) {
    const injected = dispatchOpts ?? {};
    const executionBackend = (config.get('executionBackend') as 'process' | 'agent-manager') ?? 'process';
    // M8-04: resolve bare commands to absolute paths so L1 sandboxes can
    // bind the CLI file (a PATH-only install under $HOME is hidden there).
    const withResolvedCommand = (def: AgentCliDefinition): AgentCliDefinition => {
      const command = resolveCliCommand(def.command);
      return command === def.command ? def : { ...def, command };
    };
    const defaultDefinitions = executionBackend === 'agent-manager'
      ? [agentManagerDefinition(), withResolvedCommand(opencodeDefinition())]
      : [withResolvedCommand(opencodeDefinition())];
    // R-U02b (UF-08): registry agents join the launchable definitions.
    // Discovered rows keep today's adapter argv (opencode definition
    // shape, seeded command); custom-cli rows build from their stored
    // argv template. The enabled flag alone gates launching — a disabled
    // definition is still RESOLVED (so the refusal can name
    // `agent-disabled`) but never started. Rows without a command are
    // skipped (unlaunchable, named nowhere silently — they simply do
    // not resolve). Injected definitions (tests) win unchanged.
    const registryResolveAgents = injected.definitions === undefined && executionBackend !== 'agent-manager'
      ? {
          definitions: (): AgentCliDefinition[] => {
            const rows = store.listAgents();
            const fromRegistry: AgentCliDefinition[] = [];
            for (const row of rows) {
              if (row.command === null || row.command.length === 0) continue;
              // Review item 5: stamp the recorded level so dispatch runs at
              // max(agent level, floor) per start.
              const declaredLevel: SandboxLevel | undefined =
                row.sandboxLevel === 'L0' || row.sandboxLevel === 'L1' || row.sandboxLevel === 'L2'
                  ? row.sandboxLevel
                  : undefined;
              const levelStamp: { sandboxLevel?: SandboxLevel } =
                declaredLevel !== undefined ? { sandboxLevel: declaredLevel } : {};
              if (row.kind === 'custom-cli') {
                try {
                  fromRegistry.push({ ...customCliDefinition(row.id, row.command), ...levelStamp });
                } catch { /* malformed row: unlaunchable, skipped */ }
              } else if (row.id === 'opencode') {
                fromRegistry.push({ ...withResolvedCommand(opencodeDefinition()), command: row.command[0] as string, ...levelStamp });
              } else {
                // live-agent-sessions: discovered CLIs launch through their real
                // headless adapter (`claude -p …`, `codex exec …`), not `<cli> <prompt>`.
                const adapter = cliAdapter(row.id);
                try {
                  fromRegistry.push(adapter !== undefined && row.command.length === 1
                    ? { ...adapterDefinition(adapter, row.command[0] as string), ...levelStamp }
                    : { ...customCliDefinition(row.id, row.command), ...levelStamp });
                } catch { /* malformed row: unlaunchable, skipped */ }
              }
            }
            // The process backend's default-definition rule picks the
            // injected/default id first; registry definitions replace
            // the static list only when a row exists for the default.
            const opencodeRow = fromRegistry.find((d) => d.id === 'opencode');
            return opencodeRow !== undefined
              ? [opencodeRow, ...fromRegistry.filter((d) => d.id !== 'opencode')]
              : defaultDefinitions;
          },
          isDisabled: (definitionId: string): boolean => {
            const row = store.getAgent(definitionId);
            return row !== null && !row.enabled;
          },
        }
      : undefined;
    // R-U02b review item 9: dispatch must honour the SELECTED agent.
    // Selection chain: an injected `defaultDefinitionId` wins; otherwise
    // the single ENABLED custom-cli agent (registering + enabling one is
    // the owner's "dispatch to this agent" signal — the spec scenario
    // "the controller leases a task to a custom-cli agent record");
    // otherwise opencode (today's default, unchanged). A selected agent
    // that is later disabled still resolves here and is refused at start
    // with `agent-disabled` (never silently swapped). The selection is
    // re-derived at each dispatch below via `selectedDefinitionId()`.
    const selectedDefinitionId = (): string | undefined => {
      if (injected.defaultDefinitionId !== undefined) return injected.defaultDefinitionId;
      if (registryResolveAgents === undefined) return undefined;
      const enabledCustom = store.listAgents({ enabled: true }).filter((r) => r.kind === 'custom-cli');
      return enabledCustom.length === 1 ? (enabledCustom[0] as { id: string }).id : undefined;
    };
    const sandbox = injected.sandbox ?? createSandboxBackend();
    let level = injected.level;
    if (level === undefined) {
      const infos = await sandbox.levels();
      const pick = infos.find((i) => i.level === 'L1' && i.available)
        ?? infos.find((i) => i.level === 'L0' && i.available)
        ?? infos.find((i) => i.level === 'L1')
        ?? infos.find((i) => i.level === 'L0');
      level = pick?.level ?? 'L0';
      const pickedInfo = infos.find((i) => i.level === level);
      logger.log('info', 'serve', 'sandbox level selected', {
        level,
        label: pickedInfo?.label ?? level,
        ...(pickedInfo?.available === false ? { available: false } : {}),
      });
      io.stdout(`devweft serve: sandbox ${pickedInfo?.label ?? level}\n`);
    }
    selectedSandboxLevel = level;
    const serveBrowser = await createServeBrowser(store, roots.data);
    io.stdout(serveBrowser.browserDiagnostic);
    // Build secretEnv and provider configs from overlay entries that reference vault keys.
    const overlaySecretEnv: Record<string, Record<string, string>> = {};
    const overlayProviderBlock: Record<string, Record<string, unknown>> = {};
    for (const entry of overlayEntries) {
      if (!entry.secretEnv) continue;
      const accountId = `overlay:${entry.provider}/${entry.model}`;
      const vars: Record<string, string> = {};
      for (const [envName, keyId] of Object.entries(entry.secretEnv)) {
        const secret = activeHandler.getVaultService().getSecret(keyId);
        if (secret !== null) vars[envName] = secret;
      }
      if (Object.keys(vars).length > 0) {
        overlaySecretEnv[accountId] = vars;
        // Inject provider config into OPENCODE_CONFIG_CONTENT so the worker can reach the provider directly.
        const providerRow = store.listProviders().find((p) => p.id === entry.provider);
        if (providerRow) {
          const apiKeyValue = Object.values(vars)[0];
          overlayProviderBlock[accountId] = {
            [entry.provider]: {
              name: providerRow.displayName ?? entry.provider,
              npm: '@ai-sdk/openai-compatible',
              options: { baseURL: providerRow.baseUrl, apiKey: apiKeyValue },
              models: { [entry.model]: { name: entry.model, tool_call: entry.toolCall ?? true, limit: entry.limit ?? { context: 128000 } } },
            },
          };
        }
      }
    }
    dispatcher = createServeDispatcher({
      store,
      controller: activeHandler.controllerForDispatch(),
      logger,
      checkoutsRoot: join(roots.data, 'checkouts'),
      runtimeRoot: injected.runtimeRoot ?? join(roots.data, 'runtime'),
      // M8-04: read the handler's CURRENT candidates at each dispatch, so
      // a catalogue/account rebuild (or a fresh project registration)
      // reaches launching without a serve restart.
      candidates: () => activeHandler.currentCandidates(),
      // M9-04: the coder role chain chooses the launch model per attempt.
      roles: () => activeHandler.currentRoles(),
      // architect-tiers: architecture and review tasks launch on the plan.
      architecture: () => readArchitectureFile(join(roots.config, 'architecture.json')),
      repositories,
      definitions: injected.definitions ?? defaultDefinitions,
      ...(registryResolveAgents !== undefined
        ? { resolveAgents: { ...registryResolveAgents, selectedDefinitionId } }
        : {}),
      ...(injected.defaultDefinitionId !== undefined ? { defaultDefinitionId: injected.defaultDefinitionId } : {}),
      level,
      sandbox,
      mcpServerPath: injected.mcpServerPath ?? mcpLaunchCommand(),
      ...(injected.reconcile !== undefined ? { reconcile: injected.reconcile } : {}),
      // [m2-07] Execution substrate from config (default 'process').
      executionBackend: (config.get('executionBackend') as 'process' | 'agent-manager') ?? 'process',
      // free-model-router 8.4: read lazily; the router starts after the dispatcher.
      opencodeProviders: ({ taskId }) => routerWorkerProviders(activeHandler.trainingConsentForTask(taskId)),
      // M3-02: per-attempt `knowledge.search` runs controller-side.
      knowledge: activeHandler.knowledgeSearchSeam(),
      // task-acceptance-gate: confirmed project checks before completion.
      acceptance: activeHandler.acceptanceSeam(),
      // M7-04: one plugin host per controller (revocation reaches specialists).
      pluginHost: activeHandler.pluginHostForDispatch(),
      // M3-08: one SkillRegistry over the controller data root, and the
      // controller-owned browser manager plus evidence store for
      // `browser.check` on each attempt socket. M3-10: the Playwright
      // adapter registers only when the optional package loads.
      dataRoot: roots.data,
      browser: serveBrowser,
      // M3-09: stall threshold from the resolved config. The user file is
      // the only layer serve loads, so a repository can never lower it
      // below the user value (design 5); project config resolution for
      // raising applies when a project layer is loaded for the task.
      stallMinutes: config.get('stallMinutes') as number,
      toolchainPaths: config.get('sandboxToolchainPaths') as string[],
      ...(Object.keys(overlaySecretEnv).length > 0 ? { secretEnv: overlaySecretEnv } : {}),
      ...(Object.keys(overlayProviderBlock).length > 0 ? { overlayProviderBlock } : {}),
    });
    // R-N01: wire the owner-stop seam so cancel/pause stop the live worker
    // before the controller transitions (exactly one transition).
    const activeDispatcher = dispatcher;
    activeHandler.attachStopAttempt(async (taskId, reason) => (await activeDispatcher.stopAttempt(taskId, reason)).stopped);
    await dispatcher.reconcileAndTick();
  } else {
    await reconcileStartup(store, activeHandler.controllerForDispatch(), {});
    activeHandler.tick();
  }

  for (const p of store.listProjects()) activeHandler.controllerForDispatch().recoverUndos(p.id);

  // Free-model router (ADR-045): one service shared by the loopback router
  // listener and the /v1/router/* management routes.
  const routerSnapshot = readRouterSnapshot();
  // free-model-router 9.1: an opt-in refreshed snapshot (data folder) replaces the bundled one.
  const signalsFile = join(roots.data, 'router-signals.json');
  const storedSignals = ((): { fetchedAt: number; snapshot: SignalsSnapshot } | null => {
    try {
      const v = JSON.parse(readFileSync(signalsFile, 'utf8')) as { fetchedAt?: unknown; snapshot?: SignalsSnapshot };
      return typeof v.fetchedAt === 'number' && v.snapshot !== undefined && typeof v.snapshot.models === 'object' ? { fetchedAt: v.fetchedAt, snapshot: v.snapshot } : null;
    } catch {
      return null;
    }
  })();
  let routerSignals = loadSignals(storedSignals?.snapshot ?? routerSnapshot);
  const refreshSignals = (): void => {
    if (activeHandler.getConfig().get('routerSignalsRefresh') !== true || !signalsStale(storedSignals?.fetchedAt ?? null, Date.now())) return;
    void fetchArenaSnapshot(globalThis.fetch).then((snapshot) => {
      if (snapshot === null) return;
      writeFileSync(`${signalsFile}.tmp`, JSON.stringify({ fetchedAt: Date.now(), snapshot }));
      renameSync(`${signalsFile}.tmp`, signalsFile);
      routerSignals = loadSignals(snapshot);
      logger.log('info', 'serve', 'router signals refreshed', { date: snapshot.date, models: Object.keys(snapshot.models).length });
    }).catch(() => undefined);
  };
  const routerService = createRouterService({
    store,
    getSecret: (keyId) => activeHandler.getVaultService().getSecret(keyId),
    fetch: globalThis.fetch,
    now: () => Date.now(),
    version: VERSION,
    signals: (model) => routerSignals(model),
  });
  const routerPort = (): number => {
    // Under `node --test` (inherited by spawned serves) take a free port, so
    // the suite never holds the user's real router port.
    if (process.env.NODE_TEST_CONTEXT !== undefined) return 0;
    const value = activeHandler.getConfig().get('routerPort');
    return typeof value === 'number' ? value : 42107;
  };
  let routerHandle: RouterServerHandle | null = null;
  let routerReason: string | null = 'Starting…';
  const routerEndpoint = (): RouterEndpointState => {
    const port = routerHandle?.port ?? routerPort();
    return {
      running: routerHandle !== null,
      reason: routerHandle !== null ? null : routerReason,
      baseUrl: `http://${ROUTER_HOST}:${port}/v1`,
      port,
      token: () => routerHandle?.token() ?? null,
      rotateToken: () => routerHandle?.rotateToken() ?? null,
    };
  };
  // OpenRouter sign-in (6.3): the user signed in, so storing the key is their action.
  const routerOAuth = createOpenRouterOAuth({
    fetch: globalThis.fetch,
    now: () => Date.now(),
    saveKey: (key) => {
      const saved = activeHandler.getVaultService().addKey({ provider: 'openrouter', label: 'OpenRouter (signed in)', secret: key });
      store.upsertRouterSource('openrouter', { keyId: saved.id, enabled: true });
      routerService.health.unlock('openrouter');
      void activeHandler.rebuildCandidates().catch(() => undefined);
    },
  });
  // free-model-router 8.4: `devweft/*` workers (OpenCode) through the router.
  const routerWorkerProviders = (trainingConsent: boolean): Record<string, unknown> | null => {
    const token = routerHandle?.token() ?? null;
    return routerHandle === null || token === null ? null : opencodeRouterProvider({ baseUrl: `http://${ROUTER_HOST}:${routerHandle.port}/v1`, token, noTraining: !trainingConsent });
  };
  // task-acceptance-gate 3.1: the AI review goes through the built-in router, which only uses free sources.
  activeHandler.setReviewCall(async (model, system, user) => {
    const token = routerHandle?.token() ?? null;
    if (routerHandle === null || token === null) return { ok: false, message: 'the DevWeft router is not running' };
    const r = await requestIdeationReply(
      { adapter: 'http-openai', model, baseUrl: `http://${ROUTER_HOST}:${routerHandle.port}/v1`, command: null, costClass: 'free', policy: 'free-only', projectId: null, title: 'AI review' },
      [{ role: 'system', content: system }, { role: 'user', content: user }],
      { resolveApiKey: () => token },
    );
    return r.ok ? { ok: true, content: r.content } : { ok: false, message: r.message };
  });
  activeHandler.setRouterEvidence(async () => {
    if (routerHandle === null) return [];
    const state = routerWorkerState(await routerService.describeSources());
    return routerReviewedEntries({ running: true, ...state, today: new Date().toISOString().slice(0, 10) });
  });
  const routerApi = createRouterApi({ service: routerService, store, endpoint: routerEndpoint, snapshotDate: routerSnapshot.date, now: () => Date.now(), oauth: routerOAuth,
    vaultBlocked: () => {
      const v = activeHandler.getVaultService().status();
      return v.locked ? 'Your key vault is locked. Unlock it under Keys first, then sign in.' : null;
    },
    onSourcesChanged: () => { void activeHandler.rebuildCandidates().catch(() => undefined); } });

  // Live agent sessions (ADR-044): one seam, so shutdown can stop its status watcher.
  const sessionsSeam = createSessionsSeam({
    store,
    home: roots.data,
    tasksRoot: join(roots.logs, 'tasks'),
    projectRoot: (projectId) => store.getProject(projectId)?.repositoryPath ?? undefined,
    watcherInterval: 2000,
    agyTrustWorktrees: () => activeHandler.getConfig().get('agyTrustSessionWorktrees') !== false,
  });
  // Ideation chat + BRS/OpenSpec pipeline (ai-requirements-chat-and-spec-pipeline).
  const ideationSeam = createIdeationSeam({
    store,
    projectRoot: (projectId) => store.getProject(projectId)?.repositoryPath ?? null,
    syncSpecs: (projectId, changeName, actor) => activeHandler.specSyncSeam().sync(projectId, changeName, actor),
    createTask: (input) => activeHandler.controllerForDispatch().createTask(input),
    // The router's own token is handed out only for the router's own address (ADR-045).
    ideationDeps: {
      resolveApiKey: (baseUrl) => (routerHandle !== null && baseUrl.replace(/\/+$/, '') === routerHandle.baseUrl
        ? routerHandle.token()
        : activeHandler.providerKeyForBaseUrl(baseUrl)),
    },
  });
  // learning-path-packs: set by the mission-progress binding so a freshly
  // installed bundled mission is served without a restart.
  const missionsDir = options.missionPacksDir !== undefined && isAbsolute(options.missionPacksDir)
    ? options.missionPacksDir
    : join(roots.data, options.missionPacksDir ?? DEFAULT_MISSION_PACKS_DIR);
  let reloadMissions = (): void => {};
  let server: ApiServer;
  let phone: Phone | undefined;
  try {
    // --- M5-01 UI serving block (ADR-019) + sea-embed-web-ui-assets
    // (ADR-020): explicit uiDistDir > on-disk default dist > embedded
    // packaged assets; uiDistDir null disables static serving entirely.
    // The api module re-checks index.html on disk, and createApiServer
    // refuses an embedded set without index.html. In source mode
    // createSeaUiAssetSource returns null (isSea guard), so the
    // embedded branch is reached only inside the packaged executable. ---
    const defaultUiDist = fileURLToPath(new URL('../../../web/dist', import.meta.url));
    const uiDistDir = options.uiDistDir === null
      ? undefined
      : (options.uiDistDir ?? (existsSync(join(defaultUiDist, 'index.html')) ? defaultUiDist : undefined));
    phone = createPhone({ store, now: () => Date.now() });
    const embeddedUiAssets = options.uiDistDir === null || uiDistDir !== undefined
      ? undefined
      : (createSeaUiAssetSource() ?? undefined);
    server = createApiServer({
      store,
      phone,
      tokenFile: join(roots.config, 'api-token'),
      handlers: activeHandler,
      // M3-02: read-scope knowledge search over the handler's index.
      knowledge: activeHandler.knowledgeSearchSeam(),
      // web-ui-consistency 1.2: serve-owned agent/provider search kinds.
      globalSearch: activeHandler.globalSearchSeam(),
      // M3-09: read-scope supervision view over the store + the
      // dispatcher's live activity map (read-only; absent dispatcher ⇒
      // empty running list over the store's recent events).
      supervision: () => (dispatcher
        ? dispatcher.supervisionView()
        : buildSupervisionView(store, [], Date.now())),
      // M6-01: read-scope device profile + recommendation over the live probe.
      device: activeHandler.deviceSeam(),
      // R-N05 (DW-018): read-scope local-model recommendations over the
      // catalogue snapshot + live probe + config; read-only.
      localModels: activeHandler.localModelsSeam(),
      // M6-04: read-scope learning aids over the handler's learning module;
      // the explain write delegates to the handler's command path.
      learning: activeHandler.learningSeam(),
      // M2-09: read-scope quota view over the handler's readers (none by
      // default — serviced as unknown until an official reader is wired).
      quota: activeHandler.quotaSeam(),
      // M9-02 (ADR-041 decision 2): key vault over the handler's
      // controller-owned vault service. Mutations delegate here and pass
      // the api-layer human-principal gate before any write.
      vault: activeHandler.vaultSeam(),
      // M9-03 (ADR-041 decision 5): discovery (cached scan + explicit
      // refresh), the dashboard summary, and the one-call provider test —
      // all controller-side behind injected seams; the api probes nothing.
      discovery: {
        scan: async (refresh: boolean) => {
          await activeHandler.refreshDiscoveryDevice();
          return activeHandler.discoveryService().scan(refresh);
        },
      },
      dashboard: {
        dashboard: (projectId) => activeHandler.dashboardView(projectId),
      },
      modelVerdicts: () => activeHandler.modelVerdicts(),
      // R-P06a (DW-026; ADR-017/018/028): mission-progress seam over the
      // durable store. Packs load through the validated loader from the
      // serve-supplied packs dir (absolute ⇒ as-is; relative ⇒ resolved
      // against the data root); a refused pack is logged and excluded,
      // never served. `projectExists` is the store registry (QA-24):
      // unregistered projects are refused 404 before progress runs. The
      // check context is production argv/fs/HTTP seams rooted at the
      // registered project path — no command ever comes from a body.
      missionProgress: (() => {
        const packsDir = options.missionPacksDir !== undefined
          ? (isAbsolute(options.missionPacksDir) ? options.missionPacksDir : join(roots.data, options.missionPacksDir))
          : undefined;
        const packDirs = new Map<string, string>();
        const missions = packsDir !== undefined
          ? loadInstalledMissionPacks(packsDir, (packDir, detail) => {
              logger.log('warn', 'serve', 'mission pack refused', { packDir, detail });
            }, packDirs)
          : new Map<string, import('../learning/index.ts').Mission>();
        reloadMissions = () => {
          for (const [id, mission] of loadInstalledMissionPacks(missionsDir, (packDir, detail) => {
            logger.log('warn', 'serve', 'mission pack refused', { packDir, detail });
          }, packDirs)) missions.set(id, mission);
        };
        return createMissionProgressSeam({
          progress: createMissionProgress(store),
          missions,
          checkContext: (projectId) => productionCheckContext(store, projectId),
          projectExists: (projectId) => store.getProject(projectId) !== null,
          packDir: (missionId) => packDirs.get(missionId),
          notesDir: join(roots.data, 'learning-notes'),
          chat: {
            latestRoute: () => {
              const s = store.listIdeationSessions()[0];
              return s ? { adapter: s.adapter, model: s.model, baseUrl: s.baseUrl, command: s.command, costClass: s.costClass, policy: s.policy } : null;
            },
            createSession: (body, seed) => ideationSeam.createSession(body, seed),
          },
        });
      })(),
      // project-files-and-overview (UF-12): LOCAL-scope files surface over
      // the handler's store/vault/config. The port enforces membership,
      // containment, preview caps and the config-gated editor spawn; the
      // api layer only owns admission and the envelope.
      projectFiles: (() => {
        const port = createProjectFiles({
          store,
          vaultSecrets: () => activeHandler.getVaultService().vaultSecrets(),
          editorCommand: () => (activeHandler.getConfig().get('editor.command') as string) ?? '',
        });
        return {
          list: (input: { projectId: string; after: string | null }) => port.list(input.projectId, input.after),
          preview: (input: { projectId: string; path: string }) => port.preview(input.projectId, input.path),
          open: (input: { projectId: string; path: string; actor: string }) => port.openInEditor(input),
        };
      })(),
      // M10-01 (ADR-042): agent plugin catalogue + consent-gated install.
      // The api layer already refused remote/under-scoped principals;
      // the seam re-checks the human gate before running anything.
      agentPlugins: {
        catalogue: async () => {
          await activeHandler.discoveryService().scan(false);
          return activeHandler.agentPluginsService().catalogue();
        },
        install: async (input: {
          pluginId: string;
          agent: string;
          confirm: boolean;
          principalKind: string;
          principalScopes: readonly string[];
        }) => {
          await activeHandler.discoveryService().scan(false);
          const result = await activeHandler.agentPluginsService().install(input);
          // Re-scan so the catalogue shows the new state instead of the pre-install cache.
          if (result.ok) await activeHandler.discoveryService().scan(true);
          return result;
        },
      },
      connectionTest: {
        test: (input: { providerId: string; model?: string | undefined; keyId?: string | undefined }) =>
          activeHandler.connectionTester().test(input),
      },
      // R-U02b (ADR-017/018/041; review item 5): provider/agent registry
      // reads are store-backed (metadata only); writes delegate to the
      // registry handler, which applies the privileged-direction human
      // gate and appends one audit event per successful mutation.
      // Catalogue ids come from the stored catalogue snapshot. Sandbox
      // floor: NO config key exists for a floor (only
      // `sandboxToolchainPaths`), so the floor IS the existing sandbox
      // default — the serve-selected dispatch level computed above
      // (`selectedSandboxLevel`, strongest available L1 else L0) —
      // instead of a hardcoded 'L0'. Dispatch runs each agent at
      // max(agent level, floor). When dispatch is disabled the injected
      // dispatch level (if any) or 'L0' stands in. The config file is
      // the user config the reassignment rewrite targets. The stat seam
      // is the production realpath trust check (item 4).
      providerAgents: {
        catalogueIds: [...new Set(store.listCatalogueSnapshot().map((r) => r.provider))],
        sandboxFloor: selectedSandboxLevel ?? options.dispatch?.level ?? 'L0',
        configFile: join(roots.config, 'config.json'),
        statExecutable: (path: string) => {
          try {
            // Review item 4: judge the realpath + its parent directory.
            const real = realpathSync(path);
            const st = lstatSync(real);
            const parent = lstatSync(dirname(real));
            return {
              mode: st.mode,
              isFile: st.isFile(),
              uid: st.uid,
              parentMode: parent.mode,
              parentUid: parent.uid,
            };
          } catch {
            return null;
          }
        },
      },
      // Store recovery: read-only health and snapshot inventory for the Web
      // UI and TUI. Restoring stays a CLI action with the controller
      // stopped, so this seam never writes (store recovery follow-ups).
      recovery: {
        report: () =>
          checkStore(join(roots.data, 'devweft.db'), { evidenceDir: join(roots.data, 'evidence') }),
      },
      // Local-scope directory browser for opening existing projects.
      fsBrowse: {
        browse: (path: string | null) => {
          const registered = new Set(store.listProjects().map((p) => p.repositoryPath));
          return browseLocalDirectories(path, { registeredPaths: registered });
        },
      },
      ideation: ideationSeam,
      // Live agent sessions on a private tmux server (ADR-044, live-agent-sessions).
      sessions: sessionsSeam,
      router: routerApi,
      // Read-only release/deploy readiness (default-quality-stack-and-deploy-lifecycle).
      readiness: {
        get: (projectId: string) => {
          const project = store.getProject(projectId);
          if (!project) return { status: 404, body: { error: { code: 'not-found', message: `unknown project: ${projectId}` } } };
          let openspecChanges: Array<{ name: string; ticked: number; total: number; archived: boolean }> = [];
          try {
            openspecChanges = activeHandler.specSyncSeam().listChanges(projectId);
          } catch {
            openspecChanges = [];
          }
          const tasks = store.listTasks(projectId);
          return {
            status: 200,
            body: buildReadiness({
              projectId,
              repositoryPath: project.repositoryPath,
              tasks: tasks.map((t) => ({ id: t.id, status: t.status })),
              openspecChanges,
            }),
          };
        },
      },
      // Architect plan (architect-tiers): read-only for the Web UI and the
      // TUI. The same reader, listed keys and pauses as
      // `architect status`; the plan is rebuilt per request, so a passed
      // pause shows the primary again with no restart.
      architecture: {
        view: (weight?: string) => {
          const file = readArchitectureFile(join(roots.config, 'architecture.json'));
          const now = Date.now();
          const runners = config.get('allowedRunners');
          const availableModels = Array.isArray(runners)
            ? runners.filter((key): key is string => typeof key === 'string')
            : [];
          const chosenWeight = (WEIGHT_ORDER as readonly string[]).includes(weight ?? '')
            ? (weight as TaskWeight)
            : 'standard';
          return {
            source: file.source,
            issues: file.issues,
            weight: chosenWeight,
            plan: planArchitecture(file.config, chosenWeight, { now, availableModels, pauses: pausesFromStore(store, now) }),
          };
        },
      },
      // M9-04: read-scope roles view over the handler's resolved config
      // and live candidates; PUT delegates to the handler's human gate.
      roles: activeHandler.rolesSeam(),
      // M9-05: read-scope recipes view; plan/apply/import and the
      // confirmed overlay write delegate to the handler's human gate.
      recipes: activeHandler.recipesSeam(),
      // M11-04: read-scope bundled task-template catalogue (fill-only;
      // never writes the store).
      taskTemplates: activeHandler.taskTemplatesSeam(),
      // R-Q02/R-Q03 (DW-026; ADR-017/018): pack storage lifecycle through
      // the single-writer controller. Read verbs never write; mutations
      // require apply=true after a plan call.
      learningPaths: (() => {
        // Goal-only career-paths record over the durable store row; the
        // catalogue reads local pack installations and never downloads.
        const service = createLearningPathService({
          installed: () => store.listPackInstallations(),
          goalRecord: {
            load: () => {
              const goal = store.getLearningPathGoal();
              return goal ? { pathId: goal.pathId } : null;
            },
            save: (goal) => {
              store.setLearningPathGoal(goal.pathId);
            },
          },
        });
        return {
          // Installed packs also carry their mission outline so the web can open it.
          list: () => {
            const catalogue = service.list();
            return {
              ...catalogue,
              paths: catalogue.paths.map((path) => ({
                ...path,
                packs: path.packs.map((pack) => {
                  if (pack.availability !== 'installed') return pack;
                  const loaded = loadMissionPack(join(missionsDir, pack.missionId));
                  return loaded.status === 'loaded' ? { ...pack, mission: loaded.mission } : pack;
                }),
              })),
            };
          },
          goal: () => service.goal(),
          setGoal: (input: { pathId: string }) => service.setGoal(input),
          install: (input: { pathId?: string; packId?: string }) => {
            const paths = service.list().paths;
            const packIds = input.pathId !== undefined
              ? paths.find((p) => p.pathId === input.pathId)?.packs.map((p) => p.packId)
              : paths.some((p) => p.packs.some((x) => x.packId === input.packId)) ? [input.packId as string] : undefined;
            if (packIds === undefined) {
              return input.pathId !== undefined
                ? { ok: false as const, reason: 'no-path', detail: `no learning path "${input.pathId}" is in the catalogue` }
                : { ok: false as const, reason: 'no-pack', detail: `"${input.packId}" is not a bundled pack` };
            }
            try {
              const installed = installBundledPacks(store, roots, missionsDir, packIds);
              reloadMissions();
              return { ok: true as const, installed };
            } catch (err) {
              logger.log('warn', 'serve', 'bundled pack install refused', { error: err instanceof Error ? err.message : String(err) });
              return { ok: false as const, reason: 'install-refused', detail: err instanceof Error ? err.message : String(err) };
            }
          },
        };
      })(),
      packs: {
        list: () => {
          const installations = store.listPackInstallations();
          return {
            packs: listPackViews(store, roots).map((view) => {
              const inst = installations.find((p) => p.id === view.id && p.version === view.version && p.digest === view.digest);
              return { ...view, capabilityPrompts: inst ? packCapabilityPrompts(store, inst) : [] };
            }),
            totals: packStorageTotals(store, roots),
            profiles: listProfiles(store),
            profileStorage: profileStorageReport(store, roots),
          };
        },
        install: (input) => {
          const plan = planPackInstall(store, roots, input.sourceDir);
          if (!input.apply) return { plan };
          const result = applyPackInstall(store, roots, plan, { approved: true });
          return { plan, result };
        },
        remove: (input) => {
          const plan = planPackRemove(store, roots, input.id, input.version, input.digest);
          if (!input.apply) return { plan };
          const result = applyPackRemove(store, roots, plan, { approved: true });
          return { plan, result };
        },
        clean: (input) => {
          const plan = planPackClean(store, roots);
          if (!input.apply) return { plan };
          const result = applyPackClean(store, roots, plan, { approved: true });
          return { plan, result };
        },
        setState: (input) => ({
          installation: input.action === 'enable'
            ? enablePack(store, input.id, input.version, input.digest)
            : disablePack(store, input.id, input.version, input.digest),
        }),
        grant: (input) => ({
          grant: recordPackGrant(
            store,
            { id: input.id, version: input.version, digest: input.digest },
            input.capability as Parameters<typeof recordPackGrant>[2],
            input.decision,
            input.decidedVia ?? 'api',
          ),
        }),
        setTier: (input) => ({ installation: setPackTrustTier(store, input.id, input.version, input.digest, input.tier) }),
        quarantine: (input) => ({ quarantine: quarantinePack(store, input) }),
        clearQuarantine: (input) => ({ cleared: clearPackQuarantine(store, input.id, input.version, input.digest) }),
        profiles: () => ({ profiles: listProfiles(store), appliedProfileId: store.getProfileState().appliedProfileId }),
        profileShow: (id) => ({ profile: getProfile(store, id) }),
        profilePlan: (input) => ({
          plan: buildProfilePlan(store, roots, input.id, {
            ...(input.sourceDirs !== undefined ? { sourceDirs: input.sourceDirs } : {}),
            ...(input.freeBytes !== undefined ? { freeBytes: input.freeBytes } : {}),
            ...(input.policy !== undefined ? { policy: input.policy } : {}),
          }),
        }),
        profileApply: (input) => ({
          result: applyProfile(store, roots, input.id, {
            approved: input.approved,
            ...(input.sourceDirs !== undefined ? { sourceDirs: input.sourceDirs } : {}),
            ...(input.freeBytes !== undefined ? { freeBytes: input.freeBytes } : {}),
            ...(input.policy !== undefined ? { policy: input.policy } : {}),
          }),
        }),
        profileEdit: (input) => ({ profile: editProfile(store, input.id, input.draft) }),
        profilePreview: (input) => previewCustomProfile(store, roots, input.packIds),
      },
      // R-U03b: OpenSpec change metadata (read from the project tree)
      // + explicit sync, controller-backed behind admission.
      specSync: activeHandler.specSyncSeam(),
      // R-P01d (DW-025; ADR-017/018/028): design-companion catalogue,
      // read-only probe status and owner-run install guidance. Serve is
      // the single writer (ADR-017): the CLI never opens the store, and
      // the probe seams are production loopback/fs/PATH reads bound here —
      // the companions module spawns nothing, downloads nothing, installs
      // nothing. Guidance text is served unchanged from the port.
      companions: (() => {
        const execFileAsync = promisify(execFile);
        const resolveBinary = async (name: string): Promise<string | null> => {
          // Read-only PATH lookup, never a shell (same runner shape as
          // discovery's resolver): `which` on POSIX, `where.exe` on
          // Windows. Any failure (binary absent, resolver missing) reads
          // null — the probe words that as not-found evidence.
          const resolver = process.platform === 'win32' ? 'where.exe' : 'which';
          try {
            const { stdout } = await execFileAsync(resolver, [name], { encoding: 'utf8', timeout: 2_000 });
            const first = stdout.split(/\r?\n/).map((l) => l.trim()).find((l) => l !== '');
            return first ?? null;
          } catch {
            return null;
          }
        };
        const probePort = createCompanionProbePort({
          seams: {
            resolveBinary,
            homeDir: homedir(),
            platform: process.platform as 'linux' | 'darwin' | 'win32',
            timeoutMs: 1_500,
          },
        });
        return {
          catalogue: () => listDesignCompanions(),
          detect: (id: string) => probePort.detect(id),
          guidance: (id: string) => companionInstallGuidance(id),
          // R-P01e/R-P06a: pre-dispatch model-route gate (DW-025; ADR-021;
          // QA-07). Config-bound paid allowance + catalogue-evidenced
          // route classes; unknown route/companion fails closed (refused /
          // 404), never a fabricated allow. See companionsCheckDispatch.
          checkDispatch: companionsCheckDispatch(store, () => activeHandler.getConfig()),
          // R-P01h: explicit-action launch (DW-025; ADR-021; design D3).
          // The POST is the explicit action; the seam binds it and runs
          // the R-P01e gate before the opener (serve's platform opener or
          // the companionOpener test seam). Unknown id fails closed (404);
          // a refused route is 403 — never an auto-launch. Detect/list/
          // import never reach this seam. See companionsLaunch.
          launch: companionsLaunch(store, () => activeHandler.getConfig(), options.companionOpener ?? productionCompanionOpener()),
        };
      })(),
      // m12-tui-setup-web-settings-doctor (DW-002/DW-023/DW-024;
      // ADR-018/032/035): read-scope doctor report over this serve
      // process's live roots. The platform port stays the single
      // checker registry; this seam restates no logic and writes nothing.
      // R-H10: task branch diff from the task checkout (git, argv only).
      taskDiff: {
        diff: (input) => taskBranchDiff({ checkoutsRoot: join(roots.data, 'checkouts'), ...input }),
        pinned: (taskId) => activeHandler.pinnedDiff(taskId),
      },
      doctor: {
        report: () => {
          const report = Platform.doctor({
            env: process.env,
            extraPaths: [roots.config, roots.data, roots.logs, roots.cache],
          });
          // Serve was already started over resolved roots; report those
          // live roots rather than re-deriving a potentially different
          // home from the current environment.
          return { ...report, paths: roots };
        },
      },
      // M5-02 (DW-001; ADR-028): read-scope licence view over the shipped
      // notices file, parsed by the same logic as `devweft about
      // --licences`; a missing file reports null (⇒ 501), never [].
      // app-e2e-sea-licences-notices-embed: the packaged executable reads
      // the embedded SEA notices asset through the shared provider, so the
      // bare binary serves About entries with no file beside it.
      licences: {
        licences: () => {
          const packageDir = fileURLToPath(new URL('../../', import.meta.url));
          const text = readNoticesText({ noticesDir: packageDir });
          if (text === null) return null;
          return parseNoticesEntries(text);
        },
      },
      port: options.port ?? 0,
      ...(uiDistDir !== undefined ? { uiDistDir } : {}),
      ...(embeddedUiAssets !== undefined ? { uiAssets: embeddedUiAssets } : {}),
      // Update check: refresh cache once at start, then every 24 h.
      update: (() => {
        const cfg = loadConfig({ userFile: join(roots.config, 'config.json') });
        const enabled = cfg.get('updates.check') === true;
        const check = async (): Promise<UpdateCheckResult | null> => {
          if (!enabled) return null;
          return checkForUpdate({
            current: VERSION,
            dataDir: roots.data,
            fetch,
            now: Date.now,
            env: process.env as Record<string, string>,
            enabled,
          });
        };
        // Refresh once at start.
        check().catch(() => null);
        // Refresh every 24 h.
        setInterval(check, CACHE_TTL_MS).unref?.();
        return check;
      })(),
      // M7-03 (ADR-027): serve-time remote allowlist only (flag/env,
      // ADR-031); absent/empty ⇒ remote mode off; listener stays loopback.
      ...(options.remoteHosts !== undefined && options.remoteHosts.length > 0
        ? { remoteAccess: { allowedHosts: options.remoteHosts } }
        : {}),
    });
  } catch (err) {
    io.stderr(`devweft serve: failed to create API server: ${err instanceof Error ? err.message : String(err)}\n`);
    store.close();
    return EXIT_FAILURE;
  }

  let bound: { address: string; port: number };
  try {
    bound = await server.listen();
  } catch (err) {
    io.stderr(`devweft serve: failed to listen: ${err instanceof Error ? err.message : String(err)}\n`);
    store.close();
    return EXIT_FAILURE;
  }

  writeFileSync(join(roots.data, 'livedata.json'), JSON.stringify({ port: bound.port, pid: process.pid }) + '\n', { mode: 0o600 });
  const uiToken = server.mintUiBootstrapToken();
  writeFileSync(join(roots.data, 'ui-url.txt'), `http://127.0.0.1:${bound.port}/ui?t=${uiToken}\n`, { mode: 0o600 });
  io.stdout(`devweft serve listening on http://127.0.0.1:${bound.port}\n`);
  if (options.remoteHosts !== undefined && options.remoteHosts.length > 0) {
    io.stdout(`devweft serve: remote mode on (allowed hosts: ${options.remoteHosts.join(', ')})\n`);
  }

  logger.log('info', 'serve', 'controller started', { port: bound.port });

  if (activeHandler.getConfig().get('routerEnabled') === false) {
    routerReason = 'The free router is turned off (routerEnabled is false).';
  } else {
    const started = await startRouterServer({ service: routerService, tokenFile: join(roots.config, 'router-token'), port: routerPort() });
    if (started.ok) {
      routerHandle = started.handle;
      refreshSignals();
      // A running router makes `devweft/*` worker candidates eligible (8.4).
      // Fire and forget: a shutdown may close the store first.
      void activeHandler.rebuildCandidates().catch(() => undefined);
      routerReason = null;
      io.stdout(`devweft serve: free router on ${started.handle.baseUrl}\n`);
    } else {
      routerReason = started.message;
      io.stderr(`devweft serve: ${started.message}\n`);
    }
    logger.log(started.ok ? 'info' : 'warn', 'serve', started.ok ? 'router started' : 'router not started', { port: routerPort(), ...(started.ok ? {} : { reason: started.reason }) });
  }

  // ADR-046: alert subscribed phones about tasks that need the owner. Only with remote mode on; follows the event log like SSE does.
  let pushTimer: NodeJS.Timeout | undefined;
  if (phone !== undefined && options.remoteHosts !== undefined && options.remoteHosts.length > 0) {
    const notifier = phone;
    let pushAfter = store.listEvents({ newestFirst: true, limit: 1 })[0]?.id ?? 0;
    let pushBusy = false;
    pushTimer = setInterval(() => {
      if (pushBusy) return;
      pushBusy = true;
      void (async () => {
        try {
          for (const e of store.listEvents({ afterId: pushAfter, limit: 200 })) {
            pushAfter = e.id;
            const alert = pushAlertFor(e);
            if (alert !== null) await notifier.notify(alert);
          }
        } catch (err) {
          logger.log('warn', 'serve', 'phone alert failed', { reason: err instanceof Error ? err.message : String(err) });
        } finally {
          pushBusy = false;
        }
      })();
    }, 5000);
    pushTimer.unref();
  }

  const tickMs = options.tickMs ?? 1000;
  const timer = setInterval(() => {
    void (async () => {
      try {
        // R-C01: live attempts renew their leases (and stalls are stopped) before the expiry sweep.
        if (dispatcher) await dispatcher.supervise();
        await activeHandler.reloadConfigIfChanged();
        activeHandler.tick();
        if (dispatcher) await dispatcher.dispatchLeased();
      } catch (err) {
        logger.log('error', 'serve', 'scheduler tick failed', { error: err instanceof Error ? err.message : String(err) });
      }
    })();
  }, tickMs);
  timer.unref?.();

  const signal = options.signal;
  await new Promise<void>((resolvePromise) => {
    const finish = (): void => resolvePromise();
    if (signal) {
      if (signal.aborted) finish();
      else signal.addEventListener('abort', finish, { once: true });
    } else {
      process.once('SIGINT', finish);
      process.once('SIGTERM', finish);
    }
  });

  clearInterval(timer);
  stopRemoteCommands();
  if (pushTimer !== undefined) clearInterval(pushTimer);
  if (dispatcher) await dispatcher.shutdown().catch(() => {});
  activeHandler.closeKnowledgeIndex();
  gateway?.close();
  await routerHandle?.close();
  await server.close();
  sessionsSeam.service.close();
  // Remove this instance's discovery files, so a client starting after the
  // shutdown reports "controller unreachable" instead of dialling a dead
  // port until a restarted instance overwrites them. Ownership is checked
  // against `livedata.json`'s pid for *both* files (ADR-017): if a newer
  // instance has already replaced the discovery files, this old instance
  // preserves both of them.
  removeOwnedDiscoveryFiles(roots.data);
  store.close();
  return EXIT_OK;
}
