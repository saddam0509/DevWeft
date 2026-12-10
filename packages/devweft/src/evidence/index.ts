// Evidence port (DW-017, DW-022, DW-023, DW-024; ADR-017, ADR-026, ADR-033):
// content-hash artefacts linked to task and attempt, tamper verification,
// passed/failed/unsupported check results, redacted text. Other modules
// import only this file. Node built-ins only; no network calls.
export { createEvidenceStore, EvidenceError } from './evidence.ts';
export type {
  CheckResult,
  CheckResultInput,
  CheckStatus,
  EvidenceKind,
  EvidenceStore,
  EvidenceStoreOptions,
  RecordEvidenceInput,
  RecordedEvidence,
  VerifyMissing,
  VerifyOk,
  VerifyResult,
  VerifyTampered,
} from './evidence.ts';
