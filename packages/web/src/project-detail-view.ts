// Project detail view (R-N03; DW-004, DW-014, DW-015; ADR-019/028):
// JSX-free so node --test can server-render it like projects-view.ts;
// every value is inert React text. Tabs are real buttons with tab
// semantics; forms are controlled by the container (projects-agents-
// pages.tsx). CSS prefix is `.prj-` only — existing tokens/classes are
// reused, never redefined. The view never renders a credential: the
// remote form carries URL, scope checkboxes, the auth method name and
// an optional keychain reference only (ADR-021/028).
import { createElement, type ReactElement, type ReactNode } from 'react';
import type { ProjectSummary } from './projects.ts';
import type { TaskSummaryLine } from './projects-model.ts';
import {
  AUTH_METHOD_HELP,
  AUTH_METHOD_LABELS,
  EMPTY_GITHUB_FORM,
  authForUrl,
  branchesToPush,
  commentRequest,
  taskBranchOf,
  type GithubFormState,
  REMOTE_AUTH_METHODS,
  REMOTE_SCOPES,
  SCOPE_DESCRIPTIONS,
  SCOPE_LABELS,
  actionDisabledReason,
  manualOnboardingNote,
  removeConfirmMatches,
  type ActivityRow,
  type GithubOutcomeView,
  type OnboardingChoiceView,
  type ImportSourceView,
  type PushOutcomeView,
  type PushPreviewRow,
  type RemoteView,
} from './project-detail-model.ts';
import { githubOutcomeMessage, pushOutcomeMessage } from './project-detail-model.ts';
import { tildePath } from './settings.ts';
import { absoluteTime, relativeTime } from './time.ts';
import { btnClass } from './primitives-view.ts';
import { Tabs } from './ui.ts';

const h = createElement;

export type DetailTab = 'overview' | 'files' | 'git' | 'onboarding' | 'danger';
export type BusyAction = 'connect' | 'scopes' | 'disconnect' | 'push' | 'github' | 'onboarding' | 'remove' | null;

export interface ConnectFormState {
  url: string;
  scopes: string[];
  authMethod: string;
}

export interface ProjectDetailViewProps {
  project: ProjectSummary;
  active: boolean;
  branch: string | null;
  taskSummary: TaskSummaryLine | null;
  remote: RemoteView | null;
  remoteLoading: boolean;
  activity: readonly ActivityRow[];
  scopes: readonly string[];
  tab: DetailTab;
  busy: BusyAction;
  error: string | null;
  notice: string | null;
  connectForm?: ConnectFormState;
  selectedScopes?: readonly string[];
  pushPreview?: readonly PushPreviewRow[];
  /** Push preview expanded past the first five rows ('Show all N'). */
  pushShowAll?: boolean;
  pushOutcomes?: Readonly<Record<string, PushOutcomeView>>;
  pushConfirm?: boolean;
  pushSelected?: readonly string[];
  githubForm?: GithubFormState;
  githubOutcome?: GithubOutcomeView | null;
  issues?: readonly { number?: unknown; title?: unknown; state?: unknown; url?: unknown }[];
  onboardingResult?: {
    choice: string;
    sync?: { added: number; updated: number; removed: number; skipped: number };
    imported: readonly { source: string; sourceRef: string; taskId: string; created: boolean }[];
    tasks: readonly string[];
  } | null;
  onboardingSource?: ImportSourceView;
  onboardingPath?: string;
  confirmText?: string;
  disconnectConfirm?: boolean;
  now?: number;
  /** Files tab state (project-files-and-overview); absent renders the empty hint. */
  files?: FilesTabState | undefined;
  /** Release & deploy readiness panel (default-quality-stack-and-deploy-lifecycle). */
  readiness?: ReactNode;
  onOpenFileInEditor?: (path: string) => void;
  onSelectFile?: (path: string) => void;
  onLoadMoreFiles?: () => void;
  onOpenTask?: (taskId: string) => void;
  onFilesOpenTask?: (taskId: string) => void;
  onTab?: (tab: DetailTab) => void;
  onBack?: () => void;
  onConnectChange?: (form: ConnectFormState) => void;
  onConnect?: () => void;
  onScopesChange?: (scopes: string[]) => void;
  onSaveScopes?: () => void;
  onDisconnectAsk?: () => void;
  onDisconnectCancel?: () => void;
  onDisconnect?: () => void;
  onPushPreview?: () => void;
  onTogglePushList?: (showAll: boolean) => void;
  onPushConfirm?: () => void;
  onPushCancel?: () => void;
  onPushSelect?: (branches: string[]) => void;
  onGithubFormChange?: (form: GithubFormState) => void;
  onGithubOpenPr?: (branch: string) => void;
  onGithubComment?: () => void;
  onGithubReadIssues?: () => void;
  onOnboarding?: (choice: OnboardingChoiceView) => void;
  onOnboardingSource?: (source: ImportSourceView) => void;
  onOnboardingPath?: (path: string) => void;
  onConfirmText?: (text: string) => void;
  onRemove?: () => void;
}

const TABS: { id: DetailTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'files', label: 'Files' },
  { id: 'git', label: 'Git & GitHub' },
  { id: 'onboarding', label: 'Onboarding' },
  { id: 'danger', label: 'Danger zone' },
];

/** One listed project file (project-files-and-overview D3). */
export interface ProjectFileEntryView {
  path: string;
  kind: 'file' | 'dir';
  sizeBytes: number | null;
  gitStatus: 'clean' | 'modified' | 'staged' | 'untracked' | 'conflicted' | null;
  touchedBy: Array<{ taskId: string; change: string | null }>;
}

export type FilesPreview =
  | { kind: 'text'; content: string; truncated: boolean }
  | { kind: 'binary'; truncated: boolean }
  | { kind: 'secret'; truncated: boolean };

export interface FilesTabState {
  loading: boolean;
  entries: ProjectFileEntryView[];
  truncated: boolean;
  nextCursor: string | null;
  error: string | null;
  selectedPath: string | null;
  preview: FilesPreview | null;
  previewLoading: boolean;
  previewError: string | null;
  openError: string | null;
}

function timeLabel(epoch: number, now: number): ReactNode {
  const iso = new Date(epoch).toISOString();
  return h('time', { dateTime: iso, title: absoluteTime(iso) }, relativeTime(iso, now));
}

function field(label: string, id: string, control: ReactNode): ReactNode {
  return h('div', { key: id, className: 'field' },
    h('label', { htmlFor: id, className: 'prj-label' }, label),
    control);
}

export function ProjectDetailView(props: ProjectDetailViewProps): ReactElement {
  const { project, tab, busy, error, notice } = props;
  const now = props.now ?? Date.now();
  const sessionScopes = props.scopes;
  const canWrite = sessionScopes.includes('local');

  const children: ReactNode[] = [];
  children.push(h('p', { key: 'back' },
    h('button', { type: 'button', className: 'prj-back', onClick: props.onBack, 'aria-label': 'Back to projects' }, '← Projects')));
  children.push(h('h1', { key: 't', id: 'project-detail-heading', className: 'page-title' }, project.id));
  // Same underline tab strip as the app's area tabs (shared `Tabs`).
  children.push(h(Tabs<DetailTab>, {
    key: 'tabs',
    label: 'Project sections',
    value: tab,
    items: TABS,
    onChange: (id: DetailTab) => props.onTab?.(id),
    idPrefix: 'prj-tab-',
    panelId: (id: DetailTab) => `prj-panel-${id}`,
    className: 'area-tabs prj-tabs',
    tabClassName: 'area-tab br-tab prj-tab',
  }));

  if (error !== null) {
    children.push(h('div', { key: 'e', className: 'prj-alert prj-alert-error', role: 'alert' }, error));
  }
  if (notice !== null) {
    children.push(h('div', { key: 'n', className: 'prj-alert prj-alert-notice', role: 'status' }, notice));
  }

  const panel = (id: DetailTab, content: ReactNode): ReactNode =>
    h('div', {
      key: `panel-${id}`,
      className: 'prj-panel',
      role: 'tabpanel',
      id: `prj-panel-${id}`,
      'aria-labelledby': `prj-tab-${id}`,
      hidden: tab !== id,
      'aria-busy': busy !== null || undefined,
    }, tab === id ? content : null);

  // ---- Overview -----------------------------------------------------
  const overviewRows: ReactNode[] = [];
  const row = (key: string, label: string, value: ReactNode): void => {
    overviewRows.push(h('div', { key, className: 'prj-kv' },
      h('dt', { className: 'prj-k' }, label),
      h('dd', { className: 'prj-v' }, value)));
  };
  row('path', 'Repository path', project.repositoryPath
    ? h('span', { title: project.repositoryPath, className: 'prj-path' }, tildePath(project.repositoryPath))
    : '—');
  row('status', 'Status', props.active ? h('span', { className: 'ok' }, 'Active') : 'Registered');
  row('target', 'Target branch', project.targetBranch ?? '—');
  row('branch', 'Last task branch', props.branch ?? '—');
  row('tasks', 'Tasks', props.taskSummary === null
    ? '—'
    : [String(props.taskSummary.total), props.taskSummary.summary !== '' ? h('span', { key: 's', className: 'ov-muted' }, ` · ${props.taskSummary.summary}`) : '']);
  row('registered', 'Registered', project.createdAt ? timeLabel(Date.parse(project.createdAt), now) : '—');

  const activityBody: ReactNode = props.activity.length === 0
    ? h('p', { className: 'note prj-note', role: 'status' }, 'No recent activity recorded yet.')
    : h('ul', { className: 'prj-activity' }, props.activity.map((a, i) => {
        const label = a.label ?? a.kind;
        const mono = a.mono ?? true;
        return h('li', { key: `${a.createdAt}-${a.kind}-${i}`, className: 'prj-activity-row' },
          h('span', { className: mono ? 'prj-activity-kind' : 'prj-activity-label' }, label),
          a.detail !== '' ? h('span', { className: 'prj-activity-detail', title: a.detail }, a.detail) : null,
          h('span', { className: 'prj-activity-time' }, timeLabel(a.createdAt, now)));
      }));

  children.push(panel('overview', [
    h('dl', { key: 'kv', className: 'prj-kv-list' }, overviewRows),
    ...(props.readiness !== undefined ? [h('div', { key: 'rd' }, props.readiness)] : []),
    h('h3', { key: 'ah', className: 'prj-h' }, 'Recent activity'),
    h('div', { key: 'ab' }, activityBody),
  ]));

  // ---- Files (project-files-and-overview D7) --------------------------
  // Read-only tree + preview. Loading/empty/error/truncated/secret states
  // are explicit; badges are glyph + word (never colour alone); no control
  // writes a file here — "Open in editor" POSTs to the controller, which
  // spawns the user-configured editor (refusals naming `set editor.command`
  // shown verbatim; no vscode:// link anywhere).
  const files = props.files;
  const filesBody: ReactNode[] = [];
  if (!files) {
    filesBody.push(h('p', { key: 'fh', className: 'note prj-note', role: 'status' }, `Files for ${project.id} load when this tab opens.`));
  } else if (files.loading) {
    filesBody.push(h('p', { key: 'fl', className: 'note prj-note', role: 'status', 'aria-busy': 'true' }, 'Loading files…'));
  } else if (files.error !== null) {
    filesBody.push(h('div', { key: 'fe', className: 'prj-alert prj-alert-error', role: 'alert' }, files.error));
  } else if (files.entries.length === 0) {
    filesBody.push(h('p', { key: 'fm', className: 'note prj-note' }, `No files listed for ${project.id} yet.`));
  } else {
    const badge = (status: ProjectFileEntryView['gitStatus']): ReactNode => {
      if (status === null) return h('span', { key: 'b', className: 'prj-badge prj-badge-none' }, '— unknown');
      const glyph = status === 'clean' ? '✓' : status === 'modified' ? '●' : status === 'staged' ? '◆' : status === 'untracked' ? '?' : '⚠';
      return h('span', { key: 'b', className: `prj-badge prj-badge-${status}` }, `${glyph} ${status}`);
    };
    const rows = files.entries.map((entry) => {
      const selected = files.selectedPath === entry.path;
      const links: ReactNode[] = entry.touchedBy.map((link) =>
        h('button', {
          key: link.taskId,
          type: 'button',
          className: 'link-quiet mono-chip prj-file-task',
          'aria-label': `Open task ${link.taskId}`,
          onClick: () => (props.onFilesOpenTask ?? props.onOpenTask)?.(link.taskId),
        }, link.change ? `${link.taskId} · ${link.change}` : link.taskId));
      return h('div', {
        key: entry.path,
        className: `prj-file-row${selected ? ' prj-file-row-selected' : ''}`,
        role: 'treeitem',
        'aria-selected': selected,
        tabIndex: selected ? 0 : -1,
      },
        h('span', { className: 'prj-file-path' }, entry.path),
        entry.sizeBytes !== null ? h('span', { className: 'prj-file-size' }, `${entry.sizeBytes} B`) : null,
        badge(entry.gitStatus),
        links.length > 0 ? h('span', { className: 'prj-file-touched' }, ...links) : null);
    });
    filesBody.push(h('div', {
      key: 'ft',
      className: 'prj-file-tree',
      role: 'tree',
      'aria-label': `Files in ${project.id}`,
      onKeyDown: (e: { key: string; preventDefault: () => void }) => {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Enter' && e.key !== 'Escape') return;
        const paths = files.entries.map((en) => en.path);
        const at = files.selectedPath ? paths.indexOf(files.selectedPath) : -1;
        if (e.key === 'Escape') {
          e.preventDefault();
          document.getElementById('prj-tab-files')?.focus();
          return;
        }
        let next = at;
        if (e.key === 'ArrowDown') next = Math.min(paths.length - 1, at + 1);
        else if (e.key === 'ArrowUp') next = Math.max(0, at - 1);
        else if (e.key === 'Enter' && at >= 0) {
          e.preventDefault();
          props.onSelectFile?.(paths[at] as string);
          return;
        }
        if (next !== at && paths[next]) {
          e.preventDefault();
          props.onSelectFile?.(paths[next] as string);
        }
      },
    }, rows));
    if (files.truncated) {
      filesBody.push(h('p', { key: 'ftr', className: 'note prj-note', role: 'status' },
        'More files beyond this page. ',
        h('button', { key: 'lm', type: 'button', className: btnClass('secondary', 'btn-sm prj-file-more'), onClick: () => props.onLoadMoreFiles?.() }, 'Load more')));
    }
  }
  // Preview pane.
  const previewBody: ReactNode[] = [];
  if (files?.previewLoading) {
    previewBody.push(h('p', { key: 'pl', className: 'note prj-note', role: 'status', 'aria-busy': 'true' }, 'Loading preview…'));
  } else if (files?.previewError) {
    previewBody.push(h('p', { key: 'pe', className: 'prj-alert prj-alert-error', role: 'alert' }, files.previewError));
  } else if (files?.preview?.kind === 'text') {
    previewBody.push(h('pre', { key: 'pt', className: 'prj-file-preview' }, files.preview.content));
    if (files.preview.truncated) {
      previewBody.push(h('p', { key: 'ptr', className: 'note prj-note' }, 'Preview truncated at 256 KiB.'));
    }
  } else if (files?.preview?.kind === 'binary') {
    previewBody.push(h('p', { key: 'pb', className: 'note prj-note' }, 'Binary file — open in editor'));
  } else if (files?.preview?.kind === 'secret') {
    previewBody.push(h('p', { key: 'ps', className: 'note prj-note' }, 'Preview unavailable — looks like a secret'));
  }
  if (files?.selectedPath) {
    const selected = files.selectedPath;
    previewBody.push(h('button', {
      key: 'open',
      type: 'button',
      className: btnClass('primary', 'prj-file-open'),
      onClick: () => props.onOpenFileInEditor?.(selected),
    }, 'Open in editor'));
    if (files.openError) {
      previewBody.push(h('p', { key: 'oe', className: 'prj-alert prj-alert-error', role: 'alert' }, files.openError));
    }
  }
  children.push(panel('files', [
    h('div', { key: 'fb' }, filesBody),
    h('div', { key: 'fp', className: 'prj-file-preview-pane' }, previewBody),
  ]));

  // ---- Git & GitHub ---------------------------------------------------
  const gitChildren: ReactNode[] = [];
  if (props.remoteLoading) {
    gitChildren.push(h('p', { key: 'rl', className: 'note prj-note', role: 'status' }, 'Loading remote status…'));
  } else if (props.remote === null) {
    const form = props.connectForm ?? { url: '', scopes: [] as string[], authMethod: 'gh' };
    const toggle = (scope: string, on: boolean): void => {
      const next = on ? [...new Set([...form.scopes, scope])] : form.scopes.filter((s) => s !== scope);
      props.onConnectChange?.({ ...form, scopes: next });
    };
    gitChildren.push(h('p', { key: 'none', className: 'note prj-note' }, 'No remote connected. DevWeft checks that it can reach the repository, then stores only the URL, the approved scopes and the auth method name — never a credential.'));
    gitChildren.push(h('form', {
      key: 'cf',
      className: 'prj-form',
      onSubmit: (e: { preventDefault: () => void }) => { e.preventDefault(); props.onConnect?.(); },
    },
      field('Remote URL', 'prj-remote-url', h('input', {
        id: 'prj-remote-url',
        // Text, not type=url: local bare-repo paths (/srv/git/repo.git) are
        // valid remotes here, and the controller validates the value.
        type: 'text',
        inputMode: 'url',
        spellCheck: false,
        autoComplete: 'off',
        value: form.url,
        placeholder: 'https://github.com/you/repo.git or /path/to/bare.git',
        disabled: !canWrite || busy !== null,
        onChange: (e: { target: { value: string } }) => props.onConnectChange?.({ ...form, url: e.target.value, authMethod: authForUrl(e.target.value, form.authMethod) }),
      })),
      h('fieldset', { key: 'sc', className: 'prj-fieldset' },
        h('legend', { className: 'prj-label' }, 'Approved scopes'),
        REMOTE_SCOPES.map((scope) => h('label', { key: scope, className: 'prj-scope' },
          h('input', {
            type: 'checkbox',
            value: scope,
            checked: form.scopes.includes(scope),
            disabled: !canWrite || busy !== null,
            onChange: (e: { target: { checked: boolean } }) => toggle(scope, e.target.checked),
          }),
          h('span', { className: 'prj-scope-text' },
            h('span', { className: 'prj-scope-name' }, SCOPE_LABELS[scope]),
            h('span', { className: 'prj-scope-code' }, scope),
            h('span', { className: 'prj-scope-desc' }, SCOPE_DESCRIPTIONS[scope]))))),
      field('Authentication', 'prj-auth', h('select', {
        id: 'prj-auth',
        value: form.authMethod,
        disabled: !canWrite || busy !== null,
        onChange: (e: { target: { value: string } }) => props.onConnectChange?.({ ...form, authMethod: e.target.value }),
      }, REMOTE_AUTH_METHODS.map((m) => h('option', { key: m, value: m }, AUTH_METHOD_LABELS[m])))),
      h('p', { key: 'ah', className: 'note prj-note' }, `${AUTH_METHOD_HELP[form.authMethod] ?? ''} Pull requests and issues always use the GitHub CLI.`),
      h('button', {
        key: 'go', type: 'submit', id: 'prj-connect', className: btnClass('primary'),
        disabled: !canWrite || busy !== null || form.url.trim() === '',
        title: canWrite ? undefined : 'Needs a session with local scope.',
      }, busy === 'connect' ? 'Connecting…' : 'Connect remote')));
  } else {
    const remote = props.remote;
    gitChildren.push(h('div', { key: 'st', className: 'prj-remote-status' },
      h('p', null, h('span', { className: 'ok' }, 'Connected'),
        h('span', { className: 'prj-path gp-path', title: remote.url }, ` ${remote.url}`)),
      h('p', { className: 'note prj-note' }, `Authentication: ${remote.auth}. ${AUTH_METHOD_HELP[remote.auth] ?? ''} No credential is stored or shown.`),
      h('p', { className: 'note prj-note' }, 'Merges to protected branches stay human-approved (ADR-028): DevWeft never pushes protected branches and never changes repository settings.')));
    const selected = props.selectedScopes ?? remote.scopes;
    const toggleScope = (scope: string, on: boolean): void => {
      const next = on ? [...new Set([...selected, scope])] : selected.filter((s) => s !== scope);
      props.onScopesChange?.(next);
    };
    gitChildren.push(h('fieldset', { key: 'sc', className: 'prj-fieldset' },
      h('legend', { className: 'prj-label' }, 'Approved scopes'),
      REMOTE_SCOPES.map((scope) => h('label', { key: scope, className: 'prj-scope' },
        h('input', {
          type: 'checkbox',
          value: scope,
          checked: selected.includes(scope),
          disabled: !canWrite || busy !== null,
          onChange: (e: { target: { checked: boolean } }) => toggleScope(scope, e.target.checked),
        }),
        h('span', { className: 'prj-scope-text' },
          h('span', { className: 'prj-scope-name' }, SCOPE_LABELS[scope]),
          h('span', { className: 'prj-scope-code' }, scope),
          h('span', { className: 'prj-scope-desc' }, SCOPE_DESCRIPTIONS[scope])))),
      h('button', {
        key: 'save', type: 'button', className: btnClass('primary'),
        disabled: !canWrite || busy !== null,
        title: canWrite ? undefined : 'Needs a session with local scope.',
        onClick: () => props.onSaveScopes?.(),
      }, busy === 'scopes' ? 'Saving…' : 'Change scopes')));

    // Push preview + confirm. The remote URL appears once in the header
    // line, never per row; only the first five rows show until expanded.
    const preview = props.pushPreview ?? [];
    const pushScopeReason = actionDisabledReason({ sessionScopes, action: 'push', remote });
    const showAll = props.pushShowAll === true;
    // A row with a push outcome stays visible even past the fifth.
    const visiblePreview = showAll ? preview : preview.filter((r, i) => i < 5 || props.pushOutcomes?.[r.branch]);
    const chosen = branchesToPush(preview, props.pushSelected ?? []);
    const pushable = preview.filter((r) => r.refused === null).map((r) => r.branch);
    const locked = !canWrite || busy !== null;
    gitChildren.push(h('h3', { key: 'ph', className: 'prj-h' }, `Push task branches → ${remote.url}`));
    gitChildren.push(h('p', { key: 'pn', className: 'note prj-note' }, 'Select the branches to push. Each is pushed once and nothing is forced.'));
    if (preview.length === 0) {
      gitChildren.push(h('p', { key: 'pe', className: 'note prj-note' }, 'No task branches recorded yet — branches appear here once tasks run.'));
    } else {
      gitChildren.push(h('ul', { key: 'pl', className: 'prj-push-list' }, visiblePreview.map((r) => {
        const outcome = props.pushOutcomes?.[r.branch];
        return h('li', { key: r.branch, className: 'prj-push-row' },
          h('label', { className: 'prj-scope' },
            h('input', {
              type: 'checkbox',
              checked: chosen.includes(r.branch),
              disabled: locked || r.refused !== null || props.pushConfirm === true,
              onChange: (e: { target: { checked: boolean } }) => props.onPushSelect?.(e.target.checked ? [...chosen, r.branch] : chosen.filter((b) => b !== r.branch)),
            }),
            h('code', { className: 'prj-push-branch' }, r.branch)),
          r.refused !== null
            ? h('span', { className: 'prj-refused' }, r.refused)
            : outcome ? h('span', { className: outcome.ok ? 'ok' : 'prj-refused', role: 'status' }, pushOutcomeMessage(outcome)) : null);
      })));
      const toggles: ReactNode[] = [];
      if (preview.length > 5) {
        toggles.push(h('button', {
          key: 'pt', type: 'button', className: 'prj-toggle',
          'aria-expanded': showAll,
          onClick: () => props.onTogglePushList?.(!showAll),
        }, showAll ? 'Show fewer' : `Show all ${preview.length}`));
      }
      if (pushable.length > 1 && !props.pushConfirm) {
        const all = chosen.length === pushable.length;
        toggles.push(h('button', {
          key: 'pa', type: 'button', className: 'prj-toggle', disabled: locked,
          onClick: () => props.onPushSelect?.(all ? [] : pushable),
        }, all ? 'Clear selection' : 'Select all'));
      }
      if (toggles.length > 0) gitChildren.push(h('div', { key: 'ptg', className: 'prj-actions' }, toggles));
    }
    if (props.pushConfirm) {
      gitChildren.push(h('div', { key: 'pc', className: 'prj-confirm', role: 'alertdialog', 'aria-label': 'Confirm push' },
        h('p', null, `Push ${chosen.length} branch(es) to ${remote.url}?`),
        h('p', { className: 'note prj-note prj-path' }, chosen.join(', ')),
        h('div', { className: 'prj-actions' },
          h('button', { type: 'button', className: btnClass('primary'), disabled: busy !== null, onClick: () => props.onPushConfirm?.() }, busy === 'push' ? 'Pushing…' : 'Confirm push'),
          h('button', { className: 'btn btn-secondary', type: 'button', onClick: () => props.onPushCancel?.(), disabled: busy !== null }, 'Cancel')) ));
    } else {
      gitChildren.push(h('button', {
        key: 'pb', type: 'button', className: btnClass('primary'),
        disabled: locked || chosen.length === 0,
        title: pushScopeReason ?? undefined,
        onClick: () => props.onPushPreview?.(),
      }, 'Preview push'));
      if (pushScopeReason !== null && canWrite && pushable.length === 0) {
        gitChildren.push(h('p', { key: 'pr', className: 'note prj-note', role: 'note' }, pushScopeReason));
      } else if (canWrite && pushable.length > 0 && chosen.length === 0) {
        gitChildren.push(h('p', { key: 'pr', className: 'note prj-note', role: 'note' }, 'Select at least one branch to push.'));
      }
    }

    // GitHub.
    const gh = props.githubForm ?? EMPTY_GITHUB_FORM;
    const setGh = (change: Partial<GithubFormState>): void => props.onGithubFormChange?.({ ...gh, ...change });
    const prReason = actionDisabledReason({ sessionScopes, action: 'open-pr', remote });
    const issuesReason = actionDisabledReason({ sessionScopes, action: 'read-issues', remote });
    const commentReason = actionDisabledReason({ sessionScopes, action: 'comment-issues', remote });
    const heads = preview.map((r) => r.branch).filter((b) => taskBranchOf(b) !== null);
    const head = heads.includes(gh.branch) ? gh.branch : '';
    const note = (key: string, text: string | null): ReactNode => (text === null ? null : h('p', { key, className: 'note prj-note' }, text));
    const input = (key: keyof GithubFormState) => (e: { target: { value: string } }) => setGh({ [key]: e.target.value });
    gitChildren.push(h('h3', { key: 'gh', className: 'prj-h' }, 'GitHub'));
    gitChildren.push(h('p', { key: 'gn', className: 'note prj-note' }, 'GitHub runs through the gh CLI with the approved scopes. No credential is shown here, and merges to protected branches stay human-approved (ADR-028).'));
    gitChildren.push(h('div', { key: 'gprf', className: 'prj-form' },
      field('Branch for pull request', 'prj-pr-branch', h('select', {
        id: 'prj-pr-branch', value: head, disabled: prReason !== null || busy !== null || heads.length === 0, onChange: input('branch'),
      }, h('option', { value: '' }, 'Choose a branch'), heads.map((b) => h('option', { key: b, value: b }, b)))),
      h('div', { className: 'prj-actions' }, h('button', {
        type: 'button', className: btnClass('primary'), disabled: prReason !== null || busy !== null || head === '',
        title: prReason ?? undefined, onClick: () => { if (head !== '') props.onGithubOpenPr?.(head); },
      }, 'Open pull request')),
      note('gpr', prReason ?? (heads.length === 0 ? 'No task branches yet. Branches appear here once tasks run.'
        : head === '' ? 'Choose a branch to open a pull request into ai/integration. Push both branches first.' : null))));
    gitChildren.push(h('div', { key: 'ga', className: 'prj-actions' },
      h('button', { className: 'btn btn-secondary',
        type: 'button', disabled: issuesReason !== null || busy !== null,
        title: issuesReason ?? undefined, onClick: () => props.onGithubReadIssues?.(),
      }, 'Read issues')));
    if (issuesReason !== prReason) gitChildren.push(note('gir', issuesReason));
    if (props.issues && props.issues.length > 0) {
      gitChildren.push(h('ul', { key: 'il', className: 'prj-activity prj-issues' }, props.issues.map((issue, i) =>
        h('li', { key: i, className: 'prj-activity-row' },
          h('span', { className: 'prj-activity-kind' }, `#${String(issue.number ?? '—')}`),
          typeof issue.title === 'string' ? h('span', null, issue.title) : null,
          typeof issue.state === 'string' ? h('span', { className: 'ov-muted' }, issue.state) : null,
          commentReason === null && typeof issue.number === 'number'
            ? h('button', {
                type: 'button', className: 'prj-toggle', disabled: busy !== null,
                'aria-label': `Comment on issue ${issue.number}`,
                onClick: () => { setGh({ issue: String(issue.number) }); document.getElementById('prj-comment')?.focus(); },
              }, 'Comment')
            : null))));
    }
    const commentOff = commentReason !== null || busy !== null;
    gitChildren.push(h('form', {
      key: 'gcf', className: 'prj-form',
      onSubmit: (e: { preventDefault: () => void }) => { e.preventDefault(); props.onGithubComment?.(); },
    },
      field('Issue number', 'prj-issue', h('input', { id: 'prj-issue', type: 'text', inputMode: 'numeric', autoComplete: 'off', value: gh.issue, disabled: commentOff, onChange: input('issue') })),
      field('Comment', 'prj-comment', h('textarea', { id: 'prj-comment', rows: 3, value: gh.comment, disabled: commentOff, onChange: input('comment') })),
      h('div', { className: 'prj-actions' }, h('button', {
        type: 'submit', className: btnClass('secondary'), disabled: commentOff || commentRequest(gh) === null, title: commentReason ?? undefined,
      }, 'Post comment')),
      note('gcr', commentReason !== prReason ? commentReason
        : commentReason !== null && !remote.scopes.includes('comment-issues') ? actionDisabledReason({ sessionScopes: ['local'], action: 'comment-issues', remote }) : null)));
    if (busy === 'github') gitChildren.push(h('p', { key: 'gw', className: 'note prj-note', role: 'status' }, 'Contacting GitHub…'));
    else if (props.githubOutcome) {
      const msg = githubOutcomeMessage(props.githubOutcome);
      gitChildren.push(h('p', { key: 'go2', className: props.githubOutcome.ok ? 'ok' : 'prj-refused', role: 'status' }, msg));
    }

    // Disconnect.
    if (props.disconnectConfirm) {
      gitChildren.push(h('div', { key: 'dc', className: 'prj-confirm', role: 'alertdialog', 'aria-label': 'Confirm disconnect' },
        h('p', null, 'Disconnect this remote? Local branches and commits are kept; DevWeft just forgets the remote record.'),
        h('div', { className: 'prj-actions' },
          h('button', { type: 'button', className: btnClass('destructive'), disabled: busy !== null, onClick: () => props.onDisconnect?.() }, busy === 'disconnect' ? 'Disconnecting…' : 'Confirm disconnect'),
          h('button', { className: 'btn btn-secondary', type: 'button', onClick: () => props.onDisconnectCancel?.(), disabled: busy !== null }, 'Cancel')) ));
    } else {
      gitChildren.push(h('button', {
        key: 'db', type: 'button', className: btnClass('destructive'),
        disabled: !canWrite || busy !== null,
        title: canWrite ? undefined : 'Needs a session with local scope.',
        onClick: () => props.onDisconnectAsk?.(),
      }, 'Disconnect remote'));
    }
  }

  if (!canWrite && tab === 'git') {
    gitChildren.push(h('p', { key: 'sr', className: 'note prj-note', role: 'note' },
      'Mutations need a session with local scope. Re-run `devweft ui` to open a fresh session.'));
  }
  children.push(panel('git', gitChildren));

  // ---- Onboarding -----------------------------------------------------
  const obReason = actionDisabledReason({ sessionScopes, action: 'onboarding' });
  const obBusy = busy === 'onboarding';
  const obChildren: ReactNode[] = [
    h('p', { key: 'in', className: 'note prj-note' }, 'Nothing runs until you choose (DW-015). Scan indexes the repository; import creates draft tasks from existing specs or issues; skip records the choice and starts nothing.'),
  ];
  const card = (key: string, title: string, body: ReactNode, action: ReactNode): ReactNode =>
    h('div', { key, className: 'prj-card' }, h('h3', { className: 'prj-card-title' }, title), body, action);
  obChildren.push(card('scan', 'Scan repository',
    h('p', { className: 'note prj-note' }, 'Re-index this repository’s documents (no tasks, no model calls).'),
    h('button', { type: 'button', className: btnClass('primary'), disabled: obReason !== null || obBusy, title: obReason ?? undefined, onClick: () => props.onOnboarding?.('analyse') }, obBusy ? 'Scanning…' : 'Scan repository')));
  const source = props.onboardingSource ?? 'openspec';
  obChildren.push(card('import', 'Import existing specs or issues',
    h('div', { className: 'prj-form' },
      field('Source', 'prj-ob-source', h('select', {
        id: 'prj-ob-source',
        value: source,
        disabled: obReason !== null || obBusy,
        onChange: (e: { target: { value: string } }) => props.onOnboardingSource?.(e.target.value as ImportSourceView),
      },
        h('option', { value: 'openspec' }, 'OpenSpec changes'),
        h('option', { value: 'markdown' }, 'Markdown files'),
        h('option', { value: 'issues' }, 'GitHub issues (needs read-issues scope)'))),
      source === 'markdown'
        ? field('Path (project-relative, optional)', 'prj-ob-path', h('input', {
            id: 'prj-ob-path', type: 'text', value: props.onboardingPath ?? '',
            placeholder: 'docs/specs',
            disabled: obReason !== null || obBusy,
            onChange: (e: { target: { value: string } }) => props.onOnboardingPath?.(e.target.value),
          }))
        : null),
    h('button', { type: 'button', className: btnClass('primary'), disabled: obReason !== null || obBusy, title: obReason ?? undefined, onClick: () => props.onOnboarding?.('import') }, obBusy ? 'Importing…' : 'Import')));
  obChildren.push(card('skip', 'Skip for now',
    h('p', { className: 'note prj-note' }, 'Record the choice and start nothing. You can onboard later any time.'),
    h('button', { className: 'btn btn-secondary', type: 'button', disabled: obReason !== null || obBusy, title: obReason ?? undefined, onClick: () => props.onOnboarding?.('skip') }, 'Skip for now')));
  obChildren.push(h('p', { key: 'mn', className: 'note prj-note' }, manualOnboardingNote()));
  const result = props.onboardingResult;
  if (result) {
    const lines: ReactNode[] = [h('p', { key: 'rc', className: 'ok', role: 'status' }, `Onboarding choice “${result.choice}” completed.`)];
    if (result.sync) {
      lines.push(h('p', { key: 'sy', className: 'note prj-note' },
        `Index: ${result.sync.added} added · ${result.sync.updated} updated · ${result.sync.removed} removed · ${result.sync.skipped} skipped.`));
    }
    if (result.imported.length > 0) {
      lines.push(h('ul', { key: 'im', className: 'prj-activity' }, result.imported.map((i) =>
        h('li', { key: i.taskId, className: 'prj-activity-row' },
          h('span', { className: 'prj-activity-kind' }, `${i.source}: ${i.sourceRef}`),
          h('span', null, i.taskId),
          h('span', { className: 'ov-muted' }, i.created ? 'created' : 'already imported')))));
    } else if (result.tasks.length > 0) {
      lines.push(h('p', { key: 'tk', className: 'note prj-note' }, `Tasks: ${result.tasks.join(', ')}`));
    }
    obChildren.push(h('div', { key: 'res', className: 'prj-result', role: 'status', 'aria-busy': obBusy || undefined }, lines));
  } else if (obBusy) {
    obChildren.push(h('p', { key: 'busy', className: 'note prj-note', role: 'status', 'aria-busy': 'true' }, 'Onboarding is running…'));
  }
  if (obReason !== null) obChildren.push(h('p', { key: 'reason', className: 'note prj-note' }, obReason));
  children.push(panel('onboarding', obChildren));

  // ---- Danger zone ------------------------------------------------------
  const confirmText = props.confirmText ?? '';
  const canRemove = canWrite && removeConfirmMatches(project.id, confirmText) && busy === null;
  children.push(panel('danger', [
    h('div', { key: 'dz', className: 'prj-danger' },
      h('h3', { className: 'prj-h' }, 'Remove project'),
      h('p', { className: 'note prj-note' }, 'This removes the project from DevWeft’s registry. Checkouts and branches on disk are not deleted — they stay exactly where they are. A project with non-terminal tasks cannot be removed.'),
      field(`Type ${project.id} to confirm`, 'prj-remove-confirm', h('input', {
        id: 'prj-remove-confirm',
        type: 'text',
        value: confirmText,
        placeholder: project.id,
        disabled: !canWrite || busy !== null,
        'aria-describedby': 'prj-remove-hint',
        onChange: (e: { target: { value: string } }) => props.onConfirmText?.(e.target.value),
      })),
      h('p', { key: 'hint', id: 'prj-remove-hint', className: 'note prj-note' },
        canWrite ? `Removal unlocks when the text above matches “${project.id}” exactly.` : 'Needs a session with local scope. Re-run `devweft ui` to open a fresh session.'),
      h('button', {
        type: 'button', id: 'prj-remove', className: btnClass('destructive'),
        disabled: !canRemove,
        title: canWrite ? undefined : 'Needs a session with local scope.',
        onClick: () => props.onRemove?.(),
      }, busy === 'remove' ? 'Removing…' : 'Remove project')),
  ]));

  return h('section', { className: 'prj-page', 'aria-labelledby': 'project-detail-heading' }, children);
}
