// Leak guard in completeTask (M9-02, ADR-041 decision 2; DW-023; R-M04
// #115): a vault secret or a known key pattern in the branch diff refuses
// `running → awaiting-review` with reason `secret-detected`, naming file
// and line only — never the secret. A scan that could not run at all
// (`unavailable`) refuses fail-closed with reason `leak-scan-unavailable`
// and the concrete cause. Clean scanned diffs complete as before. The
// guard is fed by `scanBranchDiff` over the vault's stored secrets; here
// the seam is exercised directly with fake findings/diffs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { completeTaskInput, harness } from './harness.ts';
import type { Harness } from './harness.ts';
import { IllegalTransitionError } from './index.ts';
import { scanBranchDiff, scanDiffText } from '../vault/index.ts';
import type { VaultCommandRunner } from '../vault/index.ts';

const VAULT_SECRET = 'sk-fakeControllerSecret...a9F2';

function runningTask(h: Harness, id = 't1'): { owner: string; token: number } {
  h.controller.createTask(completeTaskInput(id));
  h.controller.tick();
  const lease = h.store.currentLease(id);
  assert.ok(lease, 'task should be leased after tick');
  h.controller.markRunning(id, lease.owner, lease.token);
  return { owner: lease.owner, token: lease.token };
}

test('exact vault secret in the diff refuses completion (secret-detected, file+line only)', () => {
  const h = harness({
    leakGuard: () => ({ status: 'scanned', findings: [{ file: 'src/config.ts', line: 11, kind: 'vault-secret' }] }),
    checkoutPathFor: () => '/checkout/p1/t1',
  });
  try {
    const { owner, token } = runningTask(h);
    assert.throws(
      () => h.controller.completeTask('t1', owner, token),
      (err: unknown) => {
        assert.ok(err instanceof IllegalTransitionError);
        assert.match((err as Error).message, /secret-detected/);
        assert.match((err as Error).message, /src\/config\.ts:11/);
        assert.ok(!(err as Error).message.includes(VAULT_SECRET));
        return true;
      },
    );
    assert.equal(h.store.getTask('t1')?.status, 'running');
    assert.equal(h.store.latestReviewForTask('t1'), null);
    const refused = h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'transition-refused');
    assert.equal(refused.length, 1);
    const payload = refused[0]?.payload as Record<string, unknown>;
    assert.equal(payload.reason, 'secret-detected');
    assert.equal(payload.file, 'src/config.ts');
    assert.equal(payload.line, 11);
    assert.ok(!JSON.stringify(payload).includes(VAULT_SECRET), 'refusal payload must never contain the secret');
  } finally {
    h.cleanup();
  }
});

test('known pattern in the diff refuses completion with the pattern kind', () => {
  const h = harness({
    leakGuard: () => ({ status: 'scanned', findings: [{ file: 'src/leak.ts', line: 3, kind: 'openai-key' }] }),
    checkoutPathFor: () => '/checkout/p1/t1',
  });
  try {
    const { owner, token } = runningTask(h);
    assert.throws(() => h.controller.completeTask('t1', owner, token), /secret-detected/);
    assert.equal(h.store.getTask('t1')?.status, 'running');
    const refused = h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'transition-refused');
    assert.equal(refused.length, 1);
    const payload = refused[0]?.payload as Record<string, unknown> | undefined;
    assert.ok(payload !== undefined);
    assert.equal(payload.kind, 'openai-key');
  } finally {
    h.cleanup();
  }
});

test('clean scanned diff (no findings) completes normally and queues a review', () => {
  const h = harness({
    leakGuard: () => ({ status: 'scanned', findings: [] }),
    checkoutPathFor: () => '/checkout/p1/t1',
  });
  try {
    const { owner, token } = runningTask(h);
    const row = h.controller.completeTask('t1', owner, token);
    assert.equal(row.status, 'awaiting-review');
    assert.ok(h.store.latestReviewForTask('t1'));
    assert.equal(h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'transition-refused').length, 0);
  } finally {
    h.cleanup();
  }
});

test('scan unavailable refuses completion fail-closed (leak-scan-unavailable, cause recorded, no secret)', () => {
  const detail = 'checkout not found at /checkout/p1/t1';
  const h = harness({
    leakGuard: () => ({ status: 'unavailable', cause: 'missing-checkout', detail }),
    checkoutPathFor: () => '/checkout/p1/t1',
  });
  try {
    const { owner, token } = runningTask(h);
    assert.throws(
      () => h.controller.completeTask('t1', owner, token),
      (err: unknown) => {
        assert.ok(err instanceof IllegalTransitionError);
        assert.match((err as Error).message, /leak-scan-unavailable/);
        assert.match((err as Error).message, /missing-checkout/);
        assert.match((err as Error).message, /checkout not found at \/checkout\/p1\/t1/);
        assert.ok(!(err as Error).message.includes(VAULT_SECRET));
        return true;
      },
    );
    assert.equal(h.store.getTask('t1')?.status, 'running');
    assert.equal(h.store.latestReviewForTask('t1'), null);
    const refused = h.store.listEvents({ projectId: 'p1' }).filter((e) => e.kind === 'transition-refused');
    assert.equal(refused.length, 1);
    const payload = refused[0]?.payload as Record<string, unknown>;
    assert.equal(payload.reason, 'leak-scan-unavailable');
    assert.equal(payload.cause, 'missing-checkout');
    assert.equal(payload.detail, detail);
    assert.equal(payload.to, 'awaiting-review');
    assert.ok(!JSON.stringify(payload).includes(VAULT_SECRET), 'refusal payload must never contain the secret');
  } finally {
    h.cleanup();
  }
});

test('without a leak guard, behaviour is unchanged (absent ⇒ no scan)', () => {
  const h = harness();
  try {
    const { owner, token } = runningTask(h);
    const row = h.controller.completeTask('t1', owner, token);
    assert.equal(row.status, 'awaiting-review');
  } finally {
    h.cleanup();
  }
});

test('the guard receives branch, baseRef and checkout path from the task row', () => {
  const seen: Array<Record<string, unknown>> = [];
  const h = harness({
    leakGuard: (input) => {
      seen.push({ ...input });
      return { status: 'scanned', findings: [] };
    },
    checkoutPathFor: (projectId, taskId) => `/data/checkouts/${projectId}/${taskId}`,
  });
  try {
    const { owner, token } = runningTask(h);
    h.controller.completeTask('t1', owner, token);
    assert.equal(seen.length, 1);
    assert.equal(seen[0]?.taskId, 't1');
    assert.equal(seen[0]?.projectId, 'p1');
    assert.equal(seen[0]?.checkoutPath, '/data/checkouts/p1/t1');
  } finally {
    h.cleanup();
  }
});

test('scanBranchDiff over a fake git diff finds the vault secret (wiring)', () => {
  const diff = [
    'diff --git a/src/config.ts b/src/config.ts',
    '--- a/src/config.ts',
    '+++ b/src/config.ts',
    '@@ -10,3 +10,4 @@',
    ' const a = 1;',
    `+const key = "${VAULT_SECRET}";`,
    '',
  ].join('\n');
  const runner: VaultCommandRunner = () => ({ status: 0, stdout: diff, stderr: '' });
  const dir = mkdtempSync(join(tmpdir(), 'devweft-leakguard-wiring-'));
  try {
    assert.ok(existsSync(dir));
    const scan = scanBranchDiff(dir, 'main', [VAULT_SECRET], { runner, gitPath: '/usr/bin/git' });
    assert.equal(scan.status, 'scanned');
    if (scan.status !== 'scanned') return;
    assert.equal(scan.findings.length, 1);
    assert.equal(scan.findings[0]?.file, 'src/config.ts');
    assert.equal(scan.findings[0]?.line, 11);
    assert.ok(!JSON.stringify(scan).includes(VAULT_SECRET));
    // And the pure-text scanner agrees.
    assert.deepEqual(scanDiffText(diff, [VAULT_SECRET]), scan.findings);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('scanBranchDiff without a base ref or checkout is unavailable, never a clean scan (R-M04)', () => {
  const runner: VaultCommandRunner = () => { throw new Error('must not run'); };
  const dir = mkdtempSync(join(tmpdir(), 'devweft-leakguard-nobase-'));
  try {
    // Existing checkout, no base ref, no repository for the fallback:
    // unavailable/missing-base-ref (the runner is never reached).
    assert.deepEqual(scanBranchDiff(dir, null, [VAULT_SECRET], { runner }), {
      status: 'unavailable',
      reason: 'missing-base-ref',
      detail: `no base ref recorded for checkout ${dir} and no repository supplied for the merge-base fallback`,
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  assert.deepEqual(scanBranchDiff('/definitely/absent/checkout', 'main', [VAULT_SECRET], { runner }), {
    status: 'unavailable',
    reason: 'missing-checkout',
    detail: 'checkout not found at /definitely/absent/checkout',
  });
});

test('a git failure or a throwing runner is unavailable with the cause, never clean (R-M04)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'devweft-leakguard-gitfail-'));
  try {
    const failing: VaultCommandRunner = () => ({
      status: 128,
      stdout: '',
      stderr: `fatal: secret ${VAULT_SECRET} must never surface`,
    });
    const failed = scanBranchDiff(dir, 'main', [VAULT_SECRET], { runner: failing, gitPath: '/usr/bin/git' });
    assert.equal(failed.status, 'unavailable');
    if (failed.status !== 'unavailable') return;
    assert.equal(failed.reason, 'git-failed');
    assert.ok(!JSON.stringify(failed).includes(VAULT_SECRET), 'unavailable detail must never quote git output');
    assert.ok(!failed.detail.includes('fatal'));

    const throwing: VaultCommandRunner = () => { throw new RangeError(`boom ${VAULT_SECRET}`); };
    const threw = scanBranchDiff(dir, 'main', [VAULT_SECRET], { runner: throwing, gitPath: '/usr/bin/git' });
    assert.equal(threw.status, 'unavailable');
    if (threw.status !== 'unavailable') return;
    assert.equal(threw.reason, 'runner-threw');
    assert.match(threw.detail, /RangeError/);
    assert.ok(!JSON.stringify(threw).includes(VAULT_SECRET), 'runner error message must never surface');
    assert.ok(!threw.detail.includes('boom'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

