// Plugin host port (ADR-034, DW-005; M7-01, M7-02). Other modules import
// only this file (ADR-029). Two kinds: Kind 1 manifests (data only) and
// Kind 2 out-of-process plugins over stdio JSON-RPC, started only through
// the sandbox backend; never in-process code. Intake/approval lives in
// `intake.ts` (M7-02 part A): plugins enter through the shared skill-intake
// path, and only an approved, digest-pinned manifest reaches the host.
export { PLUGIN_PORTS, SPECIALIST_CATEGORIES, SUPPORTED_PROTOCOL_MAJOR, checkProtocol, parseProtocolMajor, validateManifest } from './manifest.ts';
export type {
  ManifestIssue,
  ManifestValidation,
  PluginCapabilities,
  PluginKind,
  PluginManifest,
  PluginPort,
  ProtocolCheck,
  SpecialistBlock,
  SpecialistCategory,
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
export {
  PluginIntakeError,
  approvePlugin,
  describeForApproval,
  landPlugin,
  revokePlugin,
  startApprovedPlugin,
  verifyBeforeStart,
} from './intake.ts';
export type {
  ApprovePluginInput,
  DescribeForApprovalInput,
  LandPluginInput,
  LandedPlugin,
  PluginApproval,
  PluginApprovalDescription,
  PluginIntakeErrorCode,
  PluginRevocation,
  RevokePluginInput,
  VerifyBeforeStartInput,
  VerifyBeforeStartResult,
} from './intake.ts';
