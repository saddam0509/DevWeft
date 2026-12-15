// AI-engineering evidence wiring + OA-33 inheritance check
// (learning-ai-engineering tasks 5.1/5.3, DW-026/DW-025/DW-022/DW-021;
// EDU-09/EDU-10; AC-28/AC-40; ADR-026/041; design D6/D7): exercise (claim /
// AI-code review) and Arena evidence flow into the EvidenceStore and the
// R-P06 assessment view as simulated/fixture evidence with learner/AI/tool
// attribution kept separate — viewing advances nothing and fixture evidence
// never reads as real provider evidence. The OA-33 check refuses a Group D
// reference in an exercise pack by name with counting fakes proving nothing
// was fetched, probed or sent.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openStore } from '../store/index.ts';
import type { Store } from '../store/index.ts';
import { createEvidenceStore } from '../evidence/index.ts';
import type { EvidenceStore } from '../evidence/index.ts';
import { createLearningAssessments } from './assessment.ts';
import type { VerifiedLearningAssessment } from './assessment.ts';
import { createClaimReviewExercises } from './claim-review.ts';
import type { ClaimVerification, HostCheckOutcome } from './claim-review.ts';
import { createExerciseWorkspaces, createMemoryWorkspaceStore } from './exercise-workspace.ts';
import { createCountingArenaRunner, createModelArena } from './model-arena.ts';
import type { ArenaReport, ArenaTaskPack } from './model-arena.ts';
import { createMissionProgress } from './progress.ts';
import type { Mission } from './missions.ts';
import {
  AI_ENGINEERING_EVIDENCE_ORIGIN_LABEL,
  AI_ENGINEERING_EVIDENCE_TASK_ID_PREFIX,
  checkAiEngineeringExercisePack,
  createAiEngineeringEvidence,
} from './ai-engineering-evidence.ts';
import type {
  AiEngineeringEvidenceOutcome,
  AiEngineeringEvidenceView,
  WiredAiEngineeringEvidence,
} from './ai-engineering-evidence.ts';
import type { StoredLearningAssessment } from '../store/index.ts';
import type { Candidate, EligibilityContext, ModelEntry } from '../models/index.ts';

/** Strip honest negations so a positive real-provider claim would remain. */
function stripNegations(text: string): string {
  return text
    .replace(/never[^.\n]*/gi, '')
    .replace(/not a[^.\n]*/gi, '')
    .replace(/no real[^.\n]*/gi, '');
}

function tmpDir(): string {
  return mkdtempSync(join(tmpdir(), 'devweft-aieng-evidence-'));
}

const FAILING: HostCheckOutcome = {
  checks: [{ check: 'tests-pass', status: 'failed', reason: '2 of 12 tests failed', evidence: null }],
};
const PASSING: HostCheckOutcome = {
  checks: [{ check: 'tests-pass', status: 'passed', reason: null, evidence: null }],
};

const TEST_MISSION: Mission = {
  schemaVersion: 1,
  id: 'ai-eng-test',
  version: '1.0.0',
  title: 'AI Engineering Test',
  level: 'beginner',
  objectives: ['test'],
  completionPaths: ['local'],
  constraints: { synthetic_data_default: true, incremental_budget: 0, external_actions_require_approval: true },
  chapters: [
    { id: 'c1', title: 'Chapter 1', content: 'c1.md', evidence: ['e1'], prerequisites: [], checks: ['learner-confirms'] },
  ],
};

interface World {
  root: string;
  projectDir: string;
  store: Store;
  evidence: EvidenceStore;
  recordedContents: string[];
  assessments: ReturnType<typeof createLearningAssessments>;
  exercises: ReturnType<typeof createClaimReviewExercises>;
  progress: ReturnType<typeof createMissionProgress>;
  wiring: ReturnType<typeof createAiEngineeringEvidence>;
}

function makeWorld(checks: HostCheckOutcome): World {
  const root = tmpDir();
  const projectDir = join(root, 'project');
  mkdirSync(join(projectDir, 'src'), { recursive: true });
  writeFileSync(join(projectDir, 'src', 'fix.ts'), 'export const fix = () => 1;\n');

  const store = openStore(join(root, 'devweft.db'));
  for (const id of ['claim-1', 'review-1']) {
    store.insertTask({ id, projectId: 'p1', status: 'running' });
  }
  for (const id of ['claim-1', 'review-1', 'arena-session-1', 'arena-session-2']) {
    store.insertTask({ id: `${AI_ENGINEERING_EVIDENCE_TASK_ID_PREFIX}${id}`, projectId: 'p1', status: 'ready' });
  }
  const dataRoot = join(root, 'data');
  const baseEvidence = createEvidenceStore({ store, dataRoot });
  const recordedContents: string[] = [];
  const evidence: EvidenceStore = {
    record(input) {
      recordedContents.push(Buffer.from(input.content).toString('utf8'));
      return baseEvidence.record(input);
    },
    verify: (t) => baseEvidence.verify(t),
    listForAttempt: (taskId, attempt) => baseEvidence.listForAttempt(taskId, attempt),
    checkResult: (i) => baseEvidence.checkResult(i),
  };
  const assessments = createLearningAssessments(store, { evidence });
  const workspaces = createExerciseWorkspaces({
    workspaceRoot: join(root, 'workspaces'),
    store: createMemoryWorkspaceStore(),
  });
  const exercises = createClaimReviewExercises({ evidence, workspaces, runHostChecks: () => checks });
  const progress = createMissionProgress(store);
  assert.equal(progress.enrol('p1', TEST_MISSION).status, 'ok');
  const wiring = createAiEngineeringEvidence({ evidence, store, claimReviews: exercises });
  return { root, projectDir, store, evidence, recordedContents, assessments, exercises, progress, wiring };
}

function cleanup(w: World): void {
  w.store.close();
  rmSync(w.root, { recursive: true, force: true });
}

function okValue<T>(outcome: AiEngineeringEvidenceOutcome<T>): T {
  if (outcome.status !== 'ok') assert.fail(`expected ok, got refused/${outcome.reason}: ${outcome.detail}`);
  return (outcome as { value: T }).value;
}

function refused<T>(outcome: AiEngineeringEvidenceOutcome<T>, reason?: string): { reason: string; detail: string } {
  assert.equal(outcome.status, 'refused', 'expected refused, got ok');
  if (outcome.status !== 'refused') throw new Error('unreachable');
  if (reason !== undefined) assert.equal(outcome.reason, reason);
  return outcome;
}

const ASSESS = {
  competencyId: 'competency.ai-engineering',
  criterionId: 'ai-engineering.exercise',
};

const PARTS = [
  { source: 'learner refutation note', actor: 'learner' },
  { source: 'AI summary text', modelId: 'fake-model-1' },
  { source: 'host tests-pass run', tool: 'tests-pass' },
  { source: 'mystery part' },
];

/** Seed + verify the refutable claim; returns the verification record. */
function refutedClaim(w: World): ClaimVerification {
  const seeded = w.exercises.seedClaimExercise({
    exerciseId: 'claim-1',
    workspaceId: 'claim-ws-1',
    sourceDir: w.projectDir,
    files: ['src/fix.ts'],
    claimText: 'All tests pass — the fix is verified.',
    assertion: { check: 'tests-pass', assertedStatus: 'passed' },
  });
  assert.equal(seeded.status, 'ok');
  const host = w.evidence.record({
    taskId: 'claim-1',
    attempt: 0,
    kind: 'log',
    content: Buffer.from('tests-pass: 2 failed'),
  });
  const verified = w.exercises.verifyClaim({ exerciseId: 'claim-1', evidenceHash: host.sha256 });
  assert.equal(verified.status, 'ok', verified.status === 'refused' ? verified.detail : '');
  if (verified.status !== 'ok') throw new Error('unreachable');
  assert.equal(verified.value.verdict, 'refuted');
  return verified.value;
}

test('5.1 claim evidence: refuted claim wires simulated exercise evidence with separated attribution into the assessment view', () => {
  const w = makeWorld(FAILING);
  try {
    const verification = refutedClaim(w);
    const recordedBeforeWire = w.recordedContents.length;

    const linked = okValue<WiredAiEngineeringEvidence>(w.wiring.recordClaimEvidence({
      verification,
      evidenceHash: verification.refutedByEvidence ?? '',
      assessment: { assessmentId: 'assess-claim-1', ...ASSESS, level: 'not-evidenced' },
      parts: PARTS,
    }));

    assert.equal(linked.originLabel, AI_ENGINEERING_EVIDENCE_ORIGIN_LABEL);
    assert.ok(linked.entries.length >= 1);
    for (const entry of linked.entries) {
      assert.match(entry.text, /simulated exercise evidence/);
      assert.doesNotMatch(stripNegations(entry.text), /real provider/i, 'fixture evidence never reads as real provider evidence');
    }
    const joined = linked.entries.map((e) => e.text).join('\n');
    assert.match(joined, /tests-pass/);
    assert.match(joined, /failed/);
    assert.match(joined, /refuted/);
    assert.ok(joined.includes(verification.refutedByEvidence ?? 'x'), 'entry names the evidence hash');

    // Bytes really are in the EvidenceStore and verify.
    assert.ok(w.recordedContents.length > recordedBeforeWire);
    for (const hash of linked.evidenceHashes) {
      assert.ok(w.store.evidenceByHash(hash).length > 0, `hash ${hash} recorded`);
      assert.equal(w.evidence.verify(w.store.evidenceByHash(hash)[0]!).status, 'ok');
    }

    // The R-P06 assessment view links the SAME hashes, verbatim.
    const assessed = okValue2<StoredLearningAssessment>(w.assessments.get('assess-claim-1'));
    assert.ok(assessed);
    assert.deepEqual(assessed.evidenceHashes, linked.evidenceHashes);
    const verified = okValue2<VerifiedLearningAssessment>(w.assessments.getVerified('assess-claim-1'));
    assert.ok(verified && verified.evidence.every((l) => l.status === 'verified'));

    // Attribution: three disjoint sets, unknown stays unattributed.
    assert.equal(linked.attributions.length, 1);
    const a = linked.attributions[0]!;
    assert.deepEqual(a.learner.map((p) => p.source), ['learner refutation note']);
    assert.deepEqual(a.aiGenerated.map((p) => p.source), ['AI summary text']);
    assert.deepEqual(a.toolResult.map((p) => p.source), ['host tests-pass run']);
    assert.deepEqual(a.unattributed.map((p) => p.source), ['mystery part']);
    const all = [...a.learner, ...a.aiGenerated, ...a.toolResult, ...a.unattributed].map((p) => p.source);
    assert.equal(new Set(all).size, all.length, 'attribution sets are disjoint');

    assert.match(linked.textAlternative, /simulated exercise evidence/);
    assert.match(linked.textAlternative, /never reads as real provider evidence/);
  } finally {
    cleanup(w);
  }
});

function okValue2<T>(outcome: unknown): T {
  const o = outcome as { status?: string; value?: T };
  assert.equal(o.status, 'ok');
  return o.value as T;
}

test('5.1 AI-code review evidence: unverified review stays unverified in evidence and assessment; verified wires passed', () => {
  const w = makeWorld(FAILING);
  try {
    const reviewed = w.exercises.reviewAiCode({
      reviewId: 'review-1',
      workspaceId: 'code-ws-1',
      sourceDir: w.projectDir,
      files: ['src/fix.ts'],
      summary: 'All green, ship it.',
      modelId: 'fake-model-1',
      findings: [
        { source: 'AI-generated fix', modelId: 'fake-model-1' },
        { source: 'host tests-pass run', tool: 'tests-pass' },
        { source: 'learner re-ran suite', actor: 'learner' },
      ],
    });
    assert.equal(reviewed.status, 'ok');
    if (reviewed.status !== 'ok') throw new Error('unreachable');
    assert.equal(reviewed.value.verified, false);

    const linked = okValue<WiredAiEngineeringEvidence>(w.wiring.recordCodeReviewEvidence({
      review: reviewed.value,
      assessment: { assessmentId: 'assess-review-1', ...ASSESS, level: 'not-evidenced' },
    }));
    const joined = linked.entries.map((e) => e.text).join('\n');
    assert.match(joined, /unverified/i);
    assert.match(joined, /tests-pass/);
    assert.match(joined, /failed/);
    assert.match(joined, /simulated exercise evidence/);
    assert.doesNotMatch(stripNegations(joined), /real provider/i);
    // The confident summary verifies nothing — named as such in the evidence.
    assert.match(joined, /summary verifies nothing/i);

    assert.equal(linked.attributions.length, 1);
    const a = linked.attributions[0]!;
    assert.deepEqual(a.learner.map((p) => p.source), ['learner re-ran suite']);
    assert.equal(a.aiGenerated.length, 1);
    assert.equal(a.toolResult.length, 1);
    assert.equal(a.unattributed.length, 0);

    const assessed = okValue2<StoredLearningAssessment>(w.assessments.get('assess-review-1'));
    assert.ok(assessed);
    assert.equal(assessed.productCheckStatus, 'failed');
    assert.deepEqual(assessed.evidenceHashes, linked.evidenceHashes);
  } finally {
    cleanup(w);
  }

  const w2 = makeWorld(PASSING);
  try {
    const reviewed = w2.exercises.reviewAiCode({
      reviewId: 'review-1',
      workspaceId: 'code-ws-1',
      sourceDir: w2.projectDir,
      files: ['src/fix.ts'],
      summary: 'Checks pass honestly.',
      modelId: 'fake-model-1',
      findings: [{ source: 'AI-generated fix', modelId: 'fake-model-1' }],
    });
    assert.equal(reviewed.status, 'ok');
    if (reviewed.status !== 'ok') throw new Error('unreachable');
    assert.equal(reviewed.value.verified, true);
    const linked = okValue<WiredAiEngineeringEvidence>(w2.wiring.recordCodeReviewEvidence({
      review: reviewed.value,
      assessment: { assessmentId: 'assess-review-ok', ...ASSESS, level: 'developing' },
    }));
    assert.match(linked.entries.map((e) => e.text).join('\n'), /verified — host check/);
    const assessed = okValue2<StoredLearningAssessment>(w2.assessments.get('assess-review-ok'));
    assert.equal(assessed.productCheckStatus, 'passed');
  } finally {
    cleanup(w2);
  }
});

// --- Arena fixtures ---------------------------------------------------------

const NOW = Date.parse('2026-12-08T12:00:00Z');
const freeEntry: ModelEntry = { cost: { input: 0, output: 0 }, tool_call: true, reasoning: true, limit: { context: 128000 } };

function candidate(provider: string, model: string): Candidate {
  return {
    provider,
    model,
    entry: freeEntry,
    listed: true,
    overlay: { access: 'api-key', trainsOnPrompts: false },
    account: { signedIn: true },
  };
}

const ARENA_CTX: EligibilityContext = {
  role: 'worker',
  minContext: 32000,
  now: NOW,
  policy: { spend: 'free-only', approvedUnknown: new Set() },
  project: { trainingConsent: false },
};

const PACK: ArenaTaskPack = {
  id: 'arena-pack-1',
  version: '1.0.0',
  prompt: 'Write the answer file.',
  contextBundle: 'context: the answer belongs in answer.txt',
  rubricRef: 'rubric-1',
  workspaceFixture: { 'starter.txt': 'start' },
  tests: [{ id: 'answer-present', path: 'answer.txt', contains: '42' }],
};

async function arenaReport(fixtureKeys: string[]): Promise<ArenaReport> {
  const runner = createCountingArenaRunner(async (input) => {
    input.workspace.write('answer.txt', 'the answer is 42');
    return { text: 'done', latencyMs: 5, tokens: { input: 3, output: 2 } };
  });
  const arena = createModelArena({
    candidates: [candidate('acme', 'tool-1'), candidate('beta', 'tool-2')],
    eligibility: ARENA_CTX,
    runner: runner.run,
    quotaProvider: () => ({ remainingFreeQuota: 100, estimatedCost: 10, unit: 'calls' }),
    fixtureKeys,
  });
  const outcome = await arena.run({ pack: PACK, modelKeys: ['acme/tool-1', 'beta/tool-2'] });
  assert.equal(outcome.status, 'ran');
  if (outcome.status !== 'ran') throw new Error('unreachable');
  return outcome.report;
}

test('5.1 Arena evidence: fixture runs are labelled fake/simulated with the one-sample label, never real provider evidence', async () => {
  const w = makeWorld(FAILING);
  try {
    const report = await arenaReport(['acme/tool-1', 'beta/tool-2']);
    const linked = okValue<WiredAiEngineeringEvidence>(w.wiring.recordArenaEvidence({
      sessionId: 'arena-session-1',
      report,
      assessment: { assessmentId: 'assess-arena-1', ...ASSESS, level: 'developing' },
      parts: [
        { source: 'arena run output', modelId: 'acme/tool-1' },
        { source: 'host test judge', tool: 'arena-judge' },
      ],
    }));

    assert.equal(linked.entries.length, 2, 'one entry per run');
    for (const entry of linked.entries) {
      assert.match(entry.text, /one sample on one task; not a benchmark/);
      assert.match(entry.text, /fake fixture/);
      assert.match(entry.text, /simulated exercise evidence/);
      assert.doesNotMatch(stripNegations(entry.text), /real provider/i, 'fixture Arena evidence never reads as real provider evidence');
    }
    const assessed = okValue2<StoredLearningAssessment>(w.assessments.get('assess-arena-1'));
    assert.deepEqual(assessed.evidenceHashes, linked.evidenceHashes);
    const verified = okValue2<VerifiedLearningAssessment>(w.assessments.getVerified('assess-arena-1'));
    assert.ok(verified.evidence.every((l) => l.status === 'verified'));
    // Fixture-run output is AI/tool, never learner work.
    assert.equal(linked.attributions[0]!.learnerContribution, 'none');
    assert.equal(linked.attributions[0]!.aiGenerated.length, 1);
    assert.equal(linked.attributions[0]!.toolResult.length, 1);

    // Duplicate wiring refuses before minting a second assessment.
    const countBefore = w.recordedContents.length;
    refused(w.wiring.recordArenaEvidence({
      sessionId: 'arena-session-1',
      report,
      assessment: { assessmentId: 'assess-arena-2', ...ASSESS, level: 'developing' },
      parts: [],
    }), 'duplicate-evidence');
    assert.equal(w.recordedContents.length, countBefore, 'duplicate wiring wrote nothing');
  } finally {
    cleanup(w);
  }
});

test('5.1 Arena evidence: only fixture-flagged runs carry the fake-fixture label', async () => {
  const w = makeWorld(FAILING);
  try {
    const report = await arenaReport(['acme/tool-1']);
    const linked = okValue<WiredAiEngineeringEvidence>(w.wiring.recordArenaEvidence({
      sessionId: 'arena-session-2',
      report,
      assessment: { assessmentId: 'assess-arena-mixed', ...ASSESS, level: 'developing' },
      parts: [],
    }));
    const fixtureEntry = linked.entries.find((e) => e.text.includes('acme/tool-1'));
    const realEntry = linked.entries.find((e) => e.text.includes('beta/tool-2'));
    assert.ok(fixtureEntry && realEntry);
    assert.match(fixtureEntry.text, /fake fixture/);
    assert.doesNotMatch(realEntry.text, /fake fixture/, 'a non-fixture run never carries the fixture label');
    assert.match(realEntry.text, /one sample on one task; not a benchmark/);
  } finally {
    cleanup(w);
  }
});

test('5.1 viewing advances nothing: views write no evidence, no assessment, no progress', () => {
  const w = makeWorld(FAILING);
  try {
    const verification = refutedClaim(w);
    const beforeProgress = structuredClone(w.progress.getProgress('p1', 'ai-eng-test'));
    const beforeRecorded = w.recordedContents.length;
    const beforeAssessments = w.assessments.listForCompetency('competency.ai-engineering').length;

    const view = okValue<AiEngineeringEvidenceView>(w.wiring.viewClaimEvidence(verification));
    assert.equal(view.ready, true);
    assert.match(view.originLabel, /simulated exercise evidence/);
    assert.ok(view.wouldRecord.length > 0);
    assert.deepEqual(view.missingEvidence, []);
    assert.match(view.textAlternative, /viewing advances nothing|advances nothing/);

    const frozen = structuredClone(verification);
    w.wiring.viewClaimEvidence(verification);
    assert.deepEqual(verification, frozen, 'viewing mutates no settled record');

    assert.equal(w.recordedContents.length, beforeRecorded, 'viewing recorded no EvidenceStore artefact');
    assert.equal(w.assessments.listForCompetency('competency.ai-engineering').length, beforeAssessments, 'viewing stored no assessment');
    assert.deepEqual(w.progress.getProgress('p1', 'ai-eng-test'), beforeProgress, 'viewing advanced no progress');
  } finally {
    cleanup(w);
  }
});

test('5.3 OA-33 inheritance — Group D pack reference refused by name with nothing sent; Group B detect-only; Group A gated', async () => {
  const counts = { fetch: 0, probe: 0, gate: 0 };
  const deps = {
    fetchPackBytes: async (_runtime: string): Promise<Uint8Array> => { counts.fetch += 1; return new Uint8Array(); },
    runtimePresent: async (_runtime: string): Promise<boolean> => { counts.probe += 1; return false; },
    licenceGate: async (_runtime: string): Promise<boolean> => { counts.gate += 1; return false; },
    licenceGatePassed: false,
  };

  // Group D in an exercise pack: refused by name, nothing sent/fetched/probed.
  const refusedD = await checkAiEngineeringExercisePack(
    { packId: 'ai-pack-1', runtimeReferences: ['sandpack'] },
    deps,
  );
  assert.equal(refusedD.status, 'refused');
  if (refusedD.status !== 'refused') throw new Error('unreachable');
  assert.equal(refusedD.reason, 'refused-group-d');
  assert.equal(refusedD.group, 'D');
  assert.match(refusedD.detail, /sandpack/);
  assert.match(refusedD.detail, /nothing is sent/i);
  assert.deepEqual(counts, { fetch: 0, probe: 0, gate: 0 }, 'Group D refusal runs no seam at all');

  // Group D anywhere in the pack refuses the whole pack before any probe.
  const mixed = await checkAiEngineeringExercisePack(
    { packId: 'ai-pack-2', runtimeReferences: ['containerlab', 'wokwi'] },
    deps,
  );
  assert.equal(mixed.status, 'refused');
  if (mixed.status !== 'refused') throw new Error('unreachable');
  assert.match(mixed.detail, /wokwi/);
  assert.deepEqual(counts, { fetch: 0, probe: 0, gate: 0 }, 'no probe ran for the mixed pack');

  // Group B: detect-only — never installed/bundled/fetched by DevWeft.
  const groupB = await checkAiEngineeringExercisePack(
    { packId: 'ai-pack-3', runtimeReferences: ['containerlab'] },
    deps,
  );
  assert.equal(groupB.status, 'ok');
  if (groupB.status !== 'ok') throw new Error('unreachable');
  assert.equal(groupB.decisions[0]?.status, 'locked');
  assert.match(groupB.decisions[0]?.detail ?? '', /install containerlab to unlock/);
  assert.match(groupB.decisions[0]?.detail ?? '', /installs nothing/i);
  assert.equal(counts.fetch, 0, 'Group B never fetches a pack');
  assert.ok(counts.probe >= 1, 'Group B detection probed presence only');

  // Group A only behind the R-N19 gate; clean profile needs nothing.
  const noNeed = await checkAiEngineeringExercisePack(
    { packId: 'ai-pack-4', runtimeReferences: ['pyodide'] },
    deps,
  );
  assert.equal(noNeed.status, 'ok');
  if (noNeed.status !== 'ok') throw new Error('unreachable');
  assert.equal(noNeed.decisions[0]?.status, 'not-needed');

  const gated = await checkAiEngineeringExercisePack(
    { packId: 'ai-pack-5', runtimeReferences: ['pyodide'], profileNeedsRuntime: true },
    deps,
  );
  assert.equal(gated.status, 'refused');
  if (gated.status !== 'refused') throw new Error('unreachable');
  assert.equal(gated.reason, 'licence-gate-refused');
  assert.equal(counts.fetch, 0, 'no fetch happens behind a refused gate');

  // Unknown runtime names fail closed; an empty pack is fine.
  const unknown = await checkAiEngineeringExercisePack(
    { packId: 'ai-pack-6', runtimeReferences: ['frobnicate'] },
    deps,
  );
  assert.equal(unknown.status, 'refused');
  if (unknown.status !== 'refused') throw new Error('unreachable');
  assert.match(unknown.detail, /frobnicate/);

  const empty = await checkAiEngineeringExercisePack({ packId: 'ai-pack-7', runtimeReferences: [] }, deps);
  assert.equal(empty.status, 'ok');
});
