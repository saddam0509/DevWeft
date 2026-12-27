// R-P04d: foreground first-run seeding of the free-resource catalogue at
// serve startup. A fresh install must answer `devweft resource list` with
// the shipped SEED_RESOURCES (not catalogue_missing); a second startup
// must change nothing, and user-edited records must never be overwritten.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Platform } from '../platform/index.ts';
import { openStore } from '../store/index.ts';
import { SEED_RESOURCES } from '../resources/index.ts';

const REPO_ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../../..');
const MAIN = join(REPO_ROOT, 'packages/devweft/src/main.ts');

const FORBIDDEN = [
  /api[-_ ]?key/i,
  /secret/i,
  /bearer/i,
  /password/i,
  /sk-[A-Za-z0-9]/,
  /ghp_[A-Za-z0-9]/,
  /AKIA[0-9A-Z]{12,}/,
];

function assertNoSecrets(text: string, context: string): void {
  for (const pattern of FORBIDDEN) {
    assert.doesNotMatch(text, pattern, `${context} must not contain a secret-like token: ${pattern}`);
  }
}

test('serve seeds the resource catalogue on first run; list returns the shipped seeds', { timeout: 60_000 }, async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-serve-resources-'));
  const roots = Platform.paths({ home });
  const env = { ...process.env, DEVWEFT_HOME: home };
  const child = spawn(process.execPath, [MAIN, 'serve'], { cwd: REPO_ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    const livePath = join(roots.data, 'livedata.json');
    const deadline = Date.now() + 20_000;
    let port = 0;
    while (Date.now() < deadline) {
      if (existsSync(livePath)) {
        try {
          port = (JSON.parse(readFileSync(livePath, 'utf8')) as { port: number }).port;
        } catch { /* serve still writing */ }
      }
      if (port > 0) break;
      await new Promise((r) => setTimeout(r, 100));
    }
    assert.ok(port > 0, 'serve did not publish livedata.json');

    const list = spawnSync(process.execPath, [MAIN, 'resource', 'list', '--json'], {
      cwd: REPO_ROOT,
      env,
      encoding: 'utf8',
      timeout: 20_000,
    });
    assert.equal(list.status, 0, `resource list failed: ${list.stderr}`);
    const lines = (list.stdout ?? '').trim().split('\n').filter((l) => l !== '');
    assert.equal(lines.length, SEED_RESOURCES.length, 'every shipped seed is listed on a fresh install');
    const ids = lines.map((l) => (JSON.parse(l) as { resource_id: string }).resource_id).sort();
    assert.deepEqual(ids, SEED_RESOURCES.map((s) => s.resource_id).sort());
    assertNoSecrets(list.stdout ?? '', 'devweft resource list --json output');
  } finally {
    child.kill('SIGTERM');
    await new Promise<void>((r) => {
      const timer = setTimeout(() => { child.kill('SIGKILL'); r(); }, 5_000);
      child.on('close', () => { clearTimeout(timer); r(); });
    });
    rmSync(home, { recursive: true, force: true });
  }
});

test('second startup changes nothing and user-edited records survive (R-P04d)', { timeout: 90_000 }, async () => {
  const home = mkdtempSync(join(tmpdir(), 'devweft-serve-resources-'));
  const roots = Platform.paths({ home });
  const env = { ...process.env, DEVWEFT_HOME: home };
  const dbPath = join(roots.data, 'devweft.db');

  async function startServe(): Promise<{ stop: () => Promise<void> }> {
    const child = spawn(process.execPath, [MAIN, 'serve'], { cwd: REPO_ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
    const livePath = join(roots.data, 'livedata.json');
    const deadline = Date.now() + 20_000;
    let port = 0;
    while (Date.now() < deadline) {
      if (existsSync(livePath)) {
        try {
          port = (JSON.parse(readFileSync(livePath, 'utf8')) as { port: number }).port;
        } catch { /* serve still writing */ }
      }
      if (port > 0) break;
      await new Promise((r) => setTimeout(r, 100));
    }
    assert.ok(port > 0, 'serve did not publish livedata.json');
    return {
      stop: async () => {
        child.kill('SIGTERM');
        await new Promise<void>((r) => {
          const timer = setTimeout(() => { child.kill('SIGKILL'); r(); }, 5_000);
          child.on('close', () => { clearTimeout(timer); r(); });
        });
      },
    };
  }

  try {
    // First startup: seeds land.
    const first = await startServe();
    await first.stop();
    const store1 = openStore(dbPath);
    let afterFirst: string[];
    try {
      afterFirst = store1.listResourceRecords().map((r) => `${r.resource_id}:${r.plan}`);
    } finally {
      store1.close();
    }
    assert.equal(afterFirst.length, SEED_RESOURCES.length);

    // The user edits one seeded record (their catalogue now).
    const store2 = openStore(dbPath);
    try {
      store2.updateResourceRecord('cloudflare-pages-free', { plan: 'Pages (user edited)' });
    } finally {
      store2.close();
    }

    // Second startup: seeding must not run again / overwrite anything.
    const second = await startServe();
    await second.stop();
    const store3 = openStore(dbPath);
    try {
      const rows = store3.listResourceRecords();
      assert.equal(rows.length, SEED_RESOURCES.length, 'second startup added or removed nothing');
      assert.equal(rows.find((r) => r.resource_id === 'cloudflare-pages-free')?.plan, 'Pages (user edited)', 'user edit was not overwritten');
    } finally {
      store3.close();
    }
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
