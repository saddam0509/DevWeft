// Backup/restore drill (F3, production-pilot-readiness): seeds a scratch
// home, backs up through the real CLI, verifies the checksum, restores into
// a fresh home and compares task/event/evidence counts. Prints one line per
// step and exits 1 on any mismatch. No network; temp files are removed.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openStore } from '../packages/devweft/src/store/index.ts';
import type { BackupCounts } from '../packages/devweft/src/store/index.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MAIN = join(ROOT, 'packages', 'devweft', 'src', 'main.ts');

function cli(args: string[]): string {
  return execFileSync(process.execPath, [MAIN, ...args], { cwd: ROOT, encoding: 'utf8' });
}

function main(): number {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-backup-drill-'));
  try {
    const srcHome = join(dir, 'src-home');
    const freshHome = join(dir, 'fresh-home');
    const backupFile = join(dir, 'backup', 'devweft.db');
    const store = openStore(join(srcHome, 'data', 'devweft.db'));
    store.insertTask({ id: 'drill-1', projectId: 'drill', status: 'ready' });
    store.appendEvent({ projectId: 'drill', taskId: 'drill-1', kind: 'drill.seeded', actor: 'drill' });
    store.insertEvidence({ taskId: 'drill-1', attempt: 1, kind: 'drill', sha256: 'b'.repeat(64), size: 5 });
    store.close();
    const sourceCounts = JSON.parse(cli(['--home', srcHome, 'backup', 'create', backupFile, '--json'])) as { counts: BackupCounts };
    console.log(`created: tasks=${sourceCounts.counts.tasks} events=${sourceCounts.counts.events} evidence=${sourceCounts.counts.evidence} schema=v${sourceCounts.counts.schemaVersion}`);
    console.log(cli(['--home', srcHome, 'backup', 'verify', backupFile]).trim());
    const restored = JSON.parse(cli(['--home', freshHome, 'backup', 'restore', backupFile, '--json'])) as { counts: BackupCounts };
    console.log(`restored: tasks=${restored.counts.tasks} events=${restored.counts.events} evidence=${restored.counts.evidence} schema=v${restored.counts.schemaVersion}`);
    const expected: BackupCounts = { tasks: 1, events: 1, evidence: 1, projects: 0, schemaVersion: sourceCounts.counts.schemaVersion };
    for (const key of Object.keys(expected) as Array<keyof BackupCounts>) {
      if (sourceCounts.counts[key] !== expected[key] || restored.counts[key] !== expected[key]) {
        console.error(`drill failed: ${key} source=${sourceCounts.counts[key]} restored=${restored.counts[key]} expected=${expected[key]}`);
        return 1;
      }
    }
    console.log('backup restore drill: ok (counts match in a fresh home)');
    return 0;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = main();
}
