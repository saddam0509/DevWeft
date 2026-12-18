import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { requireBearerToken } from './index.ts';

function tmp(): string {
  return mkdtempSync(join(tmpdir(), 'devweft-api-token-'));
}

test('token file is created owner-only (0600) and returned', () => {
  const dir = tmp();
  try {
    const file = join(dir, 'config', 'api-token');
    const token = requireBearerToken(file);
    assert.ok(token.length >= 32);
    if (process.platform !== 'win32') {
      assert.equal(statSync(file).mode & 0o777, 0o600);
      assert.equal(statSync(join(dir, 'config')).mode & 0o777, 0o700);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('existing token file is reused, not regenerated', () => {
  const dir = tmp();
  try {
    const file = join(dir, 'api-token');
    const first = requireBearerToken(file);
    const second = requireBearerToken(file);
    assert.equal(first, second);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('empty token file is refused instead of admitting blindly', () => {
  const dir = tmp();
  try {
    const file = join(dir, 'api-token');
    writeFileSync(file, '   \n', { mode: 0o600 });
    assert.throws(() => requireBearerToken(file));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('concurrent creators all return the same token and keep the file', async () => {
  const dir = tmp();
  try {
    const file = join(dir, 'api-token');
    const tokenModule = new URL('./token.ts', import.meta.url).href;
    const script = `import { requireBearerToken } from ${JSON.stringify(tokenModule)}; process.stdout.write(requireBearerToken(process.argv[1]));`;
    const runOne = (): Promise<{ code: number | null; out: string; err: string }> => new Promise((resolve) => {
      const child = spawn(process.execPath, ['--input-type=module', '-e', script, file], { stdio: ['ignore', 'pipe', 'pipe'] });
      let out = '';
      let err = '';
      child.stdout.on('data', (c: Buffer) => { out += c.toString('utf8'); });
      child.stderr.on('data', (c: Buffer) => { err += c.toString('utf8'); });
      child.on('close', (code) => resolve({ code, out, err }));
    });
    const results = await Promise.all(Array.from({ length: 6 }, () => runOne()));
    for (const r of results) assert.equal(r.code, 0, r.err);
    const tokens = new Set(results.map((r) => r.out));
    assert.equal(tokens.size, 1, `expected one shared token, got ${tokens.size}`);
    const [token] = tokens;
    assert.ok(token && token.length >= 32);
    assert.equal(requireBearerToken(file), token, 'token file survives the race');
    if (process.platform !== 'win32') {
      assert.equal(statSync(file).mode & 0o777, 0o600);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
