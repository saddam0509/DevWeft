// Skill intake port (ADR-024, ADR-017, ADR-022): quarantine landing, the
// read-only built-in inspector, external scanners behind the
// `SkillScannerPort` (M3-04: JSON/SARIF normalisation, sealed L2 execution,
// incomplete-scan rule), final risk classification, and the local-only
// approval/override/review decision policy. Other modules import only this
// file. Node built-ins only; no network calls.
export { BUILTIN_SCANNER_NAME, DEFAULT_INSPECTION_LIMITS, SkillsError } from './types.ts';
export type {
  InspectionLimits,
  InspectionResult,
  NormalisedScannerFinding,
  ScanOutcome,
  SkillFinding,
  SkillFindingSeverity,
  SkillScannerPort,
} from './types.ts';
export { inspectSkill, treeDigest } from './inspect.ts';
export type { InspectSkillOptions } from './inspect.ts';
export { DEFAULT_LANDING_LIMITS, inspectIntake, landSkill } from './intake.ts';
export type { InspectIntakeInput, LandSkillInput, LandedSkill } from './intake.ts';
export { normaliseJsonFindings, normaliseSarifFindings, runScanners, verifiedQuarantinePath } from './scanners.ts';
export type { RunScannersInput, RunScannersResult } from './scanners.ts';
export { SEALED_SCANNER_NAME, createSkillSpectorScanner } from './sealed-scanner.ts';
export type { SealedScannerOptions } from './sealed-scanner.ts';
export {
  SKILL_STATUS_APPROVED,
  SKILL_STATUS_BLOCKED,
  SKILL_STATUS_REVIEW,
  approveSkill,
  classifyRisk,
  decideIntake,
  overrideSkill,
  rejectSkill,
  requireSkillIntakeKind,
  verdictFor,
} from './decisions.ts';
export type {
  ApprovalResult,
  ApproveSkillInput,
  ClassifiableFinding,
  DecideIntakeOptions,
  IntakeDecision,
  OverrideSkillInput,
  RejectSkillInput,
  SkillVerdict,
} from './decisions.ts';
// Skill registry (M3-05, ADR-024; DW-012/DW-013/DW-022/DW-023): promotion
// after approval, pinned storage, re-verification before sync/activation,
// per-task activation, revocation, rollback, unverified agent paths.
export {
  SkillRegistry,
  markSkillPathVerified,
  pinnedSkillPath,
  promoteSkill,
  revokeSkill,
  rollbackSkill,
  skillPathsFor,
  syncSkill,
  verifySkill,
} from './registry.ts';
export type {
  ActivateInput,
  ActivatedSkill,
  ActivationResult,
  AgentSkillPath,
  MarkSkillPathVerifiedInput,
  PromoteSkillInput,
  RefusedSkill,
  RevokeSkillInput,
  RollbackSkillInput,
  SkillPathPlatform,
  VerifySkillInput,
  VerifySkillResult,
} from './registry.ts';
