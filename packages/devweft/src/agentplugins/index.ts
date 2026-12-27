// Agent plugins port (M10-01, ADR-042): catalogue, consent-gated
// install, and the TokenEconomizer report. Other modules import only
// this file.

export type {
  AgentPluginAgent,
  AgentPluginCatalogueInput,
  AgentPluginDiscoveryState,
  AgentPluginId,
  AgentPluginInstallInput,
  AgentPluginInstallResult,
  AgentPluginOffer,
  AgentPluginOfferAgent,
  AgentPluginsCommandResult,
  AgentPluginsCommandRunner,
  AgentPluginsFileSystem,
  AgentPluginsOptions,
  AgentPluginsService,
  TokenEconomizerRow,
} from './types.ts';

export { pluginOffers } from './catalogue.ts';
export {
  EGM_PINNED_COMMIT,
  EGM_REPO_URL,
  INSTALL_TIMEOUT_MS,
  TOKENECONOMIZER_PINNED_COMMIT,
  TOKENECONOMIZER_REPO_URL,
  OPENCODE_PLUGIN_POINTER_MARKER,
  egmCloneDir,
  ensureEgmClone,
  installAgentPlugin,
  opencodePluginPointerContent,
  tokenEconomizerCloneDir,
} from './install.ts';
export type { InstallDeps } from './install.ts';
export {
  TE_REPORT_BUDGET_MS,
  TE_REPORT_CACHE_MS,
  TE_STATUS_TIMEOUT_MS,
  createTokenEconomizerReporter,
  parseTeStatus,
  resolveTeExecutable,
} from './report.ts';
export type { TeHost, TeReportOptions } from './report.ts';

import type {
  AgentPluginsOptions,
  AgentPluginsService,
} from './types.ts';
import { pluginOffers } from './catalogue.ts';
import { installAgentPlugin } from './install.ts';
import { createTokenEconomizerReporter } from './report.ts';

/**
 * Create the agent plugins service over injected seams (M10-01,
 * ADR-042). The catalogue reads the latest discovery state per call;
 * installs run argv arrays through the injected runner; the report
 * reads `te status --json` and is cached 60 s per project+host.
 */
export function createAgentPluginsService(options: AgentPluginsOptions): AgentPluginsService {
  const reporter = createTokenEconomizerReporter({
    commandRunner: options.commandRunner,
    fileSystem: options.fileSystem,
    dataRoot: options.dataRoot,
    homeDir: options.homeDir,
    installedAgents: () =>
      options.discoveryState()
        .filter((s) => s.plugins?.some((p) => p.id === 'tokeneconomizer' && p.installed === true))
        .map((s) => s.agent),
    ...(options.now ? { now: options.now } : {}),
    ...(options.reportBudgetMs !== undefined ? { budgetMs: options.reportBudgetMs } : {}),
  });
  return {
    catalogue: async () => pluginOffers({ agents: options.discoveryState() }),
    install: (input) =>
      installAgentPlugin(input, {
        commandRunner: options.commandRunner,
        fileSystem: options.fileSystem,
        dataRoot: options.dataRoot,
        homeDir: options.homeDir,
        ...(options.xdgConfigHome !== undefined ? { xdgConfigHome: options.xdgConfigHome } : {}),
      }),
    tokenEconomizerReport: (projects) => reporter.report(projects),
  };
}
