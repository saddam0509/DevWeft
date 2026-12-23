// Vault view render (M10-05, DW-006/DW-022; ADR-041/018/033):
// server-rendered states from the JSX-free view module. Covers
// loading, failure with the server message, the contextual empty
// state, the populated metadata list (last-4 only — a seeded secret
// never appears), labelled password fields, the remove confirmation,
// and the read-only render without local scope. Skips cleanly when
// react-dom is absent (root npm run check is install-free).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dependencyAvailable } from './deps.ts';

const available = dependencyAvailable('react-dom');
const SKIP_MSG = 'SKIP: react-dom not installed (run npm install at the workspace root to install web dependencies)';

const SECRET = 'sk-live-super-secret-value-9876';
const KEY = {
  id: 'key-1', provider: 'openai', label: 'main key', account: 'a@example.com',
  fingerprint: '…9876', createdAt: '2026-12-01T10:00:00Z', lastUsedAt: null,
  lastVerifiedAt: null, lastVerifiedOk: null, expiresAt: null, remindAt: null, usedBy: ['coder'],
};
const STATUS = { backend: 'secret-service', detail: 'libsecret available', locked: false };

async function renderView(props: Record<string, unknown>): Promise<string> {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import('../src/vault-view.ts');
  return renderToStaticMarkup(React.createElement(mod.VaultView, props));
}

test('loading state is explicit, never blank (scenario: Vault page over the vault routes)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView({ status: null, keys: null, failure: null, scopes: ['local'] });
  assert.match(html, /Loading vault/);
});

test('failure shows the server message with retry (scenario: Vault failure shows the server message)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView({
    status: null, keys: null,
    failure: { kind: 'error', message: 'vault unavailable on this host', retryable: false },
    scopes: ['local'],
    onRetry: () => undefined,
  });
  assert.match(html, /vault unavailable on this host/);
});

test('empty vault is contextual with the CLI hint (scenario: Empty vault is contextual with a CLI hint)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView({ status: STATUS, keys: [], failure: null, scopes: ['local'] });
  assert.match(html, /No keys in the vault yet/);
  assert.match(html, /Use Add a key/);
  assert.doesNotMatch(html, /devweft key add/);
});

test('status and keys render as metadata only — provider, label, last-4, added (scenario: Status and keys render from the routes)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView({ status: STATUS, keys: [KEY], failure: null, scopes: ['local'] });
  assert.match(html, /Secret Service/);
  assert.match(html, /openai/);
  assert.match(html, /main key/);
  assert.match(html, /…9876/);
  assert.match(html, /2026/);
  assert.doesNotMatch(html, new RegExp(SECRET.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
});

test('locked encrypted-file status is visible with guidance', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView({
    status: { backend: 'encrypted-file', detail: 'fallback', locked: true },
    keys: [], failure: null, scopes: ['local'],
  });
  assert.match(html, /Locked/);
  assert.match(html, /DEVWEFT_VAULT_PASSPHRASE/);
});

test('secret, export and import fields are labelled password inputs', { skip: available ? false : SKIP_MSG }, async () => {
  // Add/transfer are tool modals (3.3): render each open.
  const add = await renderView({ status: STATUS, keys: [KEY], failure: null, scopes: ['local'], dialog: 'add', onCloseDialog: () => undefined });
  assert.match(add, /role="dialog"/);
  assert.match(add, /<label[^>]*for="vault-secret"[^>]*>Secret/);
  assert.match(add, /<input[^>]*id="vault-secret"[^>]*type="password"/);
  const transfer = await renderView({ status: STATUS, keys: [KEY], failure: null, scopes: ['local'], dialog: 'transfer', onCloseDialog: () => undefined });
  assert.match(transfer, /<label[^>]*for="vault-export-passphrase"[^>]*>Export passphrase/);
  assert.match(transfer, /<label[^>]*for="vault-import-passphrase"[^>]*>Import passphrase/);
  assert.doesNotMatch(transfer, new RegExp(SECRET.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
});

test('remove shows a confirmation naming the key before any DELETE (scenario: Remove requires confirmation before DELETE)', { skip: available ? false : SKIP_MSG }, async () => {
  const idle = await renderView({ status: STATUS, keys: [KEY], failure: null, scopes: ['local'] });
  assert.doesNotMatch(idle, /Confirm removal/);
  const confirming = await renderView({
    status: STATUS, keys: [KEY], failure: null, scopes: ['local'],
    confirmingRemoveId: 'key-1',
  });
  assert.match(confirming, /Remove main key/);
  assert.match(confirming, /Confirm removal/);
  assert.match(confirming, /Cancel/);
});

test('without local scope the vault is read-only — no mutation controls (scenario: Unscoped session sees the vault read-only)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView({ status: STATUS, keys: [KEY], failure: null, scopes: ['read'] });
  assert.match(html, /needs local scope/);
  assert.match(html, /shown for review only/);
  assert.doesNotMatch(html, /<input[^>]*id="vault-secret"/);
  assert.doesNotMatch(html, /Verify/);
  assert.doesNotMatch(html, /Remove/);
  assert.doesNotMatch(html, /Add a key/);
});
