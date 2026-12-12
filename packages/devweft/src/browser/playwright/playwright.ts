// Playwright Chromium engine adapter (DW-016, DW-017, DW-023, DW-024;
// ADR-022, ADR-023, ADR-026; design D1–D12): implements the M3-07
// BrowserEngine port over Playwright Chromium — full capabilities minus
// cross-browser, one isolated BrowserContext per task, context.route
// allowlist enforcement, screenshots recorded as evidence. Playwright is
// an OPTIONAL dependency loaded with a dynamic import; when it is not
// installed this module still imports fine and reports `not installed`
// with an install offer (size, source, licence) without installing
// anything. Node built-ins only beyond the optional package; no store
// access (the evidence sink is injected by the controller, ADR-017).
import { EngineCrashError } from '../browser.ts';
import type {
  BrowserContext,
  BrowserEngine,
} from '../browser.ts';
import type {
  PwBrowser,
  PwContext,
  PwImporter,
  PwModule,
  PwPage,
  PwRoute,
  RoutedRequest,
} from './driver.ts';
import { defaultPlaywrightImporter } from './driver.ts';

/** Engine id registered with the manager. */
export const PLAYWRIGHT_ENGINE_ID = 'playwright-chromium';

/** Exact-pinned optional dependency (design D3). */
export const PLAYWRIGHT_VERSION = '1.65.2';
export const PLAYWRIGHT_PACKAGE = 'playwright';
export const PLAYWRIGHT_SOURCE = 'https://playwright.dev';
export const PLAYWRIGHT_LICENCE = 'Apache-2.0';
/** Approximate download for the package plus the Chromium build. */
export const PLAYWRIGHT_APPROX_SIZE = '~170 MB (Chromium build included)';
export const PLAYWRIGHT_INSTALL_COMMAND =
  'npm install --save-optional --save-exact playwright@1.65.2 && npx playwright install chromium';

/** Capabilities the adapter declares (design D2 — never crossBrowser). */
export const PLAYWRIGHT_CAPABILITIES: ReadonlySet<string> = new Set([
  'dom', 'js', 'forms', 'routing', 'cookies', 'screenshot', 'pdf', 'layout',
]);

/**
 * The install offer carried by a not-installed report (living spec:
 * "No engine installed, no silent install"). Reporting never installs.
 */
export interface PlaywrightInstallOffer {
  package: string;
  version: string;
  source: string;
  licence: string;
  approxSize: string;
  installCommand: string;
}

/** Outcome of loading the optional package (design D3). */
export type PlaywrightLoadResult =
  | { status: 'ready'; engine: BrowserEngine }
  | { status: 'not-installed'; offer: PlaywrightInstallOffer };

/** Evidence sink the controller injects (ADR-017 single writer). */
export interface PlaywrightEvidenceSink {
  recordScreenshot(taskId: string, attempt: number, png: Buffer): { sha256: string };
}

/** Options for `createPlaywrightEngine`. */
export interface PlaywrightEngineOptions {
  /** Evidence sink for visual screenshots; absent = no recording (D7). */
  evidence?: PlaywrightEvidenceSink;
  /** Attempt number recorded with screenshots (default 1). */
  attempt?: number;
  /** Headless launch (default true). */
  headless?: boolean;
  /** Origin allowlist predicate for `context.route` (default: loopback only). */
  isAllowedOrigin?: (origin: string) => boolean;
  /** Cookie value separator for the context jar mirror (default '; '). */
  cookieSeparator?: string;
}

/** Extended context surface the adapter hands to its own checks. */
export interface PlaywrightContextExtras {
  /** Record the screenshot hash produced by the visual check, when recorded. */
  screenshotHash(): string | null;
  /** Effective allowlisted origin used to navigate (or credential-free blank). */
  navigationUrl(): string | null;
}

const LOOPBACK_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;

function originOf(url: string): string | null {
  try {
    const u = new URL(url);
    return u.host === '' ? null : `${u.protocol}//${u.host}`;
  } catch {
    return null;
  }
}

function isModuleNotFound(err: unknown): boolean {
  const code = (err as { code?: unknown } | null)?.code;
  if (code === 'ERR_MODULE_NOT_FOUND' || code === 'MODULE_NOT_FOUND') return true;
  const message = err instanceof Error ? err.message : String(err);
  // Packaged (SEA) absence (design D1, m13-sea-serve-browser-boundary): the
  // single executable externalises this optional package, so its dynamic
  // import rejects with the exact verified shape
  // `No such built-in module: playwright` and no error code. Anchored to
  // the declared package only — kept separate from the source-mode matcher
  // below so npm-mode absence proofs are unchanged.
  if (/^No such built-in module: playwright$/.test(message)) return true;
  return /Cannot find package 'playwright'|ERR_MODULE_NOT_FOUND.*playwright|Cannot find module 'playwright'/.test(message);
}

function crashOrError(err: unknown, what: string): Error {
  const message = err instanceof Error ? err.message : String(err);
  // A closed/crashed browser surfaces as Playwright "Target closed" or a
  // protocol error after disconnect; treat navigation failures after a
  // crash as an engine crash so the manager discards the context (D7).
  if (/Target closed|browser has been closed|Protocol error.*closed/i.test(message)) {
    return new EngineCrashError(`${PLAYWRIGHT_ENGINE_ID} crashed during ${what}: ${message}`);
  }
  return err instanceof Error ? err : new Error(message);
}

/**
 * Create the Playwright Chromium adapter over an already-loaded driver
 * (design D1). The Chromium browser launches lazily on the first context
 * and is shared; each context is a fresh Playwright `BrowserContext`
 * (design D4) with its own cookie jar and page.
 */
export function createPlaywrightEngine(
  pw: PwModule,
  options: PlaywrightEngineOptions = {},
): BrowserEngine & { close(): Promise<void> } {
  const headless = options.headless ?? true;
  const attempt = options.attempt ?? 1;
  const allowed = options.isAllowedOrigin ?? ((origin: string) => LOOPBACK_ORIGIN.test(origin));
  const separator = options.cookieSeparator ?? '; ';
  let browserPromise: Promise<PwBrowser> | null = null;
  let browser: PwBrowser | null = null;

  const ensureBrowser = (): Promise<PwBrowser> => {
    if (!browserPromise) {
      browserPromise = pw.chromium.launch({ headless }).then(
        (b) => {
          browser = b;
          return b;
        },
        (err) => {
          browserPromise = null;
          throw crashOrError(err, 'launch');
        },
      );
    }
    return browserPromise;
  };

  const engine: BrowserEngine & { close(): Promise<void> } = {
    id: PLAYWRIGHT_ENGINE_ID,
    capabilities: PLAYWRIGHT_CAPABILITIES as never,
    costClass: 'full',
    fidelity: 'full',
    binding: '127.0.0.1',
    verifiedPlatforms: ['linux', 'darwin', 'win32'],

    newContext(taskId: string): BrowserContext {
      const jar = new Map<string, PwCookieLike[]>();
      let contextPromise: Promise<PwContext> | null = null;
      let pagePromise: Promise<PwPage> | null = null;
      let pwContext: PwContext | null = null;
      let pwPage: PwPage | null = null;
      let closed = false;
      let shotHash: string | null = null;

      const ensureContext = (): Promise<PwContext> => {
        if (!contextPromise) {
          contextPromise = ensureBrowser()
            // Service workers bypass request routing and downloads write to disk: block both.
            .then((b) => b.newContext({ serviceWorkers: 'block', acceptDownloads: false }))
            .then(async (ctx) => {
              pwContext = ctx;
              // Engine-level allowlist (design D5) on the context, so every page it
              // opens (popups included) is routed: abort anything the task did not
              // declare, before it reaches its target.
              await ctx.route('**/*', async (route: PwRoute, request: RoutedRequest): Promise<void> => {
                const origin = originOf(request.url());
                if (origin === null || !allowed(origin)) {
                  await route.abort('blockedbyclient');
                  return;
                }
                await route.continue();
              });
              // Seed the real jar from anything set before resolution.
              const pending: PwCookieLike[] = [];
              for (const list of jar.values()) pending.push(...list);
              if (pending.length > 0) {
                await ctx.addCookies(pending.map(toPwCookie));
              }
              return ctx;
            })
            .catch((err) => {
              contextPromise = null;
              throw crashOrError(err, 'context creation');
            });
        }
        return contextPromise;
      };

      const ensurePage = async (): Promise<PwPage> => {
        const ctx = await ensureContext();
        if (!pagePromise) {
          pagePromise = ctx.newPage().then(
            async (page) => {
              pwPage = page;
              return page;
            },
            (err) => {
              pagePromise = null;
              throw crashOrError(err, 'page creation');
            },
          );
        }
        return pagePromise;
      };

      const navigate = async (what: string): Promise<PwPage> => {
        const page = await ensurePage();
        const target = navigationTarget();
        if (target !== null) {
          try {
            await page.goto(target, { waitUntil: 'load' });
          } catch (err) {
            throw crashOrError(err, what);
          }
        }
        return page;
      };

      // The adapter-level preload: `serve`/the manager seam calls the
      // context's `open` helper (attached below) with the task's origins;
      // without it the check navigates nowhere (blank page).
      let navUrl: string | null = null;
      const navigationTarget = (): string | null => navUrl;

      const context: BrowserContext & PlaywrightContextExtras & { open(origins: readonly string[]): void } = {
        taskId,
        engineId: PLAYWRIGHT_ENGINE_ID,

        screenshotHash: () => shotHash,
        navigationUrl: () => navUrl,

        open(origins: readonly string[]) {
          for (const o of origins) {
            if (originOf(o) !== null) {
              navUrl = o;
              return;
            }
          }
          navUrl = null;
        },

        setCookie(origin, cookie) {
          const parsed = parseCookie(cookie, origin);
          const list = jar.get(origin) ?? [];
          list.push(parsed);
          jar.set(origin, list);
          if (pwContext) {
            void pwContext.addCookies([toPwCookie(parsed)]).catch(() => {
              // Real-jar seeding failure is surfaced on the next check;
              // the synchronous port call cannot throw usefully here.
            });
          }
        },

        getCookies(origin) {
          const list = jar.get(origin) ?? [];
          return list.map((c) => `${c.name}=${c.value}`).join(separator);
        },

        route(url, _method) {
          const origin = originOf(url);
          if (origin === null) return 'aborted';
          // The manager wrapper has already vetted this call when the
          // context came through `acquire`; this direct verdict mirrors
          // the engine-level context.route predicate (design D5).
          return allowed(origin) ? 'allowed' : 'aborted';
        },

        async runDomCheck() {
          await navigate('dom check');
        },

        async runVisualCheck() {
          const page = await navigate('visual check');
          let png: Buffer;
          try {
            png = await page.screenshot({ type: 'png' });
          } catch (err) {
            throw crashOrError(err, 'screenshot');
          }
          if (options.evidence) {
            const recorded = options.evidence.recordScreenshot(taskId, attempt, png);
            shotHash = recorded.sha256;
          }
        },

        close() {
          if (closed) return;
          closed = true;
          const page = pwPage;
          const ctx = pwContext;
          if (page) void page.close().catch(() => {});
          if (ctx) void ctx.close().catch(() => {});
          // A still-pending creation resolves into an already-closed
          // context: close it as soon as it lands so nothing leaks.
          if (contextPromise && !ctx) {
            void contextPromise.then((c) => c.close().catch(() => {})).catch(() => {});
          }
          void browserPromise?.catch(() => {});
        },
      };

      // Expose the preload on the context object for adapter callers; the
      // BrowserContext port itself is a subset. `open` is additive.
      return context;
    },

    async close(): Promise<void> {
      if (browser) {
        const b = browser;
        browser = null;
        browserPromise = null;
        await b.close().catch(() => {});
      } else if (browserPromise) {
        const pending = browserPromise;
        browserPromise = null;
        try {
          const b = await pending;
          browser = null;
          await b.close().catch(() => {});
        } catch {
          // Launch failed; nothing to close.
        }
      }
    },
  };

  return engine;
}

interface PwCookieLike {
  name: string;
  value: string;
  url?: string;
}

function parseCookie(cookie: string, origin: string): PwCookieLike {
  const eq = cookie.indexOf('=');
  if (eq < 0) return { name: cookie.trim(), value: '', url: origin };
  return { name: cookie.slice(0, eq).trim(), value: cookie.slice(eq + 1).trim(), url: origin };
}

function toPwCookie(c: PwCookieLike): { name: string; value: string; url?: string } {
  return c.url !== undefined ? { name: c.name, value: c.value, url: c.url } : { name: c.name, value: c.value };
}

/**
 * Load the optional Playwright engine (design D3): dynamic import only.
 * Absence reports `not-installed` with the offer; nothing is installed.
 * The importer is injectable so tests prove both branches without a real
 * package or install.
 */
export async function loadPlaywrightEngine(
  importer: PwImporter = defaultPlaywrightImporter,
  options: PlaywrightEngineOptions = {},
): Promise<PlaywrightLoadResult> {
  let pw: PwModule;
  try {
    pw = await importer();
  } catch (err) {
    if (isModuleNotFound(err)) {
      return {
        status: 'not-installed',
        offer: {
          package: PLAYWRIGHT_PACKAGE,
          version: PLAYWRIGHT_VERSION,
          source: PLAYWRIGHT_SOURCE,
          licence: PLAYWRIGHT_LICENCE,
          approxSize: PLAYWRIGHT_APPROX_SIZE,
          installCommand: PLAYWRIGHT_INSTALL_COMMAND,
        },
      };
    }
    throw err;
  }
  return { status: 'ready', engine: createPlaywrightEngine(pw, options) };
}
