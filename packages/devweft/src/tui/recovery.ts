// TUI store-recovery view (store recovery follow-ups): plain-text lines for
// the read-only `GET /v1/recovery` report. Restoring is never offered here —
// the controller holds the store, so the overlay names the CLI command to run
// with the controller stopped. Unknown values stay `unknown`.
export interface TuiRecoveryInput {
  lines: string[];
}

export function formatRecoveryBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return 'unknown';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GiB`;
}

function text(value: unknown, fallback = 'unknown'): string {
  return typeof value === 'string' && value !== '' ? value : fallback;
}

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function clip(line: string, width: number): string {
  const limit = Math.max(20, width | 0);
  return line.length <= limit ? line : `${line.slice(0, limit - 1)}…`;
}

/**
 * Render the recovery report as bounded plain-text lines: a headline, the
 * health checks, the snapshot list, and the restore command. A malformed
 * payload renders an honest `unavailable` line instead of invented data.
 */
export function recoveryLines(report: unknown, width = 80): string[] {
  const root = record(report);
  if (Object.keys(root).length === 0) return ['recovery report unavailable'];
  const counts = record(root.counts);
  const sizes = record(root.sizes);
  const evidence = record(root.evidence);
  const integrity = Array.isArray(root.integrity) ? root.integrity.filter((v): v is string => typeof v === 'string') : [];
  const problems = Array.isArray(root.problems) ? root.problems.filter((v): v is string => typeof v === 'string') : [];
  const ok = root.ok === true;
  const lines: string[] = [];
  lines.push(clip(`Store recovery — ${ok ? 'healthy' : `${problems.length || 1} problem(s)`}`, width));
  lines.push(clip(`store: ${text(root.storeFile)}`, width));
  lines.push(
    clip(
      `schema: v${num(root.schemaVersion) ?? 0} (this build knows v${num(root.latestSchemaVersion) ?? 0}) · ` +
        `size ${formatRecoveryBytes(num(sizes.bytes) ?? 0)} + wal ${formatRecoveryBytes(num(sizes.walBytes) ?? 0)}`,
      width,
    ),
  );
  lines.push(
    clip(
      `tasks ${num(counts.tasks) ?? 0} · events ${num(counts.events) ?? 0} · evidence ${num(counts.evidence) ?? 0} · projects ${num(counts.projects) ?? 0}`,
      width,
    ),
  );
  lines.push(clip(`integrity: ${integrity.length === 0 ? 'ok' : integrity.join('; ')}`, width));
  lines.push(clip(`foreign keys: ${num(root.foreignKeyViolations) ?? 0} violation(s)`, width));
  if (typeof evidence.checkedDir === 'string') {
    const missing = num(evidence.missingTotal) ?? 0;
    const untracked = num(evidence.untrackedTotal) ?? 0;
    lines.push(
      clip(
        `evidence: ${num(evidence.rows) ?? 0} row(s), ${num(evidence.files) ?? 0} file(s)` +
          (missing === 0 && untracked === 0 ? ' — all matched' : ` — ${missing} missing, ${untracked} untracked`),
        width,
      ),
    );
  } else {
    lines.push('evidence: not checked');
  }
  const snapshots = Array.isArray(root.snapshots) ? root.snapshots : [];
  if (snapshots.length === 0) {
    lines.push('snapshots: none yet (one is written before the next upgrade)');
  } else {
    lines.push(`snapshots: ${snapshots.length}`);
    for (const raw of snapshots) {
      const s = record(raw);
      const version = num(s.version);
      if (version === null) continue;
      const verified = s.verified === true;
      const created = num(s.createdAt);
      const when = created !== null && created > 0 ? new Date(created).toISOString().replace('T', ' ').replace(/\.\d+Z$/, ' UTC') : 'unknown time';
      lines.push(clip(`  v${version} ${when} ${formatRecoveryBytes(num(s.bytes) ?? 0)} ${verified ? 'verified' : 'damaged'}`, width));
    }
  }
  for (const problem of problems) lines.push(clip(`! ${problem}`, width));
  lines.push(clip('restore (controller stopped): devweft backup verify <snapshot> && devweft backup restore <snapshot> --force', width));
  return lines;
}
