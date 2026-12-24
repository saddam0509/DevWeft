// Setup wizard markup (M10-03, DW-003/DW-006; ADR-041/042): pure
// JSX-free presentation like `plugins-view.ts`, so `node --test` can
// server-render every state. The container (`setup-wizard.tsx`) owns
// fetches, single-flight guards and progress persistence; this module
// renders props only. Every server-supplied string is a React text
// child (inert), the key field is type=password, and no secret is ever
// a prop — only the returned last-4 fingerprint.
import { roleReasonText } from './roles.ts';
import { tildePath } from './settings.ts';
import { absoluteTime, relativeTime } from './time.ts';
import { createElement, type ReactElement, type ReactNode } from 'react';
import type { FailureState } from './failure.ts';
import type { RouterSourceRow, RouterSourcesApi } from './router-model.ts';
import {
  SETUP_STEP_LABELS,
  failureHeading,
  formatPlanValue,
  gatewaysNeedingKey,
  planWritesOverlay,
  setupStepStates,
  testOutcome,
  type AgentPluginInstallResult,
  type AgentPluginOffer,
  type ConnectionTestResult,
  type DiscoveryReport,
  type RecipePlanChange,
  type Recipe,
  type RecipePlan,
  type RecipeSummary,
  type RolesPreview,
  type SetupProgress,
  type SetupStepId,
  type SetupProfileSummary,
} from './setup-model.ts';
import { freeModelsStep, wizardSteps, SETUP_PROFILES, verdictText } from './setup-model.ts';
import { StatusBadge } from './state-chip.ts';
import { btnClass } from './primitives-view.ts';
import { QualityStack } from './quality-stack.ts';
import { formatBytes } from './packs-view.ts';

export interface SetupWizardViewProps {
  step: SetupStepId;
  progress: SetupProgress;
  skipped: ReadonlySet<SetupStepId>;
  /** Wizard writes (rescan/plan/apply/key/test/install) need local scope. */
  canWrite: boolean;
  discovery: DiscoveryReport | null;
  discoveryFailure: FailureState | null;
  discoveryLoading: boolean;
  recipes: RecipeSummary[] | null;
  recipesFailure: FailureState | null;
  selectedRecipeId: string | null;
  recipeDetail: Recipe | null;
  plan: RecipePlan | null;
  planFailure: FailureState | null;
  planLoading: boolean;
  /** Gateway the user picked in the Key step (id), or null. */
  keyGatewayId: string | null;
  /** Last-4 fingerprint shown after a successful save; never the secret. */
  savedFingerprint: string | null;
  keyFailure: FailureState | null;
  keySucceeded: boolean;
  /** Provider test results by provider id (wizard key step + hub reuse). */
  testResults: Record<string, ConnectionTestResult>;
  testFailures: Record<string, FailureState>;
  testingId: string | null;
  plugins: AgentPluginOffer[] | null;
  pluginsFailure: FailureState | null;
  /** Install whose confirm dialog is open: { pluginId, agent }. */
  confirmingInstall: { pluginId: string; agent: string } | null;
  installResult: AgentPluginInstallResult | null;
  installFailure: FailureState | null;
  preview: RolesPreview | null;
  previewFailure: FailureState | null;
  previewLoading: boolean;
  /** Free router (free-model-router 7.4): null when the router is off. */
  freeRouter?: RouterSourcesApi | null;
  /** `now` clock for free-router step status. */
  now?: number;
  onFreeRouterAction?: (id: string, action: NonNullable<RouterSourceRow['action']>) => void;
  onOpenFreeRouter?: () => void;
  /** free-model-router 7.7: null while unknown; false shows the allow card. */
  routerWorkersAllowed?: boolean | null;
  onAllowRouterWorkers?: () => void;
  /** Profile step (R-Q05): list of five profiles; Essential is the default. */
  profiles?: ReadonlyArray<SetupProfileSummary> | null;
  selectedProfileId?: string | null;
  profilePlan?: {
    profileId: string;
    profileName: string;
    toAdd: Array<{ id: string; versions: string[]; measuredBytes: number | null; sharedWith?: string[] }>;
    toKeep: Array<{ id: string; versions: string[]; sharedWith: string[]; measuredBytes: number | null }>;
    missing: Array<{ id: string; reason: string }>;
    toRemove: Array<{ id: string; version: string; measuredBytes?: number | null; blockers: string[]; pinned?: boolean }>;
    blockers: string[];
    staging: { peakStagingBytes: number; reusedBytes?: number };
    runtime: { required: boolean; status: string; note: string };
    budget: { note: string };
  } | null;
  profilePlanLoading?: boolean;
  confirmingProfileApply?: boolean;
  confirmProfileOverlay?: boolean;
  profileApplyFailure?: FailureState | null;
  appliedProfileId?: string | null;
  profileApprovalRequired?: boolean;
  /** Recipe apply confirmation: plan summary + overlay checkbox. */
  confirmingApply: boolean;
  confirmOverlay: boolean;
  applyFailure: FailureState | null;
  applied: boolean;
  notice: string | null;
  onGoToStep: (step: SetupStepId) => void;
  onSkip: () => void;
  onContinue: () => void;
  onStartOver: () => void;
  onRescan: () => void;
  onToggleSection: (section: string) => void;
  onSelectRecipe: (id: string) => void;
  onPlanRecipe: (id: string) => void;
  onBeginApply: () => void;
  onConfirmApply: () => void;
  onCancelApply: () => void;
  onConfirmOverlayChange: (value: boolean) => void;
  onSelectKeyGateway: (id: string) => void;
  onSaveKey: (secret: string) => void;
  onTestProvider: (id: string) => void;
  onBeginInstall: (pluginId: string, agent: string) => void;
  onConfirmInstall: () => void;
  onCancelInstall: () => void;
  onOpenVault: () => void;
  /** Real refetches for the per-step failure panels (3.11) — never goToStep(current). */
  onRetryRecipes?: () => void;
  onRetryPlugins?: () => void;
  onRetryPreview?: () => void;
  onSelectProfile?: (id: string) => void;
  onPlanProfile?: (id: string) => void;
  onBeginApplyProfile?: () => void;
  onConfirmApplyProfile?: () => void;
  onCancelApplyProfile?: () => void;
  onConfirmProfileOverlayChange?: (value: boolean) => void;
}

const h = createElement;

function failureBlock(failure: FailureState, onRetry?: (() => void) | undefined, retryLabel = 'Retry'): ReactElement {
  const children: ReactNode[] = [
    h('h3', { key: 'h' }, failureHeading(failure)),
    h('p', { key: 'm' }, failure.message),
  ];
  if (failure.retryable && onRetry) {
    children.push(h('button', { key: 'r', type: 'button', className: btnClass('secondary'), onClick: onRetry }, retryLabel));
  }
  return h('div', { className: 'setup-failure', role: 'status' }, children);
}

function skeleton(label: string): ReactElement {
  return h(
    'div',
    { 'aria-hidden': 'true', className: 'setup-skeleton' },
    h('div', { className: 'skeleton skeleton-row' }),
    h('div', { className: 'skeleton skeleton-row' }),
    h('span', { className: 'sr-only', role: 'status' }, label),
  );
}

function stepNav(props: SetupWizardViewProps): ReactElement {
  const index = wizardSteps().indexOf(props.step);
  const states = setupStepStates(index, props.skipped, props.progress.done);
  const items = states.map((s) => {
    // Every step is optional (Skip exists on each), so every step is
    // reachable (web-visual-polish): earlier steps revisit, later steps
    // jump ahead. The current step is a plain label.
    return h(
      'li',
      { key: s.id },
      h(
        'button',
        {
          type: 'button',
          className: `setup-step-nav-item setup-step-nav-${s.state}`,
          'aria-current': s.state === 'current' ? 'step' : undefined,
          'aria-label': `${s.label} (${s.state})`,
          disabled: s.state === 'current',
          onClick: () => props.onGoToStep(s.id),
        },
        h('span', { className: `setup-step-state setup-step-${s.state}`, 'aria-hidden': 'true' },
          s.state === 'done' ? '✓' : s.state === 'skipped' ? '→' : s.state === 'current' ? '●' : '○'),
        ' ',
        s.label,
      ),
    );
  });
  return h(
    'nav',
    { className: 'setup-step-nav', 'aria-label': 'Setup progress' },
    h('ol', { className: 'setup-step-list' }, items),
  );
}

function stepFooter(props: SetupWizardViewProps, children: ReactNode[]): ReactElement {
  // The final Done step has nowhere to advance to — omit Skip/Continue
  // there instead of rendering dead controls (3.11).
  const isFinalStep = props.step === 'done';
  // WUX-30: Start over sits alone on the left; the forward actions end on the right with Continue last.
  const footerChildren: ReactNode[] = [
    h('button', { key: 'start', type: 'button', className: btnClass('ghost', 'setup-start-over'), onClick: props.onStartOver }, 'Start over'),
    ...children,
  ];
  if (!isFinalStep) {
    footerChildren.push(
      h('button', { key: 'skip', type: 'button', className: btnClass('secondary'), onClick: props.onSkip }, 'Skip for now'),
      h('button', { key: 'continue', type: 'button', className: btnClass('primary'), onClick: props.onContinue }, 'Continue'),
    );
  }
  return h(
    'div',
    { className: 'setup-step-footer' },
    footerChildren,
  );
}

/** "N models" plus a Show models disclosure — never a wall of ids (R-H19). */
function modelsCell(models: readonly string[]): ReactNode {
  if (models.length === 0) return h('span', { className: 'ov-muted' }, '—');
  return h('div', { className: 'setup-models' },
    h('span', null, `${models.length} model${models.length === 1 ? '' : 's'}`),
    h('details', null, h('summary', null, 'Show models'), h('p', { className: 'gp-path' }, models.join(', '))));
}

function table(cols: readonly string[], rows: ReactNode[]): ReactElement {
  return h('table', { className: 'gb-table setup-table' },
    h('thead', null, h('tr', null, cols.map((c, i) => h('th', { key: i, scope: 'col' }, c)))),
    h('tbody', null, rows));
}

function discoveryCards(props: SetupWizardViewProps): ReactNode[] {
  const report = props.discovery;
  if (!report) return [];
  const collapsed = new Set(props.progress.collapsedSections);
  const section = (
    key: string,
    title: string,
    body: ReactNode,
    toggleLabel: string,
  ): ReactElement => {
    const isCollapsed = collapsed.has(key);
    return h(
      'section',
      { key, className: 'setup-group', 'aria-labelledby': `setup-group-${key}` },
      h(
        'div',
        { className: 'setup-group-head' },
        h('h3', { id: `setup-group-${key}`, className: 'ov-label ov-caps' }, title),
        h(
          'button',
          {
            type: 'button',
            className: btnClass('ghost'),
            'aria-expanded': !isCollapsed,
            'aria-controls': `setup-group-body-${key}`,
            onClick: () => props.onToggleSection(key),
          },
          isCollapsed ? `Show ${toggleLabel}` : `Hide ${toggleLabel}`,
        ),
      ),
      isCollapsed
        ? null
        : h('div', { id: `setup-group-body-${key}`, className: 'tasks-table-wrap' }, body),
    );
  };

  const testButton = (id: string, name: string): ReactNode => props.canWrite
    ? h('button', {
        type: 'button',
        className: btnClass('ghost'),
        disabled: props.testingId === id,
        onClick: () => props.onTestProvider(id),
        'aria-label': props.testingId === id ? `Testing ${name}…` : `Test ${name}`,
      }, props.testingId === id ? 'Testing…' : `Test ${name}`)
    : null;
  const testLine = (id: string): ReactNode => {
    const result = props.testResults[id];
    const failure = props.testFailures[id];
    return [
      result ? h('p', { key: 'r', className: 'setup-test-result', role: 'status' }, verdictText(testOutcome(result).label, tildePath(result.detail))) : null,
      failure ? h('p', { key: 'f', className: 'setup-test-result', role: 'status' }, failure.message) : null,
    ];
  };

  const agentRows = report.agents.map((a) =>
    h('tr', { key: a.id },
      h('td', { 'data-label': 'Agent' }, a.name),
      h('td', { 'data-label': 'Version', className: 'task-id' }, a.installed ? (a.version ?? 'unknown') : '—'),
      h('td', { 'data-label': 'Path', className: 'gp-path' }, tildePath(a.path ?? '—')),
      h('td', { 'data-label': 'Status', className: a.installed ? (a.signedIn === false ? 'wait' : 'ok') : 'ov-muted' },
        a.installed ? (a.signedIn === true ? 'Signed in' : a.signedIn === false ? 'Not signed in' : 'Installed') : 'Not installed'),
      h('td', { 'data-label': 'Models' }, modelsCell(a.models)),
    ),
  );

  const gatewayRows = report.gateways.map((g) => {
    const needsKey = g.authRequired === true;
    return h('tr', { key: g.id },
      h('td', { 'data-label': 'Gateway' }, g.name),
      h('td', { 'data-label': 'URL', className: 'gp-path' }, g.url ?? '—'),
      h('td', { 'data-label': 'Status', className: needsKey ? 'wait' : g.reachable ? 'ok' : 'ov-muted' },
        needsKey ? 'Needs a key' : g.reachable ? 'Reachable' : 'Not reachable'),
      h('td', { 'data-label': 'Models' }, modelsCell(g.models)),
      h('td', { 'data-label': 'Test' }, testButton(g.id, g.name), testLine(g.id)),
    );
  });

  const localRows = report.localServers.map((s) => {
    const name = s.id === 'ollama' ? 'Ollama (local)' : s.id === 'lmstudio' ? 'LM Studio (local)' : s.id;
    return h('tr', { key: s.id },
      h('td', { 'data-label': 'Server' }, name),
      h('td', { 'data-label': 'URL', className: 'gp-path' }, s.url ?? '—'),
      h('td', { 'data-label': 'Status', className: s.reachable ? 'ok' : 'ov-muted' }, s.reachable ? 'Reachable' : 'Not reachable'),
      h('td', { 'data-label': 'Models' }, modelsCell(s.models.map((m) => m.id))),
      h('td', { 'data-label': 'Test' }, testButton(s.id, name), testLine(s.id)),
    );
  });

  return [
    section('agents', 'Agents detected', table(['Agent', 'Version', 'Path', 'Status', 'Models'], agentRows), 'agents'),
    // R-H01 gloss at point of use: what "gateway" means, here.
    section('gateways', 'Gateways on this machine — services that connect DevWeft to model providers', table(['Gateway', 'URL', 'Status', 'Models', 'Action'], gatewayRows), 'gateways'),
    section('local', 'Local model servers', table(['Server', 'URL', 'Status', 'Models', 'Action'], localRows), 'local servers'),
    h(
      'p',
      { key: 'device', className: 'ov-note' },
      `Device: ${report.device.cpuCores} cores · ${report.device.memoryGb} GB${report.device.gpu ? ` · ${report.device.gpu}` : ''} · recommended workers ${report.device.recommendedWorkers}. `,
      h('time', { dateTime: report.scannedAt, title: absoluteTime(report.scannedAt) }, `Scanned ${relativeTime(report.scannedAt)}.`),
    ),
  ];
}

function detectStep(props: SetupWizardViewProps): ReactElement {
  const children: ReactNode[] = [
    h(
      'div',
      { key: 'head', className: 'setup-step-head' },
      h('h2', { id: 'setup-heading' }, 'Detect what is on this machine'),
      props.canWrite
        ? h(
            'button',
            { className: 'btn btn-secondary',
              key: 'rescan',
              type: 'button',
              disabled: props.discoveryLoading,
              onClick: props.onRescan,
              'aria-label': props.discoveryLoading ? 'Rescanning…' : 'Rescan this machine',
            },
            props.discoveryLoading ? 'Rescanning…' : 'Rescan',
          )
        : null,
    ),
    h('p', { key: 'intro' }, 'DevWeft looks only on this machine (loopback). Nothing leaves your computer during detection.'),
    h('details', { key: 'terms' },
      h('summary', null, 'What do these terms mean?'),
      h('p', null, 'A gateway connects DevWeft to model providers. An overlay is your reviewed allow-list of models. A lease is a time-limited claim so only one worker runs a task at a time.')),
  ];
  if (props.discoveryFailure) {
    children.push(h('div', { key: 'fail' }, failureBlock(props.discoveryFailure, props.onRescan, 'Retry detection')));
  } else if (props.discoveryLoading && !props.discovery) {
    children.push(h('div', { key: 'load' }, skeleton('Loading detection results…')));
  } else if (!props.discovery) {
    children.push(
      h(
        'div',
        { key: 'empty', className: 'empty-state', role: 'status' },
        h('p', null, 'No detection results yet.'),
        h('p', { className: 'empty-hint' }, h('code', null, 'devweft serve')),
        h('p', { className: 'empty-hint' }, h('code', null, 'devweft setup detect --refresh')),
      ),
    );
  } else if (
    props.discovery.agents.every((a) => !a.installed)
    && props.discovery.gateways.every((g) => !g.reachable)
    && props.discovery.localServers.every((s) => !s.reachable)
  ) {
    children.push(
      h(
        'div',
        { key: 'none', className: 'empty-state', role: 'status' },
        h('p', null, 'Nothing was detected on this machine yet — no agent CLIs, gateways or local servers answered.'),
        h('p', { className: 'empty-hint' }, h('code', null, 'devweft setup detect --refresh')),
      ),
    );
    children.push(...discoveryCards(props));
  } else {
    children.push(...discoveryCards(props));
  }
  return h('section', { className: 'setup-step', 'aria-labelledby': 'setup-heading' }, ...children, stepFooter(props, []));
}

type RoleRow = { role?: unknown; rules?: { freeOnly?: unknown; requireToolCalls?: unknown } };
/** Roles diff in words: which roles become free-only / need tool calls (the raw JSON is unreadable). */
export function rolesChangeText(from: unknown, to: unknown): string {
  const rows = (v: unknown): RoleRow[] => (v !== null && typeof v === 'object' && Array.isArray((v as { assignments?: unknown }).assignments) ? (v as { assignments: RoleRow[] }).assignments : []);
  const before = new Map(rows(from).map((r) => [String(r.role), r]));
  const parts: string[] = [];
  const list = (names: string[]): string => (names.length === rows(to).length && names.length > 1 ? 'all roles' : names.join(', '));
  const changed = (key: 'freeOnly' | 'requireToolCalls', value: boolean): string[] =>
    rows(to).filter((r) => r.rules?.[key] === value && before.get(String(r.role))?.rules?.[key] !== value).map((r) => String(r.role));
  const free = changed('freeOnly', true);
  const tools = changed('requireToolCalls', true);
  if (free.length > 0) parts.push(`${list(free)}: free models only`);
  if (tools.length > 0) parts.push(`${list(tools)}: must support tool calls`);
  return parts.length > 0 ? parts.join(' · ') : 'role rules updated';
}

/** "free — source" only when the planned entry carries zero cost. */
function runnerCost(c: RecipePlanChange): string {
  const cost = (c.to as { cost?: { input?: number; output?: number } } | null)?.cost;
  const free = cost?.input === 0 && cost.output === 0;
  return `${free ? 'free' : 'unknown cost'} — ${c.runner?.source ?? 'no public source'}`;
}

function planView(props: SetupWizardViewProps): ReactElement | null {
  const plan = props.plan;
  if (!plan) return null;
  const writesOverlay = planWritesOverlay(plan);
  const changeRows = plan.changes.map((c, i) =>
    c.runner ? h(
      'li',
      { key: `change-${i}`, className: 'setup-plan-change setup-plan-overlay' },
      h('span', { className: 'setup-plan-kind' }, 'Runner'),
      ': ',
      h('code', null, c.key),
      ` (${runnerCost(c)})`,
    ) : h(
      'li',
      { key: `change-${i}`, className: `setup-plan-change setup-plan-${c.kind}` },
      h('span', { className: 'setup-plan-kind' }, c.kind === 'config' ? 'Config' : c.kind === 'roles' ? 'Roles' : 'Reviewed overlay'),
      ' ',
      h('code', null, c.key),
      ' ',
      ...(c.kind === 'roles'
        ? [h('span', { className: 'setup-plan-to' }, rolesChangeText(c.from, c.to))]
        : [h('span', { className: 'setup-plan-from' }, formatPlanValue(c.from)), ' → ', h('span', { className: 'setup-plan-to' }, formatPlanValue(c.to))]),
    ),
  );
  const missingRows = plan.missing.map((m, i) =>
    h(
      'li',
      { key: `missing-${i}`, className: 'setup-plan-missing' },
      h('span', { className: 'setup-plan-kind' }, `Missing ${m.kind}: ${m.id}`),
      ' — ',
      m.fix,
    ),
  );
  const children: ReactNode[] = [
    h('h3', { key: 'h3' }, `Plan for ${plan.recipeId}`),
    h('ul', { key: 'changes', className: 'setup-plan-list', 'aria-label': 'Planned changes' }, changeRows),
  ];
  if (missingRows.length > 0) {
    children.push(h('h4', { key: 'mh' }, 'Still missing'), h('ul', { key: 'missing', className: 'setup-plan-list' }, missingRows));
  }
  if (plan.unverifiedFree.length > 0) {
    children.push(
      h(
        'p',
        { key: 'unverified', className: 'note' },
        `Unverified free claims (treated as paid): ${plan.unverifiedFree.join(', ')}`,
      ),
    );
  }
  const hints = plan.hints ?? [];
  for (const [i, hint] of hints.entries()) {
    children.push(h('p', { key: `hint-${i}`, className: 'note' }, hint));
  }
  if (!props.canWrite) {
    children.push(h('p', { key: 'readonly', className: 'note' }, 'Your session is read-only — applying a recipe needs local scope. The plan above is shown for review only.'));
  } else if (props.applied) {
    children.push(h('p', { key: 'applied', role: 'status' }, `Recipe ${plan.recipeId} applied.`));
  } else if (props.confirmingApply) {
    const confirmChildren: ReactNode[] = [
      h(
        'p',
        { key: 'prompt' },
        `Apply recipe ${plan.recipeId}? ${plan.changes.length} change${plan.changes.length === 1 ? '' : 's'} will be written.`
          + (writesOverlay
            ? ' This also writes reviewed overlay entries — only if you tick the box below confirming you reviewed them.'
            : ' No reviewed overlay entries will be written.'),
      ),
    ];
    if (writesOverlay) {
      confirmChildren.push(
        h(
          'label',
          { key: 'ack', className: 'setup-confirm-overlay' },
          h('input', {
            type: 'checkbox',
            id: 'setup-confirm-overlay',
            checked: props.confirmOverlay,
            onChange: (e: { target: { checked: boolean } }) => props.onConfirmOverlayChange(e.target.checked),
          }),
          ' I reviewed these overlay entries and confirm writing them',
        ),
      );
    }
    confirmChildren.push(
      h('button', { key: 'confirm', type: 'button', className: btnClass('primary'), disabled: props.planLoading, onClick: props.onConfirmApply }, props.planLoading ? 'Applying…' : 'Confirm apply'),
      h('button', { className: 'btn btn-secondary', key: 'cancel', type: 'button', onClick: props.onCancelApply }, 'Cancel'),
    );
    children.push(h('div', { key: 'confirm', className: 'setup-confirm', role: 'group', 'aria-label': 'Confirm recipe apply' }, confirmChildren));
  } else {
    children.push(
      h(
        'button',
        { key: 'apply', type: 'button', className: btnClass('primary'), disabled: props.planLoading, onClick: props.onBeginApply, 'aria-label': `Apply recipe ${plan.recipeId}` },
        props.planLoading ? 'Applying…' : `Apply ${plan.recipeId}`,
      ),
    );
  }
  if (props.applyFailure) {
    children.push(h('div', { key: 'applyfail' }, failureBlock(props.applyFailure)));
  }
  return h('div', { className: 'setup-plan' }, children);
}

function recipeStep(props: SetupWizardViewProps): ReactElement {
  const children: ReactNode[] = [
    h('h2', { id: 'setup-heading' }, 'Pick a recipe'),
    h('p', { key: 'intro' }, 'A recipe is a ready-made setup. You see every change it would make before anything is written.'),
  ];
  if (props.recipesFailure) {
    children.push(h('div', { key: 'fail' }, failureBlock(props.recipesFailure, props.onRetryRecipes, 'Retry recipes')));
  } else if (props.recipes === null) {
    children.push(h('div', { key: 'load' }, skeleton('Loading recipes…')));
  } else if (props.recipes.length === 0) {
    children.push(
      h(
        'div',
        { key: 'empty', className: 'empty-state', role: 'status' },
        h('p', null, 'No recipes are available from the controller yet.'),
        h('p', { className: 'empty-hint' }, h('code', null, 'devweft recipe list')),
      ),
    );
  } else {
    const rows = props.recipes.map((r) =>
      h(
        'li',
        { key: r.id, className: 'setup-card' },
        h(
          'p',
          { className: 'setup-card-title' },
          h(
            'button',
            {
              type: 'button',
              className: 'link-quiet setup-recipe-pick',
              'aria-pressed': props.selectedRecipeId === r.id,
              'aria-label': `Select recipe ${r.name}`,
              onClick: () => props.onSelectRecipe(r.id),
            },
            r.name,
          ),
        ),
        h('p', { className: 'setup-card-meta' }, `${r.tagline} · ${r.audience} · ${r.costClass} · evidence ${r.evidenceDate}`),
        props.selectedRecipeId === r.id
          ? h(
              'button',
              { className: 'btn btn-secondary',
                type: 'button',
                disabled: props.planLoading || !props.canWrite,
                onClick: () => props.onPlanRecipe(r.id),
                'aria-label': `Preview plan for ${r.name}`,
              },
              props.planLoading ? 'Planning…' : `Preview plan`,
            )
          : null,
        props.selectedRecipeId === r.id && props.recipeDetail
          ? h('p', { className: 'setup-card-meta' }, props.recipeDetail.description)
          : null,
      ),
    );
    children.push(h('ul', { key: 'list', className: 'setup-cards' }, rows));
  }
  if (props.planLoading && !props.plan) {
    children.push(h('div', { key: 'planload' }, skeleton('Computing the recipe plan…')));
  }
  if (props.planFailure) {
    children.push(h('div', { key: 'planfail' }, failureBlock(props.planFailure)));
  }
  const plan = planView(props);
  if (plan) children.push(h('div', { key: 'plan' }, plan));
  return h('section', { className: 'setup-step', 'aria-labelledby': 'setup-heading' }, ...children, stepFooter(props, []));
}

function keyStep(props: SetupWizardViewProps): ReactElement {
  const children: ReactNode[] = [h('h2', { id: 'setup-heading' }, 'Add a key')];
  const report = props.discovery;
  const needing = report ? gatewaysNeedingKey(report) : [];
  if (needing.length === 0) {
    children.push(
      h(
        'div',
        { key: 'none', className: 'empty-state', role: 'status' },
        h('p', null, 'No gateway needs a key right now — everything detected is reachable without one.'),
        h('p', { className: 'empty-hint' }, h('code', null, 'devweft key add <provider>')),
      ),
    );
  } else {
    children.push(h('p', { key: 'intro' }, 'A gateway (a service that connects DevWeft to model providers) answered but needs a key. The key is stored by your operating system keychain and is never shown again — only its last 4 characters.'));
    const options = needing.map((g) =>
      h(
        'label',
        { key: g.id, className: 'setup-key-gateway' },
        h('input', {
          type: 'radio',
          name: 'setup-key-gateway',
          value: g.id,
          checked: props.keyGatewayId === g.id || (props.keyGatewayId === null && needing[0]?.id === g.id),
          onChange: () => props.onSelectKeyGateway(g.id),
        }),
        ` ${g.name}${g.url ? ` (${g.url})` : ''}`,
      ),
    );
    children.push(h('fieldset', { key: 'fs', className: 'setup-key-fieldset' }, h('legend', null, 'Gateway'), ...options));
    const selected = needing.find((g) => g.id === (props.keyGatewayId ?? needing[0]?.id)) ?? needing[0]!;
    children.push(
      h(
        'form',
        {
          key: 'form',
          className: 'setup-key-form',
          onSubmit: (e: { preventDefault: () => void; currentTarget: HTMLFormElement }) => {
            e.preventDefault();
            const input = e.currentTarget.querySelector<HTMLInputElement>('#setup-key-secret');
            const secret = input?.value ?? '';
            if (input) input.value = '';
            if (secret.trim() !== '') props.onSaveKey(secret);
          },
        },
        h('label', { htmlFor: 'setup-key-secret' }, `Key for ${selected.name}`),
        h('input', {
          id: 'setup-key-secret',
          name: 'secret',
          type: 'password',
          autoComplete: 'off',
          placeholder: 'Paste the provider key',
          'aria-describedby': 'setup-key-help',
        }),
        h('p', { key: 'help', id: 'setup-key-help', className: 'note' }, 'Sent once to this controller and stored in your OS keychain. Never shown again.'),
        props.canWrite
          ? h('button', { key: 'save', type: 'submit', className: btnClass('primary') }, `Save key for ${selected.name}`)
          : h('p', { key: 'readonly', className: 'note' }, 'Your session is read-only — saving a key needs local scope.'),
      ),
    );
    if (props.keyFailure) {
      children.push(h('div', { key: 'keyfail' }, failureBlock(props.keyFailure)));
    }
    if (props.savedFingerprint) {
      children.push(
        h(
          'p',
          { key: 'saved', role: 'status', className: 'setup-key-saved' },
          `Key saved for ${selected.name} (${props.savedFingerprint}).`,
        ),
      );
    }
    const testChildren: ReactNode[] = [
      h(
        'button',
        { className: 'btn btn-secondary',
          key: 'test',
          type: 'button',
          disabled: !props.canWrite || props.testingId === selected.id,
          onClick: () => props.onTestProvider(selected.id),
          'aria-label': `Test ${selected.name} connection`,
        },
        props.testingId === selected.id ? 'Testing…' : `Test ${selected.name}`,
      ),
    ];
    const result = props.testResults[selected.id];
    if (result) {
      const o = testOutcome(result);
      testChildren.push(h('p', { key: 'outcome', role: 'status', className: `setup-test-outcome setup-test-${o.kind}` }, verdictText(o.label, o.detail)));
    }
    const tf = props.testFailures[selected.id];
    if (tf) testChildren.push(h('p', { key: 'tfail', role: 'status' }, tf.message));
    children.push(h('div', { key: 'testrow', className: 'setup-key-test' }, testChildren));
    children.push(
      h(
        'button',
        { className: 'btn btn-secondary', key: 'vault', type: 'button', onClick: props.onOpenVault },
        'Manage keys in the Vault',
      ),
    );
  }
  return h('section', { className: 'setup-step', 'aria-labelledby': 'setup-heading' }, ...children, stepFooter(props, []));
}

function pluginStep(props: SetupWizardViewProps): ReactElement {
  const children: ReactNode[] = [
    h('h2', { id: 'setup-heading' }, 'Agent plugins'),
    h('p', { key: 'intro' }, 'Optional plugins for your coding agents. DevWeft never installs silently — each install asks first and shows exactly what changes.'),
  ];
  if (props.pluginsFailure) {
    children.push(h('div', { key: 'fail' }, failureBlock(props.pluginsFailure, props.onRetryPlugins, 'Retry plugins')));
  } else if (props.plugins === null) {
    children.push(h('div', { key: 'load' }, skeleton('Loading agent plugin offers…')));
  } else if (props.plugins.length === 0) {
    children.push(
      h(
        'div',
        { key: 'empty', className: 'empty-state', role: 'status' },
        h('p', null, 'No agent plugins are offered right now.'),
        h('p', { className: 'empty-hint' }, h('code', null, 'devweft setup plugins')),
      ),
    );
  } else {
    for (const offer of props.plugins) {
      const cardChildren: ReactNode[] = [
        h('p', { key: 'title', className: 'setup-card-title' }, `${offer.name} (${offer.licence})`),
        h('p', { key: 'summary', className: 'setup-card-meta' }, offer.summary),
        h(
          'p',
          { key: 'changes-label', className: 'section-label' },
          'What installing changes',
        ),
        h(
          'ul',
          { key: 'changes', className: 'setup-changes' },
          offer.changes.map((c, i) => h('li', { key: i }, c)),
        ),
      ];
      for (const row of offer.agents) {
        const state = row.installed === true ? 'Installed' : row.installed === false ? 'Not installed' : 'State unknown';
        cardChildren.push(
          h(
            'p',
            { key: `agent-${row.agent}`, className: 'setup-plugin-agent' },
            `${row.agent}: ${state}${row.installable ? '' : ` — not installable${row.reason ? ` (${row.reason})` : ''}`}`,
          ),
        );
        if (props.canWrite && row.installable && row.installed !== true) {
          cardChildren.push(
            h(
              'button',
              { className: 'btn btn-secondary',
                key: `install-${row.agent}`,
                type: 'button',
                onClick: () => props.onBeginInstall(offer.id, row.agent),
                'aria-label': `Install ${offer.name} for ${row.agent}`,
              },
              `Install for ${row.agent}`,
            ),
          );
        }
      }
      children.push(h('div', { key: offer.id, className: 'setup-card setup-plugin-card' }, cardChildren));
    }
  }
  if (props.confirmingInstall) {
    const offer = (props.plugins ?? []).find((p) => p.id === props.confirmingInstall!.pluginId);
    const dialogChildren: ReactNode[] = [
      h('h3', { key: 'h' }, `Install ${offer?.name ?? props.confirmingInstall.pluginId} for ${props.confirmingInstall.agent}?`),
      h('p', { key: 'prompt' }, 'DevWeft will run the agent’s own install commands. Nothing is installed until you confirm.'),
    ];
    if (offer) {
      dialogChildren.push(
        h(
          'ul',
          { key: 'changes', className: 'setup-changes' },
          offer.changes.map((c, i) => h('li', { key: i }, c)),
        ),
      );
    }
    dialogChildren.push(
      h('button', { key: 'confirm', type: 'button', className: btnClass('primary'), onClick: props.onConfirmInstall }, 'Confirm install'),
      h('button', { className: 'btn btn-secondary', key: 'cancel', type: 'button', onClick: props.onCancelInstall }, 'Cancel'),
    );
    children.push(
      h(
        'div',
        { key: 'dialog', className: 'setup-dialog', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Confirm plugin install' },
        dialogChildren,
      ),
    );
  }
  if (props.installResult) {
    const r = props.installResult;
    children.push(
      h(
        'div',
        { key: 'result', className: 'setup-install-result', role: 'status' },
        h('p', null, r.ok ? `Install finished: ${r.detail}` : `Install stopped: ${r.detail}`),
        r.commands.length > 0
          ? h(
              'p',
              { className: 'note' },
              `Commands run: ${r.commands.map((argv) => argv.join(' ')).join(' · ')}`,
            )
          : null,
      ),
    );
  }
  if (props.installFailure) {
    children.push(h('div', { key: 'installfail' }, failureBlock(props.installFailure)));
  }
  return h('section', { className: 'setup-step', 'aria-labelledby': 'setup-heading' }, ...children, stepFooter(props, []));
}

function profileStep(props: SetupWizardViewProps): ReactElement {
  const profiles = props.profiles && props.profiles.length > 0 ? props.profiles : SETUP_PROFILES;
  const selectedId = props.selectedProfileId ?? props.appliedProfileId ?? 'essential';
  const children: ReactNode[] = [
    h('h2', { id: 'setup-heading' }, 'Choose an install profile'),
    h('p', { key: 'intro' }, 'Pick the DevWeft you need. Essential is the default and installs core only — no packs, models or runtime. Nothing is downloaded or installed until you approve the plan.'),
  ];
  const rows = profiles.map((p) =>
    h(
      'li',
      { key: p.id, className: 'setup-card' },
      h(
        'p',
        { className: 'setup-card-title' },
        h(
          'button',
          {
            type: 'button',
            className: 'link-quiet setup-recipe-pick',
            'aria-pressed': selectedId === p.id,
            'aria-label': `Select profile ${p.name}`,
            onClick: () => props.onSelectProfile?.(p.id),
          },
          `${p.id === 'essential' ? 'Essential (default)' : p.name}`,
        ),
      ),
      h('p', { className: 'setup-card-meta' }, `${p.description} · ${p.requiresLearningRuntime ? 'requires learning runtime' : 'no learning runtime'} · ${p.packCount} pack(s)`),
      selectedId === p.id
        ? h(
            'button',
            { className: 'btn btn-secondary',
              type: 'button',
              disabled: props.profilePlanLoading || !props.canWrite,
              onClick: () => props.onPlanProfile?.(p.id),
              'aria-label': `Preview plan for ${p.name}`,
            },
            props.profilePlanLoading ? 'Planning…' : 'Preview plan',
          )
        : null,
    ),
  );
  children.push(h('ul', { key: 'list', className: 'setup-cards' }, rows));

  const plan = props.profilePlan;
  if (props.profilePlanLoading && !plan) {
    children.push(h('div', { key: 'planload' }, skeleton('Computing the profile plan…')));
  }
  if (plan) {
    const planRows: ReactNode[] = [];
    for (const p of plan.toAdd) {
      planRows.push(h('li', { key: `add-${p.id}` }, `Add ${p.id} v${p.versions.join(', ')} — ${formatBytes(p.measuredBytes ?? null)}${p.sharedWith && p.sharedWith.length > 0 ? ` (shared with ${p.sharedWith.join(', ')})` : ''}`));
    }
    for (const p of plan.toKeep) {
      planRows.push(h('li', { key: `keep-${p.id}` }, `Keep ${p.id} v${p.versions.join(', ')}${p.sharedWith.length > 0 ? ` (shared with ${p.sharedWith.join(', ')})` : ''} — ${formatBytes(p.measuredBytes)}`));
    }
    for (const m of plan.missing) {
      planRows.push(h('li', { key: `miss-${m.id}` }, `Missing ${m.id}: ${m.reason}`));
    }
    for (const r of plan.toRemove) {
      planRows.push(h('li', { key: `rm-${r.id}-${r.version}` }, `Remove ${r.id} v${r.version} — ${formatBytes(r.measuredBytes ?? null)}${r.blockers.length > 0 ? ` (blocked: ${r.blockers.join('; ')})` : ''}${r.pinned ? ' (pinned)' : ''}`));
    }
    const planChildren: ReactNode[] = [
      h('h3', { key: 'h3' }, `Plan for ${plan.profileName}`),
      h('ul', { key: 'changes', className: 'setup-plan-list', 'aria-label': 'Planned changes' }, planRows),
    ];
    if (plan.runtime.required) {
      planChildren.push(h('p', { key: 'runtime', className: 'note' }, `Runtime: ${plan.runtime.status} — ${plan.runtime.note}`));
    }
    planChildren.push(h('p', { key: 'staging', className: 'note' }, `Peak temporary space: ${formatBytes(plan.staging.peakStagingBytes)}.${plan.staging.reusedBytes !== undefined ? ` Reused: ${formatBytes(plan.staging.reusedBytes)}.` : ''} ${plan.budget.note}`));
    if (plan.blockers.length > 0) {
      planChildren.push(h('div', { key: 'blockers', className: 'setup-failure', role: 'status' }, plan.blockers.join('; ')));
    }
    if (props.canWrite) {
      if (props.confirmingProfileApply) {
        planChildren.push(
          h('div', { key: 'confirm', className: 'setup-confirm', role: 'group', 'aria-label': 'Confirm profile apply' },
            h('p', { key: 'prompt' }, `Apply profile ${plan.profileName}? Approval required before any mutation.`),
            h('button', { key: 'confirm', type: 'button', className: btnClass('primary'), disabled: props.profilePlanLoading, onClick: props.onConfirmApplyProfile }, props.profilePlanLoading ? 'Applying…' : 'Confirm apply'),
            h('button', { className: 'btn btn-secondary', key: 'cancel', type: 'button', onClick: props.onCancelApplyProfile }, 'Cancel'),
          ),
        );
      } else {
        planChildren.push(
          h('button', { key: 'apply', type: 'button', className: btnClass('primary'), disabled: props.profilePlanLoading || plan.blockers.length > 0, onClick: props.onBeginApplyProfile, 'aria-label': `Apply profile ${plan.profileName}` }, props.profilePlanLoading ? 'Applying…' : `Apply ${plan.profileName}`),
        );
      }
    } else {
      planChildren.push(h('p', { key: 'readonly', className: 'note' }, 'Your session is read-only — applying a profile needs local scope. The plan above is shown for review only.'));
    }
    children.push(h('div', { key: 'plan', className: 'setup-plan' }, planChildren));
  }
  if (props.profileApplyFailure) {
    children.push(h('div', { key: 'applyfail' }, failureBlock(props.profileApplyFailure)));
  }
  if (props.appliedProfileId) {
    children.push(h('p', { key: 'applied', role: 'status' }, `Applied profile: ${props.appliedProfileId}.`));
  }
  return h('section', { className: 'setup-step', 'aria-labelledby': 'setup-heading' }, ...children, stepFooter(props, []));
}

function doneStep(props: SetupWizardViewProps): ReactElement {
  const children: ReactNode[] = [
    h('h2', { id: 'setup-heading' }, 'You are set up'),
    h('p', { key: 'intro' }, 'Here is which model each role will use now — and why any role is blocked.'),
  ];
  if (props.previewFailure) {
    children.push(h('div', { key: 'fail' }, failureBlock(props.previewFailure, props.onRetryPreview, 'Retry preview')));
  } else if (props.previewLoading || !props.preview) {
    children.push(h('div', { key: 'load' }, skeleton('Computing the roles preview…')));
  } else {
    const rows = props.preview.roles.map((r) =>
      h(
        'li',
        { key: r.role, className: 'setup-role-row' },
        h('p', { className: 'setup-card-title' }, r.role),
        h(
          'p',
          { className: 'setup-card-meta' },
          r.active ? `Will use ${r.active}` : 'Blocked — no model available',
        ),
        h('p', { className: 'setup-card-meta' }, roleReasonText(r.reason)),
        r.fallbacks.length > 0
          ? h(
              'ul',
              { className: 'setup-fallbacks' },
              r.fallbacks.map((f, i) =>
                h(
                  'li',
                  { key: i },
                  `${f.model}: ${f.eligible ? 'eligible' : `not eligible (${f.reasons.join('; ')})`}`,
                ),
              ),
            )
          : null,
      ),
    );
    children.push(h('ul', { key: 'roles', className: 'setup-roles' }, rows));
    children.push(h('p', { key: 'computed', className: 'note' }, `Computed ${props.preview.computedAt}.`));
  }
  if (props.progress.appliedRecipeId) {
    children.push(h('p', { key: 'applied', role: 'status' }, `Recipe applied: ${props.progress.appliedRecipeId}.`));
  }
  return h('section', { className: 'setup-step', 'aria-labelledby': 'setup-heading' }, ...children, stepFooter(props, []));
}

function qualityStep(props: SetupWizardViewProps): ReactElement {
  return h('section', { className: 'setup-step', 'aria-labelledby': 'setup-heading' },
    h('h2', { id: 'setup-heading' }, 'Quality stack'),
    h('p', null, 'OpenSpec and Ponytail are set up when a project is registered. Graphify is installed only when you click.'),
    h(QualityStack, { canWrite: props.canWrite }),
    stepFooter(props, []));
}

/** Free models setup step (free-model-router 7.4). */
function freeStep(props: SetupWizardViewProps): ReactElement {
  const { available, kilo, top, readyCount } = freeModelsStep(props.freeRouter ?? null, props.now ?? Date.now());
  const children: ReactNode[] = [
    h('h2', { id: 'setup-heading' }, 'Free models'),
    h('p', null, 'DevWeft routes chat and workers through free AI sources first. Pick the ones you want; you can change this any time in Connections › Free router.'),
  ];
  if (!available) {
    children.push(
      h('p', { key: 'off', className: 'ov-note setup-note' }, 'The free router is not running. Start DevWeft again, or skip this step.'),
    );
    return h('section', { className: 'setup-step', 'aria-labelledby': 'setup-heading' }, ...children, stepFooter(props, []));
  }
  if (kilo) {
    children.push(
      h('div', { key: 'kilo', className: 'setup-card setup-kilo-card' },
        h('h3', { className: 'setup-card-title' }, kilo.label),
        h('ul', { key: 'reasons', className: 'fr-reasons', 'aria-label': `${kilo.label} consent reasons` },
          kilo.consentReasons.map((r, i) => h('li', { key: i }, r))),
        h(
          'button',
          {
            key: 'review',
            type: 'button',
            className: btnClass('secondary'),
            onClick: () => props.onFreeRouterAction?.('kilo', 'consent'),
          },
          'Review terms',
        )),
    );
  }
  if (top.length > 0) {
    children.push(
      h(
        'ul',
        { key: 'list', className: 'fr-sources', 'aria-label': 'Free sources' },
        top.map((row) => {
          const cells: ReactNode[] = [
            h('div', { key: 'head', className: 'fr-source-head' },
              h('strong', { className: 'fr-source-label' }, row.label),
              h('span', { className: 'fr-source-tier' }, row.tierLabel),
              h(StatusBadge, { state: row.statusTone, label: row.statusLabel }),
            ),
          ];
          if (row.limitsNote || row.verifiedText) {
            cells.push(
              h('p', { key: 'limits', className: 'fr-source-limits' },
                row.limitsNote ? h('span', { className: 'fr-source-limits-note' }, row.limitsNote) : null,
                row.limitsNote && row.verifiedText ? h('span', { className: 'fr-source-sep' }, ' · ') : null,
                row.verifiedText ? h('span', { className: 'fr-source-verified' }, row.verifiedText) : null,
              ),
            );
          }
          if (row.action !== null && row.actionLabel !== null) {
            cells.push(
              h('button', {
                key: 'action',
                type: 'button',
                className: btnClass('primary'),
                onClick: () => props.onFreeRouterAction?.(row.id, row.action as NonNullable<RouterSourceRow['action']>),
              }, row.actionLabel),
            );
          }
          return h('li', { key: row.id, className: 'fr-source setup-free-row', role: 'listitem' }, ...cells);
        }),
      ),
    );
  } else {
    children.push(
      h('p', { key: 'none', className: 'ov-note setup-note', role: 'status' }, 'No free sources to show yet.'),
    );
  }
  if (props.routerWorkersAllowed === false) {
    children.push(
      h('div', { key: 'workers', className: 'setup-card setup-kilo-card' },
        h('h3', { className: 'setup-card-title' }, 'Let workers use the free router'),
        h('p', { className: 'setup-note' }, 'Tasks only run on models you allow. This allows devweft/auto and devweft/coding, so workers use the free sources above.'),
        h('button', { type: 'button', className: btnClass('primary'), disabled: !props.canWrite, onClick: () => props.onAllowRouterWorkers?.() }, 'Allow for workers')),
    );
  } else if (props.routerWorkersAllowed === true) {
    children.push(h('p', { key: 'workers', className: 'setup-note', role: 'status' }, 'Workers use the free router.'));
  }
  children.push(
    h('p', { key: 'summary', className: 'setup-note' },
      readyCount === 0
        ? 'No source is ready yet.'
        : readyCount === 1
          ? '1 source ready'
          : `${readyCount} sources ready`,
    ),
    h(
      'button',
      { key: 'open', type: 'button', className: btnClass('primary'), onClick: props.onOpenFreeRouter ?? (() => undefined) },
      'Open Free router',
    ),
  );
  return h('section', { className: 'setup-step', 'aria-labelledby': 'setup-heading' }, ...children, stepFooter(props, []));
}

/** The full wizard view: sticky step nav + the current step body. */
export function SetupWizardView(props: SetupWizardViewProps): ReactElement {
  const body = (() => {
    switch (props.step) {
      case 'detect': return detectStep(props);
      case 'profile':
      case 'profiles': return profileStep(props);
      case 'free': return freeStep(props);
      case 'recipe': return recipeStep(props);
      case 'key': return keyStep(props);
      case 'plugins': return pluginStep(props);
      case 'quality': return qualityStep(props);
      case 'done': return doneStep(props);
    }
  })();
  const rootChildren: ReactNode[] = [
    h('h2', { key: 'title', className: 'page-title' }, 'Setup'),
    stepNav(props),
  ];
  if (props.notice) {
    rootChildren.push(h('p', { key: 'notice', role: 'status', className: 'setup-notice' }, props.notice));
  }
  rootChildren.push(h('div', { key: 'body' }, body));
  return h('div', { className: 'setup-wizard' }, rootChildren);
}

/** Step heading helper for tests/containers (mirrors SETUP_STEP_LABELS). */
export function setupStepHeading(step: SetupStepId): string {
  return SETUP_STEP_LABELS[step];
}
