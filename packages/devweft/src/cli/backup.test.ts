import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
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

test('backup CLI: create, verify, restore into fresh home, and prune events', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-cli-backup-'));
  try {
    const srcHome = join(dir, 'src');
    const dataDir = join(srcHome, 'data');
    const dbFile = join(dataDir, 'devweft.db');
    const store = openStore(dbFile);
    store.insertTask({ id: 't1', projectId: 'p1', status: 'ready' });
    store.appendEvent({ projectId: 'p1', taskId: 't1', kind: 'test.a', actor: 'tester' });
    store.close();
    const backupFile = join(dir, 'out', 'backup.db');

    const create = io();
    const createRes = await runCli(['--home', srcHome, 'backup', 'create', backupFile], create.io);
    assert.equal(createRes.code, 0, create.err.join(''));
    assert.match(create.out.join(''), /backup created:/);
    assert.match(create.out.join(''), /sha256: [0-9a-f]{64}/);

    const verify = io();
    assert.equal((await runCli(['--home', srcHome, 'backup', 'verify', backupFile], verify.io)).code, 0);
    assert.match(verify.out.join(''), /backup ok:/);

    const freshHome = join(dir, 'fresh');
    const restore = io();
    const restoreRes = await runCli(['--home', freshHome, 'backup', 'restore', backupFile, '--json'], restore.io);
    assert.equal(restoreRes.code, 0, restore.err.join(''));
    const restored = JSON.parse(restore.out.join('')) as { restored: string; counts: { tasks: number; events: number } };
    assert.equal(restored.counts.tasks, 1);
    assert.equal(restored.counts.events, 1);

    // Prune needs --yes and a positive day count.
    const no = io();
    assert.equal((await runCli(['--home', freshHome, 'events', 'prune', '--older-than-days', '1'], no.io)).code, 2);
    const bad = io();
    assert.equal((await runCli(['--home', freshHome, 'events', 'prune', '--older-than-days', '0', '--yes'], bad.io)).code, 2);
    // Nothing is old enough to prune yet; the command succeeds with zero deleted.
    const prune = io();
    const pruneRes = await runCli(['--home', freshHome, 'events', 'prune', '--older-than-days', '3650', '--yes', '--json'], prune.io);
    assert.equal(pruneRes.code, 0, prune.err.join(''));
    assert.equal(JSON.parse(prune.out.join('')).deleted, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
