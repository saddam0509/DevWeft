// Playwright adapter tests (living `browser-manager` spec; design D2–D12).
// Default suite: an in-memory fake of the Playwright surface — no browser,
// no network, no installed package needed. Real-browser tests run only
// when DEVWEFT_BROWSER_TESTS=1 and serve a loopback fixture page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  createBrowserManager,
  createBrowserRegistry,
  makeFakeEngine,
} from '../index.ts';
import type {
  BrowserContext,
  BrowserEngine,
  BrowserTask,
} from '../index.ts';
import {
  PLAYWRIGHT_APPROX_SIZE,
  PLAYWRIGHT_ENGINE_ID,
  PLAYWRIGHT_INSTALL_COMMAND,
  PLAYWRIGHT_LICENCE,
  PLAYWRIGHT_PACKAGE,
  PLAYWRIGHT_SOURCE,
  PLAYWRIGHT_VERSION,
  createPlaywrightEngine,
  loadPlaywrightEngine,
} from './index.ts';
import type {
  PwBrowser,
  PwContext,
  PwCookie,
  PwModule,
  PwPage,
  PwRoute,
  RoutedRequest,
} from './index.ts';

// ---------------------------------------------------------------------------
// Fake Playwright driver (structural; records every call it receives)
// ---------------------------------------------------------------------------

interface FakeRouteRecord {
  pattern: string;
  handler: (route: PwRoute, request: RoutedRequest) => Promise<void>;
}

class FakePage implements PwPage {
  readonly navigations: string[] = [];
  screenshotBytes: Buffer = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
  failGoto: Error | null = null;
  titleValue = 'fixture';
  closed = false;

  async goto(url: string): Promise<unknown> {
    if (this.failGoto) throw this.failGoto;
    this.navigations.push(url);
    return null;
  }

  /** PwPage.route recording stub; the adapter routes at context level. */
  async route(
    _pattern: string,
    _handler: (route: PwRoute, request: RoutedRequest) => Promise<void>,
  ): Promise<void> {
    // No-op: page-level routing is not exercised by the adapter under test.
  }

  async screenshot(): Promise<Buffer> {
    return this.screenshotBytes;
  }

  async evaluate(): Promise<unknown> {
    return null;
  }

  async title(): Promise<string> {
    return this.titleValue;
  }

  async close(): Promise<void> {
    this.closed = true;
  }

}

class FakePwContext implements PwContext {
  readonly pages: FakePage[] = [];
  readonly routes: FakeRouteRecord[] = [];
  async route(
    pattern: string,
    handler: (route: PwRoute, request: RoutedRequest) => Promise<void>,
  ): Promise<void> {
    this.routes.push({ pattern, handler });
  }

  /** Simulate a request reaching the installed route handler. */
  async dispatch(url: string, method = 'GET'): Promise<'continued' | 'aborted'> {
    let verdict: 'continued' | 'aborted' = 'continued';
    const record = this.routes.find((r) => r.pattern === '**/*');
    if (!record) return verdict;
    const route: PwRoute = {
      continue: async () => { verdict = 'continued'; },
      abort: async () => { verdict = 'aborted'; },
    };
    const request: RoutedRequest = { url: () => url, method: () => method };
    await record.handler(route, request);
    return verdict;
  }
  readonly jar = new Map<string, PwCookie[]>();
  closed = false;

  async newPage(): Promise<PwPage> {
    const page = new FakePage();
    this.pages.push(page);
    return page;
  }

  async addCookies(cookies: PwCookie[]): Promise<void> {
    for (const c of cookies) {
      const key = c.url ?? c.domain ?? '';
      const list = this.jar.get(key) ?? [];
      list.push(c);
      this.jar.set(key, list);
    }
  }

  async cookies(url?: string): Promise<PwCookie[]> {
    if (url !== undefined) return this.jar.get(url) ?? [];
    return [...this.jar.values()].flat();
  }

  async close(): Promise<void> {
    this.closed = true;
  }
}

class FakeBrowser implements PwBrowser {
  readonly contexts: FakePwContext[] = [];
  readonly contextOptions: Array<Record<string, unknown> | undefined> = [];
  closed = false;

  async newContext(options?: Record<string, unknown>): Promise<PwContext> {
    this.contextOptions.push(options);
    const ctx = new FakePwContext();
    this.contexts.push(ctx);
    return ctx;
  }

  async close(): Promise<void> {
    this.closed = true;
  }
}

function fakeDriver(): { pw: PwModule; browser: FakeBrowser } {
  const browser = new FakeBrowser();
  const pw: PwModule = {
    chromium: {
      launch: async () => browser,
    },
  };
  return { pw, browser };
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

// ---------------------------------------------------------------------------
// Requirement: Engine capability declaration (adapter half, design D2)
// ---------------------------------------------------------------------------

test('Adapter declares full Chromium capabilities and no crossBrowser claim (scenario: Capability claimed only where verified)', () => {
  const { pw } = fakeDriver();
  const engine = createPlaywrightEngine(pw);
  assert.equal(engine.id, PLAYWRIGHT_ENGINE_ID);
  assert.equal(engine.fidelity, 'full');
  assert.equal(engine.costClass, 'full');
  for (const cap of ['dom', 'js', 'forms', 'routing', 'cookies', 'screenshot', 'pdf', 'layout']) {
    assert.equal(engine.capabilities.has(cap as never), true, cap);
  }
  assert.equal(engine.capabilities.has('crossBrowser' as never), false);
  // The registry accepts the declaration and routes a visual task to it.
  const manager = createBrowserManager({ registry: createBrowserRegistry([engine]) });
  const selected = manager.select({ taskId: 't', kind: 'visual', needs: new Set(['screenshot']) });
  assert.equal(selected?.id, PLAYWRIGHT_ENGINE_ID);
  // A cross-browser need is honestly not claimed.
  const cross = manager.select({ taskId: 't', kind: 'e2e', needs: new Set(['crossBrowser']) });
  assert.equal(cross, null);
});

// ---------------------------------------------------------------------------
// Requirement: No engine installed, no silent install (design D3/D9)
// ---------------------------------------------------------------------------

test('Absent Playwright reports not installed with install offer and installs nothing (scenario: Engine missing offers installation)', async () => {
  const absent = async (): Promise<never> => {
    const err = new Error(`Cannot find package 'playwright' imported from adapter`) as Error & { code?: string };
    err.code = 'ERR_MODULE_NOT_FOUND';
    throw err;
  };
  const result = await loadPlaywrightEngine(absent);
  assert.equal(result.status, 'not-installed');
  if (result.status !== 'not-installed') return;
  assert.equal(result.offer.package, PLAYWRIGHT_PACKAGE);
  assert.equal(result.offer.version, PLAYWRIGHT_VERSION);
  assert.equal(result.offer.source, PLAYWRIGHT_SOURCE);
  assert.equal(result.offer.licence, PLAYWRIGHT_LICENCE);
  assert.equal(result.offer.approxSize, PLAYWRIGHT_APPROX_SIZE);
  assert.equal(result.offer.installCommand, PLAYWRIGHT_INSTALL_COMMAND);
  assert.match(result.offer.licence, /Apache/);
  assert.match(result.offer.approxSize, /MB/);
});

test('Packaged absence (SEA) reports not installed with install offer (scenario: Packaged serve starts with no engine registered)', async () => {
  const seaAbsent = async (): Promise<never> => {
    throw new Error('No such built-in module: playwright');
  };
  const result = await loadPlaywrightEngine(seaAbsent);
  assert.equal(result.status, 'not-installed');
  if (result.status !== 'not-installed') return;
  assert.equal(result.offer.package, PLAYWRIGHT_PACKAGE);
  assert.match(result.offer.installCommand, /playwright/);
});

test('Non-absence importer errors fail closed and propagate (scenario: Import-time error propagates)', async () => {
  const boom = async (): Promise<never> => {
    throw new Error('playwright exploded during initialisation');
  };
  await assert.rejects(() => loadPlaywrightEngine(boom), /playwright exploded during initialisation/);
});

test('SEA-shaped error for another package is not absence (scenario: Absence classification stays narrow)', async () => {
  const other = async (): Promise<never> => {
    throw new Error('No such built-in module: some-other-package');
  };
  await assert.rejects(() => loadPlaywrightEngine(other), /No such built-in module: some-other-package/);
});

test('After install the task can acquire the engine (scenario: User agrees to installation)', async () => {
  const { pw } = fakeDriver();
  const loaded = await loadPlaywrightEngine(async () => pw);
  assert.equal(loaded.status, 'ready');
  if (loaded.status !== 'ready') return;
  const manager = createBrowserManager({ registry: createBrowserRegistry([loaded.engine]) });
  const acquired = manager.acquire(visualTask());
  assert.equal(acquired.engineId, PLAYWRIGHT_ENGINE_ID);
  assert.match(acquired.endpoint, /^http:\/\/127\.0\.0\.1(:\d+)?$/);
  manager.release(acquired.taskId);
});

test('Absent Playwright keeps the manager honest: unsupported with offer, never passed (scenario: No engine installed records unsupported evidence)', async () => {
  const absent = async (): Promise<never> => {
    const err = new Error('no playwright') as Error & { code?: string };
    err.code = 'ERR_MODULE_NOT_FOUND';
    throw err;
  };
  const loaded = await loadPlaywrightEngine(absent);
  assert.equal(loaded.status, 'not-installed');
  const manager = createBrowserManager({ registry: createBrowserRegistry([]) });
  const outcome = await manager.runCheck({ task: visualTask() });
  assert.equal(outcome.status, 'unsupported');
  assert.ok(outcome.offeredInstall, 'an install is offered');
  assert.notEqual(outcome.status, 'passed');
});

// ---------------------------------------------------------------------------
// Requirement: Per-task isolation with no shared cookies (design D4)
// ---------------------------------------------------------------------------

test('Real contexts do not share cookies between tasks (scenario: Cookies do not carry over between tasks)', async () => {
  const { pw, browser } = fakeDriver();
  const engine = createPlaywrightEngine(pw);
  const a = engine.newContext('A');
  a.setCookie('http://127.0.0.1:8080', 'session=secret-A');
  assert.equal(a.getCookies('http://127.0.0.1:8080'), 'session=secret-A');
  // Force context resolution so the real jar is seeded.
  await a.runDomCheck();
  a.close();

  const mgr = createBrowserManager({ registry: createBrowserRegistry([engine]) });
  const b = mgr.acquire(visualTask({ taskId: 'B' }));
  assert.equal(b.context.getCookies('http://127.0.0.1:8080'), '');
  await b.context.runDomCheck();
  assert.equal(browser.contexts.length >= 2, true, 'a fresh Playwright context per task');
  mgr.release('B');
});

test('Release deletes the task context (scenario: Release deletes the task context)', async () => {
  const { pw, browser } = fakeDriver();
  const engine = createPlaywrightEngine(pw);
  const manager = createBrowserManager({ registry: createBrowserRegistry([engine]) });
  const acquired = manager.acquire(visualTask({ taskId: 'A' }));
  await acquired.context.runVisualCheck();
  manager.release('A');
  // The Playwright context was closed on release.
  assert.equal(browser.contexts[0]?.closed, true);
});

// ---------------------------------------------------------------------------
// Requirement: Origin allowlist aborts undeclared origins (design D5)
// ---------------------------------------------------------------------------

test('Undeclared origin aborted at the routing layer by the engine (scenario: Undeclared origin request is aborted)', async () => {
  const { pw, browser } = fakeDriver();
  const engine = createPlaywrightEngine(pw, {
    isAllowedOrigin: (origin) => origin === 'http://127.0.0.1:8080',
  });
  const ctx = engine.newContext('A');
  await ctx.runDomCheck();
  const pwCtx = browser.contexts[0];
  assert.ok(pwCtx?.pages[0], 'page created');
  // routing lives on the context, so popups and later pages are covered too
  assert.equal(pwCtx.routes.length, 1);
  assert.equal(pwCtx.routes[0]?.pattern, '**/*');
  assert.equal(await pwCtx.dispatch('https://evil.example.com/collect', 'POST'), 'aborted');
  assert.equal(await pwCtx.dispatch('http://127.0.0.1:8080/api', 'GET'), 'continued');
  // service workers would bypass routing; downloads would write to disk
  assert.deepEqual(browser.contextOptions[0], { serviceWorkers: 'block', acceptDownloads: false });
  ctx.close();
});

test('Manager wrapper still gates before the engine (scenario: Declared origin is allowed)', async () => {
  const { pw, browser } = fakeDriver();
  const engine = createPlaywrightEngine(pw);
  const manager = createBrowserManager({ registry: createBrowserRegistry([engine]) });
  const acquired = manager.acquire(visualTask());
  assert.equal(acquired.context.route('http://127.0.0.1:8080/api', 'GET'), 'allowed');
  assert.equal(acquired.context.route('https://evil.example.com/collect', 'POST'), 'aborted');
  await acquired.context.runDomCheck();
  // The fake engine never saw the aborted request: no page navigation to it.
  const page = browser.contexts[0]?.pages[0];
  assert.equal(page?.navigations.includes('https://evil.example.com/collect'), false);
  manager.release(acquired.taskId);
});

// ---------------------------------------------------------------------------
// Requirement: Visual checks always use a full engine (adapter half, D7/D9)
// ---------------------------------------------------------------------------

test('Visual check uses Chromium, not the light engine (scenario: Visual check uses Chromium, not the light engine)', async () => {
  const { pw } = fakeDriver();
  const real = createPlaywrightEngine(pw);
  const light = makeFakeEngine({
    id: 'light',
    capabilities: new Set(['dom', 'js', 'forms', 'routing', 'cookies']),
    costClass: 'light',
    fidelity: 'light',
    binding: '127.0.0.1',
  });
  const manager = createBrowserManager({ registry: createBrowserRegistry([light, real]) });
  const selected = manager.select(visualTask());
  assert.equal(selected?.id, PLAYWRIGHT_ENGINE_ID);
  const outcome = await manager.runCheck({ task: visualTask() });
  assert.equal(outcome.status, 'passed');
  if (outcome.status === 'passed') assert.equal(outcome.engineId, PLAYWRIGHT_ENGINE_ID);
  assert.equal(light.openContexts(), 0, 'light engine never opened a context');
});

test('Visual check stores a screenshot as evidence (scenario: Tasks run browser checks through the controller with evidence)', async () => {
  const { pw } = fakeDriver();
  const recorded: Array<{ taskId: string; attempt: number; bytes: number }> = [];
  const engine = createPlaywrightEngine(pw, {
    evidence: {
      recordScreenshot(taskId, attempt, png) {
        recorded.push({ taskId, attempt, bytes: png.length });
        return { sha256: 'a'.repeat(64) };
      },
    },
  });
  const manager = createBrowserManager({ registry: createBrowserRegistry([engine]) });
  const acquired = manager.acquire(visualTask({ taskId: 'ev-t' }));
  await acquired.context.runVisualCheck();
  assert.equal(recorded.length, 1);
  assert.equal(recorded[0]?.taskId, 'ev-t');
  assert.ok((recorded[0]?.bytes ?? 0) > 0);
  const extras = acquired.context as BrowserContext & { screenshotHash(): string | null };
  assert.equal(extras.screenshotHash(), 'a'.repeat(64));
  manager.release('ev-t');

  // DOM checks record no screenshot.
  recorded.length = 0;
  const dom = manager.acquire({
    taskId: 'dom-t',
    kind: 'dom',
    needs: new Set(['dom']),
    origins: [{ origin: 'http://127.0.0.1:8080', production: false, approval: null }],
  });
  await dom.context.runDomCheck();
  assert.equal(recorded.length, 0);
  manager.release('dom-t');
});

// ---------------------------------------------------------------------------
// Requirement: Engine bound to loopback only (design D6)
// ---------------------------------------------------------------------------

test('Adapter binding is loopback and endpoint is loopback-only (scenario: Engine listens on loopback only)', async () => {
  const { pw } = fakeDriver();
  const engine = createPlaywrightEngine(pw);
  assert.equal(engine.binding, '127.0.0.1');
  const manager = createBrowserManager({ registry: createBrowserRegistry([engine]) });
  const acquired = manager.acquire(visualTask());
  assert.equal(acquired.endpoint, 'http://127.0.0.1');
  assert.match(acquired.endpoint, /^http:\/\/127\.0\.0\.1(:\d+)?$/);
  assert.equal(acquired.endpoint.includes('0.0.0.0'), false);
  manager.release(acquired.taskId);
});

// ---------------------------------------------------------------------------
// Opt-in: real browser against a loopback fixture (DEVWEFT_BROWSER_TESTS=1)
// ---------------------------------------------------------------------------

const realBrowserEnabled = process.env.DEVWEFT_BROWSER_TESTS === '1';

test(
  'real browser: visual check screenshots a loopback fixture and records evidence',
  { skip: !realBrowserEnabled && 'set DEVWEFT_BROWSER_TESTS=1 (with playwright installed) to run real-browser tests', timeout: 120000 },
  async () => {
    const loaded = await loadPlaywrightEngine();
    assert.equal(loaded.status, 'ready', 'playwright must be installed for the opt-in suite');
    if (loaded.status !== 'ready') return;
    const server = createServer((_req, res) => {
      res.writeHead(200, { 'content-type': 'text/html' });
      res.end('<html><body style="background:red"><h1>fixture</h1></body></html>');
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const port = (server.address() as AddressInfo).port;
    const origin = `http://127.0.0.1:${port}`;
    try {
      const shots: Buffer[] = [];
      const loadedWithEvidence = await loadPlaywrightEngine(undefined, {
        evidence: {
          recordScreenshot: (_taskId, _attempt, png) => {
            shots.push(png);
            return { sha256: 'b'.repeat(64) };
          },
        },
      });
      assert.equal(loadedWithEvidence.status, 'ready');
      if (loadedWithEvidence.status !== 'ready') return;
      const manager = createBrowserManager({ registry: createBrowserRegistry([loadedWithEvidence.engine]) });
      const outcome = await manager.runCheck({
        task: {
          taskId: 'real-1',
          kind: 'visual',
          needs: new Set(['screenshot']),
          origins: [{ origin, production: false, approval: null }],
        },
        check: 'browser.check/visual',
      });
      assert.equal(outcome.status, 'passed');
      if (outcome.status === 'passed') assert.equal(outcome.engineId, PLAYWRIGHT_ENGINE_ID);
      assert.equal(shots.length, 1, 'one screenshot recorded');
      const png = shots[0] as Buffer;
      // PNG magic bytes prove a real rendered capture, not a blank stub.
      assert.deepEqual([...png.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47]);
      assert.ok(png.length > 1000, `fixture screenshot is a real render (${png.length} bytes)`);
      const engine = loadedWithEvidence.engine as BrowserEngine & { close?: () => Promise<void> };
      await engine.close?.().catch(() => {});
    } finally {
      server.close();
      const engine = loaded.engine as BrowserEngine & { close?: () => Promise<void> };
      await engine.close?.().catch(() => {});
    }
  },
);

test(
  'real browser: cookies do not carry over between two real contexts',
  { skip: !realBrowserEnabled && 'set DEVWEFT_BROWSER_TESTS=1 (with playwright installed) to run real-browser tests', timeout: 120000 },
  async () => {
    const loaded = await loadPlaywrightEngine();
    assert.equal(loaded.status, 'ready');
    if (loaded.status !== 'ready') return;
    const manager = createBrowserManager({ registry: createBrowserRegistry([loaded.engine]) });
    const a = manager.acquire({
      taskId: 'real-A',
      kind: 'dom',
      needs: new Set(['dom']),
      origins: [{ origin: 'http://127.0.0.1:9', production: false, approval: null }],
    });
    a.context.setCookie('http://127.0.0.1:9', 'session=secret-real-A');
    assert.equal(a.context.getCookies('http://127.0.0.1:9'), 'session=secret-real-A');
    manager.release('real-A');
    const b = manager.acquire({
      taskId: 'real-B',
      kind: 'dom',
      needs: new Set(['dom']),
      origins: [{ origin: 'http://127.0.0.1:9', production: false, approval: null }],
    });
    assert.equal(b.context.getCookies('http://127.0.0.1:9'), '');
    manager.release('real-B');
    const engine = loaded.engine as BrowserEngine & { close?: () => Promise<void> };
    await engine.close?.().catch(() => {});
  },
);
