// Structural Playwright surface the adapter drives (DW-017; ADR-026).
//
// The adapter talks to Playwright only through this local structural type:
// the package ships its own types, but DevWeft runs erasable TypeScript on
// Node 24 with no build step and Playwright is an OPTIONAL dependency, so
// no static `playwright` import may appear anywhere in the sources. These
// interfaces mirror the exact members the adapter calls (`chromium.launch`,
// `browser.newContext`, `context.newPage`/`addCookies`/`cookies`,
// `page.goto`/`route`/`screenshot`/`evaluate`); a real Playwright module
// satisfies them structurally, and tests inject a fake with the same shape.
import type { Logger } from '../../log/index.ts';

/** One route interception the adapter's `page.route` handler decides on. */
export interface PwRoute {
  continue(): Promise<void>;
  abort(errorCode?: string): Promise<void>;
}

/** A request the installed route handler sees from the real engine. */
export interface RoutedRequest {
  url(): string;
  method(): string;
}

/** The slice of a Playwright `Page` the adapter drives. */
export interface PwPage {
  goto(url: string, options?: { waitUntil?: string }): Promise<unknown>;
  route(pattern: string, handler: (route: PwRoute, request: RoutedRequest) => Promise<void>): Promise<void>;
  screenshot(options?: { type?: string }): Promise<Buffer>;
  evaluate(pageFunction: () => unknown): Promise<unknown>;
  title(): Promise<string>;
  close(): Promise<void>;
}

/** A cookie the adapter sets into a context's own jar. */
export interface PwCookie {
  name: string;
  value: string;
  url?: string;
  domain?: string;
  path?: string;
}

/** The slice of a Playwright `BrowserContext` the adapter drives. */
export interface PwContext {
  newPage(): Promise<PwPage>;
  route(pattern: string, handler: (route: PwRoute, request: RoutedRequest) => Promise<void>): Promise<void>;
  addCookies(cookies: PwCookie[]): Promise<void>;
  cookies(url?: string): Promise<PwCookie[]>;
  close(): Promise<void>;
}

/** The slice of a Playwright `Browser` the adapter drives. */
export interface PwBrowser {
  newContext(options?: Record<string, unknown>): Promise<PwContext>;
  close(): Promise<void>;
}

/** The slice of `playwright.chromium` the adapter drives. */
export interface PwChromium {
  launch(options?: Record<string, unknown>): Promise<PwBrowser>;
}

/** The slice of the Playwright module the adapter loads. */
export interface PwModule {
  chromium: PwChromium;
}

/** Signature of a dynamic importer (injectable for tests). */
export type PwImporter = () => Promise<PwModule>;

/**
 * Default importer: the one and only place the optional `playwright`
 * package is named. Kept in this module so the boundary check sees a
 * single declared-package dynamic import; when the package is absent the
 * import rejects with ERR_MODULE_NOT_FOUND and the caller reports
 * `not installed` (design D3).
 */
export async function defaultPlaywrightImporter(): Promise<PwModule> {
  const mod = (await import('playwright')) as unknown as PwModule;
  return mod;
}

/** Re-export the Logger type for adapter consumers that log through it. */
export type { Logger };
