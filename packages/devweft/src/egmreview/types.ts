// EGM review runner types (M10-02, ADR-042): the reviewer-role
// fresh-context review of a task plan/specification. The runner is a
// pure orchestration over injected seams (sandbox, argv runner,
// evidence, file system, clock); serve owns the store events.

import type { EvidenceStore } from '../evidence/index.ts';
import type { AgentPluginsCommandRunner } from '../agentplugins/index.ts';
import type { SandboxBackend, SandboxLevel } from '../sandbox/index.ts';
import type { Candidate } from '../models/index.ts';
import type { EligibilityContext } from '../models/index.ts';
import type { RolesConfig } from '../roles/index.ts';
import type { TaskRow } from '../store/index.ts';

/** Review outcomes. `unavailable` never falls back to another agent. */
export type EgmReviewOutcome = 'completed' | 'unavailable' | 'failed';

/** Stage report files EGM writes beside the reviewed document. */
export const EGM_REPORT_FILES = [
  'zoom_out_report.md',
  'comprehension_report.md',
  'critic_report.md',
  'intermediate_zoom_out_report.md',
  'consolidated_review_report.md',
] as const;

export type EgmReportFile = (typeof EGM_REPORT_FILES)[number];

/** File-system seam: reads, writes, listings and plugin-root search. */
export interface EgmReviewFileSystem {
  exists(path: string): boolean;
  readFile(path: string): string | null;
  writeFile(path: string, content: string): void;
  mkdirp(path: string): void;
  /** Immediate child names of `path`; empty when unreadable. */
  listDir(path: string): string[];
}

/** Resolver for the reviewer-role agent behind a `provider/model` id. */
export type ReviewerAgentResolver = (providerModel: string) => string | null;

/**
 * Reviewer resolution through the roles preview (M10-02): the active
 * reviewer `provider/model` mapped to an agent id. Only `claude-code`
 * can run EGM; anything else (or no active reviewer) is unavailable.
 */
export interface ReviewerResolution {
  kind: 'claude-code' | 'unavailable';
  /** Active reviewer model id, when one resolved. */
  activeModel: string | null;
  /** Resolved agent id (`claude-code` or the provider name). */
  agent: string | null;
  reason?: string;
}

/** Inputs for one review run. */
export interface EgmReviewInput {
  task: TaskRow;
  /** Checkout for this task when it exists; else the repository path. */
  sourceRoot?: string | null | undefined;
  /** Who triggered the run (recorded in events by serve). */
  trigger: 'manual' | 'before-start';
  /** Reviewer resolution (serve computes it from the roles preview). */
  reviewer: ReviewerResolution;
}

/** Dependencies for `runEgmReview`. All seams are explicit. */
export interface EgmReviewDeps {
  sandbox: SandboxBackend;
  commandRunner: AgentPluginsCommandRunner;
  evidence: EvidenceStore;
  fileSystem: EgmReviewFileSystem;
  /** DevWeft data root: review folders and the pinned EGM clone live under it. */
  dataRoot: string;
  /** Configured sandbox level the run executes at. */
  level: SandboxLevel;
  /** Clock (epoch ms); default `Date.now`. Review-folder stamp. */
  now?: (() => number) | undefined;
  /** Overall review timeout (ms); default 30 minutes. */
  timeoutMs?: number | undefined;
  /** Absolute `claude` executable for the sandbox spec. */
  claudeExecutable?: string | null | undefined;
  /** Extra env for the sandboxed run (PATH allowlist etc.). */
  env?: Readonly<Record<string, string | undefined>> | undefined;
}

/** Folder assembly result (also used directly by tests). */
export interface PreparedReviewFolder {
  reviewDir: string;
  planPath: string;
  copiedDocs: string[];
  /** argv arrays actually run for folder preparation (e.g. git init). */
  commands: string[][];
}

/** The discriminated result of one review run. */
export interface EgmReviewResult {
  outcome: EgmReviewOutcome;
  reviewerAgent: string | null;
  /** Tolerant counts; `null` = unknown, never guessed. */
  blockers: number | null;
  majors: number | null;
  nits: number | null;
  reviewDir: string | null;
  /** Report file names collected (relative to the review folder). */
  reports: string[];
  reason?: string;
  /** Absolute pinned-clone directory used (read-only in the sandbox). */
  egmCloneDir?: string;
  /** Plugin root passed to `--plugin-dir`. */
  pluginRoot?: string;
  /** Sandbox exit detail when the run failed. */
  exitDetail?: string;
}

/** Everything serve needs to resolve the reviewer role. */
export interface ReviewerResolutionInput {
  roles: RolesConfig;
  candidates: readonly Candidate[];
  quota: EligibilityContext;
  /** Map a `provider/model` id to an agent id; default: `anthropic/*` → claude-code. */
  resolveAgent?: ReviewerAgentResolver | undefined;
}
