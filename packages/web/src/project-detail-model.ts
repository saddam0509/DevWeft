// Project detail model (R-N03; DW-004, DW-014, DW-015; ADR-018/019/028):
// pure payload builders, outcome mappers and derivations for the
// detail page. No fetch, no React — unit-tested like projects-model.ts.
// The controller is authoritative for every validation and refusal;
// these helpers only shape bodies and translate wire outcomes into
// honest UI text. No credential value ever enters this module: the
// remote form carries the URL, the approved scopes, the auth method
// *name* and an optional keychain *reference* only (ADR-021/028).

export const REMOTE_SCOPES = ['push-task', 'push-ai', 'open-pr', 'read-issues', 'comment-issues'] as const;
export type RemoteScope = (typeof REMOTE_SCOPES)[number];

export const SCOPE_LABELS: Record<RemoteScope, string> = {
  'push-task': 'Push task branches',
  'push-ai': 'Push integration branch',
  'open-pr': 'Open pull requests',
  'read-issues': 'Read GitHub issues',
  'comment-issues': 'Comment on GitHub issues',
};

export const SCOPE_DESCRIPTIONS: Record<RemoteScope, string> = {
  'push-task': 'Push task/<id>-<slug> branches to the remote.',
  'push-ai': 'Push the ai/integration branch to the remote.',
  'open-pr': 'Open a pull request against ai/integration with gh.',
  'read-issues': 'List GitHub issues (also required to import issues).',
  'comment-issues': 'Comment on a GitHub issue with gh.',
};

export const REMOTE_AUTH_METHODS = ['gh', 'credential-helper', 'ssh-agent'] as const;
export type RemoteAuthMethod = (typeof REMOTE_AUTH_METHODS)[number];

export const AUTH_METHOD_LABELS: Record<RemoteAuthMethod, string> = {
  gh: 'GitHub CLI (gh)',
  'credential-helper': 'Git credential helper',
  'ssh-agent': 'SSH agent',
};

export const AUTH_METHOD_HELP: Record<string, string> = {
  gh: 'For https:// URLs. Git signs in through gh. Run gh auth login first.',
  'credential-helper': 'For https:// URLs. Git uses the credential helper you already set up.',
  'ssh-agent': 'For SSH URLs such as git@github.com:you/repo.git. Git uses your SSH setup.',
  'keychain-token': 'Keychain tokens are not supported. Disconnect and connect again with another method.',
};

/** Keep the chosen method valid for the URL being typed. */
export function authForUrl(url: string, current: string): string {
  const u = url.trim();
  if (u.startsWith('ssh://') || /^[A-Za-z0-9._-]+@(?:[A-Za-z0-9._-]+|\[[0-9A-Fa-f:.]+\]):/.test(u)) return 'ssh-agent';
  // Wait for the whole host, so a half-typed github.com is not taken for another host.
  if (/^https:\/\/[^/]+\//.test(u) && current === 'ssh-agent') return /^https:\/\/(www\.)?github\.com\//i.test(u) ? 'gh' : 'credential-helper';
  return current;
}

/** The serialized remote row (api.ts `serializeRemote`): never a credential. */
export interface RemoteView {
  projectId: string;
  url: string;
  scopes: readonly string[];
  auth: string;
  keychainRef: string | null;
  /** Every task branch of the project, newest first (GET only). */
  branches?: readonly string[];
  createdAt: number;
  updatedAt: number;
}

export function parseRemote(body: unknown): RemoteView | null {
  if (typeof body !== 'object' || body === null) return null;
  const remote = (body as { remote?: unknown }).remote;
  if (typeof remote !== 'object' || remote === null) return null;
  const r = remote as Record<string, unknown>;
  const branches = (body as { branches?: unknown }).branches;
  if (typeof r.projectId !== 'string' || r.projectId === '') return null;
  if (typeof r.url !== 'string' || r.url === '') return null;
  if (!Array.isArray(r.scopes) || !r.scopes.every((s) => typeof s === 'string')) return null;
  if (typeof r.auth !== 'string' || r.auth === '') return null;
  return {
    projectId: r.projectId,
    url: r.url,
    scopes: r.scopes as string[],
    auth: r.auth,
    keychainRef: typeof r.keychainRef === 'string' ? r.keychainRef : null,
    createdAt: typeof r.createdAt === 'number' && Number.isFinite(r.createdAt) ? r.createdAt : 0,
    updatedAt: typeof r.updatedAt === 'number' && Number.isFinite(r.updatedAt) ? r.updatedAt : 0,
    ...(Array.isArray(branches) ? { branches: branches.filter((b): b is string => typeof b === 'string') } : {}),
  };
}

export interface ConnectFormInput extends Record<string, unknown> {
  projectId: string;
  url: string;
  scopes: readonly string[];
  authMethod: string;
}

/** `POST /v1/remotes` body — trimmed, credential-free by construction. */
export function connectBody(input: ConnectFormInput): Record<string, unknown> {
  const body: Record<string, unknown> = {
    projectId: String(input.projectId).trim(),
    url: String(input.url).trim(),
    scopes: Array.isArray(input.scopes) ? [...input.scopes] : [],
    authMethod: String(input.authMethod).trim(),
  };
  return body;
}

/** `POST /v1/remotes/:projectId/commands` body for the scopes command. */
export function scopesBody(scopes: readonly string[]): Record<string, unknown> {
  return { command: 'scopes', scopes: [...scopes] };
}

export type PushOutcomeView =
  | { ok: true; ref: string; commit: string }
  | { ok: false; reason: string }
  | { ok: false; kind: string; detail: string };

const PUSH_REASON_TEXT: Record<string, string> = {
  'no-remote': 'No remote is connected for this project. Connect one first.',
  'protected-branch': 'Refused: protected branches (main) never accept a DevWeft push (ADR-028).',
  force: 'Refused: force pushes are never sent.',
  'unknown-branch': 'Refused: only task branches (and ai/integration with its scope) can be pushed.',
  'scope-missing': 'Refused: the required push-task scope (or push-ai for the integration branch) is not approved for this project.',
};

export function pushOutcomeMessage(outcome: PushOutcomeView): string {
  if (outcome.ok) return `Pushed ${outcome.ref} (${outcome.commit.slice(0, 7)}).`;
  if ('reason' in outcome) return PUSH_REASON_TEXT[outcome.reason] ?? `Push refused (${outcome.reason}).`;
  if (outcome.kind === 'local' || outcome.kind === 'secret') return `Push stopped: ${outcome.detail}`;
  return `Push failed (${outcome.kind}): ${outcome.detail}`;
}

export type GithubOutcomeView =
  | { ok: true; url: string }
  | { ok: true; issues: unknown[] }
  | { ok: true; issue: number }
  | { ok: false; reason: string; detail?: string };

/** Human text for a GitHub outcome. Never includes a token (none arrives). */
export function githubOutcomeMessage(outcome: GithubOutcomeView): string {
  if (outcome.ok) {
    if ('url' in outcome) return `Pull request opened: ${outcome.url}`;
    if ('issues' in outcome) return `GitHub returned ${outcome.issues.length} issue(s).`;
    return `Comment posted on issue #${outcome.issue}.`;
  }
  if (outcome.reason === 'no-remote') return 'No remote is connected for this project. Connect one first.';
  if (outcome.reason === 'scope-missing') return 'Refused: the required GitHub scope is not approved for this remote.';
  if (outcome.reason === 'gh-failed') return `GitHub CLI failed: ${outcome.detail ?? 'unknown error'}`;
  if (outcome.detail) return outcome.detail;
  return `GitHub operation refused (${outcome.reason}).`;
}

const TASK_BRANCH_RE = /^task\/[A-Za-z0-9][A-Za-z0-9._-]*-[A-Za-z0-9][A-Za-z0-9._-]*$/;

/** The pushable task-branch shape the controller accepts (remote.ts parity). */
export function taskBranchOf(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;
  const branch = value.startsWith('refs/heads/') ? value.slice('refs/heads/'.length) : value;
  if (!TASK_BRANCH_RE.test(branch)) return null;
  if (branch.includes('..') || branch.endsWith('-') || branch.endsWith('.')) return null;
  return branch;
}

export interface PushPreviewRow {
  branch: string;
  target: string;
  requiredScope: RemoteScope;
  /** Refusal text when the row cannot be pushed; null when pushable. */
  refused: string | null;
}

export interface TaskBranchSource {
  id: string;
  branch?: string | null;
}

/**
 * Derive the push preview: distinct task branches recorded on tasks,
 * plus `ai/integration` when the `push-ai` scope is approved. A branch
 * whose scope is missing stays visible as a disabled refusal row — the
 * preview never hides what would be refused. No remote → no rows.
 */
export function pushPreviewRows(input: {
  tasks: readonly TaskBranchSource[];
  remote: RemoteView | null;
  repositoryPath: string;
}): PushPreviewRow[] {
  if (!input.remote) return [];
  const seen = new Set<string>();
  const rows: PushPreviewRow[] = [];
  const push = (branch: string, requiredScope: RemoteScope): void => {
    if (seen.has(branch)) return;
    seen.add(branch);
    const approved = input.remote?.scopes.includes(requiredScope) ?? false;
    rows.push({
      branch,
      target: input.remote?.url ?? '',
      requiredScope,
      refused: approved
        ? null
        : `Needs the ${requiredScope} scope (${SCOPE_LABELS[requiredScope]}). Change scopes to enable.`,
    });
  };
  for (const t of input.tasks) {
    const branch = taskBranchOf(t.branch);
    if (branch !== null) push(branch, 'push-task');
  }
  if (input.remote.scopes.includes('push-ai')) push('ai/integration', 'push-ai');
  return rows;
}

/** Branches a confirmed push sends: selected and allowed. */
export function branchesToPush(rows: readonly PushPreviewRow[], selected: readonly string[]): string[] {
  return rows.filter((r) => r.refused === null && selected.includes(r.branch)).map((r) => r.branch);
}

export interface GithubFormState { branch: string; issue: string; comment: string }
export const EMPTY_GITHUB_FORM: GithubFormState = { branch: '', issue: '', comment: '' };

/** The comment request, or null while the form is incomplete. */
export function commentRequest(form: GithubFormState): { op: 'comment-issues'; issue: number; body: string } | null {
  const raw = form.issue.trim().replace(/^#/, '');
  const issue = /^\d+$/.test(raw) ? Number(raw) : 0;
  return issue > 0 && form.comment.trim() !== '' ? { op: 'comment-issues', issue, body: form.comment.trim() } : null;
}

export type GatedAction = 'connect' | 'scopes' | 'disconnect' | 'push' | 'open-pr' | 'read-issues' | 'comment-issues' | 'onboarding' | 'remove';

/**
 * The disabled-with-reason text for a gated action, or null when the
 * action is enabled. Presentation only — the controller re-authorises
 * every POST (ADR-018/028).
 */
export function actionDisabledReason(input: {
  sessionScopes: readonly string[];
  action: GatedAction;
  remote?: RemoteView | null;
}): string | null {
  if (!input.sessionScopes.includes('local')) {
    return 'Needs a session with local scope. Re-run `devweft ui` to open a fresh session.';
  }
  const scopeFor: Partial<Record<GatedAction, RemoteScope>> = {
    push: 'push-task',
    'open-pr': 'open-pr',
    'read-issues': 'read-issues',
    'comment-issues': 'comment-issues',
  };
  const required = scopeFor[input.action];
  if (required === undefined) return null;
  if (!input.remote) return 'Connect a remote first.';
  if (!input.remote.scopes.includes(required)) {
    return `Needs the ${required} scope (${SCOPE_LABELS[required]}). Change the approved scopes above.`;
  }
  return null;
}

export type OnboardingChoiceView = 'analyse' | 'import' | 'skip';
export type ImportSourceView = 'openspec' | 'markdown' | 'issues';

/** `POST /v1/projects/:id/onboarding` body. Nothing runs without a choice (DW-015). */
export function onboardingBody(input: {
  choice: OnboardingChoiceView;
  source?: ImportSourceView;
  path?: string;
}): Record<string, unknown> {
  const body: Record<string, unknown> = { choice: input.choice };
  if (input.choice === 'import' && input.source !== undefined) body.source = input.source;
  if (input.choice === 'import' && input.source === 'markdown') {
    const path = (input.path ?? '').trim();
    if (path !== '') body.path = path;
  }
  return body;
}

/** Why `manual`/`defer` are not cards here: the CLI owns them (DW-015). */
export function manualOnboardingNote(): string {
  return 'Defining one task by hand is also available: run `devweft onboard --project <id> manual --objective <text> --acceptance <text>`.';
}

/** Typed-name confirmation for project removal (exact match, no trim). */
export function removeConfirmMatches(projectId: string, typed: string): boolean {
  return typed === projectId && typed !== '';
}

export interface StoredEventLike {
  id: number;
  projectId: string | null;
  taskId?: string | null;
  kind: string;
  actor: string;
  payload: unknown;
  createdAt: number;
}

export interface ActivityRow {
  kind: string;
  /** Human label; for unknown kinds this is the raw kind (rendered mono). */
  label: string;
  /** Muted secondary text shown after the label, '' when none. */
  detail: string;
  /** True when `label` is the raw-kind fallback and must render in mono. */
  mono: boolean;
  createdAt: number;
}

export interface ActivityText {
  label: string;
  detail: string;
  mono: boolean;
}

function payloadRecord(event: StoredEventLike): Record<string, unknown> {
  return (typeof event.payload === 'object' && event.payload !== null ? event.payload : {}) as Record<string, unknown>;
}

function strField(payload: Record<string, unknown>, key: string): string | null {
  const v = payload[key];
  return typeof v === 'string' && v !== '' ? v : null;
}

function eventTaskId(event: StoredEventLike, payload: Record<string, unknown>): string {
  if (typeof event.taskId === 'string' && event.taskId !== '') return event.taskId;
  return strField(payload, 'taskId') ?? '';
}

/**
 * Human activity text for one stored event (architect review R-N03):
 * known kinds get plain-language labels, unknown kinds fall back to
 * the raw kind rendered in mono by the view.
 */
export function activityTextFor(event: StoredEventLike): ActivityText {
  const p = payloadRecord(event);
  switch (event.kind) {
    case 'remote.connected':
      return { label: 'Remote connected', detail: strField(p, 'url') ?? '', mono: false };
    case 'onboarding-choice': {
      const choice = strField(p, 'choice');
      return { label: choice !== null ? `Onboarding: ${choice}` : 'Onboarding', detail: '', mono: false };
    }
    case 'queue-blocker': {
      const cls = strField(p, 'classification') ?? '';
      const list = (key: string): string => (Array.isArray(p[key]) ? (p[key] as unknown[]) : [])
        .map((d) => (typeof d === 'string' ? d : d !== null && typeof d === 'object' && typeof (d as { id?: unknown }).id === 'string' ? `${(d as { id: string }).id} (${String((d as { status?: unknown }).status ?? '?')})` : ''))
        .filter((d) => d !== '').join(', ');
      const detail = cls === 'missing-decomposition' ? `Needs ${list('missingFields').replace(/([A-Z])/g, ' $1').toLowerCase() || 'more detail'}`
        : cls === 'unresolved-dependencies' ? `Waits for ${list('dependencies') || 'other tasks'}`
        : strField(p, 'action') ?? strField(p, 'reason') ?? cls;
      return { label: 'Not scheduled', detail, mono: false };
    }
    case 'task-created':
      return { label: 'Task created', detail: strField(p, 'title') ?? '', mono: false };
    case 'spec-linked':
      return { label: 'Linked to spec', detail: [strField(p, 'changeName') ?? '', strField(p, 'specItemId') ?? ''].filter((s) => s !== '').join(' · '), mono: false };
    case 'operator-note':
      return { label: 'Note added', detail: '', mono: false };
    case 'task-command': {
      const command = strField(p, 'command') ?? '';
      const reason = strField(p, 'reason') ?? '';
      const label = command === 'request-changes' ? 'Changes requested' : command !== '' ? `Command: ${command.replace(/-/g, ' ')}` : 'Task command';
      return { label, detail: [eventTaskId(event, p), reason !== command ? reason : ''].filter((s) => s !== '').join(' · '), mono: false };
    }
    case 'transition': {
      const from = strField(p, 'from') ?? '';
      const to = strField(p, 'to') ?? '';
      const move = from !== '' && to !== '' ? `${from} → ${to}` : from || to;
      const text = [eventTaskId(event, p), move].filter((s) => s !== '').join(' ');
      return text !== ''
        ? { label: text, detail: '', mono: false }
        : { label: event.kind, detail: '', mono: true };
    }
    case 'review-recorded': {
      const detail = [eventTaskId(event, p), strField(p, 'verdict') ?? ''].filter((s) => s !== '').join(' ');
      return { label: 'Review recorded', detail, mono: false };
    }
    case 'integration-recorded': {
      const sha = strField(p, 'mergeSha') ?? '';
      const short = sha !== '' ? sha.slice(0, 7) : '';
      const detail = [eventTaskId(event, p), short, strField(p, 'targetBranch') ?? 'ai/integration', strField(p, 'taskBranch') ?? '']
        .filter((s) => s !== '').join(' ');
      return { label: strField(p, 'trigger') === 'auto' ? 'Integrated automatically' : 'Integrated', detail, mono: false };
    }
    case 'integration-undone':
      return { label: 'Integration undone', detail: [eventTaskId(event, p), strField(p, 'reason') ?? ''].filter((s) => s !== '').join(' · '), mono: false };
    case 'auto-integrate-changed':
      return { label: (p as { enabled?: unknown } | null)?.enabled === true ? 'Automatic integration turned on' : 'Automatic integration turned off', detail: '', mono: false };
    case 'auto-integrate-failed':
      return { label: 'Automatic integration failed', detail: [eventTaskId(event, p), strField(p, 'detail') ?? ''].filter((s) => s !== '').join(' · '), mono: false };
    default: {
      const words = PLAIN_EVENT_LABELS[event.kind];
      return words !== undefined ? { label: words, detail: eventDetail(event), mono: false } : { label: event.kind, detail: eventDetail(event), mono: true };
    }
  }
}

/** Same wording as the TUI Activity feed for lifecycle events with no detail. */
const PLAIN_EVENT_LABELS: Readonly<Record<string, string>> = {
  'knowledge.synced': 'Knowledge index refreshed',
  'listing-failed': 'Could not list the worker CLI\'s models',
  'previous-work-merged': 'Started from the previous attempt\'s work',
  'previous-work-merge-skipped': 'Could not carry the previous attempt\'s work; started fresh',
  'dependency-merge-skipped': 'Could not merge a reviewed dependency; started without it',
  'session-created': 'Agent session started',
  'session-killed': 'Agent session stopped',
  'session-revived': 'Agent session revived',
  'checkout-pruned': 'Task checkout cleaned up',
  'queue-reconciled': 'Queue reconciled',
  'review-queued': 'Queued for review',
  'attempt-interrupted': 'Agent run interrupted',
  'quality-warning': 'Quality warning',
  'project-registered': 'Project registered',
  'operator-note-delivered': 'Note delivered to the agent',
  'completed-without-report': 'Agent finished without a report',
  'worker-needs-input': 'Agent needs your input',
  'provider-created': 'Provider added',
  'provider-enabled': 'Provider enabled',
  'provider-disabled': 'Provider disabled',
  'provider-deleted': 'Provider removed',
  'spec-synced': 'Spec synced',
  'integration-merged': 'ai/integration merged into the target branch',
};

function eventDetail(event: StoredEventLike): string {
  const p = (typeof event.payload === 'object' && event.payload !== null ? event.payload : {}) as Record<string, unknown>;
  for (const key of ['ref', 'url', 'commit', 'taskId', 'choice']) {
    const v = p[key];
    if (typeof v === 'string' && v !== '') return key === 'commit' ? v.slice(0, 7) : v;
  }
  if (typeof p.scopes === 'string' && p.scopes !== '') return p.scopes;
  return '';
}

/** Recent activity for one project: newest first, capped, project-scoped. */
export function recentActivityModel(
  events: readonly StoredEventLike[],
  projectId: string,
  limit = 8,
): ActivityRow[] {
  return events
    .filter((e) => e.projectId === projectId)
    .slice()
    .sort((a, b) => b.createdAt - a.createdAt || b.id - a.id)
    .slice(0, limit)
    .map((e) => ({ kind: e.kind, ...activityTextFor(e), createdAt: e.createdAt }));
}
