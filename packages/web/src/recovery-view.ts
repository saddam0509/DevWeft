// Store recovery view (store recovery follow-ups): a pure model over the
// read-only `GET /v1/recovery` report. Snapshot sizes and times are shown as
// facts; unknown numbers stay unknown. Restoring is never offered here: the
// controller is running, so the panel shows the exact CLI command instead.
import { tildePath } from './settings.ts';

export interface RecoverySnapshotView {
  file: string;
  version: number;
  bytes: number;
  sizeLabel: string;
  createdAt: number;
  createdLabel: string;
  verified: boolean;
  state: string;
}

export interface RecoveryCheckView {
  label: string;
  state: 'ok' | 'warn' | 'fail';
  detail: string;
}

export interface RecoveryHealthView {
  ok: boolean;
  headline: string;
  storeFile: string;
  schemaLabel: string;
  sizeLabel: string;
  countsLabel: string;
  checks: RecoveryCheckView[];
  problems: string[];
  snapshots: RecoverySnapshotView[];
  snapshotsEmptyText: string;
  /** The command an operator runs with the controller stopped. */
  restoreCommand: string;
  evidenceNote: string;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return 'unknown';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GiB`;
}

function isoLabel(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return 'unknown time';
  return new Date(value).toISOString().replace('T', ' ').replace(/\.\d+Z$/, ' UTC');
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function str(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

/** Build the recovery view from the API payload, or throw a clear error. */
export function buildRecoveryView(payload: unknown): RecoveryHealthView {
  const root = asRecord(payload);
  if (!root) throw new Error('recovery report is not an object');
  const storeFile = str(root.storeFile) ?? 'unknown store';
  const schemaVersion = num(root.schemaVersion) ?? 0;
  const latest = num(root.latestSchemaVersion) ?? schemaVersion;
  const counts = asRecord(root.counts) ?? {};
  const evidence = asRecord(root.evidence) ?? {};
  const sizes = asRecord(root.sizes) ?? {};
  const integrity = Array.isArray(root.integrity) ? root.integrity.filter((v): v is string => typeof v === 'string') : [];
  const problems = Array.isArray(root.problems) ? root.problems.filter((v): v is string => typeof v === 'string') : [];
  const foreignKeyViolations = num(root.foreignKeyViolations) ?? 0;
  const snapshotsRaw = Array.isArray(root.snapshots) ? root.snapshots : [];
  const snapshots: RecoverySnapshotView[] = [];
  for (const raw of snapshotsRaw) {
    const entry = asRecord(raw);
    if (!entry) continue;
    const file = str(entry.file);
    const version = num(entry.version);
    const createdAt = num(entry.createdAt) ?? 0;
    if (file === null || version === null) continue;
    const verified = entry.verified === true;
    const snapshotProblems = Array.isArray(entry.problems) ? entry.problems.filter((v): v is string => typeof v === 'string') : [];
    snapshots.push({
      file: tildePath(file),
      version,
      bytes: num(entry.bytes) ?? 0,
      sizeLabel: formatBytes(num(entry.bytes) ?? 0),
      createdAt,
      createdLabel: isoLabel(createdAt),
      verified,
      state: verified ? 'verified' : `damaged${snapshotProblems.length > 0 ? `: ${snapshotProblems[0]}` : ''}`,
    });
  }
  snapshots.sort((a, b) => b.version - a.version);

  const checks: RecoveryCheckView[] = [
    {
      label: 'Integrity',
      state: integrity.length === 0 ? 'ok' : 'fail',
      detail: integrity.length === 0 ? 'SQLite integrity check passed' : integrity.join('; '),
    },
    {
      label: 'Schema version',
      state: schemaVersion > latest ? 'fail' : 'ok',
      detail:
        schemaVersion > latest
          ? `v${schemaVersion} is newer than this build knows (v${latest})`
          : `v${schemaVersion} (this build knows v${latest})`,
    },
    {
      label: 'Foreign keys',
      state: foreignKeyViolations === 0 ? 'ok' : 'warn',
      detail: foreignKeyViolations === 0 ? 'no violations' : `${foreignKeyViolations} violation(s)`,
    },
  ];
  const missingTotal = num(evidence.missingTotal) ?? 0;
  const untrackedTotal = num(evidence.untrackedTotal) ?? 0;
  const checkedDir = str(evidence.checkedDir);
  if (checkedDir !== null) {
    checks.push({
      label: 'Evidence files',
      state: missingTotal === 0 && untrackedTotal === 0 ? 'ok' : 'warn',
      detail:
        missingTotal === 0 && untrackedTotal === 0
          ? `${num(evidence.rows) ?? 0} row(s) match their files`
          : `${missingTotal} row(s) without a file, ${untrackedTotal} file(s) without a row`,
    });
  }
  const newest = snapshots.find((s) => s.verified);
  checks.push({
    label: 'Recovery copy',
    state: newest ? 'ok' : 'warn',
    detail: newest ? `v${newest.version} snapshot from ${newest.createdLabel}` : 'no verified pre-migration snapshot yet',
  });

  const ok = root.ok === true;
  return {
    ok,
    headline: ok ? 'Store looks healthy' : `${problems.length || 1} problem(s) need attention`,
    storeFile: tildePath(storeFile),
    schemaLabel: `schema v${schemaVersion}`,
    sizeLabel: `${formatBytes(num(sizes.bytes) ?? 0)} plus ${formatBytes(num(sizes.walBytes) ?? 0)} write-ahead log`,
    countsLabel: `tasks ${num(counts.tasks) ?? 0} · events ${num(counts.events) ?? 0} · evidence ${num(counts.evidence) ?? 0} · projects ${num(counts.projects) ?? 0}`,
    checks,
    problems,
    snapshots,
    snapshotsEmptyText:
      'No pre-migration snapshot yet. One is written automatically before the next schema upgrade.',
    restoreCommand: `devweft backup restore <snapshot> --force`,
    evidenceNote:
      checkedDir === null
        ? 'Evidence files were not checked for this store.'
        : 'A backup holds the store only. Copy <data>/evidence/ and <config>/ separately.',
  };
}
