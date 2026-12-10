// Plugin approvals view-model (M8-03, DW-012/DW-022; ADR-034/019/018):
// acknowledgement gate, command bodies, and control availability by
// status. Pure functions — scenarios mirror the delta spec.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  canDecidePlugin,
  canRevokePlugin,
  confirmationText,
  findingLine,
  pluginCommandBody,
  pluginRowText,
  requiresAcknowledgement,
  sendPluginDecisionOnce,
  type PluginDetailView,
  type PluginIntakeView,
} from '../src/plugins.ts';

const INTAKE: PluginIntakeView = {
  id: 'plugin-1',
  sourceName: 'demo',
  origin: 'local',
  licence: 'MIT',
  treeDigest: 'abc123',
  provisionalRisk: 'low',
  status: 'review',
  createdAt: 1,
  updatedAt: 2,
};

function detail(overrides: Partial<PluginDetailView> = {}): PluginDetailView {
  return {
    ...INTAKE,
    name: 'demo-plugin',
    version: '1.0.0',
    port: 'KnowledgeIndex',
    protocol: 'mcp',
    pluginKind: 'process',
    entry: ['index.js'],
    readPaths: [],
    writePaths: [],
    origins: [],
    maxMemoryMb: 256,
    maxTimeMs: 30000,
    fullNetwork: false,
    windowsReducedIsolation: false,
    risk: 'low',
    warnings: [],
    text: 'Plugin: demo-plugin 1.0.0',
    findings: [],
    ...overrides,
  };
}

test('a plugin without declared origins needs no acknowledgement (scenario: Acknowledged approval carries the flag)', () => {
  assert.equal(requiresAcknowledgement(detail()), false);
});

test('a full-network plugin requires the explicit acknowledgement (scenario: No acknowledgement, no approve request)', () => {
  assert.equal(requiresAcknowledgement(detail({ fullNetwork: true })), true);
});

test('the approve body carries the flag only when acknowledged (scenario: Acknowledged approval carries the flag)', () => {
  assert.deepEqual(pluginCommandBody('approve', detail()), { command: 'approve', acknowledgeFullNetwork: false });
  assert.deepEqual(pluginCommandBody('approve', detail({ fullNetwork: true }), true), { command: 'approve', acknowledgeFullNetwork: true });
});

test('an unacknowledged full-network approve body never carries the flag (scenario: No acknowledgement, no approve request)', () => {
  assert.deepEqual(pluginCommandBody('approve', detail({ fullNetwork: true })), { command: 'approve', acknowledgeFullNetwork: false });
  assert.deepEqual(pluginCommandBody('approve', detail({ fullNetwork: true }), false), { command: 'approve', acknowledgeFullNetwork: false });
});

test('reject and revoke bodies carry no acknowledgement flag (scenario: Scoped plugin approval confirms before mutating)', () => {
  assert.deepEqual(pluginCommandBody('reject', detail({ fullNetwork: true }), true), { command: 'reject' });
  assert.deepEqual(pluginCommandBody('revoke', detail({ status: 'approved' })), { command: 'revoke' });
});

test('decidable states offer approve/reject; blocked, approved and revoked do not (scenario: Scoped plugin approval confirms before mutating)', () => {
  for (const status of ['inspected', 'review']) assert.equal(canDecidePlugin({ status }), true, status);
  for (const status of ['blocked', 'approved', 'revoked']) assert.equal(canDecidePlugin({ status }), false, status);
});

test('revoke is offered only for approved plugins (scenario: Scoped plugin approval confirms before mutating)', () => {
  assert.equal(canRevokePlugin({ status: 'approved' }), true);
  for (const status of ['inspected', 'review', 'blocked', 'revoked']) assert.equal(canRevokePlugin({ status }), false, status);
});

test('the confirmation names the item before mutating (scenario: Scoped plugin approval confirms before mutating)', () => {
  const text = confirmationText(detail(), 'approve');
  assert.match(text, /plugin-1/);
  assert.match(text, /demo-plugin/);
  assert.match(text, /abc123/);
  assert.match(text, /review/);
  assert.match(confirmationText(detail({ status: 'approved' }), 'revoke'), /revoke/i);
});

test('a list row shows state, digest and licence (scenario: Plugin detail shows declared capabilities and findings)', () => {
  const row = pluginRowText(INTAKE);
  assert.match(row, /plugin-1/);
  assert.match(row, /review/);
  assert.match(row, /abc123/);
  assert.match(row, /MIT/);
});

test('a finding renders as one inert text line (scenario: Malicious plugin text stays inert)', () => {
  const line = findingLine({ severity: 'high', code: 'X1', filePath: 'a.js', line: 3, message: '<script>x</script>' });
  assert.match(line, /high/);
  assert.match(line, /X1/);
  assert.match(line, /a\.js:3/);
  assert.match(line, /<script>x<\/script>/);
});

test('rapid repeated confirmation sends exactly one decision POST (M8-03 final review: exactly one command POST)', async () => {
  const inFlight = new Set<string>();
  let sends = 0;
  let release!: () => void;
  const send = () => new Promise<void>((resolve) => {
    sends += 1;
    release = () => resolve();
  });
  // Three rapid confirmations while the first POST is in flight.
  const first = sendPluginDecisionOnce(inFlight, 'plugin-1', 'approve', send);
  const second = sendPluginDecisionOnce(inFlight, 'plugin-1', 'approve', send);
  const third = sendPluginDecisionOnce(inFlight, 'plugin-1', 'approve', send);
  assert.equal(sends, 1);
  release();
  await Promise.all([first, second, third]);
  assert.equal(inFlight.size, 0);
});

test('a different plugin or command is not blocked by an in-flight send (M8-03 final review)', async () => {
  const inFlight = new Set<string>();
  let sends = 0;
  let releaseFirst!: () => void;
  const sendFirst = () => new Promise<void>((resolve) => {
    sends += 1;
    releaseFirst = () => resolve();
  });
  const pending = sendPluginDecisionOnce(inFlight, 'plugin-1', 'approve', sendFirst);
  const other = sendPluginDecisionOnce(inFlight, 'plugin-2', 'approve', async () => { sends += 1; });
  const command = sendPluginDecisionOnce(inFlight, 'plugin-1', 'reject', async () => { sends += 1; });
  await other;
  await command;
  assert.equal(sends, 3);
  releaseFirst();
  await pending;
  assert.equal(inFlight.size, 0);
});

test('a settled send re-arms the guard so a retry can send again (M8-03 final review)', async () => {
  const inFlight = new Set<string>();
  let sends = 0;
  const send = async () => { sends += 1; };
  await sendPluginDecisionOnce(inFlight, 'plugin-1', 'approve', send);
  await sendPluginDecisionOnce(inFlight, 'plugin-1', 'approve', send);
  assert.equal(sends, 2);
  assert.equal(inFlight.size, 0);
});

test('a failed send re-arms the guard and still surfaces the error (M8-03 final review)', async () => {
  const inFlight = new Set<string>();
  let sends = 0;
  const failing = async () => { sends += 1; throw new Error('unreachable'); };
  await assert.rejects(sendPluginDecisionOnce(inFlight, 'plugin-1', 'approve', failing), /unreachable/);
  await assert.rejects(sendPluginDecisionOnce(inFlight, 'plugin-1', 'approve', failing), /unreachable/);
  assert.equal(sends, 2);
  assert.equal(inFlight.size, 0);
});
