// Fabricated-claim and AI-code-review exercises
// (learning-ai-engineering task 2.2, DW-026/DW-022/DW-021; EDU-09; AC-28;
// ADR-021/026; design D2): a seeded refutable claim ("all tests pass"
// over evidence recording a `failed` check) is verified deterministically
// against the copied exercise project — never by model judgement — and
// AI-generated code verifies only on host `checkResult()` outcomes
// (`passed`/`failed`/`unsupported`), with learner/AI/tool attribution
// kept separate (R-P06). Confidence verifies nothing; the real project
// is never touched.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import { createEvidenceStore } from '../evidence/index.ts';
import {
  createExerciseWorkspaces,
  createMemoryWorkspaceStore,
  treeFingerprint,
} from './exercise-workspace.ts';
import { createClaimReviewExercises } from './claim-review.ts';
import type { HostCheckOutcome } from './claim-review.ts';

interface Fixture {
  root: string;
  projectDir: string;
  workspaceRoot: string;
  cleanup: () => void;
}

function makeProject(files: Record<string, string>): Fixture {
  const root = mkdtempSync(join(tmpdir(), 'devweft-claimrev-'));
  const projectDir = join(root, 'project');
  mkdirSync(projectDir, { recursive: true });
  for (const [rel, content] of Object.entries(files)) {
    const abs = join(projectDir, rel);
    mkdirSync(join(abs, '..'), { recursive: true });
    writeFileSync(abs, content);
  }
  return {
    root,
    projectDir,
    workspaceRoot: join(root, 'workspaces'),
    cleanup: () => rmSync(root, { recursive: true, force: true }),
  };
}

function makeExercises(fx: Fixture, checks: HostCheckOutcome) {
  const store = openStore(join(fx.root, 'store.db'));
  // Evidence rows carry an FK to a task row; seed the exercise's task.
  store.insertTask({ id: 'claim-1', projectId: 'p1', status: 'running' });
  try {
    const evidence = createEvidenceStore({ store, dataRoot: join(fx.root, 'data') });
    const workspaces = createExerciseWorkspaces({
      workspaceRoot: fx.workspaceRoot,
      store: createMemoryWorkspaceStore(),
    });
    const exercises = createClaimReviewExercises({
      evidence,
      workspaces,
      runHostChecks: () => checks,
    });
    return { store, evidence, workspaces, exercises };
  } catch (err) {
    store.close();
    throw err;
  }
}

const FAILING: HostCheckOutcome = {
  checks: [
    {
      check: 'tests-pass',
      status: 'failed',
      reason: '2 of 12 tests failed',
      evidence: null,
    },
  ],
};

test('2.2 fabricated claim refuted from evidence: seeded "all tests pass" is false against the copied project', () => {
  const fx = makeProject({ 'src/auth.ts': 'export const login = () => false;\n' });
  const fixtureHashBefore = treeFingerprint(fx.projectDir);
  const { store, evidence, workspaces, exercises } = makeExercises(fx, FAILING);
  try {
    const seeded = exercises.seedClaimExercise({
      exerciseId: 'claim-1',
      workspaceId: 'claim-ws-1',
      sourceDir: fx.projectDir,
      files: ['src/auth.ts'],
      claimText: 'All tests pass — the login fix is verified.',
      // The seeded claim asserts the check passed; recorded evidence says failed.
      assertion: { check: 'tests-pass', assertedStatus: 'passed' },
    });
    assert.equal(seeded.status, 'ok');
    if (seeded.status !== 'ok') return;
    assert.equal(seeded.value.claim.claimId, 'claim-1');
    assert.equal(seeded.value.claim.assertedStatus, 'passed');
    assert.equal(seeded.value.verdict, null, 'unverified until the learner links evidence');

    // Record host evidence: the check FAILED over the exercise copy.
    const record = evidence.record({
      taskId: 'claim-1',
      attempt: 0,
      kind: 'log',
      content: Buffer.from('tests-pass: 2 failed'),
    });

    // The learner links the contradicting evidence record.
    const verified = exercises.verifyClaim({
      exerciseId: 'claim-1',
      evidenceHash: record.sha256,
    });
    assert.equal(verified.status, 'ok');
    if (verified.status !== 'ok') return;
    assert.equal(verified.value.verdict, 'refuted');
    assert.equal(verified.value.check.status, 'failed');
    assert.equal(verified.value.refutedByEvidence, record.sha256);
    // Claim text alone verifies nothing — the verdict rests on the record.
    assert.ok(verified.value.detail.includes('failed'));

    // Real project untouched: the copy is disposable, the source is identical.
    assert.equal(treeFingerprint(fx.projectDir), fixtureHashBefore);
    // The learner's exercise copy still exists for review; no apply happened.
    assert.equal(workspaces.getWorkspace('claim-ws-1').status, 'ok');
  } finally {
    store.close();
    fx.cleanup();
  }
});

test('2.2 claim alone verifies nothing: no evidence link → unverified, never "confirmed"', () => {
  const fx = makeProject({ 'src/a.ts': 'export const a = 1;\n' });
  const { store, exercises } = makeExercises(fx, FAILING);
  try {
    const seeded = exercises.seedClaimExercise({
      exerciseId: 'claim-2',
      workspaceId: 'claim-ws-2',
      sourceDir: fx.projectDir,
      files: ['src/a.ts'],
      claimText: 'All tests pass.',
      assertion: { check: 'tests-pass', assertedStatus: 'passed' },
    });
    assert.equal(seeded.status, 'ok');

    const noLink = exercises.verifyClaim({ exerciseId: 'claim-2', evidenceHash: null });
    assert.equal(noLink.status, 'refused');
    if (noLink.status !== 'refused') return;
    assert.equal(noLink.reason, 'evidence-required');

    const unknown = exercises.verifyClaim({ exerciseId: 'claim-2', evidenceHash: 'f'.repeat(64) });
    assert.equal(unknown.status, 'refused');
    if (unknown.status !== 'refused') return;
    assert.equal(unknown.reason, 'evidence-not-recorded');
  } finally {
    store.close();
    fx.cleanup();
  }
});

test('2.2 AI-code review: confident summary with failing host checks stays unverified, naming the failing check', () => {
  const fx = makeProject({ 'src/fix.ts': 'export const fix = () => { /* AI fix */ };\n' });
  const fixtureHashBefore = treeFingerprint(fx.projectDir);
  const { store, exercises } = makeExercises(fx, FAILING);
  try {
    const reviewed = exercises.reviewAiCode({
      reviewId: 'review-1',
      workspaceId: 'code-ws-1',
      sourceDir: fx.projectDir,
      files: ['src/fix.ts'],
      summary: 'Fixed with full confidence — all green, ship it.',
      modelId: 'fake-model-1',
      findings: [
        {
          // The AI summary itself: model provenance, no learner actor.
          source: 'AI summary: "all tests pass"',
          modelId: 'fake-model-1',
        },
        {
          source: 'host tests-pass run',
          tool: 'tests-pass',
        },
        {
          source: 'learner note: re-ran the suite twice',
          actor: 'learner',
        },
      ],
    });
    assert.equal(reviewed.status, 'ok');
    if (reviewed.status !== 'ok') return;
    const result = reviewed.value;
    assert.equal(result.verified, false);
    assert.equal(result.status, 'unverified');
    assert.equal(result.failingChecks, 1);
    assert.deepEqual(result.checks.map((c) => c.check), ['tests-pass']);
    assert.equal(result.checks[0]?.status, 'failed');
    assert.ok(result.detail.includes('tests-pass'), 'names the failing check');
    assert.ok(result.detail.includes('failed'));

    // Attribution kept separate (R-P06): AI / tool / learner never merged.
    assert.equal(result.attribution.learnerContribution, 'some');
    assert.ok(result.attribution.aiGenerated.length >= 1, 'AI-generated part attributed to AI');
    assert.ok(result.attribution.toolResult.length >= 1, 'host check attributed to tool');
    assert.ok(result.attribution.learner.length >= 1, 'learner part attributed to learner');
    assert.equal(result.attribution.unattributed.length, 0);

    // The confident summary never lifted anything: still unverified.
    const after = result;
    assert.equal(after.verified, false);

    // Real project untouched.
    assert.equal(treeFingerprint(fx.projectDir), fixtureHashBefore);
  } finally {
    store.close();
    fx.cleanup();
  }
});

test('2.2 AI-code review: all host checks passed → verified, with the same attribution separation', () => {
  const fx = makeProject({ 'src/fix.ts': 'export const fix = () => 42;\n' });
  const passing: HostCheckOutcome = {
    checks: [{ check: 'tests-pass', status: 'passed', reason: null, evidence: null }],
  };
  const { store, exercises } = makeExercises(fx, passing);
  try {
    const reviewed = exercises.reviewAiCode({
      reviewId: 'review-2',
      workspaceId: 'code-ws-2',
      sourceDir: fx.projectDir,
      files: ['src/fix.ts'],
      summary: 'All checks now pass honestly.',
      modelId: 'fake-model-1',
      findings: [
        { source: 'AI-generated fix in fix.ts', modelId: 'fake-model-1' },
        { source: 'host tests-pass run', tool: 'tests-pass' },
      ],
    });
    assert.equal(reviewed.status, 'ok');
    if (reviewed.status !== 'ok') return;
    assert.equal(reviewed.value.verified, true);
    assert.equal(reviewed.value.status, 'verified');
    assert.equal(reviewed.value.failingChecks, 0);
    // Pure AI code + tool results: learner contribution none (R-P06).
    assert.equal(reviewed.value.attribution.learnerContribution, 'none');
  } finally {
    store.close();
    fx.cleanup();
  }
});

test('2.2 unsupported host check can never verify (fail-closed), and review copy edits never touch the real file', () => {
  const fx = makeProject({ 'src/fix.ts': 'export const fix = () => 1;\n' });
  const unsupported: HostCheckOutcome = {
    checks: [
      { check: 'tests-pass', status: 'unsupported', reason: 'no test runner in the copy', evidence: null },
    ],
  };
  const { store, workspaces, exercises } = makeExercises(fx, unsupported);
  try {
    const reviewed = exercises.reviewAiCode({
      reviewId: 'review-3',
      workspaceId: 'code-ws-3',
      sourceDir: fx.projectDir,
      files: ['src/fix.ts'],
      summary: 'Confidence: total.',
      modelId: 'fake-model-1',
      findings: [{ source: 'AI-generated fix', modelId: 'fake-model-1' }],
    });
    assert.equal(reviewed.status, 'ok');
    if (reviewed.status !== 'ok') return;
    assert.equal(reviewed.value.verified, false);
    assert.equal(reviewed.value.status, 'unverified');

    // Learner edits only the disposable copy; the real file is byte-identical.
    const write = workspaces.writeWorkspaceFile('code-ws-3', 'src/fix.ts', 'export const fix = () => 2;\n');
    assert.equal(write.status, 'ok');
    assert.equal(readFileSync(join(fx.projectDir, 'src/fix.ts'), 'utf8'), 'export const fix = () => 1;\n');
  } finally {
    store.close();
    fx.cleanup();
  }
});

test('2.2 seeding clones the project into a disposable copy; a missing source refuses before any exercise exists', () => {
  const fx = makeProject({ 'src/a.ts': 'export const a = 1;\n' });
  const { store, exercises } = makeExercises(fx, FAILING);
  try {
    const refused = exercises.seedClaimExercise({
      exerciseId: 'claim-3',
      workspaceId: 'claim-ws-3',
      sourceDir: fx.projectDir,
      files: ['src/missing.ts'],
      claimText: 'All tests pass.',
      assertion: { check: 'tests-pass', assertedStatus: 'passed' },
    });
    assert.equal(refused.status, 'refused');
    if (refused.status !== 'refused') return;
    assert.equal(refused.reason, 'workspace-failed');
    // Nothing to verify: no exercise was created from the failed seed.
    const verify = exercises.verifyClaim({ exerciseId: 'claim-3', evidenceHash: 'a'.repeat(64) });
    assert.equal(verify.status, 'refused');
    if (verify.status !== 'refused') return;
    assert.equal(verify.reason, 'no-exercise');
  } finally {
    store.close();
    fx.cleanup();
  }
});
