// R-U02b registry render: server-rendered kebab menus, state words
// with running counts, explicit empty/loading/error states, the modal
// dialogs (labelled fields, password key field, inline validation),
// the delete confirmation with reassignment offer, and the no-secret
// guarantee (a secret value never reaches the DOM text). Skips cleanly
// without react-dom, like the other render suites.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dependencyAvailable } from './deps.ts';

const available = dependencyAvailable('react-dom');
const SKIP_MSG = 'SKIP: react-dom not installed (run npm install at the workspace root to install web dependencies)';

const PROVIDERS = [
  { id: 'acme', kind: 'custom', displayName: 'Acme', baseUrl: 'https://api.acme.example/v1', enabled: true, createdAt: 1, updatedAt: 1 },
  { id: 'beta', kind: 'known', displayName: null, baseUrl: 'https://beta.example/v1', keyId: 'key-1', enabled: false, runningOnDisabledCount: 2, createdAt: 1, updatedAt: 1 },
];
const AGENTS = [
  { id: 'opencode', kind: 'discovered', displayName: null, command: ['/usr/bin/opencode'], sandboxLevel: 'L1', enabled: true, createdAt: 1, updatedAt: 1 },
  { id: 'my-cli', kind: 'custom-cli', displayName: 'Mine', command: ['/usr/local/bin/my-cli', 'run'], sandboxLevel: 'L0', enabled: false, createdAt: 1, updatedAt: 1 },
];

async function render(mod: string, exportName: string, props: Record<string, unknown>): Promise<string> {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const m = await import(mod);
  return renderToStaticMarkup(React.createElement(m[exportName] as never, props));
}

const basePolicy = {
  canCreate: true, canEnableProvider: true, canEnableAgent: true, canDisable: true,
  canEditProvider: true, canEditAgent: true, canDeleteProvider: true, canDeleteAgent: true,
};

test('registered provider rows carry kind, icon+state word and running count beside Disabled (scenario: Registered records render beside discovered rows; Running-on-disabled count is visible)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await render('../src/provider-agent-registry-view.ts', 'ProvidersRegistrySection', {
    providers: PROVIDERS, failure: null, policy: basePolicy, keyFingerprints: { 'key-1': 'wxyz' },
    testResults: {}, testFailures: {}, testingId: null, openMenuId: null,
    onRetry: () => undefined, onAdd: () => undefined, onTest: () => undefined,
    onEnable: () => undefined, onDisable: () => undefined, onEdit: () => undefined,
    onDelete: () => undefined, onToggleMenu: () => undefined,
  });
  assert.match(html, /Registered providers/);
  assert.match(html, /Custom/);
  assert.match(html, /Known/);
  assert.match(html, /data-tone="verified".*?<span>Enabled<\/span>/);
  assert.match(html, /Disabled · 2 running/);
  assert.match(html, /key …wxyz/);
  assert.match(html, /aria-label="Test Acme"/);
  assert.match(html, /aria-label="Actions for Acme"/);
  assert.match(html, /Add provider/);
});

test('open kebab menu names the wired actions exactly once (scenario: Disable names the new state)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await render('../src/provider-agent-registry-view.ts', 'ProvidersRegistrySection', {
    providers: PROVIDERS, failure: null, policy: basePolicy, keyFingerprints: {},
    testResults: {}, testFailures: {}, testingId: null, openMenuId: 'provider:acme',
    onRetry: () => undefined, onAdd: () => undefined, onTest: () => undefined,
    onEnable: () => undefined, onDisable: () => undefined, onEdit: () => undefined,
    onDelete: () => undefined, onToggleMenu: () => undefined,
  });
  assert.match(html, /role="menu"/);
  assert.match(html, /Disable Acme/);
  assert.match(html, /Edit Acme/);
  assert.match(html, /Delete Acme/);
  assert.doesNotMatch(html, /Enable Acme/);
});

test('empty registry is contextual with the CLI hint and Add action (scenario: Empty registry is contextual)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await render('../src/provider-agent-registry-view.ts', 'ProvidersRegistrySection', {
    providers: [], failure: null, policy: basePolicy, keyFingerprints: {},
    testResults: {}, testFailures: {}, testingId: null, openMenuId: null,
    onRetry: () => undefined, onAdd: () => undefined, onTest: () => undefined,
    onEnable: () => undefined, onDisable: () => undefined, onEdit: () => undefined,
    onDelete: () => undefined, onToggleMenu: () => undefined,
  });
  assert.match(html, /No providers or agents are registered yet/);
  assert.match(html, /devweft providers list/);
  assert.match(html, /Add provider/);
});

test('failed list shows the server message with a Retry control (scenario: Failed list shows the server message with retry)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await render('../src/provider-agent-registry-view.ts', 'ProvidersRegistrySection', {
    providers: null,
    failure: { kind: 'unreachable', message: 'Controller unreachable. Is `devweft serve` running?', retryable: true },
    policy: basePolicy, keyFingerprints: {},
    testResults: {}, testFailures: {}, testingId: null, openMenuId: null,
    onRetry: () => undefined, onAdd: () => undefined, onTest: () => undefined,
    onEnable: () => undefined, onDisable: () => undefined, onEdit: () => undefined,
    onDelete: () => undefined, onToggleMenu: () => undefined,
  });
  assert.match(html, /Controller unreachable/);
  assert.match(html, /<button[^>]*>Retry<\/button>/);
});

test('agent rows: discovered agents offer enable/disable only; custom-cli offers edit/delete (scenario: Registered records render beside discovered rows)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await render('../src/provider-agent-registry-view.ts', 'AgentsRegistrySection', {
    agents: AGENTS, failure: null, policy: basePolicy, openMenuId: 'agent:my-cli',
    onRetry: () => undefined, onAdd: () => undefined,
    onEnable: () => undefined, onDisable: () => undefined, onEdit: () => undefined,
    onDelete: () => undefined, onToggleMenu: () => undefined,
  });
  assert.match(html, /Discovered/);
  assert.match(html, /Custom CLI/);
  assert.match(html, /data-tone="idle".*?<span>Disabled<\/span>/);
  assert.match(html, /Edit Mine/);
  assert.match(html, /Delete Mine/);
  assert.match(html, /Add custom agent/);
});

test('provider dialog: labelled fields, uncontrolled password key field (no secret in any rendered attribute), pristine errors hidden until touched (scenarios: Validation mirrors the server rule; Key field clears and only the fingerprint renders; No secret reaches storage or the DOM)', { skip: available ? false : SKIP_MSG }, async () => {
  const { BLANK_PROVIDER_FIELDS } = await import('../src/provider-agent-model.ts');
  const baseProps = {
    mode: 'create',
    fields: { ...BLANK_PROVIDER_FIELDS, id: 'acme', kind: 'custom', baseUrl: '', keySecret: 'super-secret-value' },
    editing: null,
    vaultKeys: [{ id: 'key-1', fingerprint: 'wxyz' }],
    savedFingerprint: null,
    warnings: [],
    submitting: false,
    error: null,
    onFieldChange: () => undefined, onSubmit: () => undefined, onClose: () => undefined,
  };
  // Pristine (default): validation errors suppressed on first open (2.3).
  const pristine = await render('../src/provider-agent-dialogs-view.ts', 'ProviderDialog', baseProps);
  assert.match(pristine, /role="dialog"/);
  assert.match(pristine, /aria-modal="true"/);
  assert.match(pristine, /for="pa-provider-base-url"/);
  assert.doesNotMatch(pristine, /baseUrl is required for a custom provider/);
  assert.match(pristine, /type="password"/);
  // Uncontrolled by design: the input carries NO value attribute at all,
  // so no secret can appear in the rendered markup — not even while the
  // owner is typing (the value lives only in the DOM property).
  assert.doesNotMatch(pristine, /id="pa-provider-key-secret"[^>]*value=/);
  assert.doesNotMatch(pristine, />super-secret-value<|super-secret-value<\/[a-z]+>/);
  assert.match(pristine, /key-1 \(…wxyz\)/);
  // Editing another field does not reveal this one; touching it does.
  const other = await render('../src/provider-agent-dialogs-view.ts', 'ProviderDialog', { ...baseProps, touched: new Set(['id']) });
  assert.doesNotMatch(other, /baseUrl is required for a custom provider/);
  const own = await render('../src/provider-agent-dialogs-view.ts', 'ProviderDialog', { ...baseProps, touched: new Set(['baseUrl']) });
  assert.match(own, /baseUrl is required for a custom provider/);
  // After a touch / submit attempt the SAME message shows inline.
  const touched = await render('../src/provider-agent-dialogs-view.ts', 'ProviderDialog', { ...baseProps, showValidation: true });
  assert.match(touched, /baseUrl is required for a custom provider/);
  assert.match(touched, /id="pa-provider-base-url-error"[^>]*role="alert"/);
  assert.match(touched, /aria-describedby="pa-provider-base-url-error"/);
});

test('delete dialog names the record and offers reassignment only on the in-use branch (scenario: In-use delete offers reassignment)', { skip: available ? false : SKIP_MSG }, async () => {
  const base = {
    kind: 'provider', id: 'acme', submitting: false, error: null, reassignTo: '',
    onReassignChange: () => undefined, onConfirm: () => undefined, onClose: () => undefined,
  };
  const plain = await render('../src/provider-agent-dialogs-view.ts', 'DeleteDialog', { ...base, detail: null });
  assert.match(plain, /Delete provider acme/);
  assert.match(plain, /class="btn btn-destructive"[^>]*>Delete provider</, "a delete confirms with the destructive style");
  assert.doesNotMatch(plain, /Move routing references to/);
  const inUse = await render('../src/provider-agent-dialogs-view.ts', 'DeleteDialog', {
    ...base,
    detail: 'provider "acme" is still referenced (3 references)',
    reassignTargets: [{ id: 'beta', kind: 'known', displayName: null, enabled: true, createdAt: 1, updatedAt: 1 }],
  });
  assert.match(inUse, /still referenced/);
  assert.match(inUse, /Move routing references to/);
  assert.match(inUse, /beta/);
  assert.match(inUse, /Move references and delete/);
});

test('agent dialog carries the absolute-path argv guidance and inline rules (scenario: Cancel leaves nothing behind — dialog chrome)', { skip: available ? false : SKIP_MSG }, async () => {
  const { BLANK_AGENT_FIELDS } = await import('../src/provider-agent-model.ts');
  const baseProps = {
    mode: 'create',
    fields: { ...BLANK_AGENT_FIELDS, id: 'my-cli', commandText: 'mycli\nrun' },
    editing: null, submitting: false, error: null,
    onFieldChange: () => undefined, onSubmit: () => undefined, onClose: () => undefined,
  };
  // Pristine: the argv guidance shows, the inline rule error is hidden.
  const pristine = await render('../src/provider-agent-dialogs-view.ts', 'AgentDialog', baseProps);
  assert.match(pristine, /Add custom agent/);
  assert.doesNotMatch(pristine, /command\[0\] must be an absolute executable path/);
  assert.match(pristine, /runs without a shell/);
  assert.match(pristine, /aria-modal="true"/);
  const touched = await render('../src/provider-agent-dialogs-view.ts', 'AgentDialog', { ...baseProps, showValidation: true });
  assert.match(touched, /command\[0\] must be an absolute executable path/);
});
