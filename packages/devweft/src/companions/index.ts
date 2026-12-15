// Design companions port (DW-025; ADR-021, ADR-023, ADR-028, ADR-035;
// change design-companions tasks 2.1–2.3, R-P01c): the honest catalogue of
// owner-selected design tools, read-only local detection probes, and
// owner-run install guidance. Detection never downloads, installs or
// launches anything; launch, MCP and evidence gating are later tasks.
// Other modules import only this file.
export {
  BUILT_IN_MERMAID,
  DESIGN_COMPANION_CANDIDATES,
  DESIGN_COMPANIONS,
  companionLabel,
  isMayBePaid,
  listDesignCompanions,
} from './catalogue.ts';
export type {
  CompanionCostClass,
  CompanionMcpSpec,
  CompanionStatus,
  CompanionView,
  DesignCompanion,
} from './catalogue.ts';

export { createCompanionProbePort, detectCompanion, expandHome } from './probes.ts';
export type { CompanionProbePortOptions } from './probes.ts';

export { companionInstallGuidance } from './guidance.ts';

export {
  DEFAULT_DESIGN_EVIDENCE_DIR,
  MAX_DESIGN_EXPORT_BYTES,
  importExportedDesignFile,
  manualRouteOffer,
} from './manual.ts';
export type {
  CompanionImportEvidence,
  CompanionImportRefusalCode,
  CompanionImportResult,
  ImportDesignFileInput,
  ManualRouteOffer,
} from './manual.ts';

export { linkDesignFileAsEvidence, listDesignEvidenceForTask } from './evidence.ts';
export type {
  DesignEvidenceLink,
  DesignEvidenceLinkResult,
  DesignEvidenceRefusalCode,
  LinkDesignFileInput,
} from './evidence.ts';

export { checkCompanionDispatch } from './dispatch.ts';
export type {
  CompanionDispatchBlockReason,
  CompanionDispatchRequest,
  CompanionDispatchResult,
  CompanionRouteClass,
} from './dispatch.ts';

export { companionLaunchTarget, launchCompanion } from './launch.ts';
export type {
  CompanionLaunchInput,
  CompanionLaunchRefusalReason,
  CompanionLaunchResult,
  CompanionLaunchTarget,
} from './launch.ts';

export { createCompanionMcpPort } from './mcp.ts';
export type {
  CompanionMcpActivator,
  CompanionMcpConnectInput,
  CompanionMcpConnectResult,
  CompanionMcpConnection,
  CompanionMcpPort,
  CompanionMcpPortOptions,
  CompanionMcpRefusalReason,
} from './mcp.ts';

export type {
  CompanionDetection,
  CompanionPlatform,
  CompanionProbePort,
  CompanionProbeSeams,
  InstallGuidance,
  ProbeEntry,
  ProbeEvidence,
  ProbeSpec,
  ProbeVerdict,
} from './types.ts';
