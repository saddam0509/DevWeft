// Real-OS check (runs in the Windows CI job): discovery's process runner
// starts an npm-style .cmd shim by bare name, as `claude`/`opencode` are
// installed on Windows. Skipped elsewhere.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { createProcessCommandRunner } from './detect.ts';

test('process runner starts a .cmd shim by bare name on Windows', { skip: process.platform !== 'win32' }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'dw-shim-'));
  const oldPath = process.env.PATH;
  try {
    writeFileSync(join(dir, 'dwfakeagent.cmd'), '@echo off\r\necho dwfakeagent 9.8.7 %1\r\n');
    process.env.PATH = `${dir}${delimiter}${oldPath ?? ''}`;
    const res = await createProcessCommandRunner().run('dwfakeagent', ['--version'], { timeoutMs: 10_000 });
    assert.equal(res?.code, 0, JSON.stringify(res));
    assert.match(res?.stdout ?? '', /dwfakeagent 9\.8\.7 --version/);
  } finally {
    process.env.PATH = oldPath;
    rmSync(dir, { recursive: true, force: true });
  }
});
