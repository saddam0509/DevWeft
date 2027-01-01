// Store port (ADR-017): durable orchestration state over node:sqlite —
// WAL single writer, forward-only migrations, the designed tables,
// append-only events, fenced leases and checkpoints. Reviews, the persisted
// attempt counter, expired-lease reads and hashed UI sessions (M1-04b)
// complete the port the controller/api consume. Other modules import only
// this file. Node built-ins only; no network calls. The task state machine
// (M1-06), HTTP/SSE (M1-07) and restart reconciliation (M1-12) consume this
// port; they are not implemented here.
import { openStore as openStoreImpl } from './store.ts';
import type { Store as StoreImpl } from './store.ts';

export { LATEST_SCHEMA_VERSION, MIGRATIONS } from './store.ts';
export type { IdeationSessionRow, CreateIdeationSessionInput, IdeationMessageRow } from './store.ts';
export type { AgentSessionRow, AgentSessionStatus, InsertAgentSessionInput } from './store.ts';
export type { RouterSourceRow, RouterSourcePatch, RouterUsageRow } from './store.ts';
export { DEFAULT_LEADERSHIP_MIN_HOLD_MS, DEFAULT_LEADERSHIP_TTL_MS } from './store.ts';
export { MigrationError, StaleTokenError, StoreError, REMOTE_SCOPES, KNOWLEDGE_ENTRY_KIND_SET, KNOWLEDGE_ENTRY_ORIGIN_SET } from './types.ts';
export {
  checksumFile,
  createBackup,
  defaultBackupFile,
  inspectStoreFile,
  preMigrationSnapshotPath,
  restoreBackup,
  sidecarPath,
  snapshotBeforeMigration,
  verifyBackup,
  verifyStoreFile,
} from './backup.ts';
export type { BackupCounts, BackupResult } from './backup.ts';
export {
  checkStore,
  compactStore,
  listPreMigrationSnapshots,
  prunePreMigrationSnapshots,
  openStoreWithRecovery,
  rehearsalPath,
  recoverStoreFromSnapshot,
  rehearseMigration,
} from './recovery.ts';
export type {
  EvidenceHealth,
  MigrationRehearsal,
  OpenWithRecoveryResult,
  SnapshotEntry,
  StoreHealthReport,
  StoreRecoveryResult,
} from './recovery.ts';
export {
  EXPORT_FORMAT,
  EXPORT_FORMAT_VERSION,
  exportSchemaTarget,
  exportStore,
  ImportConflictError,
  importStore,
  readExportManifest,
} from './portable.ts';
export type { ExportResult, ImportConflict, ImportConflictMode, ImportResult } from './portable.ts';
export {
  acquireControllerLock,
  controllerLockPath,
  ControllerLockError,
  readControllerLock,
} from './controller-lock.ts';
export type { ControllerLock, ControllerLockInfo } from './controller-lock.ts';
export type {
  // --- M8-04 project registry (migration 13) ---
  AddProjectInput,
  StoredProject,
  ProjectChecksInput,
  ProjectChecksState,
  // --- M9-02 key vault metadata (migration 14) ---
  InsertVaultKeyInput,
  StoredVaultKey,
  UpdateVaultKeyInput,
  // --- R-U02b provider/agent registry (migration 18; v17 is R-U03b's) ---
  AgentRecordKind,
  AgentRecordUpdate,
  InsertAgentInput,
  InsertProviderInput,
  ProviderRecordKind,
  ProviderRecordUpdate,
  ProviderReferenceCounts,
  RegistryEnabledFilter,
  StoredAgentRecord,
  StoredCustomModel,
  StoredProviderRecord,
  // --- M7-03 remote access (migration 11) ---
  AddRemoteSessionInput,
  StoredPairingCode,
  StoredRemoteSession,
  AcquireLeadershipInput,
  AcquireLeaseInput,
  AppendEventInput,
  CatalogueSnapshotInput,
  CatalogueSnapshotRow,
  ExpiredLeasesFilter,
  InsertEvidenceInput,
  InsertReviewInput,
  InsertSkillIntakeInput,
  InterruptAttemptInput,
  LeadershipConfig,
  LeadershipLease,
  Lease,
  ListEventsInput,
  Migration,
  OpenStoreOptions,
  OverlayRow,
  OverlayRowInput,
  RecordAttemptInput,
  // --- R-P04b free-resource catalogue (migration 20) ---
  ResourceRecordUpdate,
  StoredResourceRecord,
  // --- learning-paths mission progress (migration 21) ---
  InsertMissionEnrolmentInput,
  MissionChapterState,
  StoredMissionChapter,
  StoredMissionEnrolment,
  // --- R-Q04c learning primitives: instances/attempts/hint events (migration 22) ---
  InsertLearningInstanceInput,
  LearningAssistanceMode,
  LearningInstanceState,
  LearningScaleMode,
  RecordLearningAttemptInput,
  RecordLearningHintEventInput,
  StoredLearningAttempt,
  StoredLearningHintEvent,
  StoredLearningInstance,
  StoredLearningInstancePrimitive,
  StoredLearningPrimitiveEvidence,
  UpsertLearningPrimitiveEvidenceInput,
  // --- R-Q10a learning assessment records (migration 23) ---
  InsertLearningAssessmentInput,
  LearningRubricLevel,
  StoredLearningAssessment,
  // --- R-Q08c1 learner-owned knowledge entries (migration 24) ---
  InsertKnowledgeEntryInput,
  KnowledgeEntryKind,
  KnowledgeEntryOrigin,
  KnowledgeEntryRevisionPatch,
  StoredKnowledgeEntry,
  StoredKnowledgeEntryRevision,
  StoredKnowledgeIndexRow,
  RecordSkillApprovalInput,
  RecordSkillScanRunInput,
  SaveCheckpointInput,
  SetLeadershipConfigInput,
  SetLimitPauseInput,
  SkillFindingInput,
  SkillFindingSeverity,
  StoredAccount,
  StoredAttempt,
  StoredCheckpoint,
  StoredEvent,
  StoredEvidence,
  StoredLimitPause,
  StoredRemote,
  StoredReview,
  StoredSkillApproval,
  StoredSkillFinding,
  StoredSkillIntake,
  StoredSkillScanRun,
  // --- R-Q02 pack storage lifecycle (migration 26) ---
  InsertPackInstallationInput,
  InsertPackOperationInput,
  InsertPackReferenceInput,
  PackLifecycleState,
  PackReferenceFilter,
  PackTrustTier,
  InstallProfileRecord,
  UpsertInstallProfileInput,
  ProfileStateRecord,
  StoredLearningPathGoal,
  RecordPackGrantInput,
  RecordPackQuarantineInput,
  StoredPackGrant,
  StoredPackInstallation,
  StoredPackOperation,
  StoredPackQuarantine,
  StoredPackReference,
  // --- M3-05 skill registry (migration 10) ---
  SetSkillAgentPathInput,
  SkillRegistryStatus,
  StoredSkillAgentPath,
  StoredSkillRegistryEntry,
  UpsertSkillRegistryEntryInput,
  TaskFieldUpdate,
  TaskRow,
  TaskRunRow,
  TaskRunReview,
  InsertTaskRunInput,
  TransferLeadershipInput,
  UpdateSkillInspectionInput,
  UpsertAccountInput,
  UpsertRemoteInput,
} from './types.ts';

/** The durable store port (ADR-017). */
export type Store = StoreImpl;

/** Open (creating if needed) the store at `path`; see `OpenStoreOptions`. */
export function openStore(path: string, options?: import('./types.ts').OpenStoreOptions): Store {
  return openStoreImpl(path, options);
}


