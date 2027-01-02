// Store port types (ADR-017): the durable-store contract other modules use.
// Other modules import only `index.ts`; this file holds the shared shapes.

/** One forward-only schema migration. `sql` may contain multiple statements. */
export interface Migration {
  version: number;
  sql: string;
}

/** Options for `openStore`. */
export interface OpenStoreOptions {
  /** Injectable clock returning epoch milliseconds. Default `Date.now`. */
  now?: () => number;
  /** Migration list override (test seam). Defaults to the shipped migrations. */
  migrations?: readonly Migration[];
  /**
   * Write a verified snapshot next to the store
   * (`<path>.pre-migration-v<N>.db` plus a `.sha256` sidecar) before pending
   * forward migrations run. Default true for file stores; ignored for
   * `:memory:`. A failed snapshot refuses the open, so an upgrade never runs
   * without a recovery copy.
   */
  preMigrationSnapshot?: boolean;
}

/** A live lease row. `token` is the per-task fencing token. */
export interface Lease {
  id: number;
  taskId: string;
  projectId: string;
  owner: string;
  token: number;
  expiry: number;
  acquiredAt: number;
  renewedAt: number;
}

/** A checkpoint row as stored; `state` is the parsed JSON state. */
export interface StoredCheckpoint {
  id: number;
  taskId: string;
  projectId: string;
  attempt: number;
  state: unknown;
  progress: string | null;
  evidenceRef: string | null;
  createdAt: number;
}

/** An append-only event row. `id` is the future SSE id (ADR-018). */
export interface StoredEvent {
  id: number;
  projectId: string | null;
  taskId: string | null;
  kind: string;
  actor: string;
  payload: unknown;
  createdAt: number;
}

/** Input for `appendEvent`. */
export interface AppendEventInput {
  projectId?: string | null;
  taskId?: string | null;
  kind: string;
  actor: string;
  payload?: unknown;
}

/** Input for `listEvents`. */
export interface ListEventsInput {
  projectId?: string;
  /** Only events for this task (R-H13 conversation reads). */
  taskId?: string;
  /** Only events with id strictly greater than this (SSE Last-Event-ID resume). */
  afterId?: number;
  limit?: number;
  /** Newest-first (id DESC) instead of the default oldest-first (R-U04b re-review). */
  newestFirst?: boolean;
}

/** The Task contract row (living `task-lifecycle` spec, "Task contract"). */
export interface TaskRow {
  id: string;
  projectId: string;
  title?: string | null;
  objective?: string | null;
  sourceRequirement?: string | null;
  scopeIn?: string | null;
  scopeOut?: string | null;
  acceptanceCriteria?: string | null;
  expectedTests?: string | null;
  dependencies?: unknown;
  selectedSkills?: unknown;
  status: string;
  branch?: string | null;
  baseRef?: string | null;
  costCeiling?: unknown;
  attempt?: number;
  createdAt?: number;
  updatedAt?: number;
  /**
   * Persisted per-task eligibility context (ops-continuous-scheduler D3,
   * migration 15): leasing role, minimum context, reasoning requirement.
   * Written by `createTask`; read back by `leaseTask` so a restarted
   * controller evaluates the task with its stored context, not defaults.
   * Absent/`null` means the historical default (`worker`, unset, unset).
   */
  role?: 'worker' | 'architect' | 'reviewer' | string | null;
  minContext?: number | null;
  requireReasoning?: boolean | null;
  /**
   * The original task this one retries/requests changes from (R-N01
   * task-lifecycle-controls, migration 16). Durable so the audit/UI link
   * survives a restart; `null` on ordinary tasks.
   */
  retryOf?: string | null;
  /**
   * OpenSpec change link (R-U03b task-openspec-sync, migration 17): the
   * change folder name under the project's `openspec/changes/` (or its
   * archived suffix). `null` means a migration-era standalone task until
   * `devweft spec link` assigns one; manual creates always carry a name.
   */
  changeName?: string | null;
  /** Stable id of this task's line in that change's `tasks.md` (e.g. `1.1`). */
  specItemId?: string | null;
  /** live-agent-sessions (migration 31): the agent CLI id this task runs on; null = default selection. */
  agentId?: string | null;
  /** live-agent-sessions (migration 31): the model passed to that CLI; null = the candidate's. */
  model?: string | null;
}

/** Partial field write for `updateTaskFields` (R-N01): only present keys written. */
export interface TaskFieldUpdate {
  title?: string | null;
  objective?: string | null;
  acceptanceCriteria?: string | null;
  role?: string | null;
  retryOf?: string | null;
  /** OpenSpec change link (migration 17); only present keys are written. */
  changeName?: string | null;
  specItemId?: string | null;
  agentId?: string | null;
  model?: string | null;
}

/** Input for `acquireLease`. */
export interface AcquireLeaseInput {
  taskId: string;
  owner: string;
  ttlMs: number;
}

/** Input for `saveCheckpoint` (fenced). */
export interface SaveCheckpointInput {
  taskId: string;
  owner: string;
  token: number;
  attempt: number;
  state: unknown;
  progress?: string | null;
  evidenceRef?: string | null;
}

/** A `reviews` row as stored; `verdict` null means queued (DW-009). */
export interface StoredReview {
  id: number;
  taskId: string;
  projectId: string;
  reviewer: string | null;
  verdict: string | null;
  notes: string | null;
  createdAt: number;
  /** The reviewed commit, when pinned. */
  headSha?: string;
}

/** Input for `insertReview`. `projectId` is required (NOT NULL on the row). */
export interface InsertReviewInput {
  taskId: string;
  projectId: string;
  reviewer?: string | null;
  verdict?: string | null;
  notes?: string | null;
}

/** Filter for `listExpiredLeases`: project scope plus an optional clock override. */
export interface ExpiredLeasesFilter {
  projectId?: string;
  /** Epoch-ms instant judged against lease expiries. Defaults to the store clock. */
  now?: number;
}

/** Durable process identity for one attempt/lease (migration 3, M1-12). */
export interface RecordAttemptInput {
  taskId: string;
  owner: string;
  token: number;
  attempt: number;
  /** Worker process id; `null` when unknown (legacy rows). */
  pid?: number | null;
  /** Process start time in clock ticks since boot (`/proc/<pid>/stat` field 22); `null` unknown. */
  startTicks?: bigint | null;
  /** Kernel boot id (`/proc/sys/kernel/random/boot_id`); `null` unknown. */
  bootId?: string | null;
  /**
   * Agent definition id (`agents.id`) that launched the attempt
   * (R-U02b, migration 19). `null`/absent on legacy rows — unknown,
   * never guessed.
   */
  agentId?: string | null;
}

/** One attempt row: a lease plus the identity that proves which process ran it. */
export interface StoredAttempt {
  id: number;
  taskId: string;
  projectId: string;
  owner: string;
  token: number;
  attempt: number;
  pid: number | null;
  startTicks: bigint | null;
  bootId: string | null;
  recordedAt: number;
  /** Agent definition id that launched the attempt; `null` on legacy rows. */
  agentId: string | null;
}

/** One `accounts` row (migration 5, M2-03): identity reference + sign-in state only — never credentials (ADR-021). */
export interface StoredAccount {
  id: string;
  provider: string;
  signedIn: boolean;
  /** Epoch-ms sign-in time; `null` while signed out. */
  signedInAt: number | null;
}

/** Input for `upsertAccount`: identity reference only. */
export interface UpsertAccountInput {
  id: string;
  provider: string;
}

/** One `limit_pauses` row (migration 5, M2-03): the single store of pause/reset (ADR-021). */
export interface StoredLimitPause {
  accountId: string;
  /** Epoch-ms instant the pause ends. */
  pausedUntil: number;
  /** Where the pause/reset was sourced (official store or documented endpoint). */
  resetSource: string;
}

/** Input for `setLimitPause`. */
export interface SetLimitPauseInput {
  accountId: string;
  pausedUntil: number;
  resetSource: string;
}

/**
 * One stored catalogue snapshot row (migration 4, M2-01): a models.dev-shaped
 * entry for one provider/model. `entry` is the parsed JSON entry object.
 */
export interface CatalogueSnapshotRow {
  provider: string;
  model: string;
  entry: Record<string, unknown>;
}

/** Input row for `replaceCatalogueSnapshot` (same shape as the stored row). */
export type CatalogueSnapshotInput = CatalogueSnapshotRow;

/**
 * One stored overlay row (migration 4, M2-01): per-provider (model null) or
 * per-model access/training metadata, populated only from the reviewed
 * overlay loader. `trainsOnPrompts` undefined means not stated.
 */
export interface OverlayRow {
  provider: string;
  model: string | null;
  access: string;
  trainsOnPrompts?: boolean;
  tosSummary?: string;
  tosSource?: string;
  lastVerified?: string;
  source: string;
  verifiedBy?: string;
}

/** Input row for `replaceOverlayRows` (same shape as the stored row). */
export type OverlayRowInput = OverlayRow;

/**
 * One `evidence` row (migration 8, M3-06): a content-addressed artefact
 * recorded for a task attempt. `sha256` names the stored file under
 * `<data>/evidence/<sha256>`; `size` is the stored byte length. The matching
 * `evidence-recorded` event is the audit linkage (capability `task-lifecycle`).
 */
export interface StoredEvidence {
  id: number;
  taskId: string;
  projectId: string;
  attempt: number;
  kind: string;
  sha256: string;
  size: number;
  engine: string | null;
  recordedAt: number;
}

/** Input for `insertEvidence` (migration 8, M3-06). `projectId` comes from the task row. */
export interface InsertEvidenceInput {
  taskId: string;
  attempt: number;
  kind: string;
  /** Lowercase SHA-256 hex of the stored bytes (64 chars). */
  sha256: string;
  size: number;
  engine?: string | null;
}

/** Input for `interruptAttempt` (atomic interruption + release, M1-12). */
export interface InterruptAttemptInput {
  taskId: string;
  owner: string;
  token: number;
  /** Recorded in the `attempt-interrupted` event payload. */
  reason: string;
  /** Optional outcome label (`gone`, `live-stopped`, ...); defaults to `reason`. */
  outcome?: string;
}

/** Per-project leadership configuration row (migration 6, M2-06). */
export interface LeadershipConfig {
  projectId: string;
  /**
   * Ordered named architect candidates (owner ids); `null` means automatic
   * selection from the eligible set. A deputy is optional.
   */
  candidateIds: string[] | null;
  /** Anti-flap minimum hold time in ms (DW-010). */
  minHoldMs: number;
  /** Leadership lease TTL in ms applied on acquire/transfer. */
  leaseTtlMs: number;
  updatedAt: number;
}

/** Input for `setLeadershipConfig` (partial upsert). */
export interface SetLeadershipConfigInput {
  projectId: string;
  /** Ordered named candidates; omit to keep, `null` to switch to automatic. */
  candidateIds?: string[] | null;
  minHoldMs?: number | undefined;
  leaseTtlMs?: number | undefined;
}

/** The project's leadership lease row (migration 6, M2-06). `holder` null means vacant. */
export interface LeadershipLease {
  projectId: string;
  holder: string | null;
  token: number;
  expiry: number;
  acquiredAt: number;
  renewedAt: number;
  updatedAt: number;
}

/** Input for `acquireLeadershipLease` (compare-and-set). */
export interface AcquireLeadershipInput {
  projectId: string;
  holder: string;
  ttlMs: number;
}

/** Input for `transferLeadershipLease` (compare-and-set on the current holder/token). */
export interface TransferLeadershipInput {
  projectId: string;
  fromHolder: string;
  fromToken: number;
  toHolder: string;
  ttlMs: number;
}

/** Severity of a skill finding (migration 7, M3-03). */
export type SkillFindingSeverity = 'high' | 'medium' | 'low';

/**
 * One `skill_intakes` row (migration 7, M3-03, ADR-024). `licence` NULL means
 * unknown (never treated as known); `treeDigest`/`provisionalRisk` stay NULL
 * until the built-in inspection runs. `provisionalRisk` is the built-in-only
 * value; the final classification is M3-04.
 */
export interface StoredSkillIntake {
  id: string;
  quarantinePath: string;
  sourceName: string;
  /** Intake kind (migration 12, M7-02): `'skill'` (default/legacy) or `'plugin'`. */
  kind: string;
  origin: string | null;
  licence: string | null;
  treeDigest: string | null;
  provisionalRisk: SkillFindingSeverity | null;
  status: string;
  createdAt: number;
  updatedAt: number;
}

/** Input for `insertSkillIntake`. */
export interface InsertSkillIntakeInput {
  id: string;
  quarantinePath: string;
  sourceName: string;
  /** Intake kind (migration 12, M7-02); defaults to `'skill'`. */
  kind?: string;
  origin?: string | null;
}

/** Input for `updateSkillInspection`: the outcome of one built-in inspection. */
export interface UpdateSkillInspectionInput {
  licence: string | null;
  treeDigest: string;
  provisionalRisk: SkillFindingSeverity;
  status: string;
}

/**
 * One `skill_findings` row (migration 7, M3-03). All findings — built-in and
 * external-scanner alike — share this shape (ADR-024); external rows carry
 * their scanner name/version (M3-04 normalisation).
 */
export interface StoredSkillFinding {
  id: number;
  intakeId: string;
  scanner: string;
  scannerVersion: string | null;
  severity: SkillFindingSeverity;
  code: string;
  filePath: string | null;
  line: number | null;
  message: string;
}

/** Input row for `replaceSkillFindings` (builtin scanner by default). */
export interface SkillFindingInput {
  scanner?: string;
  scannerVersion?: string | null;
  severity: SkillFindingSeverity;
  code: string;
  filePath?: string | null;
  line?: number | null;
  message: string;
}

/** One `skill_scan_runs` row (migration 7, M3-03): recorded by M3-04. */
export interface StoredSkillScanRun {
  id: number;
  intakeId: string;
  scanner: string;
  scannerVersion: string | null;
  completed: boolean;
  findingCount: number;
  createdAt: number;
}

/** Input for `recordSkillScanRun`. */
export interface RecordSkillScanRunInput {
  intakeId: string;
  scanner: string;
  scannerVersion?: string | null;
  completed: boolean;
  findingCount: number;
}

/** One `skill_approvals` row (migration 7, M3-03): written by M3-04 policy. */
export interface StoredSkillApproval {
  id: number;
  intakeId: string;
  treeDigest: string;
  approver: string;
  kind: string;
  reason: string | null;
  createdAt: number;
}

/** Input for `recordSkillApproval`. */
export interface RecordSkillApprovalInput {
  intakeId: string;
  treeDigest: string;
  approver: string;
  kind: string;
  reason?: string | null;
}

/**
 * Approved remote mutation scopes (migration 9, M4-01; ADR-028). The store
 * validates against this set: unknown scopes are refused and never stored.
 */
export const REMOTE_SCOPES = ['push-task', 'push-ai', 'open-pr', 'read-issues', 'comment-issues'] as const;

/** One approved remote scope (ship-shape text; the wire type is `string`). */
export type RemoteScope = (typeof REMOTE_SCOPES)[number];

/**
 * One `remotes` row (migration 9, M4-01): project id, remote URL, the exact
 * user-approved scopes, the auth *method name* and — for `keychain-token` —
 * the keychain *reference*. There is deliberately no credential column
 * anywhere (ADR-021).
 */
export interface StoredRemote {
  projectId: string;
  url: string;
  scopes: readonly string[];
  auth: string;
  /** Keychain reference (name only); `null` unless auth is `keychain-token`. */
  keychainRef: string | null;
  createdAt: number;
  updatedAt: number;
}

/** Input for `upsertRemote`: the exact approved scopes and method name only. */
export interface UpsertRemoteInput {
  projectId: string;
  url: string;
  scopes: readonly string[];
  auth: string;
  keychainRef?: string | null;
}

// ---------------------------------------------------------------------------
// M3-05 skill registry (migration 10, ADR-024; DW-012/DW-022)
// ---------------------------------------------------------------------------

/** Status of one registered skill version (migration 10, M3-05). */
export type SkillRegistryStatus = 'active' | 'revoked';

/**
 * One `skill_registry` row (migration 10, M3-05): an approved skill version
 * pinned under `<data>/skills/<name>@<digest>/`. Keyed by name + digest;
 * `isActive` marks the current pinned version per name (rollback target).
 * Findings/scanner versions are the promotion-time snapshot of the intake's
 * records (the intake rows remain the retrieval path).
 */
export interface StoredSkillRegistryEntry {
  name: string;
  digest: string;
  origin: string | null;
  licence: string | null;
  scannerVersions: Array<{ scanner: string; version: string | null }>;
  findings: SkillFindingInput[];
  approver: string;
  approvedAt: number;
  status: SkillRegistryStatus;
  isActive: boolean;
  pinnedPath: string;
  intakeId: string;
  createdAt: number;
  updatedAt: number;
}

/** Input for `upsertSkillRegistryEntry` (M3-05). */
export interface UpsertSkillRegistryEntryInput {
  name: string;
  digest: string;
  origin?: string | null;
  licence?: string | null;
  scannerVersions?: Array<{ scanner: string; version: string | null }>;
  findings?: SkillFindingInput[];
  approver: string;
  approvedAt: number;
  pinnedPath: string;
  intakeId: string;
}

/**
 * One `skill_agent_paths` row (migration 10, M3-05): an agent-specific skill
 * path and whether it has passed its platform test. Unverified until tested
 * (DW-012/DW-013); the module default table is the seed.
 */
export interface StoredSkillAgentPath {
  agentId: string;
  platform: string;
  path: string;
  verified: boolean;
  updatedAt: number;
}

/** Input for `setSkillAgentPath`. */
export interface SetSkillAgentPathInput {
  agentId: string;
  platform: string;
  path: string;
  verified: boolean;
}

// ---------------------------------------------------------------------------
// M7-03 remote access (migration 11, ADR-027; DW-019)
// ---------------------------------------------------------------------------

/**
 * One hashed pairing code (migration 11, M7-03): the SHA-256 hash of a
 * single-use, locally issued code. Only the hash is ever stored (ADR-018);
 * the plaintext exists only in the issuing response. `expiresAt` is 5
 * minutes after creation.
 */
export interface StoredPairingCode {
  codeHash: string;
  createdAt: number;
  expiresAt: number;
}

/**
 * One hashed remote session (migration 11, M7-03): the SHA-256 hash of the
 * session id plus its scopes (`read`/`approve` by default, ADR-027).
 * Sessions expire 12 h after creation; revocation deletes the row.
 */
export interface StoredRemoteSession {
  idHash: string;
  createdAt: number;
  expiresAt: number;
  scopes: readonly string[];
  /** ADR-046: the device's passkey credential (JSON), or null. Deleted with the session. */
  passkeyJson: string | null;
  /** ADR-046: the device's Web Push subscription (JSON), or null. Deleted with the session. */
  pushJson: string | null;
}

/** Input for `addRemoteSession` (M7-03). */
export interface AddRemoteSessionInput {
  expiresAt: number;
  scopes: readonly string[];
  createdAt?: number;
}

/**
 * One registered project row (migration 13, M8-04): the durable project
 * registry the serve dispatcher launches from. `repositoryPath` is the
 * absolute canonical path of the project's git work tree;
 * `targetBranch` is the branch work must never land on directly.
 */
export interface StoredProject {
  id: string;
  repositoryPath: string;
  targetBranch: string;
  createdAt: number;
}

export type ProjectCheckName = 'test' | 'lint' | 'build' | 'typecheck';

export interface ProjectCheck {
  name: ProjectCheckName;
  command: string[];
}

export interface ProjectChecksState {
  checks: ProjectCheck[];
  confirmedAt: number | null;
  timeoutMs: number;
  aiReview: boolean;
}

export interface ProjectChecksInput {
  checks: ProjectCheck[];
  timeoutMs: number;
  aiReview: boolean;
}

/** Input for `addProject` (M8-04). */
export interface AddProjectInput {
  id: string;
  repositoryPath: string;
  targetBranch: string;
  autoIntegrate?: boolean;
}

// ---------------------------------------------------------------------------
// M9-02 key vault metadata (migration 14, ADR-041 decision 2; DW-006)
// ---------------------------------------------------------------------------

/**
 * One `vault_keys` metadata row (migration 14): identity + lifecycle times
 * only — the secret value never enters the store (ADR-041 decision 2).
 * Times are epoch-ms; `lastVerifiedOk` null means never verified or the
 * connection-test seam has not answered yet.
 */
export interface StoredVaultKey {
  id: string;
  provider: string;
  label: string;
  account: string | null;
  /** Last 4 characters of the secret only (e.g. `…a9F2`). */
  fingerprint: string;
  createdAt: number;
  lastUsedAt: number | null;
  lastVerifiedAt: number | null;
  lastVerifiedOk: boolean | null;
  expiresAt: number | null;
  remindAt: number | null;
  usedBy: string[];
}

/** Input for `insertVaultKey` (M9-02). */
export interface InsertVaultKeyInput {
  id: string;
  provider: string;
  label: string;
  account?: string | null;
  fingerprint: string;
  expiresAt?: number | null;
}

/** Partial update for `updateVaultKey` (M9-02); omitted fields keep their values. */
export interface UpdateVaultKeyInput {
  fingerprint?: string;
  lastUsedAt?: number | null;
  lastVerifiedAt?: number | null;
  lastVerifiedOk?: boolean | null;
  expiresAt?: number | null;
  remindAt?: number | null;
  usedBy?: string[];
}

// ---------------------------------------------------------------------------
// R-U02b provider/agent registry (migration 18; v17 is R-U03b's, ADR-017/021/041)
// ---------------------------------------------------------------------------

/** Provider record kind (R-U02b): catalogue-known, user custom, or local loopback. */
export type ProviderRecordKind = 'known' | 'custom' | 'local';

/** Agent record kind (R-U02b): discovery-seeded or a user-registered CLI. */
export type AgentRecordKind = 'discovered' | 'custom-cli';

/**
 * One `providers` row (migration 18): routing metadata only — id, kind,
 * display name, base URL, the bound vault key *id* and its origin, enabled
 * flag and timestamps. No credential column exists (ADR-041 decision 2).
 * `keyOrigin` is the `scheme://host[:port]` the key was entered for; a key
 * is usable only against that origin, and a `baseUrl` change clears both.
 */
export interface StoredProviderRecord {
  id: string;
  kind: ProviderRecordKind;
  displayName: string | null;
  baseUrl: string | null;
  keyId: string | null;
  keyOrigin: string | null;
  /**
   * Origin a human attestation was made against (R-U02b review item 1).
   * Independent of key binding: a reviewed-overlay attestation joins a
   * candidate only when the provider's CURRENT origin equals this value,
   * and `null` NEVER matches — so after a `baseUrl` change (which unbinds
   * the key and clears `keyOrigin`) the attestation is stale until a
   * human re-attests, instead of silently matching a null origin.
   */
  attestedOrigin: string | null;
  enabled: boolean;
  createdAt: number;
  updatedAt: number;
}

/** Input for `insertProvider` (metadata only; `enabled` defaults true). */
export interface InsertProviderInput {
  id: string;
  kind: ProviderRecordKind;
  displayName?: string | null;
  baseUrl?: string | null;
  keyId?: string | null;
  keyOrigin?: string | null;
  attestedOrigin?: string | null;
  enabled?: boolean;
}

/** Partial update for `updateProvider`; omitted fields keep their values, `null` clears. */
export interface ProviderRecordUpdate {
  kind?: ProviderRecordKind;
  displayName?: string | null;
  baseUrl?: string | null;
  keyId?: string | null;
  keyOrigin?: string | null;
  attestedOrigin?: string | null;
}

/**
 * One `agents` row (migration 18): an argv-array command template (never a
 * shell string), a sandbox level, enabled flag and timestamps. Metadata
 * only — no credential column.
 */
export interface StoredAgentRecord {
  id: string;
  kind: AgentRecordKind;
  displayName: string | null;
  command: string[] | null;
  sandboxLevel: string | null;
  enabled: boolean;
  createdAt: number;
  updatedAt: number;
}

/** Input for `insertAgent` (metadata only; `enabled` defaults true). */
export interface InsertAgentInput {
  id: string;
  kind: AgentRecordKind;
  displayName?: string | null;
  command?: readonly string[] | null;
  sandboxLevel?: string | null;
  enabled?: boolean;
}

/** Partial update for `updateAgent`; omitted fields keep their values, `null` clears. */
export interface AgentRecordUpdate {
  displayName?: string | null;
  command?: readonly string[] | null;
  sandboxLevel?: string | null;
}

/** Enabled filter shared by the registry list reads (R-U02b). */
export type RegistryEnabledFilter = boolean | 'any';

/** Reference counts behind the `409 provider-in-use` refusal (R-U02b). */
export interface ProviderReferenceCounts {
  accounts: number;
  overlay: number;
  vaultKeys: number;
  leasedTasks: number;
  total: number;
}

/**
 * One owner-declared model on a registered custom provider (R-U02b,
 * design §5): listing evidence with no cost (price class `unknown`,
 * source `custom`). Stored in `provider_custom_models`; visible in the
 * record serializer as `models[]`, never routed under free-only until
 * owner-attested.
 */
export interface StoredCustomModel {
  providerId: string;
  model: string;
}

/**
 * One stored free-resource record (migration 20, R-P04b): non-secret
 * evidence about a project resource (brief §7 field list). Snake-case keys
 * mirror the catalogue record shape; optional fields read back `null`.
 * No credential column can exist — secrets are refused at the port.
 */
export interface StoredResourceRecord {
  resource_id: string;
  category: string;
  provider: string;
  plan: string;
  license_or_terms: string;
  cost_class: string;
  currency: string | null;
  known_limits: string | null;
  usage_status: string | null;
  requires_card: boolean | null;
  regions: string[] | null;
  commercial_use: boolean | null;
  data_policy: string | null;
  expires_at: number | null;
  last_verified_at: number;
  source_urls: string[];
  trust_state: string;
  alternatives: string[] | null;
  approval_scope: string | null;
}

/** Partial update for `updateResourceRecord`; omitted fields keep their values, `null` clears. */
export type ResourceRecordUpdate = Partial<Omit<StoredResourceRecord, 'resource_id'>>;

/**
 * Chapter states (learning-paths design D2, migration 21). The store keeps
 * the state as free text; the closed set lives in the learning module.
 */
export type MissionChapterState =
  | 'not-started'
  | 'in-progress'
  | 'needs-revision'
  | 'blocked'
  | 'verified'
  | 'completed';

/** One pinned mission enrolment row (migration 21, learning-paths 1.3). */
export interface StoredMissionEnrolment {
  projectId: string;
  missionId: string;
  /** Pinned pack version at enrolment; never silently moves (ADR-017). */
  missionVersion: string;
  /** Completion route chosen by the learner (`local` by default). */
  completionPath: string;
  /** Learner decisions made against this enrolment (JSON object). */
  decisions: Record<string, string>;
  enrolledAt: number;
  updatedAt: number;
}

/** One chapter-progress row inside an enrolment (migration 21). */
export interface StoredMissionChapter {
  projectId: string;
  missionId: string;
  chapterId: string;
  /** Pack order at enrolment; the resume order. */
  position: number;
  state: MissionChapterState;
  /** Evidence refs recorded when the chapter verified. */
  evidence: string[];
  /** Latest fail-closed detail (check output / revision source), or `null`. */
  detail: string | null;
  updatedAt: number;
}

/** Input for `insertMissionEnrolment`; chapters are seeded in pack order. */
export interface InsertMissionEnrolmentInput {
  projectId: string;
  missionId: string;
  missionVersion: string;
  completionPath?: string;
  chapters: readonly { id: string; position: number }[];
}

// ---------------------------------------------------------------------------
// R-Q04c learning primitives: instance pin, attempts, hint events (migration 22)
// ---------------------------------------------------------------------------

/** Brief §7.2 assistance levels (R-Q04c design D5). Free text at the store
 * port; the closed set lives in the learning module. */
export type LearningAssistanceMode =
  | 'full-guidance'
  | 'practice-with-hints'
  | 'challenge'
  | 'independent'
  | 'professional-collaboration';

/** Brief §7.1 instance lifecycle states (R-Q04c design D3). */
export type LearningInstanceState =
  | 'not-started'
  | 'active'
  | 'awaiting-evidence'
  | 'checkpoint-complete'
  | 'complete'
  | 'paused'
  | 'blocked'
  | 'failed-attempt'
  | 'needs-reassessment'
  | 'archived';

/** Learning scales (R-Q08a1 task 2.1; EDU-02; design D2). Free text at
 * the store port — the closed set lives in the learning module, which
 * validates before writing; unknown values are refused there fail-closed. */
export type LearningScaleMode = 'challenge' | 'lab' | 'mission';

/** One pinned learning instance row (migration 22). The pin fields name the
 * exact pack/version/digest/lock/locale/goals/assistance/project/branch/
 * rubric/checkpoint the instance was started against (design D3/D4). */
export interface StoredLearningInstance {
  instanceId: string;
  packId: string;
  packVersion: string;
  packDigest: string;
  lockRef: string;
  locale: string;
  goals: string[];
  assistanceMode: LearningAssistanceMode;
  projectRef: string;
  branchRef: string | null;
  rubricVersion: string;
  /**
   * Declared scale pinned with the pack (R-Q08a1; design D2), or `null`
   * for an instance started from an unscaled pack. Composition/guidance
   * metadata only — never checks, permissions, eligibility or progress.
   */
  scale: LearningScaleMode | null;
  /**
   * Advisory time estimate in minutes pinned with the pack, or `null`.
   * Display metadata only: stored and shown, never an input to progress,
   * lifecycle derivation or completion (EDU-02/AC-42).
   */
  estimateMinutes: number | null;
  /** Recovery checkpoint: next eligible primitive plus derived moments. */
  recoveryCheckpoint: Record<string, unknown>;
  /** Explicit overlay state (`paused`/`blocked`/`archived`/`active`), or null. */
  lifecycleOverlay: string | null;
  /** Learner-closed completion flag (distinct from competency, design D3). */
  closedComplete: boolean;
  createdAt: number;
  updatedAt: number;
}

/** One required primitive of a pinned instance, in pack order. */
export interface StoredLearningInstancePrimitive {
  instanceId: string;
  primitiveId: string;
  kind: string;
  position: number;
  isCheckpoint: boolean;
  isRequired: boolean;
}

/** One learner attempt against a primitive of an instance. */
export interface StoredLearningAttempt {
  id: number;
  instanceId: string;
  primitiveId: string;
  assistanceMode: LearningAssistanceMode;
  outcome: string;
  evidenceRefs: string[];
  detail: string | null;
  createdAt: number;
}

/** One hint event consumed during an attempt. */
export interface StoredLearningHintEvent {
  id: number;
  instanceId: string;
  primitiveId: string;
  hintLevel: string;
  kind: string;
  createdAt: number;
}

/** Per-primitive verification evidence row (drives lifecycle derivation). */
export interface StoredLearningPrimitiveEvidence {
  instanceId: string;
  primitiveId: string;
  verified: boolean;
  awaitingEvidence: boolean;
  evidenceRefs: string[];
  detail: string | null;
  updatedAt: number;
}

/** Input for `insertLearningInstance`; the pin is written in one transaction. */
export interface InsertLearningInstanceInput {
  instanceId: string;
  packId: string;
  packVersion: string;
  packDigest: string;
  lockRef: string;
  locale: string;
  goals: readonly string[];
  assistanceMode: LearningAssistanceMode;
  projectRef: string;
  branchRef?: string | null;
  rubricVersion: string;
  /** Declared scale (validated by the learning module); absent = unscaled. */
  scale?: LearningScaleMode | null;
  /** Advisory estimate in minutes; only meaningful beside a scale. */
  estimateMinutes?: number | null;
  recoveryCheckpoint?: Record<string, unknown>;
  primitives: readonly {
    id: string;
    kind: string;
    position: number;
    isCheckpoint?: boolean;
    isRequired?: boolean;
  }[];
}

/** Input for `recordLearningAttempt`. */
export interface RecordLearningAttemptInput {
  instanceId: string;
  primitiveId: string;
  assistanceMode: LearningAssistanceMode;
  outcome: string;
  evidenceRefs?: readonly string[];
  detail?: string | null;
}

/** Input for `recordLearningHintEvent`. */
export interface RecordLearningHintEventInput {
  instanceId: string;
  primitiveId: string;
  hintLevel: string;
  kind: string;
}

/** Input for `upsertLearningPrimitiveEvidence`. */
export interface UpsertLearningPrimitiveEvidenceInput {
  instanceId: string;
  primitiveId: string;
  verified: boolean;
  awaitingEvidence?: boolean;
  evidenceRefs?: readonly string[];
  detail?: string | null;
}

// ---------------------------------------------------------------------------
// R-Q10a learning assessment records (migration 23)
// ---------------------------------------------------------------------------

/** Rubric levels (learning module owns the closed set; free text here). */
export type LearningRubricLevel =
  | 'not-evidenced'
  | 'developing'
  | 'demonstrated'
  | 'independently-demonstrated';

/** One evidence-linked assessment record (migration 23). The level is a
 * judgement pointer linked to the criterion and evidence hashes it relied
 * on — never a numeric score (design D2; ADR-026). */
export interface StoredLearningAssessment {
  assessmentId: string;
  competencyId: string;
  criterionId: string;
  level: string;
  /** SHA-256 evidence hashes the level relies on (ADR-026). */
  evidenceHashes: string[];
  /** Explain-back record ref (task 2.2's record), or `null` when none. */
  explainBackRef: string | null;
  /** Learner-directed change evidence (required above `demonstrated`). */
  learnerAuthoredChange: boolean;
  /** Product-check status the record was judged against, or `null`. */
  productCheckStatus: string | null;
  /** Named gap when the level is capped below what product evidence suggests. */
  gapReason: string | null;
  createdAt: number;
}

/** Input for `insertLearningAssessment`. */
export interface InsertLearningAssessmentInput {
  assessmentId: string;
  competencyId: string;
  criterionId: string;
  level: string;
  evidenceHashes: readonly string[];
  explainBackRef?: string | null;
  learnerAuthoredChange?: boolean;
  productCheckStatus?: string | null;
  gapReason?: string | null;
}

// ---------------------------------------------------------------------------
// R-Q08c1 learner-owned knowledge entries (migration 24)
// ---------------------------------------------------------------------------

/** Knowledge-entry kinds (learning-retention-and-knowledge design D2). */
export type KnowledgeEntryKind =
  | 'note'
  | 'decision'
  | 'debugging-history'
  | 'command'
  | 'reference';

/** Provenance origin of an entry (attribution vocabulary; design D2). */
export type KnowledgeEntryOrigin =
  | 'learner'
  | 'ai-generated'
  | 'tool-result'
  | 'unattributed';

/** The closed knowledge-entry kind set (mirror of the type union above). */
export const KNOWLEDGE_ENTRY_KIND_SET: ReadonlySet<string> = new Set([
  'note', 'decision', 'debugging-history', 'command', 'reference',
]);

/** The closed knowledge-entry origin set (mirror of the type union above). */
export const KNOWLEDGE_ENTRY_ORIGIN_SET: ReadonlySet<string> = new Set([
  'learner', 'ai-generated', 'tool-result', 'unattributed',
]);

/**
 * One learner-owned knowledge entry row (migration 24): a note, decision,
 * debugging history, reusable command or project-linked reference with its
 * provenance (origin, instance/primitive/project and evidence links,
 * assistance mode, timestamps). Rows live in the Store, never in pack
 * directories, and survive pack removal/reinstall (AC-13). The current
 * title/body/tags live on this row; pre-edit snapshots live in
 * `knowledge_entry_revisions`, so edits preserve history (design D2).
 */
export interface StoredKnowledgeEntry {
  entryId: string;
  kind: string;
  title: string;
  body: string;
  tags: string[];
  /** Project scope: entries are never listed or indexed across projects. */
  projectRef: string;
  primitiveRef: string | null;
  instanceRef: string | null;
  /** Evidence link (e.g. `evidence:<sha256>` for save-from-error), or null. */
  evidenceRef: string | null;
  origin: string;
  assistanceMode: string | null;
  createdAt: number;
  updatedAt: number;
}

/** One pre-edit revision snapshot of a knowledge entry (migration 24). */
export interface StoredKnowledgeEntryRevision {
  entryId: string;
  /** 1-based revision number within the entry, in edit order. */
  revision: number;
  title: string;
  body: string;
  tags: string[];
  createdAt: number;
}

/**
 * One per-project index row for a knowledge entry (migration 24; the
 * retrieval seam task 2.2 joins through the `KnowledgeIndex` port). Written
 * with the entry and removed with it atomically on delete.
 */
export interface StoredKnowledgeIndexRow {
  entryId: string;
  projectRef: string;
  kind: string;
  createdAt: number;
}

/** Input for `insertKnowledgeEntry` (migration 24). */
export interface InsertKnowledgeEntryInput {
  entryId: string;
  kind: string;
  title: string;
  body: string;
  tags?: readonly string[];
  projectRef: string;
  primitiveRef?: string | null;
  instanceRef?: string | null;
  evidenceRef?: string | null;
  origin: string;
  assistanceMode?: string | null;
}

/**
 * Partial entry write for `reviseKnowledgeEntry` (migration 24): only
 * present keys replace the stored values; omitted keys keep theirs.
 */
export interface KnowledgeEntryRevisionPatch {
  title?: string;
  body?: string;
  tags?: readonly string[];
}

// ---------------------------------------------------------------------------
// R-Q02 pack storage lifecycle (migration 26) and R-Q03 trust records (migration 27)
// ---------------------------------------------------------------------------

/** Stored lifecycle states for an installed pack copy (design D1). */
export type PackLifecycleState = 'installed' | 'active' | 'disabled';

/** Host-derived trust tier for an installed pack digest (R-Q03). */
export type PackTrustTier = 'built-in' | 'local' | 'revoked';

/** One immutable installed pack copy; `manifest` is the parsed pack.json object. */
export interface StoredPackInstallation {
  id: string;
  version: string;
  digest: string;
  state: PackLifecycleState;
  measuredBytes: number;
  manifest: Record<string, unknown>;
  tier: PackTrustTier;
  sourceKind: string | null;
  sourceLabel: string | null;
  createdAt: number;
  updatedAt: number;
}

/** Input for `insertPackInstallation` (digest is computed by the lifecycle, never read from pack.json). */
export interface InsertPackInstallationInput {
  id: string;
  version: string;
  digest: string;
  state?: PackLifecycleState;
  measuredBytes: number;
  manifest: Record<string, unknown>;
  tier?: PackTrustTier;
  sourceKind?: string | null;
  sourceLabel?: string | null;
}

/** One reference to a pack copy (a dependent pack, a learning pin or another referrer). */
export interface StoredPackReference {
  packId: string;
  packVersion: string;
  packDigest: string;
  referrerKind: string;
  referrerId: string;
  pinned: boolean;
  createdAt: number;
}

/** Input for `insertPackReference` (idempotent per pack + referrer). */
export interface InsertPackReferenceInput {
  packId: string;
  packVersion: string;
  packDigest: string;
  referrerKind: string;
  referrerId: string;
  pinned?: boolean;
}

/** Filter for `listPackReferences`; omitted keys match all rows. */
export interface PackReferenceFilter {
  packId?: string;
  packVersion?: string;
  packDigest?: string;
  referrerKind?: string;
  referrerId?: string;
}

/** One pack journal row: planned → staging → verified → committed | rolled-back. */
export interface StoredPackOperation {
  id: string;
  kind: string;
  packId: string | null;
  packVersion: string | null;
  packDigest: string | null;
  state: string;
  plannedBytes: number | null;
  detail: string | null;
  createdAt: number;
  updatedAt: number;
}

/** Input for `recordPackQuarantine` (R-Q03). */
export interface RecordPackQuarantineInput {
  id: string;
  version: string;
  digest: string;
  reason: string;
}

/** Input for `recordPackGrant` (R-Q03). */
export interface RecordPackGrantInput {
  id: string;
  version: string;
  digest: string;
  capability: string;
  decision: 'granted' | 'denied';
  decidedVia: string;
}

/** A stored install profile definition (R-Q05). */
export interface InstallProfileRecord {
  id: string;
  name: string;
  description: string;
  packIds: string[];
  requiresLearningRuntime: boolean;
  builtIn: boolean;
  edited: boolean;
  updatedAt: number;
}

/** Input for `upsertInstallProfile`. */
export interface UpsertInstallProfileInput {
  id: string;
  name: string;
  description: string;
  packIds: string[];
  requiresLearningRuntime: boolean;
  builtIn: boolean;
  edited: boolean;
}

/** The single applied-profile pointer row (R-Q05). */
export interface ProfileStateRecord {
  appliedProfileId: string;
  appliedAt: number;
  baselineLabel: string | null;
}

/** The single learner-owned learning-path goal row (learning-path-catalogue;
 *  the goal-only career-paths selection record). */
export interface StoredLearningPathGoal {
  pathId: string;
  updatedAt: number;
}

/** Input for `insertPackOperation`. */
export interface InsertPackOperationInput {
  id: string;
  kind: string;
  packId?: string | null;
  packVersion?: string | null;
  packDigest?: string | null;
  state: string;
  plannedBytes?: number | null;
  detail?: string | null;
}

/** One quarantine record keyed by (id, version, digest) (R-Q03). */
export interface StoredPackQuarantine {
  id: string;
  version: string;
  digest: string;
  reason: string;
  recordedAt: number;
  clearedAt: number | null;
}

/** One recorded capability decision for a pack digest (R-Q03). */
export interface StoredPackGrant {
  id: string;
  version: string;
  digest: string;
  capability: string;
  decision: 'granted' | 'denied';
  decidedAt: number;
  decidedVia: string;
}

/** Model report row (task-acceptance-gate 3.2): per model and role, from task_runs. */
export interface ModelReportRow {
  /** The task's model; `unknown` when the task recorded none. */
  model: string;
  role: string;
  /** Tasks with at least one check run. */
  tasks: number;
  /** Tasks whose first check run passed. */
  firstTryPassed: number;
  /** Average check runs after the first, over those tasks. */
  avgRetries: number;
}

/** One outcome from a task-run check (acceptance gate, migration 37). */
export interface TaskRunCheck {
  name: string;
  outcome: string;
  exitCode: number | null;
  ms: number;
  tail: string;
}

/** Advisory AI review attached to a run (task-acceptance-gate 3.1, migration 38). */
export interface TaskRunReview {
  status: 'done' | 'skipped' | 'failed';
  model: string | null;
  text?: string;
  reason?: string;
}

/** One durable task-run row (task_runs table, migration 37). */
export interface TaskRunRow {
  id: number;
  taskId: string;
  passed: boolean;
  /** Sandbox level the checks ran at; null when no level was available (nothing ran). */
  level: string | null;
  failures: number;
  results: TaskRunCheck[];
  createdAt: number;
  /** AI review, when the project turned it on and the run passed (migration 38). */
  review: TaskRunReview | null;
  /** Agent and model that ran the attempt (migration 39); null when unknown. */
  agent: string | null;
  model: string | null;
  /** The tested commit, when pinned. */
  headSha?: string;
}

/** Input for `insertTaskRun`. */
export interface InsertTaskRunInput {
  taskId: string;
  projectId: string;
  passed: boolean;
  /** Sandbox level the checks ran at; null when no level was available (nothing ran). */
  level: string | null;
  failures: number;
  results: TaskRunCheck[];
  now: number;
  agent?: string | null;
  model?: string | null;
  headSha?: string | null;
}

/** Base error for store failures (open, migration, closed). */
export class StoreError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StoreError';
  }
}

/** A migration failed or the database is newer than the code knows. */
export class MigrationError extends StoreError {
  constructor(message: string) {
    super(message);
    this.name = 'MigrationError';
  }
}

/** A fenced write carried a stale, released or expired token. */
export class StaleTokenError extends StoreError {
  /**
   * Internal refusal detail attached when the fence fails inside a write
   * transaction: the transaction rolls back (so its in-transaction event is
   * discarded), and `withTransaction` re-appends the `stale-writer` event in a
   * fresh transaction before rethrowing. Not part of the wire contract.
   */
  refusal?: {
    taskId: string;
    owner: string;
    token: number;
    currentToken: number | null;
    scope?: 'leadership';
    projectId?: string;
  };
  constructor(message: string) {
    super(message);
    this.name = 'StaleTokenError';
  }
}
