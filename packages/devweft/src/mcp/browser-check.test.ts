import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createController } from '../controller/index.ts';
import type { Controller } from '../controller/index.ts';
import { createBrowserManager, createBrowserRegistry } from '../browser/index.ts';
import { createEvidenceStore } from '../evidence/index.ts';
import { handleToolCall } from './index.ts';
import type { McpBrowserSeam } from './index.ts';

// M3-08 (browser-manager delta, DW-017/DW-024; ADR-026/017): `browser.check`
// is scoped to the calling task and attempt; project, task and attempt come
// from the MCP context and the store row, never from arguments. With no
// engine installed the result is unsupported with a reason and recorded as
// evidence for that task and attempt; a call naming another task or attempt
// is refused and records nothing.

function freeCandidate() {
  return {
    provider: 'acme', model: 'tool-1',
    entry: { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } },
    listed: true,
    overlay: { access: 'api-key', trainsOnPrompts: false },
    account: { id: 'acct-1', signedIn: true },
  };
}

interface World {
  dir: string;
  dataRoot: string;
  store: Store;
  controller: Controller;
  owner: string;
  token: number;
  seam: McpBrowserSeam;
  cleanup(): void;
}

function makeWorld(): World {
  const dir = mkdtempSync(join(tmpdir(), 'dw-m308-browser-check-'));
  const dataRoot = join(dir, 'data');
  const store = openStore(join(dir, 'store.db'));
  const controller = createController(store, {
    candidates: [freeCandidate()],
    projects: [{ id: 'p1', trainingConsent: true }],
  });
  controller.createTask({ id: 't1', projectId: 'p1', objective: 'Build', acceptanceCriteria: 'Pass' });
  controller.tick(); // -> leased (attempt counter becomes 1 at lease time)
  const lease = store.currentLease('t1');
  assert.ok(lease, 'task should be leased');
  controller.markRunning('t1', lease.owner, lease.token);
  // M3-08 wiring shape: controller-owned manager over an empty engine
  // registry plus the evidence store over the same store and data root.
  const evidence = createEvidenceStore({ store, dataRoot });
  const manager = createBrowserManager({ registry: createBrowserRegistry([]) });
  const seam: McpBrowserSeam = { manager, evidence };
  return {
    dir, dataRoot, store, controller, owner: lease.owner, token: lease.token, seam,
    cleanup() { store.close(); rmSync(dir, { recursive: true, force: true }); },
  };
}

function browserCheckResults(w: World): Array<Record<string, unknown>> {
  return w.store.listEvents({ projectId: 'p1' })
    .filter((e) => e.kind === 'browser.check-result')
    .map((e) => e.payload as Record<string, unknown>);
}

test('No engine installed records unsupported evidence (scenario: No engine installed records unsupported evidence)', async () => {
  const w = makeWorld();
  try {
    const outcome = await handleToolCall(
      { controller: w.controller, store: w.store, taskId: 't1', owner: w.owner, token: w.token, browser: w.seam },
      'browser.check',
      { kind: 'visual', url: 'http://127.0.0.1:5173/' },
    );
    assert.equal(outcome.ok, true, 'an unsupported check is a result, not a refusal');
    assert.match(outcome.text, /unsupported/i);
    assert.equal(outcome.data?.status, 'unsupported');
    assert.equal(typeof outcome.data?.reason, 'string');
    assert.match(String(outcome.data?.reason), /engine|capabilit/i);
    assert.equal(outcome.data?.taskId, 't1');
    assert.equal(outcome.data?.attempt, 1);
    assert.equal(outcome.data?.projectId, 'p1');

    // Recorded as an evidence check result for that task and attempt.
    const results = browserCheckResults(w);
    assert.equal(results.length, 1, 'one browser.check-result recorded');
    assert.equal(results[0]?.status, 'unsupported');
    assert.match(String(results[0]?.reason), /engine|capabilit/i);
    assert.equal(results[0]?.taskId, 't1');
    assert.equal(results[0]?.attempt, 1);
    assert.equal(results[0]?.projectId, 'p1');
    assert.equal(results[0]?.kind, 'visual');
    // The validated check result itself was built through the evidence port.
    assert.ok(w.store.listEvidenceForAttempt('t1', 1).length === 0, 'no artefact bytes are fabricated');
  } finally { w.cleanup(); }
});

test('Check is scoped to the calling task (scenario: Check is scoped to the calling task)', async () => {
  const w = makeWorld();
  try {
    const otherTask = await handleToolCall(
      { controller: w.controller, store: w.store, taskId: 't1', owner: w.owner, token: w.token, browser: w.seam },
      'browser.check',
      { kind: 'dom', url: 'http://127.0.0.1:5173/', taskId: 't-other' },
    );
    assert.equal(otherTask.ok, false, 'naming another task is refused');
    assert.match(otherTask.text, /scoped|another|own task/i);

    const otherAttempt = await handleToolCall(
      { controller: w.controller, store: w.store, taskId: 't1', owner: w.owner, token: w.token, browser: w.seam },
      'browser.check',
      { kind: 'dom', url: 'http://127.0.0.1:5173/', attempt: 99 },
    );
    assert.equal(otherAttempt.ok, false, 'naming another attempt is refused');
    assert.equal(browserCheckResults(w).length, 0, 'nothing recorded for refused calls');
  } finally { w.cleanup(); }
});

test('browser.check validates kind, url and needs before any engine work', async () => {
  const w = makeWorld();
  try {
    const badKind = await handleToolCall(
      { controller: w.controller, store: w.store, taskId: 't1', owner: w.owner, token: w.token, browser: w.seam },
      'browser.check',
      { kind: 'print', url: 'http://127.0.0.1:5173/' },
    );
    assert.equal(badKind.ok, false);
    const badUrl = await handleToolCall(
      { controller: w.controller, store: w.store, taskId: 't1', owner: w.owner, token: w.token, browser: w.seam },
      'browser.check',
      { kind: 'dom', url: 'not a url' },
    );
    assert.equal(badUrl.ok, false);
    const badNeeds = await handleToolCall(
      { controller: w.controller, store: w.store, taskId: 't1', owner: w.owner, token: w.token, browser: w.seam },
      'browser.check',
      { kind: 'dom', url: 'http://127.0.0.1:5173/', needs: ['teleport'] },
    );
    assert.equal(badNeeds.ok, false);
    assert.equal(browserCheckResults(w).length, 0, 'invalid arguments record nothing');
  } finally { w.cleanup(); }
});
