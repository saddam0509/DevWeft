// Plugin host port (ADR-034, DW-005; M7-01). Other modules import only this
// file (ADR-029). Two kinds: Kind 1 manifests (data only) and Kind 2
// out-of-process plugins over stdio JSON-RPC, started only through the
// sandbox backend; never in-process code.
// Plugin intake/approval is a later task: this host accepts an
// already-approved manifest object.
export { PLUGIN_PORTS, SUPPORTED_PROTOCOL_MAJOR, checkProtocol, parseProtocolMajor, validateManifest } from './manifest.ts';
export type {
  ManifestIssue,
  ManifestValidation,
  PluginCapabilities,
  PluginKind,
  PluginManifest,
  PluginPort,
  ProtocolCheck,
} from './manifest.ts';
export {
  PLUGIN_RPC_ERROR_CODES,
  PluginHostError,
  createPluginHost,
} from './host.ts';
export type {
  L0OptIn,
  McpToolDescriptor,
  McpToolOutcome,
  PluginHost,
  PluginHostErrorCode,
  PluginHostOptions,
  PluginState,
  PortStatus,
  RegisteredManifest,
  RunningPlugin,
  StartOptions,
} from './host.ts';
