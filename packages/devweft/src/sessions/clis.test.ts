import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createCliProbe } from './clis.ts';

function fakeBin(dir: string, name: string, versionLine: string): string {
  const p = join(dir, name);
  writeFileSync(p, `#!/bin/sh\necho "${versionLine}"\n`);
  chmodSync(p, 0o755);
  return p;
}

test('a cursor-agent binary that is really Grok is reported as not installed; a real one is', { skip: process.platform === 'win32' }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'cli-probe-'));
  const impostor = fakeBin(dir, 'cursor-agent', 'grok 2.0.21 (87734434fd21) [unified]');
  let rows = await createCliProbe({ which: (b) => (b === 'cursor-agent' ? impostor : null), ttlMs: 0 })();
  const bad = rows.find((r) => r.id === 'cursor-agent');
  assert.equal(bad?.installed, false);
  assert.equal(bad?.version, null);
  const realDir = mkdtempSync(join(tmpdir(), 'cli-probe-'));
  const real = fakeBin(realDir, 'cursor-agent', '2026.12.01-abc');
  rows = await createCliProbe({ which: (b) => (b === 'cursor-agent' ? real : null), ttlMs: 0 })();
  const good = rows.find((r) => r.id === 'cursor-agent');
  assert.equal(good?.installed, true);
  assert.equal(good?.version, '2026.12.01');
});
