import { test } from 'node:test';
import assert from 'node:assert/strict';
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
