// Discovery port (M9-03, ADR-041 decision 5; DW-005, DW-022): automatic
// local discovery, the explicit provider connection test, and the contract
// shapes other modules consume. Other modules import only this file.

export type {
  CommandResult,
  CommandRunner,
  ConnectionTestResult,
  DiscoveryAgent,
  DiscoveryDevice,
  DiscoveryEnvKey,
  DiscoveryGateway,
  DiscoveryLocalServer,
  DiscoveryOptions,
  DiscoveryPlugin,
  DiscoveryPorts,
  DiscoveryReport,
  DiscoveryService,
  HttpProbe,
  HttpProbeResult,
  OpenCodeProviderEndpoint,
} from './types.ts';

export {
  AGENT_PLUGIN_IDS,
  KNOWN_ENV_KEYS,
  MAX_MODELS,
  MAX_VERSION_CHARS,
  MODELS_TIMEOUT_MS,
  PROBE_TIMEOUT_MS,
  VERSION_TIMEOUT_MS,
  createDiscoveryService,
  createLoopbackHttpProbe,
  createProcessCommandRunner,
  discoveredEndpoints,
  isLoopbackProbeUrl,
  normalizeLoopbackBaseUrl,
  parseClaudePluginList,
  parseCodexPluginList,
  parseModelLines,
  parseOllamaModels,
  parseOpenAiModelIds,
  parseOpenCodeProviders,
  parseVersion,
  presentEnvKeys,
  stripJsonComments,
  stripTrailingCommas,
  tildePath,
} from './detect.ts';
export type { PluginListParseOptions } from './detect.ts';

export {
  PROVIDER_BASE_URLS,
  PROVIDER_ENV_VARS,
  TEST_TIMEOUT_MS,
  createConnectionTester,
  providerLabel,
  resolveTestEndpoint,
} from './test-connection.ts';
export type { ConnectionTester, ConnectionTesterOptions, ConnectionTestInput, KeyResolver } from './test-connection.ts';
