import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createBackup, openStore } from '../store/index.ts';
import { runCli } from './index.ts';
import type { CliIo } from './index.ts';

function io(): { io: CliIo; out: string[]; err: string[] } {
  const out: string[] = [];
  const err: string[] = [];
  return {
    out,
    err,
    io: {
      stdout: (t) => out.push(t),
      stderr: (t) => err.push(t),
      prompt: async () => '',
      cwd: process.cwd(),
      env: {},
    },
  };
}

function seedHome(dir: string): { home: string; db: string } {
  const home = join(dir, 'home');
  const db = join(home, 'data', 'devweft.db');
  const store = openStore(db);
  store.insertTask({ id: 't1', projectId: 'p1', status: 'ready' });
  store.appendEvent({ projectId: 'p1', taskId: 't1', kind: 'test.a', actor: 'tester' });
  store.close();
  return { home, db };
}

test('backup snapshots, prune, rehearse and recover work from the CLI', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-cli-recovery-'));
  try {
    const { home, db } = seedHome(dir);
    createBackup(db, `${db}.pre-migration-v25.db`);
    createBackup(db, `${db}.pre-migration-v24.db`);

    const list = io();
    const listRes = await runCli(['--home', home, 'backup', 'snapshots', '--json'], list.io);
    assert.equal(listRes.code, 0, list.err.join(''));
    const listed = JSON.parse(list.out.join('')) as { snapshots: Array<{ version: number; verified: boolean }> };
    assert.deepEqual(listed.snapshots.map((s) => s.version), [25, 24]);
    assert.ok(listed.snapshots.every((s) => s.verified));

    const noKeep = io();
    assert.equal((await runCli(['--home', home, 'backup', 'prune'], noKeep.io)).code, 2);
    const prune = io();
    assert.equal((await runCli(['--home', home, 'backup', 'prune', '--keep', '1'], prune.io)).code, 0, prune.err.join(''));
    assert.equal(existsSync(`${db}.pre-migration-v24.db`), false);
    assert.equal(existsSync(`${db}.pre-migration-v25.db`), true);

    const rehearse = io();
    const rehearseRes = await runCli(['--home', home, 'backup', 'rehearse', '--json'], rehearse.io);
    assert.equal(rehearseRes.code, 0, rehearse.err.join(''));
    const report = JSON.parse(rehearse.out.join('')) as { ok: boolean; fromVersion: number };
    assert.equal(report.ok, true);

    // Damage the live store, then recover it from the verified snapshot.
    writeFileSync(db, 'this is not a database');
    const refuse = io();
    assert.equal((await runCli(['--home', home, 'backup', 'recover'], refuse.io)).code, 2);
    const recover = io();
    const recoverRes = await runCli(['--home', home, 'backup', 'recover', '--yes', '--json'], recover.io);
    assert.equal(recoverRes.code, 0, recover.err.join(''));
    const result = JSON.parse(recover.out.join('')) as { counts: { tasks: number }; preservedDamagedFile: string };
    assert.equal(result.counts.tasks, 1);
    assert.ok(existsSync(result.preservedDamagedFile), 'the damaged file is kept');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('store check, compact, export and import work from the CLI', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-cli-store-'));
  try {
    const { home } = seedHome(dir);

    const check = io();
    const checkRes = await runCli(['--home', home, 'store', 'check', '--json'], check.io);
    assert.equal(checkRes.code, 0, check.err.join(''));
    const report = JSON.parse(check.out.join('')) as { ok: boolean; counts: { tasks: number }; schemaVersion: number };
    assert.equal(report.ok, true);
    assert.equal(report.counts.tasks, 1);
    assert.ok(report.schemaVersion > 0);

    const compact = io();
    assert.equal((await runCli(['--home', home, 'store', 'compact'], compact.io)).code, 0, compact.err.join(''));
    assert.match(compact.out.join(''), /store compacted:/);

    const exportDir = join(dir, 'export');
    const exportRun = io();
    const exportRes = await runCli(['--home', home, 'store', 'export', exportDir, '--json'], exportRun.io);
    assert.equal(exportRes.code, 0, exportRun.err.join(''));
    const exported = JSON.parse(exportRun.out.join('')) as { totalRows: number };
    assert.ok(exported.totalRows > 0);

    // A second import into the same home is refused without --force.
    const refused = io();
    assert.equal((await runCli(['--home', home, 'store', 'import', exportDir], refused.io)).code, 1);

    const freshHome = join(dir, 'fresh');
    const imported = io();
    const importRes = await runCli(['--home', freshHome, 'store', 'import', exportDir, '--json'], imported.io);
    assert.equal(importRes.code, 0, imported.err.join(''));
    const checkFresh = io();
    assert.equal((await runCli(['--home', freshHome, 'store', 'check', '--json'], checkFresh.io)).code, 0, checkFresh.err.join(''));
    const freshReport = JSON.parse(checkFresh.out.join('')) as { counts: { tasks: number } };
    assert.equal(freshReport.counts.tasks, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('store import refuses a conflicting row and replaces it only with --replace-conflicts', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-cli-import-conflict-'));
  try {
    const sourceHome = join(dir, 'source');
    const source = openStore(join(sourceHome, 'data', 'devweft.db'));
    source.insertTask({ id: 't1', projectId: 'p1', status: 'ready' });
    source.close();

    const exportDir = join(dir, 'export');
    const exportRun = io();
    assert.equal((await runCli(['--home', sourceHome, 'store', 'export', exportDir], exportRun.io)).code, 0, exportRun.err.join(''));

    // Migration 28 seeds the built-in install profiles. Change one exported
    // profile so the import would replace the seeded row with other data.
    const profiles = join(exportDir, 'data', 'install_profiles.jsonl');
    const rows = readFileSync(profiles, 'utf8')
      .split('\n')
      .filter((line) => line.trim().length > 0)
      .map((line) => JSON.parse(line) as Record<string, unknown>);
    const essential = rows.find((row) => row.id === 'essential');
    assert.ok(essential, 'the export holds the seeded essential profile');
    essential.name = 'Essential (owner copy)';
    writeFileSync(profiles, `${rows.map((row) => JSON.stringify(row)).join('\n')}\n`);

    // Default: the whole import is refused before any write.
    const targetHome = join(dir, 'target');
    const targetDb = join(targetHome, 'data', 'devweft.db');
    const refused = io();
    assert.equal((await runCli(['--home', targetHome, 'store', 'import', exportDir], refused.io)).code, 1);
    assert.match(refused.err.join(''), /refused: \d+ row\(s\) would replace data already in the store/);
    assert.match(refused.err.join(''), /install_profiles .*differs in: name/);
    assert.match(refused.err.join(''), /pass --replace-conflicts to replace these rows/);
    assert.equal(existsSync(targetDb), false, 'a refused import leaves no store behind');

    // The explicit opt-in replaces the row and reports it.
    const replaced = io();
    const replacedRes = await runCli(['--home', targetHome, 'store', 'import', exportDir, '--replace-conflicts'], replaced.io);
    assert.equal(replacedRes.code, 0, replaced.err.join(''));
    assert.match(replaced.out.join(''), /replaced: 1 row\(s\) with --replace-conflicts/);
    const reopened = openStore(targetDb);
    assert.equal(reopened.getInstallProfile('essential')?.name, 'Essential (owner copy)');
    reopened.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
