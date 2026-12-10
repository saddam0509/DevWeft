// Skill intake port (ADR-024, ADR-017, ADR-022): quarantine landing and the
// read-only built-in inspector. External scanners behind the `SkillScannerPort`
// (sealed execution, incomplete-scan rule, risk classification, approval and
// per-digest override policy) are M3-04 — types only here. Other modules import
// only this file. Node built-ins only; no network calls.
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
