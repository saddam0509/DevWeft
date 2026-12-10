// Browser manager core tests (living `browser-manager` spec; design D10).
// In-memory fake engines only: no network, no processes, no dependencies.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BrowserManagerError,
  EngineCrashError,
  createBrowserManager,
  createBrowserRegistry,
  isLoopbackHost,
} from './index.ts';
import type {
  BrowserCapability,
  BrowserContext,
  BrowserEngine,
  BrowserTask,
  EvidenceCheckPort,
  EvidenceCheckResult,
  FakeEngine,
  FakeEngineScript,
  ManagerEvent,
  OriginDeclaration,
  RunCheckInput,
} from './index.ts';
import { makeFakeEngine } from './fake.ts';

// ---------------------------------------------------------------------------
// Fake-engine factory (in-memory; records every routed request/check)
// ---------------------------------------------------------------------------

const LIGHT_BASE: Omit<BrowserEngine, 'id' | 'newContext'> = {
  capabilities: new Set(['dom', 'js', 'forms', 'routing', 'cookies']),
  costClass: 'light',
  fidelity: 'light',
  binding: '127.0.0.1',
};

const FULL_BASE: Omit<BrowserEngine, 'id' | 'newContext'> = {
  capabilities: new Set([
    'dom', 'js', 'forms', 'routing', 'cookies',
    'screenshot', 'pdf', 'layout', 'crossBrowser',
  ]),
  costClass: 'full',
  fidelity: 'full',
  binding: '127.0.0.1',
};

interface Rig {
  light: FakeEngine;
  chromium: FakeEngine;
  firefox: FakeEngine;
  manager: ReturnType<typeof createBrowserManager>;
}

function makeRig(options: {
  lightScript?: FakeEngineScript;
  chromiumScript?: FakeEngineScript;
  firefoxScript?: FakeEngineScript;
  platform?: NodeJS.Platform;
  engines?: BrowserEngine[] | 'lightOnly' | 'chromiumOnly' | 'none';
} = {}): Rig {
  const light = makeFakeEngine({ id: 'light', ...LIGHT_BASE }, options.lightScript);
  const chromium = makeFakeEngine({ id: 'chromium', ...FULL_BASE }, options.chromiumScript);
  const firefox = makeFakeEngine(
    { id: 'firefox', ...FULL_BASE, capabilities: new Set([...FULL_BASE.capabilities]) },
    options.firefoxScript,
  );
  const engines: BrowserEngine[] =
    options.engines === 'lightOnly' ? [light]
    : options.engines === 'chromiumOnly' ? [chromium]
    : options.engines === 'none' ? []
    : Array.isArray(options.engines) ? options.engines
    : [light, chromium, firefox];
  const manager = createBrowserManager({
    registry: createBrowserRegistry(engines),
    ...(options.platform ? { platform: options.platform } : {}),
  });
  return { light, chromium, firefox, manager };
}

function domTask(over: Partial<BrowserTask> = {}): BrowserTask {
  return {
    taskId: 't1',
    kind: 'dom',
    needs: new Set(['dom', 'js', 'forms']),
    origins: [{ origin: 'http://127.0.0.1:8080', production: false, approval: null }],
    ...over,
  };
}

function visualTask(over: Partial<BrowserTask> = {}): BrowserTask {
  return {
    taskId: 't1',
    kind: 'visual',
    needs: new Set(['screenshot']),
    origins: [{ origin: 'http://127.0.0.1:8080', production: false, approval: null }],
    ...over,
  };
}

function recordingEvidencePort(): { port: EvidenceCheckPort; results: EvidenceCheckResult[] } {
  const results: EvidenceCheckResult[] = [];
  const port: EvidenceCheckPort = {
    checkResult(input) {
      // Mirror the real evidence contract (reason rules) so mapping tests
      // exercise the same validation the production port applies.
      if (input.status === 'passed' && input.reason) {
        throw new Error('a passed result carries no reason');
      }
      if (input.status !== 'passed' && !input.reason) {
        throw new Error(`a ${input.status} result requires a reason`);
      }
      const result: EvidenceCheckResult = {
        check: input.check,
        status: input.status,
        reason: input.reason ?? null,
        evidence: [...(input.evidence ?? [])],
      };
      results.push(result);
      return result;
    },
  };
  return { port, results };
}

// ---------------------------------------------------------------------------
// Requirement: Engine capability declaration
// ---------------------------------------------------------------------------

test('Undeclared capability is not routed (scenario: Undeclared capability is not routed)', () => {
  const { manager } = makeRig({ engines: 'lightOnly' });
  const selected = manager.select({ taskId: 't1', kind: 'dom', needs: new Set(['pdf']) });
  assert.equal(selected, null);
});

test('Capability claimed only where verified (scenario: Capability claimed only where verified)', () => {
  // The light engine declares `dom` but has no verification record for
  // win32; routing must not claim it there.
  const light = makeFakeEngine({ id: 'light', ...LIGHT_BASE, verifiedPlatforms: ['linux', 'darwin'] });
  const win = createBrowserManager({ registry: createBrowserRegistry([light]), platform: 'win32' });
  assert.equal(win.select({ taskId: 't1', kind: 'dom', needs: new Set(['dom']) }), null);
  // On a verified platform the same engine is claimed.
  const linux = createBrowserManager({ registry: createBrowserRegistry([light]), platform: 'linux' });
  assert.equal(linux.select({ taskId: 't1', kind: 'dom', needs: new Set(['dom']) })?.id, 'light');
});

// ---------------------------------------------------------------------------
// Requirement: Cheapest qualifying engine is selected
// ---------------------------------------------------------------------------

test('DOM-only task uses the light engine (scenario: DOM-only task uses the light engine)', () => {
  const { manager } = makeRig();
  const selected = manager.select(domTask());
  assert.equal(selected?.id, 'light');
});

test('Only full engine installed for a DOM task (scenario: Only full engine installed for a DOM task)', () => {
  const { manager } = makeRig({ engines: 'chromiumOnly' });
  const selected = manager.select(domTask());
  assert.equal(selected?.id, 'chromium');
});

test('Refuses any non-loopback binding (scenario: Engine bound to loopback only)', () => {
  for (const binding of ['0.0.0.0', '192.168.1.10', 'example.com', '10.0.0.5:9222']) {
    assert.throws(
      () => createBrowserRegistry([makeFakeEngine({ id: 'bad', ...FULL_BASE, binding })]),
      BrowserManagerError,
      binding,
    );
  }
  for (const ok of ['127.0.0.1', 'localhost', '[::1]', '127.0.0.1:9222']) {
    assert.doesNotThrow(
      () => createBrowserRegistry([makeFakeEngine({ id: 'ok', ...FULL_BASE, binding: ok })]),
      ok,
    );
  }
});

test('Worker receives only the loopback endpoint (scenario: Worker receives only the endpoint)', () => {
  const { manager } = makeRig();
  const acquired = manager.acquire(domTask());
  assert.match(acquired.endpoint, /^http:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/);
  assert.equal(acquired.engineId, 'light');
  manager.release(acquired.taskId);
});

test('isLoopbackHost accepts only loopback hosts', () => {
  assert.equal(isLoopbackHost('127.0.0.1'), true);
  assert.equal(isLoopbackHost('localhost'), true);
  assert.equal(isLoopbackHost('::1'), true);
  assert.equal(isLoopbackHost('[::1]'), true);
  assert.equal(isLoopbackHost('0.0.0.0'), false);
  assert.equal(isLoopbackHost('192.168.0.1'), false);
  assert.equal(isLoopbackHost('example.com'), false);
});

// ---------------------------------------------------------------------------
// Requirement: Visual and full-fidelity checks always use a full engine
// ---------------------------------------------------------------------------

test('Visual check uses a full-fidelity engine, never the light engine (scenario: Visual check uses Chromium, not the light engine — core class rule; concrete engine deferred per design D10)', () => {
  const { manager } = makeRig();
  const selected = manager.select(visualTask());
  assert.equal(selected?.id, 'chromium');
  assert.notEqual(selected?.id, 'light');
});

test('Layout, PDF and E2E checks use a full engine (scenario: Layout, PDF and E2E checks use a full engine)', () => {
  const { manager } = makeRig();
  for (const needs of [new Set<BrowserCapability>(['layout']), new Set<BrowserCapability>(['pdf'])]) {
    assert.equal(manager.select({ taskId: 't', kind: 'dom', needs })?.fidelity, 'full');
  }
  assert.equal(manager.select({ taskId: 't', kind: 'e2e', needs: new Set(['dom']) })?.fidelity, 'full');
});

test('Cross-browser check uses an optional full engine (scenario: Cross-browser check uses an optional full engine)', () => {
  const { manager } = makeRig();
  const selected = manager.select({ taskId: 't', kind: 'e2e', needs: new Set(['crossBrowser']) });
  assert.equal(selected?.fidelity, 'full');
  assert.equal(selected?.capabilities.has('crossBrowser'), true);
});

// ---------------------------------------------------------------------------
// Requirement: No qualifying engine means unsupported
// ---------------------------------------------------------------------------

test('PDF needed but only the light engine is installed (scenario: PDF needed but only the light engine is installed)', async () => {
  const { manager } = makeRig({ engines: 'lightOnly' });
  const outcome = await manager.runCheck({
    task: { taskId: 't1', kind: 'dom', needs: new Set(['pdf']), origins: [] },
  });
  assert.equal(outcome.status, 'unsupported');
  assert.match(outcome.reason ?? '', /pdf/);
  assert.notEqual(outcome.status, 'passed');
});

test('Cross-browser needed but no cross-browser engine installed (scenario: Cross-browser needed but no cross-browser engine installed)', async () => {
  const rig = makeRig();
  // Both full engines declare crossBrowser in this rig; remove them.
  const lightOnly = createBrowserManager({
    registry: createBrowserRegistry([rig.light]),
  });
  const outcome = await lightOnly.runCheck({
    task: { taskId: 't1', kind: 'e2e', needs: new Set(['crossBrowser']), origins: [] },
  });
  assert.equal(outcome.status, 'unsupported');
  assert.match(outcome.reason ?? '', /crossBrowser/);
  void rig;
});

// ---------------------------------------------------------------------------
// Requirement: Fallback after error is DOM-only and logged
// ---------------------------------------------------------------------------

test('DOM task falls back after light-engine failure (scenario: DOM task falls back after light-engine failure)', async () => {
  const { manager } = makeRig({ lightScript: { failWith: new Error('light engine exploded') } });
  const outcome = await manager.runCheck({ task: domTask() });
  assert.equal(outcome.status, 'passed');
  assert.equal(outcome.engineId, 'chromium');
  const fallback = manager.events.find((e: ManagerEvent) => e.type === 'browser-fallback');
  assert.ok(fallback, 'fallback event recorded');
  assert.equal(fallback.type === 'browser-fallback' ? fallback.fromEngineId : '', 'light');
  assert.equal(fallback.type === 'browser-fallback' ? fallback.toEngineId : '', 'chromium');
  assert.match(fallback.type === 'browser-fallback' ? fallback.reason : '', /exploded/);
});

test('Visual check never falls back to the light engine (scenario: Visual check never falls back to the light engine)', async () => {
  const { manager } = makeRig({ chromiumScript: { failWith: new Error('chromium crashed') } });
  const outcome = await manager.runCheck({ task: visualTask() });
  assert.notEqual(outcome.status, 'passed');
  assert.equal(manager.events.some((e: ManagerEvent) => e.type === 'browser-fallback'), false);
});

test('DOM fallback exhausted (scenario: DOM fallback exhausted)', async () => {
  const { manager } = makeRig({
    lightScript: { failWith: new Error('light down') },
    chromiumScript: { failWith: new Error('full down') },
    firefoxScript: { failWith: new Error('firefox down') },
  });
  const outcome = await manager.runCheck({ task: domTask() });
  assert.equal(outcome.status, 'failed');
  assert.match(outcome.reason ?? '', /down|fallback/i);
});

// ---------------------------------------------------------------------------
// Requirement: Engine crash mid-check ends the attempt without passing
// ---------------------------------------------------------------------------

test('Crash during a visual check (scenario: Crash during a visual check)', async () => {
  const { manager, chromium } = makeRig({ chromiumScript: { crash: true } });
  const outcome = await manager.runCheck({ task: visualTask() });
  assert.equal(outcome.status, 'failed');
  assert.match(outcome.reason ?? '', /crash|crashed/i);
  assert.notEqual(outcome.status, 'passed');
  // A crashed engine's context is discarded: no context stays open.
  assert.equal(chromium.openContexts(), 0);
});

test('Crash during a DOM check with no fallback available (scenario: Crash during a DOM check with no fallback available)', async () => {
  const { manager, light } = makeRig({ engines: 'lightOnly', lightScript: { crash: true } });
  const outcome = await manager.runCheck({ task: domTask() });
  assert.equal(outcome.status, 'failed');
  assert.match(outcome.reason ?? '', /crash/i);
  assert.equal(light.openContexts(), 0);
});

// ---------------------------------------------------------------------------
// Requirement: Per-task isolation with no shared cookies
// ---------------------------------------------------------------------------

test('Cookies do not carry over between tasks (scenario: Cookies do not carry over between tasks)', () => {
  const { manager } = makeRig();
  const a = manager.acquire(domTask({ taskId: 'A' }));
  a.context.setCookie('http://127.0.0.1:8080', 'session=secret-A');
  assert.equal(a.context.getCookies('http://127.0.0.1:8080'), 'session=secret-A');
  manager.release('A');

  const b = manager.acquire(domTask({ taskId: 'B' }));
  assert.equal(b.context.getCookies('http://127.0.0.1:8080'), '');
  manager.release('B');
});

test('Release deletes the task context (scenario: Release deletes the task context)', () => {
  const rig = makeRig();
  const a = rig.manager.acquire(domTask({ taskId: 'A' }));
  a.context.setCookie('http://127.0.0.1:8080', 'x=1');
  rig.manager.release('A');
  // A subsequent task starts empty even on the same origin/engine.
  const b = rig.manager.acquire(domTask({ taskId: 'B' }));
  assert.equal(b.context.getCookies('http://127.0.0.1:8080'), '');
  rig.manager.release('B');
  assert.equal(rig.light.openContexts(), 0);
});

test('Crashed task context is not reused (scenario: Crashed task context is not reused)', async () => {
  const rig = makeRig({ engines: 'lightOnly', lightScript: { crash: true } });
  const outcome = await rig.manager.runCheck({ task: domTask({ taskId: 'A' }) });
  assert.equal(outcome.status, 'failed');
  assert.equal(rig.light.openContexts(), 0);
  // The next task gets a fresh context (no leftover cookie jar).
  const next = rig.manager.acquire(domTask({ taskId: 'B' }));
  assert.equal(next.context.getCookies('http://127.0.0.1:8080'), '');
  rig.manager.release('B');
});

// ---------------------------------------------------------------------------
// Requirement: Origin allowlist aborts undeclared origins
// ---------------------------------------------------------------------------

test('Undeclared origin request is aborted (scenario: Undeclared origin request is aborted)', () => {
  const rig = makeRig();
  const a = rig.manager.acquire(domTask({ taskId: 'A' }));
  const verdict = a.context.route('https://evil.example.com/collect', 'POST');
  assert.equal(verdict, 'aborted');
  // The engine never saw the aborted request: nothing reached its target.
  assert.equal(rig.light.requestsSeen().length, 0);
  rig.manager.release('A');
});

test('Declared origin is allowed (scenario: Declared origin is allowed)', () => {
  const rig = makeRig();
  const a = rig.manager.acquire(domTask({ taskId: 'A' }));
  const verdict = a.context.route('http://127.0.0.1:8080/api', 'GET');
  assert.equal(verdict, 'allowed');
  assert.equal(rig.light.requestsSeen().length, 1);
  rig.manager.release('A');
});

test('Production origin without approval is not allowlisted (scenario: Production origin without approval is not allowlisted)', () => {
  const rig = makeRig();
  const task: BrowserTask = domTask({
    taskId: 'A',
    origins: [{ origin: 'https://prod.example.com', production: true, approval: null }],
  });
  const a = rig.manager.acquire(task);
  assert.equal(a.context.route('https://prod.example.com/api', 'GET'), 'aborted');
  rig.manager.release('A');

  // With recorded explicit approval the same origin is allowlisted.
  const task2: BrowserTask = domTask({
    taskId: 'B',
    origins: [{ origin: 'https://prod.example.com', production: true, approval: 'explicit' }],
  });
  const b = rig.manager.acquire(task2);
  assert.equal(b.context.route('https://prod.example.com/api', 'GET'), 'allowed');
  rig.manager.release('B');
});

// ---------------------------------------------------------------------------
// Requirement: No engine installed, no silent install
// ---------------------------------------------------------------------------

test('Engine missing offers installation (scenario: Engine missing offers installation)', async () => {
  const { manager } = makeRig({ engines: 'none' });
  const detection = manager.detect();
  assert.deepEqual(detection.installed, []);
  assert.match(detection.message, /no engine installed/i);

  const outcome = await manager.runCheck({ task: domTask() });
  assert.equal(outcome.status, 'unsupported');
  assert.ok(outcome.offeredInstall, 'an install is offered, nothing installed yet');
  // The offered install is a decision, not an install: registry stays empty.
  assert.deepEqual(manager.detect().installed, []);
});

test('User declines installation (scenario: User declines installation)', async () => {
  const { manager } = makeRig({ engines: 'none' });
  const offered = await manager.runCheck({ task: domTask() });
  assert.equal(offered.status, 'unsupported');
  assert.ok(offered.offeredInstall);
  manager.recordInstallDecision('t1', 'declined', offered.offeredInstall.engineId);
  const after = await manager.runCheck({ task: domTask() });
  assert.equal(after.status, 'unsupported');
  assert.match(after.reason ?? '', /declined/i);
  assert.deepEqual(manager.detect().installed, []);
});

// ---------------------------------------------------------------------------
// Evidence handoff (design D4) — through the evidence port's public shape
// ---------------------------------------------------------------------------

test('passed outcome maps to a reasonless passed evidence result', async () => {
  const { manager } = makeRig();
  const { port, results } = recordingEvidencePort();
  const outcome = await manager.runCheck({ task: domTask(), evidence: port, check: 'ui-dom' });
  assert.equal(outcome.status, 'passed');
  assert.equal(results.length, 1);
  assert.equal(results[0]?.status, 'passed');
  assert.equal(results[0]?.reason, null);
  assert.equal(results[0]?.check, 'ui-dom');
});

test('unsupported outcome maps to an evidence result with a reason, never passed', async () => {
  const { manager } = makeRig({ engines: 'lightOnly' });
  const { port, results } = recordingEvidencePort();
  const outcome = await manager.runCheck({
    task: { taskId: 't1', kind: 'dom', needs: new Set(['pdf']), origins: [] },
    evidence: port,
    check: 'ui-pdf',
  });
  assert.equal(outcome.status, 'unsupported');
  assert.equal(results[0]?.status, 'unsupported');
  assert.ok(results[0]?.reason);
});

test('failed outcome maps to an evidence result with a reason, never passed', async () => {
  const { manager } = makeRig({ engines: 'lightOnly', lightScript: { crash: true } });
  const { port, results } = recordingEvidencePort();
  const outcome = await manager.runCheck({ task: domTask(), evidence: port, check: 'ui-dom' });
  assert.equal(outcome.status, 'failed');
  assert.equal(results[0]?.status, 'failed');
  assert.match(results[0]?.reason ?? '', /crash/i);
});

test('runCheck input validation refuses malformed tasks', async () => {
  const { manager } = makeRig();
  await assert.rejects(
    () => manager.runCheck({ task: { taskId: '', kind: 'dom', needs: new Set(['dom']), origins: [] } }),
    BrowserManagerError,
  );
  await assert.rejects(
    () => manager.runCheck({ task: { taskId: 't', kind: 'bogus' as never, needs: new Set(['dom']), origins: [] } }),
    BrowserManagerError,
  );
});

test('EngineCrashError is the crash signal type', () => {
  const err = new EngineCrashError('boom');
  assert.equal(err.name, 'EngineCrashError');
  assert.ok(err instanceof Error);
});

test('select rejects unknown capabilities and empty needs', () => {
  const { manager } = makeRig();
  assert.throws(() => manager.select({ taskId: 't', kind: 'dom', needs: new Set(['nope' as never]) }), BrowserManagerError);
  assert.throws(() => manager.select({ taskId: 't', kind: 'dom', needs: new Set() }), BrowserManagerError);
});

// Keep referenced types used (compile-time documentation of the port surface).
export type {
  BrowserContext,
  FakeEngineScript,
  OriginDeclaration,
  RunCheckInput,
};

test('unparseable and opaque-origin URLs are aborted even when declared verbatim (fail closed)', () => {
  const rig = makeRig();
  const odd = ['not a url', 'data:text/html,x', 'file:///etc/passwd'];
  const a = rig.manager.acquire(domTask({ taskId: 'A', origins: odd.map((origin) => ({ origin, production: false, approval: null })) }));
  for (const url of odd) assert.equal(a.context.route(url, 'GET'), 'aborted', url);
  assert.equal(rig.light.requestsSeen().length, 0);
  rig.manager.release('A');
});
