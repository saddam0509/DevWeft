// task-acceptance-gate 2.1: confirmed checks run through the real sandbox backend (L0 here, portable).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createSandboxBackend } from '../sandbox/index.ts';
import { failureReport, runChecks } from './index.ts';

const node = process.execPath;

function withDir(run: (dir: string) => Promise<void>): Promise<void> {
  const dir = mkdtempSync(join(tmpdir(), 'dw-checks-run-'));
  return run(dir).finally(() => rmSync(dir, { recursive: true, force: true }));
}

test('all checks passing is a pass; a failing one names its exit code and output', async () => {
  await withDir(async (dir) => {
    const sandbox = createSandboxBackend();
    const ok = await runChecks({ checks: [{ name: 'test', command: [node, '-e', 'process.exit(0)'] }], cwd: dir, timeoutMs: 30_000, sandbox, preferredLevels: ['L0'] });
    assert.equal(ok.passed, true);
    assert.equal(ok.level, 'L0');
    const bad = await runChecks({
      checks: [
        { name: 'lint', command: [node, '-e', 'process.exit(0)'] },
        { name: 'test', command: [node, '-e', 'console.error("AssertionError: 1 !== 2"); process.exit(3)'] },
      ],
      cwd: dir, timeoutMs: 30_000, sandbox, preferredLevels: ['L0'],
    });
    assert.equal(bad.passed, false);
    assert.deepEqual(bad.results.map((r) => [r.name, r.outcome, r.exitCode]), [['lint', 'passed', 0], ['test', 'failed', 3]]);
    const report = failureReport(bad.results);
    assert.match(report, /^test: exit 3\nAssertionError: 1 !== 2/);
    assert.ok(!report.includes('lint'), 'passing checks are not in the report');
  });
});

test('a check past its timeout is stopped and reported as timed out', async () => {
  await withDir(async (dir) => {
    const r = await runChecks({ checks: [{ name: 'test', command: [node, '-e', 'setTimeout(() => {}, 60000)'] }], cwd: dir, timeoutMs: 500, sandbox: createSandboxBackend(), preferredLevels: ['L0'] });
    assert.equal(r.passed, false);
    assert.equal(r.results[0]?.outcome, 'timed-out');
    assert.match(failureReport(r.results), /^test: timed out/);
  });
});

test('secrets in check output are redacted in the tail', async () => {
  await withDir(async (dir) => {
    const fake = ['sk', '-', 'abcdefghij0123456789'].join('');
    const r = await runChecks({ checks: [{ name: 'test', command: [node, '-e', `console.log(${JSON.stringify(fake)}); process.exit(1)`] }], cwd: dir, timeoutMs: 30_000, sandbox: createSandboxBackend(), preferredLevels: ['L0'] });
    assert.ok(!r.results[0]?.tail.includes(fake));
    assert.match(r.results[0]?.tail ?? '', /\[REDACTED:openai-key\]/);
  });
});

test('no available sandbox level never runs anything and fails closed', async () => {
  await withDir(async (dir) => {
    const sandbox = { levels: async () => [], run: async () => { throw new Error('must not run'); } };
    const r = await runChecks({ checks: [{ name: 'test', command: ['true'] }], cwd: dir, timeoutMs: 1_000, sandbox });
    assert.equal(r.passed, false);
    assert.equal(r.results[0]?.outcome, 'not-started');
  });
});
