// Playwright Chromium adapter port (DW-016, DW-017, DW-023, DW-024;
// ADR-022, ADR-023, ADR-026): the full-fidelity BrowserEngine over
// Playwright. Optional dependency, loaded dynamically; absent package
// reports `not installed` with an offer and installs nothing. Other
// modules import only this file (ADR-029).
export {
  PLAYWRIGHT_ENGINE_ID,
  PLAYWRIGHT_VERSION,
  PLAYWRIGHT_PACKAGE,
  PLAYWRIGHT_SOURCE,
  PLAYWRIGHT_LICENCE,
  PLAYWRIGHT_APPROX_SIZE,
  PLAYWRIGHT_INSTALL_COMMAND,
  PLAYWRIGHT_CAPABILITIES,
  createPlaywrightEngine,
  loadPlaywrightEngine,
} from './playwright.ts';
export type {
  PlaywrightContextExtras,
  PlaywrightEngineOptions,
  PlaywrightEvidenceSink,
  PlaywrightInstallOffer,
  PlaywrightLoadResult,
} from './playwright.ts';
export { defaultPlaywrightImporter } from './driver.ts';
export type {
  PwBrowser,
  PwChromium,
  PwContext,
  PwCookie,
  PwImporter,
  PwModule,
  PwPage,
  PwRoute,
  RoutedRequest,
} from './driver.ts';
