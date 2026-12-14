// Skill registry view render (R-N04, DW-012; ADR-024/017):
// server-rendered markup from the registry view. Covers the command
// matrix by state (revoke/rollback/activate gating), the inline
// confirm, the refresh-only scope note, and inert malicious text.
// Skips cleanly when react-dom is absent (install-free root check).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dependencyAvailable } from './deps.ts';

const available = dependencyAvailable('react-dom');
const SKIP_MSG = 'SKIP: react-dom not installed (run npm install at the workspace root to install web dependencies)';

function entry(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    name: 'demo-skill',
    digest: 'abc123def456',
    origin: 'local',
    licence: 'MIT',
    status: 'active',
    active: true,
    approver: 'owner',
    approvedAt: 1700000000000,
    intakeId: 'intake-1',
    pinnedPath: '/data/skills/demo-skill/abc123def456',
    createdAt: 1700000000000,
    updatedAt: 1700000000000,
    ...overrides,
  };
}

const PATHS = [
  { agentId: 'opencode', platform: 'linux', path: '/home/user/.config/opencode/skills', verified: false },
  { agentId: 'claude-code', platform: 'linux', path: '/home/user/.claude/skills', verified: true },
];

async function renderView(props: Record<string, unknown>): Promise<string> {
  const React = (await import('react')).default;
  const { renderToStaticMarkup } = await import('react-dom/server');
  const mod = await import('../src/skill-registry-view.ts');
  return renderToStaticMarkup(React.createElement(mod.SkillRegistrySection, props));
}

test('registry table renders name, pin, state, source and licence', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView({
    entries: [entry()],
    paths: PATHS,
    failure: null,
    scopes: ['local'],
    confirming: null,
  });
  assert.match(html, /demo-skill@abc123def456/);
  assert.match(html, /active/);
  assert.match(html, /local · MIT/);
  assert.match(html, /Verify/);
  assert.match(html, /Revoke/);
  assert.match(html, /Activate/);
});

test('command matrix: revoked rows offer verify only; no rollback without another digest (scenario: Command matrix by state)', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView({
    entries: [entry({ status: 'revoked', active: false })],
    paths: [],
    failure: null,
    scopes: ['local'],
    confirming: null,
  });
  assert.match(html, /revoked/);
  assert.match(html, /Verify/);
  assert.doesNotMatch(html, /Revoke/);
  assert.doesNotMatch(html, /Activate/);
  assert.doesNotMatch(html, /Roll back/);
});

test('rollback is offered per other approved digest of the same skill', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView({
    entries: [entry(), entry({ digest: 'old111222333', active: false })],
    paths: [],
    failure: null,
    scopes: ['local'],
    confirming: null,
  });
  assert.match(html, /Roll back to old11122/);
});

test('confirming a command shows the effect text and Confirm/Cancel (scenario: Confirm before send)', { skip: available ? false : SKIP_MSG }, async () => {
  const e = entry();
  const html = await renderView({
    entries: [e],
    paths: [],
    failure: null,
    scopes: ['local'],
    confirming: { rowKey: 'demo-skill@abc123def456', command: 'revoke', entry: e },
  });
  assert.match(html, /Revoke demo-skill@abc123def456/);
  assert.match(html, /no longer be activated/i);
  assert.match(html, /Confirm/);
  assert.match(html, /Cancel/);
  assert.doesNotMatch(html, /<button[^>]*>Revoke demo-skill/);
});

test('no command controls without local scope; entries shown for review only', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView({
    entries: [entry()],
    paths: PATHS,
    failure: null,
    scopes: ['read'],
    confirming: null,
  });
  assert.doesNotMatch(html, /<button[^>]*>Verify/);
  assert.doesNotMatch(html, /<button[^>]*>Revoke/);
  assert.doesNotMatch(html, /Mark verified/);
  assert.match(html, /shown for review only/);
});

test('paths table renders per-agent rows with verified states and mark-verified only when unverified', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView({
    entries: [entry()],
    paths: PATHS,
    failure: null,
    scopes: ['local'],
    confirming: null,
  });
  assert.match(html, /opencode/);
  assert.match(html, /not verified/);
  assert.match(html, /verified/);
  assert.match(html, /Mark verified/);
});

test('malicious registry text stays inert', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView({
    entries: [entry({ name: '<script>alert(1)</script>', licence: 'MIT' })],
    paths: [],
    failure: null,
    scopes: ['local'],
    confirming: null,
  });
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;/);
});

test('empty registry is an explicit state', { skip: available ? false : SKIP_MSG }, async () => {
  const html = await renderView({
    entries: [],
    paths: [],
    failure: null,
    scopes: ['local'],
    confirming: null,
  });
  assert.match(html, /No skills in the registry yet/);
});
