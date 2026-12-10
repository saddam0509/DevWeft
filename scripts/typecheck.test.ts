import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runTypecheck } from './typecheck.ts';

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), 'typecheck.ts');

function fakeTsc(root: string, exitCode: number, marker: string): void {
  const binDir = join(root, 'node_modules', 'typescript', 'bin');
  mkdirSync(binDir, { recursive: true });
  const tscPath = join(binDir, 'tsc');
  writeFileSync(tscPath, `#!/usr/bin/env node\nconsole.log("${marker}");\nprocess.exit(${exitCode});\n`);
  chmodSync(tscPath, 0o755);
}

test('runTypecheck runs tsc --noEmit and propagates its exit code when typescript is present', () => {
  const root = mkdtempSync(join(tmpdir(), 'devweft-typecheck-'));
  try {
    fakeTsc(root, 0, 'FAKE-TSC-RAN');
    const res = runTypecheck(root);
    assert.equal(res.code, 0);
    assert.ok(res.output.includes('FAKE-TSC-RAN'), res.output);
    const failing = mkdtempSync(join(tmpdir(), 'devweft-typecheck-'));
    try {
      fakeTsc(failing, 2, 'FAKE-TSC-FAILED');
      const res2 = runTypecheck(failing);
      assert.equal(res2.code, 2);
      assert.ok(res2.output.includes('FAKE-TSC-FAILED'), res2.output);
    } finally {
      rmSync(failing, { recursive: true, force: true });
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('runTypecheck skips cleanly with exit 0 when typescript is absent', () => {
  const root = mkdtempSync(join(tmpdir(), 'devweft-typecheck-'));
  try {
    const res = runTypecheck(root);
    assert.equal(res.code, 0);
    assert.match(res.output, /skipped/);
    assert.match(res.output, /npm install/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('typecheck cli exits 0 and prints the skip message in a bare tree', () => {
  const root = mkdtempSync(join(tmpdir(), 'devweft-typecheck-'));
  try {
    const res = spawnSync(process.execPath, [SCRIPT, '--root', root], { encoding: 'utf8' });
    assert.equal(res.status, 0, res.stderr);
    assert.match(res.stdout, /skipped/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
