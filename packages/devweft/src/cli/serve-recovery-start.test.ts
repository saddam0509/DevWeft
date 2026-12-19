// A real `serve` start must not stop on a damaged store when a verified
// pre-migration snapshot sits beside it: it restores the snapshot, keeps the
// damaged file and keeps serving. This test boots the real runServe (with
// dispatch off), not the store helper alone.
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { Platform } from '../platform/index.ts';
import type { DataRoots } from '../platform/index.ts';
import { createBackup, inspectStoreFile, openStore, preMigrationSnapshotPath } from '../store/index.ts';
import { runServe } from './serve.ts';
import type { CliIo } from './index.ts';

async function waitForPort(roots: DataRoots, output: () => string, ms = 30_000): Promise<number> {
  const livePath = join(roots.data, 'livedata.json');
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    if (existsSync(livePath)) {
      try {
        const port = (JSON.parse(readFileSync(livePath, 'utf8')) as { port: number }).port;
        if (port > 0) return port;
      } catch { /* serve still writing the discovery file */ }
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  assert.fail(`serve did not publish livedata.json: ${output()}`);
}

test('a real serve start restores a damaged store from a verified snapshot', async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-serve-recover-'));
  const roots = Platform.paths({ home, env: {}, cwd: home });
  Platform.ensureRoots(roots);
  writeFileSync(
    join(roots.config, 'config.json'),
    `${JSON.stringify({ $schema: 'urn:devweft:schema:config:v1' })}\n`,
    'utf8',
  );
  const storeFile = join(roots.data, 'devweft.db');
  const snapshotFile = preMigrationSnapshotPath(storeFile, 27);
  {
    const store = openStore(storeFile);
    store.addProject({ id: 'p1', repositoryPath: join(home, 'repo'), targetBranch: 'main' });
    store.insertTask({ id: 'kept', projectId: 'p1', status: 'ready', title: 'Kept task' });
    store.appendEvent({ projectId: 'p1', taskId: 'kept', kind: 'seed', actor: 'test' });
    store.close();
    createBackup(storeFile, snapshotFile);
    writeFileSync(storeFile, 'this is not a database');
  }

  let output = '';
  const io: CliIo = {
    stdout: (text) => { output += text; },
    stderr: (text) => { output += text; },
    prompt: () => Promise.resolve(''),
    cwd: home,
    env: {},
  };
  const abort = new AbortController();
  const done = runServe({ roots, signal: abort.signal, dispatch: null, uiDistDir: null }, io);
  try {
    await waitForPort(roots, () => output);
    assert.match(output, /could not be opened; restored .*pre-migration-v27\.db/);
    assert.match(output, /damaged file is kept at .*\.damaged-.*\.db/);

    const damaged = readdirSync(roots.data).filter(
      (name) => name.startsWith('devweft.db.damaged-') && name.endsWith('.db'),
    );
    assert.equal(damaged.length, 1, 'the damaged file is preserved beside the store');
    assert.equal(readFileSync(join(roots.data, damaged[0] as string), 'utf8'), 'this is not a database');

    const restored = inspectStoreFile(storeFile);
    assert.equal(restored.tasks, 1, 'the restored store holds the snapshot task');
    assert.ok(restored.schemaVersion > 0);
    const reopened = openStore(storeFile, { preMigrationSnapshot: false });
    assert.equal(reopened.getTask('kept')?.title, 'Kept task');
    reopened.close();
  } finally {
    abort.abort();
    await done.catch(() => undefined);
    rmSync(home, { recursive: true, force: true });
  }
});
