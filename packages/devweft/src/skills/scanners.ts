// External scanner normalisation and orchestration (ADR-024, DW-012; M3-04):
// scanner JSON/SARIF output normalises into the single skill_findings row
// shape (scanner name/version, severity, code, file, line, message). Runs are
// recorded in skill_scan_runs; a crash or `completed: false` is recorded
// incomplete — never clean (DW-022). With no scanner installed the intake
// completes on built-in findings alone. Other modules import only `index.ts`;
// Node built-ins only; no network calls; skill code is never executed here.
import { existsSync, realpathSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { Store } from '../store/index.ts';
import { isPathInside } from './inspect.ts';
import { SkillsError } from './types.ts';
import type { NormalisedScannerFinding, ScanOutcome, SkillFindingSeverity, SkillScannerPort } from './types.ts';
import { decideIntake } from './decisions.ts';
import type { IntakeDecision } from './decisions.ts';

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toSeverity(raw: unknown): SkillFindingSeverity {
  if (raw === 'high' || raw === 'error' || raw === 'critical') return 'high';
  if (raw === 'medium' || raw === 'warning' || raw === 'moderate') return 'medium';
  if (raw === 'low' || raw === 'note' || raw === 'info' || raw === 'informational') return 'low';
  // Unknown severities clamp to medium: never silently downgrade to low.
  return 'medium';
}

function toLine(raw: unknown): number | null {
  return typeof raw === 'number' && Number.isFinite(raw) && raw >= 1 ? Math.floor(raw) : null;
}

/** Normalise a scanner-reported path to root-relative POSIX (best effort). */
function toPosixPath(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.trim() === '') return null;
  let p = raw.trim().replace(/\\/g, '/');
  if (p.startsWith('./')) p = p.slice(2);
  if (p.startsWith('/')) {
    // Absolute paths keep only their last two segments when they look like
    // quarantine paths; otherwise they are kept verbatim (finding fidelity).
    const quarantineIdx = p.indexOf('/quarantine/');
    if (quarantineIdx >= 0) {
      const rest = p.slice(quarantineIdx + '/quarantine/'.length);
      const slash = rest.indexOf('/');
      p = slash >= 0 ? rest.slice(slash + 1) : rest;
    }
  }
  return p === '' ? null : p;
}

function messageOf(raw: unknown): string {
  if (typeof raw === 'string' && raw.trim() !== '') return raw.trim();
  if (isPlainObject(raw) && typeof raw['text'] === 'string') return String(raw['text']).trim();
  return '';
}

/**
 * Normalise one scanner's JSON findings output (ADR-024): a top-level array
 * of finding objects `{severity, code|rule|id, file_path|filePath|path,
 * line, message}`. Malformed entries are skipped; an unparsable document
 * throws `SkillsError` so the caller can record the run incomplete.
 */
export function normaliseJsonFindings(rawJson: string): NormalisedScannerFinding[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson) as unknown;
  } catch {
    throw new SkillsError('scanner JSON output is not valid JSON');
  }
  const list: unknown[] = Array.isArray(parsed)
    ? parsed
    : isPlainObject(parsed) && Array.isArray(parsed['findings'])
      ? (parsed['findings'] as unknown[])
      : [];
  const out: NormalisedScannerFinding[] = [];
  for (const item of list) {
    if (!isPlainObject(item)) continue;
    const codeRaw = item['code'] ?? item['rule'] ?? item['ruleId'] ?? item['id'];
    const code = typeof codeRaw === 'string' && codeRaw.trim() !== '' ? codeRaw.trim() : 'finding';
    const message = messageOf(item['message'] ?? item['description']);
    if (message === '') continue;
    out.push({
      severity: toSeverity(item['severity'] ?? item['level']),
      code,
      filePath: toPosixPath(item['file_path'] ?? item['filePath'] ?? item['path'] ?? item['file']),
      line: toLine(item['line'] ?? item['startLine']),
      message,
    });
  }
  return out;
}

/**
 * Normalise SARIF output (ADR-024) into the same row shape: walks
 * `runs[].results[]`, resolving rule id/default level, artifact URI, and
 * region start line. Malformed entries are skipped; an unparsable document
 * throws `SkillsError`.
 */
export function normaliseSarifFindings(rawSarif: string): NormalisedScannerFinding[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawSarif) as unknown;
  } catch {
    throw new SkillsError('scanner SARIF output is not valid JSON');
  }
  if (!isPlainObject(parsed) || !Array.isArray(parsed['runs'])) {
    throw new SkillsError('scanner SARIF output has no runs array');
  }
  const out: NormalisedScannerFinding[] = [];
  for (const run of parsed['runs'] as unknown[]) {
    if (!isPlainObject(run)) continue;
    const rules = new Map<string, Record<string, unknown>>();
    const tool = run['tool'];
    if (isPlainObject(tool) && isPlainObject(tool['driver']) && Array.isArray(tool['driver']['rules'])) {
      for (const rule of tool['driver']['rules'] as unknown[]) {
        if (isPlainObject(rule) && typeof rule['id'] === 'string') rules.set(rule['id'], rule);
      }
    }
    const results = Array.isArray(run['results']) ? (run['results'] as unknown[]) : [];
    for (const result of results) {
      if (!isPlainObject(result)) continue;
      const ruleId = typeof result['ruleId'] === 'string' ? result['ruleId'] : '';
      const rule = ruleId !== '' ? rules.get(ruleId) : undefined;
      const defaultConfig = rule && isPlainObject(rule['defaultConfiguration']) ? rule['defaultConfiguration'] : undefined;
      const level = result['level'] ?? defaultConfig?.['level'] ?? 'warning';
      const message = messageOf(result['message']);
      if (message === '') continue;
      let filePath: string | null = null;
      let line: number | null = null;
      const locations = Array.isArray(result['locations']) ? (result['locations'] as unknown[]) : [];
      const first = locations[0];
      if (isPlainObject(first) && isPlainObject(first['physicalLocation'])) {
        const phys = first['physicalLocation'] as Record<string, unknown>;
        const artifact = phys['artifactLocation'];
        if (isPlainObject(artifact)) filePath = toPosixPath(artifact['uri']);
        const region = phys['region'];
        if (isPlainObject(region)) line = toLine(region['startLine']);
      }
      out.push({
        severity: toSeverity(level),
        code: ruleId !== '' ? ruleId : 'finding',
        filePath,
        line,
        message,
      });
    }
  }
  return out;
}

/** Input for `runScanners`. */
export interface RunScannersInput {
  /** DevWeft data root; the intake lives in `<dataRoot>/quarantine/<intake-id>/`. */
  dataRoot: string;
  intakeId: string;
  /** Installed scanners; empty completes on built-in findings alone. */
  scanners: readonly SkillScannerPort[];
  /** Event actor for decision events. */
  actor: string;
}

/** Result of `runScanners`. */
export interface RunScannersResult {
  runs: ScanOutcome[];
  /** Scanner names whose latest recorded run is incomplete. */
  incompleteScanners: string[];
  /** Final classification after all runs (the decision state). */
  risk: SkillFindingSeverity;
  status: string;
  decision: IntakeDecision;
}

/** Resolve and verify the quarantine folder for one intake (stored path never trusted). */
export function verifiedQuarantinePath(store: Store, dataRoot: string, intakeId: string): string {
  const intake = store.getSkillIntake(intakeId);
  if (intake === null) throw new SkillsError(`runScanners: unknown intake ${intakeId}`);
  // Kind isolation (M7-02): external skill scanners never run over plugins.
  if (intake.kind !== 'skill') {
    const err = new SkillsError(`runScanners: intake ${intakeId} is a ${intake.kind} intake, not a skill (WRONG_INTAKE_KIND)`);
    (err as SkillsError & { code?: string }).code = 'WRONG_INTAKE_KIND';
    throw err;
  }
  const expectedPath = join(dataRoot, 'quarantine', intakeId);
  if (resolve(intake.quarantinePath) !== resolve(expectedPath)) {
    throw new SkillsError(`runScanners: stored quarantine path for ${intakeId} does not match the quarantine root`);
  }
  if (!existsSync(expectedPath)) throw new SkillsError(`runScanners: quarantine folder missing for intake ${intakeId}`);
  const realRoot = realpathSync(join(dataRoot, 'quarantine'));
  const realExpected = realpathSync(expectedPath);
  if (!isPathInside(realRoot, realExpected) || realExpected === realRoot) {
    throw new SkillsError(`runScanners: quarantine folder for ${intakeId} escapes the quarantine root`);
  }
  return expectedPath;
}

/**
 * Append one scanner's findings and record its run (M3-04, DW-012/DW-022):
 * findings rows carry the scanner name/version; an incomplete outcome is
 * recorded with whatever findings it carried (usually none) and
 * `completed: false` — it never reads as clean. One transaction per scanner.
 */
function recordOutcome(store: Store, intakeId: string, outcome: ScanOutcome): void {
  store.withTransaction(() => {
    if (outcome.findings.length > 0) {
      store.replaceSkillFindings(intakeId, [
        ...store.listSkillFindings(intakeId).map((f) => ({
          scanner: f.scanner,
          scannerVersion: f.scannerVersion,
          severity: f.severity,
          code: f.code,
          filePath: f.filePath,
          line: f.line,
          message: f.message,
        })),
        ...outcome.findings.map((f) => ({
          scanner: outcome.scanner,
          scannerVersion: outcome.scannerVersion,
          severity: f.severity,
          code: f.code,
          filePath: f.filePath,
          line: f.line,
          message: f.message,
        })),
      ]);
    }
    store.recordSkillScanRun({
      intakeId,
      scanner: outcome.scanner,
      scannerVersion: outcome.scannerVersion,
      completed: outcome.completed,
      findingCount: outcome.findings.length,
    });
  });
}

/**
 * Run every installed scanner over one quarantined intake and then classify
 * it (ADR-024): each scanner's findings append to `skill_findings` and its
 * run is recorded; a throwing scanner records an incomplete run. With no
 * scanners installed the intake still completes on built-in findings alone.
 * The final decision (risk + status + events) runs afterwards.
 */
export async function runScanners(store: Store, input: RunScannersInput): Promise<RunScannersResult> {
  const quarantinePath = verifiedQuarantinePath(store, input.dataRoot, input.intakeId);
  const runs: ScanOutcome[] = [];
  const incomplete = new Set<string>();
  for (const scanner of input.scanners) {
    let outcome: ScanOutcome;
    try {
      outcome = await scanner.scan(quarantinePath);
    } catch {
      outcome = {
        scanner: scanner.name,
        scannerVersion: scanner.version,
        completed: false,
        findings: [],
      };
    }
    runs.push(outcome);
    recordOutcome(store, input.intakeId, outcome);
    if (!outcome.completed) incomplete.add(outcome.scanner);
  }
  const decision = decideIntake(store, input.intakeId, input.actor);
  return {
    runs,
    incompleteScanners: [...incomplete],
    risk: decision.risk,
    status: decision.status,
    decision,
  };
}
