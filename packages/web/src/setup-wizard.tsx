// Setup wizard container (M10-03, DW-003/DW-006; ADR-041/042): owns
// fetches, single-flight guards, skipped-step state and localStorage
// progress; renders the pure `SetupWizardView`. Every write goes
// through the existing /v1 routes with the session cookie; write
// controls render only with `local` scope (presentation gate — the
// server stays authoritative). The typed secret is read from the form
// field, sent once via `addVaultKey`, and never stored in state or
// progress — only the returned last-4 fingerprint survives.
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  addVaultKey,
  applyRecipe,
  getDiscovery,
  getJsonShared,
  sendJson,
  getRecipe,
  getRolesPreview,
  installAgentPlugin,
  listAgentPlugins,
  listRecipes,
  planRecipe,
  refreshDiscovery,
  sessionScopes,
  testProvider,
  type AgentPluginInstallResult,
  type AgentPluginOffer,
  type ConnectionTestResult,
  type DiscoveryReport,
  type RecipePlan,
} from './api.ts';
import { routerRunnersAllowed, withRouterRunners, type Recipe, type RecipeSummary, type RolesPreview } from './setup-model.ts';
import { SetupWizardView } from './setup-view.ts';
import type { RouterSourcesApi } from './router-model.ts';
import {
  SETUP_STEP_ORDER,
  defaultProgress,
  isCurrentSelection,
  nextStepIndex,
  pluginInstallBody,
  providerTestBody,
  recordTested,
  recipeApplyBody,
  resolveProgress,
  vaultKeyBody,
  viewProgressAtStep,
  SETUP_PROFILES,
  type SetupProgress,
  type SetupStepId,
  type SetupProfileSummary,
  type StepState,
} from './setup-model.ts';
import { canApprove } from './scope.ts';
import type { FailureState } from './failure.ts';
import { loadProgress, saveProgress, clearProgress } from './setup-progress.ts';

export interface SetupWizardProps {
  /** Navigate to the Vault section (hub/key-step link). */
  onOpenVault: () => void;
  /** Toast/notice sink (shell toasts). */
  onNotice: (text: string) => void;
  /**
   * Deep-link target step (M12-01): when set, the wizard opens
   * viewed on this step. The jump preserves every durable answer —
   * see `viewProgressAtStep` in setup-model.ts.
   */
  initialStep?: SetupStepId | undefined;
  /**
   * Fired once on mount when `initialStep` was supplied, so App can
   * spend the deep-link request (M12-01) and later remounts resume
   * at the durable progress step.
   */
  onMounted?: (() => void) | undefined;
}

function stepAt(index: number): SetupStepId {
  return SETUP_STEP_ORDER[Math.min(SETUP_STEP_ORDER.length - 1, Math.max(0, index))]!;
}

export function SetupWizard({ onOpenVault, onNotice, initialStep, onMounted }: SetupWizardProps) {
  // Deep-link jump (M12-01): a requested `initialStep` opens the
  // wizard viewed on that step with every durable answer intact —
  // `viewProgressAtStep` never clears recipe/key/tested progress.
  // The jumped progress is persisted immediately so a reload resumes
  // on the linked step (re-running the initializer under StrictMode
  // re-saves the identical value, which is harmless).
  const [progress, setProgressState] = useState<SetupProgress>(() => {
    const loaded = loadProgress();
    if (!initialStep) return loaded;
    const jumped = viewProgressAtStep(loaded, initialStep);
    saveProgress(jumped);
    return jumped;
  });
  // Spend the deep-link request once (M12-01): App clears it so a
  // later remount resumes at the durable step, not the linked one.
  useEffect(() => {
    if (initialStep) onMounted?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Live mirror of the selected recipe id, updated synchronously on
  // every selection change so in-flight fetch callbacks can check
  // currency against the CURRENT selection (React state alone lags a
  // render — see `isCurrentSelection`).
  // Seeded from restored progress: otherwise a plan for the restored recipe is dropped as stale.
  const selectedRecipeRef = useRef<string | null>(progress.recipeId);
  const [skipped, setSkipped] = useState<ReadonlySet<SetupStepId>>(new Set());
  const [canWrite, setCanWrite] = useState(false);
  const [discovery, setDiscovery] = useState<DiscoveryReport | null>(null);
  const [discoveryFailure, setDiscoveryFailure] = useState<FailureState | null>(null);
  const [discoveryLoading, setDiscoveryLoading] = useState(true);
  const [recipes, setRecipes] = useState<RecipeSummary[] | null>(null);
  const [recipesFailure, setRecipesFailure] = useState<FailureState | null>(null);
  const [recipeDetail, setRecipeDetail] = useState<Recipe | null>(null);
  const [plan, setPlan] = useState<RecipePlan | null>(null);
  const [planFailure, setPlanFailure] = useState<FailureState | null>(null);
  const [planLoading, setPlanLoading] = useState(false);
  const [confirmingApply, setConfirmingApply] = useState(false);
  const [confirmOverlay, setConfirmOverlay] = useState(false);
  const [applyFailure, setApplyFailure] = useState<FailureState | null>(null);
  const [applied, setApplied] = useState(false);
  const [keyGatewayId, setKeyGatewayId] = useState<string | null>(null);
  const [savedFingerprint, setSavedFingerprint] = useState<string | null>(null);
  const [keyFailure, setKeyFailure] = useState<FailureState | null>(null);
  const [keySucceeded, setKeySucceeded] = useState(false);
  const [savedKeyId, setSavedKeyId] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<Record<string, ConnectionTestResult>>({});
  const [testFailures, setTestFailures] = useState<Record<string, FailureState>>({});
  const [testingId, setTestingId] = useState<string | null>(null);
  const [plugins, setPlugins] = useState<AgentPluginOffer[] | null>(null);
  const [pluginsFailure, setPluginsFailure] = useState<FailureState | null>(null);
  const [confirmingInstall, setConfirmingInstall] = useState<{ pluginId: string; agent: string } | null>(null);
  const [installResult, setInstallResult] = useState<AgentPluginInstallResult | null>(null);
  const [installFailure, setInstallFailure] = useState<FailureState | null>(null);
  const [preview, setPreview] = useState<RolesPreview | null>(null);
  const [previewFailure, setPreviewFailure] = useState<FailureState | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [setupProfiles, setSetupProfiles] = useState<ReadonlyArray<SetupProfileSummary>>(SETUP_PROFILES);
  const [selectedSetupProfileId, setSelectedSetupProfileId] = useState<string | null>('essential');
  const [setupProfilePlan, setSetupProfilePlan] = useState<any>(null);
  const [setupProfilePlanLoading, setSetupProfilePlanLoading] = useState(false);
  const [confirmingSetupProfileApply, setConfirmingSetupProfileApply] = useState(false);
  const [setupProfileApplyFailure, setSetupProfileApplyFailure] = useState<FailureState | null>(null);
  const [appliedSetupProfileId, setAppliedSetupProfileId] = useState<string | null>(null);
  const inFlightRef = useRef<Set<string>>(new Set());

  const setProgress = useCallback((next: SetupProgress | ((p: SetupProgress) => SetupProgress)) => {
    setProgressState((prev) => {
      const value = resolveProgress(typeof next === 'function' ? next(prev) : next);
      selectedRecipeRef.current = value.recipeId;
      saveProgress(value);
      return value;
    });
  }, []);

  const say = useCallback((text: string) => {
    setNotice(text);
    onNotice(text);
  }, [onNotice]);

  // The viewed step is `currentStepIndex`; `stepIndex` stays the
  // durable furthest-reached resume target. Revisiting an earlier
  // step moves only the viewed step (see `goToStep`).
  const step = stepAt(progress.currentStepIndex);

  // Scope gate (presentation): cookie sessions are local today.
  useEffect(() => {
    void sessionScopes().then((scopes) => setCanWrite(canApprove(scopes) && scopes.includes('local')));
  }, []);

  const loadDiscovery = useCallback(async () => {
    setDiscoveryLoading(true);
    const result = await getDiscovery();
    setDiscoveryLoading(false);
    if (result.ok) {
      setDiscovery(result.value);
      setDiscoveryFailure(null);
    } else {
      setDiscoveryFailure(result.failure);
    }
  }, []);

  useEffect(() => { void loadDiscovery(); }, [loadDiscovery]);

  // Free models step (free-model-router 7.4): read-only here; the Free router page owns the dialogs.
  const [freeRouter, setFreeRouter] = useState<RouterSourcesApi | null>(null);
  useEffect(() => {
    if (step !== 'free') return;
    void getJsonShared('/v1/router/sources').then((r) => setFreeRouter(r.ok ? (r.value as RouterSourcesApi) : null));
    void getJsonShared('/v1/config').then((r) => {
      const v = r.ok ? (r.value as { values?: { allowedRunners?: unknown } }).values?.allowedRunners : undefined;
      setAllowedRunners(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : null);
    });
  }, [step]);
  const [allowedRunners, setAllowedRunners] = useState<string[] | null>(null);
  const allowRouterWorkers = async (): Promise<void> => {
    if (allowedRunners === null) return;
    const next = withRouterRunners(allowedRunners);
    const r = await sendJson('/v1/config/allowedRunners', 'PUT', { value: next });
    if (r.ok) setAllowedRunners(next);
    else setNotice(r.serverMessage ?? 'Could not allow the free router for workers.');
  };
  const openFreeRouter = (): void => { window.location.hash = '#/connections/free-router'; };

  const loadSetupProfiles = useCallback(async () => {
    try {
      const res = await fetch('/v1/packs/profiles', { credentials: 'same-origin', headers: { accept: 'application/json' } });
      if (!res.ok) return;
      const data = (await res.json()) as { profiles?: Array<{ id: string; name: string; description?: string; requiresLearningRuntime?: boolean; packIds?: string[] }>; appliedProfileId?: string };
      if (Array.isArray(data.profiles)) {
        setSetupProfiles(data.profiles.map((p) => ({
          id: p.id,
          name: p.name,
          description: p.description ?? '',
          requiresLearningRuntime: p.requiresLearningRuntime === true,
          packCount: Array.isArray(p.packIds) ? p.packIds.length : 0,
        })));
      }
      if (typeof data.appliedProfileId === 'string') setAppliedSetupProfileId(data.appliedProfileId);
    } catch {
      // keep defaults
    }
  }, []);

  useEffect(() => {
    if (step !== 'profile' && step !== 'profiles') return;
    void loadSetupProfiles();
  }, [step, loadSetupProfiles]);

  const doPlanProfile = useCallback(async (id: string) => {
    setSetupProfilePlanLoading(true);
    setSetupProfileApplyFailure(null);
    try {
      const res = await fetch('/v1/packs/profiles/plan', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ id }) });
      const data = (await res.json().catch(() => null)) as { plan?: any; error?: { message?: string } } | null;
      if (!res.ok) throw new Error(data?.error?.message ?? `request failed (${res.status})`);
      setSetupProfilePlan(data?.plan ?? null);
    } catch (err) {
      setSetupProfileApplyFailure({ kind: 'error', message: err instanceof Error ? err.message : String(err) } as FailureState);
    } finally {
      setSetupProfilePlanLoading(false);
    }
  }, []);

  const doApplyProfile = useCallback(async () => {
    if (!setupProfilePlan) return;
    setSetupProfilePlanLoading(true);
    setSetupProfileApplyFailure(null);
    try {
      const res = await fetch('/v1/packs/profiles/apply', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ id: setupProfilePlan.profileId, approved: true }) });
      const data = (await res.json().catch(() => null)) as { result?: { appliedProfileId?: string; added?: unknown[]; removed?: unknown[]; skippedRemovals?: unknown[] }; error?: { message?: string } } | null;
      if (!res.ok) {
        throw new Error(data?.error?.message ?? `request failed (${res.status})`);
      }
      const appliedId = data?.result?.appliedProfileId ?? setupProfilePlan.profileId;
      setAppliedSetupProfileId(appliedId);
      const addedCount = Array.isArray(data?.result?.added) ? data!.result!.added!.length : 0;
      const removedCount = Array.isArray(data?.result?.removed) ? data!.result!.removed!.length : 0;
      const skippedCount = Array.isArray(data?.result?.skippedRemovals) ? data!.result!.skippedRemovals!.length : 0;
      setNotice(`Applied profile ${setupProfilePlan.profileName} (${addedCount} added, ${removedCount} removed${skippedCount > 0 ? `, ${skippedCount} removal(s) skipped` : ''}).`);
      setConfirmingSetupProfileApply(false);
      setSetupProfilePlan(null);
    } catch (err) {
      setSetupProfileApplyFailure({ kind: 'error', message: err instanceof Error ? err.message : String(err) } as FailureState);
    } finally {
      setSetupProfilePlanLoading(false);
    }
  }, [setupProfilePlan]);

  // Retry clears the cached null so the lazy effect below refetches (3.11).
  const retryRecipes = useCallback((): void => {
    setRecipes(null);
    setRecipesFailure(null);
  }, []);
  const retryPlugins = useCallback((): void => {
    setPlugins(null);
    setPluginsFailure(null);
  }, []);

  // Lazy per-step loads (recipes/plugins/preview fetch when their step opens).
  useEffect(() => {
    if (step !== 'recipe' || recipes !== null) return;
    void (async () => {
      const result = await listRecipes();
      if (result.ok) {
        setRecipes(result.value.rows);
        setRecipesFailure(null);
      } else setRecipesFailure(result.failure);
    })();
  }, [step, recipes]);

  useEffect(() => {
    if (step !== 'plugins' || plugins !== null) return;
    void (async () => {
      const result = await listAgentPlugins();
      if (result.ok) {
        setPlugins(result.value);
        setPluginsFailure(null);
      } else setPluginsFailure(result.failure);
    })();
  }, [step, plugins]);

  const loadPreview = useCallback(async () => {
    setPreviewLoading(true);
    const result = await getRolesPreview();
    setPreviewLoading(false);
    if (result.ok) {
      setPreview(result.value);
      setPreviewFailure(null);
    } else setPreviewFailure(result.failure);
  }, []);

  useEffect(() => {
    if (step === 'done') void loadPreview();
  }, [step, loadPreview]);

  const goToStep = useCallback((id: SetupStepId) => {
    const index = SETUP_STEP_ORDER.indexOf(id);
    // Revisit freely: moving the VIEWED step never rewinds the
    // durable furthest step (`stepIndex`, the resume target) —
    // `resolveProgress` clamps current <= furthest on this write.
    // (The earlier `Math.max(p.stepIndex, index)` form pinned the
    // view at the furthest step, so an enabled earlier step did
    // nothing when clicked.)
    // Forward jumps (web-visual-polish): every step is optional, so a
    // later step opens too; unvisited steps in between count as skipped.
    if (index > progress.stepIndex) {
      setSkipped((prev) => {
        const next = new Set(prev);
        for (let i = progress.stepIndex; i < index; i += 1) next.add(SETUP_STEP_ORDER[i]!);
        return next;
      });
    }
    setProgress((p) => viewProgressAtStep(p, id));
    setConfirmingApply(false);
    setConfirmingInstall(null);
  }, [progress.stepIndex, setProgress]);

  const advance = useCallback((markSkipped: boolean) => {
    setSkipped((prev) => {
      const next = new Set(prev);
      if (markSkipped) next.add(step);
      else next.delete(step);
      return next;
    });
    // Advance from the VIEWED step; the furthest step only grows.
    setProgress((p) => {
      const viewed = p.currentStepIndex;
      const atLast = viewed >= SETUP_STEP_ORDER.length - 1;
      return {
        ...p,
        currentStepIndex: nextStepIndex(viewed),
        stepIndex: Math.max(p.stepIndex, nextStepIndex(viewed)),
        done: atLast ? true : p.done,
      };
    });
    setConfirmingApply(false);
    setConfirmingInstall(null);
  }, [step, setProgress]);

  const startOver = useCallback(() => {
    // Drop the currency mirror too, so any in-flight recipe response
    // is stale on arrival and cannot resurrect the cleared selection.
    selectedRecipeRef.current = null;
    clearProgress();
    setProgressState(defaultProgress());
    saveProgress(defaultProgress());
    setSkipped(new Set());
    setPlan(null);
    setRecipeDetail(null);
    setConfirmingApply(false);
    setConfirmingInstall(null);
    setSavedFingerprint(null);
    setKeySucceeded(false);
    setApplied(false);
    setNotice(null);
  }, []);

  const rescan = useCallback(async () => {
    setDiscoveryLoading(true);
    setDiscoveryFailure(null);
    const result = await refreshDiscovery();
    setDiscoveryLoading(false);
    if (result.ok) {
      setDiscovery(result.value);
      say('Detection refreshed.');
    } else {
      setDiscoveryFailure(result.failure);
    }
  }, [say]);

  const selectRecipe = useCallback(async (id: string) => {
    // Currency is recorded synchronously BEFORE any await, so a late
    // response for a prior selection can be dropped on arrival.
    selectedRecipeRef.current = id;
    setProgress((p) => ({ ...p, recipeId: id }));
    setPlan(null);
    setPlanFailure(null);
    setApplied(false);
    setConfirmingApply(false);
    const result = await getRecipe(id);
    if (result.ok && isCurrentSelection(id, selectedRecipeRef.current)) {
      setRecipeDetail(result.value);
    }
  }, [setProgress]);

  // A recipe restored from saved progress needs its detail fetched once.
  useEffect(() => {
    const id = progress.recipeId;
    if (id === null || recipeDetail !== null) return;
    let live = true;
    void getRecipe(id).then((r) => { if (live && r.ok && isCurrentSelection(id, selectedRecipeRef.current)) setRecipeDetail(r.value); });
    return () => { live = false; };
  }, [progress.recipeId, recipeDetail]);

  const doPlan = useCallback(async (id: string) => {
    if (inFlightRef.current.has(`plan:${id}`)) return;
    inFlightRef.current.add(`plan:${id}`);
    setPlanLoading(true);
    setPlanFailure(null);
    try {
      const result = await planRecipe(id);
      // Stale-response guard: the user may have picked another recipe
      // while this plan was computing. A late plan for the prior
      // selection is dropped — it must never restore that recipe as
      // the selection nor offer its plan for Apply.
      if (result.ok) {
        if (isCurrentSelection(id, selectedRecipeRef.current)) {
          setPlan(result.value);
          setProgress((p) => ({ ...p, recipeId: id }));
        }
      } else if (isCurrentSelection(id, selectedRecipeRef.current)) {
        setPlanFailure(result.failure);
      }
    } finally {
      inFlightRef.current.delete(`plan:${id}`);
      setPlanLoading(false);
    }
  }, [setProgress]);

  const doApply = useCallback(async () => {
    if (!plan || inFlightRef.current.has('apply')) return;
    inFlightRef.current.add('apply');
    setPlanLoading(true);
    setApplyFailure(null);
    try {
      const result = await applyRecipe(plan.recipeId, recipeApplyBody(plan, confirmOverlay));
      if (result.ok) {
        setApplied(true);
        setConfirmingApply(false);
        setProgress((p) => ({ ...p, appliedRecipeId: plan.recipeId, recipeId: plan.recipeId }));
        say(`Recipe ${plan.recipeId} applied.`);
        void loadPreview();
      } else {
        setApplyFailure(result.failure);
      }
    } finally {
      inFlightRef.current.delete('apply');
      setPlanLoading(false);
    }
  }, [plan, confirmOverlay, say, loadPreview, setProgress]);

  const doSaveKey = useCallback(async (secret: string) => {
    const gatewayId = keyGatewayId ?? discovery?.gateways.find((g) => g.authRequired === true)?.id;
    if (!gatewayId || inFlightRef.current.has('key')) return;
    inFlightRef.current.add('key');
    setKeyFailure(null);
    try {
      const gateway = discovery?.gateways.find((g) => g.id === gatewayId);
      const label = gateway?.name ?? gatewayId;
      const result = await addVaultKey(vaultKeyBody(gatewayId, label, secret));
      if (result.ok) {
        setSavedFingerprint(result.value.fingerprint);
        setSavedKeyId(result.value.id);
        setKeySucceeded(true);
        setProgress((p) => ({ ...p, keyProvider: gatewayId, keyFingerprint: result.value.fingerprint }));
        say(`Key saved for ${label} (${result.value.fingerprint}).`);
      } else {
        setKeyFailure(result.failure);
        setKeySucceeded(false);
      }
    } finally {
      inFlightRef.current.delete('key');
    }
  }, [keyGatewayId, discovery, say, setProgress]);

  const doTest = useCallback(async (providerId: string) => {
    if (inFlightRef.current.has(`test:${providerId}`)) return;
    inFlightRef.current.add(`test:${providerId}`);
    setTestingId(providerId);
    setTestFailures((prev) => {
      const next = { ...prev };
      delete next[providerId];
      return next;
    });
    try {
      const result = await testProvider(providerId, providerTestBody(savedKeyId ?? undefined));
      if (result.ok) {
        setTestResults((prev) => ({ ...prev, [providerId]: result.value }));
        if (result.value.ok) setProgress((p) => recordTested(p, providerId));
      } else {
        setTestFailures((prev) => ({ ...prev, [providerId]: result.failure }));
      }
    } finally {
      inFlightRef.current.delete(`test:${providerId}`);
      setTestingId(null);
    }
  }, [savedKeyId, setProgress]);

  const doConfirmInstall = useCallback(async () => {
    if (!confirmingInstall || inFlightRef.current.has('install')) return;
    inFlightRef.current.add('install');
    setInstallFailure(null);
    try {
      const result = await installAgentPlugin(
        confirmingInstall.pluginId,
        pluginInstallBody(confirmingInstall.agent),
      );
      if (result.ok) {
        setInstallResult(result.value);
        say(result.value.detail);
        // Refresh offers so installed state re-reads from the server.
        const refreshed = await listAgentPlugins();
        if (refreshed.ok) setPlugins(refreshed.value);
      } else {
        setInstallFailure(result.failure);
      }
      setConfirmingInstall(null);
    } finally {
      inFlightRef.current.delete('install');
    }
  }, [confirmingInstall, say]);

  // Focus the wizard heading when the step changes (keyboard users land
  // on the new step, not on the consumed Continue button) — the sticky
  // nav plus footer keep full keyboard parity.
  const headingRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    headingRef.current?.querySelector<HTMLElement>('[data-setup-heading]')?.focus();
  }, [step]);

  const stepStateOf = (s: StepState): StepState => s;

  return (
    <div ref={headingRef} data-setup-step={step} data-step-state={stepStateOf('current')}>
      <SetupWizardView
        step={step}
        progress={progress}
        skipped={skipped}
        canWrite={canWrite}
        discovery={discovery}
        discoveryFailure={discoveryFailure}
        discoveryLoading={discoveryLoading}
        recipes={recipes}
        recipesFailure={recipesFailure}
        selectedRecipeId={progress.recipeId}
        recipeDetail={recipeDetail}
        plan={plan}
        planFailure={planFailure}
        planLoading={planLoading}
        keyGatewayId={keyGatewayId}
        savedFingerprint={savedFingerprint ?? progress.keyFingerprint}
        keyFailure={keyFailure}
        keySucceeded={keySucceeded}
        testResults={testResults}
        testFailures={testFailures}
        testingId={testingId}
        plugins={plugins}
        pluginsFailure={pluginsFailure}
        confirmingInstall={confirmingInstall}
        installResult={installResult}
        installFailure={installFailure}
        preview={preview}
        previewFailure={previewFailure}
        previewLoading={previewLoading}
        freeRouter={freeRouter}
        onFreeRouterAction={openFreeRouter}
        onOpenFreeRouter={openFreeRouter}
        routerWorkersAllowed={allowedRunners === null ? null : routerRunnersAllowed(allowedRunners)}
        onAllowRouterWorkers={() => { void allowRouterWorkers(); }}
        confirmingApply={confirmingApply}
        confirmOverlay={confirmOverlay}
        applyFailure={applyFailure}
        applied={applied}
        notice={notice}
        onGoToStep={goToStep}
        onSkip={() => advance(true)}
        onContinue={() => advance(false)}
        onStartOver={startOver}
        onRescan={() => void rescan()}
        onToggleSection={(section) =>
          setProgress((p) => ({
            ...p,
            collapsedSections: p.collapsedSections.includes(section)
              ? p.collapsedSections.filter((s) => s !== section)
              : [...p.collapsedSections, section],
          }))}
        onSelectRecipe={(id) => void selectRecipe(id)}
        onPlanRecipe={(id) => void doPlan(id)}
        onBeginApply={() => { setConfirmOverlay(false); setConfirmingApply(true); }}
        onConfirmApply={() => void doApply()}
        onCancelApply={() => setConfirmingApply(false)}
        onConfirmOverlayChange={setConfirmOverlay}
        onSelectKeyGateway={setKeyGatewayId}
        onSaveKey={(secret) => void doSaveKey(secret)}
        onTestProvider={(id) => void doTest(id)}
        onBeginInstall={(pluginId, agent) => setConfirmingInstall({ pluginId, agent })}
        onConfirmInstall={() => void doConfirmInstall()}
        onCancelInstall={() => setConfirmingInstall(null)}
        onOpenVault={onOpenVault}
        onRetryRecipes={retryRecipes}
        onRetryPlugins={retryPlugins}
        onRetryPreview={() => void loadPreview()}
        profiles={setupProfiles}
        selectedProfileId={selectedSetupProfileId}
        profilePlan={setupProfilePlan}
        profilePlanLoading={setupProfilePlanLoading}
        confirmingProfileApply={confirmingSetupProfileApply}
        profileApplyFailure={setupProfileApplyFailure}
        appliedProfileId={appliedSetupProfileId}
        onSelectProfile={(id) => { setSelectedSetupProfileId(id); setSetupProfilePlan(null); }}
        onPlanProfile={(id) => void doPlanProfile(id)}
        onBeginApplyProfile={() => { setConfirmingSetupProfileApply(true); }}
        onConfirmApplyProfile={() => void doApplyProfile()}
        onCancelApplyProfile={() => setConfirmingSetupProfileApply(false)}
      />
    </div>
  );
}
