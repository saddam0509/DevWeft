// Durable store over node:sqlite (ADR-017): WAL single writer, forward-only
// migrations, fenced leases and append-only events. Node built-ins only; no
// network calls. The task state machine (M1-06), HTTP/SSE (M1-07) and restart
// reconciliation (M1-12) build on this port; they are not implemented here.
import { DatabaseSync } from 'node:sqlite';
import type { SQLInputValue } from 'node:sqlite';
import { chmodSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { dirname, isAbsolute } from 'node:path';
import {
  MigrationError,
  StaleTokenError,
  StoreError,
} from './types.ts';
import { preMigrationSnapshotPath, snapshotBeforeMigration } from './backup.ts';
import type {
  AcquireLeadershipInput,
  AcquireLeaseInput,
  AppendEventInput,
  CatalogueSnapshotInput,
  CatalogueSnapshotRow,
  ExpiredLeasesFilter,
  InsertEvidenceInput,
  InsertReviewInput,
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
  SaveCheckpointInput,
  SetLeadershipConfigInput,
  SetLimitPauseInput,
  StoredAccount,
  StoredAttempt,
  StoredCheckpoint,
  StoredEvent,
  StoredEvidence,
  StoredLimitPause,
  StoredReview,
  TaskFieldUpdate,
  TaskRow,
  InsertSkillIntakeInput,
  RecordSkillApprovalInput,
  RecordSkillScanRunInput,
  SkillFindingInput,
  StoredSkillApproval,
  StoredSkillFinding,
  StoredSkillIntake,
  StoredSkillScanRun,
  UpdateSkillInspectionInput,
  TransferLeadershipInput,
  UpsertAccountInput,
  StoredRemote,
  UpsertRemoteInput,
  // --- M3-05 skill registry (migration 10) ---
  SetSkillAgentPathInput,
  SkillRegistryStatus,
  StoredSkillAgentPath,
  StoredSkillRegistryEntry,
  UpsertSkillRegistryEntryInput,
  // --- M7-03 remote access (migration 11) ---
  AddRemoteSessionInput,
  StoredPairingCode,
  StoredRemoteSession,
  // --- M8-04 project registry (migration 13) ---
  AddProjectInput,
  StoredProject,
  ProjectCheck,
  ProjectChecksState,
  ProjectChecksInput,
  // --- M9-02 key vault metadata (migration 14) ---
  InsertVaultKeyInput,
  StoredVaultKey,
  UpdateVaultKeyInput,
  // --- R-Q02 pack storage lifecycle (migration 26) ---
  InsertPackInstallationInput,
  InsertPackOperationInput,
  InsertPackReferenceInput,
  PackLifecycleState,
  PackReferenceFilter,
  StoredPackInstallation,
  StoredPackOperation,
  StoredPackReference,
  StoredPackQuarantine,
  StoredPackGrant,
  PackTrustTier,
  InstallProfileRecord,
  UpsertInstallProfileInput,
  ProfileStateRecord,
  StoredLearningPathGoal,
  RecordPackGrantInput,
  RecordPackQuarantineInput,
  // --- R-U02b provider/agent registry (migration 18) ---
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
  StoredLearningAssessment,
  // --- R-Q08c1 learner-owned knowledge entries (migration 24) ---
  InsertKnowledgeEntryInput,
  KnowledgeEntryRevisionPatch,
  StoredKnowledgeEntry,
  StoredKnowledgeEntryRevision,
  StoredKnowledgeIndexRow,
  // --- task_runs durable rows (migration 37) ---
  InsertTaskRunInput,
  TaskRunRow,
  ModelReportRow,
  TaskRunReview,
  TaskRunCheck,
} from './types.ts';
import { REMOTE_SCOPES } from './types.ts';

/** Schema version 1: every designed table (archived task-lifecycle design, ADR-017). */
const MIGRATION_1_SQL = `
CREATE TABLE tasks (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  title TEXT,
  objective TEXT,
  source_requirement TEXT,
  scope_in TEXT,
  scope_out TEXT,
  acceptance_criteria TEXT,
  expected_tests TEXT,
  dependencies_json TEXT,
  selected_skills_json TEXT,
  status TEXT NOT NULL,
  branch TEXT,
  base_ref TEXT,
  cost_ceiling_json TEXT,
  attempt INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
) STRICT;
CREATE TABLE task_deps (
  project_id TEXT NOT NULL,
  task_id TEXT NOT NULL REFERENCES tasks(id),
  depends_on_task_id TEXT NOT NULL REFERENCES tasks(id),
  PRIMARY KEY (task_id, depends_on_task_id)
) STRICT;
CREATE TABLE leases (
  id INTEGER PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES tasks(id),
  project_id TEXT NOT NULL,
  owner TEXT NOT NULL,
  token INTEGER NOT NULL,
  expiry INTEGER NOT NULL,
  acquired_at INTEGER NOT NULL,
  renewed_at INTEGER NOT NULL,
  UNIQUE (task_id, token)
) STRICT;
CREATE TABLE checkpoints (
  id INTEGER PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES tasks(id),
  project_id TEXT NOT NULL,
  attempt INTEGER NOT NULL,
  state_json TEXT NOT NULL,
  progress TEXT,
  evidence_ref TEXT,
  created_at INTEGER NOT NULL
) STRICT;
CREATE TABLE reviews (
  id INTEGER PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES tasks(id),
  project_id TEXT NOT NULL,
  reviewer TEXT,
  verdict TEXT,
  notes TEXT,
  created_at INTEGER NOT NULL
) STRICT;
CREATE TABLE integrations (
  id INTEGER PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES tasks(id),
  project_id TEXT NOT NULL,
  branch TEXT,
  merged_at INTEGER,
  approved_by TEXT
) STRICT;
CREATE TABLE events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id TEXT,
  task_id TEXT,
  kind TEXT NOT NULL,
  actor TEXT NOT NULL,
  payload_json TEXT,
  created_at INTEGER NOT NULL
) STRICT;
`;

/** Schema version 2 (M1-04b): hashed UI sessions live in the durable store (ADR-018). */
const MIGRATION_2_SQL = `
CREATE TABLE ui_sessions (
  id_hash TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL
) STRICT;
`;

/**
 * Schema version 3 (M1-12): durable per-attempt process identity. A numeric
 * PID alone proves nothing after a restart, so each attempt records pid +
 * process start time (clock ticks since boot) + boot id; reconciliation
 * requires all three to match before calling a worker live/gone. Legacy
 * leases have no attempt row and stay ambiguous.
 */
const MIGRATION_3_SQL = `
CREATE TABLE attempts (
  id INTEGER PRIMARY KEY,
  task_id TEXT NOT NULL REFERENCES tasks(id),
  project_id TEXT NOT NULL,
  owner TEXT NOT NULL,
  token INTEGER NOT NULL,
  attempt INTEGER NOT NULL,
  pid INTEGER,
  start_ticks INTEGER,
  boot_id TEXT,
  recorded_at INTEGER NOT NULL,
  UNIQUE (task_id, token)
) STRICT;
`;

/**
 * Schema version 4 (M2-01, ADR-021): provider catalogue persistence.
 * `catalogue_snapshot` holds the models.dev-shaped snapshot (entry JSON);
 * `overlay` holds per-provider/model access + training metadata populated only
 * from the reviewed overlay loader; `catalogue_meta` persists the last refresh
 * outcome so a `refresh_failure` survives restart. Booleans are 0/1/NULL,
 * dates ISO text (STRICT tables have no boolean/date types).
 */
const MIGRATION_4_SQL = `
CREATE TABLE catalogue_snapshot (
  provider TEXT NOT NULL,
  model TEXT NOT NULL,
  entry_json TEXT NOT NULL,
  snapshot_at INTEGER NOT NULL,
  PRIMARY KEY (provider, model)
) STRICT;
CREATE INDEX catalogue_snapshot_at_idx ON catalogue_snapshot(snapshot_at);
CREATE TABLE overlay (
  provider TEXT NOT NULL,
  -- '' marks a provider-wide row (model NULL in the port shape): a STRICT
  -- table's PK column cannot be NULL, so the sentinel is translated at the port.
  model TEXT NOT NULL DEFAULT '',
  access TEXT NOT NULL,
  trains_on_prompts INTEGER,
  tos_summary TEXT,
  tos_source TEXT,
  last_verified TEXT,
  source TEXT NOT NULL,
  verified_by TEXT,
  PRIMARY KEY (provider, model)
) STRICT;
CREATE UNIQUE INDEX overlay_provider_unique ON overlay(provider) WHERE model = '';
CREATE TABLE catalogue_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
) STRICT;
`;

/**
 * Schema version 5 (M2-03, ADR-021): provider account identity references
 * and sign-in state, plus the single store of limit pauses. No credential
 * columns anywhere; `paused_until` lives only in `limit_pauses`.
 */
const MIGRATION_5_SQL = `
CREATE TABLE accounts (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  signed_in INTEGER NOT NULL DEFAULT 0 CHECK (signed_in IN (0, 1)),
  signed_in_at INTEGER
) STRICT;
CREATE INDEX accounts_provider_idx ON accounts(provider);
CREATE TABLE limit_pauses (
  account_id TEXT PRIMARY KEY REFERENCES accounts(id),
  paused_until INTEGER NOT NULL,
  reset_source TEXT NOT NULL
) STRICT;
`;

/**
 * Schema version 6 (M2-06): per-project architect leadership. One lease row
 * and one config row per project (`project_id` is the primary key), so exactly
 * one fenced leader per project is a schema fact. The lease `token` is
 * monotonic per project and never reused, even after release or vacancy
 * (`holder` NULL with the token retained marks a vacancy).
 */
const MIGRATION_6_SQL = `
CREATE TABLE leadership_leases (
  project_id TEXT PRIMARY KEY,
  holder TEXT,
  token INTEGER NOT NULL,
  expiry INTEGER NOT NULL,
  acquired_at INTEGER NOT NULL,
  renewed_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
) STRICT;
CREATE TABLE leadership_configs (
  project_id TEXT PRIMARY KEY,
  candidate_ids_json TEXT,
  min_hold_ms INTEGER NOT NULL,
  lease_ttl_ms INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
) STRICT;
`;

/**
 * Schema version 7 (M3-03, ADR-024): skill intake persistence. `skill_intakes`
 * anchors one quarantined skill (licence NULL = unknown, digest/risk NULL
 * until inspected); `skill_findings` is the single findings table shared by
 * the built-in inspector and normalised external scanners; `skill_scan_runs`
 * and `skill_approvals` are recorded by M3-04 policy (types and tables only
 * in M3-03).
 */
const MIGRATION_7_SQL = `
CREATE TABLE skill_intakes (
  id TEXT PRIMARY KEY,
  quarantine_path TEXT NOT NULL,
  source_name TEXT NOT NULL,
  origin TEXT,
  licence TEXT,
  tree_digest TEXT,
  provisional_risk TEXT CHECK (provisional_risk IS NULL OR provisional_risk IN ('high', 'medium', 'low')),
  status TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
) STRICT;
CREATE INDEX skill_intakes_status_idx ON skill_intakes(status);
CREATE TABLE skill_findings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  intake_id TEXT NOT NULL REFERENCES skill_intakes(id),
  scanner TEXT NOT NULL,
  scanner_version TEXT,
  severity TEXT NOT NULL CHECK (severity IN ('high', 'medium', 'low')),
  code TEXT NOT NULL,
  file_path TEXT,
  line INTEGER,
  message TEXT NOT NULL
) STRICT;
CREATE INDEX skill_findings_intake_idx ON skill_findings(intake_id, severity);
CREATE TABLE skill_scan_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  intake_id TEXT NOT NULL REFERENCES skill_intakes(id),
  scanner TEXT NOT NULL,
  scanner_version TEXT,
  completed INTEGER NOT NULL CHECK (completed IN (0, 1)),
  finding_count INTEGER NOT NULL,
  created_at INTEGER NOT NULL
) STRICT;
CREATE INDEX skill_scan_runs_intake_idx ON skill_scan_runs(intake_id, id);
CREATE TABLE skill_approvals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  intake_id TEXT NOT NULL REFERENCES skill_intakes(id),
  tree_digest TEXT NOT NULL,
  approver TEXT NOT NULL,
  kind TEXT NOT NULL,
  reason TEXT,
  created_at INTEGER NOT NULL
) STRICT;
CREATE INDEX skill_approvals_intake_idx ON skill_approvals(intake_id, id);
`;

/**
 * Schema version 8 (M3-06, ADR-026): test-evidence registry. One row per
 * recorded artefact: task + attempt linkage, kind, SHA-256 of the stored
 * bytes (changed by redaction for textual kinds — the hash always names the
 * stored file), byte size, optional engine, recording time. Files live
 * content-addressed under <data>/evidence/<sha256>. The matching
 * `evidence-recorded` event is appended in the same transaction by the
 * `evidence` module (capability `task-lifecycle`).
 */
const MIGRATION_8_SQL = `
CREATE TABLE evidence (
  id INTEGER PRIMARY KEY,
  project_id TEXT NOT NULL,
  task_id TEXT NOT NULL REFERENCES tasks(id),
  attempt INTEGER NOT NULL,
  kind TEXT NOT NULL,
  sha256 TEXT NOT NULL,
  size INTEGER NOT NULL,
  engine TEXT,
  recorded_at INTEGER NOT NULL
) STRICT;
CREATE INDEX evidence_task_attempt_idx ON evidence(task_id, attempt);
CREATE INDEX evidence_sha256_idx ON evidence(sha256);
`;

/**
 * Schema version 9 (M4-01, ADR-028): one optional Git remote per project —
 * project id, remote URL, the exact user-approved scopes, the auth *method
 * name* and the keychain *reference* for `keychain-token`. There is
 * deliberately no credential column of any kind (ADR-021): credentials are
 * held by git's own credential helper, the SSH agent, or the OS keychain.
 */
const MIGRATION_9_SQL = `
CREATE TABLE remotes (
  project_id TEXT PRIMARY KEY,
  url TEXT NOT NULL,
  scopes_json TEXT NOT NULL,
  auth TEXT NOT NULL,
  keychain_ref TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
) STRICT;
`;

// ---------------------------------------------------------------------------
// M3-05 skill registry (migration 10, ADR-024; DW-012/DW-022/DW-023)
// ---------------------------------------------------------------------------

/**
 * Schema version 10 (M3-05, ADR-024): the approved-skill registry.
 * `skill_registry` holds one row per approved skill version (name + digest):
 * origin, licence, digest, scanner names/versions and findings snapshot,
 * approver, approval time, pinned path, active/revoked status. Files live
 * pinned under `<data>/skills/<name>@<digest>/`. `skill_revoked_digests`
 * remembers revocations forever so a revoked digest can never be
 * re-promoted. `skill_agent_paths` records which agent skill paths have
 * passed their platform test (unverified until tested, DW-013).
 */
const MIGRATION_10_SQL = `
CREATE TABLE skill_registry (
  name TEXT NOT NULL,
  digest TEXT NOT NULL,
  origin TEXT,
  licence TEXT,
  scanner_versions_json TEXT NOT NULL,
  findings_json TEXT NOT NULL,
  approver TEXT NOT NULL,
  approved_at INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active', 'revoked')),
  is_active INTEGER NOT NULL CHECK (is_active IN (0, 1)),
  pinned_path TEXT NOT NULL,
  intake_id TEXT NOT NULL REFERENCES skill_intakes(id),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (name, digest)
) STRICT;
CREATE INDEX skill_registry_name_idx ON skill_registry(name, is_active);
CREATE TABLE skill_revoked_digests (
  name TEXT NOT NULL,
  digest TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (name, digest)
) STRICT;
CREATE TABLE skill_agent_paths (
  agent_id TEXT NOT NULL,
  platform TEXT NOT NULL,
  path TEXT NOT NULL,
  verified INTEGER NOT NULL CHECK (verified IN (0, 1)),
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (agent_id, platform)
) STRICT;
`;

/**
 * Schema version 11 (M7-03, ADR-027): remote access pairing and sessions.
 * `pairing_codes` holds SHA-256 hashes of single-use, locally issued pairing
 * codes (5-minute validity); `remote_sessions` holds SHA-256 hashes of
 * remote session ids with their (read/approve) scopes and 12 h expiry.
 * Plaintext codes and session ids are never stored (ADR-018).
 */
const MIGRATION_11_SQL = `
CREATE TABLE pairing_codes (
  code_hash TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
) STRICT;
CREATE TABLE remote_sessions (
  id_hash TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  scopes_json TEXT NOT NULL
) STRICT;
`;

/**
 * Schema version 12 (M7-02, ADR-024/ADR-034): plugin intake records reuse the
 * skill intake tables. `skill_intakes.kind` distinguishes them (`'skill'`
 * for every legacy row, `'plugin'` for M7-02 plugin intakes); findings,
 * approvals and scan runs are shared unchanged.
 */
const MIGRATION_12_SQL = `
ALTER TABLE skill_intakes ADD COLUMN kind TEXT NOT NULL DEFAULT 'skill';
`;

/**
 * Schema version 13 (M8-04, ADR-017): the durable project registry.
 * One row per registered project: id, absolute canonical repository path,
 * the target branch work must never land on directly, and creation time.
 * The serve dispatcher seeds its repository map from this table.
 */
const MIGRATION_13_SQL = `
CREATE TABLE projects (
  id TEXT PRIMARY KEY,
  repository_path TEXT NOT NULL,
  target_branch TEXT NOT NULL,
  created_at INTEGER NOT NULL
) STRICT;
`;

/**
 * Schema version 14 (M9-02, ADR-041 decision 2): key-vault metadata.
 * One row per stored key: identity, fingerprint (last 4 characters of the
 * secret only) and lifecycle times. The secret value itself is never in
 * this database — it lives only in the OS keychain tool (or the warned
 * encrypted-file fallback). Times are epoch-ms; booleans 0/1/NULL.
 */
const MIGRATION_14_SQL = `
CREATE TABLE vault_keys (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  label TEXT NOT NULL,
  account TEXT,
  fingerprint TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  last_used_at INTEGER,
  last_verified_at INTEGER,
  last_verified_ok INTEGER,
  expires_at INTEGER,
  remind_at INTEGER,
  used_by_json TEXT NOT NULL DEFAULT '[]'
) STRICT;
CREATE INDEX vault_keys_provider_idx ON vault_keys(provider);
`;

/**
 * Schema version 15 (ops-continuous-scheduler-reliability, ADR-017/021):
 * durable per-task eligibility context. The controller used to hold
 * role/minContext/requireReasoning in memory only, so a restart silently
 * reverted a non-default context to `worker`/unset. `role` backfills to
 * today's in-memory default (`worker`); `min_context`/`require_reasoning`
 * stay NULL when unset, preserving the "fall back to project settings"
 * behaviour exactly. Booleans are 0/1/NULL (STRICT tables).
 */
const MIGRATION_15_SQL = `
ALTER TABLE tasks ADD COLUMN role TEXT NOT NULL DEFAULT 'worker';
ALTER TABLE tasks ADD COLUMN min_context INTEGER;
ALTER TABLE tasks ADD COLUMN require_reasoning INTEGER;
`;

/**
 * Schema version 16 (R-N01 task-lifecycle-controls, ADR-017): durable
 * `retry_of` link from a follow-up task to the original it retries or
 * requests changes from. One justified column: the link must survive a
 * restart (audit) and be readable by the UI task list; an event-only
 * link would be invisible there.
 */
const MIGRATION_16_SQL = `
ALTER TABLE tasks ADD COLUMN retry_of TEXT;
`;

/**
 * Schema version 17 (R-U03b task-openspec-sync, ADR-046): durable
 * OpenSpec change link from a task to the change it implements.
 */
const MIGRATION_17_SQL = `
ALTER TABLE tasks ADD COLUMN change_name TEXT;
ALTER TABLE tasks ADD COLUMN spec_item_id TEXT;
`;

/**
 * Schema version 18 (R-U02b provider-and-agent-management, ADR-017/021/041):
 * append-only provider/agent registry. Metadata only by construction — no
 * column can hold a credential; a provider references a vault key by id plus
 * the origin that key was entered for (`key_origin`), so a `baseUrl` change
 * unbinds it. Agent `command_json` is an argv array (strings only), never a
 * shell string. `attested_origin` (review item 1) records the origin a
 * human attestation was made against, independently of key binding: an
 * attestation joins only when the provider's CURRENT origin equals it, and
 * a NULL never matches (no key, or right after a baseUrl change, is not
 * attested). Renumbered from 17 → 18 in review (R-U03b owns v17).
 */
const MIGRATION_18_SQL = `
CREATE TABLE providers (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  display_name TEXT,
  base_url TEXT,
  key_id TEXT,
  key_origin TEXT,
  attested_origin TEXT,
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
) STRICT;
CREATE TABLE agents (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  display_name TEXT,
  command_json TEXT,
  sandbox_level TEXT,
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
) STRICT;
CREATE TABLE provider_custom_models (
  provider_id TEXT NOT NULL REFERENCES providers(id),
  model TEXT NOT NULL,
  PRIMARY KEY (provider_id, model)
) STRICT;
`;

/**
 * Schema version 19 (R-U02b provider-and-agent-management, ADR-017/021/041):
 * `attempts.agent_id` — the agent definition that launched the attempt.
 * Legacy rows keep NULL (unknown; never guessed). This is the durable
 * surface for the agent DELETE "refused while leased" gate: a live lease
 * whose current attempt names the agent counts as leased to it.
 * Renumbered from 18 → 19 in review (R-U03b owns v17).
 */
const MIGRATION_19_SQL = `
ALTER TABLE attempts ADD COLUMN agent_id TEXT;
`;

/**
 * Schema version 20 (R-P04b free-resource-catalogue, ADR-017/021/031/035):
 * non-secret project-resource evidence (brief §7 field list). Array fields
 * are JSON text columns; booleans are 0/1/NULL. No credential column exists:
 * secrets are refused at the port (resources validation) before insert.
 */
const MIGRATION_20_SQL = `
CREATE TABLE resource_records (
  resource_id TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  provider TEXT NOT NULL,
  plan TEXT NOT NULL,
  license_or_terms TEXT NOT NULL,
  cost_class TEXT NOT NULL,
  currency TEXT,
  known_limits TEXT,
  usage_status TEXT,
  requires_card INTEGER CHECK (requires_card IN (0, 1)),
  regions_json TEXT,
  commercial_use INTEGER CHECK (commercial_use IN (0, 1)),
  data_policy TEXT,
  expires_at INTEGER,
  last_verified_at INTEGER NOT NULL,
  source_urls_json TEXT NOT NULL,
  trust_state TEXT NOT NULL,
  alternatives_json TEXT,
  approval_scope TEXT
) STRICT;
`;

/**
 * Schema version 21 (learning-paths 1.3, DW-026; ADR-017): durable mission
 * progress. One enrolment row per (project, mission) pins the pack version
 * and holds learner decisions; one chapter row per pack chapter (in pack
 * order) holds the D2 state, the evidence refs recorded at verification and
 * the latest failure/revision detail. Progress is learner data only: it
 * grants nothing, runs nothing and never touches project files, so reset is
 * a plain delete of these two tables' rows.
 */
const MIGRATION_21_SQL = `
CREATE TABLE mission_enrolments (
  project_id TEXT NOT NULL,
  mission_id TEXT NOT NULL,
  mission_version TEXT NOT NULL,
  completion_path TEXT NOT NULL DEFAULT 'local',
  decisions_json TEXT NOT NULL DEFAULT '{}',
  enrolled_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (project_id, mission_id)
) STRICT;
CREATE TABLE mission_chapters (
  project_id TEXT NOT NULL,
  mission_id TEXT NOT NULL,
  chapter_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  state TEXT NOT NULL DEFAULT 'not-started',
  evidence_json TEXT NOT NULL DEFAULT '[]',
  detail TEXT,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (project_id, mission_id, chapter_id),
  FOREIGN KEY (project_id, mission_id) REFERENCES mission_enrolments(project_id, mission_id)
) STRICT;
CREATE INDEX mission_chapters_enrolment_idx ON mission_chapters(project_id, mission_id, position);
`;

/**
 * Schema version 22 (R-Q04c learning-primitives-and-progress task 2.3,
 * DW-026; ADR-017, design D3/D4): learner-owned learning instance state.
 * `learning_instances` pins pack/version/digest/lock/locale/goals/assistance/
 * project/branch/rubric/checkpoint; `learning_instance_primitives` is the
 * pinned required/c checkpoint primitive list in pack order;
 * `learning_primitive_evidence` holds per-primitive verification (the only
 * input progress may derive from — attempts and hint events never advance
 * it, ECO-05); `learning_attempts` and `learning_hint_events` are the
 * recorded history. All rows are learner data only: they live in the Store,
 * never inside removable pack directories, and grant nothing.
 */
const MIGRATION_22_SQL = `
CREATE TABLE learning_instances (
  instance_id TEXT PRIMARY KEY,
  pack_id TEXT NOT NULL,
  pack_version TEXT NOT NULL,
  pack_digest TEXT NOT NULL,
  lock_ref TEXT NOT NULL,
  locale TEXT NOT NULL,
  goals_json TEXT NOT NULL DEFAULT '[]',
  assistance_mode TEXT NOT NULL,
  project_ref TEXT NOT NULL,
  branch_ref TEXT,
  rubric_version TEXT NOT NULL,
  recovery_checkpoint_json TEXT NOT NULL DEFAULT '{}',
  lifecycle_overlay TEXT,
  closed_complete INTEGER NOT NULL DEFAULT 0 CHECK (closed_complete IN (0, 1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
) STRICT;
CREATE TABLE learning_instance_primitives (
  instance_id TEXT NOT NULL REFERENCES learning_instances(instance_id),
  primitive_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  position INTEGER NOT NULL,
  is_checkpoint INTEGER NOT NULL DEFAULT 0 CHECK (is_checkpoint IN (0, 1)),
  is_required INTEGER NOT NULL DEFAULT 1 CHECK (is_required IN (0, 1)),
  PRIMARY KEY (instance_id, primitive_id)
) STRICT;
CREATE INDEX learning_instance_primitives_order_idx ON learning_instance_primitives(instance_id, position);
CREATE TABLE learning_primitive_evidence (
  instance_id TEXT NOT NULL REFERENCES learning_instances(instance_id),
  primitive_id TEXT NOT NULL,
  verified INTEGER NOT NULL DEFAULT 0 CHECK (verified IN (0, 1)),
  awaiting_evidence INTEGER NOT NULL DEFAULT 0 CHECK (awaiting_evidence IN (0, 1)),
  evidence_json TEXT NOT NULL DEFAULT '[]',
  detail TEXT,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (instance_id, primitive_id)
) STRICT;
CREATE TABLE learning_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  instance_id TEXT NOT NULL REFERENCES learning_instances(instance_id),
  primitive_id TEXT NOT NULL,
  assistance_mode TEXT NOT NULL,
  outcome TEXT NOT NULL,
  evidence_json TEXT NOT NULL DEFAULT '[]',
  detail TEXT,
  created_at INTEGER NOT NULL
) STRICT;
CREATE INDEX learning_attempts_instance_idx ON learning_attempts(instance_id, id);
CREATE TABLE learning_hint_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  instance_id TEXT NOT NULL REFERENCES learning_instances(instance_id),
  primitive_id TEXT NOT NULL,
  hint_level TEXT NOT NULL,
  kind TEXT NOT NULL,
  created_at INTEGER NOT NULL
) STRICT;
CREATE INDEX learning_hint_events_instance_idx ON learning_hint_events(instance_id, id);
`;

/**
 * Schema version 23 (R-Q10a learning-assessment-portfolio task 2.1, DW-022/
 * DW-026; ADR-026; design D2/D7): evidence-linked assessment records. One
 * row per assessment: competency + criterion ids, the rubric level (a
 * judgement pointer, never a numeric score), the linked evidence hashes the
 * level relies on (SHA-256, ADR-026), the explain-back record ref when any,
 * the learner-authored-change flag `independently-demonstrated` requires,
 * the product-check status it was recorded against, and the gap reason when
 * a level is capped. The cap rule itself (no explain-back caps at
 * `developing`; a failing product check caps at `not-evidenced`) is enforced
 * by the learning module's record function before this table is written —
 * the store is the durable record, never the judge. Records are learner
 * data only in the existing Store (ADR-017), never telemetry (ADR-035).
 */
const MIGRATION_23_SQL = `
CREATE TABLE learning_assessment_records (
  assessment_id TEXT PRIMARY KEY,
  competency_id TEXT NOT NULL,
  criterion_id TEXT NOT NULL,
  level TEXT NOT NULL,
  evidence_hashes_json TEXT NOT NULL DEFAULT '[]',
  explain_back_ref TEXT,
  learner_authored_change INTEGER NOT NULL DEFAULT 0 CHECK (learner_authored_change IN (0, 1)),
  product_check_status TEXT,
  gap_reason TEXT,
  created_at INTEGER NOT NULL
) STRICT;
CREATE INDEX learning_assessment_competency_idx ON learning_assessment_records(competency_id, created_at, assessment_id);
`;

/**
 * Schema version 24 (R-Q08c1 learning-retention-and-knowledge task 2.1,
 * DW-026/DW-022; EDU-18; ADR-017; design D2/D9): learner-owned knowledge
 * entries. `knowledge_entries` holds the current title/body/tags with the
 * provenance fields (origin, instance/primitive/project and evidence links,
 * assistance mode, timestamps); `knowledge_entry_revisions` holds one
 * pre-edit snapshot per edit so edits preserve history;
 * `knowledge_index_rows` is the per-project index seam task 2.2 joins
 * through the `KnowledgeIndex` port. Rows are learner data only, live in
 * the Store (never pack directories) and survive pack removal/reinstall
 * and restart (AC-13). Delete removes the entry, its revisions and its
 * index rows in one transaction; rows referenced as evidence are never
 * touched by that delete.
 */
const MIGRATION_24_SQL = `
CREATE TABLE knowledge_entries (
  entry_id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  tags_json TEXT NOT NULL DEFAULT '[]',
  project_ref TEXT NOT NULL,
  primitive_ref TEXT,
  instance_ref TEXT,
  evidence_ref TEXT,
  origin TEXT NOT NULL,
  assistance_mode TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
) STRICT;
CREATE INDEX knowledge_entries_project_idx ON knowledge_entries(project_ref, created_at, entry_id);
CREATE TABLE knowledge_entry_revisions (
  entry_id TEXT NOT NULL REFERENCES knowledge_entries(entry_id) ON DELETE CASCADE,
  revision INTEGER NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  tags_json TEXT NOT NULL DEFAULT '[]',
  created_at INTEGER NOT NULL,
  PRIMARY KEY (entry_id, revision)
) STRICT;
CREATE TABLE knowledge_index_rows (
  entry_id TEXT NOT NULL PRIMARY KEY REFERENCES knowledge_entries(entry_id) ON DELETE CASCADE,
  project_ref TEXT NOT NULL,
  kind TEXT NOT NULL,
  created_at INTEGER NOT NULL
) STRICT;
CREATE INDEX knowledge_index_rows_project_idx ON knowledge_index_rows(project_ref, entry_id);
`;

/**
 * Schema version 25 (production-pilot-readiness, F11): indexes for the event
 * history access paths — project replay, task history, project history by
 * kind/time, and retention pruning by created_at. Additive only; no data is
 * rewritten.
 */
const MIGRATION_25_SQL = `
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id TEXT,
  task_id TEXT,
  kind TEXT NOT NULL,
  actor TEXT NOT NULL,
  payload_json TEXT,
  created_at INTEGER NOT NULL
) STRICT;
CREATE INDEX events_project_id_idx ON events(project_id, id);
CREATE INDEX events_task_id_idx ON events(task_id, id);
CREATE INDEX events_project_kind_created_idx ON events(project_id, kind, created_at);
CREATE INDEX events_created_at_idx ON events(created_at);
`;

/**
 * Schema version 26 (R-Q02 pack-storage-lifecycle): pack installation rows,
 * reference rows and the operation journal. Additive only. `digest` is
 * computed by the lifecycle and recorded here, never read from pack.json.
 */
const MIGRATION_26_SQL = `
CREATE TABLE pack_installations (
  id TEXT NOT NULL,
  version TEXT NOT NULL,
  digest TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('installed', 'active', 'disabled')),
  measured_bytes INTEGER NOT NULL,
  manifest_json TEXT NOT NULL,
  tier TEXT NOT NULL DEFAULT 'local',
  source_kind TEXT,
  source_label TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (id, version, digest)
) STRICT;
CREATE TABLE pack_references (
  pack_id TEXT NOT NULL,
  pack_version TEXT NOT NULL,
  pack_digest TEXT NOT NULL,
  referrer_kind TEXT NOT NULL,
  referrer_id TEXT NOT NULL,
  pinned INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (pack_id, pack_version, pack_digest, referrer_kind, referrer_id)
) STRICT;
CREATE TABLE pack_operations (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  pack_id TEXT,
  pack_version TEXT,
  pack_digest TEXT,
  state TEXT NOT NULL,
  planned_bytes INTEGER,
  detail TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
) STRICT;
`;

/**
 * Schema version 27 (R-Q03 pack-trust-boundaries): quarantine records and
 * digest-scoped capability grants. Tier/provenance columns were added in
 * migration 26. Additive only.
 */
const MIGRATION_27_SQL = `
CREATE TABLE pack_quarantine (
  id TEXT NOT NULL,
  version TEXT NOT NULL,
  digest TEXT NOT NULL,
  reason TEXT NOT NULL,
  recorded_at INTEGER NOT NULL,
  cleared_at INTEGER,
  PRIMARY KEY (id, version, digest)
) STRICT;
CREATE TABLE pack_grants (
  id TEXT NOT NULL,
  version TEXT NOT NULL,
  digest TEXT NOT NULL,
  capability TEXT NOT NULL,
  decision TEXT NOT NULL CHECK (decision IN ('granted', 'denied')),
  decided_at INTEGER NOT NULL,
  decided_via TEXT NOT NULL,
  PRIMARY KEY (id, version, digest, capability)
) STRICT;
`;

/**
 * Schema version 28 (R-Q05 install-profiles): profile definitions and the
 * single applied-profile pointer. Seeds the five built-in profiles and the
 * default Essential pointer only when the migration runs.
 */
const MIGRATION_28_SQL = `
CREATE TABLE install_profiles (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  pack_ids TEXT NOT NULL,
  requires_learning_runtime INTEGER NOT NULL CHECK (requires_learning_runtime IN (0, 1)),
  built_in INTEGER NOT NULL CHECK (built_in IN (0, 1)),
  edited INTEGER NOT NULL CHECK (edited IN (0, 1)),
  updated_at INTEGER NOT NULL
) STRICT;
CREATE TABLE profile_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  applied_profile_id TEXT NOT NULL,
  applied_at INTEGER NOT NULL,
  baseline_label TEXT
) STRICT;
INSERT INTO install_profiles(id, name, description, pack_ids, requires_learning_runtime, built_in, edited, updated_at) VALUES
  ('essential', 'Essential', 'Core only: controller, CLI/TUI/Web UI, store, policy and pack services. No packs, models or runtime.', '[]', 0, 1, 0, 0),
  ('student', 'Student', 'Essential plus the optional learning runtime and selected starter challenge and mission packs.', '[]', 1, 1, 0, 0),
  ('professional', 'Professional', 'Essential plus selected engineering adapters; no course packs.', '[]', 0, 1, 0, 0),
  ('educator', 'Educator', 'Essential plus selected authoring, assessment and curriculum packs.', '[]', 0, 1, 0, 0),
  ('custom', 'Custom', 'An explicit per-pack selection with previewed permission, size and dependency effects.', '[]', 0, 1, 0, 0);
INSERT INTO profile_state(id, applied_profile_id, applied_at, baseline_label) VALUES (1, 'essential', 0, NULL);
`;

/**
 * Schema version 29 (learning-path-catalogue): the single learner-owned
 * learning-path goal row (the goal-only career-paths selection record).
 */
const MIGRATION_29_SQL = `
CREATE TABLE learning_path_goal (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  path_id TEXT NOT NULL,
  updated_at INTEGER NOT NULL
) STRICT;
`;

/**
 * Schema version 30 (ai-requirements-chat-and-spec-pipeline): persistent
 * multi-turn requirements chat sessions and their messages.
 */
const MIGRATION_30_SQL = `
CREATE TABLE ideation_sessions (
  id TEXT PRIMARY KEY,
  project_id TEXT,
  title TEXT NOT NULL,
  adapter TEXT NOT NULL,
  model TEXT NOT NULL,
  base_url TEXT,
  command TEXT,
  cost_class TEXT NOT NULL,
  policy TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
) STRICT;
CREATE TABLE ideation_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT NOT NULL REFERENCES ideation_sessions(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at INTEGER NOT NULL
) STRICT;
CREATE INDEX ideation_messages_session ON ideation_messages(session_id, id);
`;

/**
 * Schema version 31 (live-agent-sessions, ADR-044): a task may name its agent
 * CLI and model, and live tmux sessions are durable records.
 */
const MIGRATION_31_SQL = `
ALTER TABLE tasks ADD COLUMN agent_id TEXT;
ALTER TABLE tasks ADD COLUMN model TEXT;
CREATE TABLE agent_sessions (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  task_id TEXT,
  agent_id TEXT NOT NULL,
  model TEXT,
  name TEXT NOT NULL,
  cwd TEXT NOT NULL,
  branch TEXT,
  worktree TEXT,
  argv_json TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('running', 'waiting', 'exited', 'killed')),
  exit_code INTEGER,
  sandbox TEXT NOT NULL DEFAULT 'L0',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
) STRICT;
CREATE INDEX agent_sessions_project ON agent_sessions(project_id, created_at);
`;

// free-model-router (ADR-045): enabled NULL = the catalogue default; the key
// itself stays in the vault, only its id is linked here.
const MIGRATION_33_SQL = `
CREATE TABLE router_sources (
  id TEXT PRIMARY KEY,
  enabled INTEGER,
  priority INTEGER,
  key_id TEXT,
  account_id TEXT,
  consented_at INTEGER,
  consent_digest TEXT,
  updated_at INTEGER NOT NULL
) STRICT;
CREATE TABLE router_usage (
  source TEXT NOT NULL,
  day TEXT NOT NULL,
  requests INTEGER NOT NULL DEFAULT 0,
  tokens INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (source, day)
) STRICT;
`;

/** The shipped migrations, in version order. Forward-only: never edit a shipped migration. */
export const MIGRATIONS: readonly Migration[] = [
  { version: 1, sql: MIGRATION_1_SQL },
  { version: 2, sql: MIGRATION_2_SQL },
  { version: 3, sql: MIGRATION_3_SQL },
  { version: 4, sql: MIGRATION_4_SQL },
  { version: 5, sql: MIGRATION_5_SQL },
  { version: 6, sql: MIGRATION_6_SQL },
  { version: 7, sql: MIGRATION_7_SQL },
  { version: 8, sql: MIGRATION_8_SQL },
  { version: 9, sql: MIGRATION_9_SQL },
  // M3-05 skill registry (migration 10).
  { version: 10, sql: MIGRATION_10_SQL },
  // M7-03 remote access (migration 11).
  { version: 11, sql: MIGRATION_11_SQL },
  // M7-02 plugin intake shares the skill intake tables (migration 12).
  { version: 12, sql: MIGRATION_12_SQL },
  // M8-04 project registry (migration 13).
  { version: 13, sql: MIGRATION_13_SQL },
  // M9-02 key vault metadata (migration 14).
  { version: 14, sql: MIGRATION_14_SQL },
  // ops-continuous-scheduler: durable task eligibility context (migration 15).
  { version: 15, sql: MIGRATION_15_SQL },
  // R-N01 task-lifecycle-controls: durable retryOf link (migration 16).
  { version: 16, sql: MIGRATION_16_SQL },
  // R-U03b task-openspec-sync: OpenSpec change link columns (migration 17).
  { version: 17, sql: MIGRATION_17_SQL },
  // R-U02b provider-and-agent-management: provider/agent registry (migration 18).
  { version: 18, sql: MIGRATION_18_SQL },
  // R-U02b: attempts.agent_id (migration 19).
  { version: 19, sql: MIGRATION_19_SQL },
  // R-P04b free-resource catalogue: non-secret resource records (migration 20).
  { version: 20, sql: MIGRATION_20_SQL },
  // learning-paths 1.3: durable mission progress (migration 21).
  { version: 21, sql: MIGRATION_21_SQL },
  // R-Q04c 2.3: learning instance pins/attempts/hint events (migration 22).
  { version: 22, sql: MIGRATION_22_SQL },
  // R-Q10a 2.1: learning assessment records (migration 23).
  { version: 23, sql: MIGRATION_23_SQL },
  // R-Q08c1 2.1: learner-owned knowledge entries (migration 24).
  { version: 24, sql: MIGRATION_24_SQL },
  // production-pilot-readiness (F11): event history indexes (migration 25).
  { version: 25, sql: MIGRATION_25_SQL },
  // R-Q02 pack storage lifecycle: installations, references, operations journal (migration 26).
  { version: 26, sql: MIGRATION_26_SQL },
  // R-Q03 pack trust boundaries: quarantine and capability grants (migration 27).
  { version: 27, sql: MIGRATION_27_SQL },
  // R-Q05 install profiles: definitions and applied pointer (migration 28).
  { version: 28, sql: MIGRATION_28_SQL },
  // learning-path-catalogue: the single learner goal row (migration 29).
  { version: 29, sql: MIGRATION_29_SQL },
  // ai-requirements-chat-and-spec-pipeline: durable ideation sessions + messages (migration 30).
  { version: 30, sql: MIGRATION_30_SQL },
  // live-agent-sessions: tasks.agent_id/model + agent_sessions (migration 31).
  { version: 31, sql: MIGRATION_31_SQL },
  // default-quality-stack: per-project Ponytail level (migration 32).
  { version: 32, sql: "ALTER TABLE projects ADD COLUMN ponytail_level TEXT NOT NULL DEFAULT 'full';" },
  // free-model-router 4.1: per-source state and daily usage (migration 33, ADR-045).
  { version: 33, sql: MIGRATION_33_SQL },
  // provider-eligibility "consent asked once at project setup": per-project training consent (migration 34).
  { version: 34, sql: 'ALTER TABLE projects ADD COLUMN training_consent INTEGER NOT NULL DEFAULT 0;' },
  // ADR-046 (phone-control): a paired device's passkey and push subscription live on its session row, so revoke removes them; one VAPID key pair.
  { version: 35, sql: `ALTER TABLE remote_sessions ADD COLUMN passkey_json TEXT;
ALTER TABLE remote_sessions ADD COLUMN push_json TEXT;
CREATE TABLE web_push_keys (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  public_key TEXT NOT NULL,
  private_jwk TEXT NOT NULL
) STRICT;` },
  // project-checks: store confirmed project checks, confirm-time, timeout and AI-review (migration 36).
  { version: 36, sql: `ALTER TABLE projects ADD COLUMN checks_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE projects ADD COLUMN checks_confirmed_at INTEGER;
ALTER TABLE projects ADD COLUMN checks_timeout_ms INTEGER NOT NULL DEFAULT 600000;
ALTER TABLE projects ADD COLUMN ai_review INTEGER NOT NULL DEFAULT 0;` },
  // task-acceptance-gate: one durable run row per acceptance-seam checks run,
  // keyed by task, oldest-first reads via the (task_id, id) index (migration 37).
  { version: 37, sql: `CREATE TABLE task_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  task_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  passed INTEGER NOT NULL,
  level TEXT,
  failures INTEGER NOT NULL,
  results_json TEXT NOT NULL,
  created_at INTEGER NOT NULL
) STRICT;
CREATE INDEX task_runs_task ON task_runs(task_id, id);` },
  // task-acceptance-gate 3.1: advisory AI review attached to a passing run.
  { version: 38, sql: 'ALTER TABLE task_runs ADD COLUMN review_json TEXT;' },
  // acceptance-gate-gaps: the agent and model that ran the attempt.
  { version: 39, sql: 'ALTER TABLE task_runs ADD COLUMN agent TEXT; ALTER TABLE task_runs ADD COLUMN model TEXT;' },
  // auto-integrate: per-project opt-in.
  { version: 40, sql: 'ALTER TABLE projects ADD COLUMN auto_integrate INTEGER NOT NULL DEFAULT 0;' },
  // pinned-review-and-undo: the tested and the reviewed commit.
  { version: 41, sql: 'ALTER TABLE task_runs ADD COLUMN head_sha TEXT; CREATE TABLE review_pins(review_id INTEGER PRIMARY KEY, head_sha TEXT NOT NULL);' },
];

/** The latest schema version this code knows how to open. */
export const LATEST_SCHEMA_VERSION: number = MIGRATIONS[MIGRATIONS.length - 1]?.version ?? 0;

interface LeaseRow {
  id: number;
  task_id: string;
  project_id: string;
  owner: string;
  token: number;
  expiry: number;
  acquired_at: number;
  renewed_at: number;
}

interface TaskDbRow {
  id: string;
  project_id: string;
  title: string | null;
  objective: string | null;
  source_requirement: string | null;
  scope_in: string | null;
  scope_out: string | null;
  acceptance_criteria: string | null;
  expected_tests: string | null;
  dependencies_json: string | null;
  selected_skills_json: string | null;
  status: string;
  branch: string | null;
  base_ref: string | null;
  cost_ceiling_json: string | null;
  attempt: number;
  created_at: number;
  updated_at: number;
  /** Migration 15 eligibility context (absent on pre-migration rows read raw). */
  role?: string | null;
  min_context?: number | null;
  require_reasoning?: number | null;
  /** Migration 16 retryOf link (absent on pre-migration rows read raw). */
  retry_of?: string | null;
  /** Migration 17 OpenSpec change link (absent on pre-migration rows read raw). */
  change_name?: string | null;
  spec_item_id?: string | null;
  /** Migration 31 per-task agent choice (absent on pre-migration rows read raw). */
  agent_id?: string | null;
  model?: string | null;
}

interface CheckpointDbRow {
  id: number;
  task_id: string;
  project_id: string;
  attempt: number;
  state_json: string;
  progress: string | null;
  evidence_ref: string | null;
  created_at: number;
}

interface EventDbRow {
  id: number;
  project_id: string | null;
  task_id: string | null;
  kind: string;
  actor: string;
  payload_json: string | null;
  created_at: number;
}

interface TaskRunDbRow {
  id: number;
  task_id: string;
  project_id: string;
  passed: number;
  level: string | null;
  failures: number;
  results_json: string;
  created_at: number;
  review_json: string | null;
  agent: string | null;
  model: string | null;
  head_sha?: string | null;
}

interface ReviewDbRow {
  id: number;
  task_id: string;
  project_id: string;
  reviewer: string | null;
  verdict: string | null;
  notes: string | null;
  created_at: number;
  head_sha?: string | null;
}

interface AccountDbRow {
  id: string;
  provider: string;
  signed_in: number;
  signed_in_at: number | null;
}

interface LimitPauseDbRow {
  account_id: string;
  paused_until: number;
  reset_source: string;
}

interface ProviderDbRow {
  id: string;
  kind: string;
  display_name: string | null;
  base_url: string | null;
  key_id: string | null;
  key_origin: string | null;
  attested_origin: string | null;
  enabled: number;
  created_at: number;
  updated_at: number;
}

interface AgentDbRow {
  id: string;
  kind: string;
  display_name: string | null;
  command_json: string | null;
  sandbox_level: string | null;
  enabled: number;
  created_at: number;
  updated_at: number;
}

interface VaultKeyDbRow {
  id: string;
  provider: string;
  label: string;
  account: string | null;
  fingerprint: string;
  created_at: number;
  last_used_at: number | null;
  last_verified_at: number | null;
  last_verified_ok: number | null;
  expires_at: number | null;
  remind_at: number | null;
  used_by_json: string;
}

interface CatalogueSnapshotDbRow {
  provider: string;
  model: string;
  entry_json: string;
  snapshot_at: number;
}

interface MissionEnrolmentDbRow {
  project_id: string;
  mission_id: string;
  mission_version: string;
  completion_path: string;
  decisions_json: string;
  enrolled_at: number;
  updated_at: number;
}

interface MissionChapterDbRow {
  project_id: string;
  mission_id: string;
  chapter_id: string;
  position: number;
  state: string;
  evidence_json: string;
  detail: string | null;
  updated_at: number;
}

interface LearningInstanceDbRow {
  instance_id: string;
  pack_id: string;
  pack_version: string;
  pack_digest: string;
  lock_ref: string;
  locale: string;
  goals_json: string;
  assistance_mode: string;
  project_ref: string;
  branch_ref: string | null;
  rubric_version: string;
  recovery_checkpoint_json: string;
  lifecycle_overlay: string | null;
  closed_complete: number;
  created_at: number;
  updated_at: number;
}

interface LearningInstancePrimitiveDbRow {
  instance_id: string;
  primitive_id: string;
  kind: string;
  position: number;
  is_checkpoint: number;
  is_required: number;
}

interface LearningPrimitiveEvidenceDbRow {
  instance_id: string;
  primitive_id: string;
  verified: number;
  awaiting_evidence: number;
  evidence_json: string;
  detail: string | null;
  updated_at: number;
}

interface KnowledgeEntryDbRow {
  entry_id: string;
  kind: string;
  title: string;
  body: string;
  tags_json: string;
  project_ref: string;
  primitive_ref: string | null;
  instance_ref: string | null;
  evidence_ref: string | null;
  origin: string;
  assistance_mode: string | null;
  created_at: number;
  updated_at: number;
}

interface KnowledgeEntryRevisionDbRow {
  entry_id: string;
  revision: number;
  title: string;
  body: string;
  tags_json: string;
  created_at: number;
}

interface KnowledgeIndexRowDbRow {
  entry_id: string;
  project_ref: string;
  kind: string;
  created_at: number;
}

interface LearningAssessmentDbRow {
  assessment_id: string;
  competency_id: string;
  criterion_id: string;
  level: string;
  evidence_hashes_json: string;
  explain_back_ref: string | null;
  learner_authored_change: number;
  product_check_status: string | null;
  gap_reason: string | null;
  created_at: number;
}

interface LearningAttemptDbRow {
  id: number;
  instance_id: string;
  primitive_id: string;
  assistance_mode: string;
  outcome: string;
  evidence_json: string;
  detail: string | null;
  created_at: number;
}

interface LearningHintEventDbRow {
  id: number;
  instance_id: string;
  primitive_id: string;
  hint_level: string;
  kind: string;
  created_at: number;
}

interface ResourceDbRow {
  resource_id: string;
  category: string;
  provider: string;
  plan: string;
  license_or_terms: string;
  cost_class: string;
  currency: string | null;
  known_limits: string | null;
  usage_status: string | null;
  requires_card: number | null;
  regions_json: string | null;
  commercial_use: number | null;
  data_policy: string | null;
  expires_at: number | null;
  last_verified_at: number;
  source_urls_json: string;
  trust_state: string;
  alternatives_json: string | null;
  approval_scope: string | null;
}

interface OverlayDbRow {
  provider: string;
  model: string;
  access: string;
  trains_on_prompts: number | null;
  tos_summary: string | null;
  tos_source: string | null;
  last_verified: string | null;
  source: string;
  verified_by: string | null;
}

interface AttemptDbRow {
  id: number;
  task_id: string;
  project_id: string;
  owner: string;
  token: number;
  attempt: number;
  pid: number | null;
  start_ticks: number | null;
  boot_id: string | null;
  recorded_at: number;
  /** Migration 18: launching agent definition id; null on legacy rows. */
  agent_id: string | null;
}

interface EvidenceDbRow {
  id: number;
  project_id: string;
  task_id: string;
  attempt: number;
  kind: string;
  sha256: string;
  size: number;
  engine: string | null;
  recorded_at: number;
}

interface LeadershipLeaseDbRow {
  project_id: string;
  holder: string | null;
  token: number;
  expiry: number;
  acquired_at: number;
  renewed_at: number;
  updated_at: number;
}

interface LeadershipConfigDbRow {
  project_id: string;
  candidate_ids_json: string | null;
  min_hold_ms: number;
  lease_ttl_ms: number;
  updated_at: number;
}

interface SkillIntakeDbRow {
  id: string;
  quarantine_path: string;
  source_name: string;
  kind: string;
  origin: string | null;
  licence: string | null;
  tree_digest: string | null;
  provisional_risk: string | null;
  status: string;
  created_at: number;
  updated_at: number;
}

interface SkillFindingDbRow {
  id: number;
  intake_id: string;
  scanner: string;
  scanner_version: string | null;
  severity: string;
  code: string;
  file_path: string | null;
  line: number | null;
  message: string;
}

interface SkillScanRunDbRow {
  id: number;
  intake_id: string;
  scanner: string;
  scanner_version: string | null;
  completed: number;
  finding_count: number;
  created_at: number;
}

interface SkillApprovalDbRow {
  id: number;
  intake_id: string;
  tree_digest: string;
  approver: string;
  kind: string;
  reason: string | null;
  created_at: number;
}

interface RemoteDbRow {
  project_id: string;
  url: string;
  scopes_json: string;
  auth: string;
  keychain_ref: string | null;
  created_at: number;
  updated_at: number;
}

interface PairingCodeDbRow {
  code_hash: string;
  created_at: number;
  expires_at: number;
}

interface RemoteSessionDbRow {
  id_hash: string;
  created_at: number;
  expires_at: number;
  scopes_json: string;
  passkey_json: string | null;
  push_json: string | null;
}

interface ProjectDbRow {
  id: string;
  repository_path: string;
  target_branch: string;
  created_at: number;
}

// --- M3-05 skill registry (migration 10) ---

interface SkillRegistryDbRow {
  name: string;
  digest: string;
  origin: string | null;
  licence: string | null;
  scanner_versions_json: string;
  findings_json: string;
  approver: string;
  approved_at: number;
  status: string;
  is_active: number;
  pinned_path: string;
  intake_id: string;
  created_at: number;
  updated_at: number;
}

interface SkillAgentPathDbRow {
  agent_id: string;
  platform: string;
  path: string;
  verified: number;
  updated_at: number;
}

/** The durable store port (ADR-017). Open with `openStore`. */
/** Ideation chat session row (ai-requirements-chat-and-spec-pipeline, migration 30). */
export interface IdeationSessionRow {
  id: string;
  projectId: string | null;
  title: string;
  adapter: string;
  model: string;
  baseUrl: string | null;
  command: string | null;
  costClass: string;
  policy: string;
  createdAt: number;
  updatedAt: number;
}

export interface CreateIdeationSessionInput {
  id: string;
  projectId?: string | null;
  title?: string;
  adapter: string;
  model: string;
  baseUrl?: string | null;
  command?: string | null;
  costClass: string;
  policy: string;
}

export interface IdeationMessageRow {
  id: number;
  sessionId: string;
  role: string;
  content: string;
  createdAt: number;
}

/** Free-model router per-source state (free-model-router, migration 33, ADR-045). */
export interface RouterSourceRow {
  id: string;
  /** null = use the catalogue's `defaultEnabled`. */
  enabled: boolean | null;
  /** Manual order, lower first; null = not in the manual order. */
  priority: number | null;
  keyId: string | null;
  accountId: string | null;
  consentedAt: number | null;
  consentDigest: string | null;
  updatedAt: number;
}
export interface RouterSourcePatch {
  enabled?: boolean | null;
  priority?: number | null;
  keyId?: string | null;
  accountId?: string | null;
  consentedAt?: number | null;
  consentDigest?: string | null;
}
export interface RouterUsageRow {
  source: string;
  day: string;
  requests: number;
  tokens: number;
}

/** Live agent session record (live-agent-sessions, migration 31, ADR-044). */
export type AgentSessionStatus = 'running' | 'waiting' | 'exited' | 'killed';
export interface AgentSessionRow {
  id: string;
  projectId: string;
  taskId: string | null;
  agentId: string;
  model: string | null;
  name: string;
  cwd: string;
  branch: string | null;
  worktree: string | null;
  argv: string[];
  status: AgentSessionStatus;
  exitCode: number | null;
  sandbox: 'L0';
  createdAt: number;
  updatedAt: number;
}
export interface InsertAgentSessionInput {
  id: string;
  projectId: string;
  taskId?: string | null;
  agentId: string;
  model?: string | null;
  name: string;
  cwd: string;
  branch?: string | null;
  worktree?: string | null;
  argv: readonly string[];
}

export interface Store {
  /** Recorded schema version (the `schema_version` table maximum). */
  schemaVersion(): number;
  /** Run `fn` inside `BEGIN IMMEDIATE`; roll back on throw. Nesting throws. */
  withTransaction<T>(fn: () => T): T;
  insertTask(row: TaskRow): void;
  getTask(id: string): TaskRow | null;
  listTasks(projectId: string): TaskRow[];
  updateTaskStatus(id: string, status: string): void;
  /**
   * Record the resolved base commit SHA on the task's `base_ref` column
   * (R-M04, #115), only while it is still null — an explicit caller-supplied
   * base ref or a previously recorded SHA is never overwritten. Returns
   * `true` when this call recorded the value. The existing column fits, so
   * no schema migration is needed. `replace` (integration-conflict-redo
   * only) overwrites it when the branch is reset to a new base.
   */
  recordTaskBaseRef(id: string, baseSha: string, options?: { replace?: boolean }): boolean;
  addTaskDep(input: { projectId: string; taskId: string; dependsOnTaskId: string }): void;
  /**
   * Partial write of `title`/`objective`/`acceptance_criteria`/`role`/
   * `retry_of` (R-N01 lifecycle edit): only keys present are written.
   * Runs inside the caller's transaction when one is open.
   */
  updateTaskFields(id: string, fields: TaskFieldUpdate): void;
  /**
   * Replace a task's dependency set (R-N01): rewrites `task_deps` rows
   * and `dependencies_json` in one transaction (the row JSON is the
   * promotion-time source read by `dependencyIdsOf`).
   */
  replaceTaskDeps(projectId: string, taskId: string, deps: readonly string[]): void;
  /**
   * Delete the task row and its `task_deps` edges on both sides (R-N01).
   * Events are NOT deleted (the events table has no FK and the audit
   * trail must survive). Callers guarantee draft/cancelled + no attempts.
   */
  deleteTask(id: string): void;
  /** Attempt-row count for the task (R-N01 delete rule). */
  taskAttempts(taskId: string): number;
  /** Compare-and-set acquire; `null` when a live lease exists for the task. */
  acquireLease(input: AcquireLeaseInput): Lease | null;
  /** Extend expiry with the current token; `null` when refused. */
  renewLease(taskId: string, owner: string, token: number, ttlMs: number): Lease | null;
  /** Release with the current token; `false` when refused. */
  releaseLease(taskId: string, owner: string, token: number): boolean;
  /** The task's live lease, or `null`. */
  currentLease(taskId: string): Lease | null;
  /**
   * Record the durable identity of a launched attempt (M1-12): pid, process
   * start ticks and boot id for this lease. Returns the attempt row id.
   * Fenced: the (owner, token) must be the task's current live lease, checked
   * inside the write transaction.
   */
  recordAttempt(input: RecordAttemptInput): number;
  /**
   * The attempt row for the task's current live lease, or `null` when none.
   * A live lease with no attempt row (legacy) surfaces as a row with null
   * identity so reconciliation treats it as ambiguous, never as gone.
   */
  openAttempt(taskId: string): StoredAttempt | null;
  /**
   * Every open attempt (tasks in `leased`/`running` with a newest lease row),
   * in task-id order — the restart-reconciliation scan (M1-12). Legacy leases
   * surface with null identity.
   */
  listOpenAttempts(): StoredAttempt[];
  /**
   * Atomically interrupt one attempt: release its exact lease, mark any
   * attempt row interrupted, append one `attempt-interrupted` event and
   * return the task to `ready` — all in one transaction (M1-12). Idempotent:
   * a second call against the same reconciled attempt changes nothing and
   * returns `false`. Checkpoints and checkout are never touched.
   */
  interruptAttempt(input: InterruptAttemptInput): boolean;
  /**
   * Fenced-write guard (controller-recovery "Stale-writer refusal"): throws
   * `StaleTokenError`, counts the refusal and appends a `stale-writer` event
   * when the token is not the task's current live lease token. The check runs
   * inside the caller's transaction when one is open (M1-12); standalone it
   * runs in its own transaction. Fenced mutations must call this inside
   * their write transaction so check and write are atomic.
   */
  assertFenced(taskId: string, owner: string, token: number): void;
  /** Number of fenced writes refused by this store instance. */
  refusedWriteCount(): number;
  /** Fenced checkpoint save; never changes `tasks.status`. */
  saveCheckpoint(input: SaveCheckpointInput): StoredCheckpoint;
  /** Newest checkpoint for the task, or `null`. */
  latestCheckpoint(taskId: string): StoredCheckpoint | null;
  /** Insert one `reviews` row (queued when `verdict` is null); returns the stored row. */
  insertReview(input: InsertReviewInput): StoredReview;
  /** One review row by id, or `null`. */
  getReview(id: number): StoredReview | null;
  /** Newest review row for the task (insertion order), or `null`. */
  latestReviewForTask(taskId: string): StoredReview | null;
  /** Review rows in id order; project-filtered when `projectId` is given. */
  listReviews(projectId?: string): StoredReview[];
  /** Stamp reviewer/verdict/notes on a review row; `null` when the id does not exist. */
  setReviewVerdict(id: number, verdict: string, reviewer?: string | null, notes?: string | null): StoredReview | null;
  /**
   * Advance the persisted `tasks.attempt` counter by one and return the new
   * value. Called when a lease is acquired — never on `leased → running`.
   * Throws `StoreError` when the task does not exist.
   */
  incrementAttempt(taskId: string): number;
  /**
   * Per task, its newest-token lease row when that row is expired
   * (`expiry <= now`, store clock unless `filter.now` overrides), in
   * `(expiry, id)` order. A superseded older-token row is history and is
   * never returned — a live newer lease means the task is not expired.
   * Callers key off current task status. This is the read restart
   * reconciliation (M1-12) and the scheduler sweep build on.
   */
  listExpiredLeases(filter?: ExpiredLeasesFilter): Lease[];
  /** Stored leadership configuration for a project, or `null` when none. */
  getLeadershipConfig(projectId: string): LeadershipConfig | null;
  /**
   * Upsert a project's leadership configuration (partial: omitted fields keep
   * their stored values; `candidateIds: null` switches to automatic). Validates
   * blank project ids, duplicate/blank candidate ids and non-positive durations;
   * a refusal leaves the stored configuration unchanged.
   */
  setLeadershipConfig(input: SetLeadershipConfigInput): LeadershipConfig;
  /** Every stored leadership configuration, in project-id order (restart scan). */
  listLeadershipConfigs(): LeadershipConfig[];
  /** The project's leadership lease row (holder `null` when vacant), or `null`. */
  currentLeadershipLease(projectId: string): LeadershipLease | null;
  /** Every leadership lease row, in project-id order (restart scan). */
  listLeadershipLeases(): LeadershipLease[];
  /** Compare-and-set acquire; `null` when a live leader exists. */
  acquireLeadershipLease(input: AcquireLeadershipInput): LeadershipLease | null;
  /** Compare-and-set transfer on the current holder/token; `null` when refused. */
  transferLeadershipLease(input: TransferLeadershipInput): LeadershipLease | null;
  /** Extend expiry with the current token; `null` when refused. */
  renewLeadershipLease(projectId: string, holder: string, token: number, ttlMs: number): LeadershipLease | null;
  /** Voluntary release with the current token (holder cleared, token retained). */
  releaseLeadershipLease(projectId: string, holder: string, token: number): boolean;
  /** Clear the holder (vacancy) with the current token; the token is retained. */
  vacateLeadershipLease(projectId: string, holder: string, token: number): boolean;
  /**
   * Record a vacancy atomically: create the project's vacant row (holder
   * `null`, token 0) when none exists, or clear the current holder keeping its
   * token. Returns `true` exactly when this call transitioned the project into
   * vacancy, so callers append one `leadership.vacant` event per vacancy.
   */
  recordLeadershipVacancy(projectId: string): boolean;
  /**
   * Leadership fence guard: throws `StaleTokenError`, counts the refusal and
   * appends a `stale-writer` event when (holder, token) is not the project's
   * current live leadership lease. Mirrors `assertFenced` for task leases.
   */
  assertLeadershipFenced(projectId: string, holder: string, token: number): void;
  /**
   * Store one hashed UI session (SHA-256 hex of the session id, 64 chars).
   */
  addUiSession(idHash: string, createdAt?: number): void;
  /** Whether a stored hashed UI session matches `idHash`. */
  hasUiSession(idHash: string): boolean;
  /**
   * Register one project (migration 13, M8-04). Validates a non-blank id,
   * an absolute repository path and a non-blank target branch; a duplicate
   * id is refused with `StoreError` and no row changes.
   */
  addProject(input: AddProjectInput): StoredProject;
  /** The stored project row for `id`, or `null`. */
  getProject(id: string): StoredProject | null;
  /** Every stored project row, in id order. */
  listProjects(): StoredProject[];
  /** default-quality-stack: stored Ponytail level ('full' for unknown projects). */
  getPonytailLevel(projectId: string): string;
  setPonytailLevel(projectId: string, level: string): void;
  /** Whether this project allows sources that may train on prompts (default false). */
  getTrainingConsent(projectId: string): boolean;
  setTrainingConsent(projectId: string, allowed: boolean): void;
  setReviewHeadSha(id: number, sha: string): void;
  getAutoIntegrate(projectId: string): boolean;
  setAutoIntegrate(projectId: string, enabled: boolean): void;
  /** The confirmed checks, confirmation time, timeout and AI-review flag for one project. */
  getProjectChecks(projectId: string): ProjectChecksState;
  /** Store the confirmed checks for one project. `now` (epoch ms) becomes `confirmedAt` when the list changed from what is stored; an empty list clears `confirmedAt`. */
  setProjectChecks(projectId: string, input: ProjectChecksInput, now: number): void;
  /** Remove one project row; `true` when a row existed. */
  removeProject(id: string): boolean;
  // --- R-U02b provider/agent registry (migration 18, ADR-017/021/041) ---
  /**
   * Insert one provider record (metadata only — never a credential).
   * Throws `StoreError` on a blank id or a duplicate id; `enabled`
   * defaults true. Validation of kind/baseUrl shape lives in the API
   * layer; the store enforces identity only.
   */
  insertProvider(input: InsertProviderInput): StoredProviderRecord;
  /** One provider record by id, or `null`. */
  getProvider(id: string): StoredProviderRecord | null;
  /** Provider records in id order; `enabled` filters true/false (`'any'` default). */
  listProviders(filter?: { enabled?: RegistryEnabledFilter }): StoredProviderRecord[];
  /**
   * Patch one provider record; omitted fields keep their values, `null`
   * clears. Throws `StoreError` on an unknown id; returns the stored row.
   */
  updateProvider(id: string, input: ProviderRecordUpdate): StoredProviderRecord;
  /** Set one provider's enabled flag; throws `StoreError` on an unknown id. */
  setProviderEnabled(id: string, enabled: boolean): StoredProviderRecord;
  /** Delete one provider record; `true` when a row existed. */
  deleteProvider(id: string): boolean;
  /**
   * Reference counts for the `409 provider-in-use` refusal: accounts,
   * overlay rows and vault keys naming the provider, plus live leases
   * whose owner is `<provider>/<model>`. Vault keys count as references
   * (they name the provider) but are never reassigned.
   */
  providerReferenceCount(providerId: string): ProviderReferenceCounts;
  /**
   * Move routing references from one provider to another in the caller's
   * transaction (or its own): accounts and overlay rows only. Vault keys
   * NEVER move — a key is bound to its registered origin.
   */
  reassignProviderReferences(fromId: string, toId: string): void;
  /**
   * Live leases (unexpired) whose owner provider has a disabled record,
   * counted per provider id — the `runningOnDisabledCount` surface.
   * Providers without a record are never counted.
   */
  runningOnDisabledCount(): Record<string, number>;
  /**
   * Replace a provider's owner-declared custom models (R-U02b design §5):
   * unpriced listing evidence (`source: 'custom'`). Throws on an unknown
   * provider. Runs in the caller's transaction when one is open.
   */
  setCustomModels(providerId: string, models: readonly string[]): StoredCustomModel[];
  /** One provider's owner-declared custom models, in model order. */
  listCustomModels(providerId: string): StoredCustomModel[];
  /**
   * Live leases (unexpired) currently held by tasks whose agent is
   * `agentId` — the DELETE-agent "refused while leased" gate surface.
   */
  agentLeasedCount(agentId: string): number;
  /**
   * Insert one agent record (metadata only). Throws `StoreError` on a
   * blank id or a duplicate id; `enabled` defaults true.
   */
  insertAgent(input: InsertAgentInput): StoredAgentRecord;
  /** One agent record by id, or `null`. */
  getAgent(id: string): StoredAgentRecord | null;
  /** Agent records in id order; `enabled` filters true/false (`'any'` default). */
  listAgents(filter?: { enabled?: RegistryEnabledFilter }): StoredAgentRecord[];
  /**
   * Patch one agent record; omitted fields keep their values, `null`
   * clears. Throws `StoreError` on an unknown id; returns the stored row.
   */
  updateAgent(id: string, input: AgentRecordUpdate): StoredAgentRecord;
  /** Set one agent's enabled flag; throws `StoreError` on an unknown id. */
  setAgentEnabled(id: string, enabled: boolean): StoredAgentRecord;
  /** Delete one agent record; `true` when a row existed. */
  deleteAgent(id: string): boolean;
  /**
   * Seed discovered-agent records idempotently: only ids with no row are
   * inserted; an edited record is never overwritten. Returns the seeded
   * ids sorted. Runs in the caller's transaction when one is open.
   */
  seedDiscoveredAgents(candidates: readonly InsertAgentInput[]): string[];
  // --- M9-02 key vault metadata (migration 14, ADR-041 decision 2) ---
  /**
   * Insert one vault-key metadata row (identity + fingerprint + times
   * only — never the secret). Throws `StoreError` on a blank id/provider/
   * label/fingerprint or a duplicate id.
   */
  insertVaultKey(input: InsertVaultKeyInput): StoredVaultKey;
  /** One vault-key metadata row by id, or `null`. */
  getVaultKey(id: string): StoredVaultKey | null;
  /** Every vault-key metadata row, in id order. */
  listVaultKeys(): StoredVaultKey[];
  /**
   * Patch one vault-key row (fingerprint, times, usedBy); omitted fields
   * keep their values. Throws `StoreError` on an unknown id; returns the
   * stored row.
   */
  updateVaultKey(id: string, input: UpdateVaultKeyInput): StoredVaultKey;
  /** Delete one vault-key metadata row; `true` when a row existed. */
  deleteVaultKey(id: string): boolean;
  /**
   * Store one hashed pairing code (SHA-256 hex of the code, 64 chars;
   * migration 11, M7-03). Throws `StoreError` on a non-hash key — the
   * plaintext code is never stored.
   */
  addPairingCode(codeHash: string, expiresAt: number, createdAt?: number): void;
  /** The stored pairing code for `codeHash`, or `null`. Never consumes. */
  getPairingCode(codeHash: string): StoredPairingCode | null;
  /**
   * Atomically consume a pairing code: delete its row and return it, or
   * `null` when no row matched. Single-use is a schema fact (M7-03):
   * a second consume of the same hash always returns `null`.
   */
  consumePairingCode(codeHash: string): StoredPairingCode | null;
  /**
   * Store one hashed remote session (migration 11, M7-03). Throws
   * `StoreError` on a non-hash key — the plaintext session id is never
   * stored. Scopes are stored verbatim as JSON.
   */
  addRemoteSession(idHash: string, input: AddRemoteSessionInput): void;
  /** The stored remote session for `idHash`, or `null`. */
  getRemoteSession(idHash: string): StoredRemoteSession | null;
  /** Every remote session row, in creation order. */
  listRemoteSessions(): StoredRemoteSession[];
  /** Delete one remote session; `true` when a row existed. */
  deleteRemoteSession(idHash: string): boolean;
  /** Delete every remote session; returns how many rows were removed. */
  deleteAllRemoteSessions(): number;
  /** ADR-046: set or clear a session's passkey credential JSON; `false` when no such session. */
  setRemoteSessionPasskey(idHash: string, passkeyJson: string | null): boolean;
  /** ADR-046: set or clear a session's Web Push subscription JSON; `false` when no such session. */
  setRemoteSessionPush(idHash: string, pushJson: string | null): boolean;
  /** ADR-046: the VAPID key pair, created once with `create` when absent. */
  webPushKeys(create: () => { publicKey: string; privateJwk: string }): { publicKey: string; privateJwk: string };
  /**
   * Insert or update an account's identity reference (id + provider).
   * Never touches sign-in state or pauses; stores no credential material
   * (ADR-021, migration 5). Throws `StoreError` on a blank id/provider.
   */
  upsertAccount(input: UpsertAccountInput): void;
  /** One account by id (identity + sign-in state only), or `null`. */
  getAccount(id: string): StoredAccount | null;
  /** Accounts in id order; provider-filtered when `provider` is given. */
  listAccounts(provider?: string): StoredAccount[];
  /**
   * Record sign-in state. `at` sets `signed_in_at` when signing in and is
   * ignored (stored NULL) when signing out. Throws `StoreError` when the
   * account does not exist — never creates one implicitly.
   */
  setSignedIn(id: string, signedIn: boolean, at?: number): void;
  /**
   * Record (or replace) the account's single limit pause: upsert into
   * `limit_pauses`, the only place pause state is stored (ADR-021).
   * Throws on an unknown account (FK) or a blank `resetSource`.
   */
  setLimitPause(input: SetLimitPauseInput): void;
  /** The account's stored pause, or `null` when not paused. */
  getLimitPause(accountId: string): StoredLimitPause | null;
  /** Delete the account's pause row; `true` when one existed. */
  clearLimitPause(accountId: string): boolean;
  /**
   * One project's remote record (migration 9, M4-01): URL + approved scopes +
   * auth method name/reference only — never a credential value (ADR-021).
   */
  getRemote(projectId: string): StoredRemote | null;
  /**
   * Insert or replace a project's remote record with exactly the given
   * approved scopes. Validates blank project/url and unknown scopes; a
   * refusal leaves any stored record unchanged.
   */
  upsertRemote(input: UpsertRemoteInput): void;
  /** Every remote record, in project-id order. */
  listRemotes(): StoredRemote[];
  /** Delete a project's remote record; `true` when one existed. */
  deleteRemote(projectId: string): boolean;
  /**
   * Insert one `evidence` row (migration 8, M3-06): a content-addressed
   * artefact recorded for a task attempt. `projectId` is taken from the task
   * row (throws `StoreError` on a missing task before the FK fires); joins a
   * caller transaction when one is open so the row and its
   * `evidence-recorded` event commit together.
   */
  insertEvidence(input: InsertEvidenceInput): StoredEvidence;
  /** Evidence rows for one task attempt, in insertion order. */
  listEvidenceForAttempt(taskId: string, attempt: number): StoredEvidence[];
  /** One evidence row by id, or `null`. */
  getEvidence(id: number): StoredEvidence | null;
  /** Every evidence row naming `sha256` (identical content, several attempts). */
  evidenceByHash(sha256: string): StoredEvidence[];
  /** Append an event; returns its AUTOINCREMENT id (the future SSE id). */
  appendEvent(input: AppendEventInput): number;
  /** Events in id order, optionally project-filtered and `afterId`-resumed. */
  listEvents(input?: ListEventsInput): StoredEvent[];
  /**
   * Record one acceptance-gate checks run for a task (migration 37). Returns
   * the inserted run id. Runs inside the caller's transaction when one is open.
   */
  insertTaskRun(input: InsertTaskRunInput): number;
  /** Task-run rows for one task, oldest first (insertion order). */
  listTaskRuns(taskId: string): TaskRunRow[];
  /** Attach the advisory AI review to a run row (task-acceptance-gate 3.1). */
  setTaskRunReview(id: number, review: TaskRunReview): void;
  /** Per model and role: tasks with check runs, first-try passes and average retries. */
  modelReport(): ModelReportRow[];
  /**
   * Retention prune (F11): delete events created before `before` (epoch ms)
   * and append one `events-pruned` audit event when rows were deleted. Returns
   * the number of deleted events. One transaction; callers choose the policy.
   */
  pruneEvents(before: number): number;
  /** Installed pack copies in (id, version, digest) order (R-Q02). */
  listPackInstallations(): StoredPackInstallation[];
  /** Insert one installed pack copy; a duplicate (id, version, digest) is refused. */
  insertPackInstallation(input: InsertPackInstallationInput): StoredPackInstallation;
  /** Move one installed copy to a new lifecycle state (installed/active/disabled). */
  setPackInstallationState(id: string, version: string, digest: string, state: PackLifecycleState): StoredPackInstallation;
  /** Delete one installation row (the directory is removed by the lifecycle). */
  deletePackInstallation(id: string, version: string, digest: string): boolean;
  /** Reference rows matching the filter, ordered by pack and referrer. */
  listPackReferences(filter?: PackReferenceFilter): StoredPackReference[];
  /** Add or update one reference (pinned flag updates on conflict). */
  insertPackReference(input: InsertPackReferenceInput): StoredPackReference;
  /** Delete one exact reference; returns whether a row was removed. */
  deletePackReference(input: { packId: string; packVersion: string; packDigest: string; referrerKind: string; referrerId: string }): boolean;
  /** Append one journal row (R-Q02 pack_operations). */
  insertPackOperation(input: InsertPackOperationInput): StoredPackOperation;
  /** Move one journal row to a new state (and optional detail). */
  updatePackOperation(id: string, state: string, detail?: string | null): StoredPackOperation | null;
  /** All journal rows in creation order. */
  listPackOperations(): StoredPackOperation[];
  /** Set the host-derived trust tier of one installed copy (R-Q03). */
  setPackInstallationTier(id: string, version: string, digest: string, tier: PackTrustTier): StoredPackInstallation;
  /** Record or refresh a quarantine row keyed by (id, version, digest); clears any prior cleared_at. */
  recordPackQuarantine(input: RecordPackQuarantineInput): StoredPackQuarantine;
  /** One quarantine row (including cleared ones), or null. */
  getPackQuarantine(id: string, version: string, digest: string): StoredPackQuarantine | null;
  /** All quarantine rows in key order. */
  listPackQuarantine(): StoredPackQuarantine[];
  /** Clear a quarantine row explicitly; returns whether a row changed. */
  clearPackQuarantine(id: string, version: string, digest: string): boolean;
  /** Record or replace one capability decision for a pack digest. */
  recordPackGrant(input: RecordPackGrantInput): StoredPackGrant;
  /** Grants matching the filter (id/version/digest optional), in key order. */
  listPackGrants(filter?: { id?: string; version?: string; digest?: string }): StoredPackGrant[];
  /** All install profiles in name order (R-Q05). */
  listInstallProfiles(): InstallProfileRecord[];
  /** One install profile definition, or null. */
  getInstallProfile(id: string): InstallProfileRecord | null;
  /** Insert or replace one install profile definition; installs and removes nothing. */
  upsertInstallProfile(input: UpsertInstallProfileInput): InstallProfileRecord;
  /** The single applied-profile pointer row. */
  getProfileState(): ProfileStateRecord;
  /** Set the applied-profile pointer; returns the new state. */
  setAppliedProfile(id: string): ProfileStateRecord;
  /** The learner's current learning-path goal (goal-only record), or null. */
  getLearningPathGoal(): StoredLearningPathGoal | null;
  /** Replace the learner's learning-path goal; changes no progress or pack. */
  setLearningPathGoal(pathId: string): StoredLearningPathGoal;
  /**
   * Atomically replace the whole `catalogue_snapshot` set (M2-01, migration 4):
   * all rows are deleted and re-inserted with `snapshotAt` in one transaction,
   * so readers never see a partial snapshot. Derived data; not fenced.
   */
  replaceCatalogueSnapshot(rows: readonly CatalogueSnapshotInput[], snapshotAt: number): void;
  /** Snapshot rows in (provider, model) order; `[]` when no snapshot is loaded. */
  listCatalogueSnapshot(): CatalogueSnapshotRow[];
  /** The snapshot timestamp, or `null` when no snapshot exists. */
  catalogueSnapshotAt(): number | null;
  /** Atomically replace the whole `overlay` set (M2-01, migration 4). */
  replaceOverlayRows(rows: readonly OverlayRowInput[]): void;
  /** Overlay rows in (provider, model) order, provider-wide rows first per provider. */
  listOverlayRows(): OverlayRow[];
  /** One `catalogue_meta` value, or `null` when unset. */
  catalogueMeta(key: string): string | null;
  /** Set one `catalogue_meta` value (upsert). */
  setCatalogueMeta(key: string, value: string): void;
  // --- R-P04b free-resource catalogue (migration 20) ---
  /** Insert one non-secret resource record; secrets/invalid cost classes are refused. */
  insertResourceRecord(record: StoredResourceRecord): StoredResourceRecord;
  /** One resource record by id, or `null`. */
  getResourceRecord(resourceId: string): StoredResourceRecord | null;
  /** Resource records in resource_id order. */
  listResourceRecords(): StoredResourceRecord[];
  /** Patch one resource record; omitted fields keep values, `null` clears. */
  updateResourceRecord(resourceId: string, input: ResourceRecordUpdate): StoredResourceRecord;
  /** Delete one resource record; `true` when a row existed. */
  deleteResourceRecord(resourceId: string): boolean;
  /** Atomically replace the whole set; any refusal leaves previous rows untouched. */
  replaceResourceRecords(records: readonly StoredResourceRecord[]): void;
  // --- learning-paths mission progress (migration 21) ---
  /**
   * Insert one pinned enrolment and seed its chapters `not-started` in pack
   * order, in one transaction. A duplicate (project, mission) throws
   * `StoreError` — the caller reads the existing pin instead.
   */
  insertMissionEnrolment(input: InsertMissionEnrolmentInput): StoredMissionEnrolment;
  /** One enrolment, or `null`. */
  getMissionEnrolment(projectId: string, missionId: string): StoredMissionEnrolment | null;
  /** Enrolments for one project, in mission-id order. */
  listMissionEnrolments(projectId: string): StoredMissionEnrolment[];
  /** Merge decisions into one enrolment (upsert keys); returns the enrolment. */
  recordMissionDecision(projectId: string, missionId: string, decisions: Record<string, string>): StoredMissionEnrolment;
  /** Chapter rows of one enrolment in pack (`position`) order. */
  listMissionChapters(projectId: string, missionId: string): StoredMissionChapter[];
  /** One chapter row, or `null`. */
  getMissionChapter(projectId: string, missionId: string, chapterId: string): StoredMissionChapter | null;
  /**
   * Set one chapter's state (and optionally its evidence/detail); returns the
   * row. Throws `StoreError` for an unknown enrolment/chapter or state.
   */
  setMissionChapterState(
    projectId: string,
    missionId: string,
    chapterId: string,
    input: { state: MissionChapterState; evidence?: readonly string[]; detail?: string | null },
  ): StoredMissionChapter;
  /**
   * Flag every listed chapter `needs-revision` with `detail` in one
   * transaction, skipping rows not currently verified/completed; returns the
   * chapter ids actually flipped (learning-paths QA-03 propagation).
   */
  flagMissionChaptersNeedsRevision(
    projectId: string,
    missionId: string,
    chapterIds: readonly string[],
    detail: string,
  ): string[];
  /** Delete one enrolment and its chapters; `true` when a row existed (reset). */
  deleteMissionEnrolment(projectId: string, missionId: string): boolean;
  // --- R-Q04c learning primitives: instances/attempts/hint events (migration 22) ---
  /**
   * Insert one pinned learning instance and its primitives in one transaction.
   * A duplicate instance id throws `StoreError` — the caller reads the pin.
   */
  insertLearningInstance(input: InsertLearningInstanceInput): StoredLearningInstance;
  /** One pinned instance, or `null`. */
  getLearningInstance(instanceId: string): StoredLearningInstance | null;
  /** Pinned primitives of one instance in pack (`position`) order. */
  listLearningInstancePrimitives(instanceId: string): StoredLearningInstancePrimitive[];
  /** Record one attempt; returns its row. Throws for an unknown instance. */
  recordLearningAttempt(input: RecordLearningAttemptInput): StoredLearningAttempt;
  /** Attempts of one instance in insertion order. */
  listLearningAttempts(instanceId: string): StoredLearningAttempt[];
  /** Record one hint event; returns its row. Throws for an unknown instance. */
  recordLearningHintEvent(input: RecordLearningHintEventInput): StoredLearningHintEvent;
  /** Hint events of one instance in insertion order. */
  listLearningHintEvents(instanceId: string): StoredLearningHintEvent[];
  /** Upsert one primitive's verification evidence; returns the row. */
  upsertLearningPrimitiveEvidence(input: UpsertLearningPrimitiveEvidenceInput): StoredLearningPrimitiveEvidence;
  /** Evidence rows of one instance in primitive insertion order. */
  listLearningPrimitiveEvidence(instanceId: string): StoredLearningPrimitiveEvidence[];
  /** Set the explicit lifecycle overlay (`paused`/`blocked`/`archived`/`active`/`complete`/`null`). */
  setLearningInstanceOverlay(instanceId: string, overlay: string | null): StoredLearningInstance;
  /** Set the recovery checkpoint JSON (merged keys); returns the instance. */
  setLearningInstanceCheckpoint(instanceId: string, patch: Record<string, unknown>): StoredLearningInstance;
  /** Mark the instance learner-closed complete (clearing `false` reopens); returns it. */
  setLearningInstanceClosed(instanceId: string, closed: boolean): StoredLearningInstance;
  /** Delete one instance and all its learner rows; `true` when a row existed (reset). */
  deleteLearningInstance(instanceId: string): boolean;
  // --- R-Q10a learning assessment records (migration 23) ---
  /**
   * Insert one evidence-linked assessment record (learning module owns the
   * cap/refusal rules). A duplicate assessment id throws `StoreError`.
   */
  insertLearningAssessment(input: InsertLearningAssessmentInput): StoredLearningAssessment;
  /** One assessment record by id, or `null`. */
  getLearningAssessment(assessmentId: string): StoredLearningAssessment | null;
  /** Assessment records for one competency in recording order. */
  listLearningAssessmentsForCompetency(competencyId: string): StoredLearningAssessment[];
  // --- R-Q08c1 learner-owned knowledge entries (migration 24) ---
  /**
   * Insert one knowledge entry plus its per-project index row, atomically.
   * Duplicate entry ids throw `StoreError`.
   */
  insertKnowledgeEntry(input: InsertKnowledgeEntryInput): StoredKnowledgeEntry;
  /** One entry by id, or `null`. */
  getKnowledgeEntry(entryId: string): StoredKnowledgeEntry | null;
  /** Entries of one project in recording order; never another project's. */
  listKnowledgeEntriesForProject(projectRef: string): StoredKnowledgeEntry[];
  /**
   * Revise one entry: snapshot the current title/body/tags as the next
   * revision row, then apply the patch (present keys only), atomically.
   * Throws `StoreError` when the entry does not exist.
   */
  reviseKnowledgeEntry(entryId: string, patch: KnowledgeEntryRevisionPatch): StoredKnowledgeEntry;
  /** Revision snapshots of one entry in revision order (history preserved). */
  listKnowledgeEntryRevisions(entryId: string): StoredKnowledgeEntryRevision[];
  /** Index rows of one entry (at most one; empty after delete). */
  listKnowledgeIndexRowsForEntry(entryId: string): StoredKnowledgeIndexRow[];
  /**
   * Delete one entry and its index rows (revisions cascade) atomically;
   * `true` when a row existed. Referenced evidence is never touched.
   */
  deleteKnowledgeEntry(entryId: string): boolean;
  /**
   * R-P04d first-run seeding: insert `records` only when the catalogue is
   * empty, atomically in one transaction, and return the seeded ids in
   * input order. A non-empty catalogue is never touched (user records are
   * never overwritten). Fail-closed: any invalid/secret record refuses the
   * whole batch before any write, leaving the catalogue empty. Duplicate
   * ids inside the batch refuse the batch (primary-key violation rolls
   * back). Seed data is validated at the port before the emptiness check,
   * so a corrupt batch refuses even when the catalogue is non-empty.
   */
  seedResourceRecordsIfEmpty(records: readonly StoredResourceRecord[]): string[];
  /**
   * Insert one skill intake row in `quarantined` status (M3-03, migration 7,
   * ADR-024). Throws `StoreError` on a blank id/path/name.
   */
  insertSkillIntake(input: InsertSkillIntakeInput): void;
  /** One skill intake by id, or `null`. */
  getSkillIntake(id: string): StoredSkillIntake | null;
  /** Skill intakes in id order; status-filtered when `status` is given. */
  listSkillIntakes(status?: string): StoredSkillIntake[];
  /**
   * Stamp one built-in inspection outcome (licence, digest, provisional risk,
   * status) on an intake. Throws `StoreError` when the intake does not exist.
   */
  updateSkillInspection(id: string, input: UpdateSkillInspectionInput): void;
  /**
   * Set only an intake's status (M3-04 decisions: blocked/review/approved).
   * Licence/digest/risk are left untouched. Throws `StoreError` on a blank
   * status or an unknown intake id. No migration: `status` is free text.
   */
  updateSkillStatus(id: string, status: string): void;
  /**
   * Atomically replace one intake's findings (M3-03): delete then insert in
   * one transaction, so re-inspection never duplicates rows.
   */
  replaceSkillFindings(intakeId: string, findings: readonly SkillFindingInput[]): void;
  /** Findings for one intake in id order. */
  listSkillFindings(intakeId: string): StoredSkillFinding[];
  /** Record one external scan run (M3-04); returns its row id. */
  recordSkillScanRun(input: RecordSkillScanRunInput): number;
  /** Scan runs for one intake in id order. */
  listSkillScanRuns(intakeId: string): StoredSkillScanRun[];
  /** Record one approval/override for a digest (M3-04); returns its row id. */
  recordSkillApproval(input: RecordSkillApprovalInput): number;
  /** Approvals for one intake in id order. */
  listSkillApprovals(intakeId: string): StoredSkillApproval[];
  // --- M3-05 skill registry (migration 10, ADR-024) ---
  /**
   * Insert or replace the registry row for one approved digest (promotion).
   * The new row becomes the active version for its skill name. A revoked
   * digest is refused (`StoreError`) — the registry never resurrects it.
   */
  upsertSkillRegistryEntry(input: UpsertSkillRegistryEntryInput): StoredSkillRegistryEntry;
  /** One registry entry by name + digest, or `null`. */
  getSkillRegistryEntry(name: string, digest: string): StoredSkillRegistryEntry | null;
  /** The active pinned entry for a skill name, or `null`. */
  getActiveSkillRegistryEntry(name: string): StoredSkillRegistryEntry | null;
  /** All registry entries for a skill name, newest first. */
  listSkillRegistryEntries(name: string): StoredSkillRegistryEntry[];
  /** Every registry entry, in name order. */
  listAllSkillRegistryEntries(): StoredSkillRegistryEntry[];
  /**
   * Mark a digest revoked: status → `revoked`, no longer active, and the
   * revocation is remembered permanently. Throws `StoreError` on unknown
   * (name, digest).
   */
  revokeSkillRegistryEntry(name: string, digest: string): StoredSkillRegistryEntry;
  /**
   * Make a previously approved digest the active pinned version for a name
   * (rollback). The target must exist, be non-revoked and have an approval
   * row for its digest; otherwise `StoreError` and nothing changes.
   */
  rollbackSkillRegistryEntry(name: string, digest: string): StoredSkillRegistryEntry;
  /** Whether a (name, digest) pair has ever been revoked (migration 10). */
  isSkillDigestRevoked(name: string, digest: string): boolean;
  /** One agent skill path row, or `null` when never recorded. */
  getSkillAgentPath(agentId: string, platform: string): StoredSkillAgentPath | null;
  /** Record/update one agent skill path + verification state (upsert). */
  setSkillAgentPath(input: SetSkillAgentPathInput): StoredSkillAgentPath;
  /** Every recorded agent skill path row. */
  listSkillAgentPaths(): StoredSkillAgentPath[];
  close(): void;
  // --- Ideation chat persistence (ai-requirements-chat-and-spec-pipeline, migration 30) ---
  createIdeationSession(input: CreateIdeationSessionInput): IdeationSessionRow;
  getIdeationSession(id: string): IdeationSessionRow | null;
  listIdeationSessions(): IdeationSessionRow[];
  /** Switch a session's chat route (web-chat-workspace); the caller policy-gates first. */
  updateIdeationSessionRoute(id: string, route: Pick<CreateIdeationSessionInput, 'adapter' | 'model' | 'baseUrl' | 'command' | 'costClass' | 'policy'>): IdeationSessionRow;
  /** Rename a session (web-chat-manage); the caller validates the title. */
  renameIdeationSession(id: string, title: string): IdeationSessionRow;
  /** Delete a session and its messages in one transaction; false when unknown (web-chat-manage). */
  deleteIdeationSession(id: string): boolean;
  addIdeationMessage(sessionId: string, role: string, content: string): IdeationMessageRow;
  listIdeationMessages(sessionId: string): IdeationMessageRow[];
  // --- Live agent sessions (live-agent-sessions, migration 31) ---
  insertAgentSession(input: InsertAgentSessionInput): AgentSessionRow;
  getAgentSession(id: string): AgentSessionRow | null;
  listAgentSessions(filter?: { projectId?: string }): AgentSessionRow[];
  updateAgentSession(id: string, fields: { status?: AgentSessionStatus; exitCode?: number | null; argv?: readonly string[] }): AgentSessionRow;
  deleteAgentSession(id: string): boolean;
  // --- Free-model router (free-model-router, migration 33) ---
  getRouterSource(id: string): RouterSourceRow | null;
  listRouterSources(): RouterSourceRow[];
  /** Create or patch one source row; omitted fields keep their values. */
  upsertRouterSource(id: string, patch: RouterSourcePatch): RouterSourceRow;
  /** Add one request and `tokens` to a source's usage for a UTC day (`YYYY-MM-DD`). */
  addRouterUsage(source: string, day: string, tokens: number): RouterUsageRow;
  listRouterUsage(day: string): RouterUsageRow[];
}

function toRouterSource(row: Record<string, unknown>): RouterSourceRow {
  const num = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));
  return {
    id: String(row['id']),
    enabled: row['enabled'] === null ? null : Number(row['enabled']) === 1,
    priority: num(row['priority']),
    keyId: (row['key_id'] as string | null) ?? null,
    accountId: (row['account_id'] as string | null) ?? null,
    consentedAt: num(row['consented_at']),
    consentDigest: (row['consent_digest'] as string | null) ?? null,
    updatedAt: Number(row['updated_at']),
  };
}

function toRouterUsage(row: Record<string, unknown>): RouterUsageRow {
  return { source: String(row['source']), day: String(row['day']), requests: Number(row['requests']), tokens: Number(row['tokens']) };
}

function toLease(row: LeaseRow): Lease {
  return {
    id: row.id,
    taskId: row.task_id,
    projectId: row.project_id,
    owner: row.owner,
    token: row.token,
    expiry: row.expiry,
    acquiredAt: row.acquired_at,
    renewedAt: row.renewed_at,
  };
}

function toTask(row: TaskDbRow): TaskRow {
  return {
    id: row.id,
    projectId: row.project_id,
    title: row.title,
    objective: row.objective,
    sourceRequirement: row.source_requirement,
    scopeIn: row.scope_in,
    scopeOut: row.scope_out,
    acceptanceCriteria: row.acceptance_criteria,
    expectedTests: row.expected_tests,
    dependencies: row.dependencies_json === null ? null : (JSON.parse(row.dependencies_json) as unknown),
    selectedSkills: row.selected_skills_json === null ? null : (JSON.parse(row.selected_skills_json) as unknown),
    status: row.status,
    branch: row.branch,
    baseRef: row.base_ref,
    costCeiling: row.cost_ceiling_json === null ? null : (JSON.parse(row.cost_ceiling_json) as unknown),
    attempt: row.attempt,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    // Migration 15 eligibility context; rows from a pre-15 file read back
    // with the backfilled defaults (worker / null / null).
    role: row.role ?? 'worker',
    minContext: row.min_context ?? null,
    requireReasoning: row.require_reasoning === null || row.require_reasoning === undefined ? null : row.require_reasoning !== 0,
    // Migration 16 retryOf link; pre-16 rows read back as null.
    retryOf: row.retry_of ?? null,
    // Migration 17 OpenSpec change link; pre-17 rows read back as standalone.
    changeName: row.change_name ?? null,
    specItemId: row.spec_item_id ?? null,
    agentId: row.agent_id ?? null,
    model: row.model ?? null,
  };
}

function toAgentSession(row: Record<string, unknown>): AgentSessionRow {
  const str = (v: unknown): string | null => (v === null || v === undefined ? null : String(v));
  return {
    id: String(row.id),
    projectId: String(row.project_id),
    taskId: str(row.task_id),
    agentId: String(row.agent_id),
    model: str(row.model),
    name: String(row.name),
    cwd: String(row.cwd),
    branch: str(row.branch),
    worktree: str(row.worktree),
    argv: JSON.parse(String(row.argv_json)) as string[],
    status: String(row.status) as AgentSessionStatus,
    exitCode: row.exit_code === null || row.exit_code === undefined ? null : Number(row.exit_code),
    sandbox: 'L0',
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  };
}

function toCheckpoint(row: CheckpointDbRow): StoredCheckpoint {
  return {
    id: row.id,
    taskId: row.task_id,
    projectId: row.project_id,
    attempt: row.attempt,
    state: JSON.parse(row.state_json) as unknown,
    progress: row.progress,
    evidenceRef: row.evidence_ref,
    createdAt: row.created_at,
  };
}

function toEvent(row: EventDbRow): StoredEvent {
  return {
    id: row.id,
    projectId: row.project_id,
    taskId: row.task_id,
    kind: row.kind,
    actor: row.actor,
    payload: row.payload_json === null ? null : (JSON.parse(row.payload_json) as unknown),
    createdAt: row.created_at,
  };
}

function toTaskRunRow(row: TaskRunDbRow): TaskRunRow {
  return {
    id: row.id,
    taskId: row.task_id,
    passed: row.passed !== 0,
    level: row.level,
    failures: row.failures,
    results: JSON.parse(row.results_json) as TaskRunCheck[],
    createdAt: row.created_at,
    review: row.review_json === null || row.review_json === undefined ? null : (JSON.parse(row.review_json) as TaskRunReview),
    agent: row.agent ?? null,
    model: row.model ?? null,
    ...(row.head_sha ? { headSha: row.head_sha } : {}),
  };
}

function toCatalogueSnapshot(row: CatalogueSnapshotDbRow): CatalogueSnapshotRow {
  return { provider: row.provider, model: row.model, entry: JSON.parse(row.entry_json) as Record<string, unknown> };
}

function toOverlayRow(row: OverlayDbRow): OverlayRow {
  const out: OverlayRow = { provider: row.provider, model: row.model === '' ? null : row.model, access: row.access, source: row.source };
  if (row.trains_on_prompts !== null) out.trainsOnPrompts = row.trains_on_prompts !== 0;
  if (row.tos_summary !== null) out.tosSummary = row.tos_summary;
  if (row.tos_source !== null) out.tosSource = row.tos_source;
  if (row.last_verified !== null) out.lastVerified = row.last_verified;
  if (row.verified_by !== null) out.verifiedBy = row.verified_by;
  return out;
}

function toAttempt(row: AttemptDbRow): StoredAttempt {
  return {
    id: row.id,
    taskId: row.task_id,
    projectId: row.project_id,
    owner: row.owner,
    token: row.token,
    attempt: row.attempt,
    pid: row.pid,
    // start_ticks is stored as an integer; clock ticks fit in a JS number for
    // any realistic uptime, but the port exposes bigint to avoid loss.
    startTicks: row.start_ticks === null ? null : BigInt(row.start_ticks),
    bootId: row.boot_id,
    recordedAt: row.recorded_at,
    agentId: row.agent_id ?? null,
  };
}

function toAccount(row: AccountDbRow): StoredAccount {
  return {
    id: row.id,
    provider: row.provider,
    signedIn: row.signed_in === 1,
    signedInAt: row.signed_in_at,
  };
}

const RESOURCE_COST_CLASSES: readonly string[] = [
  'local/open-source', 'free tier', 'trial/credits', 'already-owned subscription',
  'metered/paid', 'unknown', 'unavailable',
];
const RESOURCE_SECRET_RE = /(api[_-]?key|secret|token|password|passwd|credential|private[_-]?key|access[_-]?key|auth[_-]?token|bearer)/i;
const RESOURCE_SECRET_VALUE_RE = /(password\s*=|Bearer\s+\S{8,}|sk-[A-Za-z0-9]|ghp_[A-Za-z0-9]|AKIA[0-9A-Z]{12,})/;

/** Refuse secret-like material at the Store port (R-P04b, D3): records are non-secret only. */
function assertResourceRecordClean(record: unknown): void {
  if (typeof record !== 'object' || record === null) throw new StoreError('resource record must be an object');
  const obj = record as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    if (RESOURCE_SECRET_RE.test(key)) {
      throw new StoreError(`insertResourceRecord: secret field refused in resource record: ${key}`);
    }
  }
  const visit = (value: unknown): void => {
    if (typeof value === 'string' && RESOURCE_SECRET_VALUE_RE.test(value)) {
      throw new StoreError('insertResourceRecord: secret value refused in resource record');
    }
    if (Array.isArray(value)) value.forEach(visit);
  };
  Object.values(obj).forEach(visit);
  const r = record as StoredResourceRecord;
  if (!RESOURCE_COST_CLASSES.includes(r.cost_class)) {
    throw new StoreError(`insertResourceRecord: invalid cost_class "${String(r.cost_class)}"`);
  }
  if (typeof r.last_verified_at !== 'number' || r.last_verified_at < 0) {
    throw new StoreError('insertResourceRecord: last_verified_at must be a non-negative epoch-ms number');
  }
}

function toResourceRecord(row: ResourceDbRow): StoredResourceRecord {
  return {
    resource_id: row.resource_id,
    category: row.category,
    provider: row.provider,
    plan: row.plan,
    license_or_terms: row.license_or_terms,
    cost_class: row.cost_class,
    currency: row.currency,
    known_limits: row.known_limits,
    usage_status: row.usage_status,
    requires_card: row.requires_card === null ? null : row.requires_card === 1,
    regions: row.regions_json === null ? null : (JSON.parse(row.regions_json) as string[]),
    commercial_use: row.commercial_use === null ? null : row.commercial_use === 1,
    data_policy: row.data_policy,
    expires_at: row.expires_at,
    last_verified_at: row.last_verified_at,
    source_urls: JSON.parse(row.source_urls_json) as string[],
    trust_state: row.trust_state,
    alternatives: row.alternatives_json === null ? null : (JSON.parse(row.alternatives_json) as string[]),
    approval_scope: row.approval_scope,
  };
}

const MISSION_CHAPTER_STATE_SET: ReadonlySet<string> = new Set([
  'not-started', 'in-progress', 'needs-revision', 'blocked', 'verified', 'completed',
]);

function toMissionEnrolment(row: MissionEnrolmentDbRow): StoredMissionEnrolment {
  return {
    projectId: row.project_id,
    missionId: row.mission_id,
    missionVersion: row.mission_version,
    completionPath: row.completion_path,
    decisions: JSON.parse(row.decisions_json) as Record<string, string>,
    enrolledAt: row.enrolled_at,
    updatedAt: row.updated_at,
  };
}

function toMissionChapter(row: MissionChapterDbRow): StoredMissionChapter {
  return {
    projectId: row.project_id,
    missionId: row.mission_id,
    chapterId: row.chapter_id,
    position: row.position,
    state: row.state as MissionChapterState,
    evidence: JSON.parse(row.evidence_json) as string[],
    detail: row.detail,
    updatedAt: row.updated_at,
  };
}

function toLearningInstance(row: LearningInstanceDbRow): StoredLearningInstance {
  const checkpoint = JSON.parse(row.recovery_checkpoint_json) as Record<string, unknown>;
  // Scale/estimate ride the recovery-checkpoint JSON (migration 22 column):
  // pinned with the pack, written once at insert, read back typed here.
  // Anything else in that shape is the checkpoint's own keys (locale,
  // assistance level, ...) and stays untouched in `recoveryCheckpoint`.
  const pinnedScale = checkpoint['scale'];
  const pinnedEstimate = checkpoint['estimateMinutes'];
  return {
    instanceId: row.instance_id,
    packId: row.pack_id,
    packVersion: row.pack_version,
    packDigest: row.pack_digest,
    lockRef: row.lock_ref,
    locale: row.locale,
    goals: JSON.parse(row.goals_json) as string[],
    assistanceMode: row.assistance_mode as LearningAssistanceMode,
    projectRef: row.project_ref,
    branchRef: row.branch_ref,
    rubricVersion: row.rubric_version,
    scale: pinnedScale === 'challenge' || pinnedScale === 'lab' || pinnedScale === 'mission' ? pinnedScale : null,
    estimateMinutes:
      typeof pinnedEstimate === 'number' && Number.isSafeInteger(pinnedEstimate) && pinnedEstimate >= 1
        ? pinnedEstimate
        : null,
    recoveryCheckpoint: checkpoint,
    lifecycleOverlay: row.lifecycle_overlay,
    closedComplete: row.closed_complete === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toLearningInstancePrimitive(row: LearningInstancePrimitiveDbRow): StoredLearningInstancePrimitive {
  return {
    instanceId: row.instance_id,
    primitiveId: row.primitive_id,
    kind: row.kind,
    position: row.position,
    isCheckpoint: row.is_checkpoint === 1,
    isRequired: row.is_required === 1,
  };
}

function toLearningPrimitiveEvidence(row: LearningPrimitiveEvidenceDbRow): StoredLearningPrimitiveEvidence {
  return {
    instanceId: row.instance_id,
    primitiveId: row.primitive_id,
    verified: row.verified === 1,
    awaitingEvidence: row.awaiting_evidence === 1,
    evidenceRefs: JSON.parse(row.evidence_json) as string[],
    detail: row.detail,
    updatedAt: row.updated_at,
  };
}

function toKnowledgeEntry(row: KnowledgeEntryDbRow): StoredKnowledgeEntry {
  return {
    entryId: row.entry_id,
    kind: row.kind,
    title: row.title,
    body: row.body,
    tags: JSON.parse(row.tags_json) as string[],
    projectRef: row.project_ref,
    primitiveRef: row.primitive_ref,
    instanceRef: row.instance_ref,
    evidenceRef: row.evidence_ref,
    origin: row.origin,
    assistanceMode: row.assistance_mode,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toKnowledgeEntryRevision(row: KnowledgeEntryRevisionDbRow): StoredKnowledgeEntryRevision {
  return {
    entryId: row.entry_id,
    revision: row.revision,
    title: row.title,
    body: row.body,
    tags: JSON.parse(row.tags_json) as string[],
    createdAt: row.created_at,
  };
}

function toKnowledgeIndexRow(row: KnowledgeIndexRowDbRow): StoredKnowledgeIndexRow {
  return {
    entryId: row.entry_id,
    projectRef: row.project_ref,
    kind: row.kind,
    createdAt: row.created_at,
  };
}

function toLearningAssessment(row: LearningAssessmentDbRow): StoredLearningAssessment {
  return {
    assessmentId: row.assessment_id,
    competencyId: row.competency_id,
    criterionId: row.criterion_id,
    level: row.level,
    evidenceHashes: JSON.parse(row.evidence_hashes_json) as string[],
    explainBackRef: row.explain_back_ref,
    learnerAuthoredChange: row.learner_authored_change === 1,
    productCheckStatus: row.product_check_status,
    gapReason: row.gap_reason,
    createdAt: row.created_at,
  };
}

function toLearningAttempt(row: LearningAttemptDbRow): StoredLearningAttempt {
  return {
    id: row.id,
    instanceId: row.instance_id,
    primitiveId: row.primitive_id,
    assistanceMode: row.assistance_mode as LearningAssistanceMode,
    outcome: row.outcome,
    evidenceRefs: JSON.parse(row.evidence_json) as string[],
    detail: row.detail,
    createdAt: row.created_at,
  };
}

function toLearningHintEvent(row: LearningHintEventDbRow): StoredLearningHintEvent {
  return {
    id: row.id,
    instanceId: row.instance_id,
    primitiveId: row.primitive_id,
    hintLevel: row.hint_level,
    kind: row.kind,
    createdAt: row.created_at,
  };
}

function toLimitPause(row: LimitPauseDbRow): StoredLimitPause {
  return {
    accountId: row.account_id,
    pausedUntil: row.paused_until,
    resetSource: row.reset_source,
  };
}

function toProviderRecord(row: ProviderDbRow): StoredProviderRecord {
  return {
    id: row.id,
    kind: row.kind as ProviderRecordKind,
    displayName: row.display_name,
    baseUrl: row.base_url,
    keyId: row.key_id,
    keyOrigin: row.key_origin,
    attestedOrigin: row.attested_origin ?? null,
    enabled: row.enabled === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toAgentRecord(row: AgentDbRow): StoredAgentRecord {
  return {
    id: row.id,
    kind: row.kind as AgentRecordKind,
    displayName: row.display_name,
    command: row.command_json === null ? null : (JSON.parse(row.command_json) as string[]),
    sandboxLevel: row.sandbox_level,
    enabled: row.enabled === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toVaultKey(row: VaultKeyDbRow): StoredVaultKey {
  return {
    id: row.id,
    provider: row.provider,
    label: row.label,
    account: row.account,
    fingerprint: row.fingerprint,
    createdAt: row.created_at,
    lastUsedAt: row.last_used_at,
    lastVerifiedAt: row.last_verified_at,
    lastVerifiedOk: row.last_verified_ok === null ? null : row.last_verified_ok === 1,
    expiresAt: row.expires_at,
    remindAt: row.remind_at,
    usedBy: JSON.parse(row.used_by_json) as string[],
  };
}

function toReview(row: ReviewDbRow): StoredReview {
  return {
    id: row.id,
    taskId: row.task_id,
    projectId: row.project_id,
    reviewer: row.reviewer,
    verdict: row.verdict,
    notes: row.notes,
    createdAt: row.created_at,
    ...(row.head_sha ? { headSha: row.head_sha } : {}),
  };
}

/** Default anti-flap hold when a leadership config is first stored (DW-010). */
export const DEFAULT_LEADERSHIP_MIN_HOLD_MS = 300_000;
/** Default leadership lease TTL when a leadership config is first stored. */
export const DEFAULT_LEADERSHIP_TTL_MS = 60_000;

function toEvidence(row: EvidenceDbRow): StoredEvidence {
  return {
    id: row.id,
    taskId: row.task_id,
    projectId: row.project_id,
    attempt: row.attempt,
    kind: row.kind,
    sha256: row.sha256,
    size: row.size,
    engine: row.engine,
    recordedAt: row.recorded_at,
  };
}

function toLeadershipLease(row: LeadershipLeaseDbRow): LeadershipLease {
  return {
    projectId: row.project_id,
    holder: row.holder,
    token: row.token,
    expiry: row.expiry,
    acquiredAt: row.acquired_at,
    renewedAt: row.renewed_at,
    updatedAt: row.updated_at,
  };
}

function toLeadershipConfig(row: LeadershipConfigDbRow): LeadershipConfig {
  return {
    projectId: row.project_id,
    candidateIds:
      row.candidate_ids_json === null
        ? null
        : (JSON.parse(row.candidate_ids_json) as string[]),
    minHoldMs: row.min_hold_ms,
    leaseTtlMs: row.lease_ttl_ms,
    updatedAt: row.updated_at,
  };
}

function toSkillIntake(row: SkillIntakeDbRow): StoredSkillIntake {
  return {
    id: row.id,
    quarantinePath: row.quarantine_path,
    sourceName: row.source_name,
    kind: row.kind ?? 'skill',
    origin: row.origin,
    licence: row.licence,
    treeDigest: row.tree_digest,
    provisionalRisk:
      row.provisional_risk === null ? null : (row.provisional_risk as StoredSkillIntake['provisionalRisk']),
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toSkillFinding(row: SkillFindingDbRow): StoredSkillFinding {
  return {
    id: row.id,
    intakeId: row.intake_id,
    scanner: row.scanner,
    scannerVersion: row.scanner_version,
    severity: row.severity as StoredSkillFinding['severity'],
    code: row.code,
    filePath: row.file_path,
    line: row.line,
    message: row.message,
  };
}

function toSkillScanRun(row: SkillScanRunDbRow): StoredSkillScanRun {
  return {
    id: row.id,
    intakeId: row.intake_id,
    scanner: row.scanner,
    scannerVersion: row.scanner_version,
    completed: row.completed === 1,
    findingCount: row.finding_count,
    createdAt: row.created_at,
  };
}

function toSkillApproval(row: SkillApprovalDbRow): StoredSkillApproval {
  return {
    id: row.id,
    intakeId: row.intake_id,
    treeDigest: row.tree_digest,
    approver: row.approver,
    kind: row.kind,
    reason: row.reason,
    createdAt: row.created_at,
  };
}

// --- M3-05 skill registry (migration 10) ---

function toSkillRegistryEntry(row: SkillRegistryDbRow): StoredSkillRegistryEntry {
  return {
    name: row.name,
    digest: row.digest,
    origin: row.origin,
    licence: row.licence,
    scannerVersions: JSON.parse(row.scanner_versions_json) as StoredSkillRegistryEntry['scannerVersions'],
    findings: JSON.parse(row.findings_json) as StoredSkillRegistryEntry['findings'],
    approver: row.approver,
    approvedAt: row.approved_at,
    status: row.status as SkillRegistryStatus,
    isActive: row.is_active === 1,
    pinnedPath: row.pinned_path,
    intakeId: row.intake_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Whether a (name, digest) pair is in the permanent revoked table (migration 10). */
function digestRevokedInDb(db: DatabaseSync, name: string, digest: string): boolean {
  const row = db
    .prepare('SELECT 1 AS ok FROM skill_revoked_digests WHERE name = ? AND digest = ?')
    .get(name, digest) as { ok: number } | undefined;
  return row !== undefined;
}

function toSkillAgentPath(row: SkillAgentPathDbRow): StoredSkillAgentPath {
  return {
    agentId: row.agent_id,
    platform: row.platform,
    path: row.path,
    verified: row.verified === 1,
    updatedAt: row.updated_at,
  };
}

function toPairingCode(row: PairingCodeDbRow): StoredPairingCode {
  return {
    codeHash: row.code_hash,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
  };
}

function toProject(row: ProjectDbRow): StoredProject {
  return {
    id: row.id,
    repositoryPath: row.repository_path,
    targetBranch: row.target_branch,
    createdAt: row.created_at,
  };
}

function toRemoteSession(row: RemoteSessionDbRow): StoredRemoteSession {
  return {
    idHash: row.id_hash,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    scopes: JSON.parse(row.scopes_json) as string[],
    passkeyJson: row.passkey_json ?? null,
    pushJson: row.push_json ?? null,
  };
}

function toRemote(row: RemoteDbRow): StoredRemote {
  return {
    projectId: row.project_id,
    url: row.url,
    scopes: JSON.parse(row.scopes_json) as string[],
    auth: row.auth,
    keychainRef: row.keychain_ref,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Every scope value the remotes port accepts (ADR-028; migration 9). */
const KNOWN_REMOTE_SCOPES: ReadonlySet<string> = new Set(REMOTE_SCOPES);

/** A stored UI-session key must be a lowercase SHA-256 hex hash (ADR-018). */
const UI_SESSION_HASH_RE = /^[0-9a-f]{64}$/;

/** A stored evidence hash must be a lowercase SHA-256 hex hash (ADR-026). */
const EVIDENCE_HASH_RE = /^[0-9a-f]{64}$/;

function jsonOrNull(value: unknown): string | null {
  return value === undefined || value === null ? null : JSON.stringify(value);
}

function packInstallationFromRow(row: Record<string, unknown>): StoredPackInstallation {
  let manifest: Record<string, unknown> = {};
  try {
    const parsed = JSON.parse(String(row.manifest_json ?? '{}')) as unknown;
    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) manifest = parsed as Record<string, unknown>;
  } catch {
    manifest = {};
  }
  const tier = row.tier === 'built-in' || row.tier === 'revoked' ? row.tier : 'local';
  return {
    id: String(row.id),
    version: String(row.version),
    digest: String(row.digest),
    state: (row.state === 'active' || row.state === 'disabled' ? row.state : 'installed') as PackLifecycleState,
    measuredBytes: Number(row.measured_bytes),
    manifest,
    tier: tier as PackTrustTier,
    sourceKind: row.source_kind === null || row.source_kind === undefined ? null : String(row.source_kind),
    sourceLabel: row.source_label === null || row.source_label === undefined ? null : String(row.source_label),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  };
}

function packQuarantineFromRow(row: Record<string, unknown>): StoredPackQuarantine {
  return {
    id: String(row.id),
    version: String(row.version),
    digest: String(row.digest),
    reason: String(row.reason),
    recordedAt: Number(row.recorded_at),
    clearedAt: row.cleared_at === null || row.cleared_at === undefined ? null : Number(row.cleared_at),
  };
}

function installProfileFromRow(row: Record<string, unknown>): InstallProfileRecord {
  let packIds: string[] = [];
  try {
    const parsed = JSON.parse(String(row.pack_ids)) as unknown;
    if (Array.isArray(parsed)) packIds = parsed.filter((v): v is string => typeof v === 'string');
  } catch {
    packIds = [];
  }
  return {
    id: String(row.id),
    name: String(row.name),
    description: String(row.description),
    packIds,
    requiresLearningRuntime: Number(row.requires_learning_runtime) === 1,
    builtIn: Number(row.built_in) === 1,
    edited: Number(row.edited) === 1,
    updatedAt: Number(row.updated_at),
  };
}

function packGrantFromRow(row: Record<string, unknown>): StoredPackGrant {
  return {
    id: String(row.id),
    version: String(row.version),
    digest: String(row.digest),
    capability: String(row.capability),
    decision: row.decision === 'granted' ? 'granted' : 'denied',
    decidedAt: Number(row.decided_at),
    decidedVia: String(row.decided_via),
  };
}

function packOperationFromRow(row: Record<string, unknown>): StoredPackOperation {
  return {
    id: String(row.id),
    kind: String(row.kind),
    packId: row.pack_id === null || row.pack_id === undefined ? null : String(row.pack_id),
    packVersion: row.pack_version === null || row.pack_version === undefined ? null : String(row.pack_version),
    packDigest: row.pack_digest === null || row.pack_digest === undefined ? null : String(row.pack_digest),
    state: String(row.state),
    plannedBytes: row.planned_bytes === null || row.planned_bytes === undefined ? null : Number(row.planned_bytes),
    detail: row.detail === null || row.detail === undefined ? null : String(row.detail),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
  };
}

/**
 * Open (creating if needed) the store at `path`; `':memory:'` for ephemeral
 * stores. Runs pending forward-only migrations. Refuses databases newer than
 * the code knows. Throws `MigrationError` on migration failure or refusal,
 * `StoreError` otherwise.
 */
export function openStore(path: string, options: OpenStoreOptions = {}): Store {
  const now = options.now ?? Date.now;
  // Learning attempt/hint timestamps share one strictly increasing sequence
  // per store: per-attempt hint attribution (assistance.attemptHistory)
  // orders attempts and hint events against each other by created_at, so
  // same-millisecond ties across the two tables must not occur — a tied
  // hint could otherwise be attributed to the wrong attempt (flake seen
  // 2026-12-15 in assistance tests). Bumping by 1ms on ties is invisible
  // to ordering-sensitive readers and keeps every value a valid ms time.
  let lastLearningTs = 0;
  const learningNow = (): number => {
    const t = now();
    lastLearningTs = t > lastLearningTs ? t : lastLearningTs + 1;
    return lastLearningTs;
  };
  const migrations = options.migrations ?? MIGRATIONS;
  const isMemory = path === ':memory:';

  if (!isMemory) {
    const parent = dirname(path);
    if (parent && parent !== '.') {
      mkdirSync(parent, { recursive: true, mode: 0o700 });
    }
    if (!existsSync(path)) {
      // Create with 0600 so the file is never world-readable, even briefly.
      const probe = new DatabaseSync(path, { open: true });
      probe.close();
      if (process.platform !== 'win32') chmodSync(path, 0o600);
    } else if (process.platform !== 'win32' && (statSync(path).mode & 0o777) !== 0o600) {
      chmodSync(path, 0o600);
    }
  }

  const db = new DatabaseSync(path, { timeout: 5000 });
  let closed = false;
  let refused = 0;

  const assertOpen = (): void => {
    if (closed) throw new StoreError('store is closed');
  };

  try {
    db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON;');
  } catch (err) {
    db.close();
    throw new StoreError(`failed to open store at ${path}: ${err instanceof Error ? err.message : String(err)}`);
  }

  const runMigrations = (): void => {
    const hasTable = db.prepare("SELECT count(*) n FROM sqlite_master WHERE type='table' AND name='schema_version'").get()?.n;
    if (!hasTable) {
      db.exec('CREATE TABLE schema_version(version INTEGER PRIMARY KEY, applied_at INTEGER NOT NULL) STRICT;');
    }
    const row = db.prepare('SELECT COALESCE(MAX(version), 0) v FROM schema_version').get();
    const current = Number(row?.v ?? 0);
    const latest = migrations[migrations.length - 1]?.version ?? 0;
    if (current > latest) {
      throw new MigrationError(`database schema version ${current} is newer than the latest known migration ${latest}; refusing to open`);
    }
    // A forward migration changes the user's only copy of their tasks, packs
    // and learning record. Take a verified snapshot first; if it cannot be
    // made, refuse the upgrade rather than migrate without a recovery copy.
    if (!isMemory && current > 0 && current < latest && options.preMigrationSnapshot !== false) {
      try {
        snapshotBeforeMigration(path, current);
      } catch (err) {
        throw new StoreError(
          `failed to snapshot store at ${path} before migrating schema v${current} to v${latest}: ` +
            `${err instanceof Error ? err.message : String(err)}; no migration ran. ` +
            `The recovery copy would be ${preMigrationSnapshotPath(path, current)}.`,
        );
      }
    }
    for (const migration of migrations) {
      if (migration.version <= current) continue;
      try {
        db.exec('BEGIN IMMEDIATE');
        db.exec(migration.sql);
        db.prepare('INSERT INTO schema_version(version, applied_at) VALUES (?, ?)').run(migration.version, now());
        db.exec('COMMIT');
      } catch (err) {
        try {
          db.exec('ROLLBACK');
        } catch {
          // no transaction active; the migration error below is the real failure
        }
        throw new MigrationError(`migration ${migration.version} failed: ${err instanceof Error ? err.message : String(err)}`);
      }
      db.exec(`PRAGMA user_version = ${migration.version};`);
    }

  };

  try {
    runMigrations();
  } catch (err) {
    db.close();
    throw err;
  }

  const withTransaction = <T,>(fn: () => T): T => {
    assertOpen();
    if (db.isTransaction) throw new StoreError('withTransaction: already in a transaction');
    db.exec('BEGIN IMMEDIATE');
    try {
      const value = fn();
      db.exec('COMMIT');
      return value;
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // transaction already gone; rethrow the original error
      }
      // A fenced refusal thrown inside the failed write transaction rolled
      // back with the refused write (its in-transaction stale-writer event
      // is discarded). Re-append that event — and count the refusal exactly
      // once — in a fresh transaction, so the durable audit trail survives
      // while the refused mutation itself never lands (M1-12; living
      // controller-recovery "Stale-writer refusal").
      if (err instanceof StaleTokenError && err.refusal) {
        const { taskId, owner, token, currentToken, scope, projectId } = err.refusal;
        refused += 1;
        try {
          db.exec('BEGIN IMMEDIATE');
          appendEventInternal({
            projectId: scope === 'leadership' ? (projectId ?? null) : taskProjectId(taskId),
            taskId: scope === 'leadership' ? null : taskId,
            kind: 'stale-writer',
            actor: owner,
            payload:
              scope === 'leadership'
                ? { attemptedToken: token, currentToken, scope: 'leadership' }
                : { attemptedToken: token, currentToken },
          });
          db.exec('COMMIT');
        } catch {
          try {
            db.exec('ROLLBACK');
          } catch {
            // original refusal below is the error that matters
          }
        }
      }
      throw err;
    }
  };

  const currentLeaseRow = (taskId: string): LeaseRow | null => {
    assertOpen();
    const row = db
      .prepare('SELECT * FROM leases WHERE task_id = ? AND expiry > ? ORDER BY token DESC LIMIT 1')
      .get(taskId, now()) as LeaseRow | undefined;
    return row ?? null;
  };

  /** The task's newest lease row (highest token), live or expired — the row
   * reconciliation and interruption key off (M1-12). */
  const newestLeaseRow = (taskId: string): LeaseRow | null => {
    const row = db
      .prepare('SELECT * FROM leases WHERE task_id = ? ORDER BY token DESC LIMIT 1')
      .get(taskId) as LeaseRow | undefined;
    return row ?? null;
  };

  const taskProjectId = (taskId: string): string | null => {
    const row = db.prepare('SELECT project_id FROM tasks WHERE id = ?').get(taskId) as { project_id: string } | undefined;
    return row?.project_id ?? null;
  };

  const appendEventInternal = (input: AppendEventInput): number => {
    const info = db
      .prepare('INSERT INTO events(project_id, task_id, kind, actor, payload_json, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(input.projectId ?? null, input.taskId ?? null, input.kind, input.actor, jsonOrNull(input.payload), now());
    return Number(info.lastInsertRowid);
  };

  /**
   * Transaction-local fencing: returns true when (owner, token) is the task's
   * current live lease. Must be called inside a write transaction so the
   * check and the mutation are one atomic unit (M1-12 store review note).
   */
  const isFenced = (taskId: string, owner: string, token: number): boolean => {
    const live = currentLeaseRow(taskId);
    return live !== null && live.owner === owner && live.token === token;
  };

  /** Count one refused fenced write and append its `stale-writer` event. */
  const recordRefusal = (taskId: string, owner: string, token: number): void => {
    refused += 1;
    const live = currentLeaseRow(taskId);
    appendEventInternal({
      projectId: taskProjectId(taskId),
      taskId,
      kind: 'stale-writer',
      actor: owner,
      payload: { attemptedToken: token, currentToken: live ? live.token : null },
    });
  };

  const leadershipLeaseRow = (projectId: string): LeadershipLeaseDbRow | null => {
    assertOpen();
    const row = db
      .prepare('SELECT * FROM leadership_leases WHERE project_id = ?')
      .get(projectId) as LeadershipLeaseDbRow | undefined;
    return row ?? null;
  };

  /** The project's live leadership row (holder set, unexpired), or `null`. */
  const liveLeadershipRow = (projectId: string): LeadershipLeaseDbRow | null => {
    const row = leadershipLeaseRow(projectId);
    return row !== null && row.holder !== null && row.expiry > now() ? row : null;
  };

  const isLeadershipFenced = (projectId: string, holder: string, token: number): boolean => {
    const live = liveLeadershipRow(projectId);
    return live !== null && live.holder === holder && live.token === token;
  };

  /** Count one refused leadership write and append its `stale-writer` event. */
  const recordLeadershipRefusal = (projectId: string, holder: string, token: number): void => {
    refused += 1;
    const row = leadershipLeaseRow(projectId);
    appendEventInternal({
      projectId,
      taskId: null,
      kind: 'stale-writer',
      actor: holder,
      payload: { attemptedToken: token, currentToken: row ? row.token : null, scope: 'leadership' },
    });
  };

  const requireLeadershipProject = (projectId: string): void => {
    if (!projectId) throw new StoreError('leadership: project_id is required (NOT NULL)');
  };

  const store: Store = {
    schemaVersion(): number {
      assertOpen();
      const row = db.prepare('SELECT COALESCE(MAX(version), 0) v FROM schema_version').get();
      return Number(row?.v ?? 0);
    },

    withTransaction,

    insertTask(row: TaskRow): void {
      assertOpen();
      if (!row.projectId) throw new StoreError('insertTask: project_id is required (NOT NULL)');
      const ts = now();
      // Migration 31 columns only when set, so a store pinned to an older schema still inserts.
      const withAgent = (row.agentId ?? null) !== null || (row.model ?? null) !== null;
      const agentCols = withAgent ? ', agent_id, model' : '';
      const agentVals = withAgent ? ', ?, ?' : '';
      const agentArgs: Array<string | null> = withAgent ? [row.agentId ?? null, row.model ?? null] : [];
      db.prepare(
        `INSERT INTO tasks(id, project_id, title, objective, source_requirement, scope_in, scope_out,
           acceptance_criteria, expected_tests, dependencies_json, selected_skills_json, status, branch,
           base_ref, cost_ceiling_json, attempt, created_at, updated_at, role, min_context, require_reasoning, retry_of, change_name, spec_item_id${agentCols})
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?${agentVals})`,
      ).run(
        row.id,
        row.projectId,
        row.title ?? null,
        row.objective ?? null,
        row.sourceRequirement ?? null,
        row.scopeIn ?? null,
        row.scopeOut ?? null,
        row.acceptanceCriteria ?? null,
        row.expectedTests ?? null,
        jsonOrNull(row.dependencies),
        jsonOrNull(row.selectedSkills),
        row.status,
        row.branch ?? null,
        row.baseRef ?? null,
        jsonOrNull(row.costCeiling),
        row.attempt ?? 0,
        row.createdAt ?? ts,
        row.updatedAt ?? ts,
        row.role ?? 'worker',
        row.minContext ?? null,
        row.requireReasoning === undefined || row.requireReasoning === null ? null : row.requireReasoning ? 1 : 0,
        row.retryOf ?? null,
        row.changeName ?? null,
        row.specItemId ?? null,
        ...agentArgs,
      );
    },

    getTask(id: string): TaskRow | null {
      assertOpen();
      const row = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id) as TaskDbRow | undefined;
      return row ? toTask(row) : null;
    },

    listTasks(projectId: string): TaskRow[] {
      assertOpen();
      const rows = db.prepare('SELECT * FROM tasks WHERE project_id = ? ORDER BY id').all(projectId) as unknown as TaskDbRow[];
      return rows.map(toTask);
    },

    updateTaskStatus(id: string, status: string): void {
      assertOpen();
      db.prepare('UPDATE tasks SET status = ?, updated_at = ? WHERE id = ?').run(status, now(), id);
    },

    recordTaskBaseRef(id: string, baseSha: string, options: { replace?: boolean } = {}): boolean {
      assertOpen();
      const changed = db
        .prepare(`UPDATE tasks SET base_ref = ?, updated_at = ? WHERE id = ?${options.replace === true ? '' : ' AND base_ref IS NULL'}`)
        .run(baseSha, now(), id);
      return Number(changed.changes) > 0;
    },

    addTaskDep(input: { projectId: string; taskId: string; dependsOnTaskId: string }): void {
      assertOpen();
      if (!input.projectId) throw new StoreError('addTaskDep: project_id is required (NOT NULL)');
      db.prepare('INSERT INTO task_deps(project_id, task_id, depends_on_task_id) VALUES (?, ?, ?)').run(
        input.projectId,
        input.taskId,
        input.dependsOnTaskId,
      );
    },

    updateTaskFields(id: string, fields: TaskFieldUpdate): void {
      assertOpen();
      const sets: string[] = ['updated_at = ?'];
      const params: Array<string | null> = [String(now())];
      const put = (column: string, value: string | null | undefined): void => {
        if (value === undefined) return;
        sets.push(`${column} = ?`);
        params.push(value);
      };
      put('title', fields.title);
      put('objective', fields.objective);
      put('acceptance_criteria', fields.acceptanceCriteria);
      put('role', fields.role);
      put('retry_of', fields.retryOf);
      put('change_name', fields.changeName);
      put('spec_item_id', fields.specItemId);
      put('agent_id', fields.agentId);
      put('model', fields.model);
      params.push(id);
      db.prepare(`UPDATE tasks SET ${sets.join(', ')} WHERE id = ?`).run(...params);
    },

    replaceTaskDeps(projectId: string, taskId: string, deps: readonly string[]): void {
      assertOpen();
      if (!projectId) throw new StoreError('replaceTaskDeps: project_id is required (NOT NULL)');
      const run = (): void => {
        db.prepare('DELETE FROM task_deps WHERE task_id = ?').run(taskId);
        const ins = db.prepare('INSERT INTO task_deps(project_id, task_id, depends_on_task_id) VALUES (?, ?, ?)');
        for (const dep of deps) ins.run(projectId, taskId, dep);
        db.prepare('UPDATE tasks SET dependencies_json = ?, updated_at = ? WHERE id = ?')
          .run(JSON.stringify([...deps]), now(), taskId);
      };
      if (db.isTransaction) run();
      else withTransaction(run);
    },

    deleteTask(id: string): void {
      assertOpen();
      const run = (): void => {
        db.prepare('DELETE FROM task_deps WHERE task_id = ? OR depends_on_task_id = ?').run(id, id);
        db.prepare('DELETE FROM tasks WHERE id = ?').run(id);
      };
      if (db.isTransaction) run();
      else withTransaction(run);
    },

    taskAttempts(taskId: string): number {
      assertOpen();
      const row = db.prepare('SELECT COUNT(*) v FROM attempts WHERE task_id = ?').get(taskId) as { v: number } | undefined;
      return Number(row?.v ?? 0);
    },

    acquireLease(input: AcquireLeaseInput): Lease | null {
      assertOpen();
      return withTransaction(() => {
        const live = currentLeaseRow(input.taskId);
        if (live) return null;
        // R-U02b (design §2, spec scenario "Disable racing the lease"):
        // the enabled check is re-read INSIDE the lease transaction, not
        // only at candidate-build time. The owner is `<provider>/<model>`
        // (possibly with an account suffix); a registered provider row
        // that is disabled refuses the lease here — no new work starts on
        // a disabled provider even if it was disabled after the build.
        // No row ⇒ ordinary evaluation (pre-registry behaviour, unchanged).
        const slash = input.owner.indexOf('/');
        if (slash > 0) {
          const prov = db.prepare('SELECT enabled FROM providers WHERE id = ?').get(input.owner.slice(0, slash)) as { enabled: number } | undefined;
          if (prov !== undefined && Number(prov.enabled) === 0) return null;
        }
        const projectId = taskProjectId(input.taskId);
        if (projectId === null) {
          // Let the FK on leases.task_id report the missing task precisely.
          db.prepare('INSERT INTO leases(task_id, project_id, owner, token, expiry, acquired_at, renewed_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
            input.taskId,
            '',
            input.owner,
            1,
            now() + input.ttlMs,
            now(),
            now(),
          );
          throw new StoreError(`acquireLease: task ${input.taskId} not found`);
        }
        const maxRow = db.prepare('SELECT COALESCE(MAX(token), 0) m FROM leases WHERE task_id = ?').get(input.taskId) as { m: number } | undefined;
        const token = Number(maxRow?.m ?? 0) + 1;
        const ts = now();
        const info = db
          .prepare('INSERT INTO leases(task_id, project_id, owner, token, expiry, acquired_at, renewed_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
          .run(input.taskId, projectId, input.owner, token, ts + input.ttlMs, ts, ts);
        const row = db.prepare('SELECT * FROM leases WHERE id = ?').get(Number(info.lastInsertRowid)) as LeaseRow | undefined;
        return row ? toLease(row) : null;
      });
    },

    renewLease(taskId: string, owner: string, token: number, ttlMs: number): Lease | null {
      assertOpen();
      return withTransaction(() => {
        const ts = now();
        const info = db
          .prepare('UPDATE leases SET expiry = ?, renewed_at = ? WHERE task_id = ? AND owner = ? AND token = ? AND expiry > ?')
          .run(ts + ttlMs, ts, taskId, owner, token, ts);
        if (info.changes === 0) return null;
        const row = currentLeaseRow(taskId);
        return row ? toLease(row) : null;
      });
    },

    releaseLease(taskId: string, owner: string, token: number): boolean {
      assertOpen();
      const run = (): boolean => {
        const ts = now();
        const info = db
          .prepare('UPDATE leases SET expiry = ? WHERE task_id = ? AND owner = ? AND token = ? AND expiry > ?')
          .run(ts, taskId, owner, token, ts);
        return info.changes > 0;
      };
      // Nested-safe: controller commands release the lease inside their own
      // transaction (R-N01 cancel/pause); join it instead of nesting.
      return db.isTransaction ? run() : withTransaction(run);
    },

    currentLease(taskId: string): Lease | null {
      assertOpen();
      const row = currentLeaseRow(taskId);
      return row ? toLease(row) : null;
    },

    assertFenced(taskId: string, owner: string, token: number): void {
      assertOpen();
      if (isFenced(taskId, owner, token)) return;
      const live = currentLeaseRow(taskId);
      const currentToken = live ? live.token : null;
      if (db.isTransaction) {
        // Inside the caller's write transaction (the M1-12 contract:
        // BEGIN IMMEDIATE; check lease; write). The refusal rides out on
        // the thrown error: the transaction rolls back (the refused
        // mutation never lands, and no in-transaction event survives),
        // and `withTransaction` re-appends the single `stale-writer`
        // event and increments the counter exactly once after rollback.
        const err = new StaleTokenError(
          `stale fencing token for task ${taskId}: attempted ${token}, current ${currentToken ?? 'none'}`,
        );
        err.refusal = { taskId, owner, token, currentToken };
        throw err;
      }
      // Standalone guard: persist the refusal durably in its own transaction
      // so it survives even though no write follows.
      withTransaction(() => recordRefusal(taskId, owner, token));
      throw new StaleTokenError(`stale fencing token for task ${taskId}: attempted ${token}, current ${currentToken ?? 'none'}`);
    },

    refusedWriteCount(): number {
      return refused;
    },

    saveCheckpoint(input: SaveCheckpointInput): StoredCheckpoint {
      assertOpen();
      // M1-12: the fence is checked inside this write transaction
      // (BEGIN IMMEDIATE; check lease; write), so a lease released or
      // superseded between a caller's earlier check and this write can never
      // land a checkpoint. A refusal throws inside the transaction: the
      // transaction rolls back (no checkpoint), and `withTransaction`
      // re-appends the `stale-writer` event and counts the refusal exactly
      // once after rollback.
      return withTransaction(() => {
        store.assertFenced(input.taskId, input.owner, input.token);
        const projectId = taskProjectId(input.taskId) ?? '';
        const info = db
          .prepare('INSERT INTO checkpoints(task_id, project_id, attempt, state_json, progress, evidence_ref, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
          .run(input.taskId, projectId, input.attempt, JSON.stringify(input.state), input.progress ?? null, input.evidenceRef ?? null, now());
        const row = db.prepare('SELECT * FROM checkpoints WHERE id = ?').get(Number(info.lastInsertRowid)) as CheckpointDbRow | undefined;
        if (!row) throw new StoreError('saveCheckpoint: inserted row not found');
        return toCheckpoint(row);
      });
    },

    recordAttempt(input: RecordAttemptInput): number {
      assertOpen();
      return withTransaction(() => {
        store.assertFenced(input.taskId, input.owner, input.token);
        const projectId = taskProjectId(input.taskId) ?? '';
        const startTicks = input.startTicks === undefined || input.startTicks === null ? null : Number(input.startTicks);
        const info = db
          .prepare(
            'INSERT INTO attempts(task_id, project_id, owner, token, attempt, pid, start_ticks, boot_id, recorded_at, agent_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          )
          .run(
            input.taskId, projectId, input.owner, input.token, input.attempt,
            input.pid ?? null, startTicks, input.bootId ?? null, now(),
            typeof input.agentId === 'string' && input.agentId.trim() !== '' ? input.agentId : null,
          );
        return Number(info.lastInsertRowid);
      });
    },

    openAttempt(taskId: string): StoredAttempt | null {
      assertOpen();
      const live = currentLeaseRow(taskId);
      if (!live) return null;
      const row = db
        .prepare('SELECT * FROM attempts WHERE task_id = ? AND token = ?')
        .get(taskId, live.token) as AttemptDbRow | undefined;
      if (row) return toAttempt(row);
      // Live lease with no attempt row (legacy, pre-migration-3): surface it
      // with null identity so reconciliation treats it as ambiguous.
      return {
        id: 0, taskId, projectId: live.project_id, owner: live.owner, token: live.token,
        attempt: 0, pid: null, startTicks: null, bootId: null, recordedAt: live.acquired_at, agentId: null,
      };
    },

    listOpenAttempts(): StoredAttempt[] {
      assertOpen();
      const rows = db
        .prepare(
          `SELECT t.id, t.project_id, t.status FROM tasks t
           WHERE t.status IN ('leased', 'running')
           ORDER BY t.id`,
        )
        .all() as unknown as { id: string; project_id: string; status: string }[];
      const out: StoredAttempt[] = [];
      for (const row of rows) {
        const lease = newestLeaseRow(row.id);
        if (!lease) continue;
        const att = db
          .prepare('SELECT * FROM attempts WHERE task_id = ? AND token = ?')
          .get(row.id, lease.token) as AttemptDbRow | undefined;
        if (att) {
          out.push(toAttempt(att));
        } else {
          out.push({
            id: 0, taskId: row.id, projectId: lease.project_id, owner: lease.owner,
            token: lease.token, attempt: 0, pid: null, startTicks: null, bootId: null,
            recordedAt: lease.acquired_at, agentId: null,
          });
        }
      }
      return out;
    },

    interruptAttempt(input: InterruptAttemptInput): boolean {
      assertOpen();
      return withTransaction(() => {
        // Idempotent: only the exact live lease can be interrupted, once.
        // A task already reconciled (lease released / task back to ready) or
        // already re-leased under a newer token is left untouched.
        const live = currentLeaseRow(input.taskId);
        if (!live || live.owner !== input.owner || live.token !== input.token) return false;
        const task = db.prepare('SELECT status, project_id FROM tasks WHERE id = ?').get(input.taskId) as
          | { status: string; project_id: string }
          | undefined;
        if (!task) return false;
        if (task.status !== 'leased' && task.status !== 'running') return false;
        const ts = now();
        db.prepare('UPDATE leases SET expiry = ? WHERE task_id = ? AND owner = ? AND token = ? AND expiry > ?')
          .run(ts, input.taskId, input.owner, input.token, ts);
        db.prepare('UPDATE tasks SET status = ?, updated_at = ? WHERE id = ?').run('ready', ts, input.taskId);
        appendEventInternal({
          projectId: task.project_id,
          taskId: input.taskId,
          kind: 'attempt-interrupted',
          actor: 'scheduler',
          payload: { token: input.token, owner: input.owner, reason: input.reason, outcome: input.outcome ?? input.reason },
        });
        return true;
      });
    },

    latestCheckpoint(taskId: string): StoredCheckpoint | null {
      assertOpen();
      const row = db.prepare('SELECT * FROM checkpoints WHERE task_id = ? ORDER BY id DESC LIMIT 1').get(taskId) as CheckpointDbRow | undefined;
      return row ? toCheckpoint(row) : null;
    },

    insertReview(input: InsertReviewInput): StoredReview {
      assertOpen();
      if (!input.projectId) throw new StoreError('insertReview: project_id is required (NOT NULL)');
      const insert = (): StoredReview => {
        const info = db
          .prepare('INSERT INTO reviews(task_id, project_id, reviewer, verdict, notes, created_at) VALUES (?, ?, ?, ?, ?, ?)')
          .run(input.taskId, input.projectId, input.reviewer ?? null, input.verdict ?? null, input.notes ?? null, now());
        const row = db.prepare('SELECT reviews.*, (SELECT head_sha FROM review_pins WHERE review_id = reviews.id) AS head_sha FROM reviews WHERE id = ?').get(Number(info.lastInsertRowid)) as ReviewDbRow | undefined;
        if (!row) throw new StoreError('insertReview: inserted row not found');
        return toReview(row);
      };
      // Join a caller transaction when one is open (completeTask inserts the
      // queued row in the same transaction as the status change).
      if (db.isTransaction) return insert();
      return withTransaction(insert);
    },

    getReview(id: number): StoredReview | null {
      assertOpen();
      const row = db.prepare('SELECT reviews.*, (SELECT head_sha FROM review_pins WHERE review_id = reviews.id) AS head_sha FROM reviews WHERE id = ?').get(id) as ReviewDbRow | undefined;
      return row ? toReview(row) : null;
    },

    latestReviewForTask(taskId: string): StoredReview | null {
      assertOpen();
      const row = db.prepare('SELECT reviews.*, (SELECT head_sha FROM review_pins WHERE review_id = reviews.id) AS head_sha FROM reviews WHERE task_id = ? ORDER BY id DESC LIMIT 1').get(taskId) as ReviewDbRow | undefined;
      return row ? toReview(row) : null;
    },

    listReviews(projectId?: string): StoredReview[] {
      assertOpen();
      const rows = (
        projectId === undefined
          ? db.prepare('SELECT reviews.*, (SELECT head_sha FROM review_pins WHERE review_id = reviews.id) AS head_sha FROM reviews ORDER BY id').all()
          : db.prepare('SELECT reviews.*, (SELECT head_sha FROM review_pins WHERE review_id = reviews.id) AS head_sha FROM reviews WHERE project_id = ? ORDER BY id').all(projectId)
      ) as unknown as ReviewDbRow[];
      return rows.map(toReview);
    },

    setReviewVerdict(id: number, verdict: string, reviewer?: string | null, notes?: string | null): StoredReview | null {
      assertOpen();
      const apply = (): StoredReview | null => {
        const info = db.prepare('UPDATE reviews SET verdict = ?, reviewer = ?, notes = ? WHERE id = ?').run(verdict, reviewer ?? null, notes ?? null, id);
        if (info.changes === 0) return null;
        const row = db.prepare('SELECT reviews.*, (SELECT head_sha FROM review_pins WHERE review_id = reviews.id) AS head_sha FROM reviews WHERE id = ?').get(id) as ReviewDbRow | undefined;
        return row ? toReview(row) : null;
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    incrementAttempt(taskId: string): number {
      assertOpen();
      const bump = (): number => {
        const info = db.prepare('UPDATE tasks SET attempt = attempt + 1, updated_at = ? WHERE id = ?').run(now(), taskId);
        if (info.changes === 0) throw new StoreError(`incrementAttempt: task ${taskId} not found`);
        const row = db.prepare('SELECT attempt FROM tasks WHERE id = ?').get(taskId) as { attempt: number } | undefined;
        if (!row) throw new StoreError(`incrementAttempt: task ${taskId} not found`);
        return Number(row.attempt);
      };
      if (db.isTransaction) return bump();
      return withTransaction(bump);
    },

    listExpiredLeases(filter: ExpiredLeasesFilter = {}): Lease[] {
      assertOpen();
      const at = filter.now ?? now();
      // Per task, only its newest-token row decides expiry: a superseded
      // older token is history even when expired (its task now holds a
      // newer lease). Rows whose task moved on are still returned here;
      // callers key off current task status.
      const rows = (
        filter.projectId === undefined
          ? db
              .prepare(
                'SELECT * FROM leases WHERE expiry <= ? AND token = (SELECT MAX(token) FROM leases m WHERE m.task_id = leases.task_id) ORDER BY expiry, id',
              )
              .all(at)
          : db
              .prepare(
                'SELECT * FROM leases WHERE project_id = ? AND expiry <= ? AND token = (SELECT MAX(token) FROM leases m WHERE m.task_id = leases.task_id) ORDER BY expiry, id',
              )
              .all(filter.projectId, at)
      ) as unknown as LeaseRow[];
      return rows.map(toLease);
    },

    addUiSession(idHash: string, createdAt?: number): void {
      assertOpen();
      if (!UI_SESSION_HASH_RE.test(idHash)) {
        throw new StoreError('addUiSession: id_hash must be a 64-character lowercase hex SHA-256 hash');
      }
      const add = (): void => {
        db.prepare('INSERT OR IGNORE INTO ui_sessions(id_hash, created_at) VALUES (?, ?)').run(idHash, createdAt ?? now());
      };
      if (db.isTransaction) {
        add();
        return;
      }
      withTransaction(add);
    },

    hasUiSession(idHash: string): boolean {
      assertOpen();
      const row = db.prepare('SELECT 1 FROM ui_sessions WHERE id_hash = ?').get(idHash);
      return row !== undefined;
    },

    addProject(input: AddProjectInput): StoredProject {
      assertOpen();
      if (!input.id || !input.id.trim()) throw new StoreError('addProject: id is required');
      if (!input.repositoryPath || !input.repositoryPath.trim()) {
        throw new StoreError('addProject: repositoryPath is required');
      }
      if (!isAbsolute(input.repositoryPath)) {
        throw new StoreError('addProject: repositoryPath must be an absolute path');
      }
      if (!input.targetBranch || !input.targetBranch.trim()) {
        throw new StoreError('addProject: targetBranch is required');
      }
      const apply = (): StoredProject => {
        const existing = db.prepare('SELECT id FROM projects WHERE id = ?').get(input.id);
        if (existing !== undefined) {
          throw new StoreError(`addProject: duplicate project id "${input.id}" already exists`);
        }
        const ts = now();
        db.prepare('INSERT INTO projects(id, repository_path, target_branch, created_at, auto_integrate) VALUES (?, ?, ?, ?, ?)').run(
          input.id,
          input.repositoryPath,
          input.targetBranch,
          ts,
          input.autoIntegrate === true ? 1 : 0,
        );
        return { id: input.id, repositoryPath: input.repositoryPath, targetBranch: input.targetBranch, createdAt: ts };
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    getProject(id: string): StoredProject | null {
      assertOpen();
      const row = db
        .prepare('SELECT id, repository_path, target_branch, created_at FROM projects WHERE id = ?')
        .get(id) as ProjectDbRow | undefined;
      return row ? toProject(row) : null;
    },

    listProjects(): StoredProject[] {
      assertOpen();
      const rows = db
        .prepare('SELECT id, repository_path, target_branch, created_at FROM projects ORDER BY id')
        .all() as unknown as ProjectDbRow[];
      return rows.map(toProject);
    },

    getPonytailLevel(projectId: string): string {
      assertOpen();
      const row = db.prepare('SELECT ponytail_level AS level FROM projects WHERE id = ?').get(projectId) as { level: string } | undefined;
      return row?.level ?? 'full';
    },

    setPonytailLevel(projectId: string, level: string): void {
      assertOpen();
      db.prepare('UPDATE projects SET ponytail_level = ? WHERE id = ?').run(level, projectId);
    },

    setReviewHeadSha(id: number, sha: string): void {
      assertOpen();
      db.prepare('INSERT OR REPLACE INTO review_pins(review_id, head_sha) VALUES (?, ?)').run(id, sha);
    },

    getAutoIntegrate(projectId: string): boolean {
      assertOpen();
      const row = db.prepare('SELECT auto_integrate AS a FROM projects WHERE id = ?').get(projectId) as { a: number } | undefined;
      return (row?.a ?? 0) > 0;
    },

    setAutoIntegrate(projectId: string, enabled: boolean): void {
      assertOpen();
      db.prepare('UPDATE projects SET auto_integrate = ? WHERE id = ?').run(enabled ? 1 : 0, projectId);
    },

    getTrainingConsent(projectId: string): boolean {
      assertOpen();
      const row = db.prepare('SELECT training_consent AS c FROM projects WHERE id = ?').get(projectId) as { c: number } | undefined;
      return row?.c === 1;
    },

    setTrainingConsent(projectId: string, allowed: boolean): void {
      assertOpen();
      db.prepare('UPDATE projects SET training_consent = ? WHERE id = ?').run(allowed ? 1 : 0, projectId);
    },

    getProjectChecks(projectId: string): ProjectChecksState {
      assertOpen();
      const row = db.prepare('SELECT checks_json, checks_confirmed_at, checks_timeout_ms, ai_review FROM projects WHERE id = ?').get(projectId) as { checks_json: string; checks_confirmed_at: number | null; checks_timeout_ms: number; ai_review: number } | undefined;
      if (!row) return { checks: [], confirmedAt: null, timeoutMs: 600000, aiReview: false };
      return {
        checks: JSON.parse(row.checks_json) as ProjectCheck[],
        confirmedAt: row.checks_confirmed_at ?? null,
        timeoutMs: row.checks_timeout_ms,
        aiReview: row.ai_review === 1,
      };
    },

    setProjectChecks(projectId: string, input: ProjectChecksInput, now: number): void {
      assertOpen();
      const row = db.prepare('SELECT checks_json, checks_confirmed_at FROM projects WHERE id = ?').get(projectId) as { checks_json: string; checks_confirmed_at: number | null } | undefined;
      if (!row) return;
      const changed = JSON.stringify(input.checks) !== row.checks_json;
      const confirmedAt = input.checks.length === 0 ? null : changed ? now : row.checks_confirmed_at;
      db.prepare('UPDATE projects SET checks_json = ?, checks_confirmed_at = ?, checks_timeout_ms = ?, ai_review = ? WHERE id = ?').run(
        JSON.stringify(input.checks),
        confirmedAt,
        input.timeoutMs,
        input.aiReview ? 1 : 0,
        projectId,
      );
    },

    removeProject(id: string): boolean {
      assertOpen();
      const apply = (): boolean => {
        const info = db.prepare('DELETE FROM projects WHERE id = ?').run(id);
        return info.changes > 0;
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    addPairingCode(codeHash: string, expiresAt: number, createdAt?: number): void {
      assertOpen();
      if (!UI_SESSION_HASH_RE.test(codeHash)) {
        throw new StoreError('addPairingCode: code_hash must be a 64-character lowercase hex SHA-256 hash');
      }
      if (!Number.isFinite(expiresAt)) throw new StoreError('addPairingCode: expires_at must be a finite epoch-ms number');
      const apply = (): void => {
        db.prepare('INSERT OR IGNORE INTO pairing_codes(code_hash, created_at, expires_at) VALUES (?, ?, ?)').run(codeHash, createdAt ?? now(), expiresAt);
      };
      if (db.isTransaction) apply();
      else withTransaction(apply);
    },

    getPairingCode(codeHash: string): StoredPairingCode | null {
      assertOpen();
      if (!UI_SESSION_HASH_RE.test(codeHash)) return null;
      const row = db.prepare('SELECT * FROM pairing_codes WHERE code_hash = ?').get(codeHash) as PairingCodeDbRow | undefined;
      return row ? toPairingCode(row) : null;
    },

    consumePairingCode(codeHash: string): StoredPairingCode | null {
      assertOpen();
      if (!UI_SESSION_HASH_RE.test(codeHash)) return null;
      const apply = (): StoredPairingCode | null => {
        const row = db.prepare('SELECT * FROM pairing_codes WHERE code_hash = ?').get(codeHash) as PairingCodeDbRow | undefined;
        if (!row) return null;
        db.prepare('DELETE FROM pairing_codes WHERE code_hash = ?').run(codeHash);
        return toPairingCode(row);
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    addRemoteSession(idHash: string, input: AddRemoteSessionInput): void {
      assertOpen();
      if (!UI_SESSION_HASH_RE.test(idHash)) {
        throw new StoreError('addRemoteSession: id_hash must be a 64-character lowercase hex SHA-256 hash');
      }
      if (!Number.isFinite(input.expiresAt)) throw new StoreError('addRemoteSession: expires_at must be a finite epoch-ms number');
      const apply = (): void => {
        db.prepare('INSERT OR REPLACE INTO remote_sessions(id_hash, created_at, expires_at, scopes_json) VALUES (?, ?, ?, ?)').run(
          idHash,
          input.createdAt ?? now(),
          input.expiresAt,
          JSON.stringify([...input.scopes]),
        );
      };
      if (db.isTransaction) apply();
      else withTransaction(apply);
    },

    getRemoteSession(idHash: string): StoredRemoteSession | null {
      assertOpen();
      if (!UI_SESSION_HASH_RE.test(idHash)) return null;
      const row = db.prepare('SELECT * FROM remote_sessions WHERE id_hash = ?').get(idHash) as RemoteSessionDbRow | undefined;
      return row ? toRemoteSession(row) : null;
    },

    listRemoteSessions(): StoredRemoteSession[] {
      assertOpen();
      const rows = db.prepare('SELECT * FROM remote_sessions ORDER BY created_at, id_hash').all() as unknown as RemoteSessionDbRow[];
      return rows.map(toRemoteSession);
    },

    deleteRemoteSession(idHash: string): boolean {
      assertOpen();
      if (!UI_SESSION_HASH_RE.test(idHash)) return false;
      const apply = (): boolean => {
        const info = db.prepare('DELETE FROM remote_sessions WHERE id_hash = ?').run(idHash);
        return info.changes > 0;
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    deleteAllRemoteSessions(): number {
      assertOpen();
      const apply = (): number => {
        const info = db.prepare('DELETE FROM remote_sessions').run();
        return Number(info.changes);
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    setRemoteSessionPasskey(idHash: string, passkeyJson: string | null): boolean {
      assertOpen();
      if (!UI_SESSION_HASH_RE.test(idHash)) return false;
      const apply = (): boolean => db.prepare('UPDATE remote_sessions SET passkey_json = ? WHERE id_hash = ?').run(passkeyJson, idHash).changes > 0;
      return db.isTransaction ? apply() : withTransaction(apply);
    },

    setRemoteSessionPush(idHash: string, pushJson: string | null): boolean {
      assertOpen();
      if (!UI_SESSION_HASH_RE.test(idHash)) return false;
      const apply = (): boolean => db.prepare('UPDATE remote_sessions SET push_json = ? WHERE id_hash = ?').run(pushJson, idHash).changes > 0;
      return db.isTransaction ? apply() : withTransaction(apply);
    },

    webPushKeys(create: () => { publicKey: string; privateJwk: string }): { publicKey: string; privateJwk: string } {
      assertOpen();
      const apply = (): { publicKey: string; privateJwk: string } => {
        const row = db.prepare('SELECT public_key, private_jwk FROM web_push_keys WHERE id = 1').get() as { public_key: string; private_jwk: string } | undefined;
        if (row) return { publicKey: row.public_key, privateJwk: row.private_jwk };
        const made = create();
        db.prepare('INSERT INTO web_push_keys(id, public_key, private_jwk) VALUES (1, ?, ?)').run(made.publicKey, made.privateJwk);
        return made;
      };
      return db.isTransaction ? apply() : withTransaction(apply);
    },

    upsertAccount(input: UpsertAccountInput): void {
      assertOpen();
      if (!input.id || !input.id.trim()) throw new StoreError('upsertAccount: id is required');
      if (!input.provider || !input.provider.trim()) throw new StoreError('upsertAccount: provider is required');
      const upsert = (): void => {
        db.prepare(
          `INSERT INTO accounts(id, provider, signed_in, signed_in_at) VALUES (?, ?, 0, NULL)
           ON CONFLICT(id) DO UPDATE SET provider = excluded.provider`,
        ).run(input.id, input.provider);
      };
      if (db.isTransaction) { upsert(); return; }
      withTransaction(upsert);
    },

    getAccount(id: string): StoredAccount | null {
      assertOpen();
      const row = db.prepare('SELECT * FROM accounts WHERE id = ?').get(id) as AccountDbRow | undefined;
      return row ? toAccount(row) : null;
    },

    listAccounts(provider?: string): StoredAccount[] {
      assertOpen();
      const rows = (
        provider === undefined
          ? db.prepare('SELECT * FROM accounts ORDER BY id').all()
          : db.prepare('SELECT * FROM accounts WHERE provider = ? ORDER BY id').all(provider)
      ) as unknown as AccountDbRow[];
      return rows.map(toAccount);
    },

    setSignedIn(id: string, signedIn: boolean, at?: number): void {
      assertOpen();
      const apply = (): void => {
        const info = db
          .prepare('UPDATE accounts SET signed_in = ?, signed_in_at = ? WHERE id = ?')
          .run(signedIn ? 1 : 0, signedIn ? (at ?? now()) : null, id);
        if (info.changes === 0) throw new StoreError(`setSignedIn: account ${id} not found`);
      };
      if (db.isTransaction) { apply(); return; }
      withTransaction(apply);
    },

    setLimitPause(input: SetLimitPauseInput): void {
      assertOpen();
      if (!input.resetSource || !input.resetSource.trim()) throw new StoreError('setLimitPause: reset_source is required');
      if (!Number.isFinite(input.pausedUntil)) throw new StoreError('setLimitPause: paused_until must be a finite epoch-ms number');
      const apply = (): void => {
        db.prepare(
          `INSERT INTO limit_pauses(account_id, paused_until, reset_source) VALUES (?, ?, ?)
           ON CONFLICT(account_id) DO UPDATE SET paused_until = excluded.paused_until, reset_source = excluded.reset_source`,
        ).run(input.accountId, input.pausedUntil, input.resetSource);
      };
      if (db.isTransaction) { apply(); return; }
      withTransaction(apply);
    },

    getLimitPause(accountId: string): StoredLimitPause | null {
      assertOpen();
      const row = db.prepare('SELECT * FROM limit_pauses WHERE account_id = ?').get(accountId) as LimitPauseDbRow | undefined;
      return row ? toLimitPause(row) : null;
    },

    clearLimitPause(accountId: string): boolean {
      assertOpen();
      const apply = (): boolean => {
        const info = db.prepare('DELETE FROM limit_pauses WHERE account_id = ?').run(accountId);
        return info.changes > 0;
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    // --- R-U02b provider/agent registry (migration 18) ---

    insertProvider(input: InsertProviderInput): StoredProviderRecord {
      assertOpen();
      if (!input.id || !input.id.trim()) throw new StoreError('insertProvider: id is required');
      const apply = (): StoredProviderRecord => {
        const existing = db.prepare('SELECT id FROM providers WHERE id = ?').get(input.id);
        if (existing !== undefined) {
          throw new StoreError(`insertProvider: duplicate provider id "${input.id}" already exists`);
        }
        const ts = now();
        db.prepare(
          `INSERT INTO providers(id, kind, display_name, base_url, key_id, key_origin, attested_origin, enabled, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).run(
          input.id, input.kind, input.displayName ?? null, input.baseUrl ?? null,
          input.keyId ?? null, input.keyOrigin ?? null, input.attestedOrigin ?? null, input.enabled === false ? 0 : 1, ts, ts,
        );
        const row = db.prepare('SELECT * FROM providers WHERE id = ?').get(input.id) as unknown as ProviderDbRow;
        return toProviderRecord(row);
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    getProvider(id: string): StoredProviderRecord | null {
      assertOpen();
      const row = db.prepare('SELECT * FROM providers WHERE id = ?').get(id) as ProviderDbRow | undefined;
      return row ? toProviderRecord(row) : null;
    },

    listProviders(filter?: { enabled?: RegistryEnabledFilter }): StoredProviderRecord[] {
      assertOpen();
      const enabled = filter?.enabled ?? 'any';
      const rows = (enabled === 'any'
        ? db.prepare('SELECT * FROM providers ORDER BY id').all()
        : db.prepare('SELECT * FROM providers WHERE enabled = ? ORDER BY id').all(enabled ? 1 : 0)) as unknown as ProviderDbRow[];
      return rows.map(toProviderRecord);
    },

    updateProvider(id: string, input: ProviderRecordUpdate): StoredProviderRecord {
      assertOpen();
      const apply = (): StoredProviderRecord => {
        const existing = db.prepare('SELECT * FROM providers WHERE id = ?').get(id) as ProviderDbRow | undefined;
        if (!existing) throw new StoreError(`updateProvider: unknown provider "${id}"`);
        const sets: string[] = [];
        const values: SQLInputValue[] = [];
        if (input.kind !== undefined) { sets.push('kind = ?'); values.push(input.kind); }
        if (input.displayName !== undefined) { sets.push('display_name = ?'); values.push(input.displayName); }
        if (input.baseUrl !== undefined) { sets.push('base_url = ?'); values.push(input.baseUrl); }
        if (input.keyId !== undefined) { sets.push('key_id = ?'); values.push(input.keyId); }
        if (input.keyOrigin !== undefined) { sets.push('key_origin = ?'); values.push(input.keyOrigin); }
        if (input.attestedOrigin !== undefined) { sets.push('attested_origin = ?'); values.push(input.attestedOrigin); }
        sets.push('updated_at = ?');
        values.push(now());
        db.prepare(`UPDATE providers SET ${sets.join(', ')} WHERE id = ?`).run(...values, id);
        const row = db.prepare('SELECT * FROM providers WHERE id = ?').get(id) as unknown as ProviderDbRow;
        return toProviderRecord(row);
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    setProviderEnabled(id: string, enabled: boolean): StoredProviderRecord {
      assertOpen();
      const apply = (): StoredProviderRecord => {
        const info = db.prepare('UPDATE providers SET enabled = ?, updated_at = ? WHERE id = ?').run(enabled ? 1 : 0, now(), id);
        if (info.changes === 0) throw new StoreError(`setProviderEnabled: unknown provider "${id}"`);
        const row = db.prepare('SELECT * FROM providers WHERE id = ?').get(id) as unknown as ProviderDbRow;
        return toProviderRecord(row);
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    deleteProvider(id: string): boolean {
      assertOpen();
      const apply = (): boolean => {
        // Declared models belong to the provider; without this the FK refuses the delete (ACT-25).
        db.prepare('DELETE FROM provider_custom_models WHERE provider_id = ?').run(id);
        const info = db.prepare('DELETE FROM providers WHERE id = ?').run(id);
        return info.changes > 0;
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    providerReferenceCount(providerId: string): ProviderReferenceCounts {
      assertOpen();
      const count = (sql: string, ...args: SQLInputValue[]): number => {
        const row = db.prepare(sql).get(...args) as { n: number } | undefined;
        return Number(row?.n ?? 0);
      };
      const accounts = count('SELECT COUNT(*) AS n FROM accounts WHERE provider = ?', providerId);
      const overlay = count('SELECT COUNT(*) AS n FROM overlay WHERE provider = ?', providerId);
      const vaultKeys = count('SELECT COUNT(*) AS n FROM vault_keys WHERE provider = ?', providerId);
      // Live leases own the task as `<provider>/<model>`; the prefix match
      // is on the owner string (the same shape the scheduler reads).
      const leasedTasks = count(
        "SELECT COUNT(*) AS n FROM leases WHERE expiry > ? AND owner LIKE ?",
        now(), `${providerId}/%`,
      );
      return { accounts, overlay, vaultKeys, leasedTasks, total: accounts + overlay + vaultKeys + leasedTasks };
    },

    reassignProviderReferences(fromId: string, toId: string): void {
      assertOpen();
      const apply = (): void => {
        db.prepare('UPDATE accounts SET provider = ? WHERE provider = ?').run(toId, fromId);
        db.prepare('UPDATE overlay SET provider = ? WHERE provider = ?').run(toId, fromId);
        // Vault keys NEVER move: a key is bound to its registered origin;
        // keys naming the deleted provider become unusable until re-registered.
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    runningOnDisabledCount(): Record<string, number> {
      assertOpen();
      const rows = db.prepare(
        `SELECT p.id AS provider_id, COUNT(*) AS n
           FROM leases l JOIN providers p ON p.id = substr(l.owner, 1, instr(l.owner, '/') - 1)
          WHERE p.enabled = 0 AND l.expiry > ? AND instr(l.owner, '/') > 0
          GROUP BY p.id`,
      ).all(now()) as unknown as Array<{ provider_id: string; n: number }>;
      const out: Record<string, number> = {};
      for (const r of rows) out[r.provider_id] = Number(r.n);
      return out;
    },

    setCustomModels(providerId: string, models: readonly string[]): StoredCustomModel[] {
      assertOpen();
      const apply = (): StoredCustomModel[] => {
        const existing = db.prepare('SELECT id FROM providers WHERE id = ?').get(providerId);
        if (existing === undefined) throw new StoreError(`setCustomModels: unknown provider "${providerId}"`);
        db.prepare('DELETE FROM provider_custom_models WHERE provider_id = ?').run(providerId);
        const insert = db.prepare('INSERT INTO provider_custom_models(provider_id, model) VALUES (?, ?)');
        const seen = new Set<string>();
        for (const model of models) {
          if (typeof model !== 'string' || model.trim() === '' || seen.has(model)) continue;
          seen.add(model);
          insert.run(providerId, model);
        }
        const rows = db.prepare('SELECT provider_id, model FROM provider_custom_models WHERE provider_id = ? ORDER BY model').all(providerId) as unknown as Array<{ provider_id: string; model: string }>;
        return rows.map((r) => ({ providerId: r.provider_id, model: r.model }));
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    listCustomModels(providerId: string): StoredCustomModel[] {
      assertOpen();
      const rows = db.prepare('SELECT provider_id, model FROM provider_custom_models WHERE provider_id = ? ORDER BY model').all(providerId) as unknown as Array<{ provider_id: string; model: string }>;
      return rows.map((r) => ({ providerId: r.provider_id, model: r.model }));
    },

    agentLeasedCount(agentId: string): number {
      assertOpen();
      // A live attempt record names the agent that ran it; the current
      // lease's attempt row (same task+token, recorded at launch) is the
      // "currently leased to an agent" surface. Tasks leased but not yet
      // launched have no attempt row and are not counted here — the
      // dispatch-time disabled check is the authority for those.
      const row = db.prepare(
        `SELECT COUNT(*) AS n FROM attempts a
           JOIN leases l ON l.task_id = a.task_id AND l.token = a.token AND l.owner = a.owner
          WHERE a.agent_id = ? AND l.expiry > ?`,
      ).get(agentId, now()) as { n: number } | undefined;
      return Number(row?.n ?? 0);
    },

    insertAgent(input: InsertAgentInput): StoredAgentRecord {
      assertOpen();
      if (!input.id || !input.id.trim()) throw new StoreError('insertAgent: id is required');
      const apply = (): StoredAgentRecord => {
        const existing = db.prepare('SELECT id FROM agents WHERE id = ?').get(input.id);
        if (existing !== undefined) {
          throw new StoreError(`insertAgent: duplicate agent id "${input.id}" already exists`);
        }
        const ts = now();
        db.prepare(
          `INSERT INTO agents(id, kind, display_name, command_json, sandbox_level, enabled, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        ).run(
          input.id, input.kind, input.displayName ?? null,
          input.command == null ? null : JSON.stringify(input.command),
          input.sandboxLevel ?? null, input.enabled === false ? 0 : 1, ts, ts,
        );
        const row = db.prepare('SELECT * FROM agents WHERE id = ?').get(input.id) as unknown as AgentDbRow;
        return toAgentRecord(row);
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    getAgent(id: string): StoredAgentRecord | null {
      assertOpen();
      const row = db.prepare('SELECT * FROM agents WHERE id = ?').get(id) as AgentDbRow | undefined;
      return row ? toAgentRecord(row) : null;
    },

    listAgents(filter?: { enabled?: RegistryEnabledFilter }): StoredAgentRecord[] {
      assertOpen();
      const enabled = filter?.enabled ?? 'any';
      const rows = (enabled === 'any'
        ? db.prepare('SELECT * FROM agents ORDER BY id').all()
        : db.prepare('SELECT * FROM agents WHERE enabled = ? ORDER BY id').all(enabled ? 1 : 0)) as unknown as AgentDbRow[];
      return rows.map(toAgentRecord);
    },

    updateAgent(id: string, input: AgentRecordUpdate): StoredAgentRecord {
      assertOpen();
      const apply = (): StoredAgentRecord => {
        const existing = db.prepare('SELECT * FROM agents WHERE id = ?').get(id) as AgentDbRow | undefined;
        if (!existing) throw new StoreError(`updateAgent: unknown agent "${id}"`);
        const sets: string[] = [];
        const values: SQLInputValue[] = [];
        if (input.displayName !== undefined) { sets.push('display_name = ?'); values.push(input.displayName); }
        if (input.command !== undefined) {
          sets.push('command_json = ?');
          values.push(input.command == null ? null : JSON.stringify(input.command));
        }
        if (input.sandboxLevel !== undefined) { sets.push('sandbox_level = ?'); values.push(input.sandboxLevel); }
        sets.push('updated_at = ?');
        values.push(now());
        db.prepare(`UPDATE agents SET ${sets.join(', ')} WHERE id = ?`).run(...values, id);
        const row = db.prepare('SELECT * FROM agents WHERE id = ?').get(id) as unknown as AgentDbRow;
        return toAgentRecord(row);
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    setAgentEnabled(id: string, enabled: boolean): StoredAgentRecord {
      assertOpen();
      const apply = (): StoredAgentRecord => {
        const info = db.prepare('UPDATE agents SET enabled = ?, updated_at = ? WHERE id = ?').run(enabled ? 1 : 0, now(), id);
        if (info.changes === 0) throw new StoreError(`setAgentEnabled: unknown agent "${id}"`);
        const row = db.prepare('SELECT * FROM agents WHERE id = ?').get(id) as unknown as AgentDbRow;
        return toAgentRecord(row);
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    deleteAgent(id: string): boolean {
      assertOpen();
      const apply = (): boolean => {
        const info = db.prepare('DELETE FROM agents WHERE id = ?').run(id);
        return info.changes > 0;
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    seedDiscoveredAgents(candidates: readonly InsertAgentInput[]): string[] {
      assertOpen();
      const apply = (): string[] => {
        const seeded: string[] = [];
        const ts = now();
        const exists = db.prepare('SELECT id FROM agents WHERE id = ?');
        const insert = db.prepare(
          `INSERT INTO agents(id, kind, display_name, command_json, sandbox_level, enabled, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        );
        for (const c of candidates) {
          if (!c.id || !c.id.trim()) continue;
          if (exists.get(c.id) !== undefined) continue;
          insert.run(
            c.id, c.kind, c.displayName ?? null,
            c.command == null ? null : JSON.stringify(c.command),
            c.sandboxLevel ?? null, c.enabled === false ? 0 : 1, ts, ts,
          );
          seeded.push(c.id);
        }
        return seeded.sort();
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    // --- M9-02 key vault metadata (migration 14) ---

    insertVaultKey(input: InsertVaultKeyInput): StoredVaultKey {
      assertOpen();
      if (!input.id || !input.id.trim()) throw new StoreError('insertVaultKey: id is required');
      if (!input.provider || !input.provider.trim()) throw new StoreError('insertVaultKey: provider is required');
      if (!input.label || !input.label.trim()) throw new StoreError('insertVaultKey: label is required');
      if (!input.fingerprint || !input.fingerprint.trim()) throw new StoreError('insertVaultKey: fingerprint is required');
      const apply = (): StoredVaultKey => {
        const existing = db.prepare('SELECT id FROM vault_keys WHERE id = ?').get(input.id);
        if (existing !== undefined) {
          throw new StoreError(`insertVaultKey: duplicate vault key id "${input.id}" already exists`);
        }
        const ts = now();
        db.prepare(
          `INSERT INTO vault_keys(id, provider, label, account, fingerprint, created_at, last_used_at, last_verified_at, last_verified_ok, expires_at, remind_at, used_by_json)
           VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, NULL, ?, NULL, '[]')`,
        ).run(input.id, input.provider, input.label, input.account ?? null, input.fingerprint, ts, input.expiresAt ?? null);
        const row = db.prepare('SELECT * FROM vault_keys WHERE id = ?').get(input.id) as unknown as VaultKeyDbRow;
        return toVaultKey(row);
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    getVaultKey(id: string): StoredVaultKey | null {
      assertOpen();
      const row = db.prepare('SELECT * FROM vault_keys WHERE id = ?').get(id) as VaultKeyDbRow | undefined;
      return row ? toVaultKey(row) : null;
    },

    listVaultKeys(): StoredVaultKey[] {
      assertOpen();
      const rows = db.prepare('SELECT * FROM vault_keys ORDER BY id').all() as unknown as VaultKeyDbRow[];
      return rows.map(toVaultKey);
    },

    updateVaultKey(id: string, input: UpdateVaultKeyInput): StoredVaultKey {
      assertOpen();
      const apply = (): StoredVaultKey => {
        const existing = db.prepare('SELECT * FROM vault_keys WHERE id = ?').get(id) as VaultKeyDbRow | undefined;
        if (!existing) throw new StoreError(`updateVaultKey: unknown vault key "${id}"`);
        const sets: string[] = [];
        const values: SQLInputValue[] = [];
        if (input.fingerprint !== undefined) { sets.push('fingerprint = ?'); values.push(input.fingerprint); }
        if (input.lastUsedAt !== undefined) { sets.push('last_used_at = ?'); values.push(input.lastUsedAt); }
        if (input.lastVerifiedAt !== undefined) { sets.push('last_verified_at = ?'); values.push(input.lastVerifiedAt); }
        if (input.lastVerifiedOk !== undefined) {
          sets.push('last_verified_ok = ?');
          values.push(input.lastVerifiedOk === null ? null : input.lastVerifiedOk ? 1 : 0);
        }
        if (input.expiresAt !== undefined) { sets.push('expires_at = ?'); values.push(input.expiresAt); }
        if (input.remindAt !== undefined) { sets.push('remind_at = ?'); values.push(input.remindAt); }
        if (input.usedBy !== undefined) { sets.push('used_by_json = ?'); values.push(JSON.stringify(input.usedBy)); }
        if (sets.length > 0) {
          db.prepare(`UPDATE vault_keys SET ${sets.join(', ')} WHERE id = ?`).run(...values, id);
        }
        const row = db.prepare('SELECT * FROM vault_keys WHERE id = ?').get(id) as unknown as VaultKeyDbRow;
        return toVaultKey(row);
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    deleteVaultKey(id: string): boolean {
      assertOpen();
      const apply = (): boolean => {
        const info = db.prepare('DELETE FROM vault_keys WHERE id = ?').run(id);
        return info.changes > 0;
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    appendEvent(input: AppendEventInput): number {
      assertOpen();
      if (db.isTransaction) return appendEventInternal(input);
      return withTransaction(() => appendEventInternal(input));
    },

    insertEvidence(input: InsertEvidenceInput): StoredEvidence {
      assertOpen();
      if (!EVIDENCE_HASH_RE.test(input.sha256)) {
        throw new StoreError('insertEvidence: sha256 must be a 64-character lowercase hex SHA-256 hash');
      }
      if (!input.kind || !input.kind.trim()) throw new StoreError('insertEvidence: kind is required');
      if (!Number.isFinite(input.size) || input.size < 0) {
        throw new StoreError('insertEvidence: size must be a non-negative number');
      }
      const insert = (): StoredEvidence => {
        // Missing task: the empty project scope lets the evidence.task_id FK
        // report it precisely (mirrors acquireLease), inside the transaction.
        const projectId = taskProjectId(input.taskId) ?? '';
        const info = db
          .prepare('INSERT INTO evidence(project_id, task_id, attempt, kind, sha256, size, engine, recorded_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
          .run(projectId, input.taskId, input.attempt, input.kind, input.sha256, input.size, input.engine ?? null, now());
        const row = db.prepare('SELECT * FROM evidence WHERE id = ?').get(Number(info.lastInsertRowid)) as EvidenceDbRow | undefined;
        if (!row) throw new StoreError('insertEvidence: inserted row not found');
        return toEvidence(row);
      };
      // Join a caller transaction when one is open so the evidence row and
      // its `evidence-recorded` event commit (or roll back) together (M3-06).
      if (db.isTransaction) return insert();
      return withTransaction(insert);
    },

    listEvidenceForAttempt(taskId: string, attempt: number): StoredEvidence[] {
      assertOpen();
      const rows = db
        .prepare('SELECT * FROM evidence WHERE task_id = ? AND attempt = ? ORDER BY id')
        .all(taskId, attempt) as unknown as EvidenceDbRow[];
      return rows.map(toEvidence);
    },

    getEvidence(id: number): StoredEvidence | null {
      assertOpen();
      const row = db.prepare('SELECT * FROM evidence WHERE id = ?').get(id) as EvidenceDbRow | undefined;
      return row ? toEvidence(row) : null;
    },

    evidenceByHash(sha256: string): StoredEvidence[] {
      assertOpen();
      const rows = db
        .prepare('SELECT * FROM evidence WHERE sha256 = ? ORDER BY id')
        .all(sha256) as unknown as EvidenceDbRow[];
      return rows.map(toEvidence);
    },

    getRemote(projectId: string): StoredRemote | null {
      assertOpen();
      const row = db.prepare('SELECT * FROM remotes WHERE project_id = ?').get(projectId) as RemoteDbRow | undefined;
      return row ? toRemote(row) : null;
    },

    upsertRemote(input: UpsertRemoteInput): void {
      assertOpen();
      const projectId = input.projectId.trim();
      if (projectId === '') throw new StoreError('upsertRemote: project_id is required (NOT NULL)');
      const url = input.url.trim();
      if (url === '') throw new StoreError('upsertRemote: url is required');
      const auth = input.auth.trim();
      if (auth === '') throw new StoreError('upsertRemote: auth method is required');
      const scopes: string[] = [];
      for (const scope of input.scopes) {
        if (!KNOWN_REMOTE_SCOPES.has(scope)) throw new StoreError(`upsertRemote: unknown remote scope "${scope}"`);
        if (!scopes.includes(scope)) scopes.push(scope);
      }
      const keychainRef = input.keychainRef === undefined || input.keychainRef === null || input.keychainRef.trim() === ''
        ? null
        : input.keychainRef.trim();
      const apply = (): void => {
        const ts = now();
        db.prepare(
          `INSERT INTO remotes(project_id, url, scopes_json, auth, keychain_ref, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(project_id) DO UPDATE SET url = excluded.url, scopes_json = excluded.scopes_json,
             auth = excluded.auth, keychain_ref = excluded.keychain_ref, updated_at = excluded.updated_at`,
        ).run(projectId, url, JSON.stringify(scopes), auth, keychainRef, ts, ts);
      };
      if (db.isTransaction) apply();
      else withTransaction(apply);
    },

    listRemotes(): StoredRemote[] {
      assertOpen();
      const rows = db.prepare('SELECT * FROM remotes ORDER BY project_id').all() as unknown as RemoteDbRow[];
      return rows.map(toRemote);
    },

    deleteRemote(projectId: string): boolean {
      assertOpen();
      const apply = (): boolean => {
        const info = db.prepare('DELETE FROM remotes WHERE project_id = ?').run(projectId);
        return info.changes > 0;
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    getLeadershipConfig(projectId: string): LeadershipConfig | null {
      assertOpen();
      requireLeadershipProject(projectId);
      const row = db
        .prepare('SELECT * FROM leadership_configs WHERE project_id = ?')
        .get(projectId) as LeadershipConfigDbRow | undefined;
      return row ? toLeadershipConfig(row) : null;
    },

    setLeadershipConfig(input: SetLeadershipConfigInput): LeadershipConfig {
      assertOpen();
      requireLeadershipProject(input.projectId);
      if (input.candidateIds !== undefined && input.candidateIds !== null) {
        if (input.candidateIds.length === 0) {
          throw new StoreError('setLeadershipConfig: candidateIds must be non-empty (use null for automatic selection)');
        }
        const seen = new Set<string>();
        for (const id of input.candidateIds) {
          if (!id || !id.trim()) throw new StoreError('setLeadershipConfig: candidate id must be non-blank');
          if (seen.has(id)) throw new StoreError(`setLeadershipConfig: duplicate candidate id ${id}`);
          seen.add(id);
        }
      }
      if (input.minHoldMs !== undefined && (!Number.isFinite(input.minHoldMs) || input.minHoldMs <= 0)) {
        throw new StoreError('setLeadershipConfig: minHoldMs must be a positive duration');
      }
      if (input.leaseTtlMs !== undefined && (!Number.isFinite(input.leaseTtlMs) || input.leaseTtlMs <= 0)) {
        throw new StoreError('setLeadershipConfig: leaseTtlMs must be a positive duration');
      }
      const apply = (): LeadershipConfig => {
        const existing = db
          .prepare('SELECT * FROM leadership_configs WHERE project_id = ?')
          .get(input.projectId) as LeadershipConfigDbRow | undefined;
        const candidateIds =
          input.candidateIds === undefined
            ? existing
              ? toLeadershipConfig(existing).candidateIds
              : null
            : input.candidateIds;
        const minHoldMs =
          input.minHoldMs ?? (existing ? existing.min_hold_ms : DEFAULT_LEADERSHIP_MIN_HOLD_MS);
        const leaseTtlMs =
          input.leaseTtlMs ?? (existing ? existing.lease_ttl_ms : DEFAULT_LEADERSHIP_TTL_MS);
        const ts = now();
        db.prepare(
          `INSERT INTO leadership_configs(project_id, candidate_ids_json, min_hold_ms, lease_ttl_ms, updated_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(project_id) DO UPDATE SET candidate_ids_json = excluded.candidate_ids_json,
             min_hold_ms = excluded.min_hold_ms, lease_ttl_ms = excluded.lease_ttl_ms, updated_at = excluded.updated_at`,
        ).run(
          input.projectId,
          candidateIds === null ? null : JSON.stringify(candidateIds),
          minHoldMs,
          leaseTtlMs,
          ts,
        );
        const row = db
          .prepare('SELECT * FROM leadership_configs WHERE project_id = ?')
          .get(input.projectId) as LeadershipConfigDbRow | undefined;
        if (!row) throw new StoreError('setLeadershipConfig: stored row not found');
        return toLeadershipConfig(row);
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    listLeadershipConfigs(): LeadershipConfig[] {
      assertOpen();
      const rows = db
        .prepare('SELECT * FROM leadership_configs ORDER BY project_id')
        .all() as unknown as LeadershipConfigDbRow[];
      return rows.map(toLeadershipConfig);
    },

    currentLeadershipLease(projectId: string): LeadershipLease | null {
      assertOpen();
      requireLeadershipProject(projectId);
      const row = leadershipLeaseRow(projectId);
      return row ? toLeadershipLease(row) : null;
    },

    listLeadershipLeases(): LeadershipLease[] {
      assertOpen();
      const rows = db
        .prepare('SELECT * FROM leadership_leases ORDER BY project_id')
        .all() as unknown as LeadershipLeaseDbRow[];
      return rows.map(toLeadershipLease);
    },

    acquireLeadershipLease(input: AcquireLeadershipInput): LeadershipLease | null {
      assertOpen();
      requireLeadershipProject(input.projectId);
      if (!input.holder) throw new StoreError('acquireLeadershipLease: holder is required');
      if (!Number.isFinite(input.ttlMs) || input.ttlMs <= 0) {
        throw new StoreError('acquireLeadershipLease: ttlMs must be a positive duration');
      }
      return withTransaction(() => {
        if (liveLeadershipRow(input.projectId)) return null;
        const ts = now();
        const existing = leadershipLeaseRow(input.projectId);
        const token = (existing ? existing.token : 0) + 1;
        db.prepare(
          `INSERT INTO leadership_leases(project_id, holder, token, expiry, acquired_at, renewed_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(project_id) DO UPDATE SET holder = excluded.holder, token = excluded.token,
             expiry = excluded.expiry, acquired_at = excluded.acquired_at,
             renewed_at = excluded.renewed_at, updated_at = excluded.updated_at`,
        ).run(input.projectId, input.holder, token, ts + input.ttlMs, ts, ts, ts);
        const row = leadershipLeaseRow(input.projectId);
        return row ? toLeadershipLease(row) : null;
      });
    },

    transferLeadershipLease(input: TransferLeadershipInput): LeadershipLease | null {
      assertOpen();
      requireLeadershipProject(input.projectId);
      if (!input.toHolder) throw new StoreError('transferLeadershipLease: toHolder is required');
      if (!Number.isFinite(input.ttlMs) || input.ttlMs <= 0) {
        throw new StoreError('transferLeadershipLease: ttlMs must be a positive duration');
      }
      return withTransaction(() => {
        const live = liveLeadershipRow(input.projectId);
        if (!live || live.holder !== input.fromHolder || live.token !== input.fromToken) return null;
        const ts = now();
        const token = live.token + 1;
        db.prepare(
          `UPDATE leadership_leases SET holder = ?, token = ?, expiry = ?, acquired_at = ?,
             renewed_at = ?, updated_at = ? WHERE project_id = ? AND holder = ? AND token = ? AND expiry > ?`,
        ).run(input.toHolder, token, ts + input.ttlMs, ts, ts, ts, input.projectId, input.fromHolder, input.fromToken, ts);
        const row = leadershipLeaseRow(input.projectId);
        return row ? toLeadershipLease(row) : null;
      });
    },

    renewLeadershipLease(projectId: string, holder: string, token: number, ttlMs: number): LeadershipLease | null {
      assertOpen();
      requireLeadershipProject(projectId);
      if (!Number.isFinite(ttlMs) || ttlMs <= 0) {
        throw new StoreError('renewLeadershipLease: ttlMs must be a positive duration');
      }
      return withTransaction(() => {
        const ts = now();
        const info = db
          .prepare(
            'UPDATE leadership_leases SET expiry = ?, renewed_at = ?, updated_at = ? WHERE project_id = ? AND holder = ? AND token = ? AND expiry > ?',
          )
          .run(ts + ttlMs, ts, ts, projectId, holder, token, ts);
        if (info.changes === 0) return null;
        const row = leadershipLeaseRow(projectId);
        return row ? toLeadershipLease(row) : null;
      });
    },

    releaseLeadershipLease(projectId: string, holder: string, token: number): boolean {
      assertOpen();
      requireLeadershipProject(projectId);
      return withTransaction(() => {
        const ts = now();
        const info = db
          .prepare(
            'UPDATE leadership_leases SET holder = NULL, expiry = ?, updated_at = ? WHERE project_id = ? AND holder = ? AND token = ? AND expiry > ?',
          )
          .run(ts, ts, projectId, holder, token, ts);
        return info.changes > 0;
      });
    },

    vacateLeadershipLease(projectId: string, holder: string, token: number): boolean {
      assertOpen();
      requireLeadershipProject(projectId);
      return withTransaction(() => {
        const ts = now();
        const info = db
          .prepare(
            'UPDATE leadership_leases SET holder = NULL, expiry = ?, updated_at = ? WHERE project_id = ? AND holder = ? AND token = ?',
          )
          .run(ts, ts, projectId, holder, token);
        return info.changes > 0;
      });
    },

    recordLeadershipVacancy(projectId: string): boolean {
      assertOpen();
      requireLeadershipProject(projectId);
      return withTransaction(() => {
        const existing = leadershipLeaseRow(projectId);
        const ts = now();
        if (!existing) {
          db.prepare(
            `INSERT INTO leadership_leases(project_id, holder, token, expiry, acquired_at, renewed_at, updated_at)
             VALUES (?, NULL, 0, ?, ?, ?, ?)`,
          ).run(projectId, ts, ts, ts, ts);
          return true;
        }
        if (existing.holder === null) return false;
        db.prepare(
          'UPDATE leadership_leases SET holder = NULL, expiry = ?, updated_at = ? WHERE project_id = ?',
        ).run(ts, ts, projectId);
        return true;
      });
    },

    assertLeadershipFenced(projectId: string, holder: string, token: number): void {
      assertOpen();
      requireLeadershipProject(projectId);
      if (isLeadershipFenced(projectId, holder, token)) return;
      const row = leadershipLeaseRow(projectId);
      const currentToken = row ? row.token : null;
      if (db.isTransaction) {
        const err = new StaleTokenError(
          `stale fencing token for leadership of project ${projectId}: attempted ${token}, current ${currentToken ?? 'none'}`,
        );
        err.refusal = { taskId: '', owner: holder, token, currentToken, scope: 'leadership', projectId };
        throw err;
      }
      withTransaction(() => recordLeadershipRefusal(projectId, holder, token));
      throw new StaleTokenError(
        `stale fencing token for leadership of project ${projectId}: attempted ${token}, current ${currentToken ?? 'none'}`,
      );
    },

    listEvents(input: ListEventsInput = {}): StoredEvent[] {
      assertOpen();
      const clauses: string[] = [];
      const params: SQLInputValue[] = [];
      if (input.projectId !== undefined) {
        clauses.push('project_id = ?');
        params.push(input.projectId);
      }
      if (input.taskId !== undefined) {
        clauses.push('task_id = ?');
        params.push(input.taskId);
      }
      if (input.afterId !== undefined) {
        clauses.push('id > ?');
        params.push(input.afterId);
      }
      const where = clauses.length > 0 ? ` WHERE ${clauses.join(' AND ')}` : '';
      const limit = input.limit !== undefined ? ` LIMIT ${Math.max(0, Math.floor(input.limit))}` : '';
      // newestFirst (R-U04b re-review): the tail window, so a bounded read
      // catches recent events instead of the oldest LIMIT rows.
      const order = input.newestFirst === true ? ' ORDER BY id DESC' : ' ORDER BY id';
      const rows = db.prepare(`SELECT * FROM events${where}${order}${limit}`).all(...params) as unknown as EventDbRow[];
      return rows.map(toEvent);
    },

    insertTaskRun(input: InsertTaskRunInput): number {
      assertOpen();
      if (!input.taskId) throw new StoreError('insertTaskRun: task_id is required (NOT NULL)');
      if (!input.projectId) throw new StoreError('insertTaskRun: project_id is required (NOT NULL)');
      const ts = input.now !== undefined && Number.isFinite(input.now) ? input.now : now();
      const insert = (): number => {
        const info = db
          .prepare('INSERT INTO task_runs(task_id, project_id, passed, level, failures, results_json, created_at, agent, model, head_sha) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
          .run(input.taskId, input.projectId, input.passed ? 1 : 0, input.level, input.failures, JSON.stringify(input.results), ts, input.agent ?? null, input.model ?? null, input.headSha ?? null);
        return Number(info.lastInsertRowid);
      };
      if (db.isTransaction) return insert();
      return withTransaction(insert);
    },

    listTaskRuns(taskId: string): TaskRunRow[] {
      assertOpen();
      const rows = db
        .prepare('SELECT * FROM task_runs WHERE task_id = ? ORDER BY id')
        .all(taskId) as unknown as TaskRunDbRow[];
      return rows.map(toTaskRunRow);
    },

    setTaskRunReview(id: number, review: TaskRunReview): void {
      assertOpen();
      db.prepare('UPDATE task_runs SET review_json = ? WHERE id = ?').run(JSON.stringify(review), id);
    },

    modelReport(): ModelReportRow[] {
      assertOpen();
      // Per task: its first run (lowest id) and its run count, then grouped by the first run's model (else the task's) and role.
      const rows = db.prepare(`
        WITH per AS (
          SELECT r.task_id, COUNT(*) AS n, MIN(r.id) AS first_id FROM task_runs r GROUP BY r.task_id
        )
        SELECT COALESCE(NULLIF(f.model, ''), NULLIF(t.model, ''), 'unknown') AS model, t.role AS role, COUNT(*) AS tasks,
               SUM(f.passed) AS first_try, AVG(per.n - 1) AS avg_retries
        FROM per JOIN tasks t ON t.id = per.task_id JOIN task_runs f ON f.id = per.first_id
        GROUP BY 1, 2 ORDER BY tasks DESC, model, role`).all() as Array<{ model: string; role: string; tasks: number; first_try: number; avg_retries: number }>;
      return rows.map((r) => ({ model: r.model, role: r.role, tasks: Number(r.tasks), firstTryPassed: Number(r.first_try), avgRetries: Math.round(Number(r.avg_retries) * 100) / 100 }));
    },

    pruneEvents(before: number): number {
      assertOpen();
      if (!Number.isFinite(before) || before <= 0) {
        throw new StoreError(`pruneEvents: before must be a positive epoch-ms timestamp, got ${String(before)}`);
      }
      return withTransaction(() => {
        const info = db.prepare('DELETE FROM events WHERE created_at < ?').run(before);
        const deleted = Number(info.changes);
        if (deleted > 0) {
          appendEventInternal({ kind: 'events-pruned', actor: 'maintenance', payload: { before, deleted } });
        }
        return deleted;
      });
    },

    replaceCatalogueSnapshot(rows: readonly CatalogueSnapshotInput[], snapshotAt: number): void {
      assertOpen();
      const replace = (): void => {
        db.exec('DELETE FROM catalogue_snapshot');
        const insert = db.prepare('INSERT INTO catalogue_snapshot(provider, model, entry_json, snapshot_at) VALUES (?, ?, ?, ?)');
        for (const row of rows) {
          insert.run(row.provider, row.model, JSON.stringify(row.entry ?? {}), snapshotAt);
        }
      };
      if (db.isTransaction) { replace(); return; }
      withTransaction(replace);
    },

    listCatalogueSnapshot(): CatalogueSnapshotRow[] {
      assertOpen();
      const rows = db
        .prepare('SELECT * FROM catalogue_snapshot ORDER BY provider, model')
        .all() as unknown as CatalogueSnapshotDbRow[];
      return rows.map(toCatalogueSnapshot);
    },

    catalogueSnapshotAt(): number | null {
      assertOpen();
      const row = db.prepare('SELECT MAX(snapshot_at) at FROM catalogue_snapshot').get() as { at: number | null } | undefined;
      return row?.at ?? null;
    },

    replaceOverlayRows(rows: readonly OverlayRowInput[]): void {
      assertOpen();
      const replace = (): void => {
        db.exec('DELETE FROM overlay');
        const insert = db.prepare(
          'INSERT INTO overlay(provider, model, access, trains_on_prompts, tos_summary, tos_source, last_verified, source, verified_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        );
        for (const row of rows) {
          insert.run(
            row.provider,
            row.model ?? '',
            row.access,
            row.trainsOnPrompts === undefined ? null : row.trainsOnPrompts ? 1 : 0,
            row.tosSummary ?? null,
            row.tosSource ?? null,
            row.lastVerified ?? null,
            row.source,
            row.verifiedBy ?? null,
          );
        }
      };
      if (db.isTransaction) { replace(); return; }
      withTransaction(replace);
    },

    listOverlayRows(): OverlayRow[] {
      assertOpen();
      const rows = db
        .prepare("SELECT * FROM overlay ORDER BY provider, model <> '', model")
        .all() as unknown as OverlayDbRow[];
      return rows.map(toOverlayRow);
    },

    catalogueMeta(key: string): string | null {
      assertOpen();
      const row = db.prepare('SELECT value FROM catalogue_meta WHERE key = ?').get(key) as { value: string } | undefined;
      return row?.value ?? null;
    },

    setCatalogueMeta(key: string, value: string): void {
      assertOpen();
      const set = (): void => {
        db.prepare('INSERT INTO catalogue_meta(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value);
      };
      if (db.isTransaction) { set(); return; }
      withTransaction(set);
    },

    // --- R-P04b free-resource catalogue (migration 20) ---

    insertResourceRecord(record: StoredResourceRecord): StoredResourceRecord {
      assertOpen();
      assertResourceRecordClean(record);
      const apply = (): StoredResourceRecord => {
        const existing = db.prepare('SELECT resource_id FROM resource_records WHERE resource_id = ?').get(record.resource_id);
        if (existing !== undefined) {
          throw new StoreError(`insertResourceRecord: duplicate resource_id "${record.resource_id}" already exists`);
        }
        db.prepare(
          `INSERT INTO resource_records(resource_id, category, provider, plan, license_or_terms, cost_class, currency, known_limits, usage_status, requires_card, regions_json, commercial_use, data_policy, expires_at, last_verified_at, source_urls_json, trust_state, alternatives_json, approval_scope)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).run(
          record.resource_id, record.category, record.provider, record.plan, record.license_or_terms,
          record.cost_class, record.currency ?? null, record.known_limits ?? null, record.usage_status ?? null,
          record.requires_card === null || record.requires_card === undefined ? null : record.requires_card ? 1 : 0,
          record.regions ? JSON.stringify(record.regions) : null,
          record.commercial_use === null || record.commercial_use === undefined ? null : record.commercial_use ? 1 : 0,
          record.data_policy ?? null, record.expires_at ?? null, record.last_verified_at,
          JSON.stringify(record.source_urls ?? []), record.trust_state,
          record.alternatives ? JSON.stringify(record.alternatives) : null, record.approval_scope ?? null,
        );
        const row = db.prepare('SELECT * FROM resource_records WHERE resource_id = ?').get(record.resource_id) as unknown as ResourceDbRow;
        return toResourceRecord(row);
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    getResourceRecord(resourceId: string): StoredResourceRecord | null {
      assertOpen();
      const row = db.prepare('SELECT * FROM resource_records WHERE resource_id = ?').get(resourceId) as ResourceDbRow | undefined;
      return row ? toResourceRecord(row) : null;
    },

    listResourceRecords(): StoredResourceRecord[] {
      assertOpen();
      const rows = db.prepare('SELECT * FROM resource_records ORDER BY resource_id').all() as unknown as ResourceDbRow[];
      return rows.map(toResourceRecord);
    },

    updateResourceRecord(resourceId: string, input: ResourceRecordUpdate): StoredResourceRecord {
      assertOpen();
      const apply = (): StoredResourceRecord => {
        const existing = db.prepare('SELECT * FROM resource_records WHERE resource_id = ?').get(resourceId) as ResourceDbRow | undefined;
        if (!existing) throw new StoreError(`updateResourceRecord: unknown resource record "${resourceId}"`);
        assertResourceRecordClean({ ...toResourceRecord(existing), ...input });
        const merged: StoredResourceRecord = { ...toResourceRecord(existing), ...input, resource_id: resourceId };
        const sets: string[] = [];
        const values: SQLInputValue[] = [];
        const set = (col: string, value: SQLInputValue): void => { sets.push(`${col} = ?`); values.push(value); };
        if (input.category !== undefined) set('category', input.category);
        if (input.provider !== undefined) set('provider', input.provider);
        if (input.plan !== undefined) set('plan', input.plan);
        if (input.license_or_terms !== undefined) set('license_or_terms', input.license_or_terms);
        if (input.cost_class !== undefined) set('cost_class', input.cost_class);
        if (input.currency !== undefined) set('currency', input.currency);
        if (input.known_limits !== undefined) set('known_limits', input.known_limits);
        if (input.usage_status !== undefined) set('usage_status', input.usage_status);
        if (input.requires_card !== undefined) set('requires_card', input.requires_card === null ? null : input.requires_card ? 1 : 0);
        if (input.regions !== undefined) set('regions_json', input.regions === null ? null : JSON.stringify(input.regions));
        if (input.commercial_use !== undefined) set('commercial_use', input.commercial_use === null ? null : input.commercial_use ? 1 : 0);
        if (input.data_policy !== undefined) set('data_policy', input.data_policy);
        if (input.expires_at !== undefined) set('expires_at', input.expires_at);
        if (input.last_verified_at !== undefined) set('last_verified_at', input.last_verified_at);
        if (input.source_urls !== undefined) set('source_urls_json', JSON.stringify(input.source_urls));
        if (input.trust_state !== undefined) set('trust_state', input.trust_state);
        if (input.alternatives !== undefined) set('alternatives_json', input.alternatives === null ? null : JSON.stringify(input.alternatives));
        if (input.approval_scope !== undefined) set('approval_scope', input.approval_scope);
        if (sets.length > 0) db.prepare(`UPDATE resource_records SET ${sets.join(', ')} WHERE resource_id = ?`).run(...values, resourceId);
        void merged;
        const row = db.prepare('SELECT * FROM resource_records WHERE resource_id = ?').get(resourceId) as unknown as ResourceDbRow;
        return toResourceRecord(row);
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    deleteResourceRecord(resourceId: string): boolean {
      assertOpen();
      const apply = (): boolean => {
        const info = db.prepare('DELETE FROM resource_records WHERE resource_id = ?').run(resourceId);
        return info.changes > 0;
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    replaceResourceRecords(records: readonly StoredResourceRecord[]): void {
      assertOpen();
      for (const record of records) assertResourceRecordClean(record);
      const replace = (): void => {
        db.exec('DELETE FROM resource_records');
        const insert = db.prepare(
          `INSERT INTO resource_records(resource_id, category, provider, plan, license_or_terms, cost_class, currency, known_limits, usage_status, requires_card, regions_json, commercial_use, data_policy, expires_at, last_verified_at, source_urls_json, trust_state, alternatives_json, approval_scope)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        );
        for (const record of records) {
          insert.run(
            record.resource_id, record.category, record.provider, record.plan, record.license_or_terms,
            record.cost_class, record.currency ?? null, record.known_limits ?? null, record.usage_status ?? null,
            record.requires_card === null || record.requires_card === undefined ? null : record.requires_card ? 1 : 0,
            record.regions ? JSON.stringify(record.regions) : null,
            record.commercial_use === null || record.commercial_use === undefined ? null : record.commercial_use ? 1 : 0,
            record.data_policy ?? null, record.expires_at ?? null, record.last_verified_at,
            JSON.stringify(record.source_urls ?? []), record.trust_state,
            record.alternatives ? JSON.stringify(record.alternatives) : null, record.approval_scope ?? null,
          );
        }
      };
      if (db.isTransaction) { replace(); return; }
      withTransaction(replace);
    },

    // --- learning-paths mission progress (migration 21) ---

    insertMissionEnrolment(input: InsertMissionEnrolmentInput): StoredMissionEnrolment {
      assertOpen();
      if (!input.projectId || !input.projectId.trim()) throw new StoreError('insertMissionEnrolment: projectId is required');
      if (!input.missionId || !input.missionId.trim()) throw new StoreError('insertMissionEnrolment: missionId is required');
      if (!input.missionVersion || !input.missionVersion.trim()) throw new StoreError('insertMissionEnrolment: missionVersion is required');
      const chapterIds = new Set<string>();
      for (const chapter of input.chapters) {
        if (!chapter.id || !chapter.id.trim()) throw new StoreError('insertMissionEnrolment: chapter id is required');
        if (chapterIds.has(chapter.id)) throw new StoreError(`insertMissionEnrolment: duplicate chapter "${chapter.id}"`);
        chapterIds.add(chapter.id);
        if (!Number.isInteger(chapter.position) || chapter.position < 0) {
          throw new StoreError(`insertMissionEnrolment: chapter "${chapter.id}" position must be a non-negative integer`);
        }
      }
      const apply = (): StoredMissionEnrolment => {
        const existing = db.prepare('SELECT project_id FROM mission_enrolments WHERE project_id = ? AND mission_id = ?').get(input.projectId, input.missionId);
        if (existing !== undefined) {
          throw new StoreError(`insertMissionEnrolment: enrolment for project "${input.projectId}" mission "${input.missionId}" already exists`);
        }
        const ts = now();
        db.prepare(
          `INSERT INTO mission_enrolments(project_id, mission_id, mission_version, completion_path, decisions_json, enrolled_at, updated_at)
           VALUES (?, ?, ?, ?, '{}', ?, ?)`,
        ).run(input.projectId, input.missionId, input.missionVersion, input.completionPath ?? 'local', ts, ts);
        const insertChapter = db.prepare(
          `INSERT INTO mission_chapters(project_id, mission_id, chapter_id, position, state, evidence_json, detail, updated_at)
           VALUES (?, ?, ?, ?, 'not-started', '[]', NULL, ?)`,
        );
        for (const chapter of input.chapters) {
          insertChapter.run(input.projectId, input.missionId, chapter.id, chapter.position, ts);
        }
        const row = db.prepare('SELECT * FROM mission_enrolments WHERE project_id = ? AND mission_id = ?').get(input.projectId, input.missionId) as unknown as MissionEnrolmentDbRow;
        return toMissionEnrolment(row);
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    getMissionEnrolment(projectId: string, missionId: string): StoredMissionEnrolment | null {
      assertOpen();
      const row = db.prepare('SELECT * FROM mission_enrolments WHERE project_id = ? AND mission_id = ?').get(projectId, missionId) as MissionEnrolmentDbRow | undefined;
      return row ? toMissionEnrolment(row) : null;
    },

    listMissionEnrolments(projectId: string): StoredMissionEnrolment[] {
      assertOpen();
      const rows = db.prepare('SELECT * FROM mission_enrolments WHERE project_id = ? ORDER BY mission_id').all(projectId) as unknown as MissionEnrolmentDbRow[];
      return rows.map(toMissionEnrolment);
    },

    recordMissionDecision(projectId: string, missionId: string, decisions: Record<string, string>): StoredMissionEnrolment {
      assertOpen();
      const apply = (): StoredMissionEnrolment => {
        const existing = db.prepare('SELECT * FROM mission_enrolments WHERE project_id = ? AND mission_id = ?').get(projectId, missionId) as MissionEnrolmentDbRow | undefined;
        if (!existing) throw new StoreError(`recordMissionDecision: unknown enrolment for project "${projectId}" mission "${missionId}"`);
        const merged: Record<string, string> = { ...(JSON.parse(existing.decisions_json) as Record<string, string>), ...decisions };
        db.prepare('UPDATE mission_enrolments SET decisions_json = ?, updated_at = ? WHERE project_id = ? AND mission_id = ?')
          .run(JSON.stringify(merged), now(), projectId, missionId);
        const row = db.prepare('SELECT * FROM mission_enrolments WHERE project_id = ? AND mission_id = ?').get(projectId, missionId) as unknown as MissionEnrolmentDbRow;
        return toMissionEnrolment(row);
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    listMissionChapters(projectId: string, missionId: string): StoredMissionChapter[] {
      assertOpen();
      const rows = db.prepare('SELECT * FROM mission_chapters WHERE project_id = ? AND mission_id = ? ORDER BY position, chapter_id').all(projectId, missionId) as unknown as MissionChapterDbRow[];
      return rows.map(toMissionChapter);
    },

    getMissionChapter(projectId: string, missionId: string, chapterId: string): StoredMissionChapter | null {
      assertOpen();
      const row = db.prepare('SELECT * FROM mission_chapters WHERE project_id = ? AND mission_id = ? AND chapter_id = ?').get(projectId, missionId, chapterId) as MissionChapterDbRow | undefined;
      return row ? toMissionChapter(row) : null;
    },

    setMissionChapterState(
      projectId: string,
      missionId: string,
      chapterId: string,
      input: { state: MissionChapterState; evidence?: readonly string[]; detail?: string | null },
    ): StoredMissionChapter {
      assertOpen();
      if (!MISSION_CHAPTER_STATE_SET.has(input.state)) {
        throw new StoreError(`setMissionChapterState: invalid mission chapter state "${String(input.state)}"`);
      }
      const apply = (): StoredMissionChapter => {
        const enrolment = db.prepare('SELECT project_id FROM mission_enrolments WHERE project_id = ? AND mission_id = ?').get(projectId, missionId);
        if (enrolment === undefined) throw new StoreError(`setMissionChapterState: unknown enrolment for project "${projectId}" mission "${missionId}"`);
        const existing = db.prepare('SELECT * FROM mission_chapters WHERE project_id = ? AND mission_id = ? AND chapter_id = ?').get(projectId, missionId, chapterId) as MissionChapterDbRow | undefined;
        if (!existing) throw new StoreError(`setMissionChapterState: unknown chapter "${chapterId}" for project "${projectId}" mission "${missionId}"`);
        const sets: string[] = ['state = ?', 'updated_at = ?'];
        const values: SQLInputValue[] = [input.state, now()];
        if (input.evidence !== undefined) { sets.push('evidence_json = ?'); values.push(JSON.stringify([...input.evidence])); }
        if (input.detail !== undefined) { sets.push('detail = ?'); values.push(input.detail); }
        db.prepare(`UPDATE mission_chapters SET ${sets.join(', ')} WHERE project_id = ? AND mission_id = ? AND chapter_id = ?`)
          .run(...values, projectId, missionId, chapterId);
        const row = db.prepare('SELECT * FROM mission_chapters WHERE project_id = ? AND mission_id = ? AND chapter_id = ?').get(projectId, missionId, chapterId) as unknown as MissionChapterDbRow;
        return toMissionChapter(row);
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    flagMissionChaptersNeedsRevision(
      projectId: string,
      missionId: string,
      chapterIds: readonly string[],
      detail: string,
    ): string[] {
      assertOpen();
      const apply = (): string[] => {
        const flipped: string[] = [];
        const ts = now();
        const update = db.prepare(
          `UPDATE mission_chapters SET state = 'needs-revision', detail = ?, updated_at = ?
           WHERE project_id = ? AND mission_id = ? AND chapter_id = ? AND state IN ('verified', 'completed')`,
        );
        for (const chapterId of chapterIds) {
          const info = update.run(detail, ts, projectId, missionId, chapterId);
          if (info.changes > 0) flipped.push(chapterId);
        }
        return flipped;
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    deleteMissionEnrolment(projectId: string, missionId: string): boolean {
      assertOpen();
      const apply = (): boolean => {
        db.prepare('DELETE FROM mission_chapters WHERE project_id = ? AND mission_id = ?').run(projectId, missionId);
        const info = db.prepare('DELETE FROM mission_enrolments WHERE project_id = ? AND mission_id = ?').run(projectId, missionId);
        return info.changes > 0;
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    // --- R-Q04c learning primitives (migration 22) ---

    insertLearningInstance(input: InsertLearningInstanceInput): StoredLearningInstance {
      assertOpen();
      const required = (name: string, v: string | null | undefined): void => {
        if (typeof v !== 'string' || !v.trim()) throw new StoreError(`insertLearningInstance: ${name} is required`);
      };
      required('instanceId', input.instanceId);
      required('packId', input.packId);
      required('packVersion', input.packVersion);
      required('packDigest', input.packDigest);
      required('lockRef', input.lockRef);
      required('locale', input.locale);
      required('projectRef', input.projectRef);
      required('rubricVersion', input.rubricVersion);
      if (!Array.isArray(input.primitives) || input.primitives.length === 0) {
        throw new StoreError('insertLearningInstance: at least one primitive is required');
      }
      const seen = new Set<string>();
      for (const p of input.primitives) {
        if (!p.id || !p.id.trim()) throw new StoreError('insertLearningInstance: primitive id is required');
        if (seen.has(p.id)) throw new StoreError(`insertLearningInstance: duplicate primitive "${p.id}"`);
        seen.add(p.id);
        if (!Number.isInteger(p.position) || p.position < 0) {
          throw new StoreError(`insertLearningInstance: primitive "${p.id}" position must be a non-negative integer`);
        }
      }
      const apply = (): StoredLearningInstance => {
        const existing = db.prepare('SELECT instance_id FROM learning_instances WHERE instance_id = ?').get(input.instanceId);
        if (existing !== undefined) {
          throw new StoreError(`insertLearningInstance: instance "${input.instanceId}" already exists`);
        }
        const ts = now();
        db.prepare(
          `INSERT INTO learning_instances(instance_id, pack_id, pack_version, pack_digest, lock_ref, locale, goals_json, assistance_mode, project_ref, branch_ref, rubric_version, recovery_checkpoint_json, lifecycle_overlay, closed_complete, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 0, ?, ?)`,
        ).run(
          input.instanceId, input.packId, input.packVersion, input.packDigest, input.lockRef, input.locale,
          JSON.stringify([...(input.goals ?? [])]), input.assistanceMode, input.projectRef,
          input.branchRef ?? null, input.rubricVersion,
          JSON.stringify({
            ...input.recoveryCheckpoint,
            // The pinned scale/estimate are written by the insert itself, so
            // a caller-supplied checkpoint can never pose as the scale pin.
            ...(input.scale != null ? { scale: input.scale } : {}),
            ...(input.estimateMinutes != null ? { estimateMinutes: input.estimateMinutes } : {}),
          }), ts, ts,
        );
        const insertPrim = db.prepare(
          `INSERT INTO learning_instance_primitives(instance_id, primitive_id, kind, position, is_checkpoint, is_required)
           VALUES (?, ?, ?, ?, ?, ?)`,
        );
        for (const p of input.primitives) {
          insertPrim.run(input.instanceId, p.id, p.kind, p.position, p.isCheckpoint ? 1 : 0, p.isRequired === false ? 0 : 1);
        }
        const row = db.prepare('SELECT * FROM learning_instances WHERE instance_id = ?').get(input.instanceId) as unknown as LearningInstanceDbRow;
        return toLearningInstance(row);
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    getLearningInstance(instanceId: string): StoredLearningInstance | null {
      assertOpen();
      const row = db.prepare('SELECT * FROM learning_instances WHERE instance_id = ?').get(instanceId) as LearningInstanceDbRow | undefined;
      return row ? toLearningInstance(row) : null;
    },

    listLearningInstancePrimitives(instanceId: string): StoredLearningInstancePrimitive[] {
      assertOpen();
      const rows = db.prepare('SELECT * FROM learning_instance_primitives WHERE instance_id = ? ORDER BY position, primitive_id').all(instanceId) as unknown as LearningInstancePrimitiveDbRow[];
      return rows.map(toLearningInstancePrimitive);
    },

    recordLearningAttempt(input: RecordLearningAttemptInput): StoredLearningAttempt {
      assertOpen();
      const apply = (): StoredLearningAttempt => {
        const inst = db.prepare('SELECT instance_id FROM learning_instances WHERE instance_id = ?').get(input.instanceId);
        if (inst === undefined) throw new StoreError(`recordLearningAttempt: unknown instance "${input.instanceId}"`);
        const info = db.prepare(
          `INSERT INTO learning_attempts(instance_id, primitive_id, assistance_mode, outcome, evidence_json, detail, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
        ).run(input.instanceId, input.primitiveId, input.assistanceMode, input.outcome, JSON.stringify([...(input.evidenceRefs ?? [])]), input.detail ?? null, learningNow());
        const row = db.prepare('SELECT * FROM learning_attempts WHERE id = ?').get(Number(info.lastInsertRowid)) as unknown as LearningAttemptDbRow;
        return toLearningAttempt(row);
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    listLearningAttempts(instanceId: string): StoredLearningAttempt[] {
      assertOpen();
      const rows = db.prepare('SELECT * FROM learning_attempts WHERE instance_id = ? ORDER BY id').all(instanceId) as unknown as LearningAttemptDbRow[];
      return rows.map(toLearningAttempt);
    },

    recordLearningHintEvent(input: RecordLearningHintEventInput): StoredLearningHintEvent {
      assertOpen();
      const apply = (): StoredLearningHintEvent => {
        const inst = db.prepare('SELECT instance_id FROM learning_instances WHERE instance_id = ?').get(input.instanceId);
        if (inst === undefined) throw new StoreError(`recordLearningHintEvent: unknown instance "${input.instanceId}"`);
        const info = db.prepare(
          `INSERT INTO learning_hint_events(instance_id, primitive_id, hint_level, kind, created_at)
           VALUES (?, ?, ?, ?, ?)`,
        ).run(input.instanceId, input.primitiveId, input.hintLevel, input.kind, learningNow());
        const row = db.prepare('SELECT * FROM learning_hint_events WHERE id = ?').get(Number(info.lastInsertRowid)) as unknown as LearningHintEventDbRow;
        return toLearningHintEvent(row);
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    listLearningHintEvents(instanceId: string): StoredLearningHintEvent[] {
      assertOpen();
      const rows = db.prepare('SELECT * FROM learning_hint_events WHERE instance_id = ? ORDER BY id').all(instanceId) as unknown as LearningHintEventDbRow[];
      return rows.map(toLearningHintEvent);
    },

    upsertLearningPrimitiveEvidence(input: UpsertLearningPrimitiveEvidenceInput): StoredLearningPrimitiveEvidence {
      assertOpen();
      const apply = (): StoredLearningPrimitiveEvidence => {
        const inst = db.prepare('SELECT instance_id FROM learning_instances WHERE instance_id = ?').get(input.instanceId);
        if (inst === undefined) throw new StoreError(`upsertLearningPrimitiveEvidence: unknown instance "${input.instanceId}"`);
        db.prepare(
          `INSERT INTO learning_primitive_evidence(instance_id, primitive_id, verified, awaiting_evidence, evidence_json, detail, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(instance_id, primitive_id) DO UPDATE SET
             verified = excluded.verified,
             awaiting_evidence = excluded.awaiting_evidence,
             evidence_json = excluded.evidence_json,
             detail = excluded.detail,
             updated_at = excluded.updated_at`,
        ).run(
          input.instanceId, input.primitiveId, input.verified ? 1 : 0,
          input.awaitingEvidence ? 1 : 0,
          JSON.stringify([...(input.evidenceRefs ?? [])]),
          input.detail ?? null, now(),
        );
        const row = db.prepare('SELECT * FROM learning_primitive_evidence WHERE instance_id = ? AND primitive_id = ?').get(input.instanceId, input.primitiveId) as unknown as LearningPrimitiveEvidenceDbRow;
        return toLearningPrimitiveEvidence(row);
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    listLearningPrimitiveEvidence(instanceId: string): StoredLearningPrimitiveEvidence[] {
      assertOpen();
      const rows = db.prepare('SELECT * FROM learning_primitive_evidence WHERE instance_id = ? ORDER BY primitive_id').all(instanceId) as unknown as LearningPrimitiveEvidenceDbRow[];
      return rows.map(toLearningPrimitiveEvidence);
    },

    setLearningInstanceOverlay(instanceId: string, overlay: string | null): StoredLearningInstance {
      assertOpen();
      const apply = (): StoredLearningInstance => {
        const info = db.prepare('UPDATE learning_instances SET lifecycle_overlay = ?, updated_at = ? WHERE instance_id = ?')
          .run(overlay, now(), instanceId);
        if (info.changes === 0) throw new StoreError(`setLearningInstanceOverlay: unknown instance "${instanceId}"`);
        const row = db.prepare('SELECT * FROM learning_instances WHERE instance_id = ?').get(instanceId) as unknown as LearningInstanceDbRow;
        return toLearningInstance(row);
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    setLearningInstanceCheckpoint(instanceId: string, patch: Record<string, unknown>): StoredLearningInstance {
      assertOpen();
      const apply = (): StoredLearningInstance => {
        const existing = db.prepare('SELECT * FROM learning_instances WHERE instance_id = ?').get(instanceId) as LearningInstanceDbRow | undefined;
        if (!existing) throw new StoreError(`setLearningInstanceCheckpoint: unknown instance "${instanceId}"`);
        const merged = { ...(JSON.parse(existing.recovery_checkpoint_json) as Record<string, unknown>), ...patch };
        db.prepare('UPDATE learning_instances SET recovery_checkpoint_json = ?, updated_at = ? WHERE instance_id = ?')
          .run(JSON.stringify(merged), now(), instanceId);
        const row = db.prepare('SELECT * FROM learning_instances WHERE instance_id = ?').get(instanceId) as unknown as LearningInstanceDbRow;
        return toLearningInstance(row);
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    setLearningInstanceClosed(instanceId: string, closed: boolean): StoredLearningInstance {
      assertOpen();
      const apply = (): StoredLearningInstance => {
        const info = db.prepare('UPDATE learning_instances SET closed_complete = ?, updated_at = ? WHERE instance_id = ?')
          .run(closed ? 1 : 0, now(), instanceId);
        if (info.changes === 0) throw new StoreError(`setLearningInstanceClosed: unknown instance "${instanceId}"`);
        const row = db.prepare('SELECT * FROM learning_instances WHERE instance_id = ?').get(instanceId) as unknown as LearningInstanceDbRow;
        return toLearningInstance(row);
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    deleteLearningInstance(instanceId: string): boolean {
      assertOpen();
      const apply = (): boolean => {
        db.prepare('DELETE FROM learning_attempts WHERE instance_id = ?').run(instanceId);
        db.prepare('DELETE FROM learning_hint_events WHERE instance_id = ?').run(instanceId);
        db.prepare('DELETE FROM learning_primitive_evidence WHERE instance_id = ?').run(instanceId);
        db.prepare('DELETE FROM learning_instance_primitives WHERE instance_id = ?').run(instanceId);
        const info = db.prepare('DELETE FROM learning_instances WHERE instance_id = ?').run(instanceId);
        return info.changes > 0;
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    // --- R-Q10a learning assessment records (migration 23) ---

    insertLearningAssessment(input: InsertLearningAssessmentInput): StoredLearningAssessment {
      assertOpen();
      const required = (name: string, v: string | null | undefined): void => {
        if (typeof v !== 'string' || !v.trim()) throw new StoreError(`insertLearningAssessment: ${name} is required`);
      };
      required('assessmentId', input.assessmentId);
      required('competencyId', input.competencyId);
      required('criterionId', input.criterionId);
      required('level', input.level);
      if (!Array.isArray(input.evidenceHashes)) {
        throw new StoreError('insertLearningAssessment: evidenceHashes must be an array');
      }
      const apply = (): StoredLearningAssessment => {
        const existing = db.prepare('SELECT assessment_id FROM learning_assessment_records WHERE assessment_id = ?').get(input.assessmentId);
        if (existing !== undefined) {
          throw new StoreError(`insertLearningAssessment: assessment "${input.assessmentId}" already exists`);
        }
        db.prepare(
          `INSERT INTO learning_assessment_records(assessment_id, competency_id, criterion_id, level, evidence_hashes_json, explain_back_ref, learner_authored_change, product_check_status, gap_reason, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).run(
          input.assessmentId, input.competencyId, input.criterionId, input.level,
          JSON.stringify([...input.evidenceHashes]), input.explainBackRef ?? null,
          input.learnerAuthoredChange ? 1 : 0, input.productCheckStatus ?? null,
          input.gapReason ?? null, learningNow(),
        );
        const row = db.prepare('SELECT * FROM learning_assessment_records WHERE assessment_id = ?').get(input.assessmentId) as unknown as LearningAssessmentDbRow;
        return toLearningAssessment(row);
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    getLearningAssessment(assessmentId: string): StoredLearningAssessment | null {
      assertOpen();
      const row = db.prepare('SELECT * FROM learning_assessment_records WHERE assessment_id = ?').get(assessmentId) as LearningAssessmentDbRow | undefined;
      return row ? toLearningAssessment(row) : null;
    },

    listLearningAssessmentsForCompetency(competencyId: string): StoredLearningAssessment[] {
      assertOpen();
      const rows = db.prepare('SELECT * FROM learning_assessment_records WHERE competency_id = ? ORDER BY created_at, assessment_id').all(competencyId) as unknown as LearningAssessmentDbRow[];
      return rows.map(toLearningAssessment);
    },

    // --- R-Q08c1 learner-owned knowledge entries (migration 24) ---

    insertKnowledgeEntry(input: InsertKnowledgeEntryInput): StoredKnowledgeEntry {
      assertOpen();
      const required = (name: string, v: string | null | undefined): void => {
        if (typeof v !== 'string' || !v.trim()) throw new StoreError(`insertKnowledgeEntry: ${name} is required`);
      };
      required('entryId', input.entryId);
      required('kind', input.kind);
      required('title', input.title);
      required('body', input.body);
      required('projectRef', input.projectRef);
      required('origin', input.origin);
      if (input.tags !== undefined && !Array.isArray(input.tags)) {
        throw new StoreError('insertKnowledgeEntry: tags must be an array');
      }
      const apply = (): StoredKnowledgeEntry => {
        const existing = db.prepare('SELECT entry_id FROM knowledge_entries WHERE entry_id = ?').get(input.entryId);
        if (existing !== undefined) {
          throw new StoreError(`insertKnowledgeEntry: knowledge entry "${input.entryId}" already exists`);
        }
        const ts = learningNow();
        db.prepare(
          `INSERT INTO knowledge_entries(entry_id, kind, title, body, tags_json, project_ref, primitive_ref, instance_ref, evidence_ref, origin, assistance_mode, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).run(
          input.entryId, input.kind, input.title, input.body,
          JSON.stringify([...(input.tags ?? [])]), input.projectRef,
          input.primitiveRef ?? null, input.instanceRef ?? null, input.evidenceRef ?? null,
          input.origin, input.assistanceMode ?? null, ts, ts,
        );
        db.prepare(
          'INSERT INTO knowledge_index_rows(entry_id, project_ref, kind, created_at) VALUES (?, ?, ?, ?)',
        ).run(input.entryId, input.projectRef, input.kind, ts);
        const row = db.prepare('SELECT * FROM knowledge_entries WHERE entry_id = ?').get(input.entryId) as unknown as KnowledgeEntryDbRow;
        return toKnowledgeEntry(row);
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    getKnowledgeEntry(entryId: string): StoredKnowledgeEntry | null {
      assertOpen();
      const row = db.prepare('SELECT * FROM knowledge_entries WHERE entry_id = ?').get(entryId) as KnowledgeEntryDbRow | undefined;
      return row ? toKnowledgeEntry(row) : null;
    },

    listKnowledgeEntriesForProject(projectRef: string): StoredKnowledgeEntry[] {
      assertOpen();
      const rows = db.prepare('SELECT * FROM knowledge_entries WHERE project_ref = ? ORDER BY created_at, entry_id').all(projectRef) as unknown as KnowledgeEntryDbRow[];
      return rows.map(toKnowledgeEntry);
    },

    reviseKnowledgeEntry(entryId: string, patch: KnowledgeEntryRevisionPatch): StoredKnowledgeEntry {
      assertOpen();
      if (patch.title !== undefined && (typeof patch.title !== 'string' || !patch.title.trim())) {
        throw new StoreError('reviseKnowledgeEntry: title must be a non-empty string');
      }
      if (patch.body !== undefined && (typeof patch.body !== 'string' || !patch.body.trim())) {
        throw new StoreError('reviseKnowledgeEntry: body must be a non-empty string');
      }
      if (patch.tags !== undefined && !Array.isArray(patch.tags)) {
        throw new StoreError('reviseKnowledgeEntry: tags must be an array');
      }
      const apply = (): StoredKnowledgeEntry => {
        const current = db.prepare('SELECT * FROM knowledge_entries WHERE entry_id = ?').get(entryId) as KnowledgeEntryDbRow | undefined;
        if (!current) {
          throw new StoreError(`reviseKnowledgeEntry: unknown knowledge entry "${entryId}"`);
        }
        const ts = learningNow();
        const next = db.prepare(
          'SELECT COALESCE(MAX(revision), 0) AS n FROM knowledge_entry_revisions WHERE entry_id = ?',
        ).get(entryId) as { n: number };
        db.prepare(
          `INSERT INTO knowledge_entry_revisions(entry_id, revision, title, body, tags_json, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
        ).run(entryId, next.n + 1, current.title, current.body, current.tags_json, ts);
        db.prepare(
          'UPDATE knowledge_entries SET title = ?, body = ?, tags_json = ?, updated_at = ? WHERE entry_id = ?',
        ).run(
          patch.title ?? current.title,
          patch.body ?? current.body,
          patch.tags !== undefined ? JSON.stringify([...patch.tags]) : current.tags_json,
          ts,
          entryId,
        );
        const row = db.prepare('SELECT * FROM knowledge_entries WHERE entry_id = ?').get(entryId) as unknown as KnowledgeEntryDbRow;
        return toKnowledgeEntry(row);
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    listKnowledgeEntryRevisions(entryId: string): StoredKnowledgeEntryRevision[] {
      assertOpen();
      const rows = db.prepare('SELECT * FROM knowledge_entry_revisions WHERE entry_id = ? ORDER BY revision').all(entryId) as unknown as KnowledgeEntryRevisionDbRow[];
      return rows.map(toKnowledgeEntryRevision);
    },

    listKnowledgeIndexRowsForEntry(entryId: string): StoredKnowledgeIndexRow[] {
      assertOpen();
      const rows = db.prepare('SELECT * FROM knowledge_index_rows WHERE entry_id = ? ORDER BY entry_id').all(entryId) as unknown as KnowledgeIndexRowDbRow[];
      return rows.map(toKnowledgeIndexRow);
    },

    deleteKnowledgeEntry(entryId: string): boolean {
      assertOpen();
      const apply = (): boolean => {
        // Index rows and revision snapshots cascade from the entry row, so
        // entry + index rows are removed in this one transaction; referenced
        // evidence rows are never touched (design D9).
        db.prepare('DELETE FROM knowledge_index_rows WHERE entry_id = ?').run(entryId);
        const info = db.prepare('DELETE FROM knowledge_entries WHERE entry_id = ?').run(entryId);
        return info.changes > 0;
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    seedResourceRecordsIfEmpty(records: readonly StoredResourceRecord[]): string[] {
      assertOpen();
      // Fail-closed validation at the port BEFORE the emptiness check and
      // before any write (R-P04d): a corrupt batch refuses the batch even
      // on a non-empty catalogue, and never partially lands.
      for (const record of records) assertResourceRecordClean(record);
      const apply = (): string[] => {
        const count = db.prepare('SELECT COUNT(*) AS n FROM resource_records').get() as { n: number };
        if (count.n > 0) return [];
        const insert = db.prepare(
          `INSERT INTO resource_records(resource_id, category, provider, plan, license_or_terms, cost_class, currency, known_limits, usage_status, requires_card, regions_json, commercial_use, data_policy, expires_at, last_verified_at, source_urls_json, trust_state, alternatives_json, approval_scope)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        );
        const seeded: string[] = [];
        for (const record of records) {
          insert.run(
            record.resource_id, record.category, record.provider, record.plan, record.license_or_terms,
            record.cost_class, record.currency ?? null, record.known_limits ?? null, record.usage_status ?? null,
            record.requires_card === null || record.requires_card === undefined ? null : record.requires_card ? 1 : 0,
            record.regions ? JSON.stringify(record.regions) : null,
            record.commercial_use === null || record.commercial_use === undefined ? null : record.commercial_use ? 1 : 0,
            record.data_policy ?? null, record.expires_at ?? null, record.last_verified_at,
            JSON.stringify(record.source_urls ?? []), record.trust_state,
            record.alternatives ? JSON.stringify(record.alternatives) : null, record.approval_scope ?? null,
          );
          seeded.push(record.resource_id);
        }
        return seeded;
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    insertSkillIntake(input: InsertSkillIntakeInput): void {
      assertOpen();
      if (!input.id || !input.id.trim()) throw new StoreError('insertSkillIntake: id is required');
      if (!input.quarantinePath || !input.quarantinePath.trim()) throw new StoreError('insertSkillIntake: quarantine_path is required');
      if (!input.sourceName || !input.sourceName.trim()) throw new StoreError('insertSkillIntake: source_name is required');
      const insert = (): void => {
        const ts = now();
        db.prepare(
          `INSERT INTO skill_intakes(id, quarantine_path, source_name, kind, origin, licence, tree_digest,
             provisional_risk, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, NULL, NULL, NULL, 'quarantined', ?, ?)`,
        ).run(input.id, input.quarantinePath, input.sourceName, input.kind ?? 'skill', input.origin ?? null, ts, ts);
      };
      if (db.isTransaction) { insert(); return; }
      withTransaction(insert);
    },

    getSkillIntake(id: string): StoredSkillIntake | null {
      assertOpen();
      const row = db.prepare('SELECT * FROM skill_intakes WHERE id = ?').get(id) as SkillIntakeDbRow | undefined;
      return row ? toSkillIntake(row) : null;
    },

    listSkillIntakes(status?: string): StoredSkillIntake[] {
      assertOpen();
      const rows = (
        status === undefined
          ? db.prepare('SELECT * FROM skill_intakes ORDER BY id').all()
          : db.prepare('SELECT * FROM skill_intakes WHERE status = ? ORDER BY id').all(status)
      ) as unknown as SkillIntakeDbRow[];
      return rows.map(toSkillIntake);
    },

    updateSkillInspection(id: string, input: UpdateSkillInspectionInput): void {
      assertOpen();
      if (!input.status || !input.status.trim()) throw new StoreError('updateSkillInspection: status is required');
      const apply = (): void => {
        const info = db
          .prepare(
            `UPDATE skill_intakes SET licence = ?, tree_digest = ?, provisional_risk = ?,
               status = ?, updated_at = ? WHERE id = ?`,
          )
          .run(input.licence, input.treeDigest, input.provisionalRisk, input.status, now(), id);
        if (info.changes === 0) throw new StoreError(`updateSkillInspection: skill intake ${id} not found`);
      };
      if (db.isTransaction) { apply(); return; }
      withTransaction(apply);
    },

    updateSkillStatus(id: string, status: string): void {
      assertOpen();
      if (!status || !status.trim()) throw new StoreError('updateSkillStatus: status is required');
      const apply = (): void => {
        const info = db
          .prepare('UPDATE skill_intakes SET status = ?, updated_at = ? WHERE id = ?')
          .run(status, now(), id);
        if (info.changes === 0) throw new StoreError(`updateSkillStatus: skill intake ${id} not found`);
      };
      if (db.isTransaction) { apply(); return; }
      withTransaction(apply);
    },

    replaceSkillFindings(intakeId: string, findings: readonly SkillFindingInput[]): void {
      assertOpen();
      const replace = (): void => {
        db.prepare('DELETE FROM skill_findings WHERE intake_id = ?').run(intakeId);
        const insert = db.prepare(
          `INSERT INTO skill_findings(intake_id, scanner, scanner_version, severity, code, file_path, line, message)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        );
        for (const finding of findings) {
          insert.run(
            intakeId,
            finding.scanner ?? 'builtin',
            finding.scannerVersion ?? null,
            finding.severity,
            finding.code,
            finding.filePath ?? null,
            finding.line ?? null,
            finding.message,
          );
        }
      };
      if (db.isTransaction) { replace(); return; }
      withTransaction(replace);
    },

    listSkillFindings(intakeId: string): StoredSkillFinding[] {
      assertOpen();
      const rows = db
        .prepare('SELECT * FROM skill_findings WHERE intake_id = ? ORDER BY id')
        .all(intakeId) as unknown as SkillFindingDbRow[];
      return rows.map(toSkillFinding);
    },

    recordSkillScanRun(input: RecordSkillScanRunInput): number {
      assertOpen();
      if (!input.scanner || !input.scanner.trim()) throw new StoreError('recordSkillScanRun: scanner is required');
      if (!Number.isInteger(input.findingCount) || input.findingCount < 0) {
        throw new StoreError('recordSkillScanRun: finding_count must be a non-negative integer');
      }
      const record = (): number => {
        const info = db
          .prepare(
            `INSERT INTO skill_scan_runs(intake_id, scanner, scanner_version, completed, finding_count, created_at)
             VALUES (?, ?, ?, ?, ?, ?)`,
          )
          .run(input.intakeId, input.scanner, input.scannerVersion ?? null, input.completed ? 1 : 0, input.findingCount, now());
        return Number(info.lastInsertRowid);
      };
      if (db.isTransaction) return record();
      return withTransaction(record);
    },

    listSkillScanRuns(intakeId: string): StoredSkillScanRun[] {
      assertOpen();
      const rows = db
        .prepare('SELECT * FROM skill_scan_runs WHERE intake_id = ? ORDER BY id')
        .all(intakeId) as unknown as SkillScanRunDbRow[];
      return rows.map(toSkillScanRun);
    },

    recordSkillApproval(input: RecordSkillApprovalInput): number {
      assertOpen();
      if (!input.treeDigest || !input.treeDigest.trim()) throw new StoreError('recordSkillApproval: tree_digest is required');
      if (!input.approver || !input.approver.trim()) throw new StoreError('recordSkillApproval: approver is required');
      if (!input.kind || !input.kind.trim()) throw new StoreError('recordSkillApproval: kind is required');
      const record = (): number => {
        const info = db
          .prepare(
            `INSERT INTO skill_approvals(intake_id, tree_digest, approver, kind, reason, created_at)
             VALUES (?, ?, ?, ?, ?, ?)`,
          )
          .run(input.intakeId, input.treeDigest, input.approver, input.kind, input.reason ?? null, now());
        return Number(info.lastInsertRowid);
      };
      if (db.isTransaction) return record();
      return withTransaction(record);
    },

    listSkillApprovals(intakeId: string): StoredSkillApproval[] {
      assertOpen();
      const rows = db
        .prepare('SELECT * FROM skill_approvals WHERE intake_id = ? ORDER BY id')
        .all(intakeId) as unknown as SkillApprovalDbRow[];
      return rows.map(toSkillApproval);
    },

    // --- M3-05 skill registry (migration 10, ADR-024) ---

    upsertSkillRegistryEntry(input: UpsertSkillRegistryEntryInput): StoredSkillRegistryEntry {
      assertOpen();
      if (!input.name || !input.name.trim()) throw new StoreError('upsertSkillRegistryEntry: name is required');
      if (!input.digest || !input.digest.trim()) throw new StoreError('upsertSkillRegistryEntry: digest is required');
      if (!input.approver || !input.approver.trim()) throw new StoreError('upsertSkillRegistryEntry: approver is required');
      if (!input.pinnedPath || !input.pinnedPath.trim()) throw new StoreError('upsertSkillRegistryEntry: pinned_path is required');
      if (!input.intakeId || !input.intakeId.trim()) throw new StoreError('upsertSkillRegistryEntry: intake_id is required');
      const apply = (): StoredSkillRegistryEntry => {
        if (digestRevokedInDb(db, input.name, input.digest)) {
          throw new StoreError(`upsertSkillRegistryEntry: ${input.name}@${input.digest} was revoked and cannot be re-registered`);
        }
        const ts = now();
        db.prepare('UPDATE skill_registry SET is_active = 0, updated_at = ? WHERE name = ?')
          .run(ts, input.name);
        db.prepare(
          `INSERT INTO skill_registry(name, digest, origin, licence, scanner_versions_json,
             findings_json, approver, approved_at, status, is_active, pinned_path, intake_id,
             created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', 1, ?, ?, ?, ?)
           ON CONFLICT(name, digest) DO UPDATE SET
             origin = excluded.origin, licence = excluded.licence,
             scanner_versions_json = excluded.scanner_versions_json,
             findings_json = excluded.findings_json, approver = excluded.approver,
             approved_at = excluded.approved_at, status = 'active', is_active = 1,
             pinned_path = excluded.pinned_path, intake_id = excluded.intake_id,
             updated_at = excluded.updated_at`,
        ).run(
          input.name,
          input.digest,
          input.origin ?? null,
          input.licence ?? null,
          JSON.stringify(input.scannerVersions ?? []),
          JSON.stringify(input.findings ?? []),
          input.approver,
          input.approvedAt,
          input.pinnedPath,
          input.intakeId,
          ts,
          ts,
        );
        const row = db
          .prepare('SELECT * FROM skill_registry WHERE name = ? AND digest = ?')
          .get(input.name, input.digest) as SkillRegistryDbRow | undefined;
        if (!row) throw new StoreError(`upsertSkillRegistryEntry: ${input.name}@${input.digest} not stored`);
        return toSkillRegistryEntry(row);
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    getSkillRegistryEntry(name: string, digest: string): StoredSkillRegistryEntry | null {
      assertOpen();
      const row = db
        .prepare('SELECT * FROM skill_registry WHERE name = ? AND digest = ?')
        .get(name, digest) as SkillRegistryDbRow | undefined;
      return row ? toSkillRegistryEntry(row) : null;
    },

    getActiveSkillRegistryEntry(name: string): StoredSkillRegistryEntry | null {
      assertOpen();
      const row = db
        .prepare("SELECT * FROM skill_registry WHERE name = ? AND is_active = 1 AND status = 'active'")
        .get(name) as SkillRegistryDbRow | undefined;
      return row ? toSkillRegistryEntry(row) : null;
    },

    listSkillRegistryEntries(name: string): StoredSkillRegistryEntry[] {
      assertOpen();
      const rows = db
        .prepare('SELECT * FROM skill_registry WHERE name = ? ORDER BY approved_at DESC, digest')
        .all(name) as unknown as SkillRegistryDbRow[];
      return rows.map(toSkillRegistryEntry);
    },

    listAllSkillRegistryEntries(): StoredSkillRegistryEntry[] {
      assertOpen();
      const rows = db
        .prepare('SELECT * FROM skill_registry ORDER BY name, approved_at DESC, digest')
        .all() as unknown as SkillRegistryDbRow[];
      return rows.map(toSkillRegistryEntry);
    },

    revokeSkillRegistryEntry(name: string, digest: string): StoredSkillRegistryEntry {
      assertOpen();
      const apply = (): StoredSkillRegistryEntry => {
        const ts = now();
        const info = db
          .prepare(
            "UPDATE skill_registry SET status = 'revoked', is_active = 0, updated_at = ? WHERE name = ? AND digest = ?",
          )
          .run(ts, name, digest);
        if (info.changes === 0) {
          throw new StoreError(`revokeSkillRegistryEntry: unknown skill ${name}@${digest}`);
        }
        db.prepare(
          'INSERT INTO skill_revoked_digests(name, digest, created_at) VALUES (?, ?, ?) ON CONFLICT(name, digest) DO NOTHING',
        ).run(name, digest, ts);
        const row = db
          .prepare('SELECT * FROM skill_registry WHERE name = ? AND digest = ?')
          .get(name, digest) as SkillRegistryDbRow | undefined;
        return toSkillRegistryEntry(row as SkillRegistryDbRow);
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    rollbackSkillRegistryEntry(name: string, digest: string): StoredSkillRegistryEntry {
      assertOpen();
      const apply = (): StoredSkillRegistryEntry => {
        const row = db
          .prepare('SELECT * FROM skill_registry WHERE name = ? AND digest = ?')
          .get(name, digest) as SkillRegistryDbRow | undefined;
        if (!row) throw new StoreError(`rollbackSkillRegistryEntry: unknown skill ${name}@${digest}`);
        if (row.status === 'revoked' || digestRevokedInDb(db, name, digest)) {
          throw new StoreError(`rollbackSkillRegistryEntry: ${name}@${digest} was revoked`);
        }
        const approval = db
          .prepare(
            'SELECT 1 AS ok FROM skill_approvals WHERE intake_id = ? AND tree_digest = ? LIMIT 1',
          )
          .get(row.intake_id, digest) as { ok: number } | undefined;
        if (!approval) {
          throw new StoreError(`rollbackSkillRegistryEntry: no recorded approval for ${name}@${digest}`);
        }
        const ts = now();
        db.prepare('UPDATE skill_registry SET is_active = 0, updated_at = ? WHERE name = ?')
          .run(ts, name);
        db.prepare('UPDATE skill_registry SET is_active = 1, updated_at = ? WHERE name = ? AND digest = ?')
          .run(ts, name, digest);
        const updated = db
          .prepare('SELECT * FROM skill_registry WHERE name = ? AND digest = ?')
          .get(name, digest) as SkillRegistryDbRow | undefined;
        return toSkillRegistryEntry(updated as SkillRegistryDbRow);
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    isSkillDigestRevoked(name: string, digest: string): boolean {
      assertOpen();
      return digestRevokedInDb(db, name, digest);
    },

    getSkillAgentPath(agentId: string, platform: string): StoredSkillAgentPath | null {
      assertOpen();
      const row = db
        .prepare('SELECT * FROM skill_agent_paths WHERE agent_id = ? AND platform = ?')
        .get(agentId, platform) as SkillAgentPathDbRow | undefined;
      return row ? toSkillAgentPath(row) : null;
    },

    setSkillAgentPath(input: SetSkillAgentPathInput): StoredSkillAgentPath {
      assertOpen();
      if (!input.agentId || !input.agentId.trim()) throw new StoreError('setSkillAgentPath: agent_id is required');
      if (!input.platform || !input.platform.trim()) throw new StoreError('setSkillAgentPath: platform is required');
      if (!input.path || !input.path.trim()) throw new StoreError('setSkillAgentPath: path is required');
      const apply = (): StoredSkillAgentPath => {
        const ts = now();
        db.prepare(
          `INSERT INTO skill_agent_paths(agent_id, platform, path, verified, updated_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(agent_id, platform) DO UPDATE SET
             path = excluded.path, verified = excluded.verified, updated_at = excluded.updated_at`,
        ).run(input.agentId, input.platform, input.path, input.verified ? 1 : 0, ts);
        const row = db
          .prepare('SELECT * FROM skill_agent_paths WHERE agent_id = ? AND platform = ?')
          .get(input.agentId, input.platform) as SkillAgentPathDbRow | undefined;
        return toSkillAgentPath(row as SkillAgentPathDbRow);
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    listSkillAgentPaths(): StoredSkillAgentPath[] {
      assertOpen();
      const rows = db
        .prepare('SELECT * FROM skill_agent_paths ORDER BY agent_id, platform')
        .all() as unknown as SkillAgentPathDbRow[];
      return rows.map(toSkillAgentPath);
    },

    listPackInstallations(): StoredPackInstallation[] {
      assertOpen();
      const rows = db
        .prepare('SELECT * FROM pack_installations ORDER BY id, version, digest')
        .all() as Array<Record<string, unknown>>;
      return rows.map(packInstallationFromRow);
    },

    insertPackInstallation(input: InsertPackInstallationInput): StoredPackInstallation {
      assertOpen();
      if (!input.id || !input.version || !input.digest) throw new StoreError('insertPackInstallation: id, version and digest are required');
      if (!Number.isFinite(input.measuredBytes) || input.measuredBytes < 0) throw new StoreError('insertPackInstallation: measuredBytes must be a non-negative number');
      return withTransaction(() => {
        const existing = db
          .prepare('SELECT 1 ok FROM pack_installations WHERE id = ? AND version = ? AND digest = ?')
          .get(input.id, input.version, input.digest);
        if (existing) throw new StoreError(`pack installation already exists: ${input.id}@${input.version} (${input.digest.slice(0, 12)})`);
        const ts = now();
        db.prepare(
          `INSERT INTO pack_installations(id, version, digest, state, measured_bytes, manifest_json, tier, source_kind, source_label, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).run(
          input.id, input.version, input.digest, input.state ?? 'installed', input.measuredBytes,
          JSON.stringify(input.manifest ?? {}), input.tier ?? 'local', input.sourceKind ?? null, input.sourceLabel ?? null, ts, ts,
        );
        const row = db.prepare('SELECT * FROM pack_installations WHERE id = ? AND version = ? AND digest = ?').get(input.id, input.version, input.digest) as Record<string, unknown>;
        return packInstallationFromRow(row);
      });
    },

    setPackInstallationState(id: string, version: string, digest: string, state: PackLifecycleState): StoredPackInstallation {
      assertOpen();
      if (state !== 'installed' && state !== 'active' && state !== 'disabled') throw new StoreError(`invalid pack state: ${String(state)}`);
      return withTransaction(() => {
        const info = db
          .prepare('UPDATE pack_installations SET state = ?, updated_at = ? WHERE id = ? AND version = ? AND digest = ?')
          .run(state, now(), id, version, digest);
        if (info.changes === 0) throw new StoreError(`pack installation not found: ${id}@${version}`);
        const row = db.prepare('SELECT * FROM pack_installations WHERE id = ? AND version = ? AND digest = ?').get(id, version, digest) as Record<string, unknown>;
        return packInstallationFromRow(row);
      });
    },

    deletePackInstallation(id: string, version: string, digest: string): boolean {
      assertOpen();
      return withTransaction(() => {
        const info = db.prepare('DELETE FROM pack_installations WHERE id = ? AND version = ? AND digest = ?').run(id, version, digest);
        db.prepare('DELETE FROM pack_references WHERE pack_id = ? AND pack_version = ? AND pack_digest = ?').run(id, version, digest);
        return info.changes > 0;
      });
    },

    listPackReferences(filter: PackReferenceFilter = {}): StoredPackReference[] {
      assertOpen();
      const clauses: string[] = [];
      const params: Array<string> = [];
      if (filter.packId !== undefined) { clauses.push('pack_id = ?'); params.push(filter.packId); }
      if (filter.packVersion !== undefined) { clauses.push('pack_version = ?'); params.push(filter.packVersion); }
      if (filter.packDigest !== undefined) { clauses.push('pack_digest = ?'); params.push(filter.packDigest); }
      if (filter.referrerKind !== undefined) { clauses.push('referrer_kind = ?'); params.push(filter.referrerKind); }
      if (filter.referrerId !== undefined) { clauses.push('referrer_id = ?'); params.push(filter.referrerId); }
      const where = clauses.length > 0 ? ` WHERE ${clauses.join(' AND ')}` : '';
      const rows = db
        .prepare(`SELECT * FROM pack_references${where} ORDER BY pack_id, pack_version, referrer_kind, referrer_id`)
        .all(...params) as Array<Record<string, unknown>>;
      return rows.map((r) => ({
        packId: String(r.pack_id), packVersion: String(r.pack_version), packDigest: String(r.pack_digest),
        referrerKind: String(r.referrer_kind), referrerId: String(r.referrer_id), pinned: Number(r.pinned) === 1, createdAt: Number(r.created_at),
      }));
    },

    insertPackReference(input: InsertPackReferenceInput): StoredPackReference {
      assertOpen();
      if (!input.packId || !input.packVersion || !input.packDigest || !input.referrerKind || !input.referrerId) {
        throw new StoreError('insertPackReference: pack identity and referrer are required');
      }
      return withTransaction(() => {
        const ts = now();
        db.prepare(
          `INSERT INTO pack_references(pack_id, pack_version, pack_digest, referrer_kind, referrer_id, pinned, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(pack_id, pack_version, pack_digest, referrer_kind, referrer_id) DO UPDATE SET pinned = excluded.pinned`,
        ).run(input.packId, input.packVersion, input.packDigest, input.referrerKind, input.referrerId, input.pinned === true ? 1 : 0, ts);
        const row = db
          .prepare('SELECT * FROM pack_references WHERE pack_id = ? AND pack_version = ? AND pack_digest = ? AND referrer_kind = ? AND referrer_id = ?')
          .get(input.packId, input.packVersion, input.packDigest, input.referrerKind, input.referrerId) as Record<string, unknown>;
        return {
          packId: String(row.pack_id), packVersion: String(row.pack_version), packDigest: String(row.pack_digest),
          referrerKind: String(row.referrer_kind), referrerId: String(row.referrer_id), pinned: Number(row.pinned) === 1, createdAt: Number(row.created_at),
        };
      });
    },

    deletePackReference(input: { packId: string; packVersion: string; packDigest: string; referrerKind: string; referrerId: string }): boolean {
      assertOpen();
      const info = db
        .prepare('DELETE FROM pack_references WHERE pack_id = ? AND pack_version = ? AND pack_digest = ? AND referrer_kind = ? AND referrer_id = ?')
        .run(input.packId, input.packVersion, input.packDigest, input.referrerKind, input.referrerId);
      return info.changes > 0;
    },

    insertPackOperation(input: InsertPackOperationInput): StoredPackOperation {
      assertOpen();
      return withTransaction(() => {
        const ts = now();
        db.prepare(
          `INSERT INTO pack_operations(id, kind, pack_id, pack_version, pack_digest, state, planned_bytes, detail, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        ).run(input.id, input.kind, input.packId ?? null, input.packVersion ?? null, input.packDigest ?? null, input.state, input.plannedBytes ?? null, input.detail ?? null, ts, ts);
        return packOperationFromRow(db.prepare('SELECT * FROM pack_operations WHERE id = ?').get(input.id) as Record<string, unknown>);
      });
    },

    updatePackOperation(id: string, state: string, detail?: string | null): StoredPackOperation | null {
      assertOpen();
      return withTransaction(() => {
        const info = db
          .prepare('UPDATE pack_operations SET state = ?, detail = COALESCE(?, detail), updated_at = ? WHERE id = ?')
          .run(state, detail ?? null, now(), id);
        if (info.changes === 0) return null;
        return packOperationFromRow(db.prepare('SELECT * FROM pack_operations WHERE id = ?').get(id) as Record<string, unknown>);
      });
    },

    listPackOperations(): StoredPackOperation[] {
      assertOpen();
      const rows = db.prepare('SELECT * FROM pack_operations ORDER BY created_at, id').all() as Array<Record<string, unknown>>;
      return rows.map(packOperationFromRow);
    },

    setPackInstallationTier(id: string, version: string, digest: string, tier: PackTrustTier): StoredPackInstallation {
      assertOpen();
      if (tier !== 'built-in' && tier !== 'local' && tier !== 'revoked') throw new StoreError(`invalid pack tier: ${String(tier)}`);
      return withTransaction(() => {
        const info = db
          .prepare('UPDATE pack_installations SET tier = ?, updated_at = ? WHERE id = ? AND version = ? AND digest = ?')
          .run(tier, now(), id, version, digest);
        if (info.changes === 0) throw new StoreError(`pack installation not found: ${id}@${version}`);
        const row = db.prepare('SELECT * FROM pack_installations WHERE id = ? AND version = ? AND digest = ?').get(id, version, digest) as Record<string, unknown>;
        return packInstallationFromRow(row);
      });
    },

    recordPackQuarantine(input: RecordPackQuarantineInput): StoredPackQuarantine {
      assertOpen();
      if (!input.id || !input.version || !input.digest || !input.reason) throw new StoreError('recordPackQuarantine: id, version, digest and reason are required');
      return withTransaction(() => {
        const ts = now();
        db.prepare(
          `INSERT INTO pack_quarantine(id, version, digest, reason, recorded_at, cleared_at)
           VALUES (?, ?, ?, ?, ?, NULL)
           ON CONFLICT(id, version, digest) DO UPDATE SET reason = excluded.reason, recorded_at = excluded.recorded_at, cleared_at = NULL`,
        ).run(input.id, input.version, input.digest, input.reason, ts);
        return packQuarantineFromRow(db.prepare('SELECT * FROM pack_quarantine WHERE id = ? AND version = ? AND digest = ?').get(input.id, input.version, input.digest) as Record<string, unknown>);
      });
    },

    getPackQuarantine(id: string, version: string, digest: string): StoredPackQuarantine | null {
      assertOpen();
      const row = db.prepare('SELECT * FROM pack_quarantine WHERE id = ? AND version = ? AND digest = ?').get(id, version, digest) as Record<string, unknown> | undefined;
      return row ? packQuarantineFromRow(row) : null;
    },

    listPackQuarantine(): StoredPackQuarantine[] {
      assertOpen();
      return (db.prepare('SELECT * FROM pack_quarantine ORDER BY id, version, digest').all() as Array<Record<string, unknown>>).map(packQuarantineFromRow);
    },

    clearPackQuarantine(id: string, version: string, digest: string): boolean {
      assertOpen();
      const info = db.prepare('UPDATE pack_quarantine SET cleared_at = ? WHERE id = ? AND version = ? AND digest = ? AND cleared_at IS NULL').run(now(), id, version, digest);
      return info.changes > 0;
    },

    recordPackGrant(input: RecordPackGrantInput): StoredPackGrant {
      assertOpen();
      if (!input.id || !input.version || !input.digest || !input.capability) throw new StoreError('recordPackGrant: pack identity and capability are required');
      if (input.decision !== 'granted' && input.decision !== 'denied') throw new StoreError('recordPackGrant: decision must be granted or denied');
      return withTransaction(() => {
        const ts = now();
        db.prepare(
          `INSERT INTO pack_grants(id, version, digest, capability, decision, decided_at, decided_via)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id, version, digest, capability) DO UPDATE SET decision = excluded.decision, decided_at = excluded.decided_at, decided_via = excluded.decided_via`,
        ).run(input.id, input.version, input.digest, input.capability, input.decision, ts, input.decidedVia);
        return packGrantFromRow(db.prepare('SELECT * FROM pack_grants WHERE id = ? AND version = ? AND digest = ? AND capability = ?').get(input.id, input.version, input.digest, input.capability) as Record<string, unknown>);
      });
    },

    listPackGrants(filter: { id?: string; version?: string; digest?: string } = {}): StoredPackGrant[] {
      assertOpen();
      const clauses: string[] = [];
      const params: string[] = [];
      if (filter.id !== undefined) { clauses.push('id = ?'); params.push(filter.id); }
      if (filter.version !== undefined) { clauses.push('version = ?'); params.push(filter.version); }
      if (filter.digest !== undefined) { clauses.push('digest = ?'); params.push(filter.digest); }
      const where = clauses.length > 0 ? ` WHERE ${clauses.join(' AND ')}` : '';
      return (db.prepare(`SELECT * FROM pack_grants${where} ORDER BY id, version, digest, capability`).all(...params) as Array<Record<string, unknown>>).map(packGrantFromRow);
    },

    listInstallProfiles(): InstallProfileRecord[] {
      assertOpen();
      return (db.prepare('SELECT * FROM install_profiles ORDER BY rowid').all() as Array<Record<string, unknown>>).map(installProfileFromRow);
    },

    getInstallProfile(id: string): InstallProfileRecord | null {
      assertOpen();
      const row = db.prepare('SELECT * FROM install_profiles WHERE id = ?').get(id) as Record<string, unknown> | undefined;
      return row ? installProfileFromRow(row) : null;
    },

    upsertInstallProfile(input: UpsertInstallProfileInput): InstallProfileRecord {
      assertOpen();
      if (!input.id || !input.name) throw new StoreError('upsertInstallProfile: id and name are required');
      return withTransaction(() => {
        db.prepare(
          `INSERT INTO install_profiles(id, name, description, pack_ids, requires_learning_runtime, built_in, edited, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET name = excluded.name, description = excluded.description, pack_ids = excluded.pack_ids,
             requires_learning_runtime = excluded.requires_learning_runtime, built_in = excluded.built_in, edited = excluded.edited, updated_at = excluded.updated_at`,
        ).run(
          input.id,
          input.name,
          input.description,
          JSON.stringify(input.packIds),
          input.requiresLearningRuntime ? 1 : 0,
          input.builtIn ? 1 : 0,
          input.edited ? 1 : 0,
          now(),
        );
        const row = db.prepare('SELECT * FROM install_profiles WHERE id = ?').get(input.id) as Record<string, unknown>;
        return installProfileFromRow(row);
      });
    },

    getProfileState(): ProfileStateRecord {
      assertOpen();
      const row = db.prepare('SELECT * FROM profile_state WHERE id = 1').get() as Record<string, unknown> | undefined;
      if (!row) return { appliedProfileId: 'essential', appliedAt: 0, baselineLabel: null };
      return {
        appliedProfileId: String(row.applied_profile_id),
        appliedAt: Number(row.applied_at),
        baselineLabel: row.baseline_label === null || row.baseline_label === undefined ? null : String(row.baseline_label),
      };
    },

    setAppliedProfile(id: string): ProfileStateRecord {
      assertOpen();
      return withTransaction(() => {
        const existing = db.prepare('SELECT baseline_label FROM profile_state WHERE id = 1').get() as { baseline_label?: string | null } | undefined;
        const ts = now();
        db.prepare(
          `INSERT INTO profile_state(id, applied_profile_id, applied_at, baseline_label) VALUES (1, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET applied_profile_id = excluded.applied_profile_id, applied_at = excluded.applied_at`,
        ).run(id, ts, existing?.baseline_label ?? null);
        return this.getProfileState();
      });
    },

    getLearningPathGoal(): StoredLearningPathGoal | null {
      assertOpen();
      const row = db.prepare('SELECT path_id, updated_at FROM learning_path_goal WHERE id = 1').get() as
        | { path_id: string; updated_at: number }
        | undefined;
      return row ? { pathId: row.path_id, updatedAt: row.updated_at } : null;
    },

    setLearningPathGoal(pathId: string): StoredLearningPathGoal {
      assertOpen();
      if (typeof pathId !== 'string' || pathId.trim() === '') {
        throw new StoreError('setLearningPathGoal: pathId is required');
      }
      const ts = now();
      db.prepare(
        `INSERT INTO learning_path_goal(id, path_id, updated_at) VALUES (1, ?, ?)
         ON CONFLICT(id) DO UPDATE SET path_id = excluded.path_id, updated_at = excluded.updated_at`,
      ).run(pathId, ts);
      return { pathId, updatedAt: ts };
    },

    createIdeationSession(input: CreateIdeationSessionInput): IdeationSessionRow {
      assertOpen();
      if (!input.id || !input.adapter || !input.model) throw new StoreError('createIdeationSession: id, adapter and model are required');
      const ts = now();
      db.prepare(
        `INSERT INTO ideation_sessions(id, project_id, title, adapter, model, base_url, command, cost_class, policy, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        input.id,
        input.projectId ?? null,
        input.title ?? '',
        input.adapter,
        input.model,
        input.baseUrl ?? null,
        input.command ?? null,
        input.costClass,
        input.policy,
        ts,
        ts,
      );
      return this.getIdeationSession(input.id) as IdeationSessionRow;
    },

    getIdeationSession(id: string): IdeationSessionRow | null {
      assertOpen();
      const row = db.prepare('SELECT * FROM ideation_sessions WHERE id = ?').get(id) as Record<string, unknown> | undefined;
      if (!row) return null;
      return {
        id: String(row.id),
        projectId: row.project_id === null || row.project_id === undefined ? null : String(row.project_id),
        title: String(row.title),
        adapter: String(row.adapter),
        model: String(row.model),
        baseUrl: row.base_url === null || row.base_url === undefined ? null : String(row.base_url),
        command: row.command === null || row.command === undefined ? null : String(row.command),
        costClass: String(row.cost_class),
        policy: String(row.policy),
        createdAt: Number(row.created_at),
        updatedAt: Number(row.updated_at),
      };
    },

    listIdeationSessions(): IdeationSessionRow[] {
      assertOpen();
      const rows = db.prepare('SELECT * FROM ideation_sessions ORDER BY updated_at DESC, id').all() as Array<Record<string, unknown>>;
      return rows.map((row) => ({
        id: String(row.id),
        projectId: row.project_id === null || row.project_id === undefined ? null : String(row.project_id),
        title: String(row.title),
        adapter: String(row.adapter),
        model: String(row.model),
        baseUrl: row.base_url === null || row.base_url === undefined ? null : String(row.base_url),
        command: row.command === null || row.command === undefined ? null : String(row.command),
        costClass: String(row.cost_class),
        policy: String(row.policy),
        createdAt: Number(row.created_at),
        updatedAt: Number(row.updated_at),
      }));
    },

    updateIdeationSessionRoute(id: string, route: Pick<CreateIdeationSessionInput, 'adapter' | 'model' | 'baseUrl' | 'command' | 'costClass' | 'policy'>): IdeationSessionRow {
      assertOpen();
      if (!route.adapter || !route.model) throw new StoreError('updateIdeationSessionRoute: adapter and model are required');
      const info = db.prepare(
        'UPDATE ideation_sessions SET adapter = ?, model = ?, base_url = ?, command = ?, cost_class = ?, policy = ?, updated_at = ? WHERE id = ?',
      ).run(route.adapter, route.model, route.baseUrl ?? null, route.command ?? null, route.costClass, route.policy, now(), id);
      if (Number(info.changes) === 0) throw new StoreError(`unknown ideation session: ${id}`);
      return this.getIdeationSession(id) as IdeationSessionRow;
    },

    renameIdeationSession(id: string, title: string): IdeationSessionRow {
      assertOpen();
      const info = db.prepare('UPDATE ideation_sessions SET title = ? WHERE id = ?').run(title, id);
      if (Number(info.changes) === 0) throw new StoreError(`unknown ideation session: ${id}`);
      return this.getIdeationSession(id) as IdeationSessionRow;
    },

    deleteIdeationSession(id: string): boolean {
      return withTransaction(() => {
        db.prepare('DELETE FROM ideation_messages WHERE session_id = ?').run(id);
        return Number(db.prepare('DELETE FROM ideation_sessions WHERE id = ?').run(id).changes) > 0;
      });
    },

    addIdeationMessage(sessionId: string, role: string, content: string): IdeationMessageRow {
      assertOpen();
      if (!this.getIdeationSession(sessionId)) throw new StoreError(`unknown ideation session: ${sessionId}`);
      const ts = now();
      const info = db.prepare('INSERT INTO ideation_messages(session_id, role, content, created_at) VALUES (?, ?, ?, ?)').run(sessionId, role, content, ts);
      db.prepare('UPDATE ideation_sessions SET updated_at = ? WHERE id = ?').run(ts, sessionId);
      return { id: Number(info.lastInsertRowid), sessionId, role, content, createdAt: ts };
    },

    listIdeationMessages(sessionId: string): IdeationMessageRow[] {
      assertOpen();
      const rows = db.prepare('SELECT * FROM ideation_messages WHERE session_id = ? ORDER BY id').all(sessionId) as Array<Record<string, unknown>>;
      return rows.map((row) => ({
        id: Number(row.id),
        sessionId: String(row.session_id),
        role: String(row.role),
        content: String(row.content),
        createdAt: Number(row.created_at),
      }));
    },

    insertAgentSession(input: InsertAgentSessionInput): AgentSessionRow {
      assertOpen();
      if (!input.id || !input.projectId || !input.agentId || !input.cwd) {
        throw new StoreError('insertAgentSession: id, projectId, agentId and cwd are required');
      }
      const ts = now();
      db.prepare(
        `INSERT INTO agent_sessions(id, project_id, task_id, agent_id, model, name, cwd, branch, worktree, argv_json, status, exit_code, sandbox, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'running', NULL, 'L0', ?, ?)`,
      ).run(input.id, input.projectId, input.taskId ?? null, input.agentId, input.model ?? null, input.name, input.cwd,
        input.branch ?? null, input.worktree ?? null, JSON.stringify([...input.argv]), ts, ts);
      return this.getAgentSession(input.id) as AgentSessionRow;
    },

    getAgentSession(id: string): AgentSessionRow | null {
      assertOpen();
      const row = db.prepare('SELECT * FROM agent_sessions WHERE id = ?').get(id) as Record<string, unknown> | undefined;
      return row === undefined ? null : toAgentSession(row);
    },

    listAgentSessions(filter?: { projectId?: string }): AgentSessionRow[] {
      assertOpen();
      const rows = (filter?.projectId !== undefined
        ? db.prepare('SELECT * FROM agent_sessions WHERE project_id = ? ORDER BY created_at, id').all(filter.projectId)
        : db.prepare('SELECT * FROM agent_sessions ORDER BY created_at, id').all()) as Array<Record<string, unknown>>;
      return rows.map(toAgentSession);
    },

    updateAgentSession(id: string, fields: { status?: AgentSessionStatus; exitCode?: number | null; argv?: readonly string[] }): AgentSessionRow {
      assertOpen();
      const sets: string[] = ['updated_at = ?'];
      const values: SQLInputValue[] = [now()];
      if (fields.status !== undefined) { sets.push('status = ?'); values.push(fields.status); }
      if (fields.exitCode !== undefined) { sets.push('exit_code = ?'); values.push(fields.exitCode); }
      if (fields.argv !== undefined) { sets.push('argv_json = ?'); values.push(JSON.stringify([...fields.argv])); }
      const info = db.prepare(`UPDATE agent_sessions SET ${sets.join(', ')} WHERE id = ?`).run(...values, id);
      if (info.changes === 0) throw new StoreError(`updateAgentSession: unknown session "${id}"`);
      return this.getAgentSession(id) as AgentSessionRow;
    },

    deleteAgentSession(id: string): boolean {
      assertOpen();
      return db.prepare('DELETE FROM agent_sessions WHERE id = ?').run(id).changes > 0;
    },

    getRouterSource(id: string): RouterSourceRow | null {
      assertOpen();
      const row = db.prepare('SELECT * FROM router_sources WHERE id = ?').get(id) as Record<string, unknown> | undefined;
      return row === undefined ? null : toRouterSource(row);
    },

    listRouterSources(): RouterSourceRow[] {
      assertOpen();
      return (db.prepare('SELECT * FROM router_sources ORDER BY id').all() as Array<Record<string, unknown>>).map(toRouterSource);
    },

    upsertRouterSource(id: string, patch: RouterSourcePatch): RouterSourceRow {
      assertOpen();
      if (!id || !id.trim()) throw new StoreError('upsertRouterSource: id is required');
      const apply = (): RouterSourceRow => {
        const ts = now();
        db.prepare('INSERT OR IGNORE INTO router_sources(id, updated_at) VALUES (?, ?)').run(id, ts);
        const sets: string[] = ['updated_at = ?'];
        const values: SQLInputValue[] = [ts];
        if (patch.enabled !== undefined) { sets.push('enabled = ?'); values.push(patch.enabled === null ? null : patch.enabled ? 1 : 0); }
        if (patch.priority !== undefined) { sets.push('priority = ?'); values.push(patch.priority); }
        if (patch.keyId !== undefined) { sets.push('key_id = ?'); values.push(patch.keyId); }
        if (patch.accountId !== undefined) { sets.push('account_id = ?'); values.push(patch.accountId); }
        if (patch.consentedAt !== undefined) { sets.push('consented_at = ?'); values.push(patch.consentedAt); }
        if (patch.consentDigest !== undefined) { sets.push('consent_digest = ?'); values.push(patch.consentDigest); }
        db.prepare(`UPDATE router_sources SET ${sets.join(', ')} WHERE id = ?`).run(...values, id);
        return this.getRouterSource(id) as RouterSourceRow;
      };
      if (db.isTransaction) return apply();
      return withTransaction(apply);
    },

    addRouterUsage(source: string, day: string, tokens: number): RouterUsageRow {
      assertOpen();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new StoreError(`addRouterUsage: day must be YYYY-MM-DD, got "${day}"`);
      const add = Number.isFinite(tokens) && tokens > 0 ? Math.round(tokens) : 0;
      db.prepare(
        `INSERT INTO router_usage(source, day, requests, tokens) VALUES (?, ?, 1, ?)
         ON CONFLICT(source, day) DO UPDATE SET requests = requests + 1, tokens = tokens + excluded.tokens`,
      ).run(source, day, add);
      return toRouterUsage(db.prepare('SELECT * FROM router_usage WHERE source = ? AND day = ?').get(source, day) as Record<string, unknown>);
    },

    listRouterUsage(day: string): RouterUsageRow[] {
      assertOpen();
      return (db.prepare('SELECT * FROM router_usage WHERE day = ? ORDER BY source').all(day) as Array<Record<string, unknown>>).map(toRouterUsage);
    },

    close(): void {
      if (closed) return;
      closed = true;
      db.close();
    },
  };

  return store;
}
