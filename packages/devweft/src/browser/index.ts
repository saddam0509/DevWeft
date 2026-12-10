// Browser manager port (DW-016, DW-017, DW-023, DW-024; ADR-022, ADR-023,
// ADR-026): capability-routed browser engines on loopback, per-task
// isolation, a declared-origin allowlist and honest unsupported outcomes.
// Engine-independent core: no adapter, dependency, network or child process
// (OA-14 pending). Other modules import only this file.
export {
  BrowserManagerError,
  EngineCrashError,
  createBrowserManager,
  createBrowserRegistry,
  endpointFor,
  isLoopbackHost,
  FULL_FIDELITY_CAPABILITIES,
} from './browser.ts';
export { makeFakeEngine } from './fake.ts';
// M3-10: Playwright Chromium adapter (optional dependency, loaded lazily).
export {
  PLAYWRIGHT_ENGINE_ID,
  PLAYWRIGHT_VERSION,
  createPlaywrightEngine,
  loadPlaywrightEngine,
} from './playwright/index.ts';
export type {
  PlaywrightEngineOptions,
  PlaywrightEvidenceSink,
  PlaywrightInstallOffer,
  PlaywrightLoadResult,
  PwModule,
} from './playwright/index.ts';
export type {
  AcquiredEngine,
  BrowserCapability,
  BrowserCheckOutcome,
  BrowserContext,
  BrowserEngine,
  BrowserManager,
  BrowserManagerOptions,
  BrowserRegistry,
  BrowserRegistryOptions,
  BrowserTask,
  BrowserTaskKind,
  DetectionReport,
  EngineCostClass,
  EngineFidelity,
  EvidenceCheckPort,
  EvidenceCheckResult,
  InstallOffer,
  ManagerEvent,
  OriginDeclaration,
  RunCheckInput,
  SelectInput,
} from './browser.ts';
export type { FakeEngine, FakeEngineScript } from './fake.ts';
