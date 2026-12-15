// Host-reviewed validator authority for playgrounds (learning-playgrounds
// task 4.1 checker core, DW-026/DW-023; EDU-03/EDU-06; AC-19; ADR-021/022;
// design D6): browser-reported output is recorded only as a self-reported
// claim and can never by itself verify evidence. Verification requires a
// host validator re-running the submitted code at L2 sealed; unavailable
// level, failed re-run or mismatched output stays self-reported naming why.
// Pack-supplied executable content refuses at load with the D5 text
// alternative. No browser runtime is involved here (section 3 serving).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  admitPlaygroundPackBody,
  checkPlaygroundSubmission,
  recordBrowserReportedOutput,
  type HostPlaygroundValidator,
} from './playground-checker.ts';
import type { LevelInfo, SandboxLevel } from '../sandbox/index.ts';

function levelsProbe(available: SandboxLevel[]): { levels(): Promise<LevelInfo[]> } {
  return {
    levels: async (): Promise<LevelInfo[]> =>
      (['L0', 'L1', 'L2'] as SandboxLevel[]).map((level) => ({
        level,
        available: available.includes(level),
        ...(available.includes(level) ? {} : { reason: `${level} unavailable in test` }),
        label: level,
      })),
  };
}

function countingValidator(
  run: HostPlaygroundValidator['rerun'],
): { validator: HostPlaygroundValidator; calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    validator: {
      id: 'host.py-runner',
      rerun: async (input) => {
        calls.push(input.submittedCode);
        return run(input);
      },
    },
  };
}

test('browser result alone does not verify: recorded only as self-reported', async () => {
  const outcome = await checkPlaygroundSubmission(
    { playgroundId: 'api-flow-1', submittedCode: 'print(1)', browserOutput: '1\n', claimedPassed: true },
    { levels: levelsProbe(['L0', 'L1', 'L2']) },
  );
  assert.equal(outcome.status, 'self-reported');
  assert.equal(outcome.record.verified, false);
  assert.equal(outcome.record.trust, 'self-reported');
  assert.equal(outcome.record.browserOutput, '1\n');
  assert.equal(outcome.reason, 'host-validator-unavailable');
});

test('recordBrowserReportedOutput can never produce a verified record', () => {
  const record = recordBrowserReportedOutput({
    playgroundId: 'api-flow-1',
    browserOutput: 'expected',
    claimedPassed: true,
    trust: 'verified',
    verified: true,
  } as never);
  assert.equal(record.verified, false);
  assert.equal(record.trust, 'self-reported');
});

test('forged browser output cannot complete the exercise when the host re-run fails', async () => {
  const { validator, calls } = countingValidator(async () => ({ passed: false, output: 'boom', detail: 'exit 1' }));
  const outcome = await checkPlaygroundSubmission(
    { playgroundId: 'api-flow-1', submittedCode: 'raise', browserOutput: 'expected\n', claimedPassed: true, expectedOutput: 'expected\n' },
    { validator, levels: levelsProbe(['L0', 'L1', 'L2']) },
  );
  assert.deepEqual(calls, ['raise']);
  assert.equal(outcome.status, 'self-reported');
  assert.equal(outcome.record.verified, false);
  assert.equal(outcome.record.trust, 'self-reported');
  assert.equal(outcome.record.browserOutput, 'expected\n');
  assert.equal(outcome.reason, 'host-rerun-failed');
  assert.match(outcome.detail, /self-reported/);
});

test('host re-run passing with a different output than expected stays unverified, naming the mismatch', async () => {
  const { validator } = countingValidator(async () => ({ passed: true, output: 'other\n' }));
  const outcome = await checkPlaygroundSubmission(
    { playgroundId: 'api-flow-1', submittedCode: 'print(2)', browserOutput: 'expected\n', expectedOutput: 'expected\n' },
    { validator, levels: levelsProbe(['L0', 'L1', 'L2']) },
  );
  assert.equal(outcome.status, 'self-reported');
  assert.equal(outcome.record.verified, false);
  assert.equal(outcome.reason, 'host-output-mismatch');
  assert.equal(outcome.record.hostOutput, 'other\n');
});

test('verified only when the host validator re-runs at L2 and passes with matching output', async () => {
  const { validator, calls } = countingValidator(async () => ({ passed: true, output: '1\n' }));
  const outcome = await checkPlaygroundSubmission(
    { playgroundId: 'api-flow-1', submittedCode: 'print(1)', browserOutput: 'forged-anyway\n', expectedOutput: '1\n' },
    { validator, levels: levelsProbe(['L2']) },
  );
  assert.deepEqual(calls, ['print(1)']);
  assert.equal(outcome.status, 'verified');
  assert.equal(outcome.record.verified, true);
  assert.equal(outcome.record.trust, 'host-verified');
  assert.equal(outcome.record.hostOutput, '1\n');
  assert.equal(outcome.record.validatorId, 'host.py-runner');
});

test('below L2 the host validator is never invoked and the claim stays self-reported', async () => {
  const { validator, calls } = countingValidator(async () => ({ passed: true, output: '1\n' }));
  const outcome = await checkPlaygroundSubmission(
    { playgroundId: 'api-flow-1', submittedCode: 'print(1)', browserOutput: '1\n', expectedOutput: '1\n' },
    { validator, levels: levelsProbe(['L0', 'L1']) },
  );
  assert.deepEqual(calls, []);
  assert.equal(outcome.status, 'self-reported');
  assert.equal(outcome.record.verified, false);
  assert.equal(outcome.reason, 'sandbox-level-unavailable');
  assert.match(outcome.detail, /L2/);
});

test('with no sandbox probe configured the checker fails closed and never invokes the validator', async () => {
  const { validator, calls } = countingValidator(async () => ({ passed: true, output: '1\n' }));
  const outcome = await checkPlaygroundSubmission(
    { playgroundId: 'api-flow-1', submittedCode: 'print(1)', browserOutput: '1\n' },
    { validator },
  );
  assert.deepEqual(calls, []);
  assert.equal(outcome.status, 'self-reported');
  assert.equal(outcome.reason, 'sandbox-level-unavailable');
});

test('a throwing host validator stays self-reported, never verified', async () => {
  const { validator } = countingValidator(async () => {
    throw new Error('sandbox exploded');
  });
  const outcome = await checkPlaygroundSubmission(
    { playgroundId: 'api-flow-1', submittedCode: 'print(1)', browserOutput: '1\n' },
    { validator, levels: levelsProbe(['L2']) },
  );
  assert.equal(outcome.status, 'self-reported');
  assert.equal(outcome.record.verified, false);
  assert.equal(outcome.reason, 'host-rerun-failed');
});

test('malformed and oversized submissions refuse fail-closed and verify nothing', async () => {
  const empty = await checkPlaygroundSubmission(
    { playgroundId: 'api-flow-1', submittedCode: '  ', browserOutput: '1\n' },
    { levels: levelsProbe(['L2']) },
  );
  assert.equal(empty.status, 'refused');
  assert.equal(empty.reason, 'invalid-submission');

  const huge = await checkPlaygroundSubmission(
    { playgroundId: 'api-flow-1', submittedCode: 'x'.repeat(70_000), browserOutput: '1\n' },
    { levels: levelsProbe(['L2']) },
  );
  assert.equal(huge.status, 'refused');
  assert.equal(huge.reason, 'invalid-submission');

  const badId = await checkPlaygroundSubmission(
    { playgroundId: '', submittedCode: 'print(1)', browserOutput: '1\n' },
    { levels: levelsProbe(['L2']) },
  );
  assert.equal(badId.status, 'refused');
  assert.equal(badId.reason, 'invalid-submission');
});

test('pack script in a playground is refused at load naming the field, text alternative shown', () => {
  const outcome = admitPlaygroundPackBody(
    { component: 'flowchart', script: 'alert(1)' },
    { textAlternative: 'Work through the request flow in words.' },
  );
  assert.equal(outcome.ok, false);
  if (outcome.ok) return;
  assert.equal(outcome.reason, 'pack-script');
  assert.match(outcome.detail, /script/);
  assert.equal(outcome.mode, 'text-alternative');
  assert.equal(outcome.textAlternative, 'Work through the request flow in words.');
});

test('pack executable content nested at depth refuses; clean allowlisted body admits', () => {
  const nested = admitPlaygroundPackBody({ steps: [{ id: 's1', nested: { eval: 'x()' } }] });
  assert.equal(nested.ok, false);
  if (!nested.ok) {
    assert.equal(nested.reason, 'pack-script');
    assert.match(nested.detail, /eval/);
    assert.equal(nested.mode, 'unavailable');
  }

  const stringBody = admitPlaygroundPackBody('doEvil()');
  assert.equal(stringBody.ok, false);

  const clean = admitPlaygroundPackBody({ component: 'flowchart', textAlternative: 'text steps' });
  assert.equal(clean.ok, true);
});

test('non-allowlisted playground component refuses naming the component', () => {
  const outcome = admitPlaygroundPackBody({ component: 'evil-widget' }, { textAlternative: 'fallback text' });
  assert.equal(outcome.ok, false);
  if (outcome.ok) return;
  assert.equal(outcome.reason, 'unregistered-component');
  assert.match(outcome.detail, /evil-widget/);
  assert.equal(outcome.textAlternative, 'fallback text');
});
