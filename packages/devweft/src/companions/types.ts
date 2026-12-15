// Shared shapes for the design-companions module (DW-025; ADR-021,
// ADR-023, ADR-028, ADR-035; change design-companions tasks 2.1–2.3):
// catalogue entries, read-only probe specs and results, and owner-run
// install guidance. Other modules import only `index.ts`; this file holds
// the shared shapes. Companion detection is read-only: probes name their
// platform and only read the local filesystem, PATH and loopback URLs —
// nothing is ever downloaded, installed or launched here.
import type { CompanionCostClass } from './catalogue.ts';

/** Node platform id a probe applies to (`process.platform`). */
export type CompanionPlatform = 'linux' | 'darwin' | 'win32';

/** One read-only detection hint set for a companion. */
export interface ProbeSpec {
  /** Loopback URLs answering locally prove the companion is running. */
  loopbackUrls: readonly string[];
  /** Binaries resolvable on PATH prove a local install. */
  pathBinaries?: readonly string[];
  /** Known desktop install directories (existence only, never read). */
  installPaths: Partial<Record<CompanionPlatform, readonly string[]>>;
}

/**
 * Owner-run install guidance for a missing companion: plain text the user
 * runs herself. DevWeft never executes, downloads or installs anything.
 */
export interface InstallGuidance {
  companionId: string;
  /** One-line heading, e.g. "Install OpenDesign yourself". */
  title: string;
  /** Ordered owner-run steps (plain text; commands are never executed). */
  steps: readonly string[];
  /** Licence line shown with the steps (spec scenario: licence shown). */
  licenceLine: string;
  /** Canonical source URL shown with the steps. */
  sourceUrl: string;
  /** Warnings the user must see before running anything (e.g. paid default). */
  warnings: readonly string[];
}

/** One probe's verdict. `unknown` covers timeouts and unreadable paths. */
export type ProbeVerdict = 'found' | 'not-found' | 'unknown';

/** Evidence for one probe outcome, as shown to the user. */
export interface ProbeEvidence {
  kind: 'loopback-url' | 'install-path' | 'path-binary';
  target: string;
  /** Human-readable detail, e.g. the HTTP status or the failure reason. */
  detail: string;
}

/** The detection result for one companion. */
export interface CompanionDetection {
  companionId: string;
  verdict: ProbeVerdict;
  /** The evidence behind the verdict (every probe that ran). */
  evidence: ProbeEvidence[];
  /** Version reported by the probe, when readable. */
  version?: string;
  /** Smoke-test outcome when the upstream adapter was exercised (D5). */
  smokeTest?: { ok: boolean; detail: string };
}

/** The injected seams probes run over; tests stub every one of them. */
export interface CompanionProbeSeams {
  /**
   * Loopback HTTP probe: `{ status }` with a real HTTP status when a server
   * answers, `{ status: 0 }` when the connection is conclusively refused
   * (nothing listening), `null` when unreachable or timed out.
   */
  httpGet(url: string, opts: { timeoutMs: number }): Promise<{ status: number } | null>;
  /** Existence-only check for an install path; contents are never read. */
  pathExists(path: string): boolean;
  /** PATH lookup for a binary; resolve `null` when absent/unreadable. */
  resolveBinary(name: string): Promise<string | null>;
  /** Owner-run guidance text, fetched with the detection result. */
  installGuidance(companionId: string): InstallGuidance;
  /** Platform dir to expand `~` against (tests pin it). */
  homeDir: string;
  platform: CompanionPlatform;
  /** Per-probe timeout in ms. Default 1500. */
  timeoutMs?: number;
}

/** The probe port: detect one companion, read-only. */
export interface CompanionProbePort {
  detect(companionId: string): Promise<CompanionDetection>;
}

/** The catalogue entry as its probe sees it (subset of DesignCompanion). */
export interface ProbeEntry {
  id: string;
  name: string;
  licence: string;
  costClass: CompanionCostClass;
  probe: ProbeSpec;
}
