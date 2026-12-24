// Setup wizard model (M10-03, DW-003/DW-006; ADR-041 decisions 1–6,
// ADR-042): pure types mirroring the UX-API-CONTRACTS wire shapes plus
// the decision logic the wizard and providers hub render from —
// usable-provider detection, needs-key gateways, plan value rendering,
// test outcomes, request bodies, and secret-free progress. No I/O, no
// JSX: the JSX-free view (setup-view.ts) and the container
// (setup-wizard.tsx) import from here; tests pin every behaviour.

import type { FailureState } from './failure.ts';
import type { RouterSourceRow, RouterSourcesApi } from './router-model.ts';
import { routerRows } from './router-model.ts';

/** One detected agent plugin row in the discovery report (ADR-042). */
export interface DiscoveryPluginView {
  id: string;
  installed: boolean | null;
  enabled: boolean | null;
  version: string | null;
}

/** `GET /v1/setup/discovery` response body (contract shape). */
export interface DiscoveryReport {
  scannedAt: string;
  agents: Array<{
    id: string;
    name: string;
    installed: boolean;
    path: string | null;
    version: string | null;
    signedIn: boolean | null;
    models: string[];
    plugins?: DiscoveryPluginView[] | undefined;
  }>;
  gateways: Array<{
    id: string;
    name: string;
    url: string | null;
    reachable: boolean;
    authRequired?: boolean | undefined;
    models: string[];
  }>;
  localServers: Array<{
    id: string;
    url: string | null;
    reachable: boolean;
    authRequired?: boolean | undefined;
    models: Array<{ id: string; sizeGb: number | null }>;
  }>;
  envKeys: Array<{ variable: string; provider: string }>;
  device: { cpuCores: number; memoryGb: number; gpu: string | null; recommendedWorkers: number };
}

export type RecipeAudience = 'student' | 'learner' | 'professional' | 'team';
export type RecipeCostClass = 'free' | 'mixed' | 'paid';

export interface RecipeSummary {
  id: string;
  name: string;
  tagline: string;
  audience: RecipeAudience;
  costClass: RecipeCostClass;
  evidenceDate: string;
}

export interface RecipeOverlayEntryView {
  provider: string;
  model: string;
  access: string;
  claimedFree: boolean;
  evidence: string;
  evidenceUrl: string | null;
}

export interface RecipeRolesConfig {
  version: 1;
  assignments: Array<{
    role: string;
    enabled: boolean;
    chain: string[];
    rules: { freeOnly: boolean; budgetCeiling: number | null; requireToolCalls: boolean };
  }>;
}

export interface Recipe extends RecipeSummary {
  description: string;
  requires: Array<{ kind: 'agent' | 'gateway' | 'local-server' | 'key'; id: string; optional: boolean }>;
  config: Record<string, unknown>;
  roles: RecipeRolesConfig;
  overlayEntries: RecipeOverlayEntryView[];
}

export interface RecipePlanChange {
  kind: 'config' | 'roles' | 'overlay';
  key: string;
  from: unknown;
  to: unknown;
  runner?: { source: string | null } | undefined;
}

export interface RecipePlanMissing {
  kind: string;
  id: string;
  fix: string;
}

export interface RecipePlan {
  planId: string;
  recipeId: string;
  changes: RecipePlanChange[];
  missing: RecipePlanMissing[];
  unverifiedFree: string[];
  hints?: string[] | undefined;
}

/** Vault key metadata — the fingerprint is last-4 only, never the secret. */
export interface VaultKeyView {
  id: string;
  provider: string;
  label: string;
  account: string | null;
  fingerprint: string;
  createdAt: string;
  lastUsedAt: string | null;
  lastVerifiedAt: string | null;
  lastVerifiedOk: boolean | null;
  expiresAt: string | null;
  remindAt: string | null;
  usedBy: string[];
}

/** `POST /v1/providers/:id/test` response body (contract shape). */
export interface ConnectionTestResult {
  ok: boolean;
  latencyMs: number | null;
  detail: string;
  checkedAt: string;
}

/** One agent-plugin offer (`GET /v1/setup/plugins`, ADR-042 contract). */
export interface AgentPluginOffer {
  id: string;
  name: string;
  licence: string;
  summary: string;
  changes: string[];
  agents: Array<{ agent: string; installed: boolean | null; installable: boolean; reason: string | null }>;
}

/** `POST /v1/setup/plugins/:id/install` response body (contract shape). */
export interface AgentPluginInstallResult {
  ok: boolean;
  detail: string;
  commands: string[][];
}

export type RoleId = 'architect' | 'planner' | 'coder' | 'reviewer' | 'tester' | 'docs';

/** `GET /v1/roles/preview` response body (contract shape). */
export interface RolesPreview {
  computedAt: string;
  roles: Array<{
    role: RoleId;
    active: string | null;
    reason: string;
    fallbacks: Array<{ model: string; eligible: boolean; reasons: string[] }>;
  }>;
}

/** One reviewed-overlay row (`GET /v1/overlay`). */
export interface OverlayEntryView {
  provider: string;
  model: string | null;
  access: string;
  source?: string | undefined;
  verifiedBy?: string | undefined;
  lastVerified?: string | undefined;
}

// --- Discovery decisions -------------------------------------------------

/**
 * A usable provider: a reachable gateway or local server that exposes
 * at least one model and does not require a key (DW-006). An
 * auth-required gateway answers but cannot serve yet, so it does not
 * count — the first-run banner must stay until a key is saved or a
 * recipe lands.
 */
export function hasUsableProvider(report: DiscoveryReport): boolean {
  const gatewayUsable = report.gateways.some(
    (g) => g.reachable && g.authRequired !== true && g.models.length > 0,
  );
  const localUsable = report.localServers.some(
    (s) => s.reachable && s.authRequired !== true && s.models.length > 0,
  );
  return gatewayUsable || localUsable;
}

/** First-run banner visibility: shown exactly when no usable provider exists. */
export function firstRunBannerVisible(report: DiscoveryReport | null): boolean {
  return report !== null && !hasUsableProvider(report);
}

/** Gateways that answered but need a vault key (the wizard Key step gate). */
export function gatewaysNeedingKey(report: DiscoveryReport): DiscoveryReport['gateways'] {
  return report.gateways.filter((g) => g.authRequired === true);
}

// --- Connection test outcomes --------------------------------------------

export type TestOutcomeKind = 'ok' | 'rejected' | 'unreachable' | 'failed';

export interface TestOutcome {
  kind: TestOutcomeKind;
  label: string;
  detail: string;
}

/**
 * Map a connection-test result to its display outcome. The server is
 * authoritative: `ok` passes through; a failed result is classified
 * from the detail wording the server owns (rejected 401/403 vs
 * unreachable/refused/timeout) — the UI never guesses beyond the
 * server's own plain-language detail.
 */
export function testOutcome(result: ConnectionTestResult): TestOutcome {
  if (result.ok) {
    const latency = result.latencyMs === null ? '' : ` in ${result.latencyMs} ms`;
    return { kind: 'ok', label: `Connected${latency}`, detail: result.detail };
  }
  const detail = result.detail.toLowerCase();
  if (
    detail.includes('401') || detail.includes('403') || detail.includes('reject')
    || detail.includes('missing') || detail.includes('no key') || detail.includes('not configured')
  ) {
    return { kind: 'rejected', label: 'Key rejected or missing', detail: result.detail };
  }
  if (
    detail.includes('unreachable')
    || detail.includes('could not reach')
    || detail.includes('refused')
    || detail.includes('timeout')
    || detail.includes('timed out')
    || detail.includes('econnrefused')
    || detail.includes('network')
  ) {
    return { kind: 'unreachable', label: 'Unreachable', detail: result.detail };
  }
  return { kind: 'failed', label: 'Test failed', detail: result.detail };
}

// --- Recipe plan rendering -----------------------------------------------

/** Diff-style rendering of a plan value: `—` for null/undefined, JSON for objects. */
export function formatPlanValue(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'string') return value === '' ? '—' : value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return JSON.stringify(value);
}

/** Kind glyph + label for a plan change row (never colour alone). */
export const PLAN_CHANGE_KIND_LABELS: Record<RecipePlanChange['kind'], string> = {
  config: 'Config',
  roles: 'Roles',
  overlay: 'Reviewed overlay',
};

/** Whether confirming this plan also writes reviewed overlay entries. */
export function planWritesOverlay(plan: RecipePlan): boolean {
  return plan.changes.some((c) => c.kind === 'overlay');
}

// --- Request bodies (exact wire shapes, pinned by tests) -----------------

/** `POST /v1/recipes/:id/apply` body: planId + explicit overlay choice. */
export function recipeApplyBody(plan: RecipePlan, confirmOverlay: boolean): { planId: string; confirmOverlay: boolean } {
  return { planId: plan.planId, confirmOverlay };
}

/** `POST /v1/vault/keys` body: the secret travels exactly once, here. */
export function vaultKeyBody(provider: string, label: string, secret: string): {
  provider: string;
  label: string;
  secret: string;
} {
  return { provider, label, secret };
}

/** `POST /v1/providers/:id/test` body: keyId only when known. */
export function providerTestBody(keyId: string | null | undefined): { keyId?: string } {
  return keyId ? { keyId } : {};
}

/** `POST /v1/setup/plugins/:id/install` body: agent + explicit confirm. */
export function pluginInstallBody(agent: string): { agent: string; confirm: true } {
  return { agent, confirm: true };
}

// --- Wizard progress (localStorage; no secret member by construction) ----

export type SetupStepId = 'detect' | 'profile' | 'profiles' | 'free' | 'recipe' | 'key' | 'plugins' | 'quality' | 'done';

export const SETUP_STEP_ORDER: readonly SetupStepId[] = ['detect', 'profile', 'free', 'recipe', 'key', 'plugins', 'quality', 'done'];

export const SETUP_STEP_LABELS: Record<SetupStepId, string> = {
  detect: 'Detect',
  profile: 'Profile',
  profiles: 'Profile',
  free: 'Free models',
  recipe: 'Recipe',
  key: 'Add a key',
  plugins: 'Agent plugins',
  quality: 'Quality stack',
  done: 'Done',
};

export type StepState = 'done' | 'skipped' | 'current' | 'todo';

export interface SetupProgress {
  /** Furthest step reached (durable resume target). */
  stepIndex: number;
  /**
   * Step currently being viewed. May sit BELOW `stepIndex` when the
   * user revisits an earlier step via the step nav; it never exceeds
   * the furthest step reached (see `resolveProgress`). The pair is
   * what lets navigation revisit earlier steps while the durable
   * resume position is preserved.
   */
  currentStepIndex: number;
  recipeId: string | null;
  appliedRecipeId: string | null;
  /** Provider id a key was saved for; fingerprint is last-4 only. */
  keyProvider: string | null;
  keyFingerprint: string | null;
  /** Provider ids the user tested successfully in this session of the wizard. */
  testedProviders: string[];
  /** Discovery sections collapsed by the user (card groups). */
  collapsedSections: string[];
  done: boolean;
}

export function defaultProgress(): SetupProgress {
  return {
    stepIndex: 0,
    currentStepIndex: 0,
    recipeId: null,
    appliedRecipeId: null,
    keyProvider: null,
    keyFingerprint: null,
    testedProviders: [],
    collapsedSections: [],
    done: false,
  };
}

/**
 * Parse stored progress JSON. Tolerant by design: anything malformed
 * (old shape, hand-edited, wrong types) falls back to defaults field
 * by field — a corrupt localStorage entry must never wedge the wizard.
 * There is deliberately no secret field to strip.
 */
export function parseProgress(raw: string | null): SetupProgress {
  if (raw === null) return defaultProgress();
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return defaultProgress();
  }
  if (typeof parsed !== 'object' || parsed === null) return defaultProgress();
  const p = parsed as Record<string, unknown>;
  const strArray = (v: unknown): string[] =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  const stepIndex = typeof p.stepIndex === 'number' && Number.isFinite(p.stepIndex)
    ? Math.min(SETUP_STEP_ORDER.length - 1, Math.max(0, Math.trunc(p.stepIndex)))
    : 0;
  // Legacy stored progress carried only `stepIndex` (the resume
  // target): current defaults to it. A current beyond the furthest
  // step is clamped back on parse (see `resolveProgress`).
  const currentStepIndex = typeof p.currentStepIndex === 'number' && Number.isFinite(p.currentStepIndex)
    ? Math.min(stepIndex, Math.max(0, Math.trunc(p.currentStepIndex)))
    : stepIndex;
  const progress: SetupProgress = {
    stepIndex,
    currentStepIndex,
    recipeId: typeof p.recipeId === 'string' ? p.recipeId : null,
    appliedRecipeId: typeof p.appliedRecipeId === 'string' ? p.appliedRecipeId : null,
    keyProvider: typeof p.keyProvider === 'string' ? p.keyProvider : null,
    keyFingerprint: typeof p.keyFingerprint === 'string' ? p.keyFingerprint : null,
    testedProviders: strArray(p.testedProviders),
    collapsedSections: strArray(p.collapsedSections),
    done: p.done === true,
  };
  return resolveProgress(progress);
}

/**
 * Enforce the progress invariant: `stepIndex` (furthest reached,
 * durable resume target) and `currentStepIndex` (viewed step) are
 * clamped into the step order, and current never exceeds furthest.
 * Every progress write routes through here so revisit navigation can
 * move the viewed step freely without ever rewinding the resume
 * target — and a corrupt/hand-edited store can never strand the
 * wizard on a phantom step.
 */
export function resolveProgress(progress: SetupProgress): SetupProgress {
  const last = SETUP_STEP_ORDER.length - 1;
  const clamp = (n: number): number =>
    Math.min(last, Math.max(0, Math.trunc(Number.isFinite(n) ? n : 0)));
  const stepIndex = clamp(progress.stepIndex);
  const currentStepIndex = Math.min(stepIndex, clamp(progress.currentStepIndex));
  if (stepIndex === progress.stepIndex && currentStepIndex === progress.currentStepIndex) {
    return progress;
  }
  return { ...progress, stepIndex, currentStepIndex };
}

export function serializeProgress(progress: SetupProgress): string {
  return JSON.stringify(progress);
}

/**
 * Deep-link view jump (M12-01): present `stepId` as the viewed step
 * (e.g. TokenEconomizer → Setup > Agent plugins) without wiping any
 * durable answer. The furthest-reached step (`stepIndex`, the resume
 * target) grows to reach the jumped-to step when it sits ahead — the
 * `resolveProgress` invariant (`current <= furthest`) would otherwise
 * clamp the view straight back — and never rewinds when the jump goes
 * backwards. Every other field (recipe, key, tested, collapsed) is
 * carried through untouched.
 */
export function viewProgressAtStep(progress: SetupProgress, stepId: SetupStepId): SetupProgress {
  const index = SETUP_STEP_ORDER.indexOf(stepId);
  if (index < 0) return resolveProgress(progress);
  return resolveProgress({
    ...progress,
    currentStepIndex: index,
    stepIndex: Math.max(progress.stepIndex, index),
  });
}

/**
 * Per-step display state for the sticky wizard nav: steps before the
 * current one are done (or skipped when in `skipped`), the current
 * step is current, the rest are todo. `skipped` carries step ids the
 * user passed with "Skip for now".
 */
export function setupStepStates(
  currentIndex: number,
  skipped: ReadonlySet<SetupStepId>,
  done: boolean,
): Array<{ id: SetupStepId; label: string; state: StepState }> {
  return SETUP_STEP_ORDER.map((id, i) => {
    let state: StepState;
    if (done || i < currentIndex) state = skipped.has(id) ? 'skipped' : 'done';
    else if (i === currentIndex) state = 'current';
    else state = skipped.has(id) ? 'skipped' : 'todo';
    return { id, label: SETUP_STEP_LABELS[id], state };
  });
}

/**
 * The step ids actually rendered: the Key step always renders (its
 * no-key-needed state is part of the flow), so this is the constant
 * order — kept as a function so the nav and the body share one rule.
 */
export function wizardSteps(): readonly SetupStepId[] {
  return SETUP_STEP_ORDER;
}

/** Next step index after `index`, clamped to the last step. */
export function nextStepIndex(index: number): number {
  return Math.min(SETUP_STEP_ORDER.length - 1, index + 1);
}

/** Whether every step at or before `index` is complete enough to proceed. */
export function canLeaveStep(_index: number): boolean {
  // Any step may be left via Continue or Skip — the wizard never traps
  // the user; incomplete steps simply stay resumable.
  return true;
}

/**
 * Whether an async recipe response is still current. Recipe detail
 * and plan requests are keyed by the recipe id they were issued for;
 * if the user has since selected a different recipe, the late
 * response MUST be dropped — it must never restore the prior
 * selection as `progress.recipeId` nor offer that recipe's plan for
 * Apply. The container checks this against the live selection
 * before applying any response.
 */
export function isCurrentSelection(requestedId: string, selectedId: string | null): boolean {
  return selectedId !== null && requestedId === selectedId;
}

/** Append a provider id to the tested list (deduped, order-stable). */
export function recordTested(progress: SetupProgress, providerId: string): SetupProgress {
  if (progress.testedProviders.includes(providerId)) return progress;
  return { ...progress, testedProviders: [...progress.testedProviders, providerId] };
}

/** Failure heading shared by the wizard/hub panels (mirrors plugins-view). */
export function failureHeading(failure: FailureState): string {
  switch (failure.kind) {
    case 'unreachable': return 'Controller unreachable';
    case 'not-admitted': return 'Not admitted';
    case 'empty': return 'Empty';
    case 'error': return 'Request failed';
  }
}

// --- Install profile step (R-Q05) ---------------------------------------

/** The five install profiles offered during first-run setup (Essential default). */
export interface SetupProfileSummary {
  id: string;
  name: string;
  description: string;
  requiresLearningRuntime: boolean;
  packCount: number;
}

export const SETUP_PROFILES: readonly SetupProfileSummary[] = [
  { id: 'essential', name: 'Essential', description: 'Core only: controller, CLI/TUI/Web UI, store, policy and pack services. No packs, models or runtime.', requiresLearningRuntime: false, packCount: 0 },
  { id: 'student', name: 'Student', description: 'Essential plus the optional learning runtime and selected starter challenge and mission packs.', requiresLearningRuntime: true, packCount: 0 },
  { id: 'professional', name: 'Professional', description: 'Essential plus selected engineering adapters; no course packs.', requiresLearningRuntime: false, packCount: 0 },
  { id: 'educator', name: 'Educator', description: 'Essential plus selected authoring, assessment and curriculum packs.', requiresLearningRuntime: false, packCount: 0 },
  { id: 'custom', name: 'Custom', description: 'An explicit per-pack selection with previewed permission, size and dependency effects.', requiresLearningRuntime: false, packCount: 0 },
];

export const PROFILE_IDS: readonly string[] = SETUP_PROFILES.map((p) => p.id);
export const SETUP_PROFILE_IDS: readonly string[] = PROFILE_IDS;
export const DEFAULT_PROFILE_ID = 'essential';

/** `label: detail`, without repeating the verdict when the detail already opens with it. */
export function verdictText(label: string, detail: string): string {
  const word = label.split(' ')[0]!;
  return detail.startsWith(`${word} `) ? `${detail}${label.slice(word.length)}` : `${label}: ${detail}`;
}

// --- Free models setup step (free-model-router 7.4) -----------------------

/** The free router's status and top sources for the Setup "Free models" step. */
export interface FreeModelsStepResult {
  available: boolean;
  kilo: RouterSourceRow | null;
  top: RouterSourceRow[];
  readyCount: number;
}

export function freeModelsStep(api: RouterSourcesApi | null, now: number): FreeModelsStepResult {
  if (api === null) return { available: false, kilo: null, top: [], readyCount: 0 };
  const rows = routerRows(api, now);
  const kiloRow = rows.find((r) => r.id === 'kilo');
  const kilo = kiloRow !== undefined && kiloRow.action === 'consent' ? kiloRow : null;
  const nonKilo = rows.filter((r) => r.id !== 'kilo');
  const okFirst = [...nonKilo].sort((a, b) => (b.statusTone === 'ok' ? 1 : 0) - (a.statusTone === 'ok' ? 1 : 0));
  const top = okFirst.slice(0, 4);
  const readyCount = rows.filter((r) => r.statusTone === 'ok').length;
  return { available: true, kilo, top, readyCount };
}

/** Router routes a worker may run on (free-model-router 7.7). */
export const ROUTER_RUNNERS = ['devweft/auto', 'devweft/coding'] as const;

/** Whether `allowedRunners` already lets workers use the free router. */
export function routerRunnersAllowed(allowed: readonly string[]): boolean {
  return ROUTER_RUNNERS.every((r) => allowed.includes(r));
}

/** `allowedRunners` with the router routes added; keeps every existing entry and order. */
export function withRouterRunners(allowed: readonly string[]): string[] {
  return [...allowed, ...ROUTER_RUNNERS.filter((r) => !allowed.includes(r))];
}
