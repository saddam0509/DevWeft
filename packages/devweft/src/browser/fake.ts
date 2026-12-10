// In-memory fake browser engine for tests (design D1/D10).
//
// Implements the BrowserEngine port with a per-context cookie jar and a
// controllable script (pass / fail / crash). It records every request that
// reached it and every context it opened, so tests can prove routing
// aborts and isolation. No network, no processes, no dependencies.
import { EngineCrashError } from './browser.ts';
import type { BrowserContext, BrowserEngine } from './browser.ts';

/** Behaviour script for a fake engine's checks. */
export interface FakeEngineScript {
  /** Throw this error from every check. */
  failWith?: Error;
  /** Throw an EngineCrashError from every check (simulated engine crash). */
  crash?: boolean;
}

export interface FakeEngine extends BrowserEngine {
  /** Contexts currently open (not closed). */
  openContexts(): number;
  /** Requests that reached the engine (allowed routes only). */
  requestsSeen(): readonly { url: string; method: string }[];
  /** Cookie jars of every context ever created, keyed by taskId. */
  cookieJars(): ReadonlyMap<string, ReadonlyMap<string, string>>;
}

/**
 * Create an in-memory fake engine. `spec` carries the declaration fields;
 * `verifiedPlatforms` is declaration data only — the fake itself does not
 * gate routing on it (the registry does).
 */
export function makeFakeEngine(
  spec: Omit<BrowserEngine, 'newContext'>,
  script: FakeEngineScript = {},
): FakeEngine {
  const jars = new Map<string, Map<string, string>>();
  const contexts = new Set<BrowserContext>();
  const requests: { url: string; method: string }[] = [];

  const engine: FakeEngine = {
    id: spec.id,
    capabilities: spec.capabilities,
    costClass: spec.costClass,
    fidelity: spec.fidelity,
    binding: spec.binding,
    ...(spec.verifiedPlatforms ? { verifiedPlatforms: spec.verifiedPlatforms } : {}),
    openContexts: () => contexts.size,
    requestsSeen: () => [...requests],
    cookieJars: () => jars,
    newContext(taskId: string): BrowserContext {
      const jar = new Map<string, string>();
      jars.set(taskId, jar);
      let closed = false;
      const context: BrowserContext = {
        taskId,
        engineId: spec.id,
        setCookie(origin, cookie) {
          jar.set(origin, cookie);
        },
        getCookies(origin) {
          return jar.get(origin) ?? '';
        },
        route(url, method = 'GET') {
          requests.push({ url, method });
          return 'allowed';
        },
        async runDomCheck() {
          if (script.crash) throw new EngineCrashError(`${spec.id} crashed during check`);
          if (script.failWith) throw script.failWith;
        },
        async runVisualCheck() {
          if (script.crash) throw new EngineCrashError(`${spec.id} crashed during visual check`);
          if (script.failWith) throw script.failWith;
        },
        close() {
          if (closed) return;
          closed = true;
          contexts.delete(context);
        },
      };
      contexts.add(context);
      return context;
    },
  };
  return engine;
}
