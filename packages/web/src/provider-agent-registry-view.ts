// Provider/agent registry list markup (R-U02b, UF-06/UF-07/UF-08;
// ADR-019/041): the registered-records tables the hub and the Agents
// page render beside discovered rows — JSX-free like `providers-view.ts`
// so `node --test` server-renders every state. Every row control is
// wired to its named action (test/enable/disable/edit/delete); nothing
// decorative renders. State is icon + word, never colour alone, and a
// disabled provider carrying running work shows the count as text.
import { tildePath } from './settings.ts';
import { createElement, type ReactElement, type ReactNode } from 'react';
import type { FailureState } from './failure.ts';
import type { AgentRecordView, ProviderRecordView } from './api.ts';
import type { ConnectionTestResult } from './setup-model.ts';
import { btnClass, EmptyStateView, RowMenu, type RowMenuItem } from './primitives-view.ts';
import { verdictText } from './setup-model.ts';
import {
  AGENTS_EMPTY_HINT,
  REGISTRY_EMPTY_HINT,
  REGISTRY_EMPTY_MESSAGE,
  agentStateWord,
  providerStateWord,
  type RegistryActionPolicy,
} from './provider-agent-model.ts';

const h = createElement;

// ---------------------------------------------------------------------------
// Shared chrome: failure panel, loading skeleton, contextual empty state.
// ---------------------------------------------------------------------------

export function registryFailurePanel(failure: FailureState, onRetry: () => void): ReactElement {
  const children: ReactNode[] = [
    h('h2', { key: 'h' }, failure.kind === 'not-admitted' ? 'Not admitted' : 'Request failed'),
    h('p', { key: 'm' }, failure.message),
  ];
  if (failure.retryable) {
    children.push(h('button', { className: 'btn btn-secondary', key: 'r', type: 'button', onClick: onRetry }, 'Retry'));
  }
  return h('section', { className: 'panel', role: 'status', 'aria-label': 'Request state' }, children);
}

export function registryLoading(heading: string): ReactElement {
  return h(
    'div',
    { className: 'setup-skeleton', 'aria-hidden': 'true' },
    h('div', { className: 'skeleton skeleton-row' }),
    h('div', { className: 'skeleton skeleton-row' }),
    h('span', { className: 'sr-only', role: 'status' }, heading),
  );
}

function emptyState(message: string, hint: string, canAdd: boolean, onAdd: () => void, addLabel: string): ReactElement {
  return h(EmptyStateView, {
    message,
    hint,
    ...(canAdd ? { actionLabel: addLabel, onAction: onAdd } : {}),
  });
}

// ---------------------------------------------------------------------------
// Kebab row menu: the shared RowMenu primitive (2.5/D6 generalised from
// the tasks-page reference) — ⋯ button, aria-haspopup menu, disabled
// items with title reasons, Esc closes and refocuses the button.
// Every activation closes the menu first (no stale menu over a dialog).
// ---------------------------------------------------------------------------

/** Every menu activation closes the menu first (no stale menu over a dialog). */
function act(props: { onToggleMenu: (id: string | null) => void }, fn: () => void): () => void {
  return () => {
    props.onToggleMenu(null);
    fn();
  };
}

// ---------------------------------------------------------------------------
// Providers registry table (rendered inside the hub after discovered rows)
// ---------------------------------------------------------------------------

export interface ProvidersRegistrySectionProps {
  /** null = loading; [] = loaded empty. */
  providers: readonly ProviderRecordView[] | null;
  failure: FailureState | null;
  policy: RegistryActionPolicy;
  /** Vault fingerprints by key id (metadata only) for the bound-key badge. */
  keyFingerprints: Readonly<Record<string, string>>;
  testResults: Record<string, ConnectionTestResult>;
  testFailures: Record<string, FailureState>;
  testingId: string | null;
  /** Row id whose kebab menu is open (null = none). */
  openMenuId: string | null;
  onRetry: () => void;
  onAdd: () => void;
  onTest: (id: string) => void;
  onEnable: (id: string) => void;
  onDisable: (id: string) => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  onToggleMenu: (id: string | null) => void;
}

function providerMenuItems(row: ProviderRecordView, props: ProvidersRegistrySectionProps): RowMenuItem[] {
  const name = row.displayName ?? row.id;
  const items: RowMenuItem[] = [];
  if (props.policy.canEnableProvider && !row.enabled) {
    items.push({ label: `Enable ${name}`, onSelect: act(props, () => props.onEnable(row.id)) });
  }
  if (props.policy.canDisable && row.enabled) {
    items.push({ label: `Disable ${name}`, onSelect: act(props, () => props.onDisable(row.id)) });
  }
  if (props.policy.canEditProvider) {
    items.push({ label: `Edit ${name}`, onSelect: act(props, () => props.onEdit(row.id)) });
  }
  if (props.policy.canDeleteProvider) {
    items.push({ label: `Delete ${name}`, destructive: true, onSelect: act(props, () => props.onDelete(row.id)) });
  }
  return items;
}

/** True when the row has at least one wired action the session may attempt. */
function providerHasActions(row: ProviderRecordView, policy: RegistryActionPolicy): boolean {
  return (
    (policy.canEnableProvider && !row.enabled) ||
    (policy.canDisable && row.enabled) ||
    policy.canEditProvider ||
    policy.canDeleteProvider
  );
}

export function ProvidersRegistrySection(props: ProvidersRegistrySectionProps): ReactElement {
  if (props.failure) return registryFailurePanel(props.failure, props.onRetry);
  const head: ReactNode[] = [h('h3', { key: 'h', id: 'providers-registry-heading' }, 'Registered providers')];
  if (props.providers === null) {
    head.push(h('div', { key: 'load' }, registryLoading('Loading registered providers…')));
    return h('section', { className: 'panel providers-registry', 'aria-labelledby': 'providers-registry-heading' }, head);
  }
  if (props.providers.length === 0) {
    head.push(
      emptyState(REGISTRY_EMPTY_MESSAGE, REGISTRY_EMPTY_HINT, props.policy.canCreate, props.onAdd, 'Add provider'),
    );
    return h('section', { className: 'panel providers-registry', 'aria-labelledby': 'providers-registry-heading' }, head);
  }
  const rows: ReactNode[] = [];
  for (const row of props.providers) {
    const state = providerStateWord(row);
    const name = row.displayName ?? row.id;
    const fp = row.keyId !== undefined ? props.keyFingerprints[row.keyId] : undefined;
    const testing = props.testingId === row.id;
    const result = props.testResults[row.id];
    const failure = props.testFailures[row.id];
    rows.push(
      h(
        'tr',
        { key: row.id },
        h(
          'td',
          { className: 'gp-ellipsis' },
          h('span', { className: 'ov-strong' }, name),
          h('span', { className: 'gp-muted' }, ` (${row.id})`),
          fp !== undefined ? h('span', { className: 'gp-muted' }, ` · key …${fp}`) : null,
        ),
        h('td', null, row.kind === 'custom' ? 'Custom' : row.kind === 'known' ? 'Known' : 'Local'),
        h('td', { className: 'gp-ellipsis gp-mono', title: row.baseUrl ?? undefined }, row.baseUrl ?? h('span', { className: 'gp-muted' }, '—')),
        h(
          'td',
          null,
          h(
            'span',
            { className: `ov-tone-${state.tone}` },
            h('span', { 'aria-hidden': 'true' }, state.glyph),
            ` ${state.word}`,
          ),
        ),
        h(
          'td',
          { className: 'gp-actions lc-menu-cell' },
          props.policy.canDisable || props.policy.canEnableProvider
            ? h('button', {
                key: 'test',
                type: 'button',
                className: btnClass('secondary', 'btn-sm'),
                disabled: testing,
                onClick: () => props.onTest(row.id),
                'aria-label': testing ? `Testing ${name}…` : `Test ${name}`,
              }, testing ? 'Testing…' : 'Test')
            : null,
          // No kebab when the session may attempt nothing on this row:
          // a menu that can only say "no actions" would be a placeholder.
          providerHasActions(row, props.policy)
            ? h(RowMenu, {
                key: 'menu',
                label: `Actions for ${name}`,
                open: props.openMenuId === `provider:${row.id}`,
                disabled: testing,
                onToggle: () => props.onToggleMenu(props.openMenuId === `provider:${row.id}` ? null : `provider:${row.id}`),
                onClose: () => props.onToggleMenu(null),
                items: providerMenuItems(row, props),
              })
            : null,
        ),
      ),
    );
    if (result || failure) {
      rows.push(
        h(
          'tr',
          { key: `${row.id}-outcome`, className: 'gp-confirm' },
          h(
            'td',
            { colSpan: 5 },
            result ? h('p', { role: 'status' }, `${name} — ${verdictText(result.ok ? 'Connected' : 'Rejected', result.detail)}`) : null,
            failure ? h('p', { role: 'status' }, failure.message) : null,
          ),
        ),
      );
    }
  }
  head.push(
    h('div', { key: 'rows', className: 'gp-wrap', role: 'region', 'aria-label': 'Registered providers table', tabIndex: 0 }, h('table', { className: 'gp-table gp-providers' },
      h('thead', null, h('tr', null,
        h('th', null, 'Provider'),
        h('th', null, 'Kind'),
        h('th', null, 'Endpoint'),
        h('th', null, 'State'),
        h('th', { className: 'gp-col-test' }, h('span', { className: 'sr-only' }, 'Actions')),
      )),
      h('tbody', null, rows),
    )),
  );
  if (props.policy.canCreate) {
    head.push(
      h(
        'p',
        { key: 'add', className: 'gp-muted' },
        h('button', { type: 'button', className: btnClass('primary'), onClick: props.onAdd }, 'Add provider'),
        `  A custom endpoint is probed only when you test it; registration makes no network call.`,
      ),
    );
  }
  return h('section', { className: 'panel providers-registry', 'aria-labelledby': 'providers-registry-heading' }, head);
}

// ---------------------------------------------------------------------------
// Agents registry table (rendered inside the Agents page)
// ---------------------------------------------------------------------------

export interface AgentsRegistrySectionProps {
  agents: readonly AgentRecordView[] | null;
  failure: FailureState | null;
  policy: RegistryActionPolicy;
  openMenuId: string | null;
  onRetry: () => void;
  onAdd: () => void;
  onEnable: (id: string) => void;
  onDisable: (id: string) => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  onToggleMenu: (id: string | null) => void;
}

function agentMenuItems(row: AgentRecordView, props: AgentsRegistrySectionProps): RowMenuItem[] {
  const name = row.displayName ?? row.id;
  const items: RowMenuItem[] = [];
  if (props.policy.canEnableAgent && !row.enabled) {
    items.push({ label: `Enable ${name}`, onSelect: act(props, () => props.onEnable(row.id)) });
  }
  if (props.policy.canDisable && row.enabled) {
    items.push({ label: `Disable ${name}`, onSelect: act(props, () => props.onDisable(row.id)) });
  }
  if (props.policy.canEditAgent && row.kind === 'custom-cli') {
    items.push({ label: `Edit ${name}`, onSelect: act(props, () => props.onEdit(row.id)) });
  }
  if (props.policy.canDeleteAgent && row.kind === 'custom-cli') {
    items.push({ label: `Delete ${name}`, destructive: true, onSelect: act(props, () => props.onDelete(row.id)) });
  }
  return items;
}

/** True when the row has at least one wired action the session may attempt. */
function agentHasActions(row: AgentRecordView, policy: RegistryActionPolicy): boolean {
  return (
    (policy.canEnableAgent && !row.enabled) ||
    (policy.canDisable && row.enabled) ||
    (policy.canEditAgent && row.kind === 'custom-cli') ||
    (policy.canDeleteAgent && row.kind === 'custom-cli')
  );
}

export function AgentsRegistrySection(props: AgentsRegistrySectionProps): ReactElement {
  if (props.failure) return registryFailurePanel(props.failure, props.onRetry);
  const head: ReactNode[] = [h('h3', { key: 'h', id: 'agents-registry-heading' }, 'Registered agents')];
  if (props.agents === null) {
    head.push(h('div', { key: 'load' }, registryLoading('Loading registered agents…')));
    return h('section', { className: 'panel agents-registry', 'aria-labelledby': 'agents-registry-heading' }, head);
  }
  if (props.agents.length === 0) {
    head.push(emptyState(REGISTRY_EMPTY_MESSAGE, AGENTS_EMPTY_HINT, props.policy.canCreate, props.onAdd, 'Add custom agent'));
    return h('section', { className: 'panel agents-registry', 'aria-labelledby': 'agents-registry-heading' }, head);
  }
  const rows: ReactNode[] = props.agents.map((row) => {
    const state = agentStateWord(row);
    const name = row.displayName ?? row.id;
    const exe = row.command !== undefined && row.command.length > 0 ? row.command[0] : undefined;
    return h(
      'tr',
      { key: row.id },
      h(
        'td',
        { className: 'gp-ellipsis' },
        h('span', { className: 'ov-strong' }, name),
        h('span', { className: 'gp-muted' }, ` (${row.id})`),
      ),
      h('td', null, row.kind === 'discovered' ? 'Discovered' : 'Custom CLI'),
      h(
        'td',
        { className: 'gp-ellipsis gp-mono', title: exe ?? undefined },
        exe === undefined ? h('span', { className: 'gp-muted' }, '—') : tildePath(exe),
      ),
      h('td', null, row.sandboxLevel ?? '—'),
      h(
        'td',
        null,
        h(
          'span',
          { className: `ov-tone-${state.tone}` },
          h('span', { 'aria-hidden': 'true' }, state.glyph),
          ` ${state.word}`,
        ),
      ),
      h(
        'td',
        { className: 'gp-actions lc-menu-cell' },
        // No kebab when the session may attempt nothing on this row (see
        // the providers section): never a placeholder control.
        agentHasActions(row, props.policy)
          ? h(RowMenu, {
              key: 'menu',
              label: `Actions for ${name}`,
              open: props.openMenuId === `agent:${row.id}`,
              onToggle: () => props.onToggleMenu(props.openMenuId === `agent:${row.id}` ? null : `agent:${row.id}`),
              onClose: () => props.onToggleMenu(null),
              items: agentMenuItems(row, props),
            })
          : null,
      ),
    );
  });
  head.push(
    h('div', { key: 'rows', className: 'gp-wrap', role: 'region', 'aria-label': 'Registered agents table', tabIndex: 0 }, h('table', { className: 'gp-table gp-agents' },
      h('thead', null, h('tr', null,
        h('th', null, 'Agent'),
        h('th', null, 'Kind'),
        h('th', null, 'Executable'),
        h('th', null, 'Sandbox'),
        h('th', null, 'State'),
        h('th', { className: 'gp-col-test' }, h('span', { className: 'sr-only' }, 'Actions')),
      )),
      h('tbody', null, rows),
    )),
  );
  if (props.policy.canCreate) {
    head.push(
      h(
        'p',
        { key: 'add', className: 'gp-muted' },
        h('button', { type: 'button', className: btnClass('primary'), onClick: props.onAdd }, 'Add custom agent'),
        `  Detected agents are seeded by discovery and can only be enabled or disabled here.`,
      ),
    );
  }
  return h('section', { className: 'panel agents-registry', 'aria-labelledby': 'agents-registry-heading' }, head);
}
