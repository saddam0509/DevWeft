// Skill intake types (ADR-024, DW-012): quarantine inspection findings,
// bounded-inspection limits, and the deferred M3-04 scanner-port surface.
// This task defines types only for the scanner port; no scanner behaviour,
// risk policy, or approval logic lives here. Other modules import only
// `index.ts`; Node built-ins only; no network calls.
import type { SkillFindingSeverity } from '../store/index.ts';

/** Finding/limit severity shared with the store's `skill_findings` rows. */
export type { SkillFindingSeverity } from '../store/index.ts';

/** Scanner name recorded on every built-in inspector finding. */
export const BUILTIN_SCANNER_NAME = 'builtin';

/** Error for invalid intake inputs (bad ids, refused copies, missing intakes). */
export class SkillsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SkillsError';
  }
}

/**
 * One normalised finding, in the single `skill_findings` row shape
 * (ADR-024): scanner name/version, severity, file, line, message. Built-in
 * findings carry scanner `builtin` with a null version.
 */
export interface SkillFinding {
  scanner: string;
  scannerVersion: string | null;
  severity: SkillFindingSeverity;
  code: string;
  /** Root-relative POSIX path, or `null` for a whole-skill finding. */
  filePath: string | null;
  line: number | null;
  message: string;
}

/** Hard caps for one inspection (DW-012 size limits; ADR-024 evidence gate). */
export interface InspectionLimits {
  /** Per-file size cap in bytes. */
  maxFileBytes: number;
  /** Combined regular-file size cap in bytes. */
  maxTotalBytes: number;
  /** Entry-count safety bound; exceeding it throws `SkillsError`. */
  maxEntries: number;
}

/** Default inspection caps (1 MiB per file, 10 MiB total — the ADR-024 gate). */
export const DEFAULT_INSPECTION_LIMITS: InspectionLimits = {
  maxFileBytes: 1 << 20,
  maxTotalBytes: 10 << 20,
  maxEntries: 10_000,
};

/** The outcome of one built-in inspection of a quarantined skill folder. */
export interface InspectionResult {
  findings: SkillFinding[];
  /** SPDX-style identifier, or `null` when unknown (never treated as known). */
  licence: string | null;
  treeDigest: string;
  /**
   * Built-in-only classification: high when any high finding exists, else
   * medium when any medium finding exists, else low. M3-04 finalises the
   * intake risk from all scanners.
   */
  provisionalRisk: SkillFindingSeverity;
}

/**
 * Normalised external-scanner finding for the M3-04 port (types only here):
 * JSON and SARIF output normalise into this shape before one `skill_findings`
 * row per finding is stored (ADR-024).
 */
export interface NormalisedScannerFinding {
  severity: SkillFindingSeverity;
  code: string;
  filePath: string | null;
  line: number | null;
  message: string;
}

/**
 * Outcome of one external scan (M3-04 port contract). `completed: false`
 * (crash, timeout, cut short) is recorded incomplete and is never clean.
 */
export interface ScanOutcome {
  scanner: string;
  scannerVersion: string | null;
  completed: boolean;
  findings: NormalisedScannerFinding[];
}

/**
 * External scanner port (ADR-024): adapters run sealed via
 * `SandboxBackend.run(spec, 'L2')` with `scan --no-llm --format json
 * --fail-on-incomplete`. Defined in M3-03; implemented in M3-04.
 */
export interface SkillScannerPort {
  readonly name: string;
  readonly version: string | null;
  scan(quarantinePath: string): Promise<ScanOutcome>;
}
